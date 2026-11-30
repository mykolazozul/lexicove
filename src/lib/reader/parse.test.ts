import { describe, expect, it } from 'vitest'
import { authorOf, joinTitles } from './parse'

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
