/**
 * Interface languages. "es" is Spanish as written in Spain; "es-419" is Latin American Spanish
 * (as in Peru): ustedes for vosotros, computadora, celular. It only holds the strings that differ
 * and falls back to "es" for the rest (src/lib/i18n.ts).
 */
export const LOCALES = ['uk', 'en', 'es', 'es-419'] as const
export type Locale = (typeof LOCALES)[number]

export const LOCALE_NAMES: Record<Locale, string> = {
  uk: 'Українська',
  en: 'English',
  es: 'Español (España)',
  'es-419': 'Español (Latinoamérica)',
}

/** Short labels for compact switchers. "UK" would read as United Kingdom, so Ukrainian is "UA". */
export const LOCALE_SHORT: Record<Locale, string> = {
  uk: 'UA',
  en: 'EN',
  es: 'ES',
  'es-419': 'LAT',
}

/** Spanish from Spain (or just "es") stays Spain's; any other Spanish (es-PE, es-MX…) is Latin American. */
export function detectLocale(): Locale {
  const lang = typeof navigator === 'undefined' ? '' : navigator.language.toLowerCase()
  if (lang.startsWith('uk')) return 'uk'
  if (lang === 'es' || lang === 'es-es') return 'es'
  if (lang.startsWith('es')) return 'es-419'
  return 'en'
}

/** The language kept with the account (emails, push messages): both Spanishes are "es" there. */
export function serverLocale(locale: Locale): 'uk' | 'en' | 'es' {
  return locale === 'es-419' ? 'es' : locale
}

/** What English words are translated into. */
export const TRANSLATE_TO = ['uk', 'es', 'es-419'] as const
export type TranslateTo = (typeof TRANSLATE_TO)[number]

/**
 * The translation language: the one chosen in Settings, or, when that is off ("auto"), the
 * interface's own (English speakers get Ukrainian, as before).
 */
export function translationTarget(locale: Locale, choice: TranslateTo | 'auto'): TranslateTo {
  if (choice !== 'auto') return choice
  return locale === 'es' || locale === 'es-419' ? locale : 'uk'
}
