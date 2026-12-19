import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { motion } from 'motion/react'
import { Flame, MoreHorizontal, PanelLeft, Settings, Shield, Sparkles, Zap, type LucideIcon } from './icons'
import { isAdmin } from '../lib/admin'
import { NAV, type NavKey } from '../app/nav'
import { community } from '../lib/community'
import { useShopThemeGuard } from '../lib/cosmetics'
import { cx } from '../lib/cx'
import i18n from '../lib/i18n'
import { onUpdate, setHotkey, showCard, userBusy } from '../lib/desktop'
import { inQuietHours } from '../lib/quietHours'
import { isTauri } from '../lib/platform'
import { GAMES, useGames, type GameMeta } from '../lib/games'
import { importFresh } from '../lib/reload'
import { useViewer } from '../lib/viewer'
import { useAuth } from '../stores/auth'
import { useEconomy, useEquipped } from '../stores/economy'
import { useLibrary } from '../stores/library'
import { useStudy } from '../stores/study'
import { useProfile } from '../stores/profile'
import { useSettings } from '../stores/settings'
import { toast } from '../stores/toast'
import { Confetti } from './Confetti'
import { WhatsNew } from './WhatsNew'
import { FeedbackButton, FeedbackDialog } from './Feedback'
import { useGroups } from '../stores/groups'
import { DisplayName, UserAvatar, VerifiedBadge } from './cosmetics'
import { Logo, LogoMark } from './Logo'
import { AppBanner } from './AppBanner'
import { Onboarding } from './Onboarding'
import { confirmDialog } from './Confirm'
import { Modal } from './Modal'
import { NotificationBell } from './NotificationBell'
import { unreadTotal, useChats } from '../lib/chats'
import { ProgressBar } from './ui'
import { Emoji } from './Emoji'
import { CoinIcon, coinIconFor } from './CoinIcon'
import { formatNumber } from './charts'

// Duel invites need the community code, so they load after the first screen.
const RoomInvites = lazy(importFresh(() => import('./games/RoomInvites').then((module) => ({ default: module.RoomInvites }))))
const BoardInvites = lazy(importFresh(() => import('./board/BoardInvites').then((module) => ({ default: module.BoardInvites }))))
const DuelInvites = lazy(importFresh(() => import('./community/DuelInvites').then((module) => ({ default: module.DuelInvites }))))

export function AppShell() {
  const session = useAuth((s) => s.session)
  const loadProfile = useProfile((s) => s.load)
  const clearProfile = useProfile((s) => s.clear)
  const { pathname } = useLocation()

  const resetLibrary = useLibrary((s) => s.reset)

  // Switching the language being learnt brings that language's words in.
  const target = useSettings((s) => s.target)
  const firstTarget = useRef(target)
  useEffect(() => {
    if (firstTarget.current === target) return
    firstTarget.current = target
    const library = useLibrary.getState()
    if (library.loaded) void library.load()
  }, [target])
  const resetStudy = useStudy((s) => s.reset)
  const refreshSummary = useStudy((s) => s.refreshSummary)
  const loadCatalog = useEconomy((s) => s.loadCatalog)
  const loadMine = useEconomy((s) => s.loadMine)
  const resetEconomy = useEconomy((s) => s.reset)
  const applyStreakFreeze = useEconomy((s) => s.applyStreakFreeze)

  useShopThemeGuard()

  useEffect(() => {
    void loadCatalog()
  }, [loadCatalog])

  const userId = session?.user.id
  // The stores are emptied only when the account changes: on the first opening they're empty
  // already, and emptying them then made the page's own loading start a second time.
  const firstUser = useRef(true)
  useEffect(() => {
    if (!firstUser.current) {
      resetLibrary()
      resetStudy()
      resetEconomy()
      useGroups.getState().reset()
    }
    firstUser.current = false
    if (!userId) {
      clearProfile()
      return
    }
    void loadProfile(userId)
    void loadMine()
    // A missed yesterday is covered by a streak freeze before the streak is counted.
    void applyStreakFreeze().then((saved) => {
      if (saved) toast(i18n.t('shop.freezeUsed'), 'reward', '🧊')
      void refreshSummary()
    })
  }, [userId, loadProfile, clearProfile, resetLibrary, resetStudy, resetEconomy, loadMine, applyStreakFreeze, refreshSummary])

  // Friends coming online and beating my records show up as toasts.
  useEffect(() => {
    if (!userId) return
    let stop: (() => void) | undefined
    let cancelled = false
    void import('../lib/friendPulse').then((m) => {
      if (!cancelled) stop = m.startFriendPulse()
    })
    return () => {
      cancelled = true
      stop?.()
    }
  }, [userId])

  // Friends see you as online while the app is open in front of you.
  useEffect(() => {
    if (!userId) return
    // A ping every 20 seconds while the app is in front; a goodbye when it's hidden or closed,
    // so friends see you go offline at once instead of minutes later.
    const ping = () => {
      if (document.visibilityState === 'visible') void community.touch().catch(() => {})
      else void community.leave().catch(() => {})
    }
    const bye = () => void community.leave().catch(() => {})
    ping()
    const timer = setInterval(() => document.visibilityState === 'visible' && ping(), 20_000)
    document.addEventListener('visibilitychange', ping)
    window.addEventListener('pagehide', bye)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', ping)
      window.removeEventListener('pagehide', bye)
    }
  }, [userId])

  // Desktop app: a word card pops up above other windows every so often.
  const cardEvery = useSettings((s) => s.cardEvery)
  const quiet = useSettings((s) => s.quiet)
  const quietHours = useSettings((s) => s.quietHours)
  useEffect(() => {
    if (!isTauri || !userId || quiet || cardEvery <= 0) return
    const timer = setInterval(() => {
      if (inQuietHours(quietHours)) return
      // Not over a full-screen game, video or presentation; the next round will try again.
      void userBusy()
        .then((busy) => (busy ? undefined : showCard('/desktop/card')))
        .catch(() => {})
    }, cardEvery * 60_000)
    return () => clearInterval(timer)
  }, [userId, quiet, quietHours, cardEvery])

  // Desktop app: the user's own hotkey key (Ctrl+Shift+E until they pick another).
  const hotkey = useSettings((s) => s.hotkey)
  useEffect(() => {
    if (isTauri) void setHotkey(hotkey).catch(() => {})
  }, [hotkey])

  // Desktop app: say once when a new version of the app itself has downloaded.
  useEffect(() => {
    let told = ''
    return onUpdate((status) => {
      if (status.state !== 'ready' || !status.version || told === status.version) return
      told = status.version
      toast(i18n.t('settings.desktop.update.toast'), 'ok', '⬇️')
    })
  }, [])

  // Ctrl+\ (Cmd+\ on a Mac) folds the desktop sidebar to icons and back.
  const folded = useSettings((s) => s.sidebarFolded)
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === '\\' && (event.ctrlKey || event.metaKey) && !event.altKey) {
        event.preventDefault()
        const { sidebarFolded, setSidebarFolded } = useSettings.getState()
        setSidebarFolded(!sidebarFolded)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    window.scrollTo({ top: 0 })
    // Desktop app without a system frame: the body is what scrolls (TitleBar.tsx).
    document.body.scrollTo({ top: 0 })
  }, [pathname])

  return (
    <div
      className="app-frame min-h-dvh lg:pl-(--sidebar-w)"
      data-sidebar={folded ? 'folded' : 'open'}
      style={{ '--sidebar-w': folded ? '5rem' : '17rem' } as React.CSSProperties}
    >
      <div className="aurora" aria-hidden="true" />
      <div className="grain" aria-hidden="true" />
      <Sidebar />
      <TopBar />
      {/* The chats fill the screen down to the tab bar, so they keep only a small margin under them. */}
      <main className={cx('w-full px-4 pt-4 sm:px-6 lg:px-10 lg:pt-2 lg:pb-12', pathname.startsWith('/chats') ? 'pb-[calc(4.75rem+env(safe-area-inset-bottom))]' : 'pb-32')}>
        <AppBanner />
        <motion.div
          key={pathname}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        >
          <Outlet />
        </motion.div>
        <PageHeading pathname={pathname} />
        <LevelUp />
        <WhatsNew />
        <FeedbackDialog />
      </main>
      <BottomBar />
      {/* Not over the trial lesson a guest is sent straight into: the tour waits for the next page. */}
      {pathname !== '/learn/trial' && <Onboarding />}
      {userId && (
        <Suspense fallback={null}>
          <DuelInvites />
          <RoomInvites />
          <BoardInvites />
        </Suspense>
      )}
    </div>
  )
}

/** A new level: confetti and a word about it, wherever it happens (not the level loading in). */
function LevelUp() {
  const { t } = useTranslation()
  const level = useViewer().level
  const last = useRef(level)
  const born = useRef(performance.now())
  const [party, setParty] = useState(0)
  useEffect(() => {
    const before = last.current
    last.current = level
    if (level <= before || performance.now() - born.current < 4000) return
    toast(t('learn.summary.levelUp', { level }), 'reward', '🎉')
    setParty(Date.now())
    const timer = setTimeout(() => setParty(0), 3000)
    return () => clearTimeout(timer)
  }, [level, t])
  return party ? <Confetti key={party} /> : null
}

/**
 * Every page has one main heading (for screen readers and search): a page without its own gets
 * the section's name, unseen. Pages load lazily, so it looks again whenever the page changes.
 */
function PageHeading({ pathname }: { pathname: string }) {
  const { t } = useTranslation()
  const ref = useRef<HTMLHeadingElement>(null)
  const [needed, setNeeded] = useState(false)
  const key = currentKey(pathname)
  useEffect(() => {
    const main = ref.current?.closest('main')
    if (!main) return
    const check = () => setNeeded(!main.querySelector('h1:not([data-shell])'))
    check()
    const watch = new MutationObserver(check)
    watch.observe(main, { childList: true, subtree: true })
    return () => watch.disconnect()
  }, [pathname])
  return (
    <h1 ref={ref} data-shell="" className="sr-only" hidden={!needed || !key}>
      {key ? t(`nav.${key}`) : ''}
    </h1>
  )
}

function currentKey(pathname: string): NavKey | 'settings' | 'admin' | null {
  if (pathname === '/') return 'home'
  if (pathname.startsWith('/settings')) return 'settings'
  if (pathname.startsWith('/admin')) return 'admin'
  if (pathname.startsWith('/decks') || pathname.startsWith('/people/')) return 'community'
  if (pathname.startsWith('/play/')) return 'games'
  return NAV.find((item) => item.to !== '/' && pathname.startsWith(item.to))?.key ?? null
}

function Sidebar() {
  const { t } = useTranslation()
  const viewer = useViewer()
  const equipped = useEquipped()
  const folded = useSettings((s) => s.sidebarFolded)
  const setFolded = useSettings((s) => s.setSidebarFolded)
  const chatsUnread = unreadTotal(useChats((s) => s.threads))

  return (
    <aside
      className={cx(
        'app-sidebar fixed top-(--titlebar) bottom-0 left-0 z-30 hidden w-(--sidebar-w) flex-col overflow-hidden border-r border-line bg-bg/55 py-6 backdrop-blur-2xl lg:flex',
        folded ? 'px-3' : 'px-4',
      )}
    >
      <Link to="/" className={cx('mb-8', folded ? 'px-1.5' : 'px-3')} aria-label="Lexicove">
        {folded ? <LogoMark className="size-8" /> : <Logo />}
      </Link>

      <nav aria-label={t('nav.main')} className="flex flex-1 flex-col gap-1 overflow-y-auto">
        {NAV.map((item) => (
          <SidebarLink key={item.key} to={item.to} icon={item.icon} label={t(`nav.${item.key}`)} badge={item.key === 'chats' ? chatsUnread : 0} />
        ))}
        {!folded && <PinnedGames />}
      </nav>

      <div className="flex flex-col gap-1">
        {isAdmin(viewer.role) && <SidebarLink to="/admin" icon={Shield} label={t('nav.admin')} />}
        <FeedbackButton variant="sidebar" folded={folded} />
        <SidebarLink to="/settings" icon={Settings} label={t('nav.settings')} />
        <button
          type="button"
          onClick={() => setFolded(!folded)}
          aria-pressed={folded}
          title={`${t(folded ? 'nav.unfold' : 'nav.fold')} (Ctrl+\\)`}
          className="group relative flex items-center gap-3 rounded-control px-3 py-2.5 text-sm font-medium text-muted transition-colors hover:bg-surface hover:text-fg"
        >
          <PanelLeft className="relative size-5 shrink-0" strokeWidth={2} />
          <span className="sidebar-label relative truncate">{t(folded ? 'nav.unfold' : 'nav.fold')}</span>
        </button>
        {folded ? (
          <Link to="/profile" className="mt-3 grid place-items-center" title={viewer.name}>
            <UserAvatar name={viewer.name} url={viewer.avatarUrl} size={40} avatar={equipped.avatar} frame={equipped.frame} />
          </Link>
        ) : (
        <Link
          to="/profile"
          className="glass ring-gradient lift mt-3 flex flex-col gap-3 rounded-card p-3.5"
        >
          <span className="flex items-center gap-3">
            <UserAvatar name={viewer.name} url={viewer.avatarUrl} size={40} avatar={equipped.avatar} frame={equipped.frame} />
            <span className="min-w-0 flex-1">
              <span className="flex min-w-0 items-center gap-1">
                <DisplayName name={viewer.name} color={equipped.nameColor} className="truncate text-sm font-semibold" />
                {viewer.verified && <VerifiedBadge badge={viewer.badge} />}
              </span>
              <span className="block text-xs text-muted">{t('common.level', { level: viewer.level })}</span>
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-bold text-coin tabular-nums">
              <CoinIcon amount={viewer.coins} className="size-4" />
              {formatNumber(viewer.coins)}
            </span>
          </span>
          <ProgressBar value={viewer.intoLevel} max={viewer.needed} className="h-1.5" />
        </Link>
        )}
      </div>
    </aside>
  )
}

/** Games pinned on the Games page, listed under Profile. */
function PinnedGames() {
  const { t } = useTranslation()
  const pinned = useGames((s) => s.pinned)
  const games = pinned.map((id) => GAMES.find((game) => game.id === id)).filter((game): game is GameMeta => Boolean(game))
  if (games.length === 0) return null
  return (
    <div className="mt-4 flex flex-col gap-0.5">
      <h2 className="px-3 pb-1 text-xs font-semibold tracking-wide text-subtle uppercase">{t('nav.games')}</h2>
      {games.map((game) => (
        <NavLink
          key={game.id}
          to={`/games/${game.id}`}
          className={({ isActive }) =>
            cx(
              'flex items-center gap-3 rounded-control px-3 py-2 text-sm font-medium transition-colors',
              isActive ? 'bg-surface-hover text-fg' : 'text-muted hover:bg-surface hover:text-fg',
            )
          }
        >
          <span className="grid size-5 place-items-center text-base" aria-hidden="true">
            <Emoji e={game.emoji} />
          </span>
          <span className="truncate">{t(`games.items.${game.id}.name`)}</span>
        </NavLink>
      ))}
    </div>
  )
}

/** Focus mode takes the whole screen: a click on it asks first. */
function useAskFocus() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  return (event: { preventDefault: () => void }) => {
    event.preventDefault()
    void confirmDialog({ title: t('focus.askTitle'), text: t('focus.askText'), confirm: t('focus.askGo') }).then((ok) => {
      if (ok) void navigate('/focus', { state: { from: pathname } })
    })
  }
}

function SidebarLink({ to, icon: Icon, label, badge = 0 }: { to: string; icon: LucideIcon; label: string; badge?: number }) {
  const askFocus = useAskFocus()
  return (
    <NavLink
      to={to}
      onClick={to === '/focus' ? askFocus : undefined}
      end={to === '/'}
      title={label}
      aria-label={label}
      className={({ isActive }) =>
        cx(
          'group relative flex items-center gap-3 rounded-control px-3 py-2.5 text-sm font-medium transition-colors duration-(--dur-hover)',
          isActive ? 'text-fg' : 'text-muted hover:bg-surface hover:text-fg',
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <motion.span
              layoutId="sidebar-active"
              className="absolute inset-0 rounded-control border border-line bg-surface-hover"
              transition={{ type: 'spring', stiffness: 500, damping: 40 }}
            >
              <span className="bg-gradient-accent absolute top-2.5 bottom-2.5 -left-px w-[3px] rounded-full shadow-[0_0_12px_var(--accent)]" />
            </motion.span>
          )}
          <Icon className={cx('relative size-5 shrink-0', isActive && 'text-accent')} strokeWidth={2} />
          <span className="sidebar-label relative flex-1 truncate">{label}</span>
          {badge > 0 && (
            <span className="relative grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1.5 text-[0.6875rem] font-bold text-on-accent tabular-nums">{badge > 99 ? '99+' : badge}</span>
          )}
        </>
      )}
    </NavLink>
  )
}

function TopBar() {
  const { t } = useTranslation()
  const viewer = useViewer()
  const equipped = useEquipped()
  const { pathname } = useLocation()
  const key = currentKey(pathname)

  return (
    <header className="pt-safe sticky top-0 z-20 border-b border-line/60 bg-bg/60 backdrop-blur-2xl backdrop-saturate-150">
      <div className="flex h-16 w-full items-center justify-between gap-2 px-3 min-[360px]:px-4 sm:gap-3 sm:px-6 lg:h-20 lg:px-10">
        <Link to="/" className="lg:hidden">
          <Logo compact />
        </Link>
        {/* The section's name; the page itself carries the one main heading. */}
        <p className="hidden font-display text-xl font-semibold lg:block">{key ? t(`nav.${key}`) : ''}</p>

        {/* On a phone everything fits between equal margins: tighter gaps and 36px buttons. */}
        <div className="flex min-w-0 items-center gap-1 sm:gap-2">
          {viewer.boostUntil && <BoostPill until={viewer.boostUntil} />}
          {/* Streak, coins and level in one capsule: lighter than three separate pills. */}
          <div className="flex h-9 items-center rounded-full border border-line bg-surface text-sm font-bold tabular-nums sm:h-10">
            <Stat icon={Flame} value={viewer.streak} label={t('common.streak')} tone={viewer.streak > 0 ? 'text-fire' : 'text-subtle'} />
            <span className="h-5 w-px bg-line" aria-hidden="true" />
            <Stat icon={coinIconFor(viewer.coins) as LucideIcon} value={viewer.coins} label={t('common.coins')} tone="text-coin" to="/shop" badge="bg-coin" />
            <span className="h-5 w-px bg-line" aria-hidden="true" />
            <Stat icon={Sparkles} value={viewer.level} label={t('common.level', { level: viewer.level })} tone="text-xp"  to="/profile" />
          </div>
          {!viewer.isGuest && <NotificationBell />}
          <Link
            to="/settings"
            aria-label={t('nav.settings')}
            title={t('nav.settings')}
            className="grid size-9 place-items-center rounded-full text-fg/85 transition-colors duration-300 hover:bg-surface hover:text-fg sm:size-10 max-[359px]:hidden lg:hidden"
          >
            <Settings className="size-5" />
          </Link>
          <span className="mx-0.5 hidden h-6 w-px bg-line sm:block" aria-hidden="true" />
          <Link to="/profile" aria-label={t('nav.profile')} title={t('nav.profile')} className="shrink-0 rounded-full transition-transform duration-300 hover:scale-105">
            <UserAvatar name={viewer.name} url={viewer.avatarUrl} size={36} avatar={equipped.avatar} frame={equipped.frame} />
          </Link>
        </div>
      </div>
    </header>
  )
}

/** Double XP is on: shows the minutes left and disappears when the boost ends. */
function BoostPill({ until }: { until: Date }) {
  const { t } = useTranslation()
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const left = Math.max(0, Math.round((until.getTime() - now) / 1000))
  if (left === 0) return null
  return (
    <span title={t('shop.boostActive')} className="glass inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-bold text-xp tabular-nums">
      <Zap className="size-[1.1rem]" strokeWidth={2.4} aria-hidden="true" />
      <span className="hidden sm:inline">×2</span>
      {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
    </span>
  )
}

/** One number in the top bar's capsule; a link when it leads somewhere (coins: the shop). */
/** A number that rolls up to its new value when it grows (coins coming in), and jumps when it falls. */
function useRolling(value: number): [number, boolean, { n: number; key: number } | null] {
  const [shown, setShown] = useState(value)
  const [rolling, setRolling] = useState(false)
  // What just came in ("+16"), for a moment; not the first count loading in with the page.
  const [gain, setGain] = useState<{ n: number; key: number } | null>(null)
  const born = useRef(performance.now())
  const from = useRef(value)
  const shownFrom = useRef(value)
  useEffect(() => {
    const start = from.current
    from.current = value
    if (value > start && performance.now() - born.current > 4000) {
      setGain({ n: value - start, key: Date.now() })
      const timer = setTimeout(() => setGain(null), 1800)
      return () => clearTimeout(timer)
    }
  }, [value])
  useEffect(() => {
    const start = shownFrom.current
    shownFrom.current = value
    // The count loading in (from 0, or in the first seconds) is shown as it is, not rolled up to.
    if (value <= start || start === 0 || performance.now() - born.current < 4000 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(value)
      return
    }
    let raf = 0
    const t0 = performance.now()
    setRolling(true)
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / 900)
      setShown(Math.round(start + (value - start) * (1 - Math.pow(1 - k, 3))))
      if (k < 1) raf = requestAnimationFrame(tick)
      else setRolling(false)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value])
  return [shown, rolling, gain]
}

function Stat({ icon: Icon, value, label, tone, to, className, badge }: { icon: LucideIcon; value: number; label: string; tone: string; to?: string; className?: string; /** A colour for the "+16" that floats out when the number grows. */ badge?: string }) {
  const [shown, rolling, gain] = useRolling(value)
  const inner = (
    <>
      <Icon className={cx('size-[1.1rem] transition-transform duration-300', tone, rolling && 'scale-125 rotate-12')} strokeWidth={2.4} aria-hidden="true" />
      <span className={cx('relative tabular-nums transition-colors duration-300', rolling && tone)}>
        {formatNumber(shown)}
        {badge && gain && (
          <motion.span
            key={gain.key}
            aria-hidden="true"
            initial={{ opacity: 0, y: -4, scale: 0.7 }}
            animate={{ opacity: [0, 1, 1, 0], y: [-4, 8, 12, 18], scale: [0.7, 1.1, 1, 1] }}
            transition={{ duration: 1.7, times: [0, 0.15, 0.7, 1] }}
            className={cx('pointer-events-none absolute top-full left-1/2 mt-1 -translate-x-1/2 rounded-full px-2 py-0.5 text-xs font-bold whitespace-nowrap text-bg shadow-md', badge)}
          >
            +{formatNumber(gain.n)}
          </motion.span>
        )}
      </span>
    </>
  )
  const look = cx('inline-flex h-full items-center gap-1.5 px-2.5 sm:px-3', className)
  return to ? (
    <Link to={to} title={label} aria-label={`${label}: ${value}`} className={cx(look, 'rounded-full transition-colors duration-300 hover:bg-surface-hover')}>
      {inner}
    </Link>
  ) : (
    <span title={label} aria-label={`${label}: ${value}`} className={look}>
      {inner}
    </span>
  )
}

function BottomBar() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const askFocus = useAskFocus()
  const [more, setMore] = useState(false)
  const rest = NAV.filter((item) => !item.inBottomBar)
  // "More" lights up on any section it holds.
  const inMore = [...rest.map((item) => item.to), '/settings', '/decks'].some((path) => pathname.startsWith(path))
  useEffect(() => setMore(false), [pathname])
  return (
    <nav
      aria-label={t('nav.main')}
      className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/80 backdrop-blur-xl lg:hidden"
    >
      <ul className="mx-auto flex h-16 max-w-md items-stretch justify-around px-1">
        {NAV.filter((item) => item.inBottomBar).map(({ key, to, icon: Icon, also }) => (
          <li key={key} className="min-w-0 flex-1">
            <NavLink
              to={to}
              end={to === '/'}
              onClick={to === '/focus' ? askFocus : undefined}
              className={({ isActive }) =>
                cx(
                  'flex h-full flex-col items-center justify-center gap-1 text-[0.625rem] font-semibold transition-colors min-[400px]:text-[0.6875rem]',
                  isActive || also?.some((path) => pathname.startsWith(path)) ? 'text-fg' : 'text-subtle',
                )
              }
            >
              {({ isActive: exact }) => {
                const isActive = exact || Boolean(also?.some((path) => pathname.startsWith(path)))
                return (
                <>
                  <span
                    className={cx(
                      'grid h-7 w-11 place-items-center rounded-full transition-colors',
                      isActive && 'bg-accent/15',
                    )}
                  >
                    <Icon className={cx('size-5', isActive && 'text-accent')} strokeWidth={isActive ? 2.4 : 2} />
                  </span>
                  <span className="max-w-full truncate text-[10px] tracking-tight min-[400px]:text-[11px]">{t(`nav.${key}`)}</span>
                </>
                )
              }}
            </NavLink>
          </li>
        ))}
        <li className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => setMore(true)}
            aria-expanded={more}
            className={cx('flex h-full w-full flex-col items-center justify-center gap-1 font-semibold transition-colors', inMore || more ? 'text-fg' : 'text-subtle')}
          >
            <span className={cx('grid h-7 w-11 place-items-center rounded-full transition-colors', (inMore || more) && 'bg-accent/15')}>
              <MoreHorizontal className={cx('size-5', (inMore || more) && 'text-accent')} />
            </span>
            <span className="max-w-full truncate text-[10px] tracking-tight min-[400px]:text-[11px]">{t('nav.more')}</span>
          </button>
        </li>
      </ul>
      <Modal open={more} onClose={() => setMore(false)} title={t('nav.more')}>
        <ul className="grid grid-cols-3 gap-2">
          {[...rest.map((item) => ({ key: item.key as string, to: item.to, Icon: item.icon })), { key: 'settings', to: '/settings', Icon: Settings }].map(({ key, to, Icon }) => {
            const here = pathname.startsWith(to)
            return (
              <li key={key}>
                <Link
                  to={to}
                  onClick={(event) => {
                    if (to === '/focus') askFocus(event)
                    setMore(false)
                  }}
                  className={cx('flex h-20 flex-col items-center justify-center gap-1.5 rounded-card border text-xs font-semibold transition-colors', here ? 'border-accent bg-accent/10 text-fg' : 'border-line bg-surface text-muted hover:text-fg')}
                >
                  <Icon className={cx('size-6', here && 'text-accent')} />
                  {t(`nav.${key}`)}
                </Link>
              </li>
            )
          })}
          <li>
            <FeedbackButton variant="tile" onBefore={() => setMore(false)} />
          </li>
        </ul>
      </Modal>
    </nav>
  )
}

