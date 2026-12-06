import { describe, expect, it } from 'vitest'
import { serverLocale, translationTarget } from './locale'

describe('translationTarget', () => {
  it('follows the interface when no language is chosen', () => {
    expect(translationTarget('uk', 'auto')).toBe('uk')
    expect(translationTarget('en', 'auto')).toBe('uk')
    expect(translationTarget('es', 'auto')).toBe('es')
    expect(translationTarget('es-419', 'auto')).toBe('es-419')
  })
  it('keeps the chosen language whatever the interface', () => {
    expect(translationTarget('en', 'es-419')).toBe('es-419')
    expect(translationTarget('es', 'uk')).toBe('uk')
  })
})

describe('serverLocale', () => {
  it('keeps both Spanishes as "es" for the account', () => {
    expect(serverLocale('es-419')).toBe('es')
    expect(serverLocale('uk')).toBe('uk')
  })
})

describe('the first visit language', () => {
  it('reads every language the browser lists, and Ukraine time for English-only browsers', async () => {
    const { detectLocale } = await import('./locale')
    expect(detectLocale(['en-US', 'uk'], 'Europe/Berlin')).toBe('uk')
    expect(detectLocale(['en-US'], 'Europe/Kyiv')).toBe('uk')
    expect(detectLocale(['en-GB'], 'Europe/London')).toBe('en')
    expect(detectLocale(['es-MX', 'en'], 'America/Mexico_City')).toBe('es-419')
    expect(detectLocale(['es'], 'Europe/Kyiv')).toBe('es')
  })
})
