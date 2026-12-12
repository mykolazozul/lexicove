import { describe, expect, it } from 'vitest'
import { chessBotMove, chessResult, legalMoves, newChess, playChess, type ChessMove, type ChessState } from './chess'

/** A position from FEN, for tests. */
function fen(text: string, variant: ChessState['variant'] = 'classic'): ChessState {
  const [rows, turn, castling, ep] = text.split(' ')
  const board: string[] = new Array(64).fill('')
  rows!.split('/').forEach((row, i) => {
    let f = 0
    for (const ch of row) {
      if (/\d/.test(ch)) f += Number(ch)
      else board[(7 - i) * 8 + f++] = ch
    }
  })
  const epSq = !ep || ep === '-' ? -1 : 'abcdefgh'.indexOf(ep[0]!) + (Number(ep[1]) - 1) * 8
  return { variant, board, turn: turn as 'w' | 'b', castling: castling === '-' ? '' : castling!, ep: epSq, half: 0, checks: { w: 0, b: 0 }, seen: {}, history: [], last: null }
}

function perft(s: ChessState, depth: number): number {
  if (depth === 0) return 1
  let n = 0
  for (const m of legalMoves(s)) n += perft(playChess(s, m, false), depth - 1)
  return n
}

const sq = (name: string) => 'abcdefgh'.indexOf(name[0]!) + (Number(name[1]) - 1) * 8
const mv = (a: string, b: string, promo?: string): ChessMove => ({ from: sq(a), to: sq(b), promo })

describe('chess moves', () => {
  it('counts the known number of positions from the start', () => {
    const s = newChess()
    expect(perft(s, 1)).toBe(20)
    expect(perft(s, 2)).toBe(400)
    expect(perft(s, 3)).toBe(8902)
  })

  it('handles castling, en passant and promotion (the "Kiwipete" position)', () => {
    const s = fen('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -')
    expect(perft(s, 1)).toBe(48)
    expect(perft(s, 2)).toBe(2039)
  })

  it('finds tricky en passant and promotion cases', () => {
    expect(perft(fen('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -'), 3)).toBe(2812)
    expect(perft(fen('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq -'), 2)).toBe(264)
  })

  it('writes moves in algebraic notation and spots mate', () => {
    let s = newChess()
    for (const [a, b] of [['f2', 'f3'], ['e7', 'e5'], ['g2', 'g4'], ['d8', 'h4']] as const) s = playChess(s, mv(a, b))
    expect(s.history).toEqual(['f3', 'e5', 'g4', 'Qh4#'])
    expect(chessResult(s)).toEqual({ over: true, winner: 'b', reason: 'mate' })
  })
})

describe('chess variants', () => {
  it('king of the hill: a king on a centre square wins', () => {
    const s = playChess(fen('4k3/8/8/8/8/4K3/8/8 w - -', 'koth'), mv('e3', 'e4'))
    expect(chessResult(s)).toMatchObject({ over: true, winner: 'w', reason: 'hill' })
  })

  it('three checks win', () => {
    const s = fen('4k3/8/8/8/8/8/8/4K2R w - -', 'threeCheck')
    s.checks.w = 2
    expect(chessResult(playChess(s, mv('h1', 'h8')))).toMatchObject({ over: true, winner: 'w', reason: 'checks' })
  })

  it('antichess: taking is a must, and losing every piece wins', () => {
    const s = fen('8/8/8/3p4/4P3/8/8/8 w - -', 'antichess')
    expect(legalMoves(s)).toEqual([mv('e4', 'd5')])
    expect(chessResult(playChess(s, mv('e4', 'd5')))).toMatchObject({ over: true, winner: 'b', reason: 'noPieces' })
  })

  it('pawn battle: the first pawn to reach the end wins', () => {
    const s = fen('4k3/P7/8/8/8/8/8/4K3 w - -', 'pawns')
    expect(chessResult(playChess(s, mv('a7', 'a8')))).toMatchObject({ over: true, winner: 'w', reason: 'promoted' })
  })
})

describe('chess bot', () => {
  it('takes a free queen and finds mate in one', () => {
    expect(chessBotMove(fen('4k3/8/8/3q4/4P3/8/8/4K3 w - -'), 'normal', () => 0)).toEqual(mv('e4', 'd5'))
    expect(chessBotMove(fen('6k1/5ppp/8/8/8/8/8/R5K1 w - -'), 'normal', () => 0)).toEqual(mv('a1', 'a8'))
  })

  it('answers quickly enough at the hardest level', () => {
    const started = performance.now()
    chessBotMove(newChess(), 'hard')
    expect(performance.now() - started).toBeLessThan(6000)
  })
})
