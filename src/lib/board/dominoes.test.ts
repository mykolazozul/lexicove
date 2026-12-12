import { describe, expect, it } from 'vitest'
import { dominoBotMove, endSum, legalDominoes, newDominoes, pips, playDominoes, type DominoState } from './dominoes'

function seeded(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
}

/** Plays a whole game with bots and returns the end. */
function playOut(s: DominoState): DominoState {
  for (let i = 0; i < 500 && !s.over; i++) s = playDominoes(s, dominoBotMove(s, 'hard', seeded(i + 1)))
  return s
}

describe('dominoes', () => {
  it('deals the whole set, and the highest double opens', () => {
    const s = newDominoes('draw', 2, false, seeded(7))
    expect(s.hands.flat().length + s.stock.length).toBe(28)
    expect(s.hands[0]!.length).toBe(7)
    const first = legalDominoes(s)
    expect(first).toHaveLength(1)
    const tile = first[0]!.kind === 'play' ? first[0]!.tile : null
    const doubles = s.hands.flat().filter((t) => t[0] === t[1])
    if (doubles.length) expect(tile![0]).toBe(Math.max(...doubles.map((t) => t[0])))
  })

  it('only matching tiles can be played; otherwise draw from the stock, then pass', () => {
    const s: DominoState = { ...newDominoes('draw', 2, false, seeded(1)), chain: [[6, 6]], hands: [[[1, 2], [6, 3]], [[0, 0]]], stock: [[4, 4]], turn: 0 }
    expect(legalDominoes(s)).toEqual([{ kind: 'play', tile: [6, 3], end: 'L' }])
    const stuck = { ...s, turn: 1 }
    expect(legalDominoes(stuck)).toEqual([{ kind: 'draw' }])
    expect(legalDominoes({ ...stuck, stock: [] })).toEqual([{ kind: 'pass' }])
  })

  it('turns tiles to match and scores fives', () => {
    let s: DominoState = { ...newDominoes('fives', 2, false, seeded(1)), chain: [[5, 5]], hands: [[[5, 0], [1, 1]], [[2, 3]]], stock: [], turn: 0 }
    // A double alone on the table: both its ends are the same, so the tile goes on one side.
    s = playDominoes(s, { kind: 'play', tile: [5, 0], end: 'L' })
    expect(s.chain).toEqual([[0, 5], [5, 5]])
    expect(endSum(s.chain)).toBe(10)
    expect(s.points[0]).toBe(10)
  })

  it('plays games to the end in every variant, with pairs', () => {
    for (const variant of ['draw', 'block', 'fives'] as const) {
      for (const [players, pairs] of [[2, false], [3, false], [4, true]] as const) {
        const end = playOut(newDominoes(variant, players, pairs, seeded(players * 13)))
        expect(end.over).not.toBeNull()
        // Without a stock the tiles not dealt stay out of the game.
        const dealt = variant === 'block' ? (players === 4 ? 28 : players * (players === 2 ? 7 : 6)) : 28
        expect(end.hands.flat().length + end.stock.length + end.chain.length).toBe(dealt)
      }
    }
  })

  it('a blocked game goes to the fewest pips', () => {
    const s: DominoState = { ...newDominoes('block', 2, false, seeded(3)), chain: [[6, 6]], hands: [[[0, 1]], [[2, 3], [4, 4]]], stock: [], turn: 0, passes: 1 }
    const end = playDominoes(s, { kind: 'pass' })
    expect(end.over).toMatchObject({ winner: 0, reason: 'blocked' })
    expect(pips(end.hands[1]!)).toBe(13)
  })
})
