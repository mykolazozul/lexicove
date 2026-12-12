import { describe, expect, it } from 'vitest'
import { checkersBotMove, checkersResult, legalCheckers, newCheckers, playCheckers, type CheckersState, type CheckersVariant } from './checkers'

/** A board from a picture: rows top (black's side) to bottom, '.' empty. */
function board(variant: CheckersVariant, rows: string[], turn: 'w' | 'b' = 'w'): CheckersState {
  const s = newCheckers(variant)
  const size = s.size
  const b: string[] = new Array(size * size).fill('')
  rows.forEach((line, i) => {
    ;[...line].forEach((ch, col) => {
      if (ch !== '.') b[(size - 1 - i) * size + col] = ch
    })
  })
  return { ...s, board: b, turn }
}
const sq = (s: CheckersState, name: string) => 'abcdefghij'.indexOf(name[0]!) + (Number(name.slice(1)) - 1) * s.size

describe('checkers', () => {
  it('starts with 12 men a side (20 on the big board) and 7 first moves', () => {
    const s = newCheckers('ukrainian')
    expect(s.board.filter((p) => p === 'w').length).toBe(12)
    expect(legalCheckers(s).length).toBe(7)
    expect(newCheckers('international').board.filter((p) => p === 'b').length).toBe(20)
    expect(legalCheckers(newCheckers('international')).length).toBe(9)
  })

  it('makes taking a must, backwards too in Ukrainian rules but not in English', () => {
    const rows = ['........', '........', '........', '........', '........', '...w....', '....b...', '........']
    // White man on d3, black man on e2: Ukrainian takes backwards (d3xf1), English can't.
    const uk = board('ukrainian', rows)
    expect(legalCheckers(uk)).toEqual([{ path: [sq(uk, 'd3'), sq(uk, 'f1')], taken: [sq(uk, 'e2')] }])
    const en = board('english', rows)
    expect(legalCheckers(en).every((m) => m.taken.length === 0)).toBe(true)
  })

  it('takes several in a row, and a flying king takes from far', () => {
    const s = board('ukrainian', ['........', '........', '...b.b..', '........', '...b....', '..w.....', '........', '........'])
    const moves = legalCheckers(s)
    expect(moves.some((m) => m.taken.length === 2)).toBe(true)
    const king = board('ukrainian', ['........', '........', '........', '....b...', '........', '........', '........', 'W.......'])
    expect(legalCheckers(king).every((m) => m.taken.includes(sq(king, 'e5')))).toBe(true)
    expect(legalCheckers(king).length).toBe(3)
  })

  it('international rules: the longest line is a must', () => {
    const rows = ['..........', '..........', '..........', '..........', '...b.b....', '..........', '...b......', '..w.....b.', '.......w..', '..........']
    const s = board('international', rows)
    const most = Math.max(...legalCheckers(s).map((m) => m.taken.length))
    expect(legalCheckers(s).every((m) => m.taken.length === most)).toBe(true)
  })

  it('crowns a man on the far row; giveaway is won by losing everything', () => {
    const s = board('ukrainian', ['........', '.w......', '........', '........', '........', '........', '........', '......b.'])
    const after = playCheckers(s, legalCheckers(s).find((m) => m.path.at(-1) === sq(s, 'a8'))!)
    expect(after.board[sq(s, 'a8')]).toBe('W')
    const give = board('giveaway', ['........', '........', '........', '........', '........', '...b....', '..w.....', '........'])
    const taken = playCheckers(give, legalCheckers(give)[0]!)
    // Black has nothing left after white takes, so black wins.
    expect(checkersResult(taken)).toMatchObject({ over: true, winner: 'b' })
  })

  it('the bot takes what it can and answers fast', () => {
    const s = board('ukrainian', ['........', '........', '........', '........', '...b....', '..w.....', '........', '........'])
    expect(checkersBotMove(s, 'normal', () => 0).taken.length).toBe(1)
    const started = performance.now()
    checkersBotMove(newCheckers('international'), 'hard')
    expect(performance.now() - started).toBeLessThan(5000)
  })
})
