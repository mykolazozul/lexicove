import { describe, expect, it } from 'vitest'
import { ALL_TALK, botLine } from './botTalk'
import { BOT_PERSONAS } from './bots'

describe('bot talk', () => {
  it('has lines for every bot and moment, in all three languages', () => {
    let count = 0
    for (const persona of BOT_PERSONAS) {
      const moments = ALL_TALK[persona.id]
      for (const lines of Object.values(moments)) {
        expect(lines.length).toBeGreaterThanOrEqual(5)
        for (const line of lines) {
          expect(line).toHaveLength(3)
          for (const text of line) expect(text.trim().length).toBeGreaterThan(0)
          count++
        }
      }
    }
    expect(count).toBeGreaterThanOrEqual(200)
  })
  it('speaks the reader language', () => {
    expect(botLine('rex', 'win', 'uk', () => 0)).toBe('Перемога! Як я і казав.')
    expect(botLine('rex', 'win', 'en', () => 0)).toBe('Victory! Just like I said.')
    expect(botLine('rex', 'win', 'es-419', () => 0)).toBe('¡Victoria! Como dije.')
  })
})
