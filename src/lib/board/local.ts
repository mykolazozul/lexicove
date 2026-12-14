import type { Seat } from '../../components/board/BoardPlay'
import { newSession, type BoardGame, type Session } from './session'

/** A game played on this device, kept as it goes (one per game). */
export type Saved = {
  session: Session
  seats: Seat[]
  /** When it was last saved (ms), to tell which copy is newer. */
  savedAt?: number
  /** A person has made a move: until then the game isn't kept (left at once, it's simply gone). */
  touched?: boolean
}

export const savedKey = (game: BoardGame) => `lexicove-board-${game}`

const OPEN_KEY = 'lexicove-board-open'
export function openGame(): string | null {
  try {
    return sessionStorage.getItem(OPEN_KEY)
  } catch {
    return null
  }
}
export function setOpenGame(game: string | null) {
  try {
    if (game) sessionStorage.setItem(OPEN_KEY, game)
    else sessionStorage.removeItem(OPEN_KEY)
  } catch {
    // Without session storage a reload shows the setup, with "Continue".
  }
}

export function readSaved(game: BoardGame): Saved | null {
  try {
    const raw = localStorage.getItem(savedKey(game))
    if (!raw) return null
    const saved = JSON.parse(raw) as Saved
    // The clock stood still while the game was put away: it goes on from now.
    const clock = saved.session.clock
    if (clock && clock.at !== null) saved.session = { ...saved.session, clock: { ...clock, at: Date.now() } }
    return saved
  } catch {
    return null
  }
}

/**
 * Games against bots finished on this device lately, for "Recent" on the games page: what was
 * played and with whom, enough to set the same game up again.
 */
export type LocalRecent = {
  game: BoardGame
  variant: string
  level: Session['level']
  slots: Session['slots']
  sides: Session['sides']
  clock: { base: number; inc: number } | null
  pairs: boolean
  seats: Seat[]
  result: 'won' | 'lost' | 'draw'
  at: number
}
const RECENT_KEY = 'lexicove-board-recent'

export function localRecent(): LocalRecent[] {
  try {
    return (JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as LocalRecent[]).filter((r) => Date.now() - r.at < 7 * 86_400_000)
  } catch {
    return []
  }
}

/** Remember a finished game against bots (not friends on one device). */
export function rememberLocal(saved: Saved) {
  const s = saved.session
  if (!s.end || !s.slots.some((x) => x.kind === 'bot') || s.slots.some((x) => x.kind === 'local')) return
  const me = s.slots.findIndex((x) => x.kind === 'me')
  const entry: LocalRecent = {
    game: s.game,
    variant: s.variant,
    level: s.level,
    slots: s.slots,
    sides: s.sides,
    clock: s.clock ? { base: s.clock.base / 60_000, inc: s.clock.inc / 1000 } : null,
    pairs: s.game === 'dominoes' && Boolean((s.g as { pairs?: boolean }).pairs),
    seats: saved.seats,
    result: s.end.winners.length === 0 ? 'draw' : s.end.winners.includes(me) ? 'won' : 'lost',
    at: Date.now(),
  }
  const same = (r: LocalRecent) => r.game === entry.game && r.variant === entry.variant && r.level === entry.level
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify([entry, ...localRecent().filter((r) => !same(r))].slice(0, 6)))
  } catch {
    // Without storage there is just no list.
  }
}

/** Set the same game up again and open it: the game's page picks it up as one going on. */
export function playLocalAgain(r: LocalRecent): string {
  const session = newSession({ game: r.game, variant: r.variant as Session['variant'], level: r.level, slots: r.slots, sides: r.sides, clock: r.clock, pairs: r.pairs })
  try {
    localStorage.setItem(savedKey(r.game), JSON.stringify({ session, seats: r.seats }))
  } catch {
    // Falls back to the setup.
  }
  setOpenGame(r.game)
  return `/board/${r.game}`
}
