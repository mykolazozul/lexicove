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
