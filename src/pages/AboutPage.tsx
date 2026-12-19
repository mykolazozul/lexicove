import { useEffect, useRef, useState, type ReactNode } from 'react'
import { LOCALES, LOCALE_NAMES } from '../lib/locale'
import { useSettings } from '../stores/settings'
import { useTranslation } from 'react-i18next'
import { setLanguage } from '../lib/i18n'
import { Link } from 'react-router'
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform, type MotionValue } from 'motion/react'
import {
  Globe,
  BookText,
  BookmarkPlus,
  Puzzle,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  Coins,
  Crown,
  Flame,
  Gamepad2,
  Layers,
  Monitor,
  Sparkles,
  Swords,
  X,
  ChartLine,
  Users,
  BellRing,
  ShoppingBag,
  Share,
  Cards,
} from '../components/icons'
import { Logo } from '../components/Logo'
import { ReaderDemo } from '../components/about/ReaderDemo'
import { tabTitle } from '../lib/tabTitle'
import { useAuth } from '../stores/auth'

const EASE = [0.22, 1, 0.36, 1] as const
/** The studio that made Lexicove. */
const STUDIO_URL = 'https://vertex-studio-three-phi.vercel.app'

/**
 * What Lexicove is, for people who haven't used it yet (from the sign-in page) and for those who
 * have (from Settings): what it does, with drawn "screenshots" of the app, and the usual questions.
 */
export function AboutPage() {
  const { t, i18n } = useTranslation()
  const signedIn = useAuth((s) => Boolean(s.session && !s.session.user.is_anonymous))

  // A link in one language (/about?lang=es): this page is shown in it, the saved choice stays.
  useEffect(() => {
    const lang = new URLSearchParams(window.location.search).get('lang')
    if (!lang || !['uk', 'en', 'es', 'es-419'].includes(lang) || lang === i18n.language) return
    const before = i18n.language
    void setLanguage(lang)
    document.documentElement.lang = lang
    return () => {
      void setLanguage(before)
      document.documentElement.lang = before
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const [heroGone, setHeroGone] = useState(false)
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 640px)').matches)
  useEffect(() => {
    const query = window.matchMedia('(min-width: 640px)')
    const update = () => setWide(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  const start = signedIn ? { to: '/', label: t('about.nav.open') } : { to: '/welcome', label: t('about.nav.start') }

  useEffect(() => {
    document.title = t('about.title')
    // Leaving: the tab takes the next page's own name (not the one before /about).
    return () => {
      document.title = tabTitle(window.location.pathname)
    }
  }, [t])

  return (
    <div className="min-h-dvh bg-bg text-fg">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-3 focus:py-2 focus:text-white">
        {t('about.skip')}
      </a>
      <header className="fixed inset-x-0 top-[calc(var(--titlebar,0px)+12px)] z-40 flex justify-center px-4">
        <nav className="flex items-center gap-2 rounded-full border border-line bg-elevated/80 py-2 pr-2 pl-4 shadow-xl backdrop-blur-xl">
          <Link to={signedIn ? '/' : '/welcome'} aria-label="Lexicove" className="mr-2 py-0.5">
            <Logo />
          </Link>
          {(['features', 'how', 'faq'] as const).map((id) => (
            <a key={id} href={`#${id}`} className="hidden rounded-full px-3 py-2 text-sm font-medium text-muted transition-colors duration-300 hover:bg-surface hover:text-fg md:block">
              {t(`about.nav.${id}`)}
            </a>
          ))}
          <LanguageMenu />
          {/* On a phone the hero has its own big button: this one comes once that is scrolled away. */}
          <AnimatePresence initial={false}>
            {(heroGone || wide) && (
              <motion.span initial={{ opacity: 0, width: 0 }} animate={{ opacity: 1, width: 'auto' }} exit={{ opacity: 0, width: 0 }} transition={{ duration: 0.4, ease: EASE }} className="overflow-hidden">
                <Link to={start.to} className="btn btn-primary h-9 px-3 text-sm whitespace-nowrap">
                  {start.label}
                </Link>
              </motion.span>
            )}
          </AnimatePresence>
        </nav>
      </header>

      <main id="main">
        <Hero cta={start} onCtaVisible={(visible) => setHeroGone(!visible)} />
        <Tagline />
        <Features />
        <MoreFeatures />
        <HowItWorks />
        <Faq />
        <FinalCta cta={start} />
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 border-t border-line px-4 py-8 text-sm text-muted sm:px-6">
        <span>
          © Lexicove · {t('about.madeBy')}{' '}
          <a href={STUDIO_URL} target="_blank" rel="noreferrer" className="font-semibold text-fg underline-offset-4 hover:underline">
            Vertex Studio
          </a>
        </span>
        <div className="flex gap-4">
          <Link to="/privacy" className="hover:text-fg">{t('legal.privacy.title')}</Link>
          <Link to="/terms" className="hover:text-fg">{t('legal.terms.title')}</Link>
          <a href="https://github.com/mykolazozul/lexicove" target="_blank" rel="noreferrer" className="hover:text-fg">GitHub</a>
        </div>
      </footer>
    </div>
  )
}

/** A block that rises into place once, when it first scrolls into view. */
/** The page's language, picked here too (a visitor may not read the one it opened in). */
function LanguageMenu() {
  const locale = useSettings((s) => s.locale)
  const setLocale = useSettings((s) => s.setLocale)
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false)
    }
    window.addEventListener('pointerdown', close)
    return () => window.removeEventListener('pointerdown', close)
  }, [open])
  return (
    <div ref={box} className="relative">
      <button type="button" aria-haspopup="listbox" aria-expanded={open} aria-label={LOCALE_NAMES[locale]} onClick={() => setOpen((v) => !v)} className="flex h-9 items-center gap-1.5 rounded-full px-2.5 text-sm font-semibold text-muted uppercase hover:bg-surface hover:text-fg">
        <Globe className="size-4" />
        {locale === 'es-419' ? 'es-la' : locale}
      </button>
      {open && (
        <ul role="listbox" className="absolute top-11 right-0 z-50 w-48 rounded-card border border-line bg-elevated p-1 shadow-xl">
          {LOCALES.map((code) => (
            <li key={code}>
              <button
                type="button"
                role="option"
                aria-selected={code === locale}
                onClick={() => {
                  setLocale(code)
                  setOpen(false)
                }}
                className={`flex w-full items-center justify-between rounded-control px-3 py-2 text-left text-sm ${code === locale ? 'bg-accent/12 text-fg' : 'text-muted hover:bg-surface hover:text-fg'}`}
              >
                {LOCALE_NAMES[code]}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Rise({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: reduce ? 0 : 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      // Starts a little before the section comes into view, so no empty dark block waits there.
      viewport={{ once: true, margin: '0px 0px 15% 0px' }}
      transition={{ duration: 0.45, delay: Math.min(delay, 0.2), ease: EASE }}
    >
      {children}
    </motion.div>
  )
}

function Hero({ cta, onCtaVisible }: { cta: { to: string; label: string }; onCtaVisible: (visible: boolean) => void }) {
  const { t } = useTranslation()
  const button = useRef<HTMLAnchorElement>(null)
  useEffect(() => {
    const el = button.current
    if (!el) return
    const observer = new IntersectionObserver(([entry]) => onCtaVisible(Boolean(entry?.isIntersecting)), { rootMargin: '-80px 0px 0px 0px' })
    observer.observe(el)
    return () => observer.disconnect()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const rise = (delay: number) => ({ initial: { opacity: 0, y: 24 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.7, delay, ease: EASE } })
  const chips = [
    { icon: <BookOpen className="size-3.5 text-accent" />, text: t('about.hero.chips.books') },
    { icon: <Sparkles className="size-3.5 text-accent" />, text: 'Gemini' },
    { icon: <Layers className="size-3.5 text-success" />, text: t('about.hero.chips.sync') },
    { icon: <Monitor className="size-3.5 text-muted" />, text: t('about.hero.chips.devices') },
    { icon: <Users className="size-3.5 text-fire" />, text: t('about.hero.chips.friends') },
  ]
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-28 pb-20 sm:gap-12 sm:px-6 sm:pt-32 sm:pb-24 lg:grid-cols-[1.05fr_1fr] lg:pt-40">
      <div className="min-w-0">
        <motion.p {...rise(0)} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium text-muted">
          <Check className="size-3.5 text-success" />
          {t('about.hero.proof')}
        </motion.p>
        <motion.h1
          {...rise(0.05)}
          className="mt-5 max-w-[680px] bg-gradient-to-r from-fg to-muted bg-clip-text pb-2 font-display text-[2rem] leading-[1.1] font-semibold min-[400px]:text-4xl tracking-tight text-balance text-transparent sm:text-5xl"
        >
          {/* Each line balanced on its own, so a phone breaks "а слова вчи / без зубріння", not one word alone. */}
          <span className="block text-balance">{t('about.hero.line1')}</span>
          <span className="block text-balance">{t('about.hero.line2')}</span>
        </motion.h1>
        <motion.p {...rise(0.1)} className="mt-5 max-w-[680px] text-base text-pretty text-muted sm:mt-6 sm:text-lg">
          {t('about.hero.text')}
        </motion.p>
        <motion.div {...rise(0.2)} className="mt-7 grid grid-cols-1 gap-3 sm:mt-8 sm:flex sm:flex-wrap sm:items-center">
          <Link ref={button} to={cta.to} className="btn btn-primary h-12 w-full justify-center px-5 text-base active:scale-[0.98] sm:h-11 sm:w-auto">
            {cta.label}
            <ArrowRight className="size-4" />
          </Link>
          <a href="#how" className="btn btn-secondary h-12 w-full justify-center px-4 text-base sm:btn-ghost sm:h-11 sm:w-auto">
            {t('about.hero.secondary')}
          </a>
        </motion.div>
        <motion.ul {...rise(0.3)} className="mt-6 flex flex-wrap gap-2" aria-label={t('about.features.eyebrow')}>
          {chips.map((chip) => (
            <li key={chip.text} className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-xs font-medium text-fg/80">
              {chip.icon}
              {chip.text}
            </li>
          ))}
        </motion.ul>
      </div>
      <motion.div className="min-w-0" initial={{ opacity: 0, y: 32, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.8, delay: 0.15, ease: EASE }}>
        <ReaderDemo />
      </motion.div>
    </section>
  )
}

/** A window of the app, drawn: a frame with a title bar around a mock screen. */
function Window({ children, title, className = '' }: { children: ReactNode; title?: string; className?: string }) {
  return (
    <div aria-hidden="true" className={`overflow-hidden rounded-2xl border border-line bg-elevated shadow-2xl shadow-black/30 ${className}`}>
      <div className="flex items-center gap-1.5 border-b border-line px-4 py-3">
        <span className="size-2.5 rounded-full bg-danger/70" />
        <span className="size-2.5 rounded-full bg-coin/70" />
        <span className="size-2.5 rounded-full bg-success/70" />
        {title && <span className="ml-3 truncate text-xs font-medium text-subtle">{title}</span>}
      </div>
      {children}
    </div>
  )
}

/** The big line: each word lights up as it scrolls past the middle of the screen. */
function Tagline() {
  const { t } = useTranslation()
  const reduce = useReducedMotion()
  const box = useRef<HTMLParagraphElement>(null)
  const { scrollYProgress } = useScroll({ target: box, offset: ['start 85%', 'end 45%'] })
  const words = t('about.tagline').split(' ')
  return (
    <section className="mx-auto max-w-6xl px-4 py-24 sm:px-6 sm:py-32">
      <p ref={box} className="mx-auto max-w-[880px] font-display text-3xl font-semibold tracking-tight text-balance sm:text-4xl lg:text-5xl lg:leading-tight">
        {words.map((word, i) =>
          reduce ? (
            <span key={i}>{word} </span>
          ) : (
            <TaglineWord key={i} progress={scrollYProgress} from={i / words.length} to={(i + 1) / words.length}>
              {word}
            </TaglineWord>
          ),
        )}
      </p>
    </section>
  )
}

function TaglineWord({ children, progress, from, to }: { children: string; progress: MotionValue<number>; from: number; to: number }) {
  const opacity = useTransform(progress, [from, to], [0.28, 1])
  return <motion.span style={{ opacity }}>{children} </motion.span>
}

function Features() {
  const { t } = useTranslation()
  const rows: Array<{ id: 'reader' | 'table' | 'learn' | 'play' | 'focus'; icon: ReactNode; mock: ReactNode }> = [
    { id: 'reader', icon: <BookOpen className="size-5" />, mock: <PdfMock /> },
    { id: 'table', icon: <Layers className="size-5" />, mock: <TableMock /> },
    { id: 'learn', icon: <Gamepad2 className="size-5" />, mock: <QuizMock /> },
    { id: 'play', icon: <Swords className="size-5" />, mock: <PlayMock /> },
    { id: 'focus', icon: <Monitor className="size-5" />, mock: <FocusMock /> },
  ]
  return (
    <section id="features" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-16 sm:px-6">
      <Rise className="mx-auto max-w-[680px] text-center">
        <p className="text-sm font-semibold text-accent">{t('about.features.eyebrow')}</p>
        <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{t('about.features.title')}</h2>
      </Rise>
      <div className="mt-16 flex flex-col gap-24">
        {rows.map((row, i) => (
          <div key={row.id} className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
            <Rise className={i % 2 ? 'lg:order-2' : ''}>
              <span className="grid size-11 place-items-center rounded-xl bg-accent/15 text-accent">{row.icon}</span>
              <h3 className="mt-5 font-display text-2xl font-semibold tracking-tight text-balance sm:text-3xl">{t(`about.features.${row.id}.title`)}</h3>
              <p className="mt-4 max-w-[520px] text-base text-pretty text-muted">{t(`about.features.${row.id}.text`)}</p>
            </Rise>
            <Rise delay={0.1} className={i % 2 ? 'lg:order-1' : ''}>
              {row.mock}
            </Rise>
          </div>
        ))}
      </div>
    </section>
  )
}

/** The rest of what Lexicove does, in a compact grid under the big feature rows. */
function MoreFeatures() {
  const { t } = useTranslation()
  const items: Array<{ id: 'board' | 'vocab' | 'chatWord' | 'stats' | 'friends' | 'push' | 'shop' | 'share' | 'decks'; icon: ReactNode }> = [
    { id: 'board', icon: <Puzzle className="size-5" /> },
    { id: 'vocab', icon: <BookText className="size-5" /> },
    { id: 'chatWord', icon: <BookmarkPlus className="size-5" /> },
    { id: 'stats', icon: <ChartLine className="size-5" /> },
    { id: 'friends', icon: <Users className="size-5" /> },
    { id: 'push', icon: <BellRing className="size-5" /> },
    { id: 'shop', icon: <ShoppingBag className="size-5" /> },
    { id: 'share', icon: <Share className="size-5" /> },
    { id: 'decks', icon: <Cards className="size-5" /> },
  ]
  return (
    <section className="mx-auto max-w-6xl px-4 pb-8 sm:px-6">
      <Rise>
        <h2 className="text-center font-display text-2xl font-semibold tracking-tight sm:text-3xl">{t('about.more.title')}</h2>
      </Rise>
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item, i) => (
          <Rise key={item.id} delay={0.04 * i}>
            <div className="glass flex h-full gap-4 rounded-card p-5">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/15 text-accent">{item.icon}</span>
              <div>
                <h3 className="font-semibold">{t(`about.more.${item.id}.title`)}</h3>
                <p className="mt-1 text-sm text-pretty text-muted">{t(`about.more.${item.id}.text`)}</p>
              </div>
            </div>
          </Rise>
        ))}
      </div>
    </section>
  )
}

/** A printed PDF page with a passage selected and its translation beside it. */
function PdfMock() {
  const { t } = useTranslation()
  return (
    <Window title="cheese.pdf · p. 12">
      <div className="grid gap-4 bg-surface p-5 sm:grid-cols-[1.2fr_1fr]">
        <div className="rounded-lg bg-white p-4 text-[13px] leading-relaxed text-neutral-800 shadow-md">
          <div className="mb-2 h-2 w-1/2 rounded bg-neutral-300" />
          <p lang="en">
            Once, long ago, in a land far away, there lived four little characters who ran through a maze looking for cheese to{' '}
            <mark className="rounded bg-violet-300/60 px-0.5 text-neutral-900">nourish them and make them happy.</mark>
          </p>
          <div className="mt-3 space-y-1.5">
            <div className="h-1.5 w-full rounded bg-neutral-200" />
            <div className="h-1.5 w-5/6 rounded bg-neutral-200" />
            <div className="h-1.5 w-2/3 rounded bg-neutral-200" />
          </div>
        </div>
        <div className="rounded-xl border border-line bg-elevated p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-accent">
            <Sparkles className="size-3.5" />
            Gemini
          </div>
          <p className="mt-2 text-sm font-medium text-fg">{t('about.mock.pdfTr')}</p>
          <div className="mt-3 inline-flex rounded-full border border-line p-0.5 text-[11px] font-semibold">
            <span className="rounded-full px-2 py-0.5 text-muted">Text</span>
            <span className="rounded-full bg-accent px-2 py-0.5 text-white">PDF</span>
          </div>
        </div>
      </div>
    </Window>
  )
}

function TableMock() {
  const { t } = useTranslation()
  const rows = [
    { word: 'deal with', tr: t('about.mock.translation'), status: 'learning', book: true },
    { word: 'maze', tr: t('about.mock.maze'), status: 'new', book: true },
    { word: 'reluctant', tr: t('about.mock.options.0'), status: 'known', book: false },
    { word: 'sniff', tr: t('about.mock.sniff'), status: 'learning', book: true },
  ] as const
  const chip = { new: 'bg-accent/15 text-accent', learning: 'bg-coin/15 text-coin', known: 'bg-success/15 text-success' }
  return (
    <Window title={t('about.mock.table')}>
      <ul className="divide-y divide-line">
        {rows.map((row, i) => (
          <motion.li
            key={row.word}
            className="flex items-center gap-3 px-5 py-3.5"
            initial={{ opacity: 0, x: 16 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.15 + i * 0.08, ease: EASE }}
          >
            <span lang="en" className="w-24 shrink-0 font-semibold sm:w-28">{row.word}</span>
            <span className="min-w-0 flex-1 truncate text-sm text-muted">{row.tr}</span>
            {row.book && <BookOpen className="size-4 shrink-0 text-subtle" />}
            <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${chip[row.status]}`}>{t(`about.mock.status.${row.status}`)}</span>
          </motion.li>
        ))}
      </ul>
      <div className="flex items-center gap-2 border-t border-line px-5 py-3 text-xs text-subtle">
        <RefreshDot />
        Notion
      </div>
    </Window>
  )
}

function RefreshDot() {
  return (
    <span className="relative flex size-2">
      <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />
      <span className="relative inline-flex size-2 rounded-full bg-success" />
    </span>
  )
}

function QuizMock() {
  const { t } = useTranslation()
  const reduce = useReducedMotion()
  const [chosen, setChosen] = useState<number | null>(null)
  useEffect(() => {
    if (reduce) return setChosen(0)
    const timer = setInterval(() => setChosen((v) => (v === null ? 0 : null)), 2400)
    return () => clearInterval(timer)
  }, [reduce])
  const options = [0, 1, 2, 3].map((i) => t(`about.mock.options.${i}`))
  return (
    <Window>
      <div className="p-5">
        <div className="h-2 overflow-hidden rounded-full bg-surface">
          <motion.div className="h-full origin-left rounded-full bg-accent" initial={{ scaleX: 0.2 }} whileInView={{ scaleX: 0.65 }} viewport={{ once: true }} transition={{ duration: 1, ease: EASE }} />
        </div>
        <p className="mt-5 font-display text-lg font-semibold">{t('about.mock.quiz')}</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {options.map((option, i) => (
            <div
              key={option}
              className={`rounded-xl border px-3 py-3 text-sm font-medium transition-colors duration-300 ${chosen === i ? 'border-success bg-success/15 text-success' : 'border-line bg-surface text-fg'}`}
            >
              {option}
            </div>
          ))}
        </div>
      </div>
    </Window>
  )
}

function PlayMock() {
  const { t } = useTranslation()
  const league = [
    { name: 'Olena K.', xp: 1284, you: false },
    { name: 'Lexicove', xp: 1157, you: true },
    { name: 'Andrii M.', xp: 973, you: false },
  ]
  return (
    <div className="grid gap-4 sm:grid-cols-[0.8fr_1.2fr]" aria-hidden="true">
      <div className="flex flex-col items-center justify-center rounded-2xl border border-line bg-elevated p-6 shadow-2xl shadow-black/30">
        <motion.div animate={{ scale: [1, 1.08, 1] }} transition={{ duration: 2.4, repeat: Infinity, ease: EASE }}>
          <Flame className="size-12 text-fire" />
        </motion.div>
        <div className="mt-2 font-display text-4xl font-semibold tabular-nums">23</div>
        <div className="text-sm text-muted">{t('about.mock.streak')}</div>
        <div className="mt-4 flex items-center gap-1.5 rounded-full bg-coin/15 px-3 py-1 text-sm font-semibold text-coin">
          <Coins className="size-4" />
          418
        </div>
      </div>
      <div className="rounded-2xl border border-line bg-elevated p-5 shadow-2xl shadow-black/30">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Crown className="size-4 text-coin" />
          {t('about.mock.league')}
        </div>
        <ol className="mt-4 flex flex-col gap-2">
          {league.map((row, i) => (
            <li key={row.name} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 ${row.you ? 'bg-accent/15 ring-1 ring-accent/40' : 'bg-surface'}`}>
              <span className="w-4 text-sm font-semibold text-subtle tabular-nums">{i + 1}</span>
              <span className="flex-1 truncate text-sm font-medium">{row.name}</span>
              <span className="text-sm text-muted tabular-nums">{row.xp} XP</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}

function FocusMock() {
  const { t } = useTranslation()
  return (
    <div className="relative" aria-hidden="true">
      <Window title="Notes">
        <div className="space-y-2.5 p-6">
          <div className="h-2.5 w-2/3 rounded bg-surface-hover" />
          <div className="h-2.5 w-full rounded bg-surface" />
          <div className="h-2.5 w-5/6 rounded bg-surface" />
          <div className="h-2.5 w-3/4 rounded bg-surface" />
          <div className="h-2.5 w-1/2 rounded bg-surface" />
          <div className="h-24" />
        </div>
      </Window>
      <motion.div
        className="absolute right-4 bottom-4 w-56 rounded-2xl border border-line bg-elevated p-4 shadow-2xl"
        animate={{ y: [0, -6, 0] }}
        transition={{ duration: 4, repeat: Infinity, ease: EASE }}
      >
        <div className="text-xs font-medium text-subtle">{t('about.mock.focusHint')}</div>
        <div lang="en" className="mt-2 font-display text-lg font-semibold">reluctant</div>
        <div className="text-sm text-muted">{t('about.mock.options.0')}</div>
        <div className="mt-3 flex gap-2">
          <span className="grid size-8 place-items-center rounded-lg bg-surface text-muted">
            <X className="size-4" />
          </span>
          <span className="grid size-8 place-items-center rounded-lg bg-success/20 text-success">
            <Check className="size-4" />
          </span>
        </div>
      </motion.div>
    </div>
  )
}

function HowItWorks() {
  const { t } = useTranslation()
  return (
    <section id="how" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-24 sm:px-6">
      <Rise>
        <h2 className="text-center font-display text-3xl font-semibold tracking-tight sm:text-4xl">{t('about.how.title')}</h2>
      </Rise>
      <ol className="mt-12 grid gap-4 md:grid-cols-3">
        {(['s1', 's2', 's3'] as const).map((step, i) => (
          <li key={step}>
            <Rise delay={i * 0.08} className="h-full rounded-2xl border border-line bg-elevated p-6">
              <span className="grid size-10 place-items-center rounded-full bg-accent text-base font-semibold text-white">{i + 1}</span>
              <h3 className="mt-5 text-lg font-semibold">{t(`about.how.${step}.title`)}</h3>
              <p className="mt-2 text-sm text-pretty text-muted">{t(`about.how.${step}.text`)}</p>
            </Rise>
          </li>
        ))}
      </ol>
    </section>
  )
}

function Faq() {
  const { t } = useTranslation()
  const [open, setOpen] = useState<number | null>(0)
  return (
    <section id="faq" className="mx-auto max-w-3xl scroll-mt-24 px-4 py-16 sm:px-6">
      <Rise>
        <h2 className="text-center font-display text-3xl font-semibold tracking-tight sm:text-4xl">{t('about.faq.title')}</h2>
      </Rise>
      <div className="mt-10 flex flex-col gap-2">
        {[1, 2, 3, 4, 5, 6, 7].map((n, i) => (
          <Rise key={n} delay={i * 0.04} className="rounded-2xl border border-line bg-elevated">
            <button
              type="button"
              aria-expanded={open === n}
              onClick={() => setOpen(open === n ? null : n)}
              className="flex w-full items-center justify-between gap-4 rounded-2xl px-5 py-4 text-left text-base font-medium focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
            >
              {t(`about.faq.q${n}`)}
              <ChevronDown className={`size-4 shrink-0 text-muted transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${open === n ? 'rotate-180' : ''}`} />
            </button>
            {/* The answer unfolds: its height opens softly while the text fades and settles in. */}
            <AnimatePresence initial={false}>
              {open === n && (
                <motion.div
                  className="overflow-hidden"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ height: { duration: 0.45, ease: EASE }, opacity: { duration: 0.3, ease: EASE } }}
                >
                  <motion.p
                    className="px-5 pb-5 text-sm text-pretty text-muted"
                    initial={{ y: -6 }}
                    animate={{ y: 0 }}
                    exit={{ y: -6 }}
                    transition={{ duration: 0.45, ease: EASE }}
                  >
                    {t(`about.faq.a${n}`)}
                  </motion.p>
                </motion.div>
              )}
            </AnimatePresence>
          </Rise>
        ))}
      </div>
    </section>
  )
}

function FinalCta({ cta }: { cta: { to: string; label: string } }) {
  const { t } = useTranslation()
  return (
    <section className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
      <Rise className="rounded-3xl border border-line bg-elevated px-6 py-16 text-center">
        <h2 className="mx-auto max-w-[680px] font-display text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{t('about.final.title')}</h2>
        <p className="mx-auto mt-4 max-w-[520px] text-base text-pretty text-muted">{t('about.final.text')}</p>
        <Link to={cta.to} className="btn btn-primary mt-8 h-11 px-5 text-base active:scale-[0.98]">
          {cta.label}
          <ArrowRight className="size-4" />
        </Link>
      </Rise>
    </section>
  )
}
