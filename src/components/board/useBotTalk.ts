import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { botLine, type Moment } from '../../lib/board/botTalk'
import { botById } from '../../lib/board/bots'
import { useBoardLook } from '../../lib/board/look'
import { sideToMove, type End, type Session } from '../../lib/board/session'
import { inCheck, type ChessState } from '../../lib/board/chess'
import type { CheckersState } from '../../lib/board/checkers'
import type { BgState } from '../../lib/board/backgammon'
import type { ShipState } from '../../lib/board/battleship'
import type { DominoState } from '../../lib/board/dominoes'
import { worth, type TownState } from '../../lib/board/town'

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }

/** What a side still has, in each game's terms (more is better), or null where it means nothing. */
function material(s: Session, side: number): number | null {
  switch (s.game) {
    case 'chess':
      return (s.g as ChessState).board.reduce((sum, p) => (p && (p === p.toUpperCase()) === (side === 0) ? sum + (VALUE[p.toLowerCase()] ?? 0) : sum), 0)
    case 'checkers':
      return (s.g as CheckersState).board.reduce((sum, p) => (p && (p.toLowerCase() === 'w') === (side === 0) ? sum + (p === p.toUpperCase() ? 2 : 1) : sum), 0)
    case 'backgammon':
      return -(s.g as BgState).bar[side as 0 | 1]
    case 'battleship': {
      const g = s.g as ShipState
      return -g.shots[1 - side]!.filter((v) => v === 'h' || v === 's').length
    }
    case 'billiards':
      return ((s.g as { potted?: number[][] }).potted?.[side] ?? []).length
    case 'chameleon':
      return -(s.g as { hands: number[][] }).hands[s.sides[side]![0]!]!.length
    case 'town':
      return worth(s.g as TownState, side)
    case 'dominoes':
      return -(s.g as DominoState).hands[s.sides[side]![0]!]!.length
    default:
      return null
  }
}

/**
 * A bot's words during a game: a line now and then, in its character, at the moments that
 * matter (start, a take, a loss, a long think, the end). One bot speaks: the first one there.
 */
export function useBotTalk(session: Session, end: End | null, talker: number | null, botId: string | undefined, myTurn: boolean, playerName?: string) {
  const { i18n } = useTranslation()
  const on = useBoardLook((l) => l.botTalk)
  const [talk, setTalk] = useState<{ text: string; key: number } | null>(null)
  const persona = botById(botId)
  const talkerSide = talker === null ? -1 : session.sides.findIndex((m) => m.includes(talker))
  const active = on !== false && persona !== undefined && talkerSide >= 0

  const say = (moment: Moment, chance = 1) => {
    if (!active || Math.random() > chance) return
    const text = botLine(persona.id, moment, i18n.language, Math.random, playerName)
    if (text) setTalk({ text, key: Date.now() })
  }

  // The line fades after a few seconds.
  useEffect(() => {
    if (!talk) return
    const id = window.setTimeout(() => setTalk(null), 3800)
    return () => window.clearTimeout(id)
  }, [talk])

  // Hello at the start of a fresh game.
  useEffect(() => {
    if (session.turns !== 0 || end) return
    const id = window.setTimeout(() => say('start'), 700)
    return () => window.clearTimeout(id)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // After each change: who moved, and whether anything was taken.
  const sunkOf = (s: Session) => (s.game === 'battleship' ? [(s.g as ShipState).sunk[0].length, (s.g as ShipState).sunk[1].length] : undefined)
  const last = useRef<{ side: number; mats: Array<number | null>; ended: boolean; sunk?: number[]; kings?: number[]; dominoLast?: unknown; ep?: number }>({ side: sideToMove(session), mats: session.sides.map((_, i) => material(session, i)), ended: Boolean(end), sunk: sunkOf(session), ep: session.game === 'chess' ? (session.g as ChessState).ep : undefined })
  useEffect(() => {
    const before = last.current
    const mats = session.sides.map((_, i) => material(session, i))
    last.current = { side: sideToMove(session), mats, ended: Boolean(end), sunk: before.sunk, kings: before.kings, dominoLast: (session.g as DominoState).last ?? before.dominoLast, ep: session.game === 'chess' ? (session.g as ChessState).ep : undefined }
    if (end) {
      if (before.ended) return
      say(end.winners.length === 0 ? 'draw' : talker !== null && end.winners.includes(talker) ? 'win' : 'loss')
      return
    }
    // A check in chess, a ship gone in sea battle: their own words, before anything else.
    // Castling (the bot's), a new draughts king (either side), a domino double (the bot's).
    // Town: buying, rent either way, building, a jam, an auction won.
    if (session.game === 'town') {
      const ev = (session.g as TownState).events ?? []
      const me = talkerSide
      if (ev.some((e) => e.kind === 'won' && e.player === me)) return say('auctionWon', 0.8)
      if (ev.some((e) => e.kind === 'buy' && e.player === me)) return say('buyPlot', 0.6)
      if (ev.some((e) => e.kind === 'build' && e.player === me)) return say('built', 0.5)
      if (ev.some((e) => e.kind === 'jam' && e.player === me)) return say('jammed', 0.8)
      if (ev.some((e) => e.kind === 'rent' && e.to === me && e.amount > 0)) return say('gotRent', 0.7)
      if (ev.some((e) => e.kind === 'rent' && e.player === me && e.amount > 0)) return say('paidRent', 0.6)
    }
    // A pawn promoted, or taken en passant (onto the square the last double step jumped over).
    if (session.game === 'chess') {
      const g = session.g as ChessState
      const m = g.last
      const mine = before.side === talkerSide
      if (m?.promo) return say(mine ? 'promote' : 'promoted', 0.9)
      if (m && before.ep !== undefined && before.ep >= 0 && m.to === before.ep && g.board[m.to]?.toLowerCase() === 'p') return say(mine ? 'passant' : 'passanted', 0.95)
    }
    if (session.game === 'chess' && before.side === talkerSide) {
      const h = (session.g as ChessState).history
      if (h.length && h[h.length - 1]!.startsWith('O-O') && !(inCheck(session.g as ChessState))) return say('castle', 0.85)
    }
    if (session.game === 'checkers') {
      const kings = (side: number) => (session.g as CheckersState).board.filter((p) => p && p === p.toUpperCase() && (p.toLowerCase() === 'w') === (side === 0)).length
      const now = session.sides.map((_, i) => kings(i))
      const was = before.kings ?? now
      last.current.kings = now
      if (now[talkerSide]! > was[talkerSide]!) return say('crown', 0.9)
      if (now.some((n, i) => i !== talkerSide && n > was[i]!)) return say('crowned', 0.85)
    }
    if (session.game === 'dominoes') {
      const l = (session.g as DominoState).last
      if (l && l.player === talker && l.move.kind === 'play' && l.move.tile[0] === l.move.tile[1] && l !== before.dominoLast) {
        last.current.dominoLast = l
        return say('double', 0.6)
      }
    }
    if (session.game === 'chess') {
      const g = session.g as ChessState
      if (inCheck(g)) {
        const checkedSide = g.turn === 'w' ? 0 : 1
        say(checkedSide === talkerSide ? 'checked' : 'check', checkedSide === talkerSide ? 0.8 : 0.9)
        return
      }
    }
    if (session.game === 'battleship') {
      const g = session.g as ShipState
      const lastSunk = last.current.sunk ?? [0, 0]
      const sunk = [g.sunk[0].length, g.sunk[1].length]
      last.current.sunk = sunk
      if (sunk[talkerSide]! > lastSunk[talkerSide]!) return say('sink', 0.9)
      if (sunk.some((n, i) => i !== talkerSide && n > lastSunk[i]!)) return say('sunk', 0.9)
    }
    const dropped = (side: number) => side >= 0 && before.mats[side] !== null && mats[side] !== null && mats[side]! < before.mats[side]!
    const others = session.sides.map((_, i) => i).filter((i) => i !== talkerSide)
    if (before.side === talkerSide) {
      if (others.some(dropped)) say('capture', 0.6)
      else if (before.side !== last.current.side) say('move', 0.12)
    } else if (dropped(talkerSide)) {
      say('ouch', 0.6)
    }
  }, [session, end]) // eslint-disable-line react-hooks/exhaustive-deps

  // The player thinking long on their turn: once a turn, maybe.
  useEffect(() => {
    if (!myTurn || end) return
    const id = window.setTimeout(() => say('slow', 0.6), 25_000)
    return () => window.clearTimeout(id)
  }, [myTurn, session.turns, end]) // eslint-disable-line react-hooks/exhaustive-deps

  return { talk, talkerSide }
}
