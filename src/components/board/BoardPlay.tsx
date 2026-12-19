import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowLeft, Bot, Clock, Flag, Info, Palette, RotateCcw } from '../icons'
import { Modal } from '../Modal'
import { FULLSCREEN_BOX, FullscreenButton, useFullscreen } from '../Fullscreen'
import { Confetti } from '../Confetti'
import { Emoji } from '../Emoji'
import { confirmDialog } from '../Confirm'
import { Avatar, Switch } from '../ui'
import { PersonAvatar } from '../community/People'
import { cx } from '../../lib/cx'
import type { PublicCard } from '../../lib/community'
import type { ChessMove, ChessState } from '../../lib/board/chess'
import type { CheckersMove, CheckersState } from '../../lib/board/checkers'
import type { DominoMove, DominoState } from '../../lib/board/dominoes'
import type { TttState } from '../../lib/board/tictactoe'
import type { BgMove, BgState } from '../../lib/board/backgammon'
import type { Fleet, ShipMove, ShipState } from '../../lib/board/battleship'
import { BOARD_THEMES, squareBg, CHESS_SETS, DISC_COLORS, MARKS, PAPERS, SEAS, TABLES, TILE_SKINS, knock, useBoardLook, type BoardTheme, type DiscColor, type Marks, type Paper, type Sea, type TableTheme, type TileSkin } from '../../lib/board/look'
import { jot, snap } from '../../lib/board/journal'
import { apply, botMove, endBy, sideToMove, slotToMove, timeLeft, type AnyMove, type End, type Session } from '../../lib/board/session'
import { ChessView } from './ChessView'
import { CheckersView } from './CheckersView'
import { DominoView } from './DominoView'
import { TttView, Mark } from './TttView'
import { BackgammonView } from './BackgammonView'
import { BattleshipView } from './BattleshipView'
import { BotAvatar } from './BotAvatar'
import { TownView } from './TownView'
import { ChameleonView } from './ChameleonView'
import { PoolBall, PoolView } from './PoolView'
import type { PoolMove, PoolState } from '../../lib/board/pool'
import type { ChamMove, ChamState } from '../../lib/board/chameleon'
import { TownSummary } from './TownPanels'
import { TownGuide } from './TownGuide'
import { LOOKS as TOWN_LOOKS, TOWN_THEMES } from './TownThemes'
import { townCompat, worth, type TownMove, type TownState } from '../../lib/board/town'
import { recordTown } from './TownLeaderboard'
import { recordBotGame, recordMatch } from './BoardLeaderboard'
import { useBotTalk } from './useBotTalk'
import { boardReward, type BoardReward } from '../../lib/board/reward'
import { CoinFlight } from '../CoinFlight'
import { useProfile } from '../../stores/profile'
import { ChessPiece, Disc, DominoTile } from './Pieces'

export type Seat = { name: string; card?: PublicCard | null; bot?: boolean; /** The bot persona (BOT_PERSONAS), for its face. */ botId?: string; avatarUrl?: string | null }

/** 3:05, or 0:09.4 in the last ten seconds. */
function clockText(ms: number): string {
  if (!Number.isFinite(ms)) return ''
  const left = Math.max(0, ms)
  if (left < 10_000) return `0:0${(left / 1000).toFixed(1)}`
  const total = Math.ceil(left / 1000)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

/**
 * A board game in progress, whoever plays it: the board, the players with their clocks, the bot
 * thinking, and the end. `controls` are the slots this screen moves for (me, friends on this
 * device, and the bots it runs); everything else arrives from outside (a friend online).
 */
export function BoardPlay({
  session,
  seats,
  controls,
  bots,
  me,
  onChange,
  onResign,
  onAgain,
  onTimeout,
  endOverride,
  now: nowOf = Date.now,
  title,
  score,
  remote,
  myFleet,
  leaveLoses = false,
  rewardable = false,
  journal,
}: {
  session: Session
  seats: Seat[]
  controls: number[]
  bots: number[]
  me: number[]
  onChange: (next: Session) => void
  onResign?: () => void
  onAgain?: () => void
  onTimeout?: () => void
  endOverride?: End | null
  now?: () => number
  title: string
  /** The score of a series of rematches, shown under the game name. */
  score?: string
  /** Online sea battle: moves go to the server, which knows the other fleet. */
  remote?: (move: AnyMove) => void
  /** Online sea battle: my own fleet, which the shared state doesn't carry. */
  myFleet?: Fleet | null
  /** Online: leaving a game in progress (and saying yes) is a resignation, a loss. */
  leaveLoses?: boolean
  /** A game against bots on this device: winning it earns a few coins. */
  rewardable?: boolean
  /** The online match's id, for the bug journal (a game on this device writes 'local'). */
  journal?: string
}) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [looking, setLooking] = useState(false)
  // The whole game on the whole screen.
  const box = useRef<HTMLDivElement>(null)
  const full = useFullscreen(box)
  const [reading, setReading] = useState(false)
  const [tick, setTick] = useState(() => nowOf())
  const [shown, setShown] = useState<number | null>(null)
  const prev = useRef<Session | null>(null)
  const selfMoved = useRef(false)
  const current = useRef(session)
  if (current.current !== session) {
    prev.current = current.current
    current.current = session
  }
  const end = endOverride ?? session.end
  const turnSlot = slotToMove(session)
  const side = sideToMove(session)
  const myTurn = !end && controls.includes(turnSlot) && !bots.includes(turnSlot)
  // One bot talks (the first), when someone here plays against it.
  // A bot on the other side, if there is one (a bot teammate would be cheering the wrong way).
  const rivalBots = bots.filter((b) => !session.sides.some((m) => m.includes(b) && me.some((x) => m.includes(x))))
  const talker = me.length > 0 && (rivalBots[0] ?? bots[0]) !== undefined ? (rivalBots[0] ?? bots[0])! : null
  const { talk, talkerSide } = useBotTalk(session, end, talker, talker !== null ? seats[talker]?.botId : undefined, myTurn, me.length === 1 && seats[me[0]!]?.name !== t('tabletop.you') ? seats[me[0]!]?.name : undefined)
  /** The bot's line in a bubble, under the bar at the top or over the one at the bottom. */
  const bubble = (below: boolean, align?: 'left' | 'center' | 'right') => (
    <AnimatePresence>
      {talk && <TalkBubble key={talk.key} text={talk.text} below={below} align={align} />}
    </AnimatePresence>
  )
  const thinking = !end && bots.includes(turnSlot)

  // Which side of the board faces me: the side my first seat plays.
  const mySide = session.sides.findIndex((members) => members.some((slot) => me.includes(slot)))
  const flipped = (session.game === 'chess' || session.game === 'checkers') && mySide === 1

  // Friends sharing this device take turns at the dominoes: the next one's hand stays hidden
  // until they say they're ready.
  const localHumans = controls.filter((slot) => !bots.includes(slot))
  const domino = session.game === 'dominoes'
  const cards = session.game === 'chameleon'
  const pool = session.game === 'billiards'
  const town = session.game === 'town'
  /** Games with their own players' panel instead of the two bars. */
  const many = domino || town || cards
  const sea = session.game === 'battleship'
  // Games with something hidden from the other player: a domino hand, a fleet.
  const secret = domino || sea || cards
  const handSeat = domino || cards ? (localHumans.includes(turnSlot) ? turnSlot : (localHumans[0] ?? 0)) : 0
  const curtain = secret && localHumans.length > 1 && myTurn && shown !== turnSlot
  // At sea: the side whose fleet this screen shows (on one device, whoever's turn it is).
  const seaSide = (localHumans.length > 1 ? side : Math.max(0, mySide)) as 0 | 1

  // The newest state: two quick moves in a row (two buildings) must build on each other, not both
  // on the last state drawn, or the second would wipe out the first.
  const latest = useRef(session)
  const drawnSession = useRef(session)
  if (drawnSession.current !== session) {
    drawnSession.current = session
    latest.current = session
  }

  function play(move: AnyMove, by: 'me' | 'bot' = 'me') {
    const jid = journal ?? 'local'
    const was = latest.current
    const seat = slotToMove(was)
    // A move for a seat this screen doesn't play, or a bot's move on a seat that isn't a bot's.
    if (!controls.includes(seat) || (by === 'bot') !== bots.includes(seat)) jot(jid, session.game, 'warn', { why: 'move for a seat not ours', by, seat, controls, bots, move: move as unknown, before: snap(was) })
    // This screen's own move: its sound plays here; any other change is heard below.
    selfMoved.current = true
    if (remote) {
      // Sea battle makes its own sounds when the shot's answer comes back.
      if (session.game !== 'battleship') knock('move')
      jot(jid, session.game, 'move', { by, seat, move: move as unknown, before: snap(was), remote: true })
      return remote(move)
    }
    const base = latest.current
    let next: Session
    try {
      next = apply(base, move, nowOf())
    } catch (error) {
      // A move that no longer fits (a double click on a button just gone): nothing happens.
      jot(jid, session.game, 'rejected', { by, seat, move: move as unknown, error: String(error), before: snap(base) })
      return
    }
    jot(jid, session.game, 'move', { by, seat, move: move as unknown, before: snap(base), after: snap(next), stale: base !== session })
    latest.current = next
    const takes =
      session.game === 'chess'
        ? Boolean((base.g as ChessState).board[(move as ChessMove).to]) || ((next.g as ChessState).history.at(-1) ?? '').includes('x')
        : session.game === 'checkers'
          ? (move as CheckersMove).taken.length > 0
          : session.game === 'battleship'
            ? (next.g as ShipState).last?.result === 'h' || (next.g as ShipState).last?.result === 's'
            : session.game === 'backgammon'
              ? (next.g as BgState).bar.some((n, i) => n > (base.g as BgState).bar[i]!)
              : false
    // Town plays its own sounds, in time with what it shows.
    if (session.game !== 'battleship' && !town) knock(next.end ? 'end' : takes ? 'take' : 'move')
    else if (next.end) knock('end')
    onChange(next)
  }

  // A move that came from elsewhere (a friend online) is heard too, the same as one made here.
  useEffect(() => {
    const before = prev.current
    if (selfMoved.current) {
      selfMoved.current = false
      return
    }
    if (!before || before === session || session.game === 'battleship' || session.game === 'town') return
    if (before.game !== session.game) return
    const takes =
      session.game === 'chess'
        ? ((session.g as ChessState).history.at(-1) ?? '').includes('x')
        : session.game === 'checkers'
          ? ((session.g as CheckersState).last?.taken.length ?? 0) > 0
          : session.game === 'backgammon'
            ? (session.g as BgState).bar.some((n, i) => n > (before.g as BgState).bar[i]!)
            : false
    knock(session.end || endOverride ? 'end' : takes ? 'take' : 'move')
  }, [session]) // eslint-disable-line react-hooks/exhaustive-deps

  // A game starts at the top of the page, with the whole board in view.
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [])

  // The bot's move, after a short pause so it can be followed.
  useEffect(() => {
    if (!thinking) return
    const timer = setTimeout(() => play(botMove(session), 'bot'), town ? townPause(session.g as TownState) : pool ? poolPause(session.g as PoolState) : domino || sea || cards ? 900 : session.game === 'backgammon' ? 650 : 450)
    return () => clearTimeout(timer)
  }, [session, thinking]) // eslint-disable-line react-hooks/exhaustive-deps

  // The clock: redraw while it runs, and call it when the side to move runs out.
  useEffect(() => {
    if (!session.clock || end || session.clock.at === null) return
    const timer = setInterval(() => setTick(nowOf()), 200)
    return () => clearInterval(timer)
  }, [session.clock, end, nowOf])
  const sideLeft = timeLeft(session, side, tick)
  useEffect(() => {
    if (end || !session.clock || session.clock.at === null || sideLeft > 0) return
    if (onTimeout) onTimeout()
    else onChange({ ...session, end: endBy(session, turnSlot, 'timeout') })
  }, [sideLeft <= 0]) // eslint-disable-line react-hooks/exhaustive-deps

  const iWon = end ? end.winners.some((slot) => me.includes(slot)) : false
  // Town: my worth at the end goes to the leaderboard, once (not for friends sharing a device).
  const recorded = useRef(Boolean(session.end))
  useEffect(() => {
    if (!town || !end || recorded.current || me.length !== 1) return
    recorded.current = true
    const g = townCompat(session.g as TownState)
    recordTown(worth(g, me[0]!), end.winners.includes(me[0]!), session.variant, g.players, g.round)
  }, [end]) // eslint-disable-line react-hooks/exhaustive-deps
  const iLost = end ? end.winners.length > 0 && !iWon && me.length > 0 : false
  // The game's standings: an online game is counted by the server, a game against the bots here.
  const counted = useRef(Boolean(session.end))
  useEffect(() => {
    if (!end || counted.current || town) return
    counted.current = true
    if (journal) recordMatch(journal)
    else if (rewardable) recordBotGame(session.game, session.level, iWon ? 'win' : end.winners.length === 0 ? 'draw' : 'loss')
  }, [end]) // eslint-disable-line react-hooks/exhaustive-deps
  // Coins for a win over the bots: asked once per game, then they fly into the purse.
  const [reward, setReward] = useState<BoardReward | null>(null)
  const [flight, setFlight] = useState(0)
  const claimed = useRef<unknown>(null)
  useEffect(() => {
    if (!end || !iWon || !rewardable || claimed.current === session.g) return
    claimed.current = session.g
    void boardReward(session.game, session.level).then((r) => {
      if (!r) return
      setReward(r)
      if (r.coins > 0) window.setTimeout(() => setFlight(Date.now()), 900)
    })
  }, [end, iWon, rewardable, session.g, session.game, session.level])
  const hotSeat = localHumans.length > 1 && !domino && !cards
  const endDelay = !end ? 0 : domino && end.reason === 'blocked' ? 0.9 + (session.g as DominoState).players * 0.35 + 1.2 : sea ? 2.1 : pool && (session.g as PoolState).last ? (session.g as PoolState).last!.steps / 240 + 0.8 : 0
  // Why it ended, said to me: "you resigned" when I gave up, not "the other side resigned".
  const losers = end ? seats.map((_, i) => i).filter((i) => !end.winners.includes(i)) : []
  const reasonKey = !end
    ? ''
    : end.reason === 'blocked' && end.winners.length === 0
      ? 'blockedDraw'
      : (end.reason === 'resigned' || end.reason === 'left') && iLost && !hotSeat
        ? `${end.reason}Me`
        : end.reason === 'resigned' && localHumans.length > 1
          ? 'resignedBy'
          : end.reason

  const sideName = (s: number) => {
    if (domino || cards || town || pool) return session.sides[s]!.map((slot) => seats[slot]?.name ?? '').join(' + ')
    const color = session.game === 'tictactoe' ? (s === 0 ? '✕' : '◯') : sea ? t(s === 0 ? 'tabletop.sea.fleet1' : 'tabletop.sea.fleet2') : t(s === 0 ? 'tabletop.white' : 'tabletop.black')
    const names = session.sides[s]!.map((slot) => seats[slot]?.name ?? '').join(' + ')
    return `${names} · ${color}`
  }

  const endTitle = !end
    ? ''
    : end.winners.length === 0
      ? t('tabletop.end.draw')
      : hotSeat || me.length === 0
        ? t('tabletop.end.won', { name: domino || cards || town ? end.winners.map((s) => seats[s]?.name).join(' + ') : sideName(session.sides.findIndex((m) => m.includes(end.winners[0]!))) })
        : iWon
          ? t('tabletop.end.youWon')
          : t('tabletop.end.youLost')

  /** A small mark of the side's colour: a white or black dot, X or O, fleet 1 or 2. */
  function sideMark(s: number) {
    if (many || pool) return null
    if (session.game === 'tictactoe') return <span className="font-bold text-muted">{s === 0 ? '✕' : '◯'}</span>
    const label = sea ? t(s === 0 ? 'tabletop.sea.fleet1' : 'tabletop.sea.fleet2') : t(s === 0 ? 'tabletop.white' : 'tabletop.black')
    return (
      <span className="inline-flex items-center gap-1 text-muted">
        {!sea && <span className={cx('size-2.5 rounded-full ring-1', s === 0 ? 'bg-[#f4efe6] ring-black/30' : 'bg-[#1e1d22] ring-white/30')} />}
        {label}
      </span>
    )
  }

  /** A seat's face: the person's avatar, the bot's drawn face, or initials. */
  function seatAvatar(slot: number, size: number) {
    const seat = seats[slot]
    if (seat?.card) return <PersonAvatar key={slot} user={seat.card} size={size} />
    if (seat?.botId)
      return (
        <span key={slot} className="relative rounded-full ring-2 ring-surface">
          {thinking && turnSlot === slot ? <ThinkingBot id={seat.botId} size={size} hard={session.level === 'hard'} /> : <BotAvatar id={seat.botId} size={size} />}
        </span>
      )
    if (seat && !seat.bot)
      return (
        <span key={slot} className="rounded-full ring-2 ring-surface">
          <Avatar name={seat.name} url={seat.avatarUrl} size={size} />
        </span>
      )
    return (
      <span key={slot} className="grid place-items-center rounded-full bg-elevated text-muted ring-2 ring-surface" style={{ width: size, height: size }}>
        <Bot className="size-4" />
      </span>
    )
  }

  function playerBar(s: number, extra = '') {
    const slots = session.sides[s]!
    const active = !end && side === s
    const left = timeLeft(session, s, tick)
    return (
      <div className={cx('relative flex h-14 items-center gap-3 rounded-control border px-3 transition-colors land:h-12', active ? 'border-accent bg-accent/10' : 'border-line bg-surface', extra)}>
        {s === talkerSide && bubble(s === top)}
        <div className="flex -space-x-2">
          {slots.map((slot) => seatAvatar(slot, 32))}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{slots.map((slot) => seats[slot]?.name ?? '').join(' + ')}</p>
          {/* The second line is always there, so the bar never changes height: the side's colour,
              and what's happening when it's this side's turn. */}
          <p className="flex h-5 items-center gap-1.5 truncate text-xs leading-5">
            {sideMark(s)}
            {active && (thinking || slots.length > 1) && (
              <span className={cx('truncate', thinking ? 'text-muted' : 'text-accent')}>· {thinking ? t('tabletop.thinking') : t('tabletop.turnOf', { name: seats[turnSlot]?.name })}</span>
            )}
          </p>
        </div>
        {(session.game === 'chess' || session.game === 'checkers') && <Material session={session} side={s} />}
        {pool && <PoolTray g={session.g as PoolState} side={s} />}
        {session.clock && (
          <span className={cx('rounded-md px-2 py-1 font-mono text-sm font-bold tabular-nums', active ? (left < 10_000 ? 'bg-danger text-white' : 'bg-fg text-bg') : 'bg-elevated text-muted')}>
            {clockText(left)}
          </span>
        )}
      </div>
    )
  }

  let board: ReactNode
  if (session.game === 'chess')
    board = <ChessView state={session.g as ChessState} prev={prev.current && prev.current.game === 'chess' ? (prev.current.g as ChessState) : null} flipped={flipped} canMove={myTurn} onMove={play} />
  else if (session.game === 'checkers') board = <CheckersView state={session.g as CheckersState} prev={prev.current && prev.current.game === 'checkers' ? (prev.current.g as CheckersState) : null} flipped={flipped} canMove={myTurn} onMove={play} />
  else if (session.game === 'tictactoe') board = <TttView state={session.g as TttState} canMove={myTurn} onMove={play} />
  else if (session.game === 'backgammon') board = <BackgammonView state={session.g as BgState} canMove={myTurn} onMove={(m: BgMove) => play(m)} />
  else if (sea) {
    const g = session.g as ShipState
    // Placing ships: on one device each side places in turn; online I place mine whenever.
    const placing = g.phase === 'place'
    const mySeaSide = placing && remote ? (Math.max(0, mySide) as 0 | 1) : seaSide
    const canAct = placing ? (remote ? !g.placed[mySeaSide] && !end : myTurn && !curtain) : myTurn && !curtain
    board = (
      <div className="relative">
        <BattleshipView state={g} seat={mySeaSide} fleet={myFleet !== undefined ? myFleet : g.fleets[mySeaSide]} canMove={canAct} onMove={(m: ShipMove) => play(m)} />
        {curtain && (
          <div className="absolute inset-0 z-10 grid min-h-64 place-items-center rounded-card bg-bg/95 backdrop-blur">
            <div className="flex flex-col items-center gap-3 text-center">
              <p className="font-display text-xl font-semibold">{t('tabletop.passDevice', { name: seats[turnSlot]?.name })}</p>
              <button type="button" className="btn btn-primary" onClick={() => setShown(turnSlot)}>
                {t('tabletop.sea.showSea')}
              </button>
            </div>
          </div>
        )}
      </div>
    )
  } else if (pool) board = <PoolView state={session.g as PoolState} canMove={myTurn} onMove={(m: PoolMove) => play(m)} />
  else if (cards)
    board = (
      <div className="relative">
        <ChameleonView talk={talkerSide >= 0 ? { player: talkerSide, node: (align) => bubble(true, align) } : undefined} state={session.g as ChamState} seat={handSeat} names={seats.map((x) => x.name)} avatars={seats.map((_, i) => seatAvatar(i, 26))} mine={me} canMove={myTurn && !curtain} onMove={(m: ChamMove) => play(m)} />
        {curtain && (
          <div className="absolute inset-0 z-10 grid place-items-center rounded-card bg-bg/95 backdrop-blur">
            <div className="flex flex-col items-center gap-3 text-center">
              <p className="font-display text-xl font-semibold">{t('tabletop.passDevice', { name: seats[turnSlot]?.name })}</p>
              <button type="button" className="btn btn-primary" onClick={() => setShown(turnSlot)}>
                {t('tabletop.showHand')}
              </button>
            </div>
          </div>
        )}
      </div>
    )
  else if (town)
    board = <TownView state={session.g as TownState} names={seats.map((x) => x.name)} avatars={seats.map((_, i) => seatAvatar(i, 30))} mine={me} controls={localHumans} canMove={myTurn} onMove={(m: TownMove) => play(m)} talk={talkerSide >= 0 ? { player: talkerSide, node: bubble(true, 'center') } : undefined} />
  else
    board = (
      <div className="relative">
        <DominoView state={session.g as DominoState} seat={handSeat} names={seats.map((s) => s.name)} avatars={seats.map((_, i) => seatAvatar(i, 20))} talk={talkerSide >= 0 ? { player: talkerSide, node: (align) => bubble(true, align) } : undefined} canMove={myTurn && !curtain} onMove={(m: DominoMove) => play(m)} />
        {curtain && (
          <div className="absolute inset-0 z-10 grid place-items-center rounded-card bg-bg/90 backdrop-blur">
            <div className="flex flex-col items-center gap-3 text-center">
              <p className="font-display text-xl font-semibold">{t('tabletop.passDevice', { name: seats[turnSlot]?.name })}</p>
              <button type="button" className="btn btn-primary" onClick={() => setShown(turnSlot)}>
                {t('tabletop.showHand')}
              </button>
            </div>
          </div>
        )}
      </div>
    )

  // A sideways phone: the board on the left as tall as the screen, the players and the status on
  // the right (billiards keeps them above, its controls being at the table's side).
  const sideways = !many && !pool
  const top = many ? null : flipped ? 0 : 1
  const bottom = many ? null : flipped ? 1 : 0
  const history = session.game === 'chess' ? (session.g as ChessState).history : []

  return (
    <div ref={box} className={cx('mx-auto flex w-full max-w-6xl flex-col gap-4 land:fixed land:inset-0 land:z-40 land:max-w-none land:gap-1.5 land:overflow-y-auto land:overscroll-contain land:bg-bg land:px-[max(0.75rem,env(safe-area-inset-left))] land:py-1.5', full.on && [FULLSCREEN_BOX, '[&>*]:mx-auto [&>*]:w-full [&>*]:max-w-6xl [&>*:first-child]:mt-auto [&>*:last-child]:mb-auto'].join(' '))}>
      {/* On a phone: an arrow back, the game's name over its rules, and three round buttons. */}
      <div className="flex items-center gap-1 sm:gap-2">
        <Link
          to="/games?tab=board"
          onClick={async (event) => {
            if (!leaveLoses || end || !onResign) return
            event.preventDefault()
            if (!(await confirmDialog({ title: t('tabletop.leaveConfirm'), text: t('tabletop.leaveText'), confirm: t('tabletop.leave'), tone: 'danger' }))) return
            onResign()
            navigate('/games?tab=board')
          }}
          aria-label={t('tabletop.allGames')}
          title={title} className="inline-flex size-9 shrink-0 items-center justify-center gap-1.5 rounded-full text-sm text-muted hover:bg-surface hover:text-fg sm:w-auto sm:px-2">
          <ArrowLeft className="size-5 sm:size-4" />
          <span className="hidden sm:inline">{t('tabletop.allGames')}</span>
        </Link>
        <h1 className="min-w-0 flex-1 text-center leading-tight">
          <span className="block truncate font-display text-base font-semibold sm:text-lg">{t(`tabletop.games.${session.game}.name`)}</span>
          <span className="block truncate text-xs text-muted">
            {t(`tabletop.variants.${session.variant}.name`)}
            {score && (
              <>
                {' · '}
                <span className="font-semibold text-fg tabular-nums">{score}</span>
              </>
            )}
          </span>
        </h1>
        <FullscreenButton on={full.on} onClick={full.toggle} />
        <button type="button" className="grid size-9 place-items-center rounded-full text-muted hover:bg-surface hover:text-fg" onClick={() => setReading(true)} aria-label={t('tabletop.rulesTitle')} title={t('tabletop.rulesTitle')}>
          <Info className="size-5" />
        </button>
        <button type="button" className="grid size-9 place-items-center rounded-full text-muted hover:bg-surface hover:text-fg" onClick={() => setLooking(true)} aria-label={t('tabletop.look.title')} title={t('tabletop.look.title')}>
          <Palette className="size-5" />
        </button>
        {onResign && !end && (
          <button
            type="button"
            className="grid size-9 place-items-center rounded-full text-muted hover:bg-surface hover:text-danger"
            aria-label={t('tabletop.resign')}
            title={t('tabletop.resign')}
            onClick={async () => {
              if (await confirmDialog({ title: t('tabletop.resignConfirm'), confirm: t('tabletop.resign'), tone: 'danger' })) onResign()
            }}
          >
            <Flag className="size-5" />
          </button>
        )}
      </div>

      <div className={cx('grid grid-cols-1 gap-4 [&>*]:min-w-0', session.game === 'chess' && 'lg:grid-cols-[minmax(0,40rem)_minmax(16rem,1fr)] lg:items-start')}>
        {/* The board fits the screen's height too, with the two player bars above and below it. */}
        <div
          className={cx(
            'flex flex-col gap-3',
            sideways && 'land:grid land:max-w-none land:grid-cols-[auto_minmax(11rem,15rem)] land:items-center land:justify-center land:gap-x-4 land:gap-y-2',
            pool && 'land:max-w-none land:gap-1.5',
            (session.game === 'chess' || session.game === 'checkers' || session.game === 'tictactoe') && 'mx-auto w-full max-w-[min(40rem,calc(100dvh-21rem))] min-w-[min(100%,18rem)] lg:max-w-[min(40rem,calc(100dvh-15rem))]',
            session.game === 'backgammon' && 'mx-auto w-full max-w-[min(56rem,calc((100dvh-20rem)*1.3))] min-w-[min(100%,20rem)]',
            sea && 'mx-auto w-full max-w-4xl',
            town && 'mx-auto w-full max-w-3xl xl:max-w-[88rem]',
            cards && 'mx-auto w-full max-w-4xl',
            pool && 'mx-auto w-full max-w-5xl',
          )}
        >
          {top !== null && playerBar(top, sideways ? 'land:col-start-2 land:row-start-1 land:self-end' : pool ? 'land:hidden' : '')}
          {pool && top !== null && bottom !== null && (
            <div className="hidden gap-2 land:grid land:grid-cols-2 land:[&>div]:h-10">
              {playerBar(top)}
              {playerBar(bottom)}
            </div>
          )}
          {domino && session.clock && (
            <div className="flex flex-wrap justify-center gap-2">
              {session.sides.map((_, s) => (
                <span key={s} className={cx('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold tabular-nums', side === s && !end ? 'bg-accent text-on-accent' : 'bg-surface text-muted')}>
                  <Clock className="size-3.5" />
                  {seats[s]?.name}: {clockText(timeLeft(session, s, tick))}
                </span>
              ))}
            </div>
          )}
          <div
            className={cx(
              'relative',
              sideways && 'land:col-start-1 land:row-span-3 land:row-start-1',
              (session.game === 'chess' || session.game === 'checkers' || session.game === 'tictactoe') && 'land:w-[calc(100dvh-4rem)]',
              session.game === 'backgammon' && 'land:w-[min(calc((100dvh-6rem)*1.3),calc(100vw-17rem))]',
              sea && 'land:w-[min(calc(100dvh+1.5rem),calc(100vw-17rem))]',
            )}
          >
            {board}
            <AnimatePresence>
              {end && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  // Let the last moment play first: the hands turning up in a "fish", the last ship going down.
                  transition={{ delay: endDelay }}
                  className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
                >
                  {iWon && <Confetti />}
                  <CoinFlight count={reward?.coins ?? 0} run={flight} onLanded={() => void useProfile.getState().refresh()} />
                  <motion.div
                    initial={{ scale: 0.85, y: 12 }}
                    animate={{ scale: 1, y: 0 }}
                    transition={{ type: 'spring', stiffness: 380, damping: 26, delay: endDelay + 0.25 }}
                    // Solid, not see-through, so it reads over any board; the frame says how it went.
                    className={cx(
                      'flex w-full flex-col items-center gap-3 rounded-card border-2 bg-elevated px-6 py-7 text-center shadow-[0_20px_60px_rgb(0_0_0/0.6)]',
                      town ? 'max-w-md' : 'max-w-sm',
                      end.winners.length === 0 ? 'border-accent/60' : iLost ? 'border-line' : 'border-coin/70',
                    )}
                  >
                    <span className={cx('grid size-20 place-items-center rounded-full text-5xl', end.winners.length === 0 ? 'bg-accent/15' : iLost ? 'bg-surface' : 'bg-coin/15')} aria-hidden="true">
                      <Emoji e={end.winners.length === 0 ? '🤝' : iLost ? '😮‍💨' : '🏆'} className="size-12" />
                    </span>
                    <h2 className={cx('font-display text-3xl font-bold', !iLost && end.winners.length > 0 && 'text-coin')}>{endTitle}</h2>
                    <p className="max-w-[22rem] text-base leading-snug text-fg/85">
                      {t(`tabletop.reasons.${reasonKey}`, { defaultValue: '', name: end.winners.map((s) => seats[s]?.name).join(' + '), loser: losers.map((s) => seats[s]?.name).join(' + ') })}
                    </p>
                    {iWon && reward && (
                      <motion.p
                        initial={{ scale: 0.6, opacity: 0 }}
                        animate={{ scale: [0.6, 1.15, 1], opacity: 1 }}
                        transition={{ delay: endDelay + 0.6 }}
                        className={cx('rounded-full px-3 py-1 text-sm font-semibold', reward.coins > 0 ? 'bg-coin/15 text-coin' : 'bg-surface text-muted')}
                      >
                        {reward.coins > 0 ? t('tabletop.reward.win', { count: reward.coins }) : t(`tabletop.reward.${reward.reason}`)}
                      </motion.p>
                    )}
                    {/* A blocked domino game: everyone's pips left in hand, so the result is plain. */}
                    {domino && end.reason === 'blocked' && (
                      <ul className="flex flex-wrap justify-center gap-1.5 text-sm">
                        {(session.g as DominoState).hands.map((hand, i) => (
                          <li key={i} className={cx('rounded-full px-2.5 py-1 tabular-nums', end.winners.includes(i) ? 'bg-coin/15 font-semibold text-coin' : 'bg-surface text-muted')}>
                            {seats[i]?.name}: {t('tabletop.pipsLeft', { count: hand.reduce((sum, [x, y]) => sum + x + y, 0) })}
                          </li>
                        ))}
                      </ul>
                    )}
                    {town && <TownSummary state={townCompat(session.g as TownState)} names={seats.map((x) => x.name)} />}
                    <div className="mt-2 flex w-full flex-wrap justify-center gap-2">
                      {onAgain && (
                        <button type="button" className="btn btn-primary" onClick={onAgain}>
                          <RotateCcw className="size-4" />
                          {t('tabletop.again')}
                        </button>
                      )}
                      <Link to="/games?tab=board" className="btn btn-secondary">
                        {t('tabletop.allGames')}
                      </Link>
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          {bottom !== null && playerBar(bottom, sideways ? 'land:col-start-2 land:row-start-2 land:self-start' : pool ? 'land:hidden' : '')}
          {!end && !many && (
            <p className={cx('text-center text-sm font-semibold land:col-start-2 land:row-start-3 land:self-start', pool && 'land:hidden', myTurn ? 'text-accent' : 'text-muted')} aria-live="polite">
              {myTurn ? (hotSeat ? t('tabletop.turnOf', { name: sideName(side) }) : t('tabletop.yourTurn')) : thinking ? t('tabletop.thinking') : t('tabletop.waiting', { name: seats[turnSlot]?.name })}
            </p>
          )}
          {!end && (domino || cards) && (
            <p className={cx('text-center text-sm font-semibold land:hidden', myTurn ? 'text-accent' : 'text-muted')} aria-live="polite">
              {myTurn ? t('tabletop.yourTurn') : thinking ? t('tabletop.botPlays', { name: seats[turnSlot]?.name }) : t('tabletop.waiting', { name: seats[turnSlot]?.name })}
            </p>
          )}
        </div>

        {session.game === 'chess' && (
          <aside className="flex flex-col gap-3">
            {session.game === 'chess' && (
              <div className="rounded-card border border-line bg-surface p-4">
                <p className="mb-2 text-xs font-semibold tracking-wide text-subtle uppercase">{t('tabletop.moves')}</p>
                {history.length === 0 ? (
                  <p className="text-sm text-subtle">{t('tabletop.noMoves')}</p>
                ) : (
                  <ol className="grid max-h-64 grid-cols-[2rem_1fr_1fr] gap-x-2 gap-y-1 overflow-y-auto font-mono text-sm">
                    {Array.from({ length: Math.ceil(history.length / 2) }, (_, i) => (
                      <li key={i} className="contents">
                        <span className="text-subtle">{i + 1}.</span>
                        <span>{history[i * 2]}</span>
                        <span>{history[i * 2 + 1] ?? ''}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            )}
          </aside>
        )}
      </div>

      <Modal open={reading} onClose={() => setReading(false)} title={`${t(`tabletop.games.${session.game}.name`)} · ${t(`tabletop.variants.${session.variant}.name`)}`}>
        {town ? (
          <TownGuide quick={session.variant === 'townQuick'} />
        ) : (
          <div className="flex flex-col gap-3 text-sm">
            <p>{t(`tabletop.variants.${session.variant}.rules`)}</p>
            <p className="text-muted">{t(`tabletop.basics.${session.game}`)}</p>
          </div>
        )}
      </Modal>
      <LookModal open={looking} onClose={() => setLooking(false)} game={session.game} />
    </div>
  )
}

/** Pieces taken from the other side so far (chess), or pieces left (draughts). */
function Material({ session, side }: { session: Session; side: number }) {
  const look = useBoardLook()
  return useMemo(() => {
    if (session.game === 'checkers') {
      const g = session.g as CheckersState
      const mine = g.board.filter((p) => p && (p.toLowerCase() === 'w') === (side === 0)).length
      return <span className="rounded-full bg-[#efe6d6] px-2.5 py-0.5 text-sm font-bold text-[#2b2b30] tabular-nums">● {mine}</span>
    }
    const g = session.g as ChessState
    const full: Record<string, number> = { p: 8, n: 2, b: 2, r: 2, q: 1 }
    const worth: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 }
    // The pieces this side has taken (the other colour's missing ones), most valuable first.
    const takenBy = (enemyUpper: boolean) => {
      const out: string[] = []
      for (const type of ['q', 'r', 'b', 'n', 'p']) {
        const have = g.board.filter((p) => p === (enemyUpper ? type.toUpperCase() : type)).length
        for (let i = have; i < full[type]!; i++) out.push(enemyUpper ? type.toUpperCase() : type)
      }
      return out
    }
    const taken = takenBy(side === 1)
    const score = (list: string[]) => list.reduce((n, p) => n + (worth[p.toLowerCase()] ?? 0), 0)
    const lead = score(taken) - score(takenBy(side !== 1))
    if (!taken.length) return null
    // One row on a small light chip (dark pieces show on the dark bar): each kind once, with how
    // many when more than one; the lead in points beside it.
    const kinds = ['q', 'r', 'b', 'n', 'p'].map((type) => ({ type, count: taken.filter((p) => p.toLowerCase() === type).length })).filter((k) => k.count > 0)
    const colour = side === 1 ? (p: string) => p.toUpperCase() : (p: string) => p
    return (
      <span className="flex shrink-0 items-center gap-1.5">
        <span className="flex items-center gap-1 rounded-full bg-[#efe6d6] px-2 py-0.5 shadow-inner" aria-label={taken.length + ''}>
          {kinds.map(({ type, count }) => (
            <span key={type} className="flex items-center">
              <span className="grid size-5 place-items-center [container-type:inline-size] sm:size-6">
                <ChessPiece piece={colour(type)} set={look.chessSet === 'neon' ? 'staunton' : look.chessSet} />
              </span>
              {count > 1 && <span className="text-[0.65rem] font-bold text-[#5b4a36] tabular-nums">{count}</span>}
            </span>
          ))}
        </span>
        {lead > 0 && <span className="rounded-full bg-success/15 px-1.5 py-0.5 text-xs font-bold text-success tabular-nums">+{lead}</span>}
      </span>
    )
  }, [session.g, side, look.chessSet]) // eslint-disable-line react-hooks/exhaustive-deps
}

/** Colours and pieces for the board games, with small previews. */
export function LookModal({ open, onClose, game }: { open: boolean; onClose: () => void; game: Session['game'] }) {
  const { t } = useTranslation()
  const look = useBoardLook()
  const swatch = (active: boolean, children: ReactNode, onClick: () => void, label: string) => (
    <button type="button" onClick={onClick} aria-pressed={active} aria-label={label} title={label} className={cx('rounded-control border-2 p-1 transition-colors', active ? 'border-accent' : 'border-transparent hover:border-line')}>
      {children}
    </button>
  )
  return (
    <Modal open={open} onClose={onClose} title={t('tabletop.look.title')}>
      <div className="flex flex-col gap-5">
        {(game === 'chess' || game === 'checkers' || game === 'backgammon') && (
          <section>
            <h3 className="mb-2 text-sm font-semibold">{t('tabletop.look.board')}</h3>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(BOARD_THEMES) as BoardTheme[]).map((id) =>
                swatch(
                  look.board === id,
                  <span className="grid size-10 grid-cols-2 overflow-hidden rounded-md">
                    {[0, 1, 2, 3].map((i) => (
                      <span key={i} style={{ background: squareBg(id, !(i === 0 || i === 3)) }} />
                    ))}
                  </span>,
                  () => look.set({ board: id }),
                  t(`tabletop.look.themes.${id}`),
                ),
              )}
            </div>
          </section>
        )}
        {game === 'chess' && (
          <section>
            <h3 className="mb-2 text-sm font-semibold">{t('tabletop.look.pieces')}</h3>
            <div className="flex flex-wrap gap-2">
              {CHESS_SETS.map((id) =>
                swatch(
                  look.chessSet === id,
                  <span className="flex gap-0.5 rounded-md px-1" style={{ background: BOARD_THEMES[look.board].light }}>
                    {['N', 'q'].map((p) => (
                      <span key={p} className="grid size-9 place-items-center [container-type:inline-size]">
                        <ChessPiece piece={p} set={id} />
                      </span>
                    ))}
                  </span>,
                  () => look.set({ chessSet: id }),
                  t(`tabletop.look.sets.${id}`),
                ),
              )}
            </div>
          </section>
        )}
        {(game === 'checkers' || game === 'backgammon') && (
          <section>
            <h3 className="mb-2 text-sm font-semibold">{t('tabletop.look.discs')}</h3>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(DISC_COLORS) as DiscColor[]).map((id) =>
                swatch(
                  look.discs === id,
                  <span className="flex gap-1 rounded-md p-1" style={{ background: BOARD_THEMES[look.board].dark }}>
                    {['w', 'B'].map((p) => (
                      <span key={p} className="grid size-8 place-items-center">
                        <Disc piece={p} colors={id} />
                      </span>
                    ))}
                  </span>,
                  () => look.set({ discs: id }),
                  t(`tabletop.look.discColors.${id}`),
                ),
              )}
            </div>
          </section>
        )}
        {game === 'tictactoe' && (
          <>
            <section>
              <h3 className="mb-2 text-sm font-semibold">{t('tabletop.look.paper')}</h3>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(PAPERS) as Paper[]).map((id) =>
                  swatch(
                    look.paper === id,
                    <span className="grid size-10 grid-cols-2 gap-px overflow-hidden rounded-md" style={{ background: PAPERS[id].grid }}>
                      {[0, 1, 2, 3].map((k) => (
                        <span key={k} style={{ background: PAPERS[id].bg }} />
                      ))}
                    </span>,
                    () => look.set({ paper: id }),
                    t(`tabletop.look.papers.${id}`),
                  ),
                )}
              </div>
            </section>
            <section>
              <h3 className="mb-2 text-sm font-semibold">{t('tabletop.look.marks')}</h3>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(MARKS) as Marks[]).map((id) =>
                  swatch(
                    look.marks === id,
                    <span className="flex gap-1 rounded-md p-1" style={{ background: PAPERS[look.paper].bg }}>
                      <span className="size-7">
                        <Mark kind="x" fresh={false} color={MARKS[id].x} />
                      </span>
                      <span className="size-7">
                        <Mark kind="o" fresh={false} color={MARKS[id].o} />
                      </span>
                    </span>,
                    () => look.set({ marks: id }),
                    t(`tabletop.look.markColors.${id}`),
                  ),
                )}
              </div>
            </section>
          </>
        )}
        {game === 'battleship' && (
          <section>
            <h3 className="mb-2 text-sm font-semibold">{t('tabletop.look.sea')}</h3>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(SEAS) as Sea[]).map((id) =>
                swatch(
                  look.sea === id,
                  <span className="grid size-10 grid-cols-3 gap-px overflow-hidden rounded-md" style={{ background: SEAS[id].grid }}>
                    {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => (
                      <span key={k} style={{ background: k === 4 || k === 5 ? SEAS[id].ship : SEAS[id].water }} />
                    ))}
                  </span>,
                  () => look.set({ sea: id }),
                  t(`tabletop.look.seas.${id}`),
                ),
              )}
            </div>
          </section>
        )}
        {game === 'backgammon' && (
          <section>
            <h3 className="mb-2 text-sm font-semibold">{t('tabletop.look.table')}</h3>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(TABLES) as TableTheme[]).map((id) =>
                swatch(look.table === id, <span className="block h-10 w-16 rounded-md" style={{ background: TABLES[id] }} />, () => look.set({ table: id }), t(`tabletop.look.tables.${id}`)),
              )}
            </div>
          </section>
        )}
        {game === 'town' && (
          <section>
            <h3 className="mb-2 text-sm font-semibold">{t('tabletop.look.townTheme')}</h3>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {TOWN_THEMES.map((id) => {
                const l = TOWN_LOOKS[id]
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={(look.town ?? 'sunset') === id}
                    onClick={() => look.set({ town: id })}
                    className={cx('flex flex-col items-center gap-1 rounded-control border-2 p-1 text-xs', (look.town ?? 'sunset') === id ? 'border-accent' : 'border-transparent hover:border-line')}
                  >
                    <span className="relative block h-12 w-full overflow-hidden rounded-md" style={{ background: `linear-gradient(${l.sky[0]}, ${l.sky[1]} 55%, ${l.sky[2]})` }}>
                      <span className="absolute top-1.5 right-2 size-3 rounded-full" style={{ background: l.sun, boxShadow: `0 0 8px ${l.sun}` }} />
                      <span className="absolute inset-x-0 bottom-0 h-4 rounded-t-[50%]" style={{ background: l.hill[0] }} />
                      <span className="absolute bottom-2 left-3 h-4 w-3" style={{ background: l.walls[0], boxShadow: `0 -4px 0 ${l.roofs[0]}` }} />
                      <span className="absolute bottom-2 left-7 h-6 w-3" style={{ background: l.walls[1], boxShadow: `0 -4px 0 ${l.roofs[1]}` }} />
                    </span>
                    {t(`tabletop.look.townThemes.${id}`)}
                  </button>
                )
              })}
            </div>
          </section>
        )}
        {game === 'dominoes' && (
          <>
            <section>
              <h3 className="mb-2 text-sm font-semibold">{t('tabletop.look.tiles')}</h3>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(TILE_SKINS) as TileSkin[]).map((id) =>
                  swatch(look.tiles === id, <DominoTile a={5} b={3} skin={id} size={20} />, () => look.set({ tiles: id }), t(`tabletop.look.skins.${id}`)),
                )}
              </div>
            </section>
            <section>
              <h3 className="mb-2 text-sm font-semibold">{t('tabletop.look.table')}</h3>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(TABLES) as TableTheme[]).map((id) =>
                  swatch(look.table === id, <span className="block h-10 w-16 rounded-md" style={{ background: TABLES[id] }} />, () => look.set({ table: id }), t(`tabletop.look.tables.${id}`)),
                )}
              </div>
            </section>
          </>
        )}
        {(game === 'chess' || game === 'checkers') && (
          <section className="flex flex-col gap-3">
            <label className="flex items-center justify-between gap-3 text-sm">
              {t('tabletop.look.hints')}
              <Switch checked={look.hints} onChange={(hints) => look.set({ hints })} label={t('tabletop.look.hints')} />
            </label>
            <label className="flex items-center justify-between gap-3 text-sm">
              {t('tabletop.look.coords')}
              <Switch checked={look.coords} onChange={(coords) => look.set({ coords })} label={t('tabletop.look.coords')} />
            </label>
          </section>
        )}
        <section>
          <label className="flex items-center justify-between gap-3 text-sm">
            <span>
              {t('tabletop.look.botTalk')}
              <span className="block text-xs text-muted">{t('tabletop.look.botTalkHint')}</span>
            </span>
            <Switch checked={look.botTalk !== false} onChange={(botTalk) => look.set({ botTalk })} label={t('tabletop.look.botTalk')} />
          </label>
        </section>
      </div>
    </Modal>
  )
}

/** How long a bot waits in Town: long enough for the pawn's walk and what happened to be seen. */
function townPause(g: TownState): number {
  // Bids and answers to a trade are quick.
  if (g.events.length && g.events.every((e) => e.kind === 'bid' || e.kind === 'fold' || e.kind === 'auction' || e.kind === 'won' || e.kind === 'unsold' || e.kind === 'offer' || e.kind === 'declined' || e.kind === 'accepted')) return 750
  const steps = g.events.reduce((n, e) => (e.kind === 'move' && !e.jump ? n + Math.abs(e.steps) : n), 0)
  const card = g.events.some((e) => e.kind === 'card')
  const rolled = g.events.some((e) => e.kind === 'roll')
  return (rolled ? 1250 : 500) + steps * 290 + 500 + (card ? 1600 : 0) + (g.events.some((e) => e.kind === 'rent' || e.kind === 'buy' || e.kind === 'build') ? 700 : 0)
}

/** A bot at the table waits for the last shot to stop rolling, then a moment more. */
function poolPause(g: PoolState): number {
  return (g.last ? (g.last.steps / 240) * 1000 : 0) + 1100
}

/** A player's side of the billiards score: their group (eight ball) and the balls they've potted. */
function PoolTray({ g, side }: { g: PoolState; side: number }) {
  const { t } = useTranslation()
  const group = g.groups?.[side as 0 | 1]
  const potted = g.potted?.[side as 0 | 1] ?? []
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      {group && <span className="hidden rounded-full bg-surface px-2 py-0.5 text-xs text-muted sm:inline">{t(`tabletop.pool.groups.${group}`)}</span>}
      <svg viewBox={`0 0 ${Math.max(1, potted.length) * 7} 7`} className="h-5 max-w-[9rem]" aria-label={t('tabletop.pool.potted', { count: potted.length })}>
        {potted.map((id, i) => (
          <PoolBall key={id} id={id} x={i * 7 + 3.5} y={3.5} r={3.2} plain american={g.variant === 'poolAmerican'} />
        ))}
      </svg>
      {potted.length > 0 && <span className="text-xs font-bold text-muted tabular-nums">{potted.length}</span>}
    </span>
  )
}

/**
 * A bot's line in a speech bubble by its name. It keeps inside the screen: placed from the bar's
 * left, it moves left as far as it must when the bar is near the right edge (a narrow phone, the
 * last player in a row), and its tail stays pointing at the bar.
 */
/**
 * What a bot says, in a bubble by its seat. `align` puts it under the seat's left edge, middle or
 * right edge; it then slides to stay inside the nearest `data-talk-bounds` box (a table that
 * clips what spills over) or the screen, and its tail keeps pointing at the seat.
 */
export function TalkBubble({ text, below, align = 'left' }: { text: string; below: boolean; align?: 'left' | 'center' | 'right' }) {
  const box = useRef<HTMLDivElement>(null)
  // Its margin from where the class puts it, its width, and the point (in the seat's box) the tail aims at.
  const [place, setPlace] = useState({ shift: 0, width: 0, aim: 46 })
  const from = align === 'left' ? 24 : 0
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const fit = () => {
      el.style.marginLeft = '0px'
      // Its own width, not the box on screen (it is still scaling in).
      const width = el.offsetWidth
      const seat = (el.offsetParent as HTMLElement | null)?.clientWidth ?? width
      let shift = align === 'center' ? seat / 2 - width / 2 : align === 'right' ? seat - 24 - width : 0
      const aim = align === 'center' ? seat / 2 : align === 'right' ? seat - 46 : 46
      const r = el.getBoundingClientRect()
      const base = r.left + (r.width - width) / 2
      const bounds = el.closest('[data-talk-bounds]')?.getBoundingClientRect()
      const lo = (bounds?.left ?? 0) + 8
      const hi = (bounds?.right ?? document.documentElement.clientWidth) - 8
      if (base + shift + width > hi) shift = hi - width - base
      if (base + shift < lo) shift = lo - base
      el.style.marginLeft = `${shift}px`
      setPlace({ shift, width, aim })
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [text, align, from])
  const tail = Math.max(10, Math.min(place.aim - from - place.shift - 6, place.width - 22))
  return (
    <motion.div
      ref={box}
      role="status"
      initial={{ opacity: 0, y: below ? -6 : 6, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ type: 'spring', stiffness: 400, damping: 26 }}
      style={{ marginLeft: place.shift }}
      className={cx('pointer-events-none absolute z-30 w-max max-w-[min(18rem,calc(100vw-2rem))] rounded-2xl bg-fg px-3 py-2 text-left text-sm leading-snug font-medium break-words text-bg shadow-[0_8px_24px_rgb(0_0_0/0.4)]', align === 'left' ? 'left-6' : 'left-0', below ? 'top-full mt-2' : 'bottom-full mb-2')}
    >
      <span className={cx('absolute size-3 rotate-45 bg-fg', below ? '-top-1.5' : '-bottom-1.5')} style={{ left: tail }} />
      <span className="relative">{text}</span>
    </motion.div>
  )
}

/**
 * A bot thinking: three dots bob in a little bubble by its head; a strong bot, on a long think,
 * also tilts its head and scratches it.
 */
function ThinkingBot({ id, size, hard }: { id: string; size: number; hard: boolean }) {
  const reduce = useReducedMotion()
  if (reduce) return <BotAvatar id={id} size={size} />
  return (
    <>
      <motion.span className="block rounded-full" animate={hard ? { rotate: [0, 0, -10, -6, -10, 0] } : undefined} transition={{ duration: 2.4, repeat: Infinity, times: [0, 0.35, 0.5, 0.65, 0.8, 1] }}>
        <BotAvatar id={id} size={size} />
      </motion.span>
      <motion.span
        className="absolute -top-2 -right-3 z-10 flex items-center gap-[2px] rounded-full bg-fg px-1.5 py-1 shadow-md"
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 500, damping: 20 }}
      >
        {[0, 1, 2].map((k) => (
          <motion.span key={k} className="size-1 rounded-full bg-bg" animate={{ y: [0, -2.5, 0], opacity: [0.5, 1, 0.5] }} transition={{ duration: 0.8, repeat: Infinity, delay: k * 0.15 }} />
        ))}
      </motion.span>
      {hard && (
        // A little robot hand rubbing the top of its head.
        <motion.svg
          viewBox="0 0 20 20"
          className="absolute -top-1.5 -left-1.5 z-10 size-[55%]"
          style={{ transformOrigin: '80% 80%' }}
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 0, 1, 1, 1, 0], rotate: [0, 0, -18, 12, -18, 0], x: [0, 0, -1, 1, -1, 0] }}
          transition={{ duration: 2.4, repeat: Infinity, times: [0, 0.35, 0.5, 0.65, 0.8, 1] }}
          aria-hidden="true"
        >
          <rect x="11" y="10" width="4" height="9" rx="2" fill="#c9ccd8" stroke="#555" strokeWidth="0.8" />
          <rect x="6" y="5" width="10" height="7" rx="3" fill="#e5e7ef" stroke="#555" strokeWidth="0.8" />
          <path d="M7 5 V2.5 M9.5 5 V2 M12 5 V2.3 M14.5 5.5 V3" stroke="#555" strokeWidth="1.6" strokeLinecap="round" />
        </motion.svg>
      )}
    </>
  )
}
