import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Brush, ChartLine, ChevronRight, Flame, ListChecks, Sparkles, Target, Trophy, UserPlus } from '../components/icons'
import { formatNumber } from '../components/charts'
import { Banner, DisplayName, TitleBadge, UserAvatar, VerifiedBadge } from '../components/cosmetics'
import { Badge, Card, IconChip, ProgressBar, Reveal, SectionTitle, Segmented } from '../components/ui'
import { cx } from '../lib/cx'
import { useViewer } from '../lib/viewer'
import { useEconomy, useEquipped, type Achievement, type UserStats } from '../stores/economy'
import { useLibrary } from '../stores/library'
import { useStudy } from '../stores/study'
import { AchievementTile } from '../components/AchievementTile'
import { BadgePicker } from '../components/BadgePicker'

export function ProfilePage() {
  const { t, i18n } = useTranslation()
  const viewer = useViewer()
  const equipped = useEquipped()
  const { stats, achievements, unlocked, loadMine } = useEconomy()
  const { summary } = useStudy()
  const [filter, setFilter] = useState<'all' | 'done' | 'open'>('all')

  useEffect(() => {
    if (viewer.isGuest) return
    void loadMine()
  }, [viewer.isGuest, loadMine])

  const accuracy = summary && summary.accuracy_30d.total > 0 ? Math.round((summary.accuracy_30d.correct / summary.accuracy_30d.total) * 100) : null
  const tiles = [
    { icon: Flame, tone: 'fire' as const, label: t('profile.stats.bestStreak'), value: t('common.days', { count: Math.max(stats?.best_streak ?? 0, viewer.streak) }) },
    { icon: Trophy, tone: 'success' as const, label: t('profile.stats.learned'), value: formatNumber(summary?.learned ?? 0) },
    { icon: ListChecks, tone: 'accent' as const, label: t('profile.stats.answers'), value: formatNumber(stats?.answers_total ?? 0) },
    { icon: Target, tone: 'accent-2' as const, label: t('profile.stats.accuracy'), value: accuracy === null ? '—' : `${accuracy}%` },
  ]

  return (
    <div className="flex flex-col gap-8">
      <Reveal>
        <Card padding="p-0" className="overflow-hidden">
          <Banner banner={equipped.banner} className="relative h-28 sm:h-36">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_120%,rgb(255_255_255/0.3),transparent_55%)]" />
          </Banner>
          <div className="px-5 pb-6 sm:px-8">
            {/* relative z-10: the banner above is positioned and would otherwise paint over the avatar */}
            <div className="relative z-10 -mt-12 flex flex-col gap-4 sm:-mt-14 sm:flex-row sm:items-end">
              <div className="w-fit rounded-full bg-elevated p-1.5 shadow-[var(--shadow-card)]">
                <UserAvatar name={viewer.name} url={viewer.avatarUrl} size={100} avatar={equipped.avatar} frame={equipped.frame} />
              </div>
              <div className="flex-1 sm:pb-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="flex items-center gap-1.5 font-display text-2xl font-semibold">
                    <DisplayName name={viewer.name} color={equipped.nameColor} />
                    {viewer.verified && <VerifiedBadge badge={viewer.badge} />}
                  </h2>
                  <TitleBadge title={equipped.title} />
                  {viewer.isGuest && <Badge>{t('common.guest')}</Badge>}
                  {viewer.role !== 'user' && <Badge tone="accent">{t(`profile.roles.${viewer.role}`)}</Badge>}
                </div>
                {viewer.memberSince && (
                  <p className="mt-1 text-sm text-muted">
                    {t('profile.memberSince', {
                      date: new Date(viewer.memberSince).toLocaleDateString(i18n.language, { day: 'numeric', month: 'long', year: 'numeric' }),
                    })}
                  </p>
                )}
              </div>
              {!viewer.isGuest && (
                <Link to="/shop" className="btn btn-secondary self-start sm:self-end">
                  <Brush className="size-4" />
                  {t('profile.customize')}
                </Link>
              )}
            </div>

            <div className="mt-6 rounded-2xl bg-surface p-4">
              <div className="mb-2 flex items-baseline justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 font-display font-semibold">
                  <Sparkles className="size-4 text-xp" />
                  {t('common.level', { level: viewer.level })}
                </span>
                <span className="text-sm text-muted tabular-nums">
                  {t('profile.levelProgress', { current: viewer.intoLevel, needed: viewer.needed, next: viewer.level + 1 })}
                </span>
              </div>
              <ProgressBar value={viewer.intoLevel} max={viewer.needed} className="h-2.5" />
            </div>
          </div>
          {/* The person's numbers, a row along the bottom of the card. */}
          <dl className="grid grid-cols-2 border-t border-line lg:grid-cols-4">
            {tiles.map(({ icon: Icon, tone, label, value }, index) => (
              <div
                key={label}
                className={cx(
                  'flex items-center gap-3 p-4 sm:p-5',
                  index % 2 === 0 && 'border-r border-line',
                  index < 2 && 'border-b border-line lg:border-b-0',
                  index === 1 && 'lg:border-r',
                )}
              >
                <IconChip tone={tone}>
                  <Icon className="size-5" />
                </IconChip>
                <div className="min-w-0">
                  <dd className="font-display text-xl font-semibold tabular-nums">{value}</dd>
                  <dt className="truncate text-xs text-muted">{label}</dt>
                </div>
              </div>
            ))}
          </dl>
        </Card>
      </Reveal>

      {viewer.verified && (
        <Reveal delay={0.05}>
          <BadgePicker current={viewer.badge} />
        </Reveal>
      )}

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

      {!viewer.isGuest && (
        <Reveal delay={0.1}>
          <Link to="/stats" className="glass lift flex items-center gap-4 rounded-card p-5">
            <IconChip tone="accent">
              <ChartLine className="size-5" />
            </IconChip>
            <span className="min-w-0 flex-1">
              <span className="type-heading block">{t('stats.title')}</span>
              <span className="type-caption block">{t('stats.profileLink')}</span>
            </span>
            <ChevronRight className="size-5 text-subtle" />
          </Link>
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
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {achievements.filter((achievement) => filter === 'all' || (filter === 'done') === unlocked.has(achievement.id)).map((achievement) => (
              <AchievementTile
                key={achievement.id}
                achievement={achievement}
                unlockedAt={unlocked.get(achievement.id)}
                current={metricValue(achievement, stats, viewer.level, summary?.learned ?? 0)}
              />
            ))}
          </ul>
        </section>
      </Reveal>
    </div>
  )
}

/** How far along an achievement's metric the person is, or null when there's no bar to show. */
function metricValue(achievement: Achievement, stats: UserStats | null, level: number, learned: number): number | null {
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
      return null
  }
}

