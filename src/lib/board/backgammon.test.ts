import { describe, expect, it } from 'vitest'
import { absOf, bgBotMove, legalBg, newBackgammon, playBg, type BgState } from './backgammon'

function seeded(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
}

const count = (s: BgState, side: 0 | 1) => s.points.reduce((n, v) => n + Math.max(0, side === 0 ? v : -v), 0) + s.bar[side] + s.off[side]

describe('backgammon', () => {
  it('sets up 15 checkers a side in both kinds', () => {
    for (const v of ['short', 'long'] as const) {
      const s = newBackgammon(v)
      expect(count(s, 0)).toBe(15)
      expect(count(s, 1)).toBe(15)
    }
    expect(newBackgammon('long').points[23]).toBe(15)
    expect(newBackgammon('long').points[11]).toBe(-15)
  })

  it('a roll gives two dice, a double four', () => {
    const s = playBg(newBackgammon('short'), { kind: 'roll', dice: [3, 1] })
    expect(s.dice).toEqual([3, 1])
    expect(playBg(newBackgammon('short'), { kind: 'roll', dice: [2, 2] }).dice).toEqual([2, 2, 2, 2])
  })

  it('short: hits a lone checker, which must come back in first', () => {
    let s = newBackgammon('short')
    s.points = new Array(24).fill(0)
    s.points[10] = 1 // side 0
    s.points[8] = -1 // side 1, alone
    s.points[0] = -14
    s.points[23] = 14
    s = playBg(s, { kind: 'roll', dice: [2, 5] })
    s = playBg(s, { kind: 'step', from: 10, to: 8, die: 2 })
    expect(s.bar[1]).toBe(1)
    expect(s.points[8]).toBe(1)
  })

  it('long: no landing on an enemy checker, one checker from the head per turn', () => {
    let s = playBg(newBackgammon('long'), { kind: 'roll', dice: [5, 3] })
    const froms = legalBg(s).map((m) => (m.kind === 'step' ? m.from : null))
    expect(froms.every((f) => f === 23)).toBe(true)
    s = playBg(s, { kind: 'step', from: 23, to: 18, die: 5 })
    // The second checker can't leave the head; the one that left moves on.
    expect(legalBg(s).every((m) => m.kind === 'step' && m.from === 18)).toBe(true)
  })

  it('bears off only when everyone is home', () => {
    let s = newBackgammon('short')
    s.points = new Array(24).fill(0)
    s.points[0] = 2
    s.points[3] = 1
    s.points[12] = -15
    s.off = [12, 0]
    s = playBg(s, { kind: 'roll', dice: [6, 1] })
    expect(legalBg(s).some((m) => m.kind === 'step' && m.to === 'off' && m.from === 3 && m.die === 6)).toBe(true)
  })

  it('bots play whole games of both kinds to the end', () => {
    for (const v of ['short', 'long'] as const) {
      let s = newBackgammon(v)
      const random = seeded(v === 'short' ? 5 : 9)
      for (let i = 0; i < 3000 && s.winner === null; i++) {
        s = playBg(s, bgBotMove(s, 'normal', random), random)
        expect(count(s, 0)).toBe(15)
        expect(count(s, 1)).toBe(15)
      }
      expect(s.winner).not.toBeNull()
    }
  }, 60000)

  it('maps points the same way both ways', () => {
    for (const v of ['short', 'long'] as const) for (const side of [0, 1] as const) {
      const all = [...Array(24).keys()].map((p) => absOf(v, side, p))
      expect(new Set(all).size).toBe(24)
    }
  })
})
