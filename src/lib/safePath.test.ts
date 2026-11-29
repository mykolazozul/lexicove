import { describe, expect, it } from 'vitest'
import { safePath } from './safePath'

describe('safePath', () => {
  it('keeps pages of this site', () => {
    expect(safePath('/')).toBe('/')
    expect(safePath('/games/wordle?x=1')).toBe('/games/wordle?x=1')
  })

  it('refuses anything that could lead elsewhere', () => {
    expect(safePath(null)).toBeNull()
    expect(safePath('')).toBeNull()
    expect(safePath('https://evil.example')).toBeNull()
    expect(safePath('//evil.example')).toBeNull()
    expect(safePath('/\\evil.example')).toBeNull()
    expect(safePath('javascript:alert(1)')).toBeNull()
  })
})
