import { describe, expect, it } from 'vitest'
import { legalTtt, newTtt, playTtt, tttBotMove, type TttState } from './tictactoe'

const play = (s: TttState, ...cells: number[]) => cells.reduce((acc, c) => playTtt(acc, c), s)

describe('noughts and crosses', () => {
  it('three in a row wins on 3×3, a full board is a draw', () => {
    const won = play(newTtt('classic'), 0, 3, 1, 4, 2)
    expect(won).toMatchObject({ over: true, winner: 0, line: [0, 1, 2] })
    const draw = play(newTtt('classic'), 0, 1, 2, 4, 3, 5, 7, 6, 8)
    expect(draw).toMatchObject({ over: true, winner: null })
  })

  it('five in a row on a 15×15 board, diagonals too', () => {
    const s = newTtt('five15')
    const d = (i: number) => i * 15 + i
    const won = play(s, d(0), 100, d(1), 101, d(2), 102, d(3), 103, d(4))
    expect(won.winner).toBe(0)
    expect(won.line).toEqual([d(0), d(1), d(2), d(3), d(4)])
  })

  it('ultimate: the square sends the other player to that board; a taken board frees the choice', () => {
    let s = play(newTtt('ultimate'), 4 * 9 + 2)
    expect(s.forced).toBe(2)
    expect(legalTtt(s).every((c) => Math.floor(c / 9) === 2)).toBe(true)
    // X takes board 0 (squares 0, 1, 2), O answering in board 0 each time.
    s = newTtt('ultimate')
    s = play(s, 0, 0 * 9 + 3, 3 * 9 + 0, 0 * 9 + 4, 4 * 9 + 0, 0 * 9 + 5, 5 * 9 + 0)
    expect(s.boards[0]).toBe('o')
  })

  it('the bot never loses at 3×3 and blocks five in a row', () => {
    // Perfect play against itself is always a draw.
    let s = newTtt('classic')
    while (!s.over) s = playTtt(s, tttBotMove(s, 'hard'))
    expect(s.winner).toBeNull()
    // O must block X's open four.
    const big = play(newTtt('five15'), 7 * 15 + 3, 0, 7 * 15 + 4, 1, 7 * 15 + 5, 2, 7 * 15 + 6)
    expect([7 * 15 + 2, 7 * 15 + 7]).toContain(tttBotMove(big, 'hard', () => 0.5))
  })

  it('plays an ultimate game to the end quickly', () => {
    let s = newTtt('ultimate')
    const started = performance.now()
    while (!s.over) s = playTtt(s, tttBotMove(s, 'normal'))
    expect(performance.now() - started).toBeLessThan(20000)
  })
})
