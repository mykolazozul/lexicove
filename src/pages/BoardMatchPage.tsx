import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Check, Clock, Loader2, Play, X } from '../components/icons'
import { BoardPlay, type Seat } from '../components/board/BoardPlay'
import { GameArt } from '../components/board/GameArt'
import { PersonAvatar, PersonName } from '../components/community/People'
import { Card } from '../components/ui'
import { BoardError, matches, type Match } from '../lib/board/matches'
import { endBy, newSession, sideToMove, slotToMove, timeLeft, type AnyMove, type Session } from '../lib/board/session'
import type { ShipMove } from '../lib/board/battleship'
import { toast } from '../stores/toast'

/**
 * A board game with friends (/board/match/:id): the lobby until everyone has said yes, then the
 * game, every move going to the others at once. The host's screen plays the bot's moves.
 */
export function BoardMatchPage() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [match, setMatch] = useState<Match | null | undefined>(undefined)
  const [busy, setBusy] = useState(false)
  const [fleet, setFleet] = useState<number[][] | null>(null)
  const offset = useRef(0)
  const loading = useRef(false)
  const nudge = useRef<() => void>(() => {})

  const load = useCallback(async () => {
    if (loading.current) return
    loading.current = true
    try {
      const next = await matches.state(id)
      if (next) offset.current = Date.parse(next.now) - Date.now()
      setMatch(next)
      if (next?.game === 'battleship') setFleet(await matches.myFleet(id).catch(() => null))
    } catch {
      setMatch(null)
    } finally {
      loading.current = false
    }
  }, [id])

  useEffect(() => {
    void load()
    const watch = matches.watch(id, () => void load())
    nudge.current = watch.nudge
    // A safety net for a missed change.
    const timer = setInterval(() => document.visibilityState === 'visible' && void load(), 6000)
    return () => {
      watch.stop()
      clearInterval(timer)
    }
  }, [id, load])

  const now = useCallback(() => Date.now() + offset.current, [])
  const errorText = (error: unknown) => t(`tabletop.errors.${error instanceof BoardError ? error.code : 'unknown'}`, { defaultValue: t('errors.generic') })

  if (match === undefined) return <div className="mx-auto h-96 w-full max-w-3xl animate-pulse rounded-card bg-surface" />
  if (match === null)
    return (
      <Card className="mx-auto max-w-md py-12 text-center">
        <p className="text-muted">{t('tabletop.gone')}</p>
        <Link to="/games?tab=board" className="btn btn-secondary mt-5">
          {t('tabletop.allGames')}
        </Link>
      </Card>
    )

  const session = match.state
  const mine = match.slots.flatMap((slot, i) => (slot === match.me ? [i] : []))
  const host = match.host === match.me
  const bots = host ? match.slots.flatMap((slot, i) => (slot === 'bot' ? [i] : [])) : []
  const myState = match.players.find((p) => p.user.id === match.me)?.state

  async function act(action: () => Promise<unknown>) {
    setBusy(true)
    try {
      await action()
      await load()
      nudge.current()
    } catch (error) {
      toast(errorText(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  if (match.status === 'lobby' || match.status === 'cancelled') {
    return (
      <div className="mx-auto flex w-full max-w-lg flex-col gap-4">
        <Card className="flex flex-col items-center gap-4 py-8 text-center">
          <GameArt game={match.game} size="lg" />
          <h1 className="font-display text-2xl font-semibold">
            {t(`tabletop.games.${match.game}.name`)} · {t(`tabletop.variants.${match.variant}.name`)}
          </h1>
          <p className="text-sm text-muted">{match.status === 'cancelled' ? t('tabletop.cancelled') : t('tabletop.lobby')}</p>
          <ul className="flex w-full flex-col gap-2 text-left">
            {match.players.map((p) => (
              <li key={p.user.id} className="flex items-center gap-3 rounded-control border border-line px-3 py-2">
                <PersonAvatar user={p.user} size={32} />
                <span className="min-w-0 flex-1">
                  <PersonName user={p.user} />
                </span>
                {p.state === 'joined' ? <Check className="size-4 text-success" /> : p.state === 'invited' ? <Clock className="size-4 text-muted" /> : <X className="size-4 text-danger" />}
              </li>
            ))}
          </ul>
          {match.status === 'lobby' && myState === 'invited' && (
            <div className="flex gap-2">
              <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void act(() => matches.respond(id, true))}>
                <Play className="size-4" />
                {t('tabletop.join')}
              </button>
              <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void act(() => matches.respond(id, false))}>
                {t('tabletop.decline')}
              </button>
            </div>
          )}
          {match.status === 'lobby' && myState === 'joined' && (
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void act(() => matches.resign(id))}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : <X className="size-4" />}
              {t('tabletop.cancel')}
            </button>
          )}
          {match.status === 'cancelled' && (
            <Link to={`/board/${match.game}`} className="btn btn-primary">
              {t('tabletop.newGame')}
            </Link>
          )}
        </Card>
      </div>
    )
  }

  const seats: Seat[] = match.slots.map((slot, i) => {
    if (slot === 'bot') {
      const count = match.slots.filter((s) => s === 'bot').length
      return { name: count > 1 ? t('tabletop.botN', { n: match.slots.slice(0, i + 1).filter((s) => s === 'bot').length }) : t('tabletop.botName', { level: t(`tabletop.levels.${session.level}`) }), bot: true }
    }
    const card = match.players.find((p) => p.user.id === slot)?.user ?? null
    return { name: card?.display_name ?? '…', card }
  })

  const endOverride = match.result === 'resigned' || match.result === 'timeout' ? endBy(session, match.loser_slot ?? 0, match.result) : null

  async function send(next: Session) {
    if (!match) return
    const version = match.version
    setMatch({ ...match, state: next, version: version + 1 })
    const side = sideToMove(next)
    const left = next.clock && !next.end ? timeLeft(next, side, now()) : null
    try {
      await matches.move(id, version, next, slotToMove(next), Boolean(next.end), left)
      nudge.current()
    } catch (error) {
      toast(errorText(error), 'error')
    }
    await load()
  }

  /** Sea battle: the move goes to the server, which knows the other fleet. */
  async function seaMove(move: AnyMove) {
    const m = move as ShipMove
    try {
      if (m.kind === 'place') {
        await matches.seaPlace(id, m.ships)
        setFleet(m.ships)
      } else await matches.seaFire(id, m.kind, m.kind === 'double' ? null : m.cell)
      nudge.current()
    } catch (error) {
      toast(errorText(error), 'error')
    }
    await load()
  }

  async function rematch() {
    if (!match) return
    const s = match.state
    const again = newSession({ game: s.game, variant: s.variant, level: s.level, slots: s.slots, sides: s.sides, clock: s.clock ? { base: s.clock.base / 60_000, inc: s.clock.inc / 1000 } : null, pairs: (s.g as { pairs?: boolean }).pairs })
    await act(async () => {
      // Pressed by both at once, or one after the other: the server gives everyone the same match.
      const next = await matches.rematch(match.id, again, slotToMove(again))
      navigate(`/board/match/${next}`)
    })
  }

  // The other player already asked for a rematch: say so, with a button to join it.
  const asker = match.status === 'done' && match.rematch_by && match.rematch_by !== match.me ? match.players.find((p) => p.user.id === match.rematch_by)?.user : null

  return (
    <>
      {asker && (
        <div role="status" className="glass ring-gradient fixed inset-x-4 bottom-24 z-40 mx-auto flex max-w-md items-center gap-3 rounded-card bg-elevated p-3 lg:right-6 lg:bottom-6 lg:left-auto lg:mx-0 lg:w-96">
          <PersonAvatar user={asker} size={36} />
          <p className="min-w-0 flex-1 text-sm font-semibold">{t('tabletop.rematchAsked', { name: asker.display_name })}</p>
          <button type="button" className="btn btn-primary h-9 px-4 text-sm" disabled={busy} onClick={() => void rematch()}>
            <Play className="size-4" />
            {t('tabletop.join')}
          </button>
        </div>
      )}
    <BoardPlay
      key={match.id}
      session={session}
      seats={seats}
      controls={[...mine, ...bots]}
      bots={bots}
      me={mine}
      now={now}
      title={`${t(`tabletop.games.${match.game}.name`)} · ${t(`tabletop.variants.${match.variant}.name`)}`}
      onChange={(next) => void send(next)}
      onResign={() => void act(() => matches.resign(id))}
      onTimeout={() => {
        // The server goes by its own clock: ask again a moment later if it isn't quite time there yet.
        const ask = (tries: number) => void matches.flag(id).then((done) => {
          if (done || tries <= 0) void load()
          else setTimeout(() => ask(tries - 1), 1500)
        })
        ask(4)
      }}
      endOverride={endOverride}
      onAgain={match.status === 'done' ? () => void rematch() : undefined}
      remote={match.game === 'battleship' ? (move) => void seaMove(move) : undefined}
      myFleet={match.game === 'battleship' ? ((session.g as { fleets: Array<number[][] | null> }).fleets[mine.length ? (session.sides[0]!.includes(mine[0]!) ? 0 : 1) : 0] ?? fleet) : undefined}
    />
    </>
  )
}
