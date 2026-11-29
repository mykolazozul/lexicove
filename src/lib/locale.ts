export const LOCALES = ['uk', 'en', 'es'] as const
export type Locale = (typeof LOCALES)[number]

export const LOCALE_NAMES: Record<Locale, string> = {
  uk: 'Українська',
  en: 'English',
  es: 'Español',
}

/** Short labels for compact switchers. "UK" would read as United Kingdom, so Ukrainian is "UA". */
export const LOCALE_SHORT: Record<Locale, string> = {
  uk: 'UA',
  en: 'EN',
  es: 'ES',
}

export function detectLocale(): Locale {
  const lang = typeof navigator === 'undefined' ? '' : navigator.language.toLowerCase()
  if (lang.startsWith('uk')) return 'uk'
  if (lang.startsWith('es')) return 'es'
  return 'en'
}
