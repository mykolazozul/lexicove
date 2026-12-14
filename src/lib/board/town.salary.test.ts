import { describe, expect, it } from 'vitest'
import { CELLS, newTown, playTown, townBotMove, SALARY, type TownState } from './town'

describe('town salary', () => {
  it('pays 200 every time a pawn passes or lands on Start, in many bot games', () => {
    let checked = 0
    for (let game = 0; game < 60; game++) {
      let s: TownState = newTown(game % 2 ? 'townClassic' : 'townQuick', 2 + (game % 3))
      for (let k = 0; k < 800 && s.winner === null; k++) {
        const before = s
        s = playTown(s, townBotMove(s, 'normal'))
        const moves = s.events.filter((e) => e.kind === 'move' && !e.jump && e.steps > 0)
        for (const m of moves) {
          if (m.kind !== 'move') continue
          if (m.from + m.steps >= CELLS.length) {
            checked++
            expect(s.events.some((e) => e.kind === 'salary' && e.player === m.player), JSON.stringify({ m, events: s.events, money: [before.money, s.money] })).toBe(true)
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(100)
    expect(SALARY).toBe(200)
  })
})

describe('town jam', () => {
  it('a double that ends in the jam gives no second roll, even with a free pass', () => {
    for (let game = 0; game < 200; game++) {
      let s: TownState = newTown('townClassic', 3)
      for (let k = 0; k < 600 && s.winner === null; k++) {
        const turn = s.turn
        s = playTown(s, townBotMove(s, 'normal'))
        if (s.events.some((e) => e.kind === 'freed' || e.kind === 'jam') && s.events.some((e) => e.kind === 'roll')) {
          let t = s
          while (t.phase !== 'act' && t.winner === null && t.turn === turn) t = playTown(t, townBotMove(t, 'normal'))
          if (t.phase === 'act' && t.turn === turn && !t.auction && !t.offer) {
            const after = playTown(t, { kind: 'end' })
            if (!after.out[turn]) expect(after.turn).not.toBe(turn)
          }
        }
      }
    }
  })
})
