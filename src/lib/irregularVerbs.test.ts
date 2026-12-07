import { describe, expect, it } from 'vitest'
import { accepts, choicesFor, regularized, VERB_COUNTS, VERBS, verbsForRoom, verbsFromRoom } from './irregularVerbs'

describe('irregular verbs', () => {
  it('has no repeated verbs and the four levels', () => {
    expect(new Set(VERBS.map((v) => v.base)).size).toBe(VERBS.length)
    expect(VERB_COUNTS.easy).toBe(40)
    expect(VERB_COUNTS.hard).toBe(150)
    expect(VERB_COUNTS.all).toBe(VERBS.length)
    expect(VERBS.length).toBeGreaterThan(200)
  })

  it('accepts either of two right forms', () => {
    const learn = VERBS.find((v) => v.base === 'learn')!
    expect(accepts(learn.past, ' Learned ')).toBe(true)
    expect(accepts(learn.past, 'learnt')).toBe(true)
    expect(accepts(learn.past, 'learn')).toBe(false)
  })

  it('offers four different choices with the right one among them', () => {
    for (const verb of VERBS.slice(0, 60)) {
      const choices = choicesFor(verb, 'past', Math.random)
      expect(new Set(choices).size).toBe(4)
      expect(choices.filter((c) => verb.past.includes(c))).toHaveLength(1)
    }
  })

  it('makes the regular-looking guess', () => {
    expect(regularized('go')).toBe('goed')
    expect(regularized('fly')).toBe('flied')
    expect(regularized('make')).toBe('maked')
  })

  it('brings a duel room its verbs back in the same order', () => {
    const words = verbsForRoom(VERB_COUNTS.normal, Math.random)
    expect(words.length).toBe(60)
    expect(verbsFromRoom(words)!.map((v) => v.base)).toEqual(words.map((w) => w.word))
    expect(verbsFromRoom([{ word: 'go', category: 'travel' }])).toBeNull()
  })
})
