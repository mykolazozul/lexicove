import { describe, expect, it } from 'vitest'
import { buildQuest, questSentences } from './quest'

const chapter = [
  { kind: 'h' as const, text: 'Chapter One' },
  {
    kind: 'p' as const,
    text: 'The mice were searching the maze for fresh cheese every single morning. Sniff smelled the cheese long before the others noticed anything unusual. Haw was afraid of changes and stayed in the comfortable corridor. They finally discovered a wonderful station full of delicious cheese.',
  },
]
const library = [
  { id: '1', word: 'maze', translation: 'лабіринт', examples: 'It was a maze. (Who Moved My Cheese?)' },
  { id: '2', word: 'afraid', translation: 'наляканий', examples: '' },
  { id: '3', word: 'river', translation: 'річка', examples: '' },
  { id: '4', word: 'table', translation: 'стіл', examples: '' },
]
const seq = () => {
  let n = 0
  return () => ((n = (n * 9301 + 49297) % 233280) / 233280)
}

describe('Book Quest', () => {
  it('splits a chapter into sentences worth asking about', () => {
    expect(questSentences(chapter)).toHaveLength(4)
  })

  it('asks the reader’s own words first, then gaps from the chapter', () => {
    const quest = buildQuest(chapter, library, { bookTitle: 'Who Moved My Cheese?', known: new Set(['cheese']), lang: 'en', count: 6, random: seq() })
    const meaning = quest.filter((q) => q.kind === 'meaning')
    expect(meaning.map((q) => q.kind === 'meaning' && q.word.word).sort()).toEqual(['afraid', 'maze'])
    const gaps = quest.filter((q) => q.kind === 'gap')
    expect(gaps.length).toBeGreaterThan(0)
    for (const q of gaps) {
      if (q.kind !== 'gap') continue
      expect(q.options).toContain(q.answer)
      expect(q.before + q.answer + q.after).toBe(q.sentence)
      expect(q.answer.toLowerCase()).not.toBe('cheese') // known words are left out
      expect(['Sniff', 'Haw']).not.toContain(q.answer) // names are left out
    }
  })
})

describe('Book Quest names', () => {
  it('never asks a name, even at the start of a sentence', () => {
    for (let i = 0; i < 20; i++) {
      const quest = buildQuest(chapter, [], { bookTitle: '', known: new Set(), lang: 'en', count: 8, random: Math.random })
      expect(quest.some((q) => q.kind === 'gap' && q.answer === 'Sniff')).toBe(false)
    }
  })
})
