import { describe, expect, it } from 'vitest'
import { bookLineOf, bookVocab } from './bookVocab'
import type { Chapter } from './parse'

const chapters: Chapter[] = [
  { title: 'One', blocks: [{ kind: 'p', text: 'Old words only here. Ancient ancient.' }] },
  {
    title: 'Two',
    blocks: [
      { kind: 'p', text: 'Hem wandered through the maze. Haw wanders too, and they wander again.' },
      { kind: 'p', text: 'The cheese was gone. Hem looked for cheese. The maze was dark and the maze was cold.' },
      { kind: 'p', text: 'Sniffy said nothing. Courage, courage.' },
    ],
  },
]

describe('bookVocab', () => {
  it('counts word forms together, most frequent first, from the chapter given', () => {
    const list = bookVocab(chapters, { from: 1, known: new Set(), lang: 'en' })
    expect(list.map((i) => i.word)).toEqual(['maze', 'wander', 'cheese', 'courage'])
    expect(list.find((i) => i.word === 'wander')).toMatchObject({ count: 3, sentence: 'Hem wandered through the maze.' })
    expect(list.some((i) => i.word === 'ancient')).toBe(false)
  })

  it('skips names and words already known in any form', () => {
    const list = bookVocab(chapters, { from: 1, known: new Set(['maze', 'wander']), lang: 'en' })
    expect(list.map((i) => i.word)).toEqual(['cheese', 'courage'])
    expect(list.some((i) => ['hem', 'haw', 'sniffy'].includes(i.word))).toBe(false)
  })
})

describe('bookLineOf', () => {
  it('finds the line saved from a book', () => {
    const examples = 'A maze is a puzzle — Лабіринт — це головоломка\nHem wandered through the maze. — Гем блукав лабіринтом. (Who Moved My Cheese?)'
    expect(bookLineOf(examples, 'wander')).toEqual({ sentence: 'Hem wandered through the maze.', translation: 'Гем блукав лабіринтом.', source: 'Who Moved My Cheese?' })
    expect(bookLineOf('Just an example', 'maze')).toBeNull()
  })
})
