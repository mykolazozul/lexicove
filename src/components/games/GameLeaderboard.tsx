import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Loader2, Trophy } from '../icons'
import { Card } from '../ui'
import { PersonAvatar, PersonName } from '../community/People'
import { cx } from '../../lib/cx'
import { formatScore, variantLabel, type GameMeta } from '../../lib/games'
import type { PublicCard } from '../../lib/community'
import { supabase } from '../../lib/supabase'

type Board = {
  rows: Array<{ place: number; score: number; me: boolean; user: PublicCard }>
  me: { place: number; score: number; of: number } | null
  variants: string[]
}

const MEDALS = ['🥇', '🥈', '🥉']

/**
 * The game's leaderboard: best scores among friends or among everyone, for one setup at a time
 * (the usual one, 30 seconds, a big crossword…) — the same setup the records are kept by. It opens
 * on the setup chosen for the next round, and lists the others that have records.
 */
export function GameLeaderboard({ meta, variant, refresh = 0 }: { meta: GameMeta; variant: string; refresh?: number }) {
  const { t } = useTranslation()
  const [scope, setScope] = useState<'friends' | 'all'>('friends')
  const [shown, setShown] = useState(variant)
  const [board, setBoard] = useState<Board | null>(null)
  const [failed, setFailed] = useState(false)

  // Choosing another setup for the next round shows its table.
  useEffect(() => setShown(variant), [variant])

  useEffect(() => {
    if (!supabase) return
    let live = true
    setFailed(false)
    void supabase.rpc('game_leaderboard', { p_game: meta.id, p_variant: shown, p_scope: scope }).then(({ data, error }) => {
      if (!live) return
      if (error) setFailed(true)
      else setBoard(data as Board)
    })
    return () => {
      live = false
    }
  }, [meta.id, shown, scope, refresh])

  const setups = [...new Set(['', shown, ...(board?.variants ?? [])])].sort((a, b) => (a === '' ? -1 : b === '' ? 1 : a.localeCompare(b, undefined, { numeric: true })))
  const meInTop = board?.rows.some((r) => r.me)

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="flex flex-1 items-center gap-2 font-display text-lg font-semibold">
          <Trophy className="size-5 text-coin" />
          {t('board.title')}
        </h3>
        <div role="tablist" className="flex rounded-full border border-line bg-surface p-0.5">
          {(['friends', 'all'] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={scope === value}
              onClick={() => setScope(value)}
              className={cx('rounded-full px-3 py-1 text-xs font-semibold transition-colors', scope === value ? 'bg-elevated text-fg shadow-[var(--shadow-card)]' : 'text-muted hover:text-fg')}
            >
              {t(`board.${value}`)}
            </button>
          ))}
        </div>
      </div>

      {setups.length > 1 && (
        <div role="radiogroup" aria-label={t('board.setup')} className="flex flex-wrap gap-1.5">
          {setups.map((value) => (
            <button
              key={value || 'usual'}
              type="button"
              role="radio"
              aria-checked={shown === value}
              onClick={() => setShown(value)}
              className={cx('rounded-full border px-2.5 py-1 text-xs font-semibold', shown === value ? 'border-accent bg-accent/12 text-fg' : 'border-line text-muted hover:text-fg')}
            >
              {value ? variantLabel(value, t) : t('board.usual')}
            </button>
          ))}
        </div>
      )}

      {failed ? (
        <p className="text-sm text-muted">{t('errors.generic')}</p>
      ) : !board ? (
        <Loader2 className="mx-auto size-6 animate-spin text-accent" />
      ) : board.rows.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted">{t(scope === 'friends' ? 'board.emptyFriends' : 'board.empty')}</p>
      ) : (
        <ol className="flex flex-col gap-1">
          {board.rows.map((row) => (
            <li
              key={row.user.id}
              className={cx('flex items-center gap-3 rounded-control px-2 py-1.5', row.me ? 'bg-accent/10 ring-1 ring-accent/30' : row.place <= 3 && 'bg-surface/60')}
            >
              <span className="w-7 shrink-0 text-center font-display text-sm font-semibold tabular-nums text-muted">{MEDALS[row.place - 1] ?? row.place}</span>
              <PersonAvatar user={row.user} size={32} />
              <span className="min-w-0 flex-1">
                <PersonName user={row.user} />
              </span>
              <span className="shrink-0 font-display text-sm font-semibold tabular-nums">{formatScore(meta, Number(row.score), t)}</span>
            </li>
          ))}
        </ol>
      )}
      {board?.me && !meInTop && (
        <p className="text-center text-xs text-muted">{t('board.you', { place: board.me.place, of: board.me.of, score: formatScore(meta, Number(board.me.score), t) })}</p>
      )}
      {board && !board.me && board.rows.length > 0 && <p className="text-center text-xs text-subtle">{t('board.notYet')}</p>}
    </Card>
  )
}
