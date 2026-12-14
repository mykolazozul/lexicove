import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Loader2, Trophy } from '../icons'
import { Card } from '../ui'
import { PersonAvatar, PersonName } from '../community/People'
import { cx } from '../../lib/cx'
import type { PublicCard } from '../../lib/community'
import { supabase } from '../../lib/supabase'
import { Emoji } from '../Emoji'
import { TownCoin } from './TownView'
import { formatNumber } from '../charts'

type Row = { place: number; best: number; wins: number; games: number; me: boolean; user: PublicCard }
type Board = { rows: Row[]; me: { place: number; best: number; wins: number; games: number; of: number } | null }
const MEDALS = ['🥇', '🥈', '🥉']

/** Town's richest games: each person's best worth, among friends or everyone, with wins and games. */
export function TownLeaderboard() {
  const { t } = useTranslation()
  const [scope, setScope] = useState<'friends' | 'all'>('friends')
  const [board, setBoard] = useState<Board | null>(null)
  useEffect(() => {
    if (!supabase) return
    let live = true
    setBoard(null)
    void supabase.rpc('town_leaderboard', { p_scope: scope }).then(({ data }) => live && setBoard((data as Board) ?? { rows: [], me: null }))
    return () => {
      live = false
    }
  }, [scope])
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
          <Trophy className="size-5 text-coin" />
          {t('tabletop.town.board.title')}
        </h2>
        <div className="flex rounded-full border border-line p-0.5 text-sm" role="tablist">
          {(['friends', 'all'] as const).map((s) => (
            <button key={s} type="button" role="tab" aria-selected={scope === s} onClick={() => setScope(s)} className={cx('rounded-full px-3 py-1', scope === s ? 'bg-fg text-bg' : 'text-muted hover:text-fg')}>
              {t(`tabletop.town.board.${s}`)}
            </button>
          ))}
        </div>
      </div>
      {!board ? (
        <Loader2 className="mx-auto size-6 animate-spin text-accent" />
      ) : board.rows.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted">{t('tabletop.town.board.empty')}</p>
      ) : (
        <ol className="flex flex-col gap-1">
          {board.rows.map((r) => (
            <li key={r.user.id} className={cx('flex items-center gap-3 rounded-control px-2 py-1.5', r.me && 'bg-accent/10')}>
              <span className="w-6 text-center text-sm font-bold text-muted tabular-nums">{r.place <= 3 ? <Emoji e={MEDALS[r.place - 1]!} /> : r.place}</span>
              <PersonAvatar user={r.user} size={30} />
              <span className="min-w-0 flex-1">
                <PersonName user={r.user} />
                <span className="block text-xs text-muted">{t('tabletop.town.board.stats', { wins: r.wins, games: r.games })}</span>
              </span>
              <span className="inline-flex items-center gap-1 font-display font-semibold tabular-nums">
                <TownCoin className="size-4" />
                {formatNumber(r.best)}
              </span>
            </li>
          ))}
        </ol>
      )}
      {board?.me && board.me.place > 20 && (
        <p className="text-center text-xs text-muted">{t('tabletop.town.board.mine', { place: board.me.place, of: board.me.of, best: board.me.best })}</p>
      )}
    </Card>
  )
}

/** Keeps a finished game's worth for the leaderboard (signed-in players only). */
export function recordTown(worth: number, won: boolean, variant: string, players: number, rounds: number) {
  if (!supabase) return
  void supabase.rpc('town_record', { p_worth: Math.round(worth), p_won: won, p_variant: variant, p_players: players, p_rounds: rounds }).then(() => {})
}
