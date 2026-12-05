import { describe, expect, it } from 'vitest'
import { bookExample, clipSentence, joinExplanation, joinTranslations, tidyPronunciation } from './entry'

describe('clipSentence', () => {
  it('keeps only the sentence with the word', () => {
    const passage = 'I remember thinking then how good the story was. Who Moved My Cheese? is a story about change. It takes place in a Maze.'
    expect(clipSentence(passage, 'change')).toBe('Who Moved My Cheese? is a story about change.')
  })
  it('cuts a very long sentence around the word on spaces', () => {
    const long = `${'word '.repeat(80)}thrilled ${'more '.repeat(80)}`
    const out = clipSentence(long, 'thrilled', 60)
    expect(out).toContain('thrilled')
    expect(out.length).toBeLessThanOrEqual(62)
    expect(out.startsWith('…')).toBe(true)
    expect(out.endsWith('…')).toBe(true)
  })
  it('keeps a short passage whole', () => {
    expect(clipSentence('  I am   thrilled. ', 'thrilled')).toBe('I am thrilled.')
  })
})

describe('bookExample', () => {
  it('puts the source in brackets, not after a dash', () => {
    expect(bookExample('I am thrilled.', '📖 Book, p. 2')).toBe('I am thrilled. (📖 Book, p. 2)')
    expect(bookExample('I am thrilled.', '📖 Book', 'Я в захваті.')).toBe('I am thrilled. — Я в захваті. (📖 Book)')
  })
})

describe('joinTranslations', () => {
  it('drops repeats, including у/в twins', () => {
    expect(joinTranslations(['у захваті', 'дуже радий', 'в захваті', ''])).toBe('у захваті, дуже радий')
  })
  it('keeps at most three', () => {
    expect(joinTranslations(['a', 'b', 'c', 'd'])).toBe('a, b, c')
  })
  it('separates variants with their own punctuation by semicolons', () => {
    expect(joinTranslations(['Хто забрав мій сир?', 'Де мій сир?'])).toBe('Хто забрав мій сир?; Де мій сир?')
  })
})

describe('joinExplanation', () => {
  it('puts the note first', () => {
    expect(joinExplanation('extremely pleased', 'Вживається з to.')).toBe('Вживається з to.\nextremely pleased')
    expect(joinExplanation('extremely pleased', '')).toBe('extremely pleased')
  })
})

describe('tidyPronunciation', () => {
  it('writes r for the narrow ɹ and adds slashes', () => {
    expect(tidyPronunciation('/θɹɪld/')).toBe('/θrɪld/')
    expect(tidyPronunciation('fɪʃ')).toBe('/fɪʃ/')
    expect(tidyPronunciation('')).toBe('')
  })
})
