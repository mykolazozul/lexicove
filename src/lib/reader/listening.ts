// Listening practice on a book (src/pages/ListenPage.tsx). The text heard is the reader's own:
// the page they are on, a paragraph, the chapter, sentences from all over the book, or a passage
// they selected. Four exercises on it, each a sentence at a time:
// - dictation: hear it, write it down; checked word by word;
// - gaps: the sentence is on screen with a few words missing, written in while listening;
// - which: three written versions differ by a word, pick the one that was said;
// - order: the sentence's words shuffled, put them in the order heard.

import type { Block, Chapter } from './parse'

export type ListenScope = 'page' | 'paragraph' | 'chapter' | 'book' | 'text'
export type ListenMode = 'dictation' | 'gaps' | 'which' | 'order'

const WORD = /\p{L}[\p{L}'’-]*\p{L}|\p{L}/gu

/** A text cut into its sentences, each trimmed. */
export function sentencesOf(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?…]["”’»)]?)\s+(?=["“‘«(¿¡]?[\p{Lu}\p{N}])/u)
    .map((s) => s.trim())
    .filter(Boolean)
}

/** A sentence worth listening to: three to twenty-eight words, mostly words. */
export function listenable(sentence: string): boolean {
  const words = sentence.match(WORD) ?? []
  if (words.length < 3 || words.length > 28) return false
  const letters = words.join('').length
  return letters / sentence.replace(/\s/g, '').length > 0.6
}

const paragraphs = (blocks: readonly Block[]) => blocks.filter((b) => b.kind === 'p' && b.text.trim())

/**
 * The text of each scope. "Page" is a screenful from where the reader stopped (about 1,200
 * characters); "paragraph" the one at index `block` (or the first with a sentence to hear after it).
 */
export function scopeText(chapters: readonly Chapter[], scope: Exclude<ListenScope, 'text'>, at: { chapter: number; block: number }): string[] {
  const chapter = chapters[Math.min(Math.max(0, at.chapter), chapters.length - 1)]
  if (!chapter) return []
  if (scope === 'book') return chapters.flatMap((c) => paragraphs(c.blocks).map((b) => b.text))
  // The chapter the reader is in; when it has nothing to read (a title page, a PDF page of
  // pictures), the next one that has.
  if (scope === 'chapter') {
    for (const c of chapters.slice(chapters.indexOf(chapter))) {
      const texts = paragraphs(c.blocks).map((b) => b.text)
      if (texts.some((text) => sentencesOf(text).some(listenable))) return texts
    }
    return []
  }
  // From the spot onwards, on into the next chapters when this one ends there (a title page, the
  // last lines of a chapter).
  const index = chapters.indexOf(chapter)
  const from = [...chapter.blocks.slice(Math.max(0, at.block)), ...chapters.slice(index + 1).flatMap((c) => c.blocks)]
  if (scope === 'paragraph') {
    const first = from.find((b) => b.kind === 'p' && sentencesOf(b.text).some(listenable))
    return first ? [first.text] : []
  }
  const page: string[] = []
  let length = 0
  for (const block of paragraphs(from)) {
    page.push(block.text)
    length += block.text.length
    if (length >= 1200) break
  }
  return page
}

/** Up to `count` sentences: in reading order, spread evenly over the text when there are more. */
export function pickSentences(texts: readonly string[], count: number): string[] {
  const all = texts.flatMap(sentencesOf).filter(listenable)
  if (all.length <= count) return all
  const step = all.length / count
  return Array.from({ length: count }, (_, i) => all[Math.floor(i * step + step / 2)]!)
}

// ---------- Checking what was written ----------

/** A word as compared: lower case, curly apostrophes straight, no punctuation around it. */
export function plain(word: string): string {
  return word
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
}

/** The same word without its accents (é → e, ü → u, ß stays). */
const bare = (word: string) => word.normalize('NFD').replace(/\p{M}/gu, '')

export type Marked = { word: string; status: 'ok' | 'accent' | 'wrong' | 'missing'; typed?: string }

/**
 * What was written against what was said, word by word (punctuation and capitals don't count).
 * The words are lined up by their longest common run, so one word left out doesn't make every
 * word after it wrong. A word right but for its accents counts as nearly right.
 */
export function checkDictation(said: string, typed: string): { words: Marked[]; extra: string[]; right: number } {
  const want = (said.match(WORD) ?? []).filter((w) => plain(w))
  const got = (typed.match(WORD) ?? []).filter((w) => plain(w))
  const same = (a: string, b: string) => plain(a) === plain(b) || bare(plain(a)) === bare(plain(b))
  // Longest common subsequence over the words.
  const table = Array.from({ length: want.length + 1 }, () => new Array<number>(got.length + 1).fill(0))
  for (let i = want.length - 1; i >= 0; i--) {
    for (let j = got.length - 1; j >= 0; j--) {
      table[i]![j] = same(want[i]!, got[j]!) ? table[i + 1]![j + 1]! + 1 : Math.max(table[i + 1]![j]!, table[i]![j + 1]!)
    }
  }
  const words: Marked[] = []
  const extra: string[] = []
  let i = 0
  let j = 0
  while (i < want.length) {
    if (j < got.length && same(want[i]!, got[j]!)) {
      words.push({ word: want[i]!, status: plain(want[i]!) === plain(got[j]!) ? 'ok' : 'accent', typed: got[j] })
      i++
      j++
    } else if (j < got.length && table[i]![j + 1]! >= table[i + 1]![j]!) {
      // A word written that wasn't said — unless it stands where a word is missing: then it's that word, misspelt.
      if (table[i]![j + 1]! === table[i + 1]![j + 1]!) {
        words.push({ word: want[i]!, status: 'wrong', typed: got[j] })
        i++
      } else extra.push(got[j]!)
      j++
    } else {
      words.push({ word: want[i]!, status: 'missing' })
      i++
    }
  }
  extra.push(...got.slice(j))
  const right = words.filter((w) => w.status === 'ok' || w.status === 'accent').length
  return { words, extra, right }
}

// ---------- Gaps ----------

/** Words too plain to leave out (English). */
const PLAIN = new Set('the a an and or but of to in on at for with from by is are was were be been it he she they we you i his her their our its this that not as so if do did does have has had will would can could'.split(' '))

/** A missed word worth offering to save: not a plain little word, not a stray letter. */
export function worthSaving(word: string): boolean {
  return word.length >= 3 && !PLAIN.has(word.toLowerCase())
}

export type GapPart = { text: string; gap?: false } | { text: string; gap: true; index: number }

const isName = (f: { word: string; order: number }) => f.order > 0 && /^\p{Lu}/u.test(f.word)

/** A sentence with its `count` longest telling words left out (as many as it has, at least one). */
export function gapSentence(sentence: string, count: number): { parts: GapPart[]; answers: string[] } {
  const found = [...sentence.matchAll(WORD)].map((m) => ({ word: m[0], at: m.index! }))
  const chosen = found
    .map((f, order) => ({ ...f, order }))
    .filter((f) => f.word.length >= 3 && !PLAIN.has(f.word.toLowerCase()))
    // A capitalised word inside the sentence is likely a name: those only when nothing else is left.
    .sort((a, b) => Number(isName(a)) - Number(isName(b)) || b.word.length - a.word.length || a.order - b.order)
    .slice(0, Math.max(1, count))
    .sort((a, b) => a.at - b.at)
  const parts: GapPart[] = []
  let from = 0
  chosen.forEach((c, index) => {
    if (c.at > from) parts.push({ text: sentence.slice(from, c.at) })
    parts.push({ text: c.word, gap: true, index })
    from = c.at + c.word.length
  })
  if (from < sentence.length) parts.push({ text: sentence.slice(from) })
  return { parts, answers: chosen.map((c) => c.word) }
}

// ---------- Which one was said ----------

/** How many single-letter edits turn one word into the other. */
function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    let last = row[0]!
    row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const keep = row[j]!
      row[j] = Math.min(row[j]! + 1, row[j - 1]! + 1, last + (a[i - 1] === b[j - 1] ? 0 : 1))
      last = keep
    }
  }
  return row[b.length]!
}

/**
 * The sentence and two near-twins, each with one word swapped for a word of the text that looks
 * and sounds close (walk / work, there / three), in a shuffled order. Null when the text has no
 * word close enough to make a fair twin.
 */
export function whichVersions(sentence: string, vocabulary: readonly string[], random: () => number): { options: string[]; answer: string } | null {
  const found = [...sentence.matchAll(WORD)].map((m) => ({ word: m[0], at: m.index! })).filter((f) => f.word.length >= 3 && !PLAIN.has(f.word.toLowerCase()))
  const pool = [...new Set(vocabulary.map((v) => v.toLowerCase()))]
  const twins: string[] = []
  const used = new Set<number>()
  for (const target of [...found].sort(() => random() - 0.5)) {
    if (twins.length === 2) break
    if (used.has(target.at)) continue
    const lower = target.word.toLowerCase()
    const near = pool
      .filter((w) => w !== lower && Math.abs(w.length - lower.length) <= 2)
      .map((w) => ({ w, d: distance(w, lower) }))
      .filter((c) => c.d > 0 && c.d <= Math.max(2, Math.floor(lower.length / 3)))
      .sort((a, b) => a.d - b.d || a.w.localeCompare(b.w))
    const pick = near[Math.floor(random() * Math.min(3, near.length))]
    if (!pick) continue
    // Keep the original's capital.
    const swap = target.word[0] === target.word[0]!.toUpperCase() ? pick.w[0]!.toUpperCase() + pick.w.slice(1) : pick.w
    const twin = sentence.slice(0, target.at) + swap + sentence.slice(target.at + target.word.length)
    if (twin !== sentence && !twins.includes(twin)) {
      twins.push(twin)
      used.add(target.at)
    }
  }
  if (twins.length < 2) return null
  const options = [sentence, ...twins].sort(() => random() - 0.5)
  return { options, answer: sentence }
}

/**
 * The words of the texts, for making near-twins: those met at least twice, so a broken bit of a
 * word ("ory" from a line break in "st-ory") or a misread one doesn't become a twin. A short text
 * keeps all its words.
 */
export function vocabularyOf(texts: readonly string[]): string[] {
  const counts = new Map<string, number>()
  for (const word of texts.flatMap((t) => t.match(WORD) ?? [])) {
    if (word.length < 3) continue
    const key = word.toLowerCase()
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  const twice = [...counts].filter(([, n]) => n >= 2).map(([w]) => w)
  return twice.length >= 40 ? twice : [...counts.keys()]
}

/** Every paragraph from the reader's spot to the end of the book, with where each one is (to read it aloud). */
export function textFrom(chapters: readonly Chapter[], at: { chapter: number; block: number }): Array<{ text: string; chapter: number; block: number }> {
  const out: Array<{ text: string; chapter: number; block: number }> = []
  chapters.forEach((chapter, c) => {
    if (c < at.chapter) return
    chapter.blocks.forEach((block, b) => {
      if (c === at.chapter && b < at.block) return
      if (block.text.trim() && (block.kind === 'p' || block.kind === 'h')) out.push({ text: block.text, chapter: c, block: b })
    })
  })
  return out
}

/** How many sentences there are to hear in some text. */
export function countSentences(texts: readonly string[]): number {
  return texts.reduce((sum, text) => sum + sentencesOf(text).filter(listenable).length, 0)
}
