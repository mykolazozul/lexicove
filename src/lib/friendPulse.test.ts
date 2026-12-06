import { describe, expect, it } from 'vitest'
import { AWAY_MS, cameOnline } from './friendPulse'

describe('a friend coming online', () => {
  const now = 1_000_000_000

  it('is news after a real absence', () => {
    const { arrived } = cameOnline(['ivan'], new Set(), { ivan: now - AWAY_MS - 1000 }, now)
    expect(arrived).toEqual(['ivan'])
  })

  it('is news the first time a friend is ever seen', () => {
    expect(cameOnline(['olha'], new Set(), {}, now).arrived).toEqual(['olha'])
  })

  it('is not news after a minute away', () => {
    expect(cameOnline(['ivan'], new Set(), { ivan: now - 60_000 }, now).arrived).toEqual([])
  })

  it('is not news while they stay online', () => {
    expect(cameOnline(['ivan'], new Set(['ivan']), { ivan: now - AWAY_MS * 2 }, now).arrived).toEqual([])
  })

  it('remembers when each was last online, and forgets after a day', () => {
    const { seen } = cameOnline(['ivan'], new Set(), { olha: now - 5000, old: now - 2 * 86_400_000 }, now)
    expect(seen).toEqual({ ivan: now, olha: now - 5000 })
  })
})
