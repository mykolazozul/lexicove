import { describe, expect, it } from 'vitest'
import { similar } from './dictionary'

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
