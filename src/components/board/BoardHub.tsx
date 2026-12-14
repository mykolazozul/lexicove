import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ArrowRight, ChevronRight, Loader2, RotateCcw, X } from '../icons'
import { confirmDialog } from '../Confirm'
import { Card, Reveal } from '../ui'
import { PersonAvatar } from '../community/People'
import { cx } from '../../lib/cx'
import { BoardError, matches, type MyMatch } from '../../lib/board/matches'
import { startRematch } from '../../lib/board/rematch'
import { toast } from '../../stores/toast'
import { BOARD_GAMES } from '../../lib/board/session'
import { useViewer } from '../../lib/viewer'
import { GameArt } from './GameArt'
import { BotAvatar, BotFaces, botNames } from './BotAvatar'
import { localRecent, openGame, playLocalAgain, savedKey, setOpenGame, type LocalRecent } from '../../lib/board/local'
import { deleteCloud, listCloud, type CloudSave } from '../../lib/board/cloud'

/**
 * The board games tab of the games page: a short heading, the games themselves (the main thing),
 * then two small columns, the games going on and the recent ones to play again.
 */
export function BoardHub() {
  const { t } = useTranslation()
  const viewer = useViewer()
  const navigate = useNavigate()
  const [all, setAll] = useState<MyMatch[]>([])
  const [busy, setBusy] = useState<string | null>(null)
  const mine = all.filter((m) => m.status !== 'done')
  // Finished lately, a few at most: the same game with the same people shows once.
  const online = all
    .filter((m) => m.status === 'done')
    .filter((m, i, list) => list.findIndex((o) => o.game === m.game && o.others.map((p) => p.id).join() === m.others.map((p) => p.id).join()) === i)
  // Games against bots on this device go in the same list, newest first.
  const [local] = useState<LocalRecent[]>(() => localRecent())
  const recent: Array<{ at: number; online?: MyMatch; local?: LocalRecent }> = [
    ...online.map((m) => ({ at: Date.parse(m.updated_at), online: m })),
    ...local.map((r) => ({ at: r.at, local: r })),
  ]
    .sort((a, b) => b.at - a.at)
    .slice(0, 4)

  // Games against bots kept in the account: they can go on here, whichever device started them.
  const [saves, setSaves] = useState<CloudSave[]>([])
  useEffect(() => {
    if (viewer.isGuest) return
    void matches.mine().then(setAll).catch(() => {})
    void listCloud().then((list) => setSaves(list.filter((x) => !x.state.session.end))).catch(() => {})
  }, [viewer.isGuest])

  /** A game against bots I don't want to finish: asked first, then gone from here and every device. */
  async function dropSave(x: CloudSave) {
    const name = t(`tabletop.games.${x.game}.name`)
    if (!(await confirmDialog({ title: t('tabletop.endSave.title', { name }), text: t('tabletop.endSave.text'), confirm: t('tabletop.endSave.confirm'), tone: 'danger' }))) return
    setBusy(`save-${x.game}`)
    try {
      await deleteCloud(x.game)
      localStorage.removeItem(savedKey(x.game))
      if (openGame() === x.game) setOpenGame(null)
      setSaves((list) => list.filter((y) => y.game !== x.game))
    } catch {
      toast(t('errors.generic'), 'error')
    }
    setBusy(null)
  }

  /** An online game: a waiting one is called off, one under way is resigned (the others win). */
  async function dropMatch(m: MyMatch) {
    const lobby = m.status === 'lobby'
    const name = t(`tabletop.games.${m.game}.name`)
    const ok = await confirmDialog(
      lobby
        ? { title: t('tabletop.endMatch.lobbyTitle', { name }), text: t('tabletop.endMatch.lobbyText'), confirm: t('tabletop.endMatch.lobbyConfirm'), tone: 'danger' }
        : { title: t('tabletop.endMatch.title', { name }), text: t('tabletop.endMatch.text'), confirm: t('tabletop.resign'), tone: 'danger' },
    )
    if (!ok) return
    setBusy(m.id)
    try {
      await matches.resign(m.id)
      setAll((list) => list.filter((y) => y.id !== m.id))
    } catch (error) {
      toast(t(`tabletop.errors.${error instanceof BoardError ? error.code : 'unknown'}`, { defaultValue: t('errors.generic') }), 'error')
    }
    setBusy(null)
  }

  /** The little cross at the end of a row in "My games". */
  const endButton = (label: string, onClick: () => void, id: string) => (
    <button
      type="button"
      onClick={onClick}
      disabled={busy !== null}
      aria-label={label}
      title={label}
      className="grid size-8 shrink-0 place-items-center rounded-full text-subtle transition-colors hover:bg-danger/10 hover:text-danger disabled:opacity-40"
    >
      {busy === id ? <Loader2 className="size-4 animate-spin" /> : <X className="size-4" />}
    </button>
  )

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

  const row = (m: MyMatch, action: ReactNode) => (
    <div className="flex items-center gap-3">
      <span className="shrink-0 scale-[0.72] -m-2">
        <GameArt game={m.game} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{t(`tabletop.games.${m.game}.name`)}</span>
        <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted">
          <span className="truncate">{t(`tabletop.variants.${m.variant}.name`)}</span>
          {(m.others.length > 0 || (m.bots ?? 0) > 0) && <span aria-hidden="true">·</span>}
          {m.others.slice(0, 2).map((o) => (
            <PersonAvatar key={o.id} user={o} size={16} />
          ))}
          <BotFaces count={m.bots ?? 0} level={m.level ?? 'normal'} />
          <span className="truncate">{[...m.others.map((o) => o.display_name), ...botNames(m.bots ?? 0, m.level ?? 'normal', t)].join(', ')}</span>
        </span>
      </span>
      {action}
    </div>
  )

  // A game against bots on this device: their faces and names, how it went, and the same again.
  const localRow = (r: LocalRecent) => {
    const bots = r.seats.filter((seat) => seat.botId)
    return (
      <div className="flex items-center gap-3">
        <span className="-m-2 shrink-0 scale-[0.72]">
          <GameArt game={r.game} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 text-sm font-semibold">
            <span className="truncate">{t(`tabletop.games.${r.game}.name`)}</span>
            <span className={cx('shrink-0 rounded-full px-1.5 text-[0.65rem] font-bold uppercase', r.result === 'won' ? 'bg-success/15 text-success' : r.result === 'lost' ? 'bg-danger/15 text-danger' : 'bg-surface text-muted')}>{t(`tabletop.result.${r.result}`)}</span>
          </span>
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted">
            <span className="truncate">{t(`tabletop.variants.${r.variant}.name`)}</span>
            <span aria-hidden="true">·</span>
            <span className="flex -space-x-1">
              {bots.map((seat, i) => (
                <BotAvatar key={i} id={seat.botId!} size={16} />
              ))}
            </span>
            <span className="truncate">{bots.map((seat) => seat.name).join(', ')}</span>
          </span>
        </span>
        <button type="button" className="btn btn-secondary h-8 shrink-0 px-2.5 text-xs min-[460px]:px-3" onClick={() => navigate(playLocalAgain(r))} aria-label={t('tabletop.playAgain')}>
          <RotateCcw className="size-3.5" />
          <span className="hidden min-[460px]:inline">{t('tabletop.playAgain')}</span>
        </button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <Reveal>
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-2xl font-semibold">{t('tabletop.hub.title')}</h2>
          <p className="text-sm text-muted">{t('tabletop.hub.text')}</p>
        </div>
      </Reveal>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {BOARD_GAMES.map((game, index) => (
          <Reveal key={game} delay={0.03 * index}>
            <Link to={`/board/${game}`} className="group block h-full">
              <Card className="flex h-full flex-col gap-4 transition-[transform,border-color] duration-300 group-hover:-translate-y-0.5 group-hover:border-accent/40">
                <div className="flex items-center gap-4">
                  <GameArt game={game} size="lg" />
                  <div className="min-w-0">
                    <h3 className="font-display text-xl font-semibold">{t(`tabletop.games.${game}.name`)}</h3>
                    <p className="mt-0.5 line-clamp-3 text-sm text-muted">{t(`tabletop.games.${game}.short`)}</p>
                  </div>
                </div>
                <ul className="mt-auto flex flex-wrap gap-1.5" aria-label={t('tabletop.hub.modes')}>
                  {t(`tabletop.games.${game}.modes`)
                    .split(' · ')
                    .map((mode) => (
                      <li key={mode} className="rounded-full bg-surface px-2.5 py-1 text-xs text-muted">
                        {mode}
                      </li>
                    ))}
                </ul>
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent">
                  {t('tabletop.hub.play')}
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Card>
            </Link>
          </Reveal>
        ))}
      </div>

      {(mine.length > 0 || saves.length > 0 || recent.length > 0) && (
        <div className={cx('grid grid-cols-1 gap-4 [&>*]:min-w-0', (mine.length > 0 || saves.length > 0) && recent.length > 0 && 'lg:grid-cols-2')}>
          {(mine.length > 0 || saves.length > 0) && (
            <Reveal>
              <Card className="flex h-full flex-col gap-3">
                <h3 className="text-sm font-semibold tracking-wide text-subtle uppercase">{t('tabletop.myMatches')}</h3>
                <ul className="flex flex-col divide-y divide-line">
                  {saves.map((x) => (
                    <li key={`save-${x.game}`} className="flex items-center gap-1 py-2 first:pt-0 last:pb-0">
                      <Link to={`/board/${x.game}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-control hover:bg-surface/60">
                        <span className="-m-2 shrink-0 scale-[0.72]">
                          <GameArt game={x.game} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{t(`tabletop.games.${x.game}.name`)}</span>
                          <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted">
                            <span className="truncate">{t(`tabletop.variants.${x.state.session.variant}.name`)}</span>
                            <span aria-hidden="true">·</span>
                            <span className="flex -space-x-1">
                              {x.state.seats.filter((seat) => seat.botId).map((seat, i) => (
                                <BotAvatar key={i} id={seat.botId!} size={16} />
                              ))}
                            </span>
                          </span>
                        </span>
                        <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-on-accent">{t('tabletop.setup.resumeButton')}</span>
                        <ChevronRight className="size-4 shrink-0 text-subtle" />
                      </Link>
                      {endButton(t('tabletop.endSave.button'), () => void dropSave(x), `save-${x.game}`)}
                    </li>
                  ))}
                  {mine.map((m) => (
                    <li key={m.id} className="flex items-center gap-1 py-2 first:pt-0 last:pb-0">
                      <Link to={`/board/match/${m.id}`} className="block min-w-0 flex-1 rounded-control hover:bg-surface/60">
                        {row(
                          m,
                          <span className="flex shrink-0 items-center gap-1.5">
                            {m.status === 'lobby' ? (
                              <span className="rounded-full bg-surface px-2 py-0.5 text-xs text-muted">{t('tabletop.waitingShort')}</span>
                            ) : m.my_turn ? (
                              <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-on-accent">{t('tabletop.yourTurnShort')}</span>
                            ) : null}
                            <ChevronRight className="size-4 text-subtle" />
                          </span>,
                        )}
                      </Link>
                      {endButton(t(m.status === 'lobby' ? 'tabletop.endMatch.lobbyConfirm' : 'tabletop.endMatch.button'), () => void dropMatch(m), m.id)}
                    </li>
                  ))}
                </ul>
              </Card>
            </Reveal>
          )}
          {recent.length > 0 && (
            <Reveal>
              <Card className="flex h-full flex-col gap-3">
                <h3 className="text-sm font-semibold tracking-wide text-subtle uppercase">{t('tabletop.recent')}</h3>
                <ul className="flex flex-col divide-y divide-line">
                  {recent.map(({ online: m, local: r, at }) => (
                    <li key={m ? m.id : `local-${at}`} className="py-2 first:pt-0 last:pb-0">
                      {m
                        ? row(
                            m,
                            <button type="button" className="btn btn-secondary h-8 shrink-0 px-2.5 text-xs min-[460px]:px-3" disabled={busy !== null} onClick={() => void again(m.id)} aria-label={t('tabletop.playAgain')}>
                              {busy === m.id ? <Loader2 className="size-3.5 animate-spin" /> : <RotateCcw className="size-3.5" />}
                              <span className="hidden min-[460px]:inline">{t('tabletop.playAgain')}</span>
                            </button>,
                          )
                        : r && localRow(r)}
                    </li>
                  ))}
                </ul>
              </Card>
            </Reveal>
          )}
        </div>
      )}
    </div>
  )
}
