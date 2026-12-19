import { describe, expect, it } from 'vitest'
import { markNewsSeen, RELEASES, unseenReleases } from './whatsNew'

const store = () => {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
}

describe("what's new", () => {
  it('shows nothing on a first visit, the newest to someone returning, and nothing once seen', () => {
    const fresh = store()
    expect(unseenReleases(false, fresh)).toEqual([])
    expect(unseenReleases(true, fresh)).toEqual([])
    const back = store()
    expect(unseenReleases(true, back).map((r) => r.id)).toEqual([RELEASES[0]!.id])
    markNewsSeen(back)
    expect(unseenReleases(true, back)).toEqual([])
  })
  it('lists features in every language, the same number in each', () => {
    for (const r of RELEASES) {
      expect(r.items.uk.length).toBeGreaterThan(0)
      expect(r.items.en.length).toBe(r.items.uk.length)
      expect(r.items.es.length).toBe(r.items.uk.length)
    }
  })
})
