// Word games: pure helpers (puzzle generators, Wordle marks), the word pool and best scores.
// Games are free practice: they never touch the spaced-repetition schedule or the economy, so
// nothing here has to be trusted by the server. Best scores stay on the device.

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { makeCloze, shuffle, type StudyWord } from './study'
import { supabase } from './supabase'
import { inScope } from './wordScope'
import { deckTranslation, LANG_INFO, lettersOnly, targetLang } from './target'

export type GameId = 'pairs' | 'speed' | 'rain' | 'balloons' | 'wordle' | 'crossword' | 'search' | 'anagrams' | 'truefalse' | 'memory' | 'listen' | 'context' | 'gaps' | 'translate' | 'sentence' | 'odd' | 'family' | 'verbs' | 'idioms' | 'idiompairs'

export type GameMeta = {
  id: GameId
  emoji: string
  /** Whether a bigger score is better (points) or a smaller one (seconds). */
  better: 'higher' | 'lower'
  /** Words the game needs before it can start. */
  needs: number
  /** Only single words of plain letters, in this length range. */
  letters?: [number, number]
  /** Only words with an example sentence that contains them. */
  examples?: boolean
  /** Needs the device's voice (text to speech). */
  voice?: boolean
  /** Needs words sorted into topics (the category column). */
  topics?: boolean
  /** A timed game's usual length in seconds; others can be picked before it starts. */
  seconds?: number
  /** The crossword can be small, usual or big. */
  sizes?: boolean
  /** Can be played easier or harder (more cards, words, speed). */
  levels?: boolean
  /** Plays from its own list, not the player's words (no choice of words before it starts). */
  ownList?: boolean
  /** Only when learning English. */
  english?: boolean
  /** Has a fourth level, "all", past the hard one (every item, the rare ones too). */
  allLevel?: boolean
  /** Ways to play it, picked before it starts; the first is the usual one. */
  modes?: string[]
}

export const GAMES: GameMeta[] = [
  { id: 'pairs', emoji: '🧩', better: 'lower', needs: 6, levels: true },
  { id: 'speed', emoji: '⚡', better: 'higher', needs: 4, seconds: 60 },
  { id: 'rain', emoji: '🌧️', better: 'higher', needs: 6, levels: true },
  { id: 'balloons', emoji: '🎈', better: 'higher', needs: 3, letters: [3, 12] },
  { id: 'wordle', emoji: '🟩', better: 'higher', needs: 3, letters: [5, 5] },
  { id: 'crossword', emoji: '✏️', better: 'lower', needs: 6, letters: [3, 10], sizes: true },
  { id: 'search', emoji: '🔎', better: 'lower', needs: 6, letters: [3, 9], levels: true },
  { id: 'anagrams', emoji: '🔤', better: 'higher', needs: 5, letters: [3, 10], levels: true },
  { id: 'truefalse', emoji: '✅', better: 'higher', needs: 4, seconds: 60 },
  { id: 'memory', emoji: '🃏', better: 'lower', needs: 6, levels: true },
  { id: 'listen', emoji: '🎧', better: 'higher', needs: 4, voice: true, seconds: 60 },
  { id: 'context', emoji: '📝', better: 'higher', needs: 4, examples: true, seconds: 60 },
  { id: 'gaps', emoji: '🧷', better: 'higher', needs: 4, letters: [3, 12], seconds: 75 },
  { id: 'translate', emoji: '⌨️', better: 'higher', needs: 4, seconds: 60 },
  { id: 'sentence', emoji: '🧱', better: 'higher', needs: 3, examples: true, seconds: 90 },
  { id: 'odd', emoji: '🧐', better: 'higher', needs: 4, topics: true, seconds: 60 },
  { id: 'family', emoji: '🌳', better: 'higher', needs: 1, seconds: 60, ownList: true, english: true },
  { id: 'idioms', emoji: '🦉', better: 'higher', needs: 1, seconds: 60, ownList: true, english: true, modes: ['mix', 'idioms', 'abbr'] },
  { id: 'idiompairs', emoji: '🔗', better: 'higher', needs: 1, seconds: 60, ownList: true, english: true, modes: ['mix', 'idioms', 'abbr'] },
  { id: 'verbs', emoji: '🔁', better: 'higher', needs: 1, seconds: 90, ownList: true, english: true, levels: true, allLevel: true, modes: ['choice', 'type', 'truefalse', 'sentence', 'listen'] },
]

/**
 * Which setup a round was played in, for its records: '' the usual one, otherwise its time and
 * crossword size ("t30", "big", "t120"). A record counts only against the same setup.
 */
export function gameVariant(meta: GameMeta, options: { seconds?: number; size?: 'small' | 'normal' | 'big'; level?: 'easy' | 'normal' | 'hard' | 'all'; mode?: string } = {}, /** Starter-deck words of one level (a1…c2, mix): a table of their own; my own words: none. */ words?: string): string {
  const parts: string[] = []
  if (words) parts.push(`w${words}`)
  if (meta.modes && options.mode && options.mode !== meta.modes[0] && meta.modes.includes(options.mode)) parts.push(`m${options.mode}`)
  if (meta.levels && options.level && options.level !== 'normal') parts.push(options.level)
  if (meta.seconds && options.seconds && options.seconds !== meta.seconds) parts.push(`t${options.seconds}`)
  if (meta.sizes && options.size && options.size !== 'normal') parts.push(options.size)
  return parts.join('-')
}

/** Where a best is kept on the device: the game, and its setup when not the usual one. */
export function bestKey(game: GameId, variant = ''): string {
  return variant ? `${game}:${variant}` : game
}

/** A key back into the game and its setup. */
export function fromBestKey(key: string): { game: GameId; variant: string } {
  const [game, variant = ''] = key.split(':')
  return { game: game as GameId, variant }
}

/** A setup in words: "30 sec", "Big", "2 min · Small". Empty for the usual one. */
export function variantLabel(variant: string, t: (key: string, options?: Record<string, unknown>) => string): string {
  if (!variant) return ''
  return variant
    .split('-')
    .map((part) => {
      if (part.startsWith('t')) {
        const seconds = Number(part.slice(1))
        return seconds >= 60 && seconds % 60 === 0 ? t('games.setup.minutes', { count: seconds / 60 }) : t('games.setup.seconds', { count: seconds })
      }
      if (part === 'easy' || part === 'hard' || part === 'all') return t(`games.setup.levels.${part}`)
      if (part.startsWith('wmyg')) return t('games.setup.groupRecord')
      if (part.startsWith('wmy')) return t('games.setup.mineLevelRecord', { level: part.slice(3).toUpperCase() })
      if (part.startsWith('w')) return part === 'wmix' ? t('games.setup.wordsMix') : t('games.setup.wordsLevel', { level: part.slice(1).toUpperCase() })
      if (part.startsWith('m')) return t(`games.setup.modes.${part.slice(1)}`)
      return t(`games.setup.sizes.${part}`)
    })
    .join(' · ')
}

/**
 * The right answers a round is paid for (2 XP each on the server, at most 40): what the game
 * reported, less half an answer for each hint taken — a letter shown, a clue opened. A game that
 * reports nothing scores one point per right answer, so its score is the count.
 */
export function rewardedAnswers(meta: GameMeta, score: number, report?: { right: number; hints?: number }): number {
  if (report) return Math.max(0, Math.floor(report.right - (report.hints ?? 0) / 2))
  return meta.better === 'lower' ? 0 : Math.max(0, Math.round(score))
}

export function gameMeta(id: string): GameMeta | undefined {
  return GAMES.find((game) => game.id === id)
}

/** "42 points" or "95 seconds", by how the game is scored. */
export function formatScore(game: GameMeta, score: number, t: (key: string, options?: Record<string, unknown>) => string): string {
  return game.better === 'lower' ? t('games.seconds', { count: score }) : t('games.points', { count: score })
}

export type GameWord = StudyWord

/** Words that are a single run of English letters, upper-cased, within the length range. */
export function letterWords(words: readonly GameWord[], [min, max]: [number, number]): GameWord[] {
  const seen = new Set<string>()
  return words.filter((word) => {
    const text = word.word.trim().toUpperCase()
    if (!lettersOnly(text) || text.length < min || text.length > max || seen.has(text) || !word.translation.trim()) return false
    seen.add(text)
    return true
  })
}

/** The words a game can use from a pool. */
export function playable(game: GameMeta, words: readonly GameWord[]): GameWord[] {
  // Two words with one translation can't be told apart in a pair or in the rain: the first stays.
  const seenTr = new Set<string>()
  const withTranslation = words.filter((word) => {
    const tr = word.translation.trim().toLowerCase()
    if (!word.word.trim() || !tr || seenTr.has(tr)) return false
    seenTr.add(tr)
    return true
  })
  if (game.examples) return withTranslation.filter((word) => makeCloze(word) !== null)
  if (game.topics) {
    const sorted = withTranslation.filter((word) => (word.category ?? '').trim())
    return oddRound(sorted) ? sorted : []
  }
  return game.letters ? letterWords(withTranslation, game.letters) : withTranslation
}

// ---------- the word pool ----------

export type DeckLevel = 'mix' | 'a1' | 'a2' | 'b1' | 'b2' | 'c1' | 'c2'
/** My words: 'all', a level ("B1") or one of my groups ("g:<id>"); see wordScope. */
export type MineLevel = string

/** My words of one level ('all': all of them); words without a level only count for 'all'. */
export function mineOfLevel<T extends { id: string; level?: string }>(words: T[], level: MineLevel, groups: ReadonlyArray<{ id: string; word_ids: string[] }> = []): T[] {
  return inScope(words, level, groups)
}
export const DECK_LEVELS: DeckLevel[] = ['mix', 'a1', 'a2', 'b1', 'b2', 'c1', 'c2']

let deckCache: GameWord[] | null = null

/** The starter decks, readable without an account, so guests can play too. */
export async function loadDeckWords(level: DeckLevel): Promise<GameWord[]> {
  if (!deckCache) {
    if (!supabase) return []
    const { data, error } = await supabase.from('deck_words').select('id, deck, word, translation, translation_es, translation_en, pronunciation, example, category, lang').order('deck').order('sort')
    if (error) throw error
    deckCache = (data ?? []).map((row) => ({
      id: `deck-${row.id}`,
      word: row.word as string,
      translation: row.translation as string,
      translation_es: (row.translation_es as string) ?? '',
      translation_en: (row.translation_en as string) ?? '',
      pronunciation: row.pronunciation as string,
      examples: row.example as string,
      explanation: '',
      category: row.category as string,
      deck: row.deck as string,
      lang: row.lang as string,
    })) as Array<GameWord & { deck: string; lang: string; translation_es: string; translation_en: string }>
  }
  // Only the decks of the language being learnt.
  const lang = targetLang()
  // The translation in the reader's language (see deckTranslation), Ukrainian when there's none.
  const tr = deckTranslation()
  const mine = (deckCache as Array<GameWord & { deck: string; lang: string; translation_es: string; translation_en: string }>)
    .filter((word) => word.lang === lang)
    .map((word) => {
      const other = tr === 'es' ? word.translation_es : tr === 'en' ? word.translation_en : ''
      return other ? { ...word, translation: other } : word
    })
  return level === 'mix' ? mine : mine.filter((word) => word.deck === level)
}

// ---------- settings and best scores ----------

type GamesState = {
  source: 'mine' | 'deck'
  level: DeckLevel
  /** My own words of one language level only (from Notion, the reader or Gemini); 'all': every one. */
  mineLevel: MineLevel
  setMineLevel: (level: MineLevel) => void
  /** Best scores by game, and by game and setup ("speed:t30"); see bestKey. */
  best: Partial<Record<string, number>>
  /** The account these bests belong to (unset: played signed out on this device). */
  owner?: string
  /** Games pinned to the top of the Games page and under Profile in the side menu, in order. */
  pinned: GameId[]
  togglePin: (game: GameId) => void
  setSource: (source: 'mine' | 'deck') => void
  setLevel: (level: DeckLevel) => void
  /** Saves a score; true when it beats the best so far. */
  record: (game: GameId, score: number, variant?: string) => boolean
}

export const useGames = create<GamesState>()(
  persist(
    (set, get) => ({
      source: 'mine',
      // A first game uses everyday words; "all levels" (up to C2) is one tap away.
      level: 'a2',
      mineLevel: 'all',
      setMineLevel: (mineLevel) => set({ mineLevel }),
      best: {},
      pinned: [],
      togglePin: (game) => {
        const pinned = get().pinned
        set({ pinned: pinned.includes(game) ? pinned.filter((id) => id !== game) : [...pinned, game] })
      },
      setSource: (source) => set({ source }),
      setLevel: (level) => set({ level }),
      record: (game, score, variant = '') => {
        const meta = gameMeta(game)
        const key = bestKey(game, variant)
        const previous = get().best[key]
        // Nothing scored is not a record, even as the first game.
        if (meta?.better !== 'lower' && score <= 0) return false
        const better = previous === undefined || (meta?.better === 'lower' ? score < previous : score > previous)
        if (better) set({ best: { ...get().best, [key]: score } })
        return better
      },
    }),
    {
      name: 'lexicove-games',
      version: 1,
      // Balloons took the place of the old letter-guessing game; its best score carries over.
      migrate: (state, version) => {
        const saved = state as { best?: Record<string, number> }
        if (version < 1 && saved.best && 'hangman' in saved.best) {
          const { hangman, ...rest } = saved.best
          saved.best = { ...rest, balloons: hangman }
        }
        return saved as GamesState
      },
    },
  ),
)

// ---------- Wordle ----------

export type Mark = 'hit' | 'near' | 'miss'

/** Green for the right letter in the right place, yellow for a letter that is elsewhere, counting repeats. */
export function wordleMarks(guess: string, answer: string): Mark[] {
  const g = guess.toUpperCase()
  const a = answer.toUpperCase()
  const marks: Mark[] = Array.from({ length: g.length }, () => 'miss')
  const left = new Map<string, number>()
  for (let i = 0; i < a.length; i++) {
    if (g[i] === a[i]) marks[i] = 'hit'
    else left.set(a[i]!, (left.get(a[i]!) ?? 0) + 1)
  }
  for (let i = 0; i < g.length; i++) {
    if (marks[i] === 'hit') continue
    const count = left.get(g[i]!) ?? 0
    if (count > 0) {
      marks[i] = 'near'
      left.set(g[i]!, count - 1)
    }
  }
  return marks
}

// ---------- Anagrams ----------

/** The letters of a word in a new order (never the original one, when there is another). */
export function scramble(word: string, random = Math.random): string {
  const letters = word.toUpperCase().split('')
  if (new Set(letters).size < 2) return letters.join('')
  for (let i = 0; i < 20; i++) {
    const mixed = shuffle(letters, random).join('')
    if (mixed !== word.toUpperCase()) return mixed
  }
  return [...letters].reverse().join('')
}

// ---------- Crossword ----------

export type Direction = 'across' | 'down'
export type CrosswordEntry = { word: string; clue: string; row: number; col: number; dir: Direction; number: number }
export type Crossword = { width: number; height: number; entries: CrosswordEntry[] }

const key = (row: number, col: number) => `${row},${col}`

/**
 * A small crossword from the words: each new word crosses one already placed, with no two words
 * touching side by side. Tries a few orders and keeps the fullest grid.
 */
export function buildCrossword(words: ReadonlyArray<{ word: string; clue: string }>, max = 8, random = Math.random): Crossword | null {
  let best: Array<Omit<CrosswordEntry, 'number'>> = []
  const pool = words
    .map((w) => ({ word: w.word.trim().toUpperCase(), clue: w.clue }))
    .filter((w, i, all) => lettersOnly(w.word) && w.word.length >= 3 && w.word.length <= 12 && all.findIndex((o) => o.word === w.word) === i)

  for (let attempt = 0; attempt < 25 && best.length < max; attempt++) {
    const order = shuffle(pool, random)
    // A longer word in the middle gives the others more to hang on.
    order.sort((a, b) => b.word.length - a.word.length)
    const head = order.slice(0, 3)
    const rest = shuffle(order.slice(3), random)
    const placed = place([...shuffle(head, random), ...rest], max)
    if (placed.length > best.length) best = placed
  }
  if (best.length < 3) return null

  const minRow = Math.min(...best.map((e) => e.row))
  const minCol = Math.min(...best.map((e) => e.col))
  const shifted = best.map((e) => ({ ...e, row: e.row - minRow, col: e.col - minCol }))
  const width = Math.max(...shifted.map((e) => e.col + (e.dir === 'across' ? e.word.length : 1)))
  const height = Math.max(...shifted.map((e) => e.row + (e.dir === 'down' ? e.word.length : 1)))

  // Numbers go in reading order; words starting on the same square share one.
  const starts = [...new Set(shifted.map((e) => key(e.row, e.col)))].sort((a, b) => {
    const [ar, ac] = a.split(',').map(Number)
    const [br, bc] = b.split(',').map(Number)
    return ar! - br! || ac! - bc!
  })
  const entries = shifted.map((e) => ({ ...e, number: starts.indexOf(key(e.row, e.col)) + 1 }))
  return { width, height, entries }
}

function place(order: ReadonlyArray<{ word: string; clue: string }>, max: number): Array<Omit<CrosswordEntry, 'number'>> {
  const cells = new Map<string, { letter: string; dirs: Set<Direction> }>()
  const placed: Array<Omit<CrosswordEntry, 'number'>> = []

  const put = (word: string, clue: string, row: number, col: number, dir: Direction) => {
    for (let i = 0; i < word.length; i++) {
      const r = dir === 'down' ? row + i : row
      const c = dir === 'across' ? col + i : col
      const cell = cells.get(key(r, c)) ?? { letter: word[i]!, dirs: new Set<Direction>() }
      cell.dirs.add(dir)
      cells.set(key(r, c), cell)
    }
    placed.push({ word, clue, row, col, dir })
  }

  const fits = (word: string, row: number, col: number, dir: Direction): number => {
    const dr = dir === 'down' ? 1 : 0
    const dc = dir === 'across' ? 1 : 0
    // Nothing right before or after the word.
    if (cells.has(key(row - dr, col - dc)) || cells.has(key(row + dr * word.length, col + dc * word.length))) return -1
    let crossings = 0
    for (let i = 0; i < word.length; i++) {
      const r = row + dr * i
      const c = col + dc * i
      const cell = cells.get(key(r, c))
      if (cell) {
        if (cell.letter !== word[i] || cell.dirs.has(dir)) return -1
        crossings++
      } else {
        // A new letter mustn't sit beside another word.
        if (cells.has(key(r + dc, c + dr)) || cells.has(key(r - dc, c - dr))) return -1
      }
    }
    return crossings
  }

  for (const { word, clue } of order) {
    if (placed.length >= max) break
    if (placed.length === 0) {
      put(word, clue, 0, 0, 'across')
      continue
    }
    let choice: { row: number; col: number; dir: Direction; crossings: number } | null = null
    for (const [cellKey, cell] of cells) {
      const [r, c] = cellKey.split(',').map(Number) as [number, number]
      for (let i = 0; i < word.length; i++) {
        if (word[i] !== cell.letter) continue
        for (const dir of ['across', 'down'] as const) {
          if (cell.dirs.has(dir)) continue
          const row = dir === 'down' ? r - i : r
          const col = dir === 'across' ? c - i : c
          const crossings = fits(word, row, col, dir)
          if (crossings > 0 && (!choice || crossings > choice.crossings)) choice = { row, col, dir, crossings }
        }
      }
    }
    if (choice) put(word, clue, choice.row, choice.col, choice.dir)
  }
  return placed
}

// ---------- Word search ----------

export type SearchWord = { word: string; clue: string; cells: Array<[number, number]> }
export type WordSearch = { size: number; grid: string[][]; words: SearchWord[] }

const SEARCH_DIRECTIONS: Array<[number, number]> = [
  [0, 1],
  [1, 0],
  [1, 1],
  [-1, 1],
]

/** A square of letters hiding the words left to right, top to bottom or diagonally. */
export function buildWordSearch(words: ReadonlyArray<{ word: string; clue: string }>, size = 10, count = 7, random = Math.random): WordSearch {
  const grid: Array<Array<string | null>> = Array.from({ length: size }, () => Array.from({ length: size }, () => null))
  const placed: SearchWord[] = []
  const pool = shuffle(
    words.map((w) => ({ word: w.word.trim().toUpperCase(), clue: w.clue })).filter((w) => lettersOnly(w.word) && w.word.length >= 3 && w.word.length <= size),
    random,
  )

  for (const { word, clue } of pool) {
    if (placed.length >= count) break
    if (placed.some((p) => p.word === word)) continue
    for (let attempt = 0; attempt < 150; attempt++) {
      const [dr, dc] = SEARCH_DIRECTIONS[Math.floor(random() * SEARCH_DIRECTIONS.length)]!
      const row = Math.floor(random() * size)
      const col = Math.floor(random() * size)
      const endRow = row + dr * (word.length - 1)
      const endCol = col + dc * (word.length - 1)
      if (endRow < 0 || endRow >= size || endCol >= size) continue
      const cells: Array<[number, number]> = Array.from({ length: word.length }, (_, i) => [row + dr * i, col + dc * i])
      if (cells.some(([r, c], i) => grid[r]![c] !== null && grid[r]![c] !== word[i])) continue
      cells.forEach(([r, c], i) => (grid[r]![c] = word[i]!))
      placed.push({ word, clue, cells })
      break
    }
  }

  const alphabet = 'ABCDEFGHIJKLMNOPRSTUVWY' + LANG_INFO[targetLang()].extra
  const filled = grid.map((row) => row.map((letter) => letter ?? alphabet[Math.floor(random() * alphabet.length)]!))
  return { size, grid: filled, words: placed }
}

/** The cells of a straight line between two cells, or null when they aren't in a line. */
export function lineBetween(from: [number, number], to: [number, number]): Array<[number, number]> | null {
  const dr = Math.sign(to[0] - from[0])
  const dc = Math.sign(to[1] - from[1])
  const rows = Math.abs(to[0] - from[0])
  const cols = Math.abs(to[1] - from[1])
  if (rows !== 0 && cols !== 0 && rows !== cols) return null
  const length = Math.max(rows, cols) + 1
  return Array.from({ length }, (_, i) => [from[0] + dr * i, from[1] + dc * i])
}

/**
 * Where a line drawn from a cell ends, for a pointer at a fractional (row, col) of a size×size grid:
 * the nearest of the eight straight directions, as many cells as the pointer has gone along it.
 * A finger drawing a diagonal brushes the cells beside it; this keeps the line on the diagonal.
 */
export function snapLine(from: [number, number], row: number, col: number, size: number): [number, number] {
  const dr = row - (from[0] + 0.5)
  const dc = col - (from[1] + 0.5)
  if (Math.hypot(dr, dc) < 0.5) return from
  const turn = Math.round(Math.atan2(dr, dc) / (Math.PI / 4))
  const sr = Math.round(Math.sin((turn * Math.PI) / 4))
  const sc = Math.round(Math.cos((turn * Math.PI) / 4))
  let steps = Math.round((dr * sr + dc * sc) / (sr * sr + sc * sc))
  // Not past the edge of the grid.
  while (steps > 0) {
    const r = from[0] + sr * steps
    const c = from[1] + sc * steps
    if (r >= 0 && r < size && c >= 0 && c < size) break
    steps--
  }
  return [from[0] + sr * steps, from[1] + sc * steps]
}

/** How much a word needs practice: forgotten often, due or overdue, hard, still being relearnt. */
export function weakness(progress: ProgressLike | undefined, now: number): number {
  if (!progress) return 1 // not studied yet: a little more than a word already known well
  let score = progress.lapses * 3 + progress.difficulty / 2
  if (Date.parse(progress.due) <= now) score += 3
  if (progress.state === 3) score += 2
  if (progress.stability > 30) score -= 2
  return score
}

export type ProgressLike = { lapses: number; difficulty: number; due: string; state: number; stability: number }

/**
 * The words for a game, leaning on the ones that need practice: about 60% of the pool are the
 * weakest by weakness(), the rest drawn at random so a game never feels like a punishment.
 * A small library is returned as it is.
 */
export function favourWeak<T extends { id: string }>(words: readonly T[], progress: ReadonlyMap<string, ProgressLike>, size = 30, now = Date.now(), random = Math.random): T[] {
  if (words.length <= size) return [...words]
  const ranked = [...words].sort((a, b) => weakness(progress.get(b.id), now) - weakness(progress.get(a.id), now))
  const weak = ranked.slice(0, Math.ceil(size * 0.6))
  const rest = ranked.slice(weak.length)
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const swap = rest[i]!
    rest[i] = rest[j]!
    rest[j] = swap
  }
  return [...weak, ...rest.slice(0, size - weak.length)]
}

// ---------- Odd one out ----------

/**
 * Topics that are too close to tell apart in a round (phrasal verbs and everyday verbs are both
 * verbs), folded into one family. The odd word always comes from another family.
 */
export function topicFamily(category: string): string {
  const name = category.replace(/^[^\p{L}]+/u, '').toLowerCase()
  if (/verb|action/.test(name)) return 'verbs'
  if (/abstract|study|school|grammar|phrase|communication|slang/.test(name)) return 'abstract'
  if (/place|direction|movement/.test(name)) return 'places'
  if (/money|shopping|work|business/.test(name)) return 'money'
  if (/tech|device|internet/.test(name)) return 'tech'
  if (/feeling|relationship|family|people/.test(name)) return 'people'
  return name
}

export type OddRound = { words: GameWord[]; odd: number }

/** Words grouped by topic family, only families with at least three words. */
export function oddGroups(words: readonly GameWord[]): Map<string, GameWord[]> {
  const groups = new Map<string, GameWord[]>()
  for (const word of words) {
    const category = (word.category ?? '').trim()
    if (!category) continue
    const family = topicFamily(category)
    groups.set(family, [...(groups.get(family) ?? []), word])
  }
  return groups
}

/** One round: three words of one topic and one of another, shuffled; null if the words can't make one. */
export function oddRound(words: readonly GameWord[], random = Math.random): OddRound | null {
  const groups = oddGroups(words)
  const big = [...groups.entries()].filter(([, list]) => list.length >= 3)
  if (big.length === 0 || groups.size < 2) return null
  const pick = <T,>(list: readonly T[]) => list[Math.floor(random() * list.length)]!
  const [family, list] = pick(big)
  const three = shuffle(list, random).slice(0, 3)
  const others = words.filter((w) => w.category && topicFamily(w.category) !== family)
  if (others.length === 0) return null
  const odd = pick(others)
  const round = shuffle([...three, odd], random)
  return { words: round, odd: round.indexOf(odd) }
}
