import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/manrope'
import './styles/index.css'
import { initI18n } from './lib/i18n'
import { installFormHints } from './lib/formHints'
import { App } from './App'
import { isTauri } from './lib/platform'
import { reloadOnce } from './lib/reload'

// Vite's own signal that a preloaded code file is gone (a new version was deployed).
window.addEventListener('vite:preloadError', (event) => {
  if (reloadOnce()) event.preventDefault()
})

installFormHints()

// The chosen language is fetched first (a few KB gzipped), so no screen ever shows raw keys.
void initI18n().then(() =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  ),
)

// The installed web app works offline thanks to the service worker; the desktop app doesn't need one.
if (import.meta.env.PROD && !isTauri) {
  void import('virtual:pwa-register').then(({ registerSW }) =>
    registerSW({
      immediate: true,
      // An app kept open on a phone is rarely loaded afresh, so it would keep an old version for
      // days. Coming back to it after a while looks for a new one (which then loads by itself).
      onRegisteredSW(_url, registration) {
        if (!registration) return
        let hiddenAt = 0
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) hiddenAt = Date.now()
          else if (hiddenAt && Date.now() - hiddenAt > 10 * 60_000) void registration.update()
        })
      },
    }),
  )
}
