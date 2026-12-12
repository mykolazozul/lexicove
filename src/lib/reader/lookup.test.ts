import { describe, expect, it } from 'vitest'
import { articleGloss } from './lookup'

describe('articleGloss', () => {
  it('gives articles their real meaning, never "this"', () => {
    expect(articleGloss('the', 'uk')).toContain('артикль')
    expect(articleGloss('The', 'uk')).not.toMatch(/цей/)
    expect(articleGloss('a', 'es')).toContain('un')
    expect(articleGloss('an', 'es-419')).toContain('un')
  })
  it('leaves other words and other languages to the dictionary', () => {
    expect(articleGloss('story', 'uk')).toBeNull()
    expect(articleGloss('the', 'uk', 'es')).toBeNull()
    expect(articleGloss('the', 'en')).toBeNull()
  })
})
