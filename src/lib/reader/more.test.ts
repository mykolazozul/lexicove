import { describe, expect, it } from 'vitest'
import { stemOf, withoutNegation } from './more'

describe('word family helpers', () => {
  it('finds the shared part of a family', () => {
    expect(stemOf('inconceivable')).toBe('conceiv')
    expect(stemOf('happenstance')).toBe('happenstanc')
    expect(stemOf('connection')).toBe('connec')
  })
  it('takes off a prefix of negation', () => {
    expect(withoutNegation('inconceivable')).toBe('conceivable')
    expect(withoutNegation('unhappy')).toBe('happy')
    expect(withoutNegation('book')).toBeNull()
  })
})
