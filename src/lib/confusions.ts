// Words a person mixes up: each time a multiple-choice answer picks another word's option (in a
// lesson or a game), the pair is counted. Pairs picked twice or more are offered as a mini-lesson
// (src/pages/ConfusionsPage.tsx) that puts the two side by side and drills just them. Kept on this
// device; it is a learning aid, not a record anyone else sees.

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { StudyWord } from './study'
import { targetLang } from './target'

export type ConfusedWord = Pick<StudyWord, 'id' | 'word' | 'translation' | 'examples' | 'pronunciation'>
export type Confusion = { key: string; lang: string; a: ConfusedWord; b: ConfusedWord; count: number; last: number }

/** How many slips make a pair worth a lesson. */
export const CONFUSION_MIN = 2

const keep = (w: StudyWord): ConfusedWord => ({
  id: w.id,
  word: w.word,
  translation: w.translation,
  examples: (w.examples ?? '').slice(0, 300),
  pronunciation: w.pronunciation ?? '',
})

const pairKey = (a: StudyWord, b: StudyWord) => [a.word.toLowerCase(), b.word.toLowerCase()].sort().join('|')

type State = {
  pairs: Record<string, Confusion>
  note: (right: StudyWord, picked: StudyWord) => void
  /** A pair got right in its mini-lesson: it weighs less. */
  ease: (key: string) => void
  forget: (key: string) => void
}

export const useConfusions = create<State>()(
  persist(
    (set, get) => ({
      pairs: {},
      note: (right, picked) => {
        if (!right || !picked || right.id === picked.id || right.word.toLowerCase() === picked.word.toLowerCase()) return
        const key = pairKey(right, picked)
        const old = get().pairs[key]
        const next: Confusion = { key, lang: targetLang(), a: keep(right), b: keep(picked), count: (old?.count ?? 0) + 1, last: Date.now() }
        // At most 60 pairs: the oldest, least frequent go first.
        const all = { ...get().pairs, [key]: next }
        const list = Object.values(all).sort((x, y) => y.count - x.count || y.last - x.last).slice(0, 60)
        set({ pairs: Object.fromEntries(list.map((p) => [p.key, p])) })
      },
      ease: (key) => {
        const pair = get().pairs[key]
        if (!pair) return
        const count = pair.count - 1
        const pairs = { ...get().pairs }
        if (count <= 0) delete pairs[key]
        else pairs[key] = { ...pair, count }
        set({ pairs })
      },
      forget: (key) => {
        const pairs = { ...get().pairs }
        delete pairs[key]
        set({ pairs })
      },
    }),
    { name: 'lexicove-confusions' },
  ),
)

/** The pairs worth a lesson in the language being learnt, most mixed up first. */
export function confusionsToStudy(pairs: Record<string, Confusion>, lang = targetLang()): Confusion[] {
  return Object.values(pairs)
    .filter((p) => p.count >= CONFUSION_MIN && p.lang === lang)
    .sort((x, y) => y.count - x.count || y.last - x.last)
}

/** The word whose option was picked, from the option's text (a translation or the word itself). */
export function wordByOption(option: string, pool: readonly StudyWord[]): StudyWord | undefined {
  const text = option.trim().toLowerCase()
  return pool.find((w) => w.translation.trim().toLowerCase() === text) ?? pool.find((w) => w.word.trim().toLowerCase() === text)
}

/** "собака · der" → the article a German noun takes, from its translation. */
export function articleOf(translation: string): 'der' | 'die' | 'das' | null {
  return (translation.match(/·\s*(der|die|das)\b/)?.[1] as 'der' | 'die' | 'das' | undefined) ?? null
}
