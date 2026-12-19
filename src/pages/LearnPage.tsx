import { useEffect, useMemo } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ArrowRight, BookOpen, Flame, Layers, Lock, Timer } from '../components/icons'
import { MODES, NEW_PER_LESSON, SESSION_SIZE } from '../app/modes'
import { confusionsToStudy, useConfusions } from '../lib/confusions'
import { useTargetLang } from '../lib/target'
import { GamesCard } from '../components/GamesCard'
import { GuestNotice } from '../components/GuestNotice'
import { Card, IconChip, ProgressRing, Reveal, Segmented } from '../components/ui'
import { cx } from '../lib/cx'
import { lessonWords } from '../lib/study'
import { canRecognize, speechReady } from '../lib/speech'
import { lessonMakeup, modesFor, type Mode } from '../lib/study'
import { useViewer } from '../lib/viewer'
import { useLibrary } from '../stores/library'
import { useSettings } from '../stores/settings'
import { useStudy } from '../stores/study'
import { Emoji } from '../components/Emoji'

export function LearnPage() {
  const { t } = useTranslation()
  const viewer = useViewer()
  const { loaded, load, words, rules } = useLibrary()
  const { progress, progressLoaded, loadProgress, summary, streak, refreshSummary } = useStudy()
  const dailyGoal = useSettings((s) => s.dailyGoal)
  const target = useTargetLang()
  const confused = confusionsToStudy(useConfusions((s) => s.pairs), target)
  const articles = target === 'de' && words.some((w) => / · (der|die|das)/.test(w.translation))

  useEffect(() => {
    if (viewer.isGuest) return
    if (!loaded) void load()
    if (!progressLoaded) void loadProgress().catch(() => {})
    void refreshSummary()
  }, [viewer.isGuest, loaded, load, progressLoaded, loadProgress, refreshSummary])

  const direction = useSettings((st) => st.direction)
  const lessonLevel = useSettings((st) => st.lessonLevel)
  const setLessonLevel = useSettings((st) => st.setLessonLevel)
  // How many words each level has, for the lesson's level picker.
  const perLevel = useMemo(() => {
    const counts = new Map<string, number>()
    for (const w of words) if (w.level) counts.set(w.level, (counts.get(w.level) ?? 0) + 1)
    return counts
  }, [words])
  const setDirection = useSettings((st) => st.setDirection)
  const stats = useMemo(() => {
    const now = new Date()
    const categories = new Set(words.map((w) => w.category).filter(Boolean)).size
    const abilities = { speech: speechReady(), recognition: canRecognize, categories }
    const counts = new Map<Mode, number>()
    let due = 0
    let fresh = 0
    for (const word of words) {
      const row = progress.get(word.id)
      if (!row) fresh++
      else if (new Date(row.due) <= now) due++
      for (const mode of modesFor(word, abilities)) counts.set(mode, (counts.get(mode) ?? 0) + 1)
    }
    counts.set('mix', words.length)
    counts.set('rules', rules.filter((r) => r.explanation.trim()).length >= 4 ? rules.length : 0)
    // The lesson's own makeup (the same count SessionPage's queue uses).
    // The lesson card counts the words of the lesson's level when one is chosen (as the lesson does).
    const lesson = lessonMakeup(lessonWords(words, lessonLevel), progress, { size: SESSION_SIZE, newLimit: NEW_PER_LESSON, now })
    return { due, fresh, counts, lesson }
  }, [words, rules, progress, lessonLevel])

  // Guests can't keep a review schedule (it lives in an account), but can try a lesson here.
  if (viewer.isGuest)
    return (
      <div className="flex flex-col gap-4">
        <Card glow className="flex flex-col items-center gap-4 py-10 text-center">
          <span className="bg-gradient-accent grid size-16 place-items-center rounded-full text-on-accent shadow-[var(--shadow-accent)]" aria-hidden="true">
            <Emoji e="🌱" plain className="size-8" />
          </span>
          <h1 className="font-display text-2xl font-semibold">{t('trial.title')}</h1>
          <p className="max-w-md text-muted">{t('trial.intro')}</p>
          <Link to="/learn/trial" className="btn btn-primary h-12 px-6">
            {t('trial.start')}
            <ArrowRight className="size-4" />
          </Link>
        </Card>
        <GuestNotice title={t('learn.guestTitle')} text={t('learn.guestText')} />
      </div>
    )

  if (loaded && words.length === 0) {
    return (
      <Card glow className="mx-auto mt-4 flex max-w-xl flex-col items-center gap-3 py-10 text-center">
        <BookOpen className="size-10 text-accent" strokeWidth={1.8} />
        <h2 className="font-display text-xl font-semibold">{t('learn.noWords')}</h2>
        <p className="max-w-sm text-muted">{t('learn.noWordsText')}</p>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <Link to="/words?decks=1" className="btn btn-primary">
            <Layers className="size-4" />
            {t('words.decks.choose')}
          </Link>
          <Link to="/words" className="btn btn-secondary">
            {t('nav.words')}
          </Link>
        </div>
      </Card>
    )
  }

  const today = summary?.today ?? 0

  return (
    <div className="flex flex-col gap-6">
      <Reveal>
        <Card glow className="overflow-hidden">
          <div className="bg-gradient-accent pointer-events-none absolute -top-24 -right-24 -z-10 size-72 rounded-full opacity-25 blur-3xl" />
          <div className="flex flex-col items-center gap-6 sm:flex-row">
            <ProgressRing value={today} max={dailyGoal}>
              <div>
                <div className="font-display text-3xl font-semibold">{today}</div>
                <div className="text-xs text-muted">{t('home.goal.progress', { goal: dailyGoal })}</div>
              </div>
            </ProgressRing>
            <div className="flex-1 text-center sm:text-left">
              <h2 className="font-display text-xl font-semibold">{t('learn.lesson.title')}</h2>
              <p className="mt-1 text-muted">{stats.lesson.due + stats.lesson.fresh > 0
                  ? t('learn.lesson.text', { due: stats.lesson.due, fresh: stats.lesson.fresh })
                  : t('learn.lesson.ahead', { count: stats.lesson.ahead })}</p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-3 sm:justify-start">
                <Link to="/learn/mix" className="btn btn-primary">
                  {t('learn.lesson.start')}
                  <ArrowRight className="size-4" />
                </Link>
                <Link to="/learn/mix?quick=1" className="btn btn-secondary">
                  <Timer className="size-4" />
                  {t('learn.lesson.quick')}
                </Link>
                {perLevel.size > 0 && (
                  // The lesson on one language level: "review my B1 words".
                  <div role="radiogroup" aria-label={t('learn.lessonLevel')} className="flex w-full flex-wrap items-center justify-center gap-1.5 sm:justify-start">
                    <span className="text-xs text-subtle">{t('learn.lessonLevel')}:</span>
                    {(['all', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const).map((value) => {
                      const count = value === 'all' ? words.length : perLevel.get(value) ?? 0
                      return (
                        <button
                          key={value}
                          type="button"
                          role="radio"
                          aria-checked={lessonLevel === value}
                          disabled={value !== 'all' && count < 4}
                          onClick={() => setLessonLevel(value)}
                          className={cx('rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-40', lessonLevel === value ? 'border-accent bg-accent/12 text-fg' : 'border-line text-muted hover:text-fg')}
                        >
                          {value === 'all' ? t('learn.lessonLevelAll') : value}
                          {value !== 'all' && <span className="ml-1 opacity-60">{count}</span>}
                        </button>
                      )
                    })}
                  </div>
                )}
                <span className="inline-flex items-center gap-1.5 text-sm text-muted">
                  <Flame className="size-4 text-fire" />
                  {t('common.days', { count: streak })}
                </span>
              </div>
            </div>
          </div>
        </Card>
      </Reveal>

      <Reveal delay={0.05} className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Mini label={t('learn.stats.due')} value={stats.due} />
        <Mini label={t('learn.stats.new')} value={stats.fresh} />
        <Mini label={t('learn.stats.learned')} value={summary?.learned ?? 0} />
        <Mini
          label={t('learn.stats.accuracy')}
          value={
            summary && summary.accuracy_30d.total > 0
              ? `${Math.round((summary.accuracy_30d.correct / summary.accuracy_30d.total) * 100)}%`
              : '—'
          }
        />
      </Reveal>

      {(confused.length > 0 || articles) && (
        <Reveal delay={0.08}>
          <Link to="/learn/confusions" className="lift flex items-center gap-4 rounded-card border border-coin/40 bg-coin/8 p-4">
            <span className="grid size-11 shrink-0 place-items-center rounded-control bg-coin/15 text-xl" aria-hidden="true">
              <Emoji e="🔀" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{t('confusions.title')}</span>
              <span className="block text-sm text-muted">
                {confused.length > 0 ? t('confusions.teaser', { a: confused[0]!.a.word, b: confused[0]!.b.word, count: confused.length }) : t('confusions.articles')}
              </span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-muted" />
          </Link>
        </Reveal>
      )}

      <Reveal delay={0.1}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-sm font-semibold tracking-wide text-muted uppercase">{t('learn.modesTitle')}</h2>
          {/* Which way the Test and the Cards ask: the word, its translation, or both by turns. */}
          <Segmented
            label={t('learn.direction.label')}
            value={direction}
            onChange={setDirection}
            options={(['forward', 'back', 'mix'] as const).map((value) => ({ value, label: t(`learn.direction.${value}`) }))}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {MODES.filter((m) => m.mode !== 'mix').map(({ mode, icon: Icon, tone }) => {
            const count = stats.counts.get(mode) ?? 0
            const locked = count === 0
            const reason = locked ? t(`learn.locked.${lockReason(mode)}`) : t('learn.available', { count })
            const content = (
              <>
                <IconChip tone={tone}>
                  <Icon className="size-5" />
                </IconChip>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{t(`learn.modes.${mode}.title`)}</div>
                  <div className="mt-0.5 text-sm text-muted">{t(`learn.modes.${mode}.text`)}</div>
                  <div className={cx('mt-2 flex items-center gap-1 text-xs', locked ? 'text-subtle' : 'text-accent')}>
                    {locked && <Lock className="size-3" />}
                    {reason}
                  </div>
                </div>
              </>
            )
            return locked ? (
              <div key={mode} className="glass flex gap-4 rounded-card p-4 opacity-60" aria-disabled="true">
                {content}
              </div>
            ) : (
              <Link key={mode} to={`/learn/${mode}`} className="glass spotlight flex gap-4 rounded-card p-4 transition-transform hover:-translate-y-0.5">
                {content}
              </Link>
            )
          })}
        </div>
      </Reveal>

      <Reveal delay={0.15}>
        <GamesCard />
      </Reveal>
    </div>
  )
}

function lockReason(mode: Mode): string {
  switch (mode) {
    case 'cloze':
    case 'builder':
      return 'examples'
    case 'listening':
    case 'dictation':
      return 'speech'
    case 'speaking':
      return 'microphone'
    case 'sorting':
      return 'categories'
    case 'rules':
      return 'rules'
    default:
      return 'words'
  }
}

function Mini({ label, value }: { label: string; value: number | string }) {
  return (
    <Card padding="p-4">
      <div className="font-display text-2xl font-semibold">{value}</div>
      <div className="mt-0.5 text-sm text-muted">{label}</div>
    </Card>
  )
}
