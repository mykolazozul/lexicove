import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from '../locales/en.json'
import es from '../locales/es.json'
import es419 from '../locales/es-419.json'
import uk from '../locales/uk.json'
import { useSettings } from '../stores/settings'

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    uk: { translation: uk },
    es: { translation: es },
    'es-419': { translation: es419 },
  },
  lng: useSettings.getState().locale,
  // Latin American Spanish holds only what differs from Spain's; the rest comes from "es".
  fallbackLng: { 'es-419': ['es', 'en'], default: ['en'] },
  interpolation: { escapeValue: false },
  returnNull: false,
})

export default i18n
