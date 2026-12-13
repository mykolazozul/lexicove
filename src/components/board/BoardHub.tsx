import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ChevronRight, Loader2, RotateCcw } from '../icons'
import { Card, Reveal } from '../ui'
import { PersonAvatar } from '../community/People'
import { BoardError, matches, type MyMatch } from '../../lib/board/matches'
import { startRematch } from '../../lib/board/rematch'
import { toast } from '../../stores/toast'
import { BOARD_GAMES } from '../../lib/board/session'
import { useViewer } from '../../lib/viewer'
import { GameArt } from './GameArt'

/** The board games tab of the games page: the three games and my matches still going. */
export function BoardHub() {
  const { t } = useTranslation()
  const viewer = useViewer()
  const navigate = useNavigate()
  const [all, setMine] = useState<MyMatch[]>([])
  const [busy, setBusy] = useState<string | null>(null)
  const mine = all.filter((m) => m.status !== 'done')
  // Finished in the last days, with someone to play again.
  const recent = all.filter((m) => m.status === 'done')

  async function again(id: string) {
    setBusy(id)
    try {
      const match = await matches.state(id)
      if (!match) throw new BoardError('match_gone')
      navigate(`/board/match/${await startRematch(match)}`)
    } catch (error) {
      toast(t(`tabletop.errors.${error instanceof BoardError ? error.code : 'unknown'}`, { defaultValue: t('errors.generic') }), 'error')
      setBusy(null)
    }
  }

  useEffect(() => {
    if (!viewer.isGuest) void matches.mine().then(setMine).catch(() => {})
  }, [viewer.isGuest])

  return (
    <div className="flex flex-col gap-6">
      {mine.length > 0 && (
        <Reveal>
          <Card className="flex flex-col gap-2">
            <h2 className="font-display text-lg font-semibold">{t('tabletop.myMatches')}</h2>
            <ul className="flex flex-col gap-1.5">
              {mine.map((m) => (
                <li key={m.id}>
                  <Link to={`/board/match/${m.id}`} className="flex items-center gap-3 rounded-control border border-line px-3 py-2 hover:bg-surface">
                    <GameArt game={m.game} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">
                        {t(`tabletop.games.${m.game}.name`)} · {t(`tabletop.variants.${m.variant}.name`)}
                      </span>
                      <span className="flex items-center gap-1.5 text-xs text-muted">
                        {m.others.slice(0, 3).map((o) => (
                          <PersonAvatar key={o.id} user={o} size={18} />
                        ))}
                        {m.others.map((o) => o.display_name).join(', ')}
                      </span>
                    </span>
                    {m.status === 'lobby' ? (
                      <span className="rounded-full bg-surface px-2 py-0.5 text-xs text-muted">{t('tabletop.waitingShort')}</span>
                    ) : m.my_turn ? (
                      <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-on-accent">{t('tabletop.yourTurnShort')}</span>
                    ) : null}
                    <ChevronRight className="size-4 text-subtle" />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        </Reveal>
      )}
      {recent.length > 0 && (
        <Reveal>
          <Card className="flex flex-col gap-2">
            <h2 className="font-display text-lg font-semibold">{t('tabletop.recent')}</h2>
            <ul className="flex flex-col gap-1.5">
              {recent.map((m) => (
                <li key={m.id} className="flex items-center gap-3 rounded-control border border-line px-3 py-2">
                  <GameArt game={m.game} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">
                      {t(`tabletop.games.${m.game}.name`)} · {t(`tabletop.variants.${m.variant}.name`)}
                    </span>
                    <span className="flex items-center gap-1.5 text-xs text-muted">
                      {m.others.slice(0, 3).map((o) => (
                        <PersonAvatar key={o.id} user={o} size={18} />
                      ))}
                      {m.others.map((o) => o.display_name).join(', ')}
                    </span>
                  </span>
                  <button type="button" className="btn btn-secondary h-9 shrink-0 px-3 text-sm" disabled={busy !== null} onClick={() => void again(m.id)}>
                    {busy === m.id ? <Loader2 className="size-4 animate-spin" /> : <RotateCcw className="size-4" />}
                    {t('tabletop.playAgain')}
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        </Reveal>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {BOARD_GAMES.map((game, index) => (
          <Reveal key={game} delay={0.04 * index}>
            <Link to={`/board/${game}`} className="block h-full">
              <Card className="flex h-full flex-col gap-3 transition-transform hover:-translate-y-0.5">
                <div className="flex items-center gap-3">
                  <GameArt game={game} />
                  <h3 className="font-display text-lg font-semibold">{t(`tabletop.games.${game}.name`)}</h3>
                </div>
                <p className="flex-1 text-sm text-muted">{t(`tabletop.games.${game}.short`)}</p>
                <p className="text-xs text-subtle">{t(`tabletop.games.${game}.modes`)}</p>
              </Card>
            </Link>
          </Reveal>
        ))}
      </div>
    </div>
  )
}
