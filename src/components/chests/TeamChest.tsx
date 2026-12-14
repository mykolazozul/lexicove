import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Users } from '../icons'
import { Card } from '../ui'
import { PersonAvatar } from '../community/People'
import { ChestArt, type ChestTier } from './Chest'
import { ChestOpening } from './ShopChests'
import type { PublicCard } from '../../lib/community'
import { cx } from '../../lib/cx'
import { supabase } from '../../lib/supabase'
import { useViewer } from '../../lib/viewer'
import { formatNumber } from '../charts'

type TeamState = {
  total: number
  members: Array<{ user: PublicCard; xp: number }>
  friends: number
  last_total: number
  last_tier: ChestTier | null
  claimed: boolean
}

/** XP the team needs in a week for each chest (private.team_tier on the server). */
export const TEAM_TIERS: Array<{ tier: ChestTier; xp: number }> = [
  { tier: 'wood', xp: 200 },
  { tier: 'silver', xp: 800 },
  { tier: 'gold', xp: 2000 },
  { tier: 'legend', xp: 5000 },
]

const PRICE: Record<ChestTier, number> = { wood: 300, silver: 900, gold: 2500, legend: 6000 }

function tierFor(xp: number): ChestTier | null {
  return [...TEAM_TIERS].reverse().find((s) => xp >= s.xp)?.tier ?? null
}

/**
 * The team chest: you and your friends add up XP this week; the better the total, the finer
 * the chest each of you opens next week. Last week's chest opens here when it's ready.
 */
export function TeamChestCard() {
  const { t } = useTranslation()
  const viewer = useViewer()
  const [state, setState] = useState<TeamState | null>(null)
  const [opening, setOpening] = useState(false)

  const load = useCallback(async () => {
    if (!supabase || viewer.isGuest) return
    const { data } = await supabase.rpc('team_chest_state')
    if (data) setState(data as TeamState)
  }, [viewer.isGuest])

  useEffect(() => {
    void load()
  }, [load])

  if (viewer.isGuest || !state) return null

  const now = tierFor(state.total)
  const nextStep = TEAM_TIERS.find((s) => state.total < s.xp)
  const top = TEAM_TIERS.at(-1)!.xp
  const ready = state.last_tier && !state.claimed

  return (
    <Card className="flex h-full flex-col gap-4">
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-control bg-accent/12 text-accent">
          <Users className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="type-heading">{t('teamChest.title')}</h3>
          <p className="text-sm text-muted">{state.friends > 0 ? t('teamChest.subtitle', { count: state.friends }) : t('teamChest.alone')}</p>
        </div>
      </div>

      {ready && (
        <button
          type="button"
          onClick={() => setOpening(true)}
          className="lift flex items-center gap-3 rounded-control border border-coin/50 bg-coin/10 p-3 text-left"
        >
          <span className="w-16 shrink-0">
            <ChestArt tier={state.last_tier!} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{t('teamChest.ready', { tier: t(`chests.tiers.${state.last_tier}`) })}</span>
            <span className="block text-xs text-muted">{t('teamChest.lastWeek', { xp: formatNumber(state.last_total) })}</span>
          </span>
          <span className="btn btn-primary h-9 px-3 text-sm">{t('teamChest.open')}</span>
        </button>
      )}

      <div>
        <div className="flex items-baseline justify-between gap-3 text-sm">
          <span className="font-semibold">{t('teamChest.thisWeek')}</span>
          <span className="font-display font-semibold tabular-nums">{formatNumber(state.total)} XP</span>
        </div>
        <div className="relative mt-2 h-2.5 rounded-full bg-line">
          <div className="bg-gradient-accent h-full rounded-full transition-[width] duration-(--dur-screen)" style={{ width: `${Math.min(100, (state.total / top) * 100)}%` }} />
          {TEAM_TIERS.map((s) => (
            <span
              key={s.tier}
              className={cx('absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--elevated)]', state.total >= s.xp ? 'bg-coin' : 'bg-line')}
              style={{ left: `${(s.xp / top) * 100}%` }}
              title={`${t(`chests.tiers.${s.tier}`)} · ${s.xp} XP`}
            />
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">
          {now ? t('teamChest.reached', { tier: t(`chests.tiers.${now}`) }) : t('teamChest.none')}
          {nextStep && ` · ${t('teamChest.next', { xp: formatNumber(nextStep.xp - state.total), tier: t(`chests.tiers.${nextStep.tier}`) })}`}
        </p>
      </div>

      {state.members.length > 1 && (
        <ul className="flex flex-col gap-1.5">
          {state.members.slice(0, 5).map((m) => (
            <li key={m.user.id} className="flex items-center gap-2.5 text-sm">
              <PersonAvatar user={m.user} size={24} />
              <span className="min-w-0 flex-1 truncate">{m.user.display_name}</span>
              <span className="font-semibold tabular-nums text-muted">{formatNumber(m.xp)} XP</span>
            </li>
          ))}
        </ul>
      )}
      {state.friends === 0 && (
        <Link to="/community" className="btn btn-secondary self-start">
          {t('teamChest.findFriends')}
        </Link>
      )}
      <p className="type-caption mt-auto">{t('teamChest.how')}</p>

      {opening && state.last_tier && (
        <ChestOpening
          chest={{ id: 'team', tier: state.last_tier, price: PRICE[state.last_tier] }}
          open={async () => (supabase ? await supabase.rpc('team_chest_claim') : { data: null, error: { message: 'offline' } })}
          onClose={() => {
            setOpening(false)
            void load()
          }}
        />
      )}
    </Card>
  )
}
