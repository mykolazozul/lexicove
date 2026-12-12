// The book's words before reading (src/pages/BookVocabPage.tsx): the words that come most often
// in the chapters ahead which the reader neither keeps nor has marked as known, each with the
// first sentence it appears in. Learning them first makes the reading itself much easier.

import { clipSentence } from './entry'
import type { Chapter } from './parse'
import { BASIC_WORDS } from './basicWords'
import { baseForms, isCommon } from './text'

export type VocabItem = { word: string; count: number; sentence: string }

const WORD = /\p{L}+(?:['’]\p{L}+)*/gu

/** The forms a word is grouped under: "walked", "walks" and "walk" count as one. */
function formsOf(token: string, lang: 'en' | 'es' | 'de'): string[] {
  return lang === 'en' ? baseForms(token) : [token.toLowerCase()]
}

/**
 * Up to `limit` words of the chapters from `from` on, most frequent first. Skipped: short and
 * common words, names (only ever written with a capital), and anything whose forms the reader
 * already keeps or knows.
 */
export function bookVocab(
  chapters: readonly Chapter[],
  options: { from?: number; known: ReadonlySet<string>; lang: 'en' | 'es' | 'de'; limit?: number; minCount?: number; basic?: boolean },
): VocabItem[] {
  const { from = 0, known, lang, limit = 30, minCount = 2, basic = false } = options
  // The most used English words are left out, unless asked for (a beginner may want them).
  const skip = (form: string) => known.has(form) || (lang === 'en' && !basic && BASIC_WORDS.has(form))
  const paragraphs = chapters.slice(Math.max(0, from)).flatMap((c) => c.blocks.filter((b) => b.kind === 'p').map((b) => b.text))
  const raw = new Map<string, number>()
  const lowerSeen = new Set<string>()
  const firstAt = new Map<string, number>()
  paragraphs.forEach((text, index) => {
    for (const m of text.matchAll(WORD)) {
      const token = m[0]
      const lower = token.toLowerCase().replace(/’/g, "'")
      raw.set(lower, (raw.get(lower) ?? 0) + 1)
      if (!/^\p{Lu}/u.test(token)) lowerSeen.add(lower)
      if (!firstAt.has(lower)) firstAt.set(lower, index)
    }
  })

  // Each form goes to its shortest base form that the book itself uses.
  const groups = new Map<string, { count: number; tokens: string[] }>()
  for (const [lower, count] of raw) {
    // German writes every noun with a capital, so there a capital says nothing about names.
    if (lang !== 'de' && !lowerSeen.has(lower)) continue
    // Contractions (didn't, I'll) are grammar, not vocabulary.
    if (lower.length < 4 || isCommon(lower) || /\d|'/.test(lower)) continue
    const forms = formsOf(lower, lang)
    if (forms.some(skip)) continue
    const base = [...forms].reverse().find((f) => f !== lower && raw.has(f)) ?? lower
    const group = groups.get(base) ?? { count: 0, tokens: [] }
    group.count += count
    group.tokens.push(lower)
    groups.set(base, group)
  }

  return [...groups.entries()]
    .filter(([base, g]) => g.count >= minCount && !skip(base))
    .sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([base, g]) => {
      const token = g.tokens.sort((a, b) => (firstAt.get(a) ?? 0) - (firstAt.get(b) ?? 0))[0]!
      const text = paragraphs[firstAt.get(token) ?? 0] ?? ''
      return { word: base, count: g.count, sentence: clipSentence(text, token) }
    })
}

/**
 * The line of a word's examples that came from a book, as the reader saves it:
 * "sentence — translation (Book title)". Null when no line looks like one.
 */
export function bookLineOf(examples: string, word: string): { sentence: string; translation: string; source: string } | null {
  const needle = word.trim().toLowerCase().slice(0, Math.max(3, word.trim().length - 2))
  for (const line of examples.split('\n')) {
    const m = line.trim().match(/^(.+?)(?: — (.+?))? \(([^()]{2,120})\)$/)
    if (!m) continue
    const sentence = m[1]!.trim()
    if (!needle || !sentence.toLowerCase().includes(needle)) continue
    return { sentence, translation: (m[2] ?? '').trim(), source: m[3]!.trim() }
  }
  return null
}

/**
 * A translation made fit to show: none when it is only dashes or dots, or the word itself
 * ("RESIST"); in small letters when shouted ("ВІРУВАННЯ") or capitalised for a small word ("Миші").
 */
export function tidy(translation: string, word: string): string {
  const text = translation.trim()
  if (!/\p{L}/u.test(text) || text.toLowerCase() === word.toLowerCase()) return ''
  if (text === text.toUpperCase() && text.length > 1) return text.toLowerCase()
  if (/^\p{Lu}\p{Ll}/u.test(text) && word === word.toLowerCase()) return text[0]!.toLowerCase() + text.slice(1)
  return text
}
