import { isTauri } from './platform'
import { supabase } from './supabase'
import { useSettings } from '../stores/settings'

// First-party usage statistics for the admin panel. What is sent is listed in the privacy policy:
// the event name, the page (without ids or query strings), platform, language and theme. Signed-in events carry the account; guest events carry nothing at all.
// Turning off "Usage statistics" in Settings stops everything.

export type AnalyticsEvent =
  | 'app_open'
  | 'page_view'
  | 'word_saved'
  | 'words_imported'
  | 'notion_connected'
  | 'notion_synced'
  | 'source_linked'
  | 'locale_used'

const KNOWN_PAGES = ['/', '/learn', '/words', '/reader', '/focus', '/games', '/shop', '/community', '/decks', '/profile', '/settings', '/admin', '/welcome', '/about', '/privacy', '/terms', '/rules']

function platform(): 'web' | 'pwa' | 'desktop' {
  if (isTauri) return 'desktop'
  return window.matchMedia('(display-mode: standalone)').matches ? 'pwa' : 'web'
}

/** Reduce a URL path to a known page so nothing personal ends up in the stats. */
export function pageOf(pathname: string): string {
  if (pathname.startsWith('/notion/')) return '/words'
  // A page of a kind, without its id: a book, a lesson, a game, a duel.
  if (pathname.startsWith('/reader/')) return '/reader/book'
  if (pathname.startsWith('/learn/')) return '/learn/session'
  if (pathname.startsWith('/games/')) return '/games/play'
  if (pathname.startsWith('/duel/')) return '/duel'
  if (pathname.startsWith('/desktop/')) return '/desktop'
  return KNOWN_PAGES.includes(pathname) ? pathname : 'other'
}

let lastPage = ''

export function track(name: AnalyticsEvent, path?: string): void {
  const settings = useSettings.getState()
  if (!supabase || !settings.analytics) return
  if (name === 'page_view') {
    if (path === lastPage) return
    lastPage = path ?? ''
  }
  void supabase
    .from('analytics_events')
    .insert({
      name,
      path: path ?? null,
      platform: platform(),
      locale: settings.locale,
      theme: settings.theme,
    })
    .then(({ error }) => {
      if (error && import.meta.env.DEV) console.warn('analytics', error.message)
    })
}

/**
 * A language counts in the admin's statistics once someone has used it for two minutes: trying a
 * language for a moment in Settings doesn't. Once per language per visit.
 */
const usedLocales = new Set<string>()
let localeTimer: ReturnType<typeof setTimeout> | undefined
export function watchLocaleUse(): () => void {
  const start = () => {
    clearTimeout(localeTimer)
    const locale = useSettings.getState().locale
    if (usedLocales.has(locale)) return
    localeTimer = setTimeout(() => {
      if (useSettings.getState().locale !== locale) return
      usedLocales.add(locale)
      track('locale_used')
    }, 2 * 60 * 1000)
  }
  start()
  const stop = useSettings.subscribe((state, previous) => {
    if (state.locale !== previous.locale) start()
  })
  return () => {
    clearTimeout(localeTimer)
    stop()
  }
}
