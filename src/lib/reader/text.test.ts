import { describe, expect, it } from 'vitest'
import { baseForms, cleanOcr, looksLikeName, neighbour, partOfSpeech, phraseAfter, sentenceAt, wordAt } from './text'

const page = 'I keep going so that I may create new encounters. Every day, I come across all kinds of books. Not everything is a winner.'

describe('wordAt', () => {
  it('finds the word under a position', () => {
    const at = page.indexOf('encounters') + 3
    expect(wordAt(page, at)?.word).toBe('encounters')
  })
  it('works on the first and last letter and right after the word', () => {
    expect(wordAt('hone my sensibilities', 0)?.word).toBe('hone')
    expect(wordAt('hone my sensibilities', 4)?.word).toBe('hone')
    expect(wordAt('hone my sensibilities', 20)?.word).toBe('sensibilities')
  })
  it('keeps apostrophes and inner hyphens, not quotes around', () => {
    expect(wordAt("I'm always", 1)?.word).toBe("I'm")
    expect(wordAt('a man-made thing', 4)?.word).toBe('man-made')
    expect(wordAt("'quoted' word", 3)?.word).toBe('quoted')
  })
  it('gives nothing between words or on numbers', () => {
    expect(wordAt('one, two', 4)).toBeNull()
    expect(wordAt('page 9 here', 5)).toBeNull()
  })
})

describe('sentenceAt', () => {
  it('cuts the sentence around the word', () => {
    expect(sentenceAt(page, page.indexOf('books'))).toBe('Every day, I come across all kinds of books.')
    expect(sentenceAt(page, page.indexOf('keep'))).toBe('I keep going so that I may create new encounters.')
    expect(sentenceAt(page, page.indexOf('winner'))).toBe('Not everything is a winner.')
  })
})

describe('baseForms', () => {
  it('tries the dictionary form', () => {
    expect(baseForms('encounters')).toContain('encounter')
    expect(baseForms('passed')).toContain('pass')
    expect(baseForms('making')).toContain('make')
    expect(baseForms('stopped')).toContain('stop')
    expect(baseForms('stories')).toContain('story')
    expect(baseForms('went')).toContain('go')
    expect(baseForms('Encounter')[0]).toBe('encounter')
  })
})

describe('cleanOcr', () => {
  it('joins broken words and lines, and drops the running title', () => {
    const raw = 'such as a cultural ideas—that are spread be-\ntween people and passed on.\n\nThe world is filled with\ncountless books.\n\nThe Creative Gene 9'
    expect(cleanOcr(raw)).toEqual(['such as a cultural ideas—that are spread between people and passed on.', 'The world is filled with countless books.'])
  })
})

describe('neighbour', () => {
  const text = 'Such encounters are acts of happenstance; they can seem like a product of fate. Next one.'
  it('steps to the very next word, short ones and punctuation included', () => {
    const start = text.indexOf('encounters')
    expect(neighbour(text, { start, end: start + 10 }, 1)?.word).toBe('are')
    expect(neighbour(text, { start, end: start + 10 }, -1)?.word).toBe('Such')
    const semi = text.indexOf('happenstance')
    expect(neighbour(text, { start: semi, end: semi + 12 }, 1)?.word).toBe('they')
  })
  it('stops only at the edges of the sentence', () => {
    const start = text.indexOf('fate')
    expect(neighbour(text, { start, end: start + 4 }, 1)).toBeNull()
    expect(neighbour(text, { start, end: start + 4 }, -1)?.word).toBe('of')
    expect(neighbour(text, { start: 0, end: 4 }, -1)).toBeNull()
  })
  it('goes word by word back through the Who Moved My Cheese sentence', () => {
    const line = 'I am thrilled to be telling you “the story behind the story” of Who Moved My Cheese? It is out.'
    let at = { start: line.indexOf('the story'), end: line.indexOf('the story') + 3 }
    const seen: string[] = []
    for (let n = neighbour(line, at, -1); n; n = neighbour(line, at, -1)) {
      seen.push(n.word)
      at = { start: n.start, end: n.end }
    }
    expect(seen).toEqual(['you', 'telling', 'be', 'to', 'thrilled', 'am', 'I'])
    // The second "the" goes back to "behind", not to the first "the".
    const second = line.indexOf('the story', line.indexOf('behind'))
    expect(neighbour(line, { start: second, end: second + 3 }, -1)?.word).toBe('behind')
    expect(neighbour(line, { start: second, end: second + 3 }, 1)?.word).toBe('story')
  })
})

describe('looksLikeName', () => {
  it('finds names inside a sentence, not first words or capitals', () => {
    const text = 'Dr Spencer Johnson wrote it. Such encounters matter. Foreword by KENNETH BLANCHARD.'
    expect(looksLikeName(text, text.indexOf('Spencer'), 'Spencer')).toBe(true)
    expect(looksLikeName(text, text.indexOf('Such'), 'Such')).toBe(false)
    expect(looksLikeName(text, 0, 'Dr')).toBe(false)
    expect(looksLikeName(text, text.indexOf('KENNETH'), 'KENNETH')).toBe(false)
    expect(looksLikeName(text, text.indexOf('encounters'), 'encounters')).toBe(false)
  })

  it('leaves ordinary words in a title-case heading alone', () => {
    const title = 'An Amazing Way to Deal with Change in Your Work and in Your Life'
    expect(looksLikeName(title, title.indexOf('Amazing'), 'Amazing')).toBe(false)
    const line = 'Yesterday we met Spencer at the station and talked for hours.'
    expect(looksLikeName(line, line.indexOf('Spencer'), 'Spencer')).toBe(true)
  })
})

describe('partOfSpeech', () => {
  it('reads the word before', () => {
    expect(partOfSpeech('looking for cheese to nourish them', 'nourish')).toBe('verb')
    expect(partOfSpeech('They had to deal with the change.', 'change')).toBe('noun')
    expect(partOfSpeech('Change happens.', 'change')).toBeUndefined()
    expect(partOfSpeech('', 'change')).toBeUndefined()
  })
})

describe('phraseAfter', () => {
  it('offers the word with the little word after it', () => {
    expect(phraseAfter('An Amazing Way to Deal with Change', 22, 'Deal')).toBe('deal with')
    expect(phraseAfter('They looked forward to it', 11, 'looked')).toBe('looked forward')
    expect(phraseAfter('A big house', 5, 'big')).toBeUndefined()
  })
})
