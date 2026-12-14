// One board game being played (src/components/board/BoardPlay.tsx), whatever the game: who sits
// where, whose turn it is, the clock, and the end. Sides are the teams: white and black in chess
// and draughts (two friends can share a side in co-op, moving in turn), each player or each pair
// in dominoes. Slots are the seats: me, a friend online, a friend on this device, or the bot.

import { chessBotMove, chessResult, legalMoves, newChess, playChess, type ChessMove, type ChessState, type ChessVariant } from './chess'
import { checkersBotMove, checkersResult, legalCheckers, newCheckers, playCheckers, type CheckersMove, type CheckersState, type CheckersVariant } from './checkers'
import { dominoBotMove, newDominoes, playDominoes, teamOf, type DominoMove, type DominoState, type DominoVariant } from './dominoes'
import { newTtt, playTtt, tttBotMove, type TttState, type TttVariant } from './tictactoe'
import { bgBotMove, newBackgammon, playBg, type BgMove, type BgState, type BgVariant } from './backgammon'
import { newBattleship, playShips, randomFleet, shipsBotMove, type ShipMove, type ShipState, type ShipVariant } from './battleship'
import { newPool, playPool, poolBotMove, type PoolMove, type PoolState, type PoolVariant } from './pool'
import { chameleonBotMove, newChameleon, playChameleon, type ChamMove, type ChamState, type ChameleonVariant } from './chameleon'
import { actorOf, newTown, playTown, townBotMove, type TownMove, type TownState, type TownVariant } from './town'

export type BoardGame = 'chess' | 'checkers' | 'dominoes' | 'tictactoe' | 'backgammon' | 'battleship' | 'town' | 'chameleon' | 'billiards'
export const BOARD_GAMES: BoardGame[] = ['town', 'chameleon', 'billiards', 'chess', 'checkers', 'backgammon', 'battleship', 'tictactoe', 'dominoes']
export type Level = 'easy' | 'normal' | 'hard'
export type Variant = ChessVariant | CheckersVariant | DominoVariant | TttVariant | BgVariant | ShipVariant | TownVariant | ChameleonVariant | PoolVariant
export type AnyMove = ChessMove | CheckersMove | DominoMove | number | BgMove | ShipMove | TownMove | ChamMove | PoolMove
export type AnyState = ChessState | CheckersState | DominoState | TttState | BgState | ShipState | TownState | ChamState | PoolState

/** Games where co-op (two friends against the bot) and the clock make sense. */
export const HAS_COOP: Record<BoardGame, boolean> = { chess: true, checkers: true, dominoes: true, tictactoe: true, backgammon: true, battleship: false, town: false, chameleon: false, billiards: false }
export const HAS_CLOCK: Record<BoardGame, boolean> = { chess: true, checkers: true, dominoes: true, tictactoe: true, backgammon: true, battleship: false, town: false, chameleon: false, billiards: false }
/** Games played by two sides with a colour to pick. */
export const TWO_SIDES = (game: BoardGame) => game !== 'dominoes' && game !== 'town' && game !== 'chameleon'
/** Games for two to four players, each on their own. */
export const MANY_PLAYERS = (game: BoardGame) => game === 'dominoes' || game === 'town' || game === 'chameleon'

export type Slot = { kind: 'me' | 'local' | 'bot' | 'user'; userId?: string }
/** Time per side in ms, `inc` added after each move; `at` is when the current turn's time began. */
export type Clock = { base: number; inc: number; left: number[]; at: number | null }
export type End = { winners: number[]; reason: string }

export type Session = {
  game: BoardGame
  variant: Variant
  level: Level
  slots: Slot[]
  /** Which slots play for each side, in the order they take turns. */
  sides: number[][]
  g: AnyState
  /** Turns taken so far (dominoes: plays and passes, not draws from the stock). */
  turns: number
  clock: Clock | null
  end: End | null
  /** Online, across rematches: wins per account ('bot' for the bot) and draws so far. */
  series?: { wins: Record<string, number>; draws: number }
  /** Online: a player away two minutes loses (a technical win); false plays without it. */
  leaveTimer?: boolean
}

export const VARIANTS: Record<BoardGame, Variant[]> = {
  chess: ['classic', 'koth', 'threeCheck', 'antichess', 'pawns', 'odds'],
  checkers: ['ukrainian', 'english', 'international', 'giveaway'],
  dominoes: ['draw', 'block', 'fives'],
  tictactoe: ['ttt3', 'ttt4', 'gomoku10', 'gomoku15', 'gomoku19', 'ultimate'],
  backgammon: ['short', 'long'],
  battleship: ['fleet', 'fleetSmall', 'fleetBonus'],
  town: ['townClassic', 'townQuick'],
  chameleon: ['chamClassic', 'chamStack', 'chamDrawUntil', 'chamSevenZero'],
  billiards: ['poolEight', 'poolNine', 'poolAmerican', 'poolQuick'],
}

/** Time controls offered: none, or minutes per side with seconds added per move. */
export const CLOCKS = [null, { base: 1, inc: 0 }, { base: 3, inc: 2 }, { base: 5, inc: 0 }, { base: 10, inc: 5 }] as const

export function newSession(o: { game: BoardGame; variant: Variant; level: Level; slots: Slot[]; sides: number[][]; clock?: { base: number; inc: number } | null; pairs?: boolean }): Session {
  const g: AnyState =
    o.game === 'chess'
      ? newChess(o.variant as ChessVariant)
      : o.game === 'checkers'
        ? newCheckers(o.variant as CheckersVariant)
        : o.game === 'tictactoe'
          ? newTtt(o.variant as TttVariant)
          : o.game === 'backgammon'
            ? newBackgammon(o.variant as BgVariant)
            : o.game === 'battleship'
              ? newBattleship(o.variant as ShipVariant)
              : o.game === 'town'
                ? newTown(o.variant as TownVariant, o.slots.length)
                : o.game === 'chameleon'
                  ? newChameleon(o.variant as ChameleonVariant, o.slots.length)
                  : o.game === 'billiards'
                    ? newPool(o.variant as PoolVariant)
                : newDominoes(o.variant as DominoVariant, o.slots.length, o.pairs)
  const clock = o.clock ? { base: o.clock.base * 60_000, inc: o.clock.inc * 1000, left: o.sides.map(() => o.clock!.base * 60_000), at: null } : null
  return { game: o.game, variant: o.variant, level: o.level, slots: o.slots, sides: o.sides, g, turns: 0, clock, end: null }
}

/** The side whose turn it is. */
export function sideToMove(s: Session): number {
  if (s.game === 'dominoes') return (s.g as DominoState).turn
  // Town: whoever must answer now (a bid, a trade) or whose turn it is.
  if (s.game === 'town') return actorOf(s.g as TownState)
  if (s.game === 'chameleon') return (s.g as ChamState).turn
  if (s.game === 'billiards') return (s.g as PoolState).turn
  if (s.game === 'tictactoe' || s.game === 'backgammon') return (s.g as TttState | BgState).turn
  if (s.game === 'battleship') {
    const b = s.g as ShipState
    // While placing ships, the first side still placing.
    return b.phase === 'place' ? (b.placed[0] ? 1 : 0) : b.turn
  }
  return (s.g as ChessState | CheckersState).turn === 'w' ? 0 : 1
}

/** The slot whose turn it is: in co-op, the side's players take turns. */
export function slotToMove(s: Session): number {
  const members = s.sides[sideToMove(s)]!
  if (s.game === 'dominoes' || s.game === 'town' || s.game === 'chameleon') return members[0]!
  return members[Math.floor(s.turns / 2) % members.length]!
}

export function legal(s: Session): AnyMove[] {
  if (s.end) return []
  if (s.game === 'chess') return legalMoves(s.g as ChessState)
  if (s.game === 'checkers') return legalCheckers(s.g as CheckersState)
  return []
}

export function engineEnd(s: Session): End | null {
  if (s.game === 'tictactoe') {
    const g = s.g as TttState
    return g.over ? { winners: g.winner === null ? [] : s.sides[g.winner]!, reason: g.winner === null ? 'full' : 'line' } : null
  }
  if (s.game === 'backgammon') {
    const g = s.g as BgState
    return g.winner === null ? null : { winners: s.sides[g.winner]!, reason: g.gammon ? 'gammon' : 'borneOff' }
  }
  if (s.game === 'battleship') {
    const g = s.g as ShipState
    return g.winner === null ? null : { winners: s.sides[g.winner]!, reason: 'fleetSunk' }
  }
  if (s.game === 'billiards') {
    const g = s.g as PoolState
    return g.winner === null ? null : { winners: s.sides[g.winner]!, reason: `pool_${g.reason}` }
  }
  if (s.game === 'chameleon') {
    const g = s.g as ChamState
    return g.winner === null ? null : { winners: s.sides[g.winner]!, reason: 'emptyHand' }
  }
  if (s.game === 'town') {
    const g = s.g as TownState
    return g.winner === null ? null : { winners: s.sides[g.winner]!, reason: g.reason === 'richest' ? 'richest' : 'lastStanding' }
  }
  if (s.game === 'chess') {
    const r = chessResult(s.g as ChessState)
    if (!r.over) return null
    return { winners: r.winner === null ? [] : s.sides[r.winner === 'w' ? 0 : 1]!, reason: r.reason }
  }
  if (s.game === 'checkers') {
    const r = checkersResult(s.g as CheckersState)
    if (!r.over) return null
    return { winners: r.winner === null ? [] : s.sides[r.winner === 'w' ? 0 : 1]!, reason: r.reason }
  }
  const d = s.g as DominoState
  if (!d.over) return null
  if (d.over.winner === null) return { winners: [], reason: d.over.reason }
  const winners = s.slots.map((_, i) => i).filter((i) => teamOf(d, i) === d.over!.winner)
  return { winners, reason: d.over.reason }
}

/** The players who lose when `slot` runs out of time or gives up: the rest win. */
export function endBy(s: Session, loserSlot: number, reason: 'timeout' | 'resigned' | 'left'): End {
  const loserSide = s.sides.findIndex((members) => members.includes(loserSlot))
  if (s.game === 'dominoes' && (s.g as DominoState).pairs) {
    const team = teamOf(s.g as DominoState, loserSlot)
    return { winners: s.slots.map((_, i) => i).filter((i) => teamOf(s.g as DominoState, i) !== team), reason }
  }
  return { winners: s.sides.flatMap((members, side) => (side === loserSide ? [] : members)), reason }
}

/** Plays a move; `now` (ms) runs the clock. */
export function apply(s: Session, move: AnyMove, now = Date.now()): Session {
  const side = sideToMove(s)
  let g: AnyState
  if (s.game === 'chess') g = playChess(s.g as ChessState, move as ChessMove)
  else if (s.game === 'checkers') g = playCheckers(s.g as CheckersState, move as CheckersMove)
  else if (s.game === 'tictactoe') g = playTtt(s.g as TttState, move as number)
  else if (s.game === 'backgammon') g = playBg(s.g as BgState, move as BgMove)
  else if (s.game === 'battleship') g = playShips(s.g as ShipState, move as ShipMove)
  else if (s.game === 'town') g = playTown(s.g as TownState, move as TownMove)
  else if (s.game === 'chameleon') g = playChameleon(s.g as ChamState, move as ChamMove)
  else if (s.game === 'billiards') g = playPool(s.g as PoolState, move as PoolMove)
  else g = playDominoes(s.g as DominoState, move as DominoMove)
  // A turn is over when the move hands it to the other side (a hit at sea or a drawn domino doesn't).
  const turn = sideToMove({ ...s, g }) !== side
  let clock = s.clock
  if (clock) {
    const left = clock.left.slice()
    if (clock.at !== null) left[side] = left[side]! - (now - clock.at)
    if (turn && clock.at !== null) left[side] = left[side]! + clock.inc
    clock = { ...clock, left, at: now }
  }
  const next: Session = { ...s, g, turns: s.turns + (turn ? 1 : 0), clock }
  if (clock && clock.left[side]! <= 0) return { ...next, end: endBy(s, slotToMove(s), 'timeout') }
  next.end = engineEnd(next)
  return next
}

/** Time left now for a side. */
export function timeLeft(s: Session, side: number, now = Date.now()): number {
  if (!s.clock) return Infinity
  const left = s.clock.left[side]!
  if (s.end || s.clock.at === null || side !== sideToMove(s)) return left
  return left - (now - s.clock.at)
}

export function botMove(s: Session): AnyMove {
  if (s.game === 'chess') return chessBotMove(s.g as ChessState, s.level)
  if (s.game === 'checkers') return checkersBotMove(s.g as CheckersState, s.level)
  if (s.game === 'tictactoe') return tttBotMove(s.g as TttState, s.level)
  if (s.game === 'backgammon') return bgBotMove(s.g as BgState, s.level)
  if (s.game === 'battleship') {
    const g = s.g as ShipState
    if (g.phase === 'place') return { kind: 'place', side: sideToMove(s) as 0 | 1, ships: randomFleet(g.variant) }
    return shipsBotMove(g, s.level)
  }
  if (s.game === 'town') return townBotMove(s.g as TownState, s.level)
  if (s.game === 'chameleon') return chameleonBotMove(s.g as ChamState, s.level)
  if (s.game === 'billiards') return poolBotMove(s.g as PoolState, s.level)
  return dominoBotMove(s.g as DominoState, s.level)
}

/** Seats for a game: `opponent` decides who sits where. */
export type Opponent = 'bot' | 'local' | 'friend' | 'coop'

export function seatsFor(game: BoardGame, opponent: Opponent, o: { friends: string[]; players: number; pairs: boolean; me: string | null; /** Co-op: a bot joins our side too. */ teamBot?: boolean }): { slots: Slot[]; sides: number[][] } {
  const meSlot: Slot = { kind: 'me', userId: o.me ?? undefined }
  if (!MANY_PLAYERS(game)) {
    if (opponent === 'bot') return { slots: [meSlot, { kind: 'bot' }], sides: [[0], [1]] }
    if (opponent === 'local') return { slots: [meSlot, { kind: 'local' }], sides: [[0], [1]] }
    if (opponent === 'friend') return { slots: [meSlot, { kind: 'user', userId: o.friends[0] }], sides: [[0], [1]] }
    // Co-op: me and a friend take turns on white against the bot; with a bot teammate, it takes
    // its turns on our side too.
    if (o.teamBot) return { slots: [meSlot, { kind: 'user', userId: o.friends[0] }, { kind: 'bot' }, { kind: 'bot' }], sides: [[0, 1, 2], [3]] }
    return { slots: [meSlot, { kind: 'user', userId: o.friends[0] }, { kind: 'bot' }], sides: [[0, 1], [2]] }
  }
  const count = o.pairs && game === 'dominoes' ? 4 : Math.min(4, Math.max(2, o.players))
  const slots: Slot[] = [meSlot]
  if (opponent === 'local') for (let i = 1; i < count; i++) slots.push({ kind: 'local' })
  else if (opponent === 'bot') for (let i = 1; i < count; i++) slots.push({ kind: 'bot' })
  else if (opponent === 'coop') {
    // Pairs: my partner (seat 2, opposite me) is my friend; the other pair are bots.
    slots.push({ kind: 'bot' }, { kind: 'user', userId: o.friends[0] }, { kind: 'bot' })
  } else {
    for (const f of o.friends.slice(0, count - 1)) slots.push({ kind: 'user', userId: f })
    while (slots.length < count) slots.push({ kind: 'bot' })
  }
  return { slots, sides: slots.map((_, i) => [i]) }
}
