import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Brush, ChartLine, Eye, ShoppingBag, Sparkles, UserPlus, X } from '../components/icons'
import { formatNumber } from '../components/charts'
import { Banner, DisplayName, TitleBadge, UserAvatar } from '../components/cosmetics'
import { Badge, Card, ProgressBar, Reveal, SectionTitle, Segmented } from '../components/ui'
import { cx } from '../lib/cx'
import { useViewer } from '../lib/viewer'
import { useEconomy, useEquipped, type Achievement, type UserStats } from '../stores/economy'
import { useLibrary } from '../stores/library'
import { useStudy } from '../stores/study'
import { AchievementTile, groupAchievements } from '../components/AchievementTile'
import { BadgeButton } from '../components/BadgePicker'
import { Emoji } from '../components/Emoji'
import { supabase } from '../lib/supabase'

const RARITY_ORDER = { legendary: 0, epic: 1, rare: 2, common: 3 } as const

/** The avatar inside a ring that fills with the way to the next level. */
function LevelRing({ value, max, size, children }: { value: number; max: number; size: number; children: React.ReactNode }) {
  const r = size / 2 - 3
  const c = 2 * Math.PI * r
  const share = Math.min(1, value / Math.max(1, max))
  return (
    <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth="4" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--xp)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - share)}
          className="transition-[stroke-dashoffset] duration-(--dur-screen) ease-(--ease-emphasized)"
        />
      </svg>
      {children}
    </span>
  )
}

/** Which part of the look a shop item changes, for the preview. */
const PREVIEW_SLOTS: Partial<Record<string, 'avatar' | 'frame' | 'banner' | 'title' | 'nameColor'>> = {
  avatar: 'avatar',
  frame: 'frame',
  banner: 'banner',
  title: 'title',
  name_color: 'nameColor',
}

export function ProfilePage() {
  const { t, i18n } = useTranslation()
  const viewer = useViewer()
  const worn = useEquipped()
  const { stats, achievements, unlocked, loadMine, items, catalogLoaded, loadCatalog } = useEconomy()
  // ?preview=<item>: the profile as it would look with a shop item on, before buying it.
  const [params, setParams] = useSearchParams()
  const previewId = params.get('preview')
  const preview = previewId ? items.find((item) => item.id === previewId) : undefined
  const previewSlot = preview ? PREVIEW_SLOTS[preview.kind] : undefined
  const equipped = preview && previewSlot ? { ...worn, [previewSlot]: preview } : worn
  useEffect(() => {
    if (previewId && !catalogLoaded) void loadCatalog()
  }, [previewId, catalogLoaded, loadCatalog])
  const { summary } = useStudy()
  // The counts here match every other page: fetched fresh each time the page opens.
  useEffect(() => {
    if (!viewer.isGuest) void useStudy.getState().refreshSummary()
  }, [viewer.isGuest])
  const [filter, setFilter] = useState<'all' | 'done' | 'open'>('all')

  useEffect(() => {
    if (viewer.isGuest) return
    void loadMine()
  }, [viewer.isGuest, loadMine])
  // How far along the game, friends and duel achievements are (for their bars).
  const [progress, setProgress] = useState<Record<string, number>>({})
  useEffect(() => {
    if (viewer.isGuest || !supabase) return
    void supabase.rpc('my_achievement_progress').then(({ data }) => data && setProgress(data as Record<string, number>))
  }, [viewer.isGuest])

  const accuracy = summary && summary.accuracy_30d.total > 0 ? Math.round((summary.accuracy_30d.correct / summary.accuracy_30d.total) * 100) : null
  const figures = [
    { label: t('profile.stats.bestStreak'), value: t('common.days', { count: Math.max(stats?.best_streak ?? 0, viewer.streak) }) },
    { label: t('profile.stats.learned'), value: formatNumber(summary?.learned ?? 0) },
    { label: t('profile.stats.answers'), value: formatNumber(stats?.answers_total ?? 0) },
    { label: t('profile.stats.accuracy'), value: accuracy === null ? '—' : `${accuracy}%` },
  ]
  // The showcase: the three rarest achievements opened, newest first among equals.
  const showcase = achievements
    .filter((a) => unlocked.has(a.id))
    .sort((a, b) => RARITY_ORDER[a.rarity as keyof typeof RARITY_ORDER] - RARITY_ORDER[b.rarity as keyof typeof RARITY_ORDER] || (unlocked.get(b.id) ?? '').localeCompare(unlocked.get(a.id) ?? ''))
    .slice(0, 3)

  return (
    <div className="flex flex-col gap-10">
      {preview && previewSlot && (
        <div className="sticky top-2 z-30 -mb-6 flex flex-wrap items-center gap-3 rounded-card border border-accent/40 bg-elevated/95 px-4 py-3 shadow-[var(--shadow-card)] backdrop-blur">
          <Eye className="size-5 shrink-0 text-accent" />
          <p className="min-w-0 flex-1 text-sm">
            <span className="font-semibold">{t('profile.preview.title', { name: t(`shop.items.${preview.id}`) })}</span>
            <span className="block text-muted">{t('profile.preview.text')}</span>
          </p>
          <Link to="/shop" className="btn btn-primary h-9 px-3 text-sm">
            <ShoppingBag className="size-4" />
            {t('profile.preview.toShop')}
          </Link>
          <button type="button" className="btn btn-ghost h-9 px-2" onClick={() => setParams({})} aria-label={t('common.close')} title={t('common.close')}>
            <X className="size-4" />
          </button>
        </div>
      )}
      <Reveal>
        <Card padding="p-0" className="overflow-hidden">
          <Banner banner={equipped.banner} className="relative h-32 sm:h-44">
            <div className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_40%,color-mix(in_oklab,var(--bg)_55%,transparent))]" />
          </Banner>
          <div className="px-5 pb-6 sm:px-8 sm:pb-8">
            {/* relative z-10: the banner above is positioned and would otherwise paint over the avatar */}
            {/* Face, name and buttons side by side when there is room; the buttons go on a line of their own before the name gets squeezed. */}
            <div className="relative z-10 -mt-14 flex flex-col gap-5 sm:flex-row sm:flex-wrap sm:items-end">
              <span className="w-fit rounded-full bg-elevated p-1.5 shadow-[var(--shadow-card)]">
                <LevelRing value={viewer.intoLevel} max={viewer.needed} size={128}>
                  <UserAvatar name={viewer.name} url={viewer.avatarUrl} size={110} avatar={equipped.avatar} frame={equipped.frame} />
                </LevelRing>
              </span>
              <div className="min-w-0 sm:min-w-[16rem] sm:flex-1 sm:pb-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="type-title flex min-w-0 items-center gap-2">
                    <DisplayName name={viewer.name} color={equipped.nameColor} className="truncate" />
                    {viewer.verified && <BadgeButton current={viewer.badge} />}
                  </h1>

                  {viewer.role !== 'user' && <Badge tone="accent">{t(`profile.roles.${viewer.role}`)}</Badge>}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted">
                  <TitleBadge title={equipped.title} />
                  <span className="inline-flex items-center gap-1 font-semibold text-fg">
                    <Sparkles className="size-4 text-xp" />
                    {t('common.level', { level: viewer.level })}
                  </span>
                  <span className="tabular-nums">{t('profile.levelProgress', { current: viewer.intoLevel, needed: viewer.needed, next: viewer.level + 1 })}</span>
                  {viewer.memberSince && (
                    <span>
                      {t('profile.memberSince', {
                        date: new Date(viewer.memberSince).toLocaleDateString(i18n.language, { day: 'numeric', month: 'long', year: 'numeric' }),
                      })}
                    </span>
                  )}
                </div>
              </div>
              {!viewer.isGuest && (
                <div className="flex shrink-0 flex-wrap gap-2 sm:ml-auto sm:pb-1">
                  <Link to="/stats" className="btn btn-secondary">
                    <ChartLine className="size-4" />
                    {t('stats.title')}
                  </Link>
                  <Link to="/shop" className="btn btn-primary">
                    <Brush className="size-4" />
                    {t('profile.customize')}
                  </Link>
                </div>
              )}
            </div>
          </div>
          {/* The person's numbers in one quiet row. */}
          <dl className="grid grid-cols-2 border-t border-line sm:grid-cols-4">
            {figures.map(({ label, value }, index) => (
              <div key={label} className={cx('px-5 py-4 sm:px-8 sm:py-5', index % 2 === 0 && 'border-r border-line', index < 2 && 'border-b border-line sm:border-b-0', index === 1 && 'sm:border-r')}>
                <dd className="font-display text-2xl font-semibold tracking-tight tabular-nums">{value}</dd>
                <dt className="type-caption mt-0.5 leading-snug">{label}</dt>
              </div>
            ))}
          </dl>
        </Card>
      </Reveal>

      {viewer.isGuest && (
        <Reveal delay={0.05}>
          <Card className="flex flex-col gap-4 border-accent/30 sm:flex-row sm:items-center">
            <UserPlus className="size-8 shrink-0 text-accent" />
            <div className="flex-1">
              <h3 className="font-display font-semibold">{t('profile.guestTitle')}</h3>
              <p className="mt-1 text-sm text-muted">{t('profile.guestText')}</p>
            </div>
            <Link to="/welcome" className="btn btn-primary">
              {t('profile.createAccount')}
            </Link>
          </Card>
        </Reveal>
      )}

      {showcase.length > 0 && (
        <Reveal delay={0.08}>
          <section>
            <SectionTitle>{t('profile.showcase')}</SectionTitle>
            {/* Compact: a row each, the badge beside its name. */}
            <ul className="grid gap-2 sm:grid-cols-3">
              {showcase.map((a) => (
                <li key={a.id} className={cx('glass flex items-center gap-3 rounded-card px-3 py-2.5', `rarity-${a.rarity}`)}>
                  <span
                    className="grid size-10 shrink-0 place-items-center rounded-full text-xl"
                    style={{ background: 'radial-gradient(circle at 35% 30%, color-mix(in oklab, var(--rarity) 45%, transparent), color-mix(in oklab, var(--rarity) 12%, transparent))', boxShadow: '0 0 0 1px color-mix(in oklab, var(--rarity) 50%, transparent), 0 6px 16px -8px color-mix(in oklab, var(--rarity) 60%, transparent)' }}
                    aria-hidden="true"
                  >
                    <Emoji e={a.icon} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm leading-snug font-semibold">{t(`achievements.items.${a.id}.title`)}</div>
                    <div className="type-overline mt-0.5" style={{ color: 'var(--rarity)' }}>
                      {t(`shop.rarity.${a.rarity}`, { defaultValue: a.rarity })}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </Reveal>
      )}

      <Reveal delay={0.18}>
        <section>
          <SectionTitle>{t('profile.achievements')}</SectionTitle>
          <Card padding="p-4 sm:p-5" className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <div className="mb-2 flex items-baseline justify-between gap-3 text-sm">
                <span className="font-semibold">{t('profile.achievementsOpened', { count: unlocked.size, total: achievements.length })}</span>
                <span className="text-muted tabular-nums">{achievements.length ? Math.round((unlocked.size / achievements.length) * 100) : 0}%</span>
              </div>
              <ProgressBar value={unlocked.size} max={Math.max(1, achievements.length)} className="h-2" />
            </div>
            <Segmented
              label={t('profile.achievements')}
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: t('profile.filter.all') },
                { value: 'done', label: t('profile.filter.done') },
                { value: 'open', label: t('profile.filter.open') },
              ]}
            />
          </Card>
          <div className="flex flex-col gap-5">
            {groupAchievements(achievements.filter((achievement) => filter === 'all' || (filter === 'done') === unlocked.has(achievement.id))).map((group) => (
              <div key={group.key}>
                <h3 className="mb-2 flex items-baseline gap-2 text-sm font-semibold">
                  {t(`achievements.groups.${group.key}`)}
                  <span className="text-xs font-normal text-subtle tabular-nums">
                    {group.items.filter((a) => unlocked.has(a.id)).length}/{group.items.length}
                  </span>
                </h3>
                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                  {group.items.map((achievement) => (
                    <AchievementTile
                      key={achievement.id}
                      achievement={achievement}
                      unlockedAt={unlocked.get(achievement.id)}
                      current={metricValue(achievement, stats, viewer.level, summary?.learned ?? 0, progress)}
                    />
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      </Reveal>
    </div>
  )
}

/** How far along an achievement's metric the person is, or null when there's no bar to show. */
function metricValue(achievement: Achievement, stats: UserStats | null, level: number, learned: number, progress: Record<string, number>): number | null {
  switch (achievement.metric) {
    case 'answers':
      return stats?.answers_total ?? 0
    case 'correct':
      return stats?.correct_total ?? 0
    case 'streak':
      return stats?.best_streak ?? 0
    case 'goal_days':
      return stats?.goal_days ?? 0
    case 'modes':
      return stats?.modes_used.length ?? 0
    case 'level':
      return level
    case 'learned':
      return learned
    case 'words':
      return useLibrary.getState().loaded ? useLibrary.getState().words.length : null
    default:
      return achievement.metric in progress ? Number(progress[achievement.metric]) : null
  }
}

