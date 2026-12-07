import { useTranslation } from 'react-i18next'
import { CalendarDays, Coins, Users } from './icons'
import { formatNumber } from './charts'
import { Card, ProgressBar } from './ui'
import { cx } from '../lib/cx'
import { useEconomy, type Achievement } from '../stores/economy'
import { Emoji } from './Emoji'

/** One achievement: open with its date, or still to do with how far along it is. */
export function AchievementTile({ achievement, unlockedAt, current }: { achievement: Achievement; unlockedAt?: string; current: number | null }) {
  const { t, i18n } = useTranslation()
  const done = Boolean(unlockedAt)
  const secret = achievement.hidden && !done
  const rate = useEconomy((st) => st.rates[achievement.id])

  return (
    <li>
      <Card padding="p-4" className={cx('flex h-full gap-3.5', `rarity-${achievement.rarity}`, !done && 'opacity-80')}>
        <span
          className={cx('grid size-12 shrink-0 place-items-center rounded-control text-2xl', !done && 'grayscale')}
          style={{ background: done ? 'color-mix(in oklab, var(--rarity) 18%, transparent)' : 'var(--surface)', boxShadow: done ? 'inset 0 0 0 1px color-mix(in oklab, var(--rarity) 45%, transparent)' : undefined }}
          aria-hidden="true"
        >
          <Emoji e={secret ? '❔' : achievement.icon} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="truncate font-semibold">{secret ? t('achievements.secret') : t(`achievements.items.${achievement.id}.title`)}</span>
            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-coin">
              <Coins className="size-3.5" />
              {achievement.reward}
            </span>
          </div>
          <p className="mt-0.5 text-sm text-muted">
            {secret ? t('achievements.secretHint') : t(`achievements.items.${achievement.id}.text`, { count: achievement.threshold })}
          </p>
          {done ? (
            <p className="mt-2 inline-flex items-center gap-1 text-xs text-success">
              <CalendarDays className="size-3.5" />
              {new Date(unlockedAt!).toLocaleDateString(i18n.language, { day: 'numeric', month: 'long', year: 'numeric' })}
            </p>
          ) : current !== null && !secret && achievement.threshold > 1 ? (
            <div className="mt-2 flex items-center gap-2">
              <ProgressBar value={current} max={achievement.threshold} className="h-1.5 flex-1" />
              <span className="text-xs text-subtle tabular-nums">
                {formatNumber(Math.min(current, achievement.threshold))}/{formatNumber(achievement.threshold)}
              </span>
            </div>
          ) : null}
          {rate !== undefined && (
            <p className="mt-1.5 inline-flex items-center gap-1 text-xs text-subtle" title={t('achievements.rateHint')}>
              <Users className="size-3.5" />
              {t('achievements.rate', { rate: rate.toLocaleString(i18n.language) })}
            </p>
          )}
        </div>
      </Card>
    </li>
  )
}
