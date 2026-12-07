import { describe, expect, it } from 'vitest'
import { alphabet, keepLetters, lettersOnly } from './target'

describe('target language letters', () => {
  it('adds each language its own letters', () => {
    expect(alphabet('en')).toHaveLength(26)
    expect(alphabet('es')).toContain('Ñ')
    expect(alphabet('de')).toContain('Ü')
  })

  it('tells whole words of the language', () => {
    expect(lettersOnly('HOUSE', 'en')).toBe(true)
    expect(lettersOnly('NIÑO', 'en')).toBe(false)
    expect(lettersOnly('NIÑO', 'es')).toBe(true)
    expect(lettersOnly('', 'en')).toBe(false)
  })

  it('keeps only the letters of typed text', () => {
    expect(keepLetters('don’t 2 go!', 'en')).toBe('DONTGO')
    expect(keepLetters('Straße', 'de')).toBe('STRASSE')
  })
})
