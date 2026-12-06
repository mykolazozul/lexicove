import { describe, expect, it } from 'vitest'
import { FAMILIES, familyQuestion, familyRounds, splitForm } from './wordFamilies'

function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648
    return s / 2147483648
  }
}

describe('word families', () => {
  it('lists each root once, with no two words of a kind in a family', () => {
    const roots = FAMILIES.map((f) => f.root)
    expect(new Set(roots).size).toBe(roots.length)
    for (const family of FAMILIES) {
      const kinds = family.forms.map((f) => f.kind)
      expect(new Set(kinds).size, family.root).toBe(kinds.length)
      for (const form of family.forms) expect(form.word).not.toBe(family.root)
    }
  })

  it('every word shows the piece it was made with', () => {
    for (const family of FAMILIES) {
      for (const form of family.forms) {
        const { piece } = splitForm(form)
        expect(piece, form.word).toBe(form.affix.replace(/-/g, ''))
      }
    }
  })

  it('offers four pieces of four kinds, the right one among them, all prefixes or all suffixes', () => {
    const random = seeded(7)
    for (const family of FAMILIES) {
      for (const form of family.forms) {
        const q = familyQuestion(family, form, random)
        expect(q.options).toHaveLength(4)
        expect(q.options).toContain(form.affix)
        expect(new Set(q.options).size).toBe(4)
        const prefix = form.affix.endsWith('-')
        for (const option of q.options) expect(option.endsWith('-')).toBe(prefix)
      }
    }
  })

  it("puts the families of the player's own words first", () => {
    const rounds = familyRounds(new Set(['helpful']), seeded(2))
    expect(rounds.slice(0, 3).every((r) => r.family.root === 'help')).toBe(true)
    expect(rounds.length).toBe(FAMILIES.reduce((n, f) => n + f.forms.length, 0))
  })
})
