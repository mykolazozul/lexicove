import { describe, expect, it } from 'vitest'
import { checkDictation, gapSentence, listenable, pickSentences, scopeText, sentencesOf, vocabularyOf, whichVersions } from './listening'
import type { Chapter } from './parse'

function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648
    return s / 2147483648
  }
}

describe('sentences to listen to', () => {
  it('cuts a text into sentences, keeping quotes and Spanish marks', () => {
    expect(sentencesOf('He left. “Wait!” she cried. ¿Dónde está? Fine…  Then 3 men came.')).toEqual(['He left.', '“Wait!” she cried.', '¿Dónde está?', 'Fine…', 'Then 3 men came.'])
  })

  it('leaves out sentences too short or too long to hear well', () => {
    expect(listenable('Yes.')).toBe(false)
    expect(listenable('She opened the door slowly.')).toBe(true)
    expect(listenable(Array.from({ length: 30 }, () => 'word').join(' '))).toBe(false)
    expect(listenable('— 12, 13, 14 — 15 — 16 —')).toBe(false)
  })

  it('spreads the sentences over a long text, in reading order', () => {
    const texts = Array.from({ length: 20 }, (_, i) => `This is sentence number ${i + 1} here.`)
    const picked = pickSentences(texts, 4)
    expect(picked).toHaveLength(4)
    expect(picked.map((s) => Number(s.match(/\d+/)![0]))).toEqual([3, 8, 13, 18])
  })
})

describe('the scope', () => {
  const p = (text: string) => ({ kind: 'p' as const, text })
  const chapters = [
    { title: 'One', blocks: [{ kind: 'h' as const, text: 'One' }, p('Short.'), p('The first real paragraph is here. It has two sentences.'), p('x'.repeat(1300)), p('After the page.')] },
    { title: 'Two', blocks: [p('The second chapter starts now.')] },
  ] as unknown as Chapter[]

  it('a paragraph is the first one from the spot with something to hear', () => {
    expect(scopeText(chapters, 'paragraph', { chapter: 0, block: 0 })).toEqual(['The first real paragraph is here. It has two sentences.'])
  })

  it('a page is about a screenful from the spot', () => {
    expect(scopeText(chapters, 'page', { chapter: 0, block: 1 })).toHaveLength(3)
  })

  it('a page at the very end of a chapter goes on into the next one', () => {
    expect(scopeText(chapters, 'page', { chapter: 0, block: 99 })).toEqual(['The second chapter starts now.'])
    expect(scopeText(chapters, 'paragraph', { chapter: 0, block: 4 })).toEqual(['After the page.'])
  })

  it('the book is every chapter', () => {
    expect(scopeText(chapters, 'book', { chapter: 0, block: 0 }).at(-1)).toBe('The second chapter starts now.')
    expect(scopeText(chapters, 'chapter', { chapter: 1, block: 0 })).toEqual(['The second chapter starts now.'])
  })
})

describe('checking a dictation', () => {
  it('ignores capitals, punctuation and curly apostrophes', () => {
    const result = checkDictation('“I don’t know,” she said.', 'i don\'t know she said')
    expect(result.right).toBe(5)
    expect(result.words.every((w) => w.status === 'ok')).toBe(true)
  })

  it('a missing word costs only that word', () => {
    const result = checkDictation('She opened the old door slowly.', 'She opened the door slowly')
    expect(result.words.map((w) => w.status)).toEqual(['ok', 'ok', 'ok', 'missing', 'ok', 'ok'])
    expect(result.right).toBe(5)
  })

  it('a misspelt word is wrong in its place, and extra words are listed', () => {
    const result = checkDictation('The cat sat down.', 'The cat sad down very')
    expect(result.words.map((w) => w.status)).toEqual(['ok', 'ok', 'wrong', 'ok'])
    expect(result.words[2]!.typed).toBe('sad')
    expect(result.extra).toEqual(['very'])
  })

  it('a word right but for its accents is nearly right', () => {
    const result = checkDictation('Él está aquí.', 'el esta aquí')
    expect(result.words.map((w) => w.status)).toEqual(['accent', 'accent', 'ok'])
    expect(result.right).toBe(3)
  })

  it('nothing written: every word missing', () => {
    expect(checkDictation('One two three.', '').words.every((w) => w.status === 'missing')).toBe(true)
  })
})

describe('gaps and near-twins', () => {
  it('leaves out the longest telling words, in sentence order', () => {
    const { parts, answers } = gapSentence('The tired traveller finally reached the village.', 2)
    expect(answers).toEqual(['traveller', 'finally'])
    expect(parts.map((p) => (p.gap ? '_' : p.text)).join('')).toBe('The tired _ _ reached the village.')
  })

  it('makes two versions that differ from the sentence by one close word', () => {
    const sentence = 'They walk to the river every morning.'
    const result = whichVersions(sentence, ['work', 'rover', 'mourning', 'wake', 'giver', 'evening'], seeded(3))
    expect(result).not.toBeNull()
    expect(result!.options).toHaveLength(3)
    expect(result!.options).toContain(sentence)
    for (const option of result!.options.filter((o) => o !== sentence)) {
      const a = sentence.split(' ')
      const b = option.split(' ')
      expect(a.filter((w, i) => w !== b[i])).toHaveLength(1)
    }
  })

  it('gives up when no word of the text is close enough', () => {
    expect(whichVersions('They walk to the river.', ['elephant', 'xylophone'], seeded(1))).toBeNull()
  })
})

describe('the words for near-twins', () => {
  it('keeps words met twice once the text is long enough', () => {
    const long = Array.from({ length: 50 }, (_, i) => `word${String.fromCharCode(97 + (i % 26))}${String.fromCharCode(97 + Math.floor(i / 26))}`)
    const text = [...long, ...long, 'ory'].join(' ')
    const words = vocabularyOf([text])
    expect(words).not.toContain('ory')
    expect(words).toHaveLength(50)
    expect(vocabularyOf(['A short text with ory in it.'])).toContain('ory')
  })
})

describe('gaps leave names alone', () => {
  it('takes plain words before names', () => {
    expect(gapSentence('Yesterday Kenneth Blanchard wrote a wonderful story.', 2).answers).toEqual(['Yesterday', 'wonderful'])
  })
})
