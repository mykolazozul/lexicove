// Speech recognition on the computer itself, for the desktop app: its WebView (WebView2) has no
// Web Speech recognition. A small open model (Whisper tiny, English) runs in WebAssembly through
// transformers.js. It downloads once (about 40 MB, then it's cached), needs no account and sends
// no audio anywhere.
//
// Memory: the model lives in a worker that starts only when a "say the word" question needs it
// and is closed (with all its memory) a minute after the last use, or when the lesson ends.

export type OfflinePhase = { phase: 'loading'; percent: number } | { phase: 'listening' } | { phase: 'thinking' }

const SAMPLE_RATE = 16000
const IDLE_MS = 60_000

type Pending = { resolve: (text: string) => void; reject: (error: Error) => void }

let worker: Worker | null = null
let ready: Promise<void> | null = null
let progressListener: ((percent: number) => void) | null = null
let idleTimer: ReturnType<typeof setTimeout> | undefined
let nextId = 0
const pending = new Map<number, Pending>()

/** Closes the model's worker now; the next question starts it again. */
export function releaseOfflineSpeech() {
  clearTimeout(idleTimer)
  worker?.terminate()
  worker = null
  ready = null
  for (const job of pending.values()) job.reject(new OfflineSpeechError('other'))
  pending.clear()
}

function scheduleRelease() {
  clearTimeout(idleTimer)
  idleTimer = setTimeout(releaseOfflineSpeech, IDLE_MS)
}

function startWorker(): Promise<void> {
  clearTimeout(idleTimer)
  if (ready) return ready
  worker = new Worker(new URL('./whisperWorker.ts', import.meta.url), { type: 'module' })
  ready = new Promise<void>((resolve, reject) => {
    worker!.onmessage = (event: MessageEvent<{ type: string; percent?: number; id?: number; text?: string }>) => {
      const message = event.data
      if (message.type === 'progress') progressListener?.(message.percent ?? 0)
      else if (message.type === 'ready') resolve()
      else if (message.type === 'text' && message.id !== undefined) {
        pending.get(message.id)?.resolve(message.text ?? '')
        pending.delete(message.id)
      } else if (message.type === 'error') {
        if (message.id === null || message.id === undefined) {
          releaseOfflineSpeech()
          reject(new OfflineSpeechError('other'))
        } else {
          pending.get(message.id)?.reject(new OfflineSpeechError('other'))
          pending.delete(message.id)
        }
      }
    }
    worker!.onerror = () => {
      releaseOfflineSpeech()
      reject(new OfflineSpeechError('other'))
    }
  })
  worker.postMessage({ type: 'load', wasmBase: import.meta.env.DEV ? null : '/ort/' })
  return ready
}

function transcribe(audio: Float32Array): Promise<string> {
  const id = nextId++
  return new Promise<string>((resolve, reject) => {
    pending.set(id, { resolve, reject })
    worker!.postMessage({ type: 'transcribe', id, audio }, [audio.buffer])
  })
}

/**
 * Records one word: starts when the voice starts, stops after a short silence (or at `maxMs`),
 * and resamples to the 16 kHz mono the model wants.
 */
async function recordWord(maxMs: number, aborted: () => boolean): Promise<Float32Array> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } })
  const context = new AudioContext()
  const source = context.createMediaStreamSource(stream)
  const analyser = context.createAnalyser()
  analyser.fftSize = 2048
  source.connect(analyser)
  const recorder = new MediaRecorder(stream)
  const chunks: Blob[] = []
  recorder.ondataavailable = (event) => chunks.push(event.data)
  const stopped = new Promise<void>((resolve) => (recorder.onstop = () => resolve()))
  recorder.start()

  const buffer = new Float32Array(analyser.fftSize)
  const started = Date.now()
  let heardAt = 0
  let lastVoice = 0
  await new Promise<void>((resolve) => {
    const tick = () => {
      analyser.getFloatTimeDomainData(buffer)
      const level = Math.sqrt(buffer.reduce((sum, value) => sum + value * value, 0) / buffer.length)
      const now = Date.now()
      if (level > 0.02) {
        lastVoice = now
        heardAt ||= now
      }
      const silentAfterVoice = heardAt > 0 && now - lastVoice > 700
      if (aborted() || silentAfterVoice || now - started > maxMs) resolve()
      else setTimeout(tick, 50)
    }
    tick()
  })
  recorder.stop()
  await stopped
  stream.getTracks().forEach((track) => track.stop())
  await context.close()
  if (heardAt === 0) return new Float32Array()

  const decoder = new AudioContext({ sampleRate: SAMPLE_RATE })
  try {
    const audio = await decoder.decodeAudioData(await new Blob(chunks).arrayBuffer())
    return audio.getChannelData(0).slice()
  } finally {
    await decoder.close()
  }
}

export class OfflineSpeechError extends Error {
  constructor(public code: 'not-allowed' | 'no-speech' | 'other') {
    super(code)
  }
}

/** Listens once on this computer and resolves with what was heard. */
export function listenOffline(timeoutMs: number, onPhase: (phase: OfflinePhase) => void): { result: Promise<string[]>; stop: () => void } {
  let aborted = false
  const result = (async () => {
    try {
      progressListener = (percent) => onPhase({ phase: 'loading', percent })
      await startWorker()
    } finally {
      progressListener = null
    }
    if (aborted) throw new OfflineSpeechError('no-speech')
    onPhase({ phase: 'listening' })
    let audio: Float32Array
    try {
      audio = await recordWord(Math.min(timeoutMs, 6000), () => aborted)
    } catch (error) {
      throw new OfflineSpeechError(error instanceof DOMException && error.name === 'NotAllowedError' ? 'not-allowed' : 'other')
    }
    if (audio.length < SAMPLE_RATE * 0.2) throw new OfflineSpeechError('no-speech')
    onPhase({ phase: 'thinking' })
    const text = (await transcribe(audio)).replace(/[.!?]+$/, '').trim()
    if (!text) throw new OfflineSpeechError('no-speech')
    return [text]
  })().finally(scheduleRelease)
  return { result, stop: () => (aborted = true) }
}
