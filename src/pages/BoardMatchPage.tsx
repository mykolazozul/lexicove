import { useCallback, useEffect, useRef, useState } from 'react'
import { Modal } from '../components/Modal'
import { FriendPicker } from '../components/games/PlayWithFriends'
import { Link, useNavigate, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Check, Clock, Eye, Loader2, Play, X } from '../components/icons'
import { BoardPlay, type Seat } from '../components/board/BoardPlay'
import { GameArt } from '../components/board/GameArt'
import { PersonAvatar, PersonName } from '../components/community/People'
import { Card } from '../components/ui'
import { BoardError, matches, type BoardLine, type Match } from '../lib/board/matches'
import { endBy, sideToMove, slotToMove, timeLeft, type AnyMove, type Session } from '../lib/board/session'
import { GameSocial, type Flash } from '../components/board/GameSocial'
import { seriesAfter, startRematch } from '../lib/board/rematch'
import type { ShipMove } from '../lib/board/battleship'
import { botPersona } from '../lib/board/bots'
import { jot, snap } from '../lib/board/journal'
import { recordMatch } from '../components/board/BoardLeaderboard'
import { toast } from '../stores/toast'

/** Seconds without a sign from the other player before the game is won for being left. */
const LEFT_AFTER = 120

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
  const [inviting, setInviting] = useState(false)
  const [watchPick, setWatchPick] = useState<string[]>([])
  const offset = useRef(0)
  const loading = useRef(false)
  const nudge = useRef<() => void>(() => {})
  const sendReact = useRef<(from: string, emoji: string) => void>(() => {})
  const [lines, setLines] = useState<BoardLine[]>([])
  const [flashes, setFlashes] = useState<Flash[]>([])
  const flashKey = useRef(0)
  const flash = useCallback((from: string, emoji: string) => {
    const key = ++flashKey.current
    setFlashes((list) => [...list.slice(-4), { key, from, emoji }])
    window.setTimeout(() => setFlashes((list) => list.filter((f) => f.key !== key)), 2200)
  }, [])

  const pending = useRef(0)
  // The bug journal: the last version this screen saw.
  const seen = useRef<number | null>(null)
  const sentVersion = useRef(0)
  const queue = useRef<Promise<void>>(Promise.resolve())
  const load = useCallback(async () => {
    if (loading.current) return
    loading.current = true
    try {
      const next = await matches.state(id)
      if (next) offset.current = Date.parse(next.now) - Date.now()
      if (next) {
        const was = seen.current
        if (was !== null && next.version < was) jot(id, next.game, 'warn', { why: 'server version went back', was, now: next.version, pending: pending.current })
        else if (was === null || next.version > was) jot(id, next.game, 'incoming', { was, now: next.version, pending: pending.current, kept: pending.current > 0, host: next.host === next.me, state: snap(next.state) })
        seen.current = Math.max(was ?? 0, next.version)
      }
      // An unchanged match keeps its state object, so the board doesn't play the last move again.
      // While my own moves are still on their way, what's on screen is newer than the server's copy.
      setMatch((prev) => (pending.current > 0 && prev ? prev : prev && next && prev.id === next.id && prev.version === next.version ? { ...next, state: prev.state } : next))
      if (next?.game === 'battleship' && !next.watching) setFleet(await matches.myFleet(id).catch(() => null))
      // A watcher opening the game: the invite has done its job.
      if (next?.watching) void matches.watchSeen(id).catch(() => {})
    } catch {
      setMatch(null)
    } finally {
      loading.current = false
    }
  }, [id])

  useEffect(() => {
    void load()
    const watch = matches.watch(
      id,
      () => void load(),
      (from, emoji) => flash(from, emoji),
      (line) => setLines((list) => (list.some((l) => l.id === line.id) ? list : [...list, line].slice(-60))),
    )
    nudge.current = watch.nudge
    sendReact.current = watch.react
    void matches.lines(id).then(setLines).catch(() => {})
    // A safety net for a missed change.
    const timer = setInterval(() => document.visibilityState === 'visible' && void load(), 6000)
    return () => {
      watch.stop()
      clearInterval(timer)
    }
  }, [id, load, flash])

  const now = useCallback(() => Date.now() + offset.current, [])

  // A finished game goes into my standings once (the server checks it ended and counts it once).
  const done = match?.status === 'done' && !match.watching
  useEffect(() => {
    if (done) recordMatch(id)
  }, [done, id])

  // Leaving a game nobody has moved in yet (by any way out of this page): it isn't kept as one
  // to finish, and once everyone has left it's called off.
  const latestMatch = useRef(match)
  latestMatch.current = match
  useEffect(
    () => () => {
      const m = latestMatch.current
      if (m && m.status === 'playing' && !m.watching && m.state.turns === 0) void matches.abandon(m.id).then(() => nudge.current()).catch(() => {})
    },
    [id],
  )

  // "Still here", every 20 seconds while playing (watchers don't count), even in a hidden tab.
  const playingHere = match?.status === 'playing' && !match.watching && match.state.leaveTimer !== false
  useEffect(() => {
    if (!playingHere) return
    void matches.ping(id).catch(() => {})
    const timer = setInterval(() => void matches.ping(id).catch(() => {}), 20_000)
    return () => clearInterval(timer)
  }, [playingHere, id])

  // The other player gone quiet: a countdown, then a technical win claimed by itself.
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!playingHere) return
    const timer = setInterval(() => setTick((n) => n + 1), 1000)
    return () => clearInterval(timer)
  }, [playingHere])
  const away = playingHere
    ? Math.max(0, ...match!.players.filter((p) => p.user.id !== match!.me && p.state === 'joined' && p.last_seen).map((p) => (now() - Date.parse(p.last_seen!)) / 1000))
    : 0
  const claiming = useRef(0)
  useEffect(() => {
    if (!playingHere || away < LEFT_AFTER || Date.now() - claiming.current < 5000) return
    claiming.current = Date.now()
    void matches.claim(id).then((won) => {
      if (won) {
        void load()
        nudge.current()
      }
    }).catch(() => {})
  }, [tick]) // eslint-disable-line react-hooks/exhaustive-deps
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
  // A watcher sees everything live and reacts, but moves for nobody.
  const watching = match.watching
  const bots = host && !watching ? match.slots.flatMap((slot, i) => (slot === 'bot' ? [i] : [])) : []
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
      const p = botPersona(session.level, match.slots.slice(0, i).filter((s) => s === 'bot').length, count)
      return { name: t('tabletop.botPersona', { name: p.name }), bot: true, botId: p.id }
    }
    const card = match.players.find((p) => p.user.id === slot)?.user ?? null
    return { name: card?.display_name ?? '…', card }
  })

  const endOverride = match.result === 'resigned' || match.result === 'timeout' || match.result === 'left' ? endBy(session, match.loser_slot ?? 0, match.result) : null

  // My moves go to the server one after another, each on the version the last one made: quick
  // moves in a row (several buildings) can't overtake each other and be turned away.
  async function send(next: Session) {
    if (!match) return
    if (pending.current === 0) sentVersion.current = match.version
    const version = sentVersion.current
    sentVersion.current = version + 1
    pending.current += 1
    jot(id, next.game, 'send', { version, pending: pending.current, after: snap(next) })
    setMatch((m) => (m ? { ...m, state: next, version: version + 1 } : m))
    const side = sideToMove(next)
    const left = next.clock && !next.end ? timeLeft(next, side, now()) : null
    queue.current = queue.current.then(async () => {
      try {
        await matches.move(id, version, next, slotToMove(next), Boolean(next.end), left)
        nudge.current()
      } catch (error) {
        jot(id, next.game, 'warn', { why: 'move refused by the server', version, error: error instanceof BoardError ? error.code : String(error), after: snap(next) })
        toast(errorText(error), 'error')
      } finally {
        pending.current -= 1
      }
      if (pending.current === 0) await load()
    })
    await queue.current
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
    await act(async () => {
      // Pressed by both at once, or one after the other: the server gives everyone the same match.
      navigate(`/board/match/${await startRematch(match)}`)
    })
  }


  // The score of this series of rematches, this game included once it's over.
  const series = match.status === 'done' ? seriesAfter(match) : match.state.series
  const humans = match.players.map((p) => p.user)
  const seriesText =
    series && humans.length === 2 && (series.draws > 0 || Object.keys(series.wins).length > 0)
      ? `${series.wins[match.me] ?? 0} : ${series.wins[humans.find((u) => u.id !== match.me)?.id ?? ''] ?? 0}`
      : null

  // The other player already asked for a rematch: say so, with a button to join it.
  const asker = !watching && match.status === 'done' && match.rematch_by && match.rematch_by !== match.me ? match.players.find((p) => p.user.id === match.rematch_by)?.user : null

  return (
    <>
      <GameSocial
        me={match.me}
        people={[...humans, ...match.watchers]}
        watching={watching}
        onInvite={watching || match.status === 'done' ? undefined : () => setInviting(true)}
        lines={lines}
        flashes={flashes}
        onReact={(emoji) => {
          flash(match.me, emoji)
          sendReact.current(match.me, emoji)
        }}
        onSay={async (text) => {
          try {
            await matches.say(id, text)
            return true
          } catch (error) {
            toast(errorText(error), 'error')
            return false
          }
        }}
      />
      {(watching || match.watchers.length > 0) && (
        <div className="mx-auto mb-2 flex w-fit items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs text-muted">
          <Eye className="size-4 text-accent" />
          {watching ? t('tabletop.watch.youWatch') : t('tabletop.watch.watchers', { count: match.watchers.length })}
          <span className="flex -space-x-1.5">
            {match.watchers.slice(0, 5).map((w) => (
              <PersonAvatar key={w.id} user={w} size={20} />
            ))}
          </span>
        </div>
      )}
      <Modal open={inviting} onClose={() => setInviting(false)} title={t('tabletop.watch.invite')}>
        <p className="mb-3 text-sm text-muted">{t('tabletop.watch.inviteText')}</p>
        <FriendPicker picked={watchPick} onChange={setWatchPick} max={10} exclude={[...humans.map((h) => h.id), ...match.watchers.map((w) => w.id)]} />
        <button
          type="button"
          className="btn btn-primary mt-4 w-full"
          disabled={!watchPick.length || busy}
          onClick={() =>
            void act(async () => {
              await matches.inviteWatchers(id, watchPick)
              toast(t('tabletop.watch.sent'), 'ok')
              setWatchPick([])
              setInviting(false)
            })
          }
        >
          <Eye className="size-4" />
          {watchPick.length ? t('tabletop.watch.send', { count: watchPick.length }) : t('tabletop.watch.pick')}
        </button>
      </Modal>
      {playingHere && away >= 30 && (
        <div role="status" className="mx-auto mb-2 flex w-fit items-center gap-2 rounded-full border border-coin/40 bg-coin/10 px-3 py-1.5 text-sm">
          <Clock className="size-4 text-coin" />
          {t('tabletop.away', { time: `${Math.floor(Math.max(0, LEFT_AFTER - away) / 60)}:${String(Math.ceil(Math.max(0, LEFT_AFTER - away)) % 60).padStart(2, '0')}` })}
        </div>
      )}
      {asker && (
        <div role="status" className="fixed inset-x-4 bottom-24 z-50 bg-elevated border-2 border-accent/50 shadow-[0_16px_48px_rgb(0_0_0/0.65)] mx-auto flex max-w-md items-center gap-3 rounded-card bg-elevated p-3 lg:right-6 lg:bottom-6 lg:left-auto lg:mx-0 lg:w-96">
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
      journal={match.id}
      score={seriesText ? t('tabletop.social.series') + ' ' + seriesText + (series && series.draws > 0 ? ' (' + t('tabletop.social.draws', { count: series.draws }) + ')' : '') : undefined}
      session={session}
      seats={seats}
      controls={watching ? [] : [...mine, ...bots]}
      bots={bots}
      me={mine}
      now={now}
      title={`${t(`tabletop.games.${match.game}.name`)} · ${t(`tabletop.variants.${match.variant}.name`)}`}
      onChange={(next) => void send(next)}
      onResign={watching ? undefined : () => void act(() => matches.resign(id))}
      leaveLoses={!watching && match.status === 'playing' && session.turns > 0}
      onTimeout={() => {
        // The server goes by its own clock: ask again a moment later if it isn't quite time there yet.
        const ask = (tries: number) => void matches.flag(id).then((done) => {
          if (done || tries <= 0) void load()
          else setTimeout(() => ask(tries - 1), 1500)
        })
        ask(4)
      }}
      endOverride={endOverride}
      onAgain={match.status === 'done' && !watching ? () => void rematch() : undefined}
      remote={match.game === 'battleship' && !watching ? (move) => void seaMove(move) : undefined}
      myFleet={match.game === 'battleship' ? ((session.g as { fleets: Array<number[][] | null> }).fleets[mine.length ? (session.sides[0]!.includes(mine[0]!) ? 0 : 1) : 0] ?? fleet) : undefined}
    />
    </>
  )
}
