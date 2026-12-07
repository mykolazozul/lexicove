import { describe, expect, it } from 'vitest'
import { voiceScore } from './voices'

describe('choosing a voice', () => {
  it('puts the natural voices before the old desktop ones', () => {
    const natural = voiceScore({ name: 'Microsoft Ava Online (Natural) - English (United States)', lang: 'en-US' }, 'en-us')
    const google = voiceScore({ name: 'Google US English', lang: 'en-US' }, 'en-us')
    const desktop = voiceScore({ name: 'Microsoft David Desktop - English (United States)', lang: 'en-US' }, 'en-us')
    expect(natural).toBeGreaterThan(google)
    expect(google).toBeGreaterThan(desktop)
  })
  it('prefers the exact accent', () => {
    expect(voiceScore({ name: 'Google US English', lang: 'en-US' }, 'en-us')).toBeGreaterThan(voiceScore({ name: 'Google UK English Male', lang: 'en-GB' }, 'en-us'))
  })
})
