// Google, GitHub, Discord and Notion refuse to sign in inside an embedded browser, so the desktop
// app signs in through the user's own browser:
//
// 1. The app makes a one-time state and opens /desktop/signin?provider=…&state=… in the browser.
// 2. That page signs in with a separate Supabase client (its own storage, so the website's own
//    session in that browser stays as it was) and lands on /desktop/signin/done.
// 3. The done page hands the session to lexicove://signin#state=…&access_token=…&refresh_token=…
//    and forgets it, so only the app keeps using that refresh token.
// 4. The app (src-tauri/src/lib.rs) passes the link to the main window, which takes the session
//    only if the state is the one it started with.

import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { OAuthProvider } from '../stores/auth'
import { OAUTH_PROVIDERS } from '../stores/auth'
import { isTauri } from './platform'
import { safePath } from './safePath'
import { supabase } from './supabase'

// "Open in the app" from the website works the same way, with one more step at the start:
//
// 0. The website opens lexicove://open?path=…; the app comes forward (src-tauri/src/lib.rs).
//    Signed in already, it goes to that page. If not, it starts at step 1 with "browser" instead
//    of a provider: the page in the browser asks the desktop-handoff function for a one-time
//    sign-in code for the account signed in there, and hands that code (not the website's own
//    session) to the app, which signs in with it. The state again makes sure the app only takes
//    a sign-in it asked for itself.

const PENDING_KEY = 'lexicove-desktop-signin'
const PENDING_FOR_MS = 10 * 60_000

type Pending = { state: string; at: number; next?: string }

function randomState(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export function isProvider(value: string | null): value is OAuthProvider {
  return value !== null && (OAUTH_PROVIDERS as readonly string[]).includes(value)
}

export function isState(value: string | null): value is string {
  return value !== null && /^[0-9a-f]{48}$/.test(value)
}

/**
 * In the desktop app: opens the sign-in in the user's browser, with a provider, or with
 * "browser" to take the account already signed in on the website there.
 */
export function startDesktopSignIn(provider: OAuthProvider | 'browser', next?: string): void {
  const state = randomState()
  const pending: Pending = { state, at: Date.now(), next: safePath(next) ?? undefined }
  localStorage.setItem(PENDING_KEY, JSON.stringify(pending))
  const url = new URL('/desktop/signin', window.location.origin)
  url.searchParams.set('provider', provider)
  url.searchParams.set('state', state)
  // The desktop shell opens new windows in the default browser (src-tauri/src/lib.rs).
  window.open(url.toString(), '_blank', 'noopener')
}

export function cancelDesktopSignIn(): void {
  localStorage.removeItem(PENDING_KEY)
}

function takePending(): Pending | null {
  try {
    const raw = localStorage.getItem(PENDING_KEY)
    localStorage.removeItem(PENDING_KEY)
    const pending = raw ? (JSON.parse(raw) as Pending) : null
    return pending && Date.now() - pending.at < PENDING_FOR_MS ? pending : null
  } catch {
    return null
  }
}

/**
 * In the desktop app: signs in with a lexicove://signin link (a session, or a one-time code from
 * the website). Returns the page to go to, or null if the link isn't one the app asked for.
 */
export async function completeDesktopSignIn(link: string): Promise<{ next: string } | null> {
  if (!supabase) return null
  let params: URLSearchParams
  try {
    const url = new URL(link)
    if (url.protocol !== 'lexicove:' || url.host !== 'signin') return null
    params = new URLSearchParams(url.hash.slice(1))
  } catch {
    return null
  }
  const pending = takePending()
  if (!pending || params.get('state') !== pending.state) return null
  const next = pending.next ?? '/'
  const token_hash = params.get('token_hash')
  if (token_hash) {
    const { error } = await supabase.auth.verifyOtp({ token_hash, type: 'email' })
    return error ? null : { next }
  }
  const access_token = params.get('access_token')
  const refresh_token = params.get('refresh_token')
  if (!access_token || !refresh_token) return null
  const { error } = await supabase.auth.setSession({ access_token, refresh_token })
  return error ? null : { next }
}

/** On the website: asks the installed desktop app to open this page (and sign in if it must). */
export function openInDesktopApp(path: string): void {
  window.location.href = `lexicove://open?path=${encodeURIComponent(safePath(path) ?? '/')}`
}

/**
 * In the desktop app: "open in the app" links from the website, both those that come while the
 * app runs and the one it was started with. Calls back with the page to open.
 */
export function onDesktopOpenLink(callback: (path: string) => void): () => void {
  if (!isTauri) return () => {}
  const handle = (link: string | null) => {
    if (!link) return
    try {
      const url = new URL(link)
      if (url.protocol === 'lexicove:' && url.host === 'open') callback(safePath(url.searchParams.get('path')) ?? '/')
    } catch {
      // Not a link of ours.
    }
  }
  let stop: (() => void) | null = null
  let stopped = false
  void (async () => {
    const [{ listen }, { invoke }] = await Promise.all([import('@tauri-apps/api/event'), import('@tauri-apps/api/core')])
    const unlisten = await listen<string>('lexicove-open', (event) => handle(event.payload))
    if (stopped) return unlisten()
    stop = unlisten
    // Older versions of the app don't have this command; they just open normally.
    handle(((await invoke('take_open_link').catch(() => null)) as string | null) ?? null)
  })()
  return () => {
    stopped = true
    stop?.()
  }
}

/** Listens for sign-in links in the desktop app; returns the unsubscribe function. */
export function onDesktopSignInLink(callback: (link: string) => void): () => void {
  if (!isTauri) return () => {}
  let stop: (() => void) | null = null
  let stopped = false
  void import('@tauri-apps/api/event').then(({ listen }) =>
    listen<string>('lexicove-signin', (event) => callback(event.payload)).then((unlisten) => {
      if (stopped) unlisten()
      else stop = unlisten
    }),
  )
  return () => {
    stopped = true
    stop?.()
  }
}

let handoffClient: SupabaseClient | null = null
const HANDOFF_STORAGE = 'lexicove-desktop-handoff'

/** Drops the handed-off session from this browser's storage (it lives on in the app only). */
export function forgetHandoff(): void {
  for (const key of Object.keys(localStorage)) if (key.startsWith(HANDOFF_STORAGE)) localStorage.removeItem(key)
}

/** In the browser: a client of its own, so the website's session there is left alone. */
export function handoff(): SupabaseClient | null {
  const url = import.meta.env.VITE_SUPABASE_URL
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) return null
  handoffClient ??= createClient(url, key, {
    auth: {
      flowType: 'pkce',
      storageKey: HANDOFF_STORAGE,
      persistSession: true,
      autoRefreshToken: false,
      detectSessionInUrl: true,
    },
  })
  return handoffClient
}
