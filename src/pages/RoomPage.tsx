import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Check, Clock, Crown, Loader2, LogOut, Play, RotateCcw, UserPlus, Users, X } from '../components/icons'
import { InviteMoreModal } from '../components/games/PlayWithFriends'
import { RaceBoard } from '../components/games/RaceBoard'
import { DuoBoard } from '../components/games/DuoBoard'
import { Confetti } from '../components/Confetti'
import { PersonName, PersonAvatar } from '../components/community/People'
import { Card } from '../components/ui'
import { cx } from '../lib/cx'
import { formatScore, gameMeta } from '../lib/games'
import { pickRoomWords, ROOM_MAX, RoomError, rooms, type Room, type RoomPlayer } from '../lib/rooms'
import { useProfile } from '../stores/profile'
import { toast } from '../stores/toast'
import { GAME_COMPONENTS } from './GamePage'
import { Emoji } from '../components/Emoji'

/**
 * A game with friends (/play/<id>): the lobby while people join, the game itself with the
 * others' scores coming in above it, then the table. Everyone plays the host's words.
 */
export function RoomPage() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [room, setRoom] = useState<Room | null | undefined>(undefined)
  const [busy, setBusy] = useState(false)
  const [played, setPlayed] = useState<number | null>(null)
  const [inviting, setInviting] = useState(false)
  const loading = useRef(false)
  // The room's words, kept as first read: every refresh of the room brings a new copy of the same
  // list, and a game handed a new list starts over (a crossword rebuilt every few seconds).
  const words = useRef<{ id: string; list: Room['words'] } | null>(null)
  if (room && words.current?.id !== room.id) words.current = { id: room.id, list: room.words }

  const load = useCallback(async () => {
    if (loading.current) return
    loading.current = true
    try {
      setRoom(await rooms.state(id))
    } catch {
      setRoom(null)
    } finally {
      loading.current = false
    }
  }, [id])

  useEffect(() => {
    void load()
    const stop = rooms.watch(id, () => void load())
    // A safety net for a missed change, and so a game whose time ran out gets settled.
    const timer = setInterval(() => document.visibilityState === 'visible' && void load(), 5000)
    return () => {
      stop()
      clearInterval(timer)
    }
  }, [id, load])

  const errorText = (error: unknown) => t(`rooms.errors.${error instanceof RoomError ? error.code : 'unknown'}`, { defaultValue: t('errors.generic') })

  async function act(action: () => Promise<unknown>) {
    setBusy(true)
    try {
      await action()
      await load()
    } catch (error) {
      toast(errorText(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  if (room === undefined) return <div className="h-64 animate-pulse rounded-card bg-surface" />
  if (room === null)
    return (
      <Card className="py-12 text-center">
        <p className="text-muted">{t('rooms.gone')}</p>
        <Link to="/games" className="btn btn-secondary mt-5">
          {t('games.all')}
        </Link>
      </Card>
    )

  const meta = gameMeta(room.game)!
  const Game = GAME_COMPONENTS[meta.id]
  const mine = room.players.find((p) => p.user.id === room.me)
  const isHost = room.host === room.me
  const joined = room.players.filter((p) => p.state === 'joined')
  const iFinished = Boolean(mine?.finished_at) || played !== null
  const ranked = rank(room.players.filter((p) => p.score !== null), meta.better === 'lower')

  async function finish(score: number) {
    setPlayed(score)
    await act(() => rooms.finish(room!.id, score))
  }

  async function again() {
    const friends = joined.map((p) => p.user.id).filter((uid) => uid !== room!.me)
    await act(async () => {
      const next = await rooms.create(meta.id, pickRoomWords(meta, room!.words, room!.words.length), friends, room!.mode)
      navigate(`/play/${next}`)
    })
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-3">
        <span className="text-2xl" aria-hidden="true">
          <Emoji e={room.mode === 'race' ? '⚡' : meta.emoji} />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-xl font-semibold">{room.mode === 'race' ? t('rooms.race.title') : t(`games.items.${meta.id}.name`)}</h1>
          <p className="text-sm text-muted">
            {t('rooms.subtitle', { count: joined.length })} · {t(`rooms.modes.${room.mode}`)}
          </p>
        </div>
        {(room.status === 'lobby' || (room.status === 'playing' && !iFinished)) && (
          <button
            type="button"
            className="btn btn-ghost h-9 px-3 text-sm"
            disabled={busy}
            onClick={() => void act(() => rooms.leave(room.id)).then(() => navigate('/games'))}
          >
            <LogOut className="size-4" />
            {isHost && room.status === 'lobby' ? t('rooms.cancel') : t('rooms.leave')}
          </button>
        )}
      </div>

      {room.status === 'lobby' && (
        <Card glow className="flex flex-col gap-5">
          <ul className="flex flex-col gap-2">
            {room.players.map((player) => (
              <li key={player.user.id} className="flex items-center gap-3 rounded-control border border-line px-3 py-2.5">
                <PersonAvatar user={player.user} size={36} />
                <span className="min-w-0 flex-1">
                  <PersonName user={player.user} />
                </span>
                {player.user.id === room.host && <Crown className="size-4 text-coin" aria-label={t('rooms.host')} />}
                <StateBadge player={player} />
              </li>
            ))}
          </ul>
          {mine?.state === 'invited' ? (
            <div className="flex gap-2">
              <button type="button" className="btn btn-primary flex-1" disabled={busy} onClick={() => void act(() => rooms.respond(room.id, true))}>
                <Check className="size-4" />
                {t('rooms.join')}
              </button>
              <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void act(() => rooms.respond(room.id, false)).then(() => navigate('/games'))}>
                <X className="size-4" />
                {t('rooms.decline')}
              </button>
            </div>
          ) : isHost ? (
            <div className="flex flex-col items-center gap-2 text-center">
              {room.players.filter((p) => p.state === 'joined' || p.state === 'invited').length < ROOM_MAX && (
                <button type="button" className="btn btn-secondary mb-1" onClick={() => setInviting(true)}>
                  <UserPlus className="size-4" />
                  {t('rooms.inviteMore')}
                </button>
              )}
              <button type="button" className="btn btn-primary h-12 px-6" disabled={busy || joined.length < 2} onClick={() => void act(() => rooms.start(room.id))}>
                <Play className="size-5" />
                {t('rooms.start')}
              </button>
              <p className="text-xs text-subtle">{joined.length < 2 ? t('rooms.waitingFriends') : t('rooms.startHint')}</p>
            </div>
          ) : (
            <p className="flex items-center justify-center gap-2 text-sm text-muted">
              <Loader2 className="size-4 animate-spin" />
              {t('rooms.waitingHost')}
            </p>
          )}
          <p className="text-center text-xs text-subtle">
            {room.mode === 'race' ? t('rooms.race.rules', { count: Math.min(10, room.words.length) }) : room.mode === 'duo' ? t('rooms.duo.rules') : room.mode === 'coop' ? t(meta.better === 'lower' ? 'rooms.coopRulesTime' : 'rooms.coopRules', { count: room.words.length, goal: formatScore(meta, room.coop_goal * (meta.better === 'lower' ? 1 : Math.max(joined.length, 1)), t) }) : t('rooms.rules', { count: room.words.length })}
          </p>
          <InviteMoreModal open={inviting} onClose={() => setInviting(false)} roomId={room.id} inRoom={room.players.filter((p) => p.state === 'joined' || p.state === 'invited').map((p) => p.user.id)} />
        </Card>
      )}

      {room.status === 'playing' && mine?.state === 'joined' && room.mode === 'race' && <RaceBoard room={room} />}
      {room.status === 'playing' && mine?.state === 'joined' && room.mode === 'duo' && <DuoBoard room={room} />}

      {room.status === 'playing' && mine?.state === 'joined' && room.mode !== 'race' && room.mode !== 'duo' && (
        <>
          {room.mode === 'coop' && <TeamGoal room={room} meta={meta} />}
          <Scoreboard room={room} meta={meta} />
          {!iFinished ? (
            <Suspense fallback={<Loader2 className="mx-auto size-8 animate-spin text-accent" />}>
              <Game words={words.current?.list ?? room.words} onFinish={(score) => void finish(score)} />
            </Suspense>
          ) : (
            <Card className="flex flex-col items-center gap-2 py-8 text-center">
              <span className="font-display text-3xl font-semibold">{formatScore(meta, played ?? mine.score ?? 0, t)}</span>
              <p className="flex items-center gap-2 text-sm text-muted">
                <Loader2 className="size-4 animate-spin" />
                {t('rooms.waitingOthers')}
              </p>
            </Card>
          )}
        </>
      )}

      {room.status === 'playing' && mine?.state !== 'joined' && (
        <Card className="py-10 text-center text-muted">{t('rooms.started')}</Card>
      )}

      {room.status === 'done' && (
        <Card glow className="flex flex-col gap-4">
          {(room.mode === 'coop' || room.mode === 'duo' ? room.coop_won : room.winner === room.me) && <Confetti />}
          <h2 className="text-center font-display text-2xl font-semibold">
            {room.mode === 'coop' || room.mode === 'duo'
              ? t(room.coop_won ? 'rooms.coopWon' : 'rooms.coopLost')
              : room.winner === room.me
                ? t('rooms.youWon')
                : room.winner
                  ? t('rooms.won', { name: room.players.find((p) => p.user.id === room.winner)?.user.display_name })
                  : t('rooms.over')}
          </h2>
          {room.mode === 'coop' && <TeamGoal room={room} meta={meta} />}
          {(room.mode === 'coop' || room.mode === 'duo' ? room.coop_won : room.winner === room.me) && <p className="text-center text-sm font-semibold text-coin">+10 <Emoji e="🪙" /></p>}
          <ol className="flex flex-col gap-2">
            {ranked.map(({ player, place }) => (
              <li
                key={player.user.id}
                className={cx('flex items-center gap-3 rounded-control border px-3 py-2.5', place === 1 ? 'border-coin/50 bg-coin/8' : 'border-line')}
              >
                <span className="w-7 text-center font-display text-lg font-semibold tabular-nums">{place <= 3 ? <Emoji e={['🥇', '🥈', '🥉'][place - 1]} /> : place}</span>
                <PersonAvatar user={player.user} size={32} />
                <span className="min-w-0 flex-1">
                  <PersonName user={player.user} />
                </span>
                <span className="font-display font-semibold tabular-nums">{formatScore(meta, player.score ?? 0, t)}</span>
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap justify-center gap-2">
            {isHost && joined.length >= 2 && (
              <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void again()}>
                <RotateCcw className="size-4" />
                {t('rooms.again')}
              </button>
            )}
            <Link to="/games" className="btn btn-secondary">
              {t('games.all')}
            </Link>
          </div>
        </Card>
      )}

      {room.status === 'cancelled' && <Card className="py-10 text-center text-muted">{t('rooms.cancelled')}</Card>}
    </div>
  )
}

function rank(players: RoomPlayer[], lower: boolean) {
  const sorted = [...players].sort((a, b) => (lower ? a.score! - b.score! : b.score! - a.score!) || Date.parse(a.finished_at ?? '') - Date.parse(b.finished_at ?? ''))
  return sorted.map((player, i) => ({ player, place: i + 1 }))
}

function StateBadge({ player }: { player: RoomPlayer }) {
  const { t } = useTranslation()
  const tone =
    player.state === 'joined' ? 'bg-success/12 text-success' : player.state === 'invited' ? 'bg-surface text-muted' : 'bg-danger/10 text-danger'
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold', tone)}>
      {player.state === 'invited' && <Clock className="size-3" />}
      {t(`rooms.states.${player.state}`)}
    </span>
  )
}

/** Co-op: the team's score against the goal, filling as players finish. */
function TeamGoal({ room, meta }: { room: Room; meta: NonNullable<ReturnType<typeof gameMeta>> }) {
  const { t } = useTranslation()
  const finished = room.players.filter((p) => p.state === 'joined' && p.score !== null)
  const lower = meta.better === 'lower'
  const players = Math.max(room.players.filter((p) => p.state === 'joined').length, 1)
  const goal = room.status === 'done' && room.coop_goal ? room.coop_goal : room.coop_goal * (lower ? 1 : players)
  const team = room.coop_score ?? (lower ? (finished.length ? finished.reduce((a, p) => a + (p.score ?? 0), 0) / finished.length : 0) : finished.reduce((a, p) => a + (p.score ?? 0), 0))
  const share = lower ? (team > 0 ? Math.min(1, goal / team) : 0) : Math.min(1, team / Math.max(goal, 1))
  return (
    <div className="rounded-control border border-line bg-surface p-3" aria-live="polite">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <Users className="size-4 text-accent" />
          {t(lower ? 'rooms.teamTime' : 'rooms.teamScore')}
        </span>
        <span className="font-display font-semibold tabular-nums">
          {formatScore(meta, Math.round(team), t)} / {formatScore(meta, goal, t)}
        </span>
      </div>
      <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-line">
        <div className={cx('h-full rounded-full transition-[width] duration-(--dur-screen) ease-(--ease-emphasized)', share >= 1 ? 'bg-success' : 'bg-gradient-accent')} style={{ width: `${share * 100}%` }} />
      </div>
    </div>
  )
}

/** Who has finished and with what, while I'm still playing. */
function Scoreboard({ room, meta }: { room: Room; meta: NonNullable<ReturnType<typeof gameMeta>> }) {
  const { t } = useTranslation()
  const me = useProfile((s) => s.profile?.id)
  const others = room.players.filter((p) => p.state === 'joined' && p.user.id !== me)
  return (
    <div className="flex flex-wrap gap-2" aria-live="polite">
      {others.map((player) => (
        <span key={player.user.id} className="inline-flex items-center gap-2 rounded-full border border-line bg-surface py-1 pr-3 pl-1 text-sm">
          <PersonAvatar user={player.user} size={24} />
          <span className="max-w-32 truncate font-semibold">{player.user.display_name}</span>
          {player.finished_at ? (
            <span className="font-semibold text-success tabular-nums">{formatScore(meta, player.score ?? 0, t)}</span>
          ) : (
            <span className="inline-flex items-center gap-1 text-muted">
              <Loader2 className="size-3 animate-spin" />
              {t('rooms.playing')}
            </span>
          )}
        </span>
      ))}
    </div>
  )
}
