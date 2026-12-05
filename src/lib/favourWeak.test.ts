import { describe, expect, it } from 'vitest'
import { favourWeak, weakness } from './games'

const now = Date.parse('2026-12-06T12:00:00Z')
const p = (lapses: number, due: string, extra: Partial<{ difficulty: number; state: number; stability: number }> = {}) => ({
  lapses,
  due,
  difficulty: extra.difficulty ?? 5,
  state: extra.state ?? 2,
  stability: extra.stability ?? 10,
})

describe('weakness', () => {
  it('ranks forgotten and overdue words above solid ones', () => {
    const forgotten = weakness(p(4, '2026-12-01T00:00:00Z', { state: 3 }), now)
    const solid = weakness(p(0, '2027-02-01T00:00:00Z', { stability: 60, difficulty: 2 }), now)
    expect(forgotten).toBeGreaterThan(solid)
  })
})

describe('favourWeak', () => {
  const words = Array.from({ length: 50 }, (_, i) => ({ id: `w${i}` }))
  const progress = new Map(words.map((w, i) => [w.id, i < 5 ? p(5, '2026-11-01T00:00:00Z') : p(0, '2027-03-01T00:00:00Z', { stability: 50 })]))

  it('always puts the weakest words in the pool', () => {
    const pool = favourWeak(words, progress, 20, now, () => 0.5)
    expect(pool).toHaveLength(20)
    for (const id of ['w0', 'w1', 'w2', 'w3', 'w4']) expect(pool.map((w) => w.id)).toContain(id)
  })

  it('keeps a small library whole', () => {
    expect(favourWeak(words.slice(0, 10), progress, 20, now)).toHaveLength(10)
  })
})
