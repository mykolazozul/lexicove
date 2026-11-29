import { describe, expect, it } from 'vitest'
import { bestMatch, similar } from './dictionary'

const words = [
  { word: 'look forward to', translation: 'чекати з нетерпінням' },
  { word: 'look', translation: 'дивитися' },
  { word: 'breeze', translation: 'легкий вітерець' },
  { word: 'Serendipity', translation: 'щаслива випадковість' },
]

describe('similar', () => {
  it('puts the same word first, whatever the case', () => {
    expect(similar(words, 'LOOK')[0]?.word).toBe('look')
    expect(similar(words, 'serendipity')[0]?.word).toBe('Serendipity')
  })

  it('finds words that contain it and translations', () => {
    expect(similar(words, 'look').map((w) => w.word)).toEqual(['look', 'look forward to'])
    expect(similar(words, 'вітер')[0]?.word).toBe('breeze')
  })

  it('needs two letters', () => {
    expect(similar(words, 'l')).toEqual([])
  })
})

describe('bestMatch', () => {
  it('skips page titles, capitalised and sentence-long answers', () => {
    expect(
      bestMatch('hone', [
        { translation: 'Хонінгування', quality: 80, match: 0.98, 'created-by': 'Wikipedia' },
        { translation: 'відточувати', quality: 70, match: 0.85, 'created-by': 'MT!' },
        { translation: 'PUH-HONE-OH', quality: 74, match: 0.58 },
      ]),
    ).toBe('відточувати')
    expect(bestMatch('happenstance', [{ translation: 'випадок', quality: 70, match: 0.85 }, { translation: '- Просто випадковість, що я був тут сьогодні ввечері.', quality: 74, match: 0.34 }])).toBe('випадок')
  })
  it('leaves sentences to the main answer', () => {
    expect(bestMatch('I keep going so that I may create new encounters', [{ translation: 'x', match: 1 }])).toBeNull()
  })
})
