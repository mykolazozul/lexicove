// Hints for a new word in focus mode, from two free services without keys, and only when the
// user presses the button (the word is sent to them; see the privacy policy):
// - dictionaryapi.dev: pronunciation, a short meaning and an example (English words);
// - MyMemory (api.mymemory.translated.net): a translation.

import type { TranslateTo } from './locale'
import { rememberAudio } from './recordings'

export type WordHint = { pronunciation: string; explanation: string; example: string }

type Entry = {
  phonetic?: string
  phonetics?: Array<{ text?: string; audio?: string }>
  meanings?: Array<{ partOfSpeech?: string; definitions?: Array<{ definition?: string; example?: string }> }>
}

/**
 * A word's pronunciation, meaning and an example. The meaning is of the part of speech the word
 * has in its sentence when that is known (`pos`), otherwise of its main one (the one with the most
 * senses: "nourish" is a verb, not the old noun "a nurse").
 */
export async function lookUp(word: string, pos?: string): Promise<WordHint | null> {
  const term = word.trim().toLowerCase()
  if (!term || term.length > 60) return null
  const response = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(term)}`)
  if (!response.ok) return null
  const entries = (await response.json()) as Entry[]
  const entry = entries[0]
  if (!entry) return null
  const pronunciation = entry.phonetic ?? entry.phonetics?.find((p) => p.text)?.text ?? ''
  const audio = entries.flatMap((e) => e.phonetics ?? []).map((p) => p.audio ?? '').filter(Boolean)
  const recording = audio.find((a) => /-us\.mp3$/.test(a)) ?? audio[0]
  if (recording) rememberAudio(term, recording)
  const meanings = entries.flatMap((e) => e.meanings ?? []).filter((m) => m.definitions?.length)
  const main = [...meanings].sort((a, b) => (b.definitions?.length ?? 0) - (a.definitions?.length ?? 0))[0]
  const meaning = (pos && meanings.find((m) => m.partOfSpeech === pos)) || main || entry.meanings?.[0]
  const definition = meaning?.definitions?.[0]
  const example = entries.flatMap((e) => e.meanings ?? []).flatMap((m) => m.definitions ?? []).find((d) => d.example)?.example ?? ''
  const explanation = definition?.definition ? `${meaning?.partOfSpeech ? `(${meaning.partOfSpeech}) ` : ''}${definition.definition}` : ''
  return { pronunciation, explanation: explanation.slice(0, 500), example: example.slice(0, 500) }
}

/** A word or text into the user's language (Ukrainian, Spanish or English), from English unless said. */
export async function translate(word: string, to: TranslateTo | 'en', from: 'en' | 'es' | 'de' = 'en'): Promise<string | null> {
  const term = word.trim()
  if (!term || term.length > 500) return null
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(term)}&langpair=${from}|${to === 'es-419' ? 'es-MX' : to}`
  const response = await fetch(url)
  if (!response.ok) return null
  const data = (await response.json()) as { responseData?: { translatedText?: string }; responseStatus?: number; matches?: MemoryMatch[] }
  const text = data.responseData?.translatedText?.trim()
  // The service answers in capitals or with a warning when it is over its free limit.
  if (!text || data.responseStatus !== 200 || /MYMEMORY WARNING/i.test(text)) return null
  return (bestMatch(term, data.matches ?? []) ?? text).slice(0, 800)
}

type MemoryMatch = { translation?: string; quality?: number | string; match?: number; 'created-by'?: string }

/**
 * For a word or a short phrase, the memory's first answer is often a page title ("hone" →
 * "Хонінгування" from Wikipedia) or a whole sentence that happened to contain it. Prefer a plain
 * translation: not a title, not capitalised when the word isn't, not much longer than the word.
 */
export function bestMatch(term: string, matches: MemoryMatch[]): string | null {
  if (term.split(/\s+/).length > 4) return null
  const lower = term === term.toLowerCase()
  const fits = matches.filter((m) => {
    const t = m.translation?.trim() ?? ''
    if (!t || /\d|MYMEMORY/i.test(t) || m['created-by'] === 'Wikipedia') return false
    if (lower && /^\p{Lu}/u.test(t)) return false
    return t.length <= term.length * 3 + 20 && (m.match ?? 0) >= 0.5
  })
  const score = (m: MemoryMatch) => (m.match ?? 0) * 100 + Number(m.quality ?? 0) / 10
  return fits.sort((a, b) => score(b) - score(a))[0]?.translation?.trim() ?? null
}

/** Words that look like this one: the same, or one contains the other, in either column. */
export function similar<T extends { word: string; translation: string }>(items: readonly T[], query: string, limit = 6): T[] {
  const q = normalize(query)
  if (q.length < 2) return []
  const scored: Array<{ item: T; score: number }> = []
  for (const item of items) {
    const word = normalize(item.word)
    const translation = normalize(item.translation)
    let score = 0
    if (word === q) score = 100
    else if (word.startsWith(q)) score = 60
    else if (word.includes(q) || (q.length >= 4 && q.includes(word) && word.length >= 3)) score = 40
    else if (translation.includes(q)) score = 20
    if (score) scored.push({ item, score })
  }
  return scored.sort((a, b) => b.score - a.score || a.item.word.length - b.item.word.length).slice(0, limit).map((s) => s.item)
}

export function normalize(text: string): string {
  return text.toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim()
}
