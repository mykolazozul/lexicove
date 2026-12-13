import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { botLine, type Moment } from '../../lib/board/botTalk'
import { botById } from '../../lib/board/bots'
import { useBoardLook } from '../../lib/board/look'
import { sideToMove, type End, type Session } from '../../lib/board/session'
import type { ChessState } from '../../lib/board/chess'
import type { CheckersState } from '../../lib/board/checkers'
import type { BgState } from '../../lib/board/backgammon'
import type { ShipState } from '../../lib/board/battleship'
import type { DominoState } from '../../lib/board/dominoes'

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
export function useBotTalk(session: Session, end: End | null, talker: number | null, botId: string | undefined, myTurn: boolean) {
  const { i18n } = useTranslation()
  const on = useBoardLook((l) => l.botTalk)
  const [talk, setTalk] = useState<{ text: string; key: number } | null>(null)
  const persona = botById(botId)
  const talkerSide = talker === null ? -1 : session.sides.findIndex((m) => m.includes(talker))
  const active = on !== false && persona !== undefined && talkerSide >= 0

  const say = (moment: Moment, chance = 1) => {
    if (!active || Math.random() > chance) return
    setTalk({ text: botLine(persona.id, moment, i18n.language), key: Date.now() })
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
  const last = useRef<{ side: number; mats: Array<number | null>; ended: boolean }>({ side: sideToMove(session), mats: session.sides.map((_, i) => material(session, i)), ended: Boolean(end) })
  useEffect(() => {
    const before = last.current
    const mats = session.sides.map((_, i) => material(session, i))
    last.current = { side: sideToMove(session), mats, ended: Boolean(end) }
    if (end) {
      if (before.ended) return
      say(end.winners.length === 0 ? 'draw' : talker !== null && end.winners.includes(talker) ? 'win' : 'loss')
      return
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
