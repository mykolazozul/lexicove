// A rematch of a finished online game: the same players and rules, the sides swapped (whoever
// moved second moves first), and the series score carried on. The server makes sure there is
// only one rematch however many ask (board_rematch).

import { matches, type Match } from './matches'
import { endBy, newSession, slotToMove, TWO_SIDES, type Session } from './session'

/** The series score once this game is counted: its winners (by account) get a point, a draw is a draw. */
export function seriesAfter(match: Match): { wins: Record<string, number>; draws: number } {
  const before = match.state.series ?? { wins: {}, draws: 0 }
  const end = match.result === 'resigned' || match.result === 'timeout' || match.result === 'left' ? endBy(match.state, match.loser_slot ?? 0, match.result) : match.state.end
  if (!end) return before
  if (end.winners.length === 0) return { ...before, draws: before.draws + 1 }
  const wins = { ...before.wins }
  for (const id of new Set(end.winners.map((slot) => match.slots[slot] ?? 'bot'))) wins[id] = (wins[id] ?? 0) + 1
  return { wins, draws: before.draws }
}

/** Asks for the rematch (or joins the one already asked for) and gives its id. */
export function startRematch(match: Match): Promise<string> {
  const s = match.state
  const sides = TWO_SIDES(s.game) && s.sides.length === 2 ? [s.sides[1]!, s.sides[0]!] : s.sides
  const again: Session = {
    ...newSession({ game: s.game, variant: s.variant, level: s.level, slots: s.slots, sides, clock: s.clock ? { base: s.clock.base / 60_000, inc: s.clock.inc / 1000 } : null, pairs: (s.g as { pairs?: boolean }).pairs }),
    series: seriesAfter(match),
    leaveTimer: s.leaveTimer,
  }
  return matches.rematch(match.id, again, slotToMove(again))
}
