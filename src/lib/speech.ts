import { useEffect, useState } from 'react'
import { LANG_INFO, targetLang, type TargetLang } from './target'
import { isTauri } from './platform'
import { recorded, rememberAudio } from './recordings'
import { useSettings } from '../stores/settings'
import { voiceScore } from './voices'

export { voiceScore }

// Text-to-speech and speech recognition from the browser itself: free, no server involved.
// Voice quality depends on the device. Recognition exists in Chrome, Edge and Safari; it is
// missing in Firefox (speaking modes are hidden there). The desktop app's WebView has none
// either, so it recognises speech on the computer itself (src/lib/offlineSpeech.ts).

export const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window

let voice: SpeechSynthesisVoice | null = null

/** The device's voices for a language, the most natural first. */
export function voicesFor(lang: TargetLang): SpeechSynthesisVoice[] {
  if (!canSpeak) return []
  const tag = lang === 'en' ? 'en-us' : LANG_INFO[lang].speech.toLowerCase()
  return window.speechSynthesis
    .getVoices()
    .filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith(lang))
    .sort((a, b) => voiceScore(b, tag) - voiceScore(a, tag))
}

/** The voice to speak a language with: the one chosen in Settings, else the most natural. */
function chosenVoice(lang: TargetLang): SpeechSynthesisVoice | null {
  const name = useSettings.getState().voices[lang]
  const list = voicesFor(lang)
  // Unless one was chosen in Settings, a voice on the device itself: the online ones (Google's in
  // Chrome, "Natural" in Edge) fetch every phrase and start a second or two late.
  return (name && list.find((v) => v.name === name)) || list.find((v) => v.localService) || list[0] || null
}

/**
 * The speech engine starts slowly the first time it is used; a silent word on the first tap
 * anywhere wakes it, so the first real word is heard at once.
 */
if (canSpeak && typeof window !== 'undefined') {
  const wake = () => {
    window.removeEventListener('pointerdown', wake, true)
    window.removeEventListener('keydown', wake, true)
    try {
      const silent = new SpeechSynthesisUtterance(' ')
      silent.volume = 0
      window.speechSynthesis.speak(silent)
    } catch {
      // No engine: nothing to wake.
    }
  }
  window.addEventListener('pointerdown', wake, true)
  window.addEventListener('keydown', wake, true)
}

/** Recordings loaded ahead, so a tap plays them without waiting for the network. */
const preloaded = new Map<string, HTMLAudioElement>()

function pickVoice() {
  voice = chosenVoice('en')
}

if (canSpeak) {
  pickVoice()
  window.speechSynthesis.addEventListener?.('voiceschanged', pickVoice)
}

/** Kept until it has been spoken: Safari can drop an utterance nothing holds on to. */
let speaking: SpeechSynthesisUtterance | null = null

/** The device's best voice for a language other than English. */
function voiceForLang(lang: TargetLang): SpeechSynthesisVoice | null {
  return chosenVoice(lang)
}

/** A voice for British or American English, if the device has one. */
function voiceFor(accent: 'us' | 'gb'): SpeechSynthesisVoice | null {
  if (accent === 'us') return chosenVoice('en') ?? voice
  const british = window.speechSynthesis.getVoices().filter((v) => /^en[-_]gb$/i.test(v.lang))
  return british.find((v) => /natural|neural|google|daniel|serena|sonia|libby/i.test(v.name)) ?? british[0] ?? null
}

/**
 * Recorded pronunciations of single words (dictionaryapi.dev), by word. A recording plays on every
 * phone; the browser's own voice is silent in some (iPhone home-screen apps, in-app browsers).
 */
const asked = new Set<string>()

/** Finds a word's recording ahead of time, so a tap can play it at once. */
export async function prepareSpeech(text: string): Promise<void> {
  // The recordings are an English dictionary's.
  if (targetLang() !== 'en') return
  const word = text.trim().toLowerCase()
  if (!/^[a-z][a-z'-]{0,40}$/.test(word) || recorded.has(word) || asked.has(word)) return
  asked.add(word)
  try {
    const response = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`)
    if (!response.ok) return
    const entries = (await response.json()) as Array<{ phonetics?: Array<{ audio?: string }> }>
    const audios = entries.flatMap((e) => e.phonetics ?? []).map((p) => p.audio ?? '').filter(Boolean)
    const url = audios.find((a) => /-us\.mp3$/.test(a)) ?? audios.find((a) => /-uk\.mp3$/.test(a)) ?? audios[0]
    if (url) {
      rememberAudio(word, url)
      const audio = new Audio(url)
      audio.preload = 'auto'
      preloaded.set(word, audio)
    }
  } catch {
    // No recording: the device's voice will do.
  }
}

let playing: HTMLAudioElement | null = null

export function speak(
  text: string,
  { rate = 0.95, accent = 'us', lang = targetLang() }: { rate?: number; accent?: 'us' | 'gb'; lang?: TargetLang } = {},
): void {
  if (!text.trim()) return
  if (lang !== 'en') {
    speakWithVoice(text, rate, accent, lang)
    return
  }
  // A recorded word plays as a sound, started right in the tap (phones allow it then).
  const url = recorded.get(text.trim().toLowerCase())
  if (url) {
    playing?.pause()
    const ready = preloaded.get(text.trim().toLowerCase())
    if (ready) ready.currentTime = 0
    const audio = ready ?? new Audio(url)
    // A slower ask slows the recording too, keeping the voice's pitch (rate 0.95 is normal speed).
    audio.playbackRate = Math.min(1, Math.max(0.5, rate / 0.95))
    audio.preservesPitch = true
    playing = audio
    audio.play().catch(() => speakWithVoice(text, rate, accent))
    return
  }
  // Not known yet: look it up for next time.
  void prepareSpeech(text)
  speakWithVoice(text, rate, accent)
}

function speakWithVoice(text: string, rate: number, accent: 'us' | 'gb', lang: TargetLang = 'en'): void {
  if (!canSpeak) return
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
  utterance.lang = lang !== 'en' ? LANG_INFO[lang].speech : accent === 'gb' ? 'en-GB' : 'en-US'
  const chosen = lang !== 'en' ? voiceForLang(lang) : voiceFor(accent)
  if (chosen) utterance.voice = chosen
  utterance.rate = rate
  utterance.onend = utterance.onerror = () => {
    if (speaking === utterance) speaking = null
  }
  speaking = utterance
  // Safari sometimes leaves the voice paused after the page was in the background (and resuming
  // when nothing is paused breaks the next phrase there).
  if (synth.paused) synth.resume()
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
  recognition.lang = LANG_INFO[targetLang()].speech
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

/**
 * Whether the device can really speak: the API is there and has at least one voice (some
 * browsers have speechSynthesis with no voices at all, so it would stay silent). Voices can load
 * a moment late, so the hook checks again when they arrive.
 */
export function speechReady(): boolean {
  return canSpeak && window.speechSynthesis.getVoices().length > 0
}

export function useSpeechReady(): boolean {
  const [ready, setReady] = useState(speechReady)
  useEffect(() => {
    if (!canSpeak) return
    const check = () => setReady(speechReady())
    window.speechSynthesis.addEventListener?.('voiceschanged', check)
    const timer = setTimeout(check, 800)
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', check)
      clearTimeout(timer)
    }
  }, [])
  return ready
}

/**
 * Reads one line in a language's voice and says when it is over (for reading a book aloud, a
 * sentence after another). `onWord` gets where each word starts, where the voice tells it.
 * Returns a stop that also keeps onEnd from firing.
 */
export function speakLine(
  text: string,
  { rate = 0.95, lang = targetLang(), onEnd, onWord }: { rate?: number; lang?: TargetLang; onEnd: () => void; onWord?: (charIndex: number) => void },
): () => void {
  if (!canSpeak || !text.trim()) {
    const timer = window.setTimeout(onEnd, 0)
    return () => window.clearTimeout(timer)
  }
  const synth = window.speechSynthesis
  if (synth.speaking || synth.pending) synth.cancel()
  if (!voice) pickVoice()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = LANG_INFO[lang].speech
  const chosen = lang !== 'en' ? voiceForLang(lang) : voiceFor('us')
  if (chosen) utterance.voice = chosen
  utterance.rate = rate
  let live = true
  utterance.onboundary = (event) => {
    if (live && event.name === 'word') onWord?.(event.charIndex)
  }
  utterance.onend = utterance.onerror = () => {
    if (speaking === utterance) speaking = null
    if (live) {
      live = false
      onEnd()
    }
  }
  speaking = utterance
  if (synth.paused) synth.resume()
  synth.speak(utterance)
  return () => {
    live = false
    if (speaking === utterance) synth.cancel()
  }
}
