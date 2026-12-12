import { describe, expect, it } from 'vitest'
import { authorOf, joinTitles, pdfAuthor, pdfBlocks, pdfLines } from './parse'

describe('joinTitles', () => {
  it('joins a title split over two headings', () => {
    expect(joinTitles([{ kind: 'h', text: 'Who' }, { kind: 'h', text: 'Moved My Cheese?' }, { kind: 'p', text: 'An Amazing Way…' }])).toEqual([
      { kind: 'h', text: 'Who Moved My Cheese?' },
      { kind: 'p', text: 'An Amazing Way…' },
    ])
  })
  it('keeps a chapter title and its subtitle apart', () => {
    expect(joinTitles([{ kind: 'h', text: 'Chapter One: The Maze.' }, { kind: 'h', text: 'Where it starts' }])).toHaveLength(2)
  })
})

describe('authorOf', () => {
  it('prefers the people marked as authors', () => {
    expect(authorOf([{ name: 'Flynn Goh', role: 'bkp' }, { name: 'Spencer Johnson', role: ['aut'] }])).toBe('Spencer Johnson')
  })
  it('takes the creators without a role over others', () => {
    expect(authorOf([{ name: 'Spencer Johnson' }, { name: 'Flynn Goh', role: 'edt' }])).toBe('Spencer Johnson')
    expect(authorOf('Spencer Johnson')).toBe('Spencer Johnson')
  })
})

describe('pdfBlocks', () => {
  const line = (y: number, text: string, h = 11) => ({ y, text, h })
  it('makes big lines headings and keeps a two-line title together', () => {
    const blocks = pdfBlocks([line(700, 'Who', 30), line(660, 'Moved My Cheese?', 30), line(600, 'An Amazing Way to Deal with Change'), line(586, 'in Your Work and in Your Life'), line(540, 'Dr Spencer Johnson')])
    expect(blocks[0]).toEqual({ kind: 'h', text: 'Who Moved My Cheese?' })
    expect(blocks[1]).toEqual({ kind: 'p', text: 'An Amazing Way to Deal with Change in Your Work and in Your Life' })
    expect(blocks.at(-1)).toEqual({ kind: 'p', text: 'Dr Spencer Johnson' })
  })
  it('joins a word split at the end of a line', () => {
    expect(pdfBlocks([line(700, 'a long sen-'), line(687, 'tence here')])).toEqual([{ kind: 'p', text: 'a long sentence here' }])
  })
})

describe('pdfAuthor', () => {
  const cover = (texts: string[]) => [{ title: '1', blocks: texts.map((text, i) => ({ kind: (i ? 'p' : 'h') as 'h' | 'p', text })) }]
  it('takes the name on the cover when the file lists someone else', () => {
    expect(pdfAuthor(cover(['Who Moved My Cheese?', 'An Amazing Way to Deal with Change', 'Dr Spencer Johnson']), 'Flynn Goh')).toBe('Spencer Johnson')
  })
  it('keeps the file author when the cover shows it', () => {
    expect(pdfAuthor(cover(['Emma', 'by Jane Austen']), 'Jane Austen')).toBe('Jane Austen')
  })
  it('never takes the title for the author', () => {
    expect(pdfAuthor(cover(['Pride And Prejudice']), '')).toBe('')
  })
})

describe('pdfLines', () => {
  it('puts a line back together when its first letter comes last', () => {
    const piece = (text: string, x: number, y: number, w = text.length * 6) => ({ text, x, y, w, h: 12 })
    const lines = pdfLines([
      piece('aw realized he had been held captive.', 99, 759),
      piece('ad freed him.', 96, 745),
      piece('H', 90, 759, 9),
      piece('h', 90, 745, 6),
      piece('Now he felt the cool breeze', 90, 718),
    ])
    expect(lines.map((l) => l.text)).toEqual(['Haw realized he had been held captive.', 'had freed him.', 'Now he felt the cool breeze'])
  })
  it('adds a space only where pieces stand apart', () => {
    const lines = pdfLines([
      { text: 'Hem', x: 10, y: 100, w: 20, h: 12 },
      { text: 'and Haw', x: 34, y: 100, w: 40, h: 12 },
    ])
    expect(lines[0]!.text).toBe('Hem and Haw')
  })
})
