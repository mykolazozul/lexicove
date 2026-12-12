import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ChevronRight } from '../icons'
import { Card, Reveal } from '../ui'
import { PersonAvatar } from '../community/People'
import { matches, type MyMatch } from '../../lib/board/matches'
import { BOARD_GAMES } from '../../lib/board/session'
import { useViewer } from '../../lib/viewer'
import { GameArt } from './GameArt'

/** The board games tab of the games page: the three games and my matches still going. */
export function BoardHub() {
  const { t } = useTranslation()
  const viewer = useViewer()
  const [mine, setMine] = useState<MyMatch[]>([])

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
