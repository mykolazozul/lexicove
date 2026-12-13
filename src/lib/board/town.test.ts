import { describe, expect, it } from 'vitest'
import { CELLS, SALARY, START_MONEY, buildable, legalTown, newTown, playTown, rentOf, townBotMove, worth, type TownState } from './town'

const seq = (values: number[]) => {
  let i = 0
  return () => values[i++ % values.length]!
}

describe('town', () => {
  it('starts everyone at Start with money', () => {
    const s = newTown('townClassic', 3)
    expect(s.pos).toEqual([0, 0, 0])
    expect(s.money).toEqual([START_MONEY, START_MONEY, START_MONEY])
    expect(legalTown(s)).toContainEqual({ kind: 'roll' })
  })

  it('moves by the dice, offers a free plot, and buys it', () => {
    let s = newTown('townClassic', 2)
    s = playTown(s, { kind: 'roll', dice: [1, 2] })
    expect(s.pos[0]).toBe(3)
    expect(s.phase).toBe('buy')
    s = playTown(s, { kind: 'buy' })
    expect(s.owner[3]).toBe(0)
    expect(s.money[0]).toBe(START_MONEY - CELLS[3]!.price!)
    s = playTown(s, { kind: 'end' })
    expect(s.turn).toBe(1)
  })

  it('charges rent, doubled for a whole quarter', () => {
    let s = newTown('townClassic', 2)
    s = { ...s, owner: s.owner.map((o, i) => (i === 1 || i === 3 ? 0 : o)) }
    expect(rentOf(s, 3)).toBe(CELLS[3]!.rent! * 2)
    s = { ...s, turn: 1 }
    s = playTown(s, { kind: 'roll', dice: [1, 2] })
    expect(s.money[1]).toBe(START_MONEY - CELLS[3]!.rent! * 2)
    expect(s.money[0]).toBe(START_MONEY + CELLS[3]!.rent! * 2)
  })

  it('pays the salary for passing Start', () => {
    let s = newTown('townClassic', 2)
    s = { ...s, pos: [26, 0] }
    s = playTown(s, { kind: 'roll', dice: [2, 3] })
    expect(s.pos[0]).toBe(3)
    expect(s.money[0]).toBe(START_MONEY + SALARY)
  })

  it('builds evenly on a whole quarter only', () => {
    let s: TownState = newTown('townClassic', 2)
    s = { ...s, owner: s.owner.map((o, i) => (i === 1 ? 0 : o)), phase: 'act' }
    expect(buildable(s)).toEqual([])
    s = { ...s, owner: s.owner.map((o, i) => (i === 3 ? 0 : o)) }
    expect(buildable(s).sort()).toEqual([1, 3])
    s = playTown(s, { kind: 'build', cell: 1 })
    expect(buildable(s)).toEqual([3])
    expect(rentOf(s, 1)).toBe(CELLS[1]!.rent! * 4)
  })

  it('sends a third double into the jam', () => {
    let s = newTown('townClassic', 2)
    s = { ...s, doubles: 2 }
    s = playTown(s, { kind: 'roll', dice: [4, 4] })
    expect(s.pos[0]).toBe(21)
    expect(s.skip[0]).toBe(true)
  })

  it('puts taxes in the money box and gives it to whoever reaches the Treasury', () => {
    let s = newTown('townClassic', 2)
    s = playTown(s, { kind: 'roll', dice: [1, 3] })
    expect(s.pot).toBe(100)
    s = playTown(s, { kind: 'end' })
    s = { ...s, pos: [4, 10] }
    s = playTown(s, { kind: 'roll', dice: [1, 3] })
    expect(s.money[1]).toBe(START_MONEY + 100)
    expect(s.pot).toBe(0)
  })

  it('bankrupts a player who cannot pay, and the last one standing wins', () => {
    let s = newTown('townClassic', 2)
    s = { ...s, owner: s.owner.map((o, i) => (i === 26 || i === 27 ? 0 : o)), level: s.level.map((l, i) => (i === 27 ? 4 : l)), money: [START_MONEY, 10], turn: 1, pos: [0, 22] }
    s = playTown(s, { kind: 'roll', dice: [2, 3] })
    expect(s.out[1]).toBe(true)
    expect(s.winner).toBe(0)
    expect(s.reason).toBe('bankrupt')
  })

  it('ends a quick game on rounds, richest first', () => {
    let s = newTown('townQuick', 2)
    s = { ...s, round: 15, turn: 1, phase: 'act', money: [900, 1200] }
    s = playTown(s, { kind: 'end' })
    expect(s.winner).toBe(1)
    expect(s.reason).toBe('richest')
    expect(worth(s, 1)).toBe(1200)
  })

  it('bots play whole games to the end without illegal moves', () => {
    for (const level of ['easy', 'normal', 'hard'] as const) {
      const random = seq([0.13, 0.71, 0.42, 0.97, 0.05, 0.58, 0.33, 0.86])
      let s = newTown('townClassic', 4, random)
      for (let i = 0; i < 6000 && s.winner === null; i++) s = playTown(s, townBotMove(s, level, random), random)
      expect(s.money.every((m) => m >= 0)).toBe(true)
      const quick = newTown('townQuick', 3, random)
      let q = quick
      for (let i = 0; i < 4000 && q.winner === null; i++) q = playTown(q, townBotMove(q, level, random), random)
      expect(q.winner).not.toBeNull()
    }
  })
})
