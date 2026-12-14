// Board games with friends online (supabase/migrations/20261212130000_board_games.sql): the
// match row holds the whole Session; every move sends the new state with the version it was
// played on, so two screens can never both move from the same position.

import type { PublicCard } from '../community'
import { supabase } from '../supabase'
import type { BoardGame, Level, Session } from './session'

export type BoardPlayer = { user: PublicCard; slot: number; state: 'invited' | 'joined' | 'declined' | 'left'; /** The player's last sign of life (a ping or a move). */ last_seen?: string }
export type Match = {
  id: string
  host: string
  game: BoardGame
  variant: string
  slots: string[]
  next: number
  state: Session
  status: 'lobby' | 'playing' | 'done' | 'cancelled'
  result: 'over' | 'resigned' | 'timeout' | 'left' | null
  loser_slot: number | null
  version: number
  deadline: string | null
  created_at: string
  now: string
  me: string
  players: BoardPlayer[]
  /** The rematch of a finished game, once someone asked for it, and who did. */
  rematch: string | null
  rematch_by: string | null
  /** I'm only watching this game (a friend invited me); and who else is watching. */
  watching: boolean
  watchers: PublicCard[]
}
/** A line of the game's chat (already through the word filter). */
export type BoardLine = { id: number; user_id: string; body: string; created_at: string }
/** The reactions a player can flash during a game, drawn in Lexicove's own style (components/Emoji). */
export const GAME_REACTIONS = ['👍', '👏', '😂', '😮', '🔥', '🤔', '😢', '😡', '🎉', '🤝', '😱', '👋'] as const

export type BoardInvite = { id: string; game: BoardGame; variant: string; host: PublicCard; created_at: string; bots?: number; level?: Level }
export type MyMatch = { id: string; game: BoardGame; variant: string; status: 'lobby' | 'playing' | 'done'; updated_at: string; my_turn: boolean; others: PublicCard[]; bots?: number; level?: Level }

export class BoardError extends Error {
  constructor(public code: string) {
    super(code)
  }
}

async function call<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new BoardError('offline')
  const { data, error } = await supabase.rpc(name, args)
  if (error) {
    const known = ['not_friends', 'match_gone', 'stale', 'not_your_turn', 'too_fast', 'bad_players'].find((code) => error.message.includes(code))
    throw new BoardError(known ?? 'unknown')
  }
  return data as T
}

/** The seats as the server keeps them: a user's id, or 'bot' (a friend on this device can't play online). */
export function serverSlots(s: Session, me: string): string[] {
  return s.slots.map((slot) => (slot.kind === 'bot' ? 'bot' : slot.kind === 'me' ? me : (slot.userId ?? 'bot')))
}

export const matches = {
  create: (s: Session, me: string, next: number) =>
    call<string>('board_create', { p_game: s.game, p_variant: s.variant, p_slots: serverSlots(s, me), p_state: s, p_next: next }),
  respond: (id: string, accept: boolean) => call<void>('board_respond', { p_match: id, p_accept: accept }),
  move: (id: string, version: number, state: Session, next: number, over: boolean, leftMs: number | null) =>
    call<number>('board_move', { p_match: id, p_version: version, p_state: state, p_next: next, p_over: over, p_left_ms: leftMs === null || !Number.isFinite(leftMs) ? null : Math.round(leftMs) }),
  resign: (id: string) => call<void>('board_resign', { p_match: id }),
  /** Left before anyone moved: off my list, and called off once everyone has left. */
  abandon: (id: string) => call<boolean>('board_abandon', { p_match: id }),
  flag: (id: string) => call<boolean>('board_flag', { p_match: id }),
  /** "Still here" every 20 seconds while a game is open. */
  ping: (id: string) => call<void>('board_ping', { p_match: id }),
  /** A technical win: the other player has been away two minutes. */
  claim: (id: string) => call<boolean>('board_claim', { p_match: id }),
  state: (id: string) => call<Match | null>('board_state', { p_match: id }),
  invites: () => call<BoardInvite[]>('board_invites'),
  mine: () => call<MyMatch[]>('board_mine'),
  /** A rematch: the first to ask creates it, everyone after joins that same one (it then starts). */
  rematch: (id: string, state: Session, next: number) => call<string>('board_rematch', { p_match: id, p_state: state, p_next: next }),
  /** Sea battle: my fleet goes to the server, and every shot is answered there. */
  seaPlace: (id: string, fleet: number[][]) => call<void>('sea_place', { p_match: id, p_fleet: fleet }),
  seaFire: (id: string, kind: 'fire' | 'radar' | 'double', cell: number | null) => call<string>('sea_fire', { p_match: id, p_kind: kind, p_cell: cell }),
  /** My own fleet in a sea battle (nobody else can read it). */
  async myFleet(id: string): Promise<number[][] | null> {
    if (!supabase) return null
    const { data } = await supabase.from('board_secrets').select('fleet').eq('match', id).maybeSingle()
    return (data?.fleet as number[][] | undefined) ?? null
  },

  /**
   * Calls back whenever the match changes; the mover also nudges the others over the socket at
   * once. The same socket carries the reactions (never stored) and new chat lines.
   */
  watch(
    id: string,
    onChange: () => void,
    onReact?: (from: string, emoji: string) => void,
    onLine?: (line: BoardLine) => void,
  ): { stop: () => void; nudge: () => void; react: (from: string, emoji: string) => void } {
    if (!supabase) return { stop: () => {}, nudge: () => {}, react: () => {} }
    const channel = supabase
      .channel(`board:${id}`, { config: { broadcast: { self: false } } })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'board_matches', filter: `id=eq.${id}` }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'board_players', filter: `match=eq.${id}` }, onChange)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'board_chat', filter: `match=eq.${id}` }, (event) => onLine?.(event.new as BoardLine))
      .on('broadcast', { event: 'nudge' }, onChange)
      .on('broadcast', { event: 'react' }, (event) => {
        const { from, emoji } = (event.payload ?? {}) as { from?: string; emoji?: string }
        // Only the reactions offered, nothing else, is ever shown.
        if (typeof from === 'string' && GAME_REACTIONS.includes(emoji as (typeof GAME_REACTIONS)[number])) onReact?.(from, emoji!)
      })
      .subscribe()
    return {
      stop: () => void supabase?.removeChannel(channel),
      nudge: () => void channel.send({ type: 'broadcast', event: 'nudge', payload: {} }).catch(() => {}),
      react: (from, emoji) => void channel.send({ type: 'broadcast', event: 'react', payload: { from, emoji } }).catch(() => {}),
    }
  },

  /** The game's chat so far (the last 60 lines). */
  async lines(id: string): Promise<BoardLine[]> {
    if (!supabase) return []
    const { data } = await supabase.from('board_chat').select('id, user_id, body, created_at').eq('match', id).order('id', { ascending: false }).limit(60)
    return ((data ?? []) as BoardLine[]).reverse()
  },
  say: (id: string, text: string) => call<void>('board_say', { p_match: id, p_text: text }),
  /** Friends invited to watch a game (they see it live and can react, but not move or write). */
  inviteWatchers: (id: string, friends: string[]) => call<number>('board_invite_watchers', { p_match: id, p_friends: friends }),
  watchList: () => call<BoardInvite[]>('board_watch_invites'),
  watchSeen: (id: string) => call<void>('board_watch_seen', { p_match: id }),
  /** Calls back when someone invites me to watch their game. */
  watchWatchInvites(userId: string, onInvite: () => void): () => void {
    if (!supabase) return () => {}
    const channel = supabase
      .channel(`board-watch:${userId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'board_watchers', filter: `user_id=eq.${userId}` }, onInvite)
      .subscribe()
    return () => void supabase?.removeChannel(channel)
  },

  /** Calls back when someone invites me to a match. */
  watchInvites(userId: string, onInvite: () => void): () => void {
    if (!supabase) return () => {}
    const channel = supabase
      .channel(`board-invites:${userId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'board_players', filter: `user_id=eq.${userId}` }, onInvite)
      .subscribe()
    return () => void supabase?.removeChannel(channel)
  },
}
