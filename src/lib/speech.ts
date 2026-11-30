import { isTauri } from './platform'

// Text-to-speech and speech recognition from the browser itself: free, no server involved.
// Voice quality depends on the device. Recognition exists in Chrome, Edge and Safari; it is
// missing in Firefox (speaking modes are hidden there). The desktop app's WebView has none
// either, so it recognises speech on the computer itself (src/lib/offlineSpeech.ts).

export const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window

let voice: SpeechSynthesisVoice | null = null

function pickVoice() {
  const voices = window.speechSynthesis.getVoices()
  const english = voices.filter((v) => v.lang.toLowerCase().startsWith('en'))
  voice =
    english.find((v) => /^en-us$/i.test(v.lang) && /natural|neural|google|samantha|aria|jenny/i.test(v.name)) ??
    english.find((v) => /^en-us$/i.test(v.lang)) ??
    english[0] ??
    null
}

if (canSpeak) {
  pickVoice()
  window.speechSynthesis.addEventListener?.('voiceschanged', pickVoice)
}

/** Kept until it has been spoken: Safari can drop an utterance nothing holds on to. */
let speaking: SpeechSynthesisUtterance | null = null

/** A voice for British or American English, if the device has one. */
function voiceFor(accent: 'us' | 'gb'): SpeechSynthesisVoice | null {
  if (accent === 'us') return voice
  const british = window.speechSynthesis.getVoices().filter((v) => /^en[-_]gb$/i.test(v.lang))
  return british.find((v) => /natural|neural|google|daniel|serena|sonia|libby/i.test(v.name)) ?? british[0] ?? null
}

export function speak(text: string, { rate = 0.95, accent = 'us' }: { rate?: number; accent?: 'us' | 'gb' } = {}): void {
  if (!canSpeak || !text.trim()) return
  const synth = window.speechSynthesis
  // iPhone: play as media, so the voice is heard with the ring switch on silent too (Safari 17+).
  try {
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
    if (session) session.type = 'playback'
  } catch {
    // Older Safari: nothing to set.
  }
  // Cancelling when nothing plays makes iPhone Safari swallow the next phrase.
  if (synth.speaking || synth.pending) synth.cancel()
  if (!voice) pickVoice()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = accent === 'gb' ? 'en-GB' : 'en-US'
  const chosen = voiceFor(accent)
  if (chosen) utterance.voice = chosen
  utterance.rate = rate
  utterance.onend = utterance.onerror = () => {
    if (speaking === utterance) speaking = null
  }
  speaking = utterance
  // Safari sometimes leaves the voice paused after the page was in the background.
  synth.resume()
  synth.speak(utterance)
}

// The Web Speech recognition API isn't in every TypeScript DOM lib yet, so it is typed here.
type RecognitionResult = { transcript: string }
type RecognitionEvent = { results: ArrayLike<ArrayLike<RecognitionResult>> }
type Recognition = {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  continuous: boolean
  onresult: ((event: RecognitionEvent) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  abort: () => void
}
type RecognitionCtor = new () => Recognition

const Recognizer: RecognitionCtor | undefined =
  typeof window === 'undefined'
    ? undefined
    : ((window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor })
        .SpeechRecognition ??
      (window as unknown as { webkitSpeechRecognition?: RecognitionCtor }).webkitSpeechRecognition)

export const canRecognize = isTauri
  ? typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function' && typeof MediaRecorder !== 'undefined'
  : Boolean(Recognizer)

/** What the desktop app's own recogniser is busy with, for the screen to say. */
export type ListenPhase = { phase: 'loading'; percent: number } | { phase: 'listening' } | { phase: 'thinking' }

export class SpeechError extends Error {
  constructor(public code: 'not-allowed' | 'no-speech' | 'unsupported' | 'other') {
    super(code)
  }
}

/** Listens once and resolves with what was heard (several guesses, best first). */
export function listen(timeoutMs = 8000, onPhase: (phase: ListenPhase) => void = () => {}): { result: Promise<string[]>; stop: () => void } {
  if (isTauri) {
    let stop = () => {}
    const result = import('./offlineSpeech').then((offline) => {
      const session = offline.listenOffline(timeoutMs, onPhase)
      stop = session.stop
      return session.result.catch((error: unknown) => {
        throw new SpeechError(error instanceof offline.OfflineSpeechError ? error.code : 'other')
      })
    })
    return { result, stop: () => stop() }
  }
  if (!Recognizer) return { result: Promise.reject(new SpeechError('unsupported')), stop: () => {} }
  const recognition = new Recognizer()
  recognition.lang = 'en-US'
  recognition.interimResults = false
  recognition.continuous = false
  recognition.maxAlternatives = 5

  let timer: ReturnType<typeof setTimeout> | undefined
  const result = new Promise<string[]>((resolve, reject) => {
    let settled = false
    const finish = (value: string[] | SpeechError) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (value instanceof SpeechError) reject(value)
      else resolve(value)
    }
    recognition.onresult = (event) => {
      const first = event.results[0]
      const guesses = first ? Array.from(first, (alternative) => alternative.transcript) : []
      finish(guesses)
    }
    recognition.onerror = (event) => {
      const code = event.error === 'not-allowed' || event.error === 'service-not-allowed' ? 'not-allowed' : event.error === 'no-speech' ? 'no-speech' : 'other'
      finish(new SpeechError(code))
    }
    recognition.onend = () => finish(new SpeechError('no-speech'))
    timer = setTimeout(() => {
      recognition.abort()
      finish(new SpeechError('no-speech'))
    }, timeoutMs)
    recognition.start()
  })
  return { result, stop: () => recognition.abort() }
}
