import { describe, expect, it } from 'vitest'
import { buildCrossword } from './games'
import { seeded } from './rooms'

const words = ['planet', 'orange', 'garden', 'listen', 'window', 'travel', 'bridge', 'animal', 'silver', 'market'].map((word) => ({ word, clue: word }))

describe('shared rooms', () => {
  it('builds the same crossword on every screen from the room id', () => {
    const a = buildCrossword(words, 8, seeded('room-1'))
    const b = buildCrossword(words, 8, seeded('room-1'))
    expect(a).not.toBeNull()
    expect(b).toEqual(a)
  })

  it('gives another room another grid', () => {
    const a = buildCrossword(words, 8, seeded('room-1'))
    const others = ['room-2', 'room-3', 'room-4'].map((id) => JSON.stringify(buildCrossword(words, 8, seeded(id))))
    expect(others.some((grid) => grid !== JSON.stringify(a))).toBe(true)
  })
})
