import { describe, expect, it } from 'vitest'
import { useGames, gameMeta, playable, bestKey, buildCrossword, rewardedAnswers, fromBestKey, GAMES, gameVariant, variantLabel, buildWordSearch, letterWords, lineBetween, scramble, snapLine, wordleMarks, type GameWord } from './games'

/** A repeatable random source, so failures can be replayed. */
function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648
    return s / 2147483648
  }
}

const WORDS = ['APPLE', 'BREAD', 'WATER', 'CHEESE', 'HORSE', 'TABLE', 'MORNING', 'TICKET', 'JOURNEY', 'SALARY'].map((word) => ({
  word,
  clue: word.toLowerCase(),
}))

describe('Wordle marks', () => {
  it('marks right places, letters elsewhere and misses', () => {
    expect(wordleMarks('CRANE', 'CHEAP')).toEqual(['hit', 'miss', 'near', 'miss', 'near'])
  })

  it('does not count a repeated letter twice', () => {
    expect(wordleMarks('LLAMA', 'HELLO')).toEqual(['near', 'near', 'miss', 'miss', 'miss'])
    expect(wordleMarks('APPLE', 'PAPER')).toEqual(['near', 'near', 'hit', 'miss', 'near'])
  })
})

describe('anagrams', () => {
  it('keeps the letters but changes the order', () => {
    const mixed = scramble('bread', seeded(1))
    expect(mixed).not.toBe('BREAD')
    expect([...mixed].sort().join('')).toBe('ABDER')
  })
})

describe('the crossword', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    it(`fits its words together without clashes (seed ${seed})`, () => {
      const puzzle = buildCrossword(WORDS, 8, seeded(seed))
      expect(puzzle).not.toBeNull()
      const grid = new Map<string, string>()
      for (const entry of puzzle!.entries) {
        for (let i = 0; i < entry.word.length; i++) {
          const r = entry.dir === 'down' ? entry.row + i : entry.row
          const c = entry.dir === 'across' ? entry.col + i : entry.col
          expect(r).toBeLessThan(puzzle!.height)
          expect(c).toBeLessThan(puzzle!.width)
          const cell = `${r},${c}`
          if (grid.has(cell)) expect(grid.get(cell)).toBe(entry.word[i])
          grid.set(cell, entry.word[i]!)
        }
      }
      // Every word after the first crosses another one.
      const crossings = puzzle!.entries.filter((entry) =>
        puzzle!.entries.some((other) => other !== entry && other.dir !== entry.dir && crosses(entry, other)),
      )
      expect(crossings.length).toBe(puzzle!.entries.length)
      expect(puzzle!.entries.length).toBeGreaterThanOrEqual(4)
    })
  }
})

function crosses(a: { row: number; col: number; dir: string; word: string }, b: { row: number; col: number; dir: string; word: string }) {
  const across = a.dir === 'across' ? a : b
  const down = a.dir === 'across' ? b : a
  return down.col >= across.col && down.col < across.col + across.word.length && across.row >= down.row && across.row < down.row + down.word.length
}

describe('the word search', () => {
  it('hides each word in a straight line', () => {
    const puzzle = buildWordSearch(WORDS, 10, 7, seeded(7))
    expect(puzzle.words.length).toBeGreaterThanOrEqual(5)
    for (const hidden of puzzle.words) {
      expect(hidden.cells.map(([r, c]) => puzzle.grid[r]![c]).join('')).toBe(hidden.word)
      expect(lineBetween(hidden.cells[0]!, hidden.cells.at(-1)!)).toEqual(hidden.cells)
    }
    expect(puzzle.grid.every((row) => row.length === 10 && row.every((letter) => /^[A-Z]$/.test(letter)))).toBe(true)
  })

  it('knows a straight line from a crooked one', () => {
    expect(lineBetween([0, 0], [2, 2])).toEqual([[0, 0], [1, 1], [2, 2]])
    expect(lineBetween([3, 1], [3, 0])).toEqual([[3, 1], [3, 0]])
    expect(lineBetween([0, 0], [1, 2])).toBeNull()
  })
})

describe('words for letter games', () => {
  it('keeps single words of plain letters in the length range', () => {
    const words = ['apple', 'look at', "don't", 'TEA', 'apple', 'kitchen'].map(
      (word, i): GameWord => ({ id: String(i), word, translation: 'x', pronunciation: '', examples: '', explanation: '', category: '' }),
    )
    expect(letterWords(words, [3, 5]).map((w) => w.word)).toEqual(['apple', 'TEA'])
  })
})

describe('drawing a line in the word search', () => {
  it('keeps a slightly wobbly diagonal on the diagonal', () => {
    // From (2,2) towards (5,5), the pointer a little off the true diagonal.
    expect(snapLine([2, 2], 5.4, 5.9, 10)).toEqual([5, 5])
    expect(snapLine([2, 2], 6.2, 5.6, 10)).toEqual([5, 5])
    // Up and to the left, and the other diagonal.
    expect(snapLine([5, 5], 2.6, 2.3, 10)).toEqual([2, 2])
    expect(snapLine([2, 7], 5.5, 4.4, 10)).toEqual([5, 4])
  })

  it('snaps rows and columns too, and stops at the edge', () => {
    expect(snapLine([3, 1], 3.8, 6.4, 10)).toEqual([3, 6])
    expect(snapLine([1, 4], 7.5, 4.9, 10)).toEqual([7, 4])
    expect(snapLine([8, 8], 12, 12, 10)).toEqual([9, 9])
    expect(snapLine([4, 4], 4.6, 4.4, 10)).toEqual([4, 4])
  })

  it('always gives a straight line', () => {
    for (let i = 0; i < 200; i++) {
      const from: [number, number] = [i % 10, (i * 7) % 10]
      const to = snapLine(from, ((i * 13) % 100) / 10, ((i * 29) % 100) / 10, 10)
      expect(lineBetween(from, to)).not.toBeNull()
    }
  })
})

describe('records by setup', () => {
  const speed = GAMES.find((g) => g.id === 'speed')!
  const crossword = GAMES.find((g) => g.id === 'crossword')!
  const t = (key: string, o?: Record<string, unknown>) => `${key}:${o?.count ?? ''}`

  it('the usual setup has no variant; other times and sizes do', () => {
    expect(gameVariant(speed)).toBe('')
    expect(gameVariant(speed, { seconds: 60 })).toBe('')
    expect(gameVariant(speed, { seconds: 30 })).toBe('t30')
    expect(gameVariant(crossword, { size: 'normal' })).toBe('')
    expect(gameVariant(crossword, { size: 'big' })).toBe('big')
    // A size means nothing for a game without sizes.
    expect(gameVariant(speed, { size: 'big' })).toBe('')
  })

  it('keys and labels go both ways', () => {
    expect(bestKey('speed')).toBe('speed')
    expect(bestKey('speed', 't30')).toBe('speed:t30')
    expect(fromBestKey('speed:t30')).toEqual({ game: 'speed', variant: 't30' })
    expect(fromBestKey('wordle')).toEqual({ game: 'wordle', variant: '' })
    expect(variantLabel('t120', t)).toBe('games.setup.minutes:2')
    expect(variantLabel('t30-big', t)).toBe('games.setup.seconds:30 · games.setup.sizes.big:')
    expect(variantLabel('', t)).toBe('')
  })
})

describe('what a round pays for', () => {
  const speed = GAMES.find((g) => g.id === 'speed')!
  const crossword = GAMES.find((g) => g.id === 'crossword')!
  it('pays for right answers, half an answer less for each hint', () => {
    expect(rewardedAnswers(crossword, 300, { right: 8, hints: 0 })).toBe(8)
    expect(rewardedAnswers(crossword, 330, { right: 8, hints: 2 })).toBe(7)
    expect(rewardedAnswers(crossword, 400, { right: 4, hints: 20 })).toBe(0)
  })
  it('a game that reports nothing is paid by its score (one point an answer)', () => {
    expect(rewardedAnswers(speed, 14)).toBe(14)
    expect(rewardedAnswers(speed, -3)).toBe(0)
    // A timed game in seconds can't say what it got right from its time alone.
    expect(rewardedAnswers(crossword, 200)).toBe(0)
  })
})

describe('difficulty', () => {
  const memory = GAMES.find((g) => g.id === 'memory')!
  const speed = GAMES.find((g) => g.id === 'speed')!
  it('an easier or harder round is a setup of its own', () => {
    expect(gameVariant(memory, { level: 'normal' })).toBe('')
    expect(gameVariant(memory, { level: 'hard' })).toBe('hard')
    // A game without levels ignores one.
    expect(gameVariant(speed, { level: 'hard' })).toBe('')
  })
})

describe('games skip words that share a translation', () => {
  it('keeps the first of two words with one translation, so pairs stay tellable apart', () => {
    const w = (id: string, word: string, translation: string) => ({ id, word, translation, pronunciation: '', examples: '', explanation: '', category: '' })
    const pairs = gameMeta('pairs')!
    const list = playable(pairs, [w('1', 'itinerant', 'мандрівний'), w('2', 'peripatetic', 'Мандрівний '), w('3', 'maze', 'лабіринт')])
    expect(list.map((x) => x.id)).toEqual(['1', '3'])
  })
  it('Wordle needs at least three words, so one word is not a game', () => {
    expect(gameMeta('wordle')!.needs).toBeGreaterThanOrEqual(3)
  })
})

describe('records', () => {
  it('a game with nothing scored is not a record', () => {
    expect(useGames.getState().record('speed', 0, 'zero-test')).toBe(false)
    expect(useGames.getState().record('speed', 3, 'zero-test')).toBe(true)
  })
})
