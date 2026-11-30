import { useEffect, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ArrowRight, BookOpen, BookText, Coins, Flame, Gamepad2, GraduationCap, Lock, Sparkles, Target, Trophy } from '../components/icons'
import { BrandIcon } from '../components/BrandIcon'
import { GamesCard } from '../components/GamesCard'
import { ChestCard, QuestsCard } from '../components/home/Rewards'
import { WordOfDayCard } from '../components/home/WordOfDay'
import { Card, IconChip, ProgressBar, ProgressRing, Reveal, type ChipTone } from '../components/ui'
import { cx } from '../lib/cx'
import { useViewer } from '../lib/viewer'
import { useLibrary } from '../stores/library'
import { useReader } from '../stores/reader'
import { useStudy } from '../stores/study'

function greetingKey(hour: number) {
  if (hour >= 5 && hour < 12) return 'morning'
  if (hour >= 12 && hour < 17) return 'day'
  if (hour >= 17 && hour < 23) return 'evening'
  return 'night'
}

const ISLANDS = [
  { key: 'food', emoji: '🍽️' },
  { key: 'animals', emoji: '🐾' },
  { key: 'travel', emoji: '🛣️' },
  { key: 'work', emoji: '💼' },
  { key: 'phrasal', emoji: '🧩' },
  { key: 'feelings', emoji: '🧠' },
] as const

export function HomePage() {
  const { t, i18n } = useTranslation()
  const viewer = useViewer()
  const dailyGoal = viewer.dailyGoal
  const summary = useStudy((s) => s.summary)
  // The Notion invitation is only for people who haven't linked a table yet.
  const notionLinked = useLibrary((s) => s.sources.some((source) => source.kind === 'words'))
  const libraryLoaded = useLibrary((s) => s.loaded)
  const loadLibrary = useLibrary((s) => s.load)
  useEffect(() => {
    if (!viewer.isGuest && !libraryLoaded) void loadLibrary().catch(() => {})
  }, [viewer.isGuest, libraryLoaded, loadLibrary])
  const showNotion = viewer.isGuest || (libraryLoaded && !notionLinked)
  const wordCount = useLibrary((s) => s.words.length)
  // The book read last, to go on with it from here.
  const docs = useReader((s) => s.docs)
  const docsLoaded = useReader((s) => s.loaded)
  const loadDocs = useReader((s) => s.load)
  useEffect(() => {
    if (!viewer.isGuest && !docsLoaded) void loadDocs().catch(() => {})
  }, [viewer.isGuest, docsLoaded, loadDocs])
  const lastDoc = [...docs].sort((x, y) => y.opened_at.localeCompare(x.opened_at))[0]
  const learnedToday = summary?.today ?? 0
  const accuracy =
    summary && summary.accuracy_30d.total > 0
      ? `${Math.round((summary.accuracy_30d.correct / summary.accuracy_30d.total) * 100)}%`
      : '—'

  const name = viewer.isGuest ? t('home.friend') : viewer.name.split(' ')[0]

  return (
    <div className="flex flex-col gap-6">
      <Reveal>
        <p className="text-xs font-semibold tracking-[0.18em] text-subtle uppercase">
          {new Date().toLocaleDateString(i18n.language, { weekday: 'long', day: 'numeric', month: 'long' })}
        </p>
        <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          {t(`home.greeting.${greetingKey(new Date().getHours())}`, { name })}
        </h2>
        <p className="mt-2 text-muted">{t('home.subtitle')}</p>
      </Reveal>

      {/* Today: the goal and the streak together, the way to keep both. */}
      <Reveal delay={0.05}>
        <Card glow padding="p-0" className="overflow-hidden">
          <div className="bg-gradient-accent pointer-events-none absolute -top-24 -right-24 -z-10 size-72 rounded-full opacity-20 blur-3xl" />
          <div className="grid lg:grid-cols-[1.4fr_1fr]">
            <div className="flex flex-col items-center gap-6 p-5 sm:flex-row sm:p-7">
              <ProgressRing value={learnedToday} max={dailyGoal}>
                <div>
                  <div className="font-display text-3xl font-semibold tabular-nums">{learnedToday}</div>
                  <div className="text-xs text-muted">{t('home.goal.progress', { goal: dailyGoal })}</div>
                </div>
              </ProgressRing>
              <div className="flex-1 text-center sm:text-left">
                <p className="text-xs font-semibold tracking-wider text-accent uppercase">{t('home.today')}</p>
                <h3 className="mt-1 font-display text-xl font-semibold text-balance">
                  {learnedToday >= dailyGoal ? t('home.goal.done') : t('home.goal.title')}
                </h3>
                <p className="mt-1.5 text-sm text-muted">{t('home.goal.text', { goal: dailyGoal })}</p>
                <div className="mt-5 flex flex-wrap justify-center gap-2.5 sm:justify-start">
                  <Link to="/learn" className="btn btn-primary">
                    {t('home.goal.start')}
                    <ArrowRight className="size-4" />
                  </Link>
                  <Link to="/words" className="btn btn-secondary">
                    {t('home.goal.addWords')}
                  </Link>
                </div>
              </div>
            </div>
            <div className="border-t border-line p-5 sm:p-7 lg:border-t-0 lg:border-l">
              <StreakWeek streak={viewer.streak} locale={i18n.language} activeDays={summary?.days ?? []} />
            </div>
          </div>
        </Card>
      </Reveal>

      {/* Where to go on: each tile says what is waiting there. */}
      <Reveal delay={0.1}>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <JumpTile
            to="/learn"
            icon={<GraduationCap className="size-5" />}
            tone="accent"
            title={t('home.jump.learn')}
            text={summary && summary.due > 0 ? t('home.jump.due', { count: summary.due }) : t('home.jump.learnText')}
          />
          <JumpTile
            to={lastDoc ? `/reader/${lastDoc.id}` : '/reader'}
            icon={<BookOpen className="size-5" />}
            tone="success"
            title={lastDoc ? t('home.jump.continue') : t('home.jump.reader')}
            text={lastDoc ? lastDoc.title : t('home.jump.readerText')}
            progress={lastDoc ? Math.round((lastDoc.progress.share ?? 0) * 100) : undefined}
          />
          <JumpTile
            to="/words"
            icon={<BookText className="size-5" />}
            tone="coin"
            title={t('home.jump.words')}
            text={libraryLoaded ? t('home.jump.wordsCount', { count: wordCount }) : t('home.jump.wordsText')}
          />
          <JumpTile to="/games" icon={<Gamepad2 className="size-5" />} tone="fire" title={t('home.jump.games')} text={t('home.jump.gamesText')} />
        </div>
      </Reveal>

      {/* The numbers in one card, the level with how far to the next one. */}
      <Reveal delay={0.15}>
        <Card padding="p-0">
          <dl className="grid grid-cols-2 lg:grid-cols-4">
            <Figure icon={Coins} tone="coin" label={t('home.stats.coins')} value={viewer.coins.toLocaleString()} className="border-r border-b border-line lg:border-b-0" />
            <Figure icon={Sparkles} tone="xp" label={t('home.stats.level')} value={String(viewer.level)} className="border-b border-line lg:border-r lg:border-b-0">
              <ProgressBar value={viewer.intoLevel} max={viewer.needed} className="mt-2 h-1.5" />
            </Figure>
            <Figure icon={Trophy} tone="success" label={t('home.stats.learned')} value={String(summary?.learned ?? 0)} className="border-r border-line" />
            <Figure icon={Target} tone="accent-2" label={t('home.stats.accuracy')} value={accuracy} />
          </dl>
        </Card>
      </Reveal>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Reveal delay={0.17} className={cx('md:col-span-2', showNotion ? 'lg:col-span-1' : 'lg:col-span-2')}>
          <WordOfDayCard />
        </Reveal>
        <Reveal delay={0.18}>
          <GamesCard />
        </Reveal>
        {showNotion && (
        <Reveal delay={0.19}>
          <Card className="flex h-full flex-col">
            <div className="flex items-start justify-between gap-3">
              <span className="grid size-12 place-items-center rounded-control bg-fg text-bg">
                <BrandIcon provider="notion" className="size-6" />
              </span>
            </div>
            <h3 className="mt-4 font-display text-lg font-semibold">{t('home.notion.title')}</h3>
            <p className="mt-2 flex-1 text-muted">{t('home.notion.text')}</p>
            <Link to="/words" className="btn btn-secondary mt-5 self-start">
              {t('home.notion.cta')}
              <ArrowRight className="size-4" />
            </Link>
          </Card>
        </Reveal>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Reveal delay={0.2} className="lg:col-span-2">
          <QuestsCard />
        </Reveal>
        <Reveal delay={0.22}>
          <ChestCard />
        </Reveal>
      </div>

      <div>
        <Reveal delay={0.25}>
          <Card className="h-full">
            <h3 className="font-display text-lg font-semibold">{t('home.islands.title')}</h3>
            <p className="mt-2 text-muted">{t('home.islands.text')}</p>
            <ul className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
              {ISLANDS.map((island, index) => (
                <li
                  key={island.key}
                  className={cx(
                    'flex items-center gap-2 rounded-control border border-dashed border-line px-3 py-2.5 text-sm',
                    index === 0 ? 'text-fg' : 'text-muted',
                  )}
                >
                  <span className={cx('text-lg', index !== 0 && 'opacity-50 grayscale')}>{island.emoji}</span>
                  <span className="min-w-0 flex-1 line-clamp-2 leading-tight font-medium">{t(`home.islands.${island.key}`)}</span>
                  {index !== 0 && <Lock className="size-3.5 shrink-0 text-subtle" aria-label={t('home.islands.locked')} />}
                </li>
              ))}
            </ul>
          </Card>
        </Reveal>
      </div>
    </div>
  )
}

/** The streak and this week's days: done, today, still to come. */
function StreakWeek({ streak, locale, activeDays }: { streak: number; locale: string; activeDays: string[] }) {
  const { t } = useTranslation()
  const today = new Date()
  const active = new Set(activeDays)
  // Monday-first week, matching the Ukrainian calendar.
  const mondayOffset = (today.getDay() + 6) % 7
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(today)
    date.setDate(today.getDate() - mondayOffset + i)
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    return { label: date.toLocaleDateString(locale, { weekday: 'narrow' }), isToday: i === mondayOffset, done: active.has(key) }
  })
  return (
    <div className="flex h-full flex-col justify-center">
      <div className="flex items-center gap-3">
        <IconChip tone="fire" className="size-10">
          <Flame className={cx('size-5', streak === 0 && 'opacity-60')} />
        </IconChip>
        <div>
          <div className="flex items-baseline gap-1.5">
            <span className="font-display text-3xl font-semibold tabular-nums">{streak}</span>
            <span className="text-sm text-muted">{t('home.streak.inRow', { count: streak })}</span>
          </div>
          <p className="text-xs text-muted">{streak > 0 ? t('home.streak.keep') : t('home.streak.text')}</p>
        </div>
      </div>
      <ol className="mt-5 grid grid-cols-7 gap-1.5">
        {days.map((day, index) => (
          <li key={index} className="flex flex-col items-center gap-1.5">
            <span
              className={cx(
                'grid size-8 place-items-center rounded-full border text-xs transition-colors',
                day.done ? 'border-fire bg-fire text-bg' : day.isToday ? 'border-fire/60 bg-fire/10 text-fire' : 'border-line text-subtle',
              )}
            >
              <Flame className="size-3.5" />
            </span>
            <span className={cx('text-xs font-semibold uppercase', day.isToday ? 'text-fg' : 'text-subtle')}>{day.label}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}

/** A place to go on to, with what waits there (and how far, for a book). */
function JumpTile({ to, icon, tone, title, text, progress }: { to: string; icon: ReactNode; tone: ChipTone; title: string; text: string; progress?: number }) {
  return (
    <Link to={to} className="group block h-full">
      <Card padding="p-4" className="flex h-full flex-col gap-3 transition-transform duration-300 group-hover:-translate-y-0.5">
        <div className="flex items-center justify-between">
          <IconChip tone={tone}>{icon}</IconChip>
          <ArrowRight className="size-4 text-subtle transition-transform duration-300 group-hover:translate-x-0.5 group-hover:text-fg" />
        </div>
        <div className="min-w-0">
          <div className="font-semibold">{title}</div>
          <div className="mt-0.5 line-clamp-2 text-sm text-muted">{text}</div>
        </div>
        {progress !== undefined && (
          <div className="mt-auto flex items-center gap-2">
            <ProgressBar value={progress} max={100} className="h-1.5 flex-1" />
            <span className="text-xs text-subtle tabular-nums">{progress}%</span>
          </div>
        )}
      </Card>
    </Link>
  )
}

function Figure({ icon: Icon, tone, label, value, className, children }: { icon: typeof Coins; tone: ChipTone; label: string; value: string; className?: string; children?: ReactNode }) {
  return (
    <div className={cx('flex flex-col p-4 sm:p-5', className)}>
      <dt className="flex items-center gap-2 text-sm text-muted">
        <IconChip tone={tone} className="size-7">
          <Icon className="size-4" strokeWidth={2.2} />
        </IconChip>
        {label}
      </dt>
      <dd className="mt-2 font-display text-2xl font-semibold tabular-nums">{value}</dd>
      {children}
    </div>
  )
}
