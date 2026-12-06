import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ArrowDownRight, ArrowUpRight } from '../components/icons'
import { ActivityCalendar, BarList, ColumnChart, formatNumber } from '../components/charts'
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
    if (!summary) void refreshSummary()
  }, [viewer.isGuest, loadInsights, refreshSummary, summary])

  if (viewer.isGuest) return <GuestNotice title={t('stats.title')} text={t('stats.guest')} />

  const totals = stats?.totals
  const previous = stats?.previous
  const ledger: Array<{ label: string; value: string; now: number; before: number | undefined; unit?: string }> = totals
    ? [
        { label: t('stats.answers'), value: formatNumber(totals.answers), now: totals.answers, before: previous?.answers },
        { label: t('stats.accuracy'), value: `${percent(totals.correct, totals.answers)}%`, now: percent(totals.correct, totals.answers), before: previous && previous.answers > 0 ? percent(previous.correct, previous.answers) : undefined, unit: 'pt' },
        { label: t('stats.minutes'), value: formatNumber(totals.minutes), now: totals.minutes, before: previous?.minutes },
        { label: t('stats.activeDays'), value: `${totals.active_days}/${span}`, now: totals.active_days, before: previous?.active_days },
        { label: t('stats.newWords'), value: formatNumber(totals.new_words), now: totals.new_words, before: previous?.new_words },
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
    <div className="flex flex-col gap-8">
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

      {/* The ledger: the period's numbers in one row, each with how it moved since the period before. */}
      <Reveal delay={0.04}>
        <Card padding="p-0">
          <dl className="grid grid-cols-2 divide-line sm:grid-cols-3 lg:grid-cols-5 lg:divide-x">
            {(ledger.length ? ledger : Array.from({ length: 5 }, () => null)).map((item, index) => (
              <div key={item?.label ?? index} className={cx('flex flex-col gap-1 p-4 sm:p-5', index < 4 && 'border-b border-line lg:border-b-0')}>
                {item ? (
                  <>
                    <dt className="type-caption">{item.label}</dt>
                    <dd className="font-display text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">{item.value}</dd>
                    <Delta now={item.now} before={item.before} unit={item.unit} />
                  </>
                ) : (
                  <div className="h-16 animate-pulse rounded-control bg-surface" />
                )}
              </div>
            ))}
          </dl>
        </Card>
      </Reveal>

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
              <ColumnChart caption={t(`stats.${measure === 'minutes' ? 'minutes' : measure}`)} points={points} height={200} />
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
              <div>
                <div className="font-display text-4xl font-semibold tracking-tight tabular-nums">{formatNumber(vocab?.total ?? 0)}</div>
                <p className="type-caption mt-1">{t('stats.vocabularyText')}</p>
              </div>
              <div className="flex h-3 overflow-hidden rounded-full bg-line/60" role="img" aria-label={vocabParts.map((p) => `${t(`stats.vocab.${p.key}`)}: ${p.value}`).join(', ')}>
                {vocabParts.map((part) => (
                  <span
                    key={part.key}
                    className="h-full transition-[width] duration-(--dur-screen) ease-(--ease-emphasized)"
                    style={{ width: `${vocab && vocab.total > 0 ? (part.value / vocab.total) * 100 : 0}%`, background: part.tone }}
                  />
                ))}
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

/** How a number moved since the period before: up, down or the same, in plain words. */
function Delta({ now, before, unit }: { now: number; before: number | undefined; unit?: string }) {
  const { t } = useTranslation()
  if (before === undefined) return <span className="text-xs text-subtle">—</span>
  if (before === 0 && now === 0) return <span className="text-xs text-subtle">{t('stats.same')}</span>
  const diff = now - before
  if (diff === 0) return <span className="text-xs text-subtle">{t('stats.same')}</span>
  const up = diff > 0
  // Accuracy moves in percentage points; from nothing before, it's simply new.
  const text = before === 0 ? t('stats.new') : unit === 'pt' ? `${up ? '+' : '−'}${Math.abs(diff)} ${t('stats.pointsShort')}` : before === 0 ? t('stats.new') : `${up ? '+' : '−'}${Math.round((Math.abs(diff) / before) * 100)}%`
  const Icon = up ? ArrowUpRight : ArrowDownRight
  return (
    <span className={cx('inline-flex items-center gap-0.5 text-xs font-semibold', up ? 'text-success' : 'text-muted')} title={t('stats.vsPrevious')}>
      <Icon className="size-3.5" />
      {text}
      <span className="ml-1 font-normal text-subtle">{t('stats.vsShort')}</span>
    </span>
  )
}
