import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { useSettings } from '../stores/settings'

export type Lang = 'uk' | 'en' | 'es' | 'es-419'

// Each language is its own file, fetched only when it is needed: someone reading in Ukrainian
// doesn't download the Spanish and English texts (about 700 KB together) on every visit.
const LOADERS: Record<Lang, () => Promise<{ default: Record<string, unknown> }>> = {
  uk: () => import('../locales/uk.json'),
  en: () => import('../locales/en.json'),
  es: () => import('../locales/es.json'),
  'es-419': () => import('../locales/es-419.json'),
}

/** What a language needs on screen: Latin American Spanish holds only what differs from Spain's. */
const needs = (lng: Lang): Lang[] => (lng === 'es-419' ? ['es-419', 'es'] : [lng])

async function fetchLanguages(langs: Lang[]) {
  await Promise.all(
    langs
      .filter((lng) => !i18n.hasResourceBundle(lng, 'translation'))
      .map(async (lng) => i18n.addResourceBundle(lng, 'translation', (await LOADERS[lng]()).default, true, true)),
  )
}

/** Fetches a language (if not here yet) and switches to it. */
export async function setLanguage(lng: string) {
  const lang = (lng in LOADERS ? lng : 'en') as Lang
  await fetchLanguages(needs(lang))
  await i18n.changeLanguage(lang)
}

/** Starts i18n with the saved language; English, the fallback for anything missing, follows quietly. */
export async function initI18n() {
  const lang = useSettings.getState().locale as Lang
  await i18n.use(initReactI18next).init({
    resources: {},
    partialBundledLanguages: true,
    lng: lang,
    fallbackLng: { 'es-419': ['es', 'en'], default: ['en'] },
    interpolation: { escapeValue: false },
    returnNull: false,
  })
  await fetchLanguages(needs(lang in LOADERS ? lang : 'en'))
  if (lang !== 'en') {
    const later = () => void fetchLanguages(['en'])
    if ('requestIdleCallback' in window) window.requestIdleCallback(later)
    else setTimeout(later, 2000)
  }
}

export default i18n
