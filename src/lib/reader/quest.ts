// Book Quest (src/pages/QuestPage.tsx): a short mission on the chapter being read. Two kinds of
// question, both from the chapter itself:
// - "meaning": a word the reader already keeps (saved from this book first) that appears in the
//   chapter — pick its translation. These are real reviews: they go to the word's schedule.
// - "gap": a sentence of the chapter with a word taken out — pick the word that fits. Words the
//   reader doesn't keep yet can be added afterwards, with that sentence as their example.

import type { Block } from './parse'

export type QuestWord = { id: string; word: string; translation: string; examples: string }

export type QuestQuestion =
  | { kind: 'meaning'; word: QuestWord; sentence: string; options: string[]; answer: string }
  | { kind: 'gap'; word: string; sentence: string; before: string; after: string; options: string[]; answer: string; saved?: QuestWord }

/** Words too common to quiz on (English); other languages rely on length alone. */
const COMMON = new Set(
  'about above after again against because before being below between could doing during every further having into itself just more most other over same should some such than that their them themselves then there these they this those through under until very were what when where which while whom with would your yours yourself about there'.split(
    ' ',
  ),
)

const WORD = /\p{L}[\p{L}'’-]*\p{L}|\p{L}/gu

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const list = [...items]
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[list[i], list[j]] = [list[j]!, list[i]!]
  }
  return list
}

/** The sentences of a chapter worth asking about: not too short, not too long. */
export function questSentences(blocks: readonly Block[]): string[] {
  return blocks
    .filter((b) => b.kind === 'p')
    .flatMap((b) => b.text.split(/(?<=[.!?…])\s+(?=["“‘(]?\p{Lu})/u))
    .map((s) => s.trim())
    .filter((s) => {
      const n = s.split(/\s+/).length
      return n >= 6 && n <= 40
    })
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** The first sentence that holds the word as a whole word, and where. */
function find(sentences: readonly string[], word: string): { sentence: string; at: number; found: string } | null {
  const re = new RegExp(`(^|[^\\p{L}])(${escape(word)})(?![\\p{L}])`, 'iu')
  for (const sentence of sentences) {
    const m = re.exec(sentence)
    if (m) return { sentence, at: m.index + m[1]!.length, found: m[2]! }
  }
  return null
}

/**
 * Up to `count` questions on a chapter: first the reader's own words that turn up in it (the
 * ones saved from this book before others), as "meaning"; the rest "gap" on longer words of
 * the chapter the reader doesn't mark as known.
 */
export function buildQuest(
  blocks: readonly Block[],
  library: readonly QuestWord[],
  options: { bookTitle: string; known: ReadonlySet<string>; lang: 'en' | 'es' | 'de'; count?: number; random?: () => number },
): QuestQuestion[] {
  const { bookTitle, known, lang, count = 8, random = Math.random } = options
  const sentences = questSentences(blocks)
  if (!sentences.length) return []
  const questions: QuestQuestion[] = []
  const used = new Set<string>()

  // The reader's words in this chapter; saved from this very book first.
  const fromBook = (w: QuestWord) => w.examples.includes(`(${bookTitle})`)
  const mine = library
    .filter((w) => w.translation.trim() && w.word.trim().length >= 2 && !w.word.includes('\n'))
    .map((w) => ({ w, hit: find(sentences, w.word.trim()) }))
    .filter((x) => x.hit)
  const ordered = [...shuffle(mine.filter((x) => fromBook(x.w)), random), ...shuffle(mine.filter((x) => !fromBook(x.w)), random)]
  const translations = [...new Set(library.map((w) => w.translation.trim()).filter(Boolean))]
  for (const { w, hit } of ordered) {
    if (questions.length >= Math.ceil(count / 2)) break
    const key = w.word.toLowerCase()
    if (used.has(key)) continue
    const others = shuffle(translations.filter((t) => t !== w.translation.trim()), random).slice(0, 3)
    if (others.length < 3) break
    used.add(key)
    questions.push({ kind: 'meaning', word: w, sentence: hit!.sentence, options: shuffle([w.translation.trim(), ...others], random), answer: w.translation.trim() })
  }

  // Longer words of the chapter for the gaps, with distractors of a similar length.
  const candidates = new Map<string, string>()
  // Words the chapter writes in lower case somewhere: one only ever capitalised is a name.
  const lowerSeen = new Set<string>()
  for (const sentence of sentences) for (const m of sentence.matchAll(WORD)) if (!/^\p{Lu}/u.test(m[0])) lowerSeen.add(m[0].toLowerCase())
  for (const sentence of sentences) {
    for (const m of sentence.matchAll(WORD)) {
      const token = m[0]
      const lower = token.toLowerCase()
      if (token.length < 5 || COMMON.has(lower) || known.has(lower) || used.has(lower)) continue
      // A capital inside a sentence is a name (German capitalises every noun, so not there).
      if (lang !== 'de' && /^\p{Lu}/u.test(token) && (m.index! > 0 || !lowerSeen.has(lower))) continue
      if (!candidates.has(lower)) candidates.set(lower, token)
    }
  }
  const pool = shuffle([...candidates.values()], random)
  for (const token of pool) {
    if (questions.length >= count) break
    const hit = find(sentences, token)
    if (!hit) continue
    const near = pool.filter((o) => o.toLowerCase() !== token.toLowerCase() && Math.abs(o.length - token.length) <= 3)
    const others = shuffle(near.length >= 3 ? near : pool.filter((o) => o.toLowerCase() !== token.toLowerCase()), random).slice(0, 3)
    if (others.length < 3) break
    used.add(token.toLowerCase())
    const saved = library.find((w) => w.word.trim().toLowerCase() === token.toLowerCase())
    questions.push({
      kind: 'gap',
      word: token,
      sentence: hit.sentence,
      before: hit.sentence.slice(0, hit.at),
      after: hit.sentence.slice(hit.at + hit.found.length),
      options: shuffle([hit.found, ...others], random),
      answer: hit.found,
      saved,
    })
  }
  return shuffle(questions, random)
}
