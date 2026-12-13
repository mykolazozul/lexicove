import { describe, expect, it } from 'vitest'
import { R, newPool, playPool, poolBotMove, simulate, targets, type PoolState } from './pool'

const at = (s: PoolState, id: number) => s.balls.find((b) => b.id === id)!

/** The same bot's aim every run (its error is random), so the test doesn't pass or fail by luck. */
function seeded(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

describe('pool', () => {
  it('racks each rule set', () => {
    expect(newPool('poolEight').balls).toHaveLength(16)
    expect(newPool('poolNine').balls).toHaveLength(10)
    expect(newPool('poolAmerican').balls).toHaveLength(16)
    expect(newPool('poolQuick').balls).toHaveLength(7)
  })

  it('rolls to a stop and is the same every time', () => {
    const s = newPool('poolEight')
    const a = simulate(s.balls, { angle: 0, power: 0.9, spin: 0 })
    const b = simulate(s.balls, { angle: 0, power: 0.9, spin: 0 })
    expect(a.balls).toEqual(b.balls)
    expect(a.firstHit).not.toBeNull()
  })

  it('pots a ball straight into a corner and keeps the turn', () => {
    let s = newPool('poolAmerican')
    // One ball near the far corner, the cue ball behind it in line.
    s = { ...s, broke: true, balls: [{ id: 0, x: 200, y: 80, in: false }, { id: 1, x: 230, y: 103, in: false }, { id: 2, x: 40, y: 40, in: false }] }
    const angle = Math.atan2(254 - 200, 127 - 80)
    const toBall = Math.atan2(103 - 80, 230 - 200)
    s = playPool(s, { kind: 'shoot', angle: toBall, power: 0.5, spin: 0 })
    void angle
    expect(at(s, 1).in).toBe(true)
    expect(s.potted[0]).toEqual([1])
    expect(s.turn).toBe(0)
  })

  it('a scratch hands the turn over with the cue ball in hand', () => {
    let s = newPool('poolAmerican')
    s = { ...s, broke: true, balls: [{ id: 0, x: 240, y: 113, in: false }, { id: 1, x: 40, y: 40, in: false }] }
    s = playPool(s, { kind: 'shoot', angle: Math.atan2(127 - 113, 254 - 240), power: 0.4, spin: 0 })
    expect(s.last?.foul).toBe('scratch')
    expect(s.turn).toBe(1)
    expect(s.inHand).toBe(true)
    s = playPool(s, { kind: 'place', x: 100, y: 60 })
    expect(at(s, 0).x).toBe(100)
  })

  it('nine ball: the lowest ball first, or it’s a foul', () => {
    let s = newPool('poolNine')
    s = { ...s, broke: true, balls: [{ id: 0, x: 60, y: 63, in: false }, { id: 2, x: 120, y: 63, in: false }, { id: 3, x: 200, y: 30, in: false }, { id: 9, x: 200, y: 100, in: false }] }
    expect(targets(s)).toEqual([2])
    const wrong = playPool({ ...s, balls: [{ id: 0, x: 60, y: 63, in: false }, { id: 2, x: 120, y: 20, in: false }, { id: 3, x: 120, y: 63, in: false }] }, { kind: 'shoot', angle: 0, power: 0.3, spin: 0 })
    expect(wrong.last?.foul).toBe('wrongFirst')
  })

  it('eight ball: potting the 8 early loses', () => {
    let s = newPool('poolEight')
    s = { ...s, broke: true, groups: ['solid', 'stripe'], balls: [{ id: 0, x: 200, y: 80, in: false }, { id: 8, x: 230, y: 103, in: false }, { id: 1, x: 40, y: 40, in: false }] }
    s = playPool(s, { kind: 'shoot', angle: Math.atan2(103 - 80, 230 - 200), power: 0.5, spin: 0 })
    expect(s.winner).toBe(1)
    expect(s.reason).toBe('eightEarly')
  })

  it('bots finish games in every rule set', () => {
    for (const variant of ['poolQuick', 'poolNine', 'poolAmerican', 'poolEight'] as const) {
      let s = newPool(variant)
      const random = seeded(7)
      for (let i = 0; i < 1500 && s.winner === null; i++) s = playPool(s, poolBotMove(s, "hard", random))
      expect(s.winner).not.toBeNull()
      // No two balls overlap at the end.
      const on = s.balls.filter((b) => !b.in)
      for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) expect(Math.hypot(on[i]!.x - on[j]!.x, on[i]!.y - on[j]!.y)).toBeGreaterThan(R * 2 - 0.2)
    }
  }, 120_000)
})
