import { lazy, Suspense, useEffect, useState, type ComponentType, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { MotionConfig } from 'motion/react'
import { AlertTriangle, Check, Loader2 } from './components/icons'
import { checkForUpdateNow } from './lib/desktop'
import { isTauri } from './lib/platform'
import { useLibrary } from './stores/library'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router'
import { motion } from 'motion/react'
import { AppShell } from './components/AppShell'
import { ConfirmHost } from './components/Confirm'
import { TitleBar } from './components/TitleBar'
import { LogoMark } from './components/Logo'
import { syncAccountLocale } from './lib/accountLocale'
import { pageOf, track, watchLocaleUse } from './lib/analytics'
import { knownPath, tabTitle } from './lib/tabTitle'
import i18n, { setLanguage } from './lib/i18n'
import { completeDesktopSignIn, onDesktopOpenLink, onDesktopSignInLink, startDesktopSignIn } from './lib/desktopSignIn'
import { importFresh } from './lib/reload'
import { onFocusKey, setFocusKey } from './lib/desktop'
import { ErrorPage } from './pages/ErrorPage'
import { HomePage } from './pages/HomePage'
import { NotFoundPage } from './pages/NotFoundPage'
import { WelcomePage } from './pages/WelcomePage'
import { useAuth } from './stores/auth'
import { useFocus } from './stores/focus'
import { resolveTheme, useSettings } from './stores/settings'
import { toast } from './stores/toast'
import { Toaster } from './components/Toaster'
import { ShareSheet } from './components/ShareSheet'

// Bigger pages load on first visit, so the first screen downloads less.
// A file gone after a new deploy reloads the page once (src/lib/reload.ts).
/**
 * A page's code is fetched when a link to it is pointed at, touched or focused, a moment before
 * the tap, so it opens at once; nothing else is fetched up front.
 */
const WARM: Array<[RegExp, () => Promise<unknown>]> = [
  [/^\/learn\/?$/, () => import('./pages/LearnPage')],
  [/^\/learn\/confusions/, () => import('./pages/ConfusionsPage')],
  [/^\/learn\/trial/, () => import('./pages/TrialPage')],
  [/^\/learn\/./, () => import('./pages/SessionPage')],
  [/^\/words/, () => import('./pages/WordsPage')],
  [/^\/reader/, () => import('./pages/ReaderPage')],
  [/^\/focus/, () => import('./pages/FocusPage')],
  [/^\/games\/?$/, () => import('./pages/GamesPage')],
  [/^\/games\/./, () => import('./pages/GamePage')],
  [/^\/board\/match/, () => import('./pages/BoardMatchPage')],
  [/^\/board\//, () => import('./pages/BoardPage')],
  [/^\/shop/, () => import('./pages/ShopPage')],
  [/^\/community/, () => import('./pages/CommunityPage')],
  [/^\/chats/, () => import('./pages/ChatsPage')],
  [/^\/decks/, () => import('./pages/DecksPage')],
  [/^\/duel\//, () => import('./pages/DuelPage')],
  [/^\/profile/, () => import('./pages/ProfilePage')],
  [/^\/people\//, () => import('./pages/PersonPage')],
  [/^\/play\//, () => import('./pages/RoomPage')],
  [/^\/stats/, () => import('./pages/StatsPage')],
  [/^\/settings/, () => import('./pages/SettingsPage')],
  [/^\/admin/, () => import('./pages/AdminPage')],
]
const warmed = new Set<RegExp>()
function warmLinks(): () => void {
  const onPoint = (event: Event) => {
    const link = (event.target as Element | null)?.closest?.('a[href^="/"]')
    if (!link) return
    const path = new URL((link as HTMLAnchorElement).href).pathname
    const hit = WARM.find(([match]) => match.test(path))
    if (!hit || warmed.has(hit[0])) return
    warmed.add(hit[0])
    void hit[1]().catch(() => warmed.delete(hit[0]))
  }
  const events = ['pointerover', 'touchstart', 'focusin'] as const
  events.forEach((name) => document.addEventListener(name, onPoint, { passive: true, capture: true }))
  return () => events.forEach((name) => document.removeEventListener(name, onPoint, { capture: true }))
}

function page<K extends string, P>(load: () => Promise<Record<K, ComponentType<P>>>, name: K) {
  return lazy(importFresh(() => load().then((module) => ({ default: module[name] }))))
}
const AdminPage = page(() => import('./pages/AdminPage'), 'AdminPage')
const LearnPage = page(() => import('./pages/LearnPage'), 'LearnPage')
const SessionPage = page(() => import('./pages/SessionPage'), 'SessionPage')
const ConfusionsPage = page(() => import('./pages/ConfusionsPage'), 'ConfusionsPage')
const TrialPage = page(() => import('./pages/TrialPage'), 'TrialPage')
const QuestPage = page(() => import('./pages/QuestPage'), 'QuestPage')
const BookVocabPage = page(() => import('./pages/BookVocabPage'), 'BookVocabPage')
const BoardPage = page(() => import('./pages/BoardPage'), 'BoardPage')
const BoardMatchPage = page(() => import('./pages/BoardMatchPage'), 'BoardMatchPage')
const ChatsPage = page(() => import('./pages/ChatsPage'), 'ChatsPage')
const ListenPage = page(() => import('./pages/ListenPage'), 'ListenPage')
const ShopPage = page(() => import('./pages/ShopPage'), 'ShopPage')
const ProfilePage = page(() => import('./pages/ProfilePage'), 'ProfilePage')
const PersonPage = page(() => import('./pages/PersonPage'), 'PersonPage')
const RoomPage = page(() => import('./pages/RoomPage'), 'RoomPage')
const StatsPage = page(() => import('./pages/StatsPage'), 'StatsPage')
const SettingsPage = page(() => import('./pages/SettingsPage'), 'SettingsPage')
const CommunityPage = page(() => import('./pages/CommunityPage'), 'CommunityPage')
const DecksPage = page(() => import('./pages/DecksPage'), 'DecksPage')
const DuelPage = page(() => import('./pages/DuelPage'), 'DuelPage')
const GamesPage = page(() => import('./pages/GamesPage'), 'GamesPage')
// The module also exports GameShell (focus mode), so its props are given here.
const GamePage = page<'GamePage', object>(() => import('./pages/GamePage'), 'GamePage')
const WordsPage = page(() => import('./pages/WordsPage'), 'WordsPage')
const NotionCallbackPage = page(() => import('./pages/NotionCallbackPage'), 'NotionCallbackPage')
const LegalPage = page(() => import('./pages/LegalPage'), 'LegalPage')
const AboutPage = page(() => import('./pages/AboutPage'), 'AboutPage')
const SharePage = page(() => import('./pages/SharePage'), 'SharePage')
const DesktopPage = page(() => import('./pages/DesktopPage'), 'DesktopPage')
const DesktopSignInPage = page(() => import('./pages/DesktopSignInPage'), 'DesktopSignInPage')
const FocusPage = page(() => import('./pages/FocusPage'), 'FocusPage')
// The module has two pages (and LookPanel), so their props are given here.
const ReaderPage = page<'ReaderPage', object>(() => import('./pages/ReaderPage'), 'ReaderPage')
const ReadPage = page<'ReadPage', object>(() => import('./pages/ReaderPage'), 'ReadPage')

const router = createBrowserRouter([
  {
    path: '/welcome',
    element: (
      <>
        <WelcomePage />
        {/* Sign-in messages (the desktop app's, too) show here before anyone is signed in. */}
        <Toaster />
      </>
    ),
    errorElement: <ErrorPage />,
  },
  // What Lexicove is, open to everyone (linked from the sign-in page and Settings).
  { path: '/about', element: <Lazy><AboutPage /></Lazy>, errorElement: <ErrorPage /> },
  // A link to a book, a place or a quote someone shared from their reader; open to everyone.
  { path: '/s/:token', element: <Lazy><SharePage /></Lazy>, errorElement: <ErrorPage /> },
  { path: '/privacy', element: <Lazy><LegalPage doc="privacy" /></Lazy>, errorElement: <ErrorPage /> },
  { path: '/terms', element: <Lazy><LegalPage doc="terms" /></Lazy>, errorElement: <ErrorPage /> },
  { path: '/rules', element: <Lazy><LegalPage doc="rules" /></Lazy>, errorElement: <ErrorPage /> },
  // The small card window of the desktop app (src-tauri/src/lib.rs), without the app's frame.
  { path: '/desktop/card', element: <Lazy><DesktopPage mode="card" /></Lazy>, errorElement: <ErrorPage /> },
  { path: '/desktop/add', element: <Lazy><DesktopPage mode="add" /></Lazy>, errorElement: <ErrorPage /> },
  // Opened in the user's browser by the desktop app to sign in with Google and the like.
  { path: '/desktop/signin', element: <Lazy><DesktopSignInPage step="start" /></Lazy>, errorElement: <ErrorPage /> },
  { path: '/desktop/signin/done', element: <Lazy><DesktopSignInPage step="done" /></Lazy>, errorElement: <ErrorPage /> },
  // A book on the whole screen (the shelf, /reader, is inside the app).
  {
    path: '/reader/:id',
    errorElement: <ErrorPage />,
    element: (
      <RequireViewer>
        <Lazy>
          <ReadPage />
        </Lazy>
      </RequireViewer>
    ),
  },
  // Focus mode: a full screen of its own, without the app's menus.
  {
    path: '/focus',
    errorElement: <ErrorPage />,
    element: (
      <RequireViewer>
        <Lazy>
          <FocusPage />
        </Lazy>
      </RequireViewer>
    ),
  },
  {
    path: '/',
    errorElement: <ErrorPage />,
    element: (
      <RequireViewer>
        <AppShell />
      </RequireViewer>
    ),
    children: [
      { index: true, element: <HomePage /> },
      { path: 'learn', element: <Lazy><LearnPage /></Lazy> },
      { path: 'learn/confusions', element: <Lazy><ConfusionsPage /></Lazy> },
      { path: 'learn/trial', element: <Lazy><TrialPage /></Lazy> },
      { path: 'quest/:id', element: <Lazy><QuestPage /></Lazy> },
      { path: 'vocab/:id', element: <Lazy><BookVocabPage /></Lazy> },
      { path: 'listen/:id', element: <Lazy><ListenPage /></Lazy> },
      { path: 'learn/:mode', element: <Lazy><SessionPage /></Lazy> },
      { path: 'words', element: <Lazy><WordsPage /></Lazy> },
      { path: 'reader', element: <Lazy><ReaderPage /></Lazy> },
      { path: 'notion/callback', element: <Lazy><NotionCallbackPage /></Lazy> },
      { path: 'games', element: <Lazy><GamesPage /></Lazy> },
      { path: 'games/:id', element: <Lazy><GamePage /></Lazy> },
      { path: 'board/match/:id', element: <Lazy><BoardMatchPage /></Lazy> },
      { path: 'board/:game', element: <Lazy><BoardPage /></Lazy> },
      { path: 'shop', element: <Lazy><ShopPage /></Lazy> },
      { path: 'community', element: <Lazy><CommunityPage /></Lazy> },
      { path: 'chats', element: <Lazy><ChatsPage /></Lazy> },
      // Community decks for everyone, guests too (the Community page itself needs an account).
      { path: 'decks', element: <Lazy><DecksPage /></Lazy> },
      { path: 'duel/:id', element: <Lazy><DuelPage /></Lazy> },
      { path: 'profile', element: <Lazy><ProfilePage /></Lazy> },
      { path: 'people/:id', element: <Lazy><PersonPage /></Lazy> },
      { path: 'play/:id', element: <Lazy><RoomPage /></Lazy> },
      { path: 'stats', element: <Lazy><StatsPage /></Lazy> },
      { path: 'settings', element: <Lazy><SettingsPage /></Lazy> },
      { path: 'admin', element: <Lazy><AdminPage /></Lazy> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])

export function App() {
  const init = useAuth((s) => s.init)
  const ready = useAuth((s) => s.ready)
  useEffect(() => init(), [init])
  useEffect(() => syncAccountLocale(), [])
  useEffect(() => warmLinks(), [])
  useEffect(() => watchLocaleUse(), [])
  // Best scores in games follow the account across devices (once someone is signed in).
  const signedInId = useAuth((s) => s.session?.user.id)
  useEffect(() => {
    if (signedInId) void import('./lib/gameBests').then((m) => {
      m.keepBestsSynced()
      void m.syncBests()
    })
  }, [signedInId])
  // Desktop app: a sign-in finished in the browser comes back as lexicove://signin.
  useEffect(
    () =>
      onDesktopSignInLink((link) => {
        void completeDesktopSignIn(link).then((done) => {
          // The same link may come twice; the second finds the sign-in already done.
          if (!done) {
            if (!useAuth.getState().session) toast(i18n.t('desktopSignIn.failedTitle'), 'error')
          }
          else void router.navigate(done.next)
        })
      }),
    [],
  )
  // Desktop app: "open in the app" from the website goes to that page, signing in first if needed.
  useEffect(
    () =>
      onDesktopOpenLink((path) => {
        void (async () => {
          if (!useAuth.getState().ready) {
            await new Promise<void>((resolve) => {
              const stop = useAuth.subscribe((state) => state.ready && (stop(), resolve()))
            })
          }
          if (useAuth.getState().session) void router.navigate(path)
          else startDesktopSignIn('browser', path)
        })()
      }),
    [],
  )
  useThemeAndLanguage()
  useFocusKey()

  // Usage statistics start once we know whether someone is signed in.
  useEffect(() => {
    if (!ready) return
    track('app_open')
    track('page_view', pageOf(router.state.location.pathname))
    return router.subscribe((state) => track('page_view', pageOf(state.location.pathname)))
  }, [ready])

  // The tab's title follows the page (and the interface language).
  useEffect(() => {
    const set = () => {
      document.title = tabTitle(router.state.location.pathname)
    }
    set()
    const stop = router.subscribe(set)
    i18n.on('languageChanged', set)
    return () => {
      stop()
      i18n.off('languageChanged', set)
    }
  }, [])

  // Every motion animation follows the system "reduce motion" setting.
  return (
    <MotionConfig reducedMotion="user">
      <RouterProvider router={router} />
      <ConfirmHost />
      <TitleBar />
    </MotionConfig>
  )
}

/** Lets in anyone who signed in or chose guest mode; everyone else starts at /welcome. */
function RequireViewer({ children }: { children: ReactNode }) {
  const ready = useAuth((s) => s.ready)
  const session = useAuth((s) => s.session)
  const localGuest = useAuth((s) => s.localGuest)

  if (!ready) return <Splash />
  // Someone not signed in goes to /welcome for a page that exists; a mistyped address says so.
  if (!session && !localGuest) {
    if (!knownPath(window.location.pathname))
      return (
        <div className="px-4 py-10">
          <NotFoundPage />
        </div>
      )
    return <Navigate to="/welcome" replace />
  }
  // Toasts and the share sheet serve every signed-in page, the reader and focus mode too (they
  // sit outside the app shell).
  return (
    <StartupChecks signedIn={Boolean(session)}>
      {children}
      <Toaster />
      <ShareSheet />
    </StartupChecks>
  )
}

let startupChecked = false
/** When the page started: the logo plays only while the app is opening, not after a sign-in later on. */
const OPENING_MS = 6000

/**
 * While the logo plays on opening, checks the Notion connection (signed in) and, in the desktop
 * app, looks for an app update. Once per launch, and never longer than a few seconds.
 */
function StartupChecks({ signedIn, children }: { signedIn: boolean; children: ReactNode }) {
  const { t } = useTranslation()
  // Signed in a while after opening (the sign-in page, the desktop app's browser sign-in): the
  // checks still run, quietly, and nothing stands between the person and the app.
  const [done, setDone] = useState(() => startupChecked || performance.now() > OPENING_MS)
  const [lines, setLines] = useState<Array<{ key: string; label: string; state: 'busy' | 'ok' | 'warn' }>>([])

  useEffect(() => {
    if (startupChecked) return
    startupChecked = true
    const set = (key: string, label: string, state: 'busy' | 'ok' | 'warn') =>
      setLines((list) => [...list.filter((line) => line.key !== key), { key, label, state }])
    const checks: Array<Promise<unknown>> = [new Promise((resolve) => setTimeout(resolve, 700))]
    if (signedIn) {
      set('notion', t('startup.notion'), 'busy')
      checks.push(
        (async () => {
          const library = useLibrary.getState()
          if (!library.loaded) await library.load()
          else await library.refreshNotion()
          const { notion, sources } = useLibrary.getState()
          const lost = sources.length > 0 && notion !== null && notion.configured && !notion.connected
          set('notion', lost ? t('startup.notionLost') : t('startup.notionOk'), lost ? 'warn' : 'ok')
          if (lost) toast(t('startup.notionLost'), 'error')
        })().catch(() => set('notion', t('startup.notionOffline'), 'warn')),
      )
    }
    if (isTauri) {
      set('update', t('startup.update'), 'busy')
      checks.push(
        checkForUpdateNow()
          .then((status) =>
            status?.state === 'downloading' || status?.state === 'ready'
              ? set('update', t('startup.updateFound', { version: status.version }), 'ok')
              : status?.state === 'error'
                ? set('update', t('startup.updateOffline'), 'warn')
                : set('update', t('startup.updateOk'), 'ok'),
          )
          .catch(() => set('update', t('startup.updateOffline'), 'warn')),
      )
    }
    const timeout = new Promise((resolve) => setTimeout(resolve, 4000))
    void Promise.race([Promise.all(checks), timeout]).then(() => setTimeout(() => setDone(true), 250))
  }, [signedIn, t])

  if (done) return children
  return <Splash lines={lines} />
}

function Lazy({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<PageLoading />}>
      {children}
    </Suspense>
  )
}

/** A page still loading: nothing for a moment (most pages come at once), then the logo. */
function PageLoading() {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setShown(true), 450)
    return () => clearTimeout(timer)
  }, [])
  return <div className="grid min-h-60 place-items-center">{shown && <LogoMark className="size-10 animate-pulse" />}</div>
}

function Splash({ lines = [] }: { lines?: Array<{ key: string; label: string; state: 'busy' | 'ok' | 'warn' }> }) {
  return (
    <div className="grid min-h-dvh place-items-center">
      <div className="flex flex-col items-center gap-6">
        <motion.div
          animate={{ scale: [1, 1.06, 1], opacity: [0.85, 1, 0.85] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
        >
          <LogoMark className="size-16" />
        </motion.div>
        <ul className="flex min-h-12 flex-col items-center gap-1.5 text-sm text-muted" aria-live="polite">
          {lines.map((line) => (
            <li key={line.key} className="flex items-center gap-2">
              {line.state === 'busy' ? (
                <Loader2 className="size-4 animate-spin text-accent" />
              ) : line.state === 'ok' ? (
                <Check className="size-4 text-success" />
              ) : (
                <AlertTriangle className="size-4 text-coin" />
              )}
              {line.label}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function useThemeAndLanguage() {
  const theme = useSettings((s) => s.theme)
  const uiStyle = useSettings((s) => s.uiStyle)
  const locale = useSettings((s) => s.locale)

  useEffect(() => {
    document.documentElement.dataset.ui = uiStyle
  }, [uiStyle])

  // The Apple-style layer is always on (also set before the first paint by public/theme-init.js).
  useEffect(() => {
    document.documentElement.dataset.style = 'apple'
    // The desktop app's WebView draws frosted (backdrop-filter) panels see-through: off there.
    if (isTauri) document.documentElement.dataset.desktop = ''
  }, [])

  useEffect(() => {
    const root = document.documentElement
    const apply = () => {
      root.dataset.theme = resolveTheme(theme)
      const meta = document.querySelector('meta[name="theme-color"]')
      meta?.setAttribute('content', getComputedStyle(root).getPropertyValue('--bg').trim())
    }
    apply()
    if (theme !== 'auto') return
    const media = window.matchMedia('(prefers-color-scheme: light)')
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [theme])

  useEffect(() => {
    document.documentElement.lang = locale
    void setLanguage(locale)
  }, [locale])
}

/** The function key (F8 unless changed) opens focus mode and closes it again, from anywhere. */
function useFocusKey() {
  const key = useFocus((s) => s.key)
  // The desktop app hears it even while another program is in front (src-tauri/src/focus.rs).
  useEffect(() => {
    if (isTauri) void setFocusKey(key).catch(() => {})
  }, [key])
  useEffect(() => {
    const toggle = () => {
      const { pathname, search, state } = router.state.location
      if (pathname === '/focus') void router.navigate((state as { from?: string } | null)?.from ?? '/')
      else if (!pathname.startsWith('/desktop/') && pathname !== '/welcome') void router.navigate('/focus', { state: { from: pathname + search } })
    }
    const onKey = (event: KeyboardEvent) => {
      const focusKey = useFocus.getState().key
      if (!focusKey || event.key !== focusKey || event.repeat) return
      event.preventDefault()
      toggle()
    }
    window.addEventListener('keydown', onKey)
    const stop = onFocusKey(toggle)
    return () => {
      window.removeEventListener('keydown', onKey)
      stop()
    }
  }, [])
}
