// The language being learnt. Words, decks, games and the voice follow it; the interface language
// (i18n) is separate. Existing words and Notion are English.
import i18n from './i18n'
import { useSettings } from '../stores/settings'

export type TargetLang = 'en' | 'es' | 'de'
export const TARGET_LANGS: TargetLang[] = ['en', 'es', 'de']

type LangInfo = {
  flag: string
  /** Its own name, as people who speak it write it. */
  name: string
  /** BCP 47 tag for the voice and for speech recognition. */
  speech: string
  /** Capital letters a letter game may use, beyond A–Z. */
  extra: string
}

export const LANG_INFO: Record<TargetLang, LangInfo> = {
  en: { flag: '🇬🇧', name: 'English', speech: 'en-US', extra: '' },
  es: { flag: '🇪🇸', name: 'Español', speech: 'es-ES', extra: 'ÁÉÍÓÚÜÑ' },
  de: { flag: '🇩🇪', name: 'Deutsch', speech: 'de-DE', extra: 'ÄÖÜ' },
}

/** The language being learnt right now, outside React. */
export function targetLang(): TargetLang {
  return useSettings.getState().target ?? 'en'
}

/** The same, inside React (re-renders when it changes). */
export function useTargetLang(): TargetLang {
  return useSettings((s) => s.target ?? 'en')
}

/** The capital letters of a language: A–Z plus its own. */
export function alphabet(lang: TargetLang = targetLang()): string[] {
  return [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', ...LANG_INFO[lang].extra]
}

/** A whole word of those letters (already upper-cased). */
export function lettersOnly(text: string, lang: TargetLang = targetLang()): boolean {
  const set = new Set(alphabet(lang))
  return text.length > 0 && [...text].every((ch) => set.has(ch))
}

/** Keeps only the language's letters of some typed text, upper-cased. */
export function keepLetters(raw: string, lang: TargetLang = targetLang()): string {
  const set = new Set(alphabet(lang))
  return [...raw.toUpperCase()].filter((ch) => set.has(ch)).join('')
}

/** The language starter-deck translations come in: Spanish for a Spanish interface, else Ukrainian. */
export function deckTranslation(): 'es' | 'uk' {
  return i18n.language.startsWith('es') ? 'es' : 'uk'
}
