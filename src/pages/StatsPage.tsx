import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { motion } from 'motion/react'
import { BookOpen, CalendarDays, CheckCircle, Clock, Target } from '../components/icons'
import { ActivityCalendar, BarList, ColumnChart, formatNumber } from '../components/charts'
import { AreaChart, CountUp, Kpi } from '../components/glass'
import { GuestNotice } from '../components/GuestNotice'
import { Card, Reveal, SectionTitle, Segmented } from '../components/ui'
import { cx } from '../lib/cx'
import { supabase } from '../lib/supabase'
import { useViewer } from '../lib/viewer'
import { useStudy } from '../stores/study'

type Span = 7 | 30 | 365
type Measure = 'answers' | 'minutes' | 'accuracy'

type Totals = { answers: number; correct: number; minutes: number; active_days: number; new_words: number; games?: number }
type Stats = {
  days: Span
  series: Array<{ day: string; answers: number; correct: number; minutes: number }>
  totals: Totals
  previous: Totals
  modes: Array<{ mode: string; total: number; correct: number }>
  vocabulary: { mature: number; young: number; learning: number; total: number }
}

const percent = (correct: number, total: number) => (total > 0 ? Math.round((correct / total) * 100) : 0)

/**
 * Statistics (/stats): a week, a month or a year at a glance. A ledger of the period's numbers
 * against the one before, one chart that can show answers, minutes or accuracy, skills by mode,
 * how settled the vocabulary is, the half-year calendar, and what to work on next.
 */
export function StatsPage() {
  const { t, i18n } = useTranslation()
  const viewer = useViewer()
  const { summary, insights, loadInsights, refreshSummary } = useStudy()
  const [span, setSpan] = useState<Span>(30)
  const [measure, setMeasure] = useState<Measure>('answers')
  const [stats, setStats] = useState<Stats | null>(null)

  useEffect(() => {
    if (viewer.isGuest || !supabase) return
    let live = true
    setStats(null)
    void supabase.rpc('study_stats', { p_days: span }).then(({ data }) => live && setStats(data as Stats))
    return () => {
      live = false
    }
  }, [span, viewer.isGuest])

  useEffect(() => {
    if (viewer.isGuest) return
    void loadInsights()
    void refreshSummary()
  }, [viewer.isGuest, loadInsights, refreshSummary])

  if (viewer.isGuest) return <GuestNotice title={t('stats.title')} text={t('stats.guest')} />

  const totals = stats?.totals
  const previous = stats?.previous
  const series = stats?.series ?? []
  const accuracy = totals ? percent(totals.correct, totals.answers) : 0
  const tiles = totals
    ? [
        { key: 'answers', icon: <Target className="size-5" />, tone: 'accent' as const, label: t('stats.answers'), value: totals.answers, change: change(totals.answers, previous?.answers), trend: series.map((d) => d.answers) },
        { key: 'accuracy', icon: <CheckCircle className="size-5" />, tone: 'success' as const, label: t('stats.accuracy'), value: accuracy, suffix: '%', change: previous && previous.answers > 0 && totals.answers > 0 ? accuracy - percent(previous.correct, previous.answers) : null, unit: ` ${t('stats.pointsShort')}`, trend: series.map((d) => percent(d.correct, d.answers)) },
        { key: 'minutes', icon: <Clock className="size-5" />, tone: 'xp' as const, label: t('stats.minutes'), value: totals.minutes, change: change(totals.minutes, previous?.minutes), trend: series.map((d) => d.minutes) },
        { key: 'days', icon: <CalendarDays className="size-5" />, tone: 'fire' as const, label: t('stats.activeDays'), value: `${totals.active_days}/${span}`, change: change(totals.active_days, previous?.active_days), trend: series.map((d) => (d.answers > 0 ? 1 : 0)) },
        { key: 'words', icon: <BookOpen className="size-5" />, tone: 'coin' as const, label: t('stats.newWords'), value: totals.new_words, change: change(totals.new_words, previous?.new_words) },
      ]
    : []

  const yearly = span === 365
  const points = (stats?.series ?? []).map((entry) => {
    const date = new Date(`${entry.day}T12:00:00`)
    const value = measure === 'answers' ? entry.answers : measure === 'minutes' ? entry.minutes : percent(entry.correct, entry.answers)
    return {
      label: yearly ? date.toLocaleDateString(i18n.language, { month: 'short' }) : span === 7 ? date.toLocaleDateString(i18n.language, { weekday: 'short' }) : date.toLocaleDateString(i18n.language, { day: 'numeric', month: 'short' }),
      hint: yearly ? date.toLocaleDateString(i18n.language, { month: 'long', year: 'numeric' }) : date.toLocaleDateString(i18n.language, { weekday: 'long', day: 'numeric', month: 'long' }),
      value,
    }
  })

  const vocab = stats?.vocabulary
  const vocabParts = vocab
    ? [
        { key: 'mature', value: vocab.mature, tone: 'var(--success)' },
        { key: 'young', value: vocab.young, tone: 'var(--accent)' },
        { key: 'learning', value: vocab.learning, tone: 'var(--coin)' },
      ]
    : []

  return (
    <div className="stats-glass flex flex-col gap-8">
      <Reveal>
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="type-overline">{t('stats.overline')}</p>
            <h1 className="type-title mt-2">{t('stats.title')}</h1>
          </div>
          <Segmented
            label={t('stats.period')}
            value={String(span) as '7' | '30' | '365'}
            onChange={(value) => setSpan(Number(value) as Span)}
            options={[
              { value: '7', label: t('stats.week') },
              { value: '30', label: t('stats.month') },
              { value: '365', label: t('stats.year') },
            ]}
          />
        </header>
      </Reveal>

      {/* The period's figures, each with how it moved since the period before and its line of days. */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-5 [&>*]:min-w-0">
        {tiles.length
          ? tiles.map((tile, index) => (
              <motion.div key={`${tile.key}-${span}`} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: index * 0.06, ease: [0.22, 1, 0.36, 1] }} className={cx(index === 0 && 'col-span-2 sm:col-span-1')}>
                <Kpi icon={tile.icon} tone={tile.tone} label={tile.label} value={tile.value} suffix={tile.suffix} change={tile.change} changeUnit={tile.unit ?? '%'} changeTitle={t('stats.vsPrevious')} trend={tile.trend} />
              </motion.div>
            ))
          : Array.from({ length: 5 }, (_, index) => <div key={index} className={cx('glass h-40 animate-pulse rounded-card', index === 0 && 'col-span-2 sm:col-span-1')} />)}
      </div>

      <Reveal delay={0.08}>
        <section>
          <SectionTitle
            action={
              <Segmented
                label={t('stats.measure')}
                value={measure}
                onChange={setMeasure}
                options={[
                  { value: 'answers', label: t('stats.answers') },
                  { value: 'minutes', label: t('stats.minutesShort') },
                  { value: 'accuracy', label: '%' },
                ]}
              />
            }
          >
            {t(yearly ? 'stats.byMonth' : 'stats.byDay')}
          </SectionTitle>
          <Card>
            {stats ? (
              <AreaChart key={`${span}-${measure}`} caption={t(`stats.${measure === 'minutes' ? 'minutes' : measure}`)} points={points} format={(v) => (measure === 'accuracy' ? `${v}%` : formatNumber(v))} />
            ) : (
              <div className="h-52 animate-pulse rounded-control bg-surface" />
            )}
          </Card>
        </section>
      </Reveal>

      <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr] lg:gap-6">
        <Reveal delay={0.1}>
          <section className="h-full">
            <SectionTitle>{t('stats.skills')}</SectionTitle>
            <Card className="h-full">
              {stats && stats.modes.length > 0 ? (
                <BarList
                  caption={t('stats.skills')}
                  max={100}
                  format={(value) => `${value}%`}
                  items={stats.modes.map((m) => ({
                    label: `${t(`learn.modes.${m.mode}.title`, { defaultValue: m.mode })} · ${formatNumber(m.total)}`,
                    value: percent(m.correct, m.total),
                  }))}
                />
              ) : (
                <p className="type-caption">{stats ? t('stats.empty') : ''}</p>
              )}
            </Card>
          </section>
        </Reveal>

        <Reveal delay={0.12}>
          <section className="h-full">
            <SectionTitle>{t('stats.vocabulary')}</SectionTitle>
            <Card className="flex h-full flex-col gap-5">
              <div className="flex items-center gap-5">
                <VocabRing parts={vocabParts} total={vocab?.total ?? 0} label={vocabParts.map((p) => `${t(`stats.vocab.${p.key}`)}: ${p.value}`).join(', ')} />
                <p className="type-caption min-w-0">{t('stats.vocabularyText')}</p>
              </div>
              <ul className="flex flex-col gap-2.5 text-sm">
                {vocabParts.map((part) => (
                  <li key={part.key} className="flex items-center gap-2.5">
                    <span className="size-2.5 shrink-0 rounded-full" style={{ background: part.tone }} />
                    <span className="min-w-0 flex-1">
                      <span className="font-semibold">{t(`stats.vocab.${part.key}`)}</span>
                      <span className="block text-xs text-muted">{t(`stats.vocab.${part.key}Hint`)}</span>
                    </span>
                    <span className="font-semibold tabular-nums">{formatNumber(part.value)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </section>
        </Reveal>
      </div>

      <Reveal delay={0.14}>
        <section>
          <SectionTitle>{t('profile.activity.title')}</SectionTitle>
          <Card>
            <ActivityCalendar
              days={summary?.activity ?? []}
              locale={i18n.language}
              caption={t('profile.activity.title')}
              lowLabel={t('profile.activity.less')}
              highLabel={t('profile.activity.more')}
            />
          </Card>
        </section>
      </Reveal>

      <div className="grid gap-8 lg:grid-cols-2 lg:gap-6">
        <Reveal delay={0.16}>
          <section className="h-full">
            <SectionTitle>{t('profile.insights.forecast')}</SectionTitle>
            <Card className="h-full">
              <ColumnChart
                caption={t('profile.insights.forecast')}
                height={160}
                points={(insights?.forecast ?? []).map((entry, index) => {
                  const date = new Date(`${entry.day}T12:00:00`)
                  return {
                    label: index === 0 ? t('profile.insights.today') : date.toLocaleDateString(i18n.language, { weekday: 'short' }),
                    hint: date.toLocaleDateString(i18n.language, { weekday: 'long', day: 'numeric', month: 'long' }),
                    value: entry.count,
                  }
                })}
              />
              <p className="type-caption mt-3">{t('profile.insights.forecastHint')}</p>
            </Card>
          </section>
        </Reveal>
        <Reveal delay={0.18}>
          <section className="h-full">
            <SectionTitle>{t('profile.insights.categories')}</SectionTitle>
            <Card className="h-full">
              {insights && insights.categories.length > 0 ? (
                <BarList
                  caption={t('profile.insights.categories')}
                  max={100}
                  format={(value) => `${value}%`}
                  items={insights.categories.map((category) => ({
                    label: `${category.name} · ${formatNumber(category.total)}`,
                    value: percent(category.correct, category.total),
                  }))}
                />
              ) : (
                <p className="type-caption">{t('profile.insights.empty')}</p>
              )}
            </Card>
          </section>
        </Reveal>
      </div>

      {insights && insights.hardest.length > 0 && (
        <Reveal delay={0.2}>
          <section>
            <SectionTitle action={<Link to="/learn/cards" className="text-sm font-semibold text-accent">{t('profile.insights.practice')}</Link>}>
              {t('profile.insights.hardest')}
            </SectionTitle>
            <Card padding="p-0" className="overflow-hidden">
              <ul className="grid divide-y divide-line sm:grid-cols-2 sm:divide-y-0">
                {insights.hardest.map((word, index) => (
                  <li key={`${word.word}-${index}`} className={cx('flex items-center gap-3 px-5 py-3', 'sm:border-b sm:border-line', index % 2 === 0 && 'sm:border-r')}>
                    <div className="min-w-0 flex-1">
                      <div lang="en" className="truncate font-semibold">{word.word}</div>
                      {word.translation && <div className="truncate text-sm text-muted">{word.translation}</div>}
                    </div>
                    <span className="shrink-0 text-xs text-subtle">{t('profile.insights.lapses', { count: word.lapses })}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </section>
        </Reveal>
      )}
    </div>
  )
}

/** The change against the period before, in % (null when there was nothing before). */
function change(now: number, before: number | undefined): number | null {
  if (before === undefined || before === 0) return null
  return Math.round(((now - before) / before) * 100)
}

/** How settled the words are, as a ring: well known, young and still learning, with the total inside. */
function VocabRing({ parts, total, label }: { parts: Array<{ key: string; value: number; tone: string }>; total: number; label: string }) {
  const r = 40
  const c = 2 * Math.PI * r
  let offset = 0
  return (
    <div className="relative size-32 shrink-0" role="img" aria-label={label}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke="color-mix(in oklab, var(--fg) 10%, transparent)" strokeWidth="11" />
        {parts.map((part, index) => {
          const length = total > 0 ? (part.value / total) * c : 0
          const dash = Math.max(0, length - (length > 4 ? 2 : 0))
          const start = offset
          offset += length
          return (
            <motion.circle
              key={part.key}
              cx="50"
              cy="50"
              r={r}
              fill="none"
              stroke={part.tone}
              strokeWidth="11"
              strokeLinecap="butt"
              initial={{ strokeDasharray: `0 ${c}` }}
              animate={{ strokeDasharray: `${dash} ${c}` }}
              transition={{ duration: 0.9, delay: 0.15 + index * 0.12, ease: 'easeOut' }}
              strokeDashoffset={-start}
            />
          )
        })}
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <span className="font-display text-2xl font-semibold tabular-nums">
          <CountUp value={total} />
        </span>
      </div>
    </div>
  )
}
