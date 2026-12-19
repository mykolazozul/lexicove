import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Loader2, Trophy } from '../icons'
import { Card } from '../ui'
import { PersonAvatar, PersonName } from '../community/People'
import { cx } from '../../lib/cx'
import type { PublicCard } from '../../lib/community'
import type { BoardGame, Level } from '../../lib/board/session'
import { supabase } from '../../lib/supabase'
import { Emoji } from '../Emoji'
import { formatNumber } from '../charts'

type Tally = { wins: number; games: number }
type Row = { place: number; points: number; people: Tally; bots: Tally; me: boolean; user: PublicCard }
type Board = { rows: Row[]; me: { place: number; of: number } | null }
const MEDALS = ['🥇', '🥈', '🥉']

/**
 * A board game's table: me and my friends (or everyone), with wins against people online and
 * against the bots. Points: a win over a person 3, over a bot 1, over a hard bot 2.
 */
export function BoardLeaderboard({ game }: { game: BoardGame }) {
  const { t } = useTranslation()
  const [scope, setScope] = useState<'friends' | 'all'>('friends')
  const [board, setBoard] = useState<Board | null>(null)
  useEffect(() => {
    if (!supabase) return
    let live = true
    setBoard(null)
    void supabase.rpc('board_leaderboard', { p_game: game, p_scope: scope }).then(({ data }) => live && setBoard((data as Board) ?? { rows: [], me: null }))
    return () => {
      live = false
    }
  }, [game, scope])
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
          <Trophy className="size-5 text-coin" />
          {t('tabletop.table.title')}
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
        <p className="py-4 text-center text-sm text-muted">{t('tabletop.table.empty')}</p>
      ) : (
        <ol className="flex flex-col gap-1">
          {board.rows.map((r) => (
            <li key={r.user.id} className={cx('flex items-center gap-3 rounded-control px-2 py-1.5', r.me && 'bg-accent/10')}>
              <span className="w-6 text-center text-sm font-bold text-muted tabular-nums">{r.place <= 3 ? <Emoji e={MEDALS[r.place - 1]!} /> : r.place}</span>
              <PersonAvatar user={r.user} size={30} />
              <span className="min-w-0 flex-1">
                <PersonName user={r.user} />
                <span className="block text-xs text-muted">
                  {t('tabletop.table.people', { wins: r.people.wins, games: r.people.games })} · {t('tabletop.table.bots', { wins: r.bots.wins, games: r.bots.games })}
                </span>
              </span>
              <span className="font-display font-semibold tabular-nums" title={t('tabletop.table.pointsHint')}>
                {t('tabletop.table.points', { count: r.points, n: formatNumber(r.points) })}
              </span>
            </li>
          ))}
        </ol>
      )}
      {board?.me && board.me.place > 20 && <p className="text-center text-xs text-muted">{t('tabletop.table.mine', { place: board.me.place, of: board.me.of })}</p>}
      <p className="text-xs text-subtle">{t('tabletop.table.pointsHint')}</p>
    </Card>
  )
}

/** A finished game against the bots on this device (signed-in players only). */
export function recordBotGame(game: BoardGame, level: Level, outcome: 'win' | 'loss' | 'draw') {
  if (!supabase) return
  void supabase.rpc('board_result_bot', { p_game: game, p_level: level, p_outcome: outcome }).then(() => {})
}

/** A finished online game: the server works out who won and counts it once. */
export function recordMatch(id: string) {
  if (!supabase) return
  void supabase.rpc('board_result_match', { p_match: id }).then(() => {})
}
