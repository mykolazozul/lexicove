import { describe, expect, it } from 'vitest'
import { ALL_TALK, botLine } from './botTalk'
import { MORE } from './botTalkMore'
import { BOT_PERSONAS } from './bots'

describe('bot talk', () => {
  it('has lines for every bot and moment, in all three languages', () => {
    let count = 0
    for (const persona of BOT_PERSONAS) {
      const moments = ALL_TALK[persona.id]
      for (const lines of Object.values(moments).filter(Boolean)) {
        expect(lines!.length).toBeGreaterThanOrEqual(4)
        for (const line of lines!) {
          expect(line).toHaveLength(3)
          for (const text of line) expect(text.trim().length).toBeGreaterThan(0)
          count++
        }
      }
    }
    expect(count).toBeGreaterThanOrEqual(200)
  })
  it('has the newer lines in three languages, and calls the player by name only when given one', () => {
    for (const persona of BOT_PERSONAS) {
      for (const lines of Object.values(MORE[persona.id])) {
        for (const line of lines!) {
          expect(line).toHaveLength(3)
          for (const text of line) expect(text.trim().length).toBeGreaterThan(0)
          // A line naming the player names them in every language.
          expect(line.every((x) => x.includes('{{name}}')) || line.every((x) => !x.includes('{{name}}'))).toBe(true)
        }
      }
      for (let i = 0; i < 30; i++) expect(botLine(persona.id, 'start', 'uk', Math.random)).not.toContain('{{name}}')
      expect(botLine(persona.id, 'gotRent', 'en', () => 0, 'Mik')).toBeTruthy()
    }
  })

  it('speaks the reader language', () => {
    expect(botLine('rex', 'win', 'uk', () => 0)).toBe('Перемога! Як я і казав.')
    expect(botLine('rex', 'win', 'en', () => 0)).toBe('Victory! Just like I said.')
    expect(botLine('rex', 'win', 'es-419', () => 0)).toBe('¡Victoria! Como dije.')
  })
})
