import { useTranslation } from 'react-i18next'
import { Check, Users } from './icons'
import { formatNumber } from './charts'
import { ProgressBar } from './ui'
import { cx } from '../lib/cx'
import { useEconomy, type Achievement } from '../stores/economy'
import { Emoji } from './Emoji'
import { CoinIcon } from './CoinIcon'

/** The groups achievements are shown in, by what they count. */
export const ACHIEVEMENT_GROUPS: Array<{ key: string; metrics: string[] }> = [
  { key: 'learning', metrics: ['answers', 'correct', 'learned', 'modes'] },
  { key: 'habit', metrics: ['streak', 'goal_days'] },
  { key: 'words', metrics: ['words', 'notion'] },
  { key: 'level', metrics: ['level'] },
  { key: 'games', metrics: ['games_played', 'games_variety', 'game_records', 'verbs_best', 'family_best'] },
  { key: 'friends', metrics: ['duels', 'rating', 'room_wins', 'room_players', 'coop_wins'] },
  { key: 'secret', metrics: ['night', 'morning'] },
]

/** Achievements in their groups, each group easiest first (by what it counts, then how much). */
export function groupAchievements(list: readonly Achievement[]): Array<{ key: string; items: Achievement[] }> {
  const rest = { key: 'other', metrics: [] as string[] }
  return [...ACHIEVEMENT_GROUPS, rest]
    .map((group) => ({
      key: group.key,
      items: list
        .filter((a) => (group === rest ? !ACHIEVEMENT_GROUPS.some((g) => g.metrics.includes(a.metric)) : group.metrics.includes(a.metric)))
        .sort((a, b) => group.metrics.indexOf(a.metric) - group.metrics.indexOf(b.metric) || a.threshold - b.threshold || a.sort - b.sort),
    }))
    .filter((group) => group.items.length > 0)
}

/** One achievement, compact: open with its date, or still to do with how far along it is. */
export function AchievementTile({ achievement, unlockedAt, current }: { achievement: Achievement; unlockedAt?: string; current: number | null }) {
  const { t, i18n } = useTranslation()
  const done = Boolean(unlockedAt)
  const secret = achievement.hidden && !done
  const rate = useEconomy((st) => st.rates[achievement.id])
  const date = done ? new Date(unlockedAt!).toLocaleDateString(i18n.language, { day: 'numeric', month: 'short', year: 'numeric' }) : ''

  return (
    <li
      className={cx('flex items-center gap-3 rounded-card border p-2.5', `rarity-${achievement.rarity}`, done ? 'bg-surface' : 'border-line opacity-80')}
      style={done ? { borderColor: 'color-mix(in oklab, var(--rarity) 35%, transparent)' } : undefined}
      title={done ? date : undefined}
    >
      <span
        className={cx('relative grid size-10 shrink-0 place-items-center rounded-control text-xl', !done && 'grayscale')}
        style={{ background: done ? 'color-mix(in oklab, var(--rarity) 18%, transparent)' : 'var(--surface)' }}
        aria-hidden="true"
      >
        <Emoji e={secret ? '❔' : achievement.icon} />
        {done && (
          <span className="absolute -right-1 -bottom-1 grid size-4 place-items-center rounded-full bg-success text-white ring-2 ring-[var(--bg)]">
            <Check className="size-2.5" weight="bold" />
          </span>
        )}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="min-w-0 flex-1 text-sm leading-snug font-semibold">{secret ? t('achievements.secret') : t(`achievements.items.${achievement.id}.title`)}</span>
          <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold text-coin">
            <CoinIcon amount={achievement.reward} className="size-3.5" />
            {achievement.reward}
          </span>
        </div>
        <p className="text-xs leading-snug text-muted" title={secret ? undefined : t(`achievements.items.${achievement.id}.text`, { count: achievement.threshold })}>
          {secret ? t('achievements.secretHint') : t(`achievements.items.${achievement.id}.text`, { count: achievement.threshold })}
        </p>
        <div className="mt-1 flex items-center gap-2 text-[0.6875rem] text-subtle">
          {!done && current !== null && !secret && achievement.threshold > 1 ? (
            <>
              <ProgressBar value={current} max={achievement.threshold} className="h-1 flex-1" />
              <span className="tabular-nums">
                {formatNumber(Math.min(current, achievement.threshold))}/{formatNumber(achievement.threshold)}
              </span>
            </>
          ) : done ? (
            <span className="flex-1 text-success">{date}</span>
          ) : (
            <span className="flex-1" />
          )}
          {rate !== undefined && (
            <span className="inline-flex shrink-0 items-center gap-0.5" title={t('achievements.rateHint')}>
              <Users className="size-3" />
              {t('achievements.rateShort', { rate: rate.toLocaleString(i18n.language) })}
            </span>
          )}
        </div>
      </div>
    </li>
  )
}
