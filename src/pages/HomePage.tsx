import { useEffect, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Check, ChevronRight, Coins, Flame, Sparkles, Target, Trophy } from '../components/icons'
import { BrandIcon } from '../components/BrandIcon'
import { ChestCard, QuestsCard } from '../components/home/Rewards'
import { TeamChestCard } from '../components/chests/TeamChest'
import { WordOfDayCard } from '../components/home/WordOfDay'
import { ColumnChart, formatNumber } from '../components/charts'
import { Card, IconChip, ProgressBar, ProgressRing, Reveal, SectionTitle, type ChipTone } from '../components/ui'
import { cx } from '../lib/cx'
import { useViewer } from '../lib/viewer'
import { guestToday } from '../lib/guestProgress'
import { useLibrary } from '../stores/library'
import { useReader } from '../stores/reader'
import { useStudy } from '../stores/study'
import { coinIconFor } from '../components/CoinIcon'

function greetingKey(hour: number) {
  if (hour >= 5 && hour < 12) return 'morning'
  if (hour >= 12 && hour < 17) return 'day'
  if (hour >= 17 && hour < 23) return 'evening'
  return 'night'
}


export function HomePage() {
  const { t, i18n } = useTranslation()

  // The "Word of the day" shortcut on the installed app's icon opens /#word.
  useEffect(() => {
    if (window.location.hash !== '#word') return
    const timer = setTimeout(() => document.getElementById('word')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 500)
    return () => clearTimeout(timer)
  }, [])
  const viewer = useViewer()
  const dailyGoal = viewer.dailyGoal
  const summary = useStudy((s) => s.summary)
  // The counts here match every other page: fetched fresh each time the page opens.
  useEffect(() => {
    if (!viewer.isGuest) void useStudy.getState().refreshSummary()
  }, [viewer.isGuest])
  // The Notion invitation is only for people who haven't linked a table yet.
  const notionLinked = useLibrary((s) => s.sources.some((source) => source.kind === 'words'))
  const libraryLoaded = useLibrary((s) => s.loaded)
  const loadLibrary = useLibrary((s) => s.load)
  useEffect(() => {
    if (!viewer.isGuest && !libraryLoaded) void loadLibrary().catch(() => {})
  }, [viewer.isGuest, libraryLoaded, loadLibrary])
  // A guest has no account to link Notion to: the invitation waits until they sign in.
  const showNotion = !viewer.isGuest && libraryLoaded && !notionLinked
  const wordCount = useLibrary((s) => s.words.length)
  // The book read last, to go on with it from here.
  const docs = useReader((s) => s.docs)
  const docsLoaded = useReader((s) => s.loaded)
  const loadDocs = useReader((s) => s.load)
  useEffect(() => {
    if (!viewer.isGuest && !docsLoaded) void loadDocs().catch(() => {})
  }, [viewer.isGuest, docsLoaded, loadDocs])
  const lastDoc = [...docs].sort((x, y) => y.opened_at.localeCompare(x.opened_at))[0]
  // A guest's answers are counted on this device (src/lib/guestProgress.ts).
  const learnedToday = summary?.today ?? (viewer.isGuest ? guestToday() : 0)
  const hasWords = !viewer.isGuest && libraryLoaded && wordCount > 0
  const due = summary?.due ?? 0
  const goalDone = learnedToday >= dailyGoal
  const accuracy =
    summary && summary.accuracy_30d.total > 0 ? `${Math.round((summary.accuracy_30d.correct / summary.accuracy_30d.total) * 100)}%` : '—'

  const name = viewer.isGuest ? t('home.friend') : viewer.name.split(' ')[0]

  // One next step, the most useful one right now: words waiting, then the goal, then the book.
  const next =
    due > 0
      ? { to: '/learn', title: t('home.next.review', { count: due }), text: t('home.next.reviewText'), cta: t('home.next.reviewCta') }
      : !goalDone
        ? { to: '/learn', title: t('home.goal.title'), text: t('home.goal.text', { goal: dailyGoal }), cta: t('home.goal.start') }
        : lastDoc
          ? { to: `/reader/${lastDoc.id}`, title: t('home.next.read'), text: lastDoc.title, cta: t('home.jump.continue') }
          : { to: '/games', title: t('home.goal.done'), text: t('home.next.doneText'), cta: t('home.jump.games') }

  // The plan for today, ticked off as it gets done.
  const plan = [
    // "All reviewed" only when there are words to review at all.
    { key: 'review', to: hasWords ? '/learn' : viewer.isGuest ? '/learn/trial' : '/words', done: hasWords && summary !== null && due === 0, title: t('home.plan.review'), meta: due > 0 ? t('home.jump.due', { count: due }) : hasWords ? t('home.plan.reviewDone') : t('home.plan.noWords') },
    { key: 'goal', to: '/learn', done: goalDone, title: t('home.plan.goal', { goal: dailyGoal }), meta: `${Math.min(learnedToday, dailyGoal)}/${dailyGoal}` },
    ...(lastDoc
      ? [{ key: 'read', to: `/reader/${lastDoc.id}`, done: false, title: t('home.plan.read'), meta: `${lastDoc.title} · ${Math.round((lastDoc.progress.share ?? 0) * 100)}%` }]
      : []),
    { key: 'words', to: '/words', done: false, title: t('home.jump.words'), meta: libraryLoaded ? t('home.jump.wordsCount', { count: wordCount }) : t('home.jump.wordsText') },
  ]

  // The last fourteen days of answers, for the small chart.
  const recent = Array.from({ length: 14 }, (_, i) => {
    const date = new Date()
    date.setDate(date.getDate() - 13 + i)
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    return {
      label: date.toLocaleDateString(i18n.language, { day: 'numeric', month: 'short' }),
      hint: date.toLocaleDateString(i18n.language, { weekday: 'long', day: 'numeric', month: 'long' }),
      value: summary?.activity.find((entry) => entry.day === key)?.count ?? 0,
    }
  })

  return (
    <div className="flex flex-col gap-8">
      <Reveal>
        <p className="type-overline">{new Date().toLocaleDateString(i18n.language, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1 className="type-title mt-2">{t(`home.greeting.${greetingKey(new Date().getHours())}`, { name })}</h1>
        <p className="mt-2 text-muted">{t('home.subtitle')}</p>
      </Reveal>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]">
        {/* The main column: today first, then how the last two weeks went, then the quests. */}
        <div className="flex min-w-0 flex-col gap-6">
          <Reveal delay={0.04}>
            <Card glow padding="p-0" className="overflow-hidden">
              <div className="flex flex-col items-center gap-6 p-6 sm:flex-row sm:items-center sm:p-8">
                <ProgressRing value={learnedToday} max={dailyGoal}>
                  <div>
                    <div className="font-display text-3xl font-semibold tabular-nums">{learnedToday}</div>
                    <div className="text-xs text-muted">{t('home.goal.progress', { goal: dailyGoal })}</div>
                  </div>
                </ProgressRing>
                <div className="min-w-0 flex-1 text-center sm:text-left">
                  <p className="type-overline text-accent">{t('home.next.label')}</p>
                  <h2 className="type-heading mt-1.5 text-xl text-balance sm:text-2xl">{next.title}</h2>
                  <p className="mt-1.5 text-sm text-muted">{next.text}</p>
                  <Link to={next.to} className="btn btn-primary mt-5">
                    {next.cta}
                    <ArrowRight className="size-4" />
                  </Link>
                </div>
              </div>
              <div className="border-t border-line">
                <p className="type-overline px-6 pt-5 sm:px-8">{t('home.plan.title')}</p>
                <ul className="mt-2 pb-2">
                  {plan.map((item) => (
                    <li key={item.key}>
                      <Link to={item.to} className="group flex items-center gap-3.5 px-6 py-3 transition-colors duration-(--dur-hover) hover:bg-surface sm:px-8">
                        <span
                          className={cx(
                            'grid size-6 shrink-0 place-items-center rounded-full border transition-colors duration-(--dur-hover)',
                            item.done ? 'border-success bg-success text-bg' : 'border-line text-transparent group-hover:border-accent',
                          )}
                          aria-hidden="true"
                        >
                          <Check className="size-3.5" strokeWidth={3} />
                        </span>
                        <span className={cx('min-w-0 flex-1 font-medium', item.done && 'text-muted line-through decoration-line')}>{item.title}</span>
                        <span className="max-w-[50%] text-right text-sm leading-snug text-muted tabular-nums">{item.meta}</span>
                        <ChevronRight className="size-4 shrink-0 text-subtle transition-transform duration-(--dur-hover) group-hover:translate-x-0.5" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </Card>
          </Reveal>

          {!viewer.isGuest && (
            <Reveal delay={0.08}>
              <section>
                <SectionTitle action={<Link to="/stats" className="text-sm font-semibold text-accent">{t('home.activity.all')}</Link>}>
                  {t('home.activity.title')}
                </SectionTitle>
                <Card>
                  <ColumnChart caption={t('home.activity.title')} points={recent} height={140} />
                </Card>
              </section>
            </Reveal>
          )}

          <Reveal delay={0.12}>
            <QuestsCard />
          </Reveal>
        </div>

        {/* The side: the streak, the numbers, a word for today, the chest. */}
        <aside className="flex min-w-0 flex-col gap-6">
          <Reveal delay={0.06}>
            <Card>
              <StreakWeek streak={viewer.streak} locale={i18n.language} activeDays={summary?.days ?? []} />
            </Card>
          </Reveal>

          <Reveal delay={0.1}>
            <Card padding="p-0">
              <dl className="divide-y divide-line">
                <Stat icon={Sparkles} tone="xp" label={t('home.stats.level')} value={String(viewer.level)}>
                  <ProgressBar value={viewer.intoLevel} max={viewer.needed} className="mt-2 h-1.5" />
                </Stat>
                <Stat icon={Trophy} tone="success" label={t('home.stats.learned')} value={String(summary?.learned ?? 0)} />
                <Stat icon={Target} tone="accent-2" label={t('home.stats.accuracy')} value={accuracy} />
                <Stat icon={coinIconFor(viewer.coins) as typeof Coins} tone="coin" label={t('home.stats.coins')} value={formatNumber(viewer.coins)} />
              </dl>
            </Card>
          </Reveal>

          <Reveal delay={0.14} id="word" className="scroll-mt-20">
            <WordOfDayCard />
          </Reveal>

          <Reveal delay={0.16}>
            <ChestCard />
          </Reveal>

          <Reveal delay={0.17}>
            <TeamChestCard />
          </Reveal>

          {showNotion && (
            <Reveal delay={0.18}>
              <Card className="flex flex-col">
                <span className="grid size-11 place-items-center rounded-control bg-fg text-bg">
                  <BrandIcon provider="notion" className="size-5" />
                </span>
                <h3 className="type-heading mt-4">{t('home.notion.title')}</h3>
                <p className="mt-1.5 text-sm text-muted">{t('home.notion.text')}</p>
                <Link to="/words" className="btn btn-secondary mt-4 self-start">
                  {t('home.notion.cta')}
                  <ArrowRight className="size-4" />
                </Link>
              </Card>
            </Reveal>
          )}
        </aside>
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

/** One of my numbers in the side column. */
function Stat({ icon: Icon, tone, label, value, children }: { icon: typeof Coins; tone: ChipTone; label: string; value: string; children?: ReactNode }) {
  return (
    <div className="flex items-center gap-3 px-5 py-4">
      <IconChip tone={tone} className="size-9">
        <Icon className="size-4" strokeWidth={2.2} />
      </IconChip>
      <div className="min-w-0 flex-1">
        <dt className="type-caption">{label}</dt>
        {children}
      </div>
      <dd className="font-display text-xl font-semibold tabular-nums">{value}</dd>
    </div>
  )
}
