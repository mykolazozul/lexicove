// Game rooms: any game with up to three friends, the same words for everyone, scores live
// (supabase/migrations/20261206140000_game_rooms.sql). The page listens to the room's rows
// through Realtime and asks for the whole state again whenever one changes.

import type { PublicCard } from './community'
import type { GameId, GameMeta, GameWord } from './games'
import { supabase } from './supabase'

export type RoomPlayer = { user: PublicCard; state: 'invited' | 'joined' | 'declined' | 'left'; score: number | null; finished_at: string | null }

/**
 * Versus: the best score wins. Co-op: everyone's score goes to one goal. Race: the same word for
 * all, first right answer scores. Duo: one crossword shared live, each player holding some clues.
 */
export type RoomMode = 'versus' | 'coop' | 'race' | 'duo'

/** A question in Puzzle for two: show me your clue, or give me its first letter. */
export type DuoAsk = { id: number; from_user: string; to_user: string; entry: string; cell: string; kind: 'clue' | 'letter'; status: 'open' | 'yes' | 'no' }

/** One question of a race, as the server keeps it. */
export type RaceRow = { q: number; opens_at: string; closed_at: string | null; winner: string | null; wrong: string[] }

/** Seconds a race question stays open before anyone may skip it. */
export const RACE_SECONDS = 12

/** A small seeded random, so every player builds the same options for a question. */
export function seeded(seed: string): () => number {
  let h = 2166136261
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    h ^= h >>> 16
    return (h >>> 0) / 4294967296
  }
}

/** Six players in a room at most: the host and five friends. */
export const ROOM_MAX = 6

export type Room = {
  mode: RoomMode
  coop_goal: number
  coop_score: number | null
  coop_won: boolean | null
  id: string
  host: string
  game: GameId
  words: GameWord[]
  status: 'lobby' | 'playing' | 'done' | 'cancelled'
  winner: string | null
  created_at: string
  started_at: string | null
  me: string
  players: RoomPlayer[]
}

export type RoomInvite = { id: string; game: GameId; host: PublicCard; created_at: string; players: number }

export class RoomError extends Error {
  constructor(public code: string) {
    super(code)
  }
}

async function call<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new RoomError('offline')
  const { data, error } = await supabase.rpc(name, args)
  if (error) {
    const known = ['not_friends', 'room_gone', 'need_players', 'too_fast', 'bad_words', 'forbidden', 'bad_players'].find((code) => error.message.includes(code))
    throw new RoomError(known ?? 'unknown')
  }
  return data as T
}

/** How many of the words a room takes: everyone gets the same small pool, so the games match. */
export function roomPool(meta: GameMeta): number {
  if (meta.id === 'wordle') return 1
  if (meta.id === 'crossword' || meta.id === 'search') return 8
  if (meta.id === 'sentence') return 8
  if (meta.id === 'odd') return 24
  return 12
}

/** A fair pool for the room, shuffled once by the host, with long texts cut short. */
export function pickRoomWords(meta: GameMeta, words: readonly GameWord[], size = roomPool(meta)): GameWord[] {
  const list = [...words]
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const swap = list[i]!
    list[i] = list[j]!
    list[j] = swap
  }
  return list.slice(0, Math.max(meta.needs, size)).map((w) => ({
    id: w.id,
    word: w.word.slice(0, 80),
    translation: w.translation.slice(0, 160),
    pronunciation: (w.pronunciation ?? '').slice(0, 80),
    examples: (w.examples ?? '').slice(0, 400),
    explanation: (w.explanation ?? '').slice(0, 200),
    category: (w.category ?? '').slice(0, 60),
  }))
}

/**
 * A room table's change feed, plus a nudge over the same socket: whoever changed something tells
 * the others to look again at once. The nudge carries no data, every read still goes through the
 * checked functions, so nobody learns anything from it they couldn't read anyway.
 */
function watchNudged(name: string, table: string, room: string, onChange: () => void): { stop: () => void; nudge: () => void } {
  if (!supabase) return { stop: () => {}, nudge: () => {} }
  const channel = supabase
    .channel(name, { config: { broadcast: { self: false } } })
    .on('postgres_changes', { event: '*', schema: 'public', table, filter: `room=eq.${room}` }, onChange)
    .on('broadcast', { event: 'nudge' }, onChange)
    .subscribe()
  return {
    stop: () => void supabase?.removeChannel(channel),
    nudge: () => void channel.send({ type: 'broadcast', event: 'nudge', payload: {} }).catch(() => {}),
  }
}

export const rooms = {
  create: (game: GameId, words: GameWord[], friends: string[], mode: RoomMode = 'versus') =>
    call<string>('game_room_create', { p_game: game, p_words: words, p_friends: friends, p_mode: mode }),
  /** More friends into a room still in the lobby (six players at most). */
  invite: (id: string, friends: string[]) => call<void>('game_room_invite', { p_room: id, p_friends: friends }),
  respond: (id: string, accept: boolean) => call<void>('game_room_respond', { p_room: id, p_accept: accept }),
  start: (id: string) => call<void>('game_room_start', { p_room: id }),
  finish: (id: string, score: number) => call<void>('game_room_finish', { p_room: id, p_score: score }),
  leave: (id: string) => call<void>('game_room_leave', { p_room: id }),
  state: (id: string) => call<Room | null>('game_room_state', { p_room: id }),
  invites: () => call<RoomInvite[]>('game_room_invites'),
  /** The race so far, and the server's clock when it was read (everyone counts time by it). */
  raceState: (id: string) => call<{ now: string; rows: RaceRow[] } | null>('game_race_state', { p_room: id }),
  raceAnswer: (id: string, q: number, answer: string) => call<{ right: boolean | null }>('game_race_answer', { p_room: id, p_q: q, p_answer: answer }),
  raceSkip: (id: string, q: number) => call<void>('game_race_skip', { p_room: id, p_q: q }),
  duoLayout: (id: string, cells: Record<string, string>) => call<void>('duo_layout', { p_room: id, p_cells: cells }),
  duoType: (id: string, cell: string, letter: string) => call<{ solved: boolean }>('duo_type', { p_room: id, p_cell: cell, p_letter: letter }),
  /** The shared grid: each square's letter and who typed it. */
  async duoCells(id: string): Promise<{ values: Record<string, string>; by: Record<string, string> }> {
    if (!supabase) return { values: {}, by: {} }
    const { data, error } = await supabase.from('game_room_cells').select('cell, letter, by_user').eq('room', id)
    if (error) throw new RoomError('unknown')
    const rows = data ?? []
    return {
      values: Object.fromEntries(rows.map((row) => [row.cell as string, row.letter as string])),
      by: Object.fromEntries(rows.map((row) => [row.cell as string, (row.by_user as string | null) ?? ''])),
    }
  },
  duoAsk: (id: string, to: string, entry: string, cell: string, kind: DuoAsk['kind']) =>
    call<number>('duo_ask', { p_room: id, p_to: to, p_entry: entry, p_cell: cell, p_kind: kind }),
  duoAnswer: (ask: number, yes: boolean) => call<void>('duo_answer', { p_ask: ask, p_yes: yes }),
  async duoAsks(id: string): Promise<DuoAsk[]> {
    if (!supabase) return []
    const { data, error } = await supabase.from('game_room_asks').select('id, from_user, to_user, entry, cell, kind, status').eq('room', id).order('created_at')
    if (error) throw new RoomError('unknown')
    return (data ?? []) as DuoAsk[]
  },

  /** Calls back when someone asks me something in the puzzle, or answers me. */
  watchAsks(id: string, onChange: () => void): { stop: () => void; nudge: () => void } {
    return watchNudged(`asks:${id}`, 'game_room_asks', id, onChange)
  },

  /** Calls back whenever anyone types a letter into the shared crossword. */
  watchCells(id: string, onChange: () => void): { stop: () => void; nudge: () => void } {
    return watchNudged(`cells:${id}`, 'game_room_cells', id, onChange)
  },

/**
   * Calls back whenever a race question opens or closes. The player who answered also nudges the
   * others straight over the room's socket (a broadcast carries no data, only "look again"), so
   * every screen updates at once instead of waiting for the database's change feed.
   */
  watchRace(id: string, onChange: () => void): { stop: () => void; nudge: () => void } {
    return watchNudged(`race:${id}`, 'game_room_race', id, onChange)
  },

  /** Calls back whenever anything in the room changes. */
  watch(id: string, onChange: () => void): () => void {
    if (!supabase) return () => {}
    const channel = supabase
      .channel(`room:${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'game_rooms', filter: `id=eq.${id}` }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'game_room_players', filter: `room=eq.${id}` }, onChange)
      .subscribe()
    return () => void supabase?.removeChannel(channel)
  },

  /** Calls back when someone invites me to a room. */
  watchInvites(userId: string, onInvite: () => void): () => void {
    if (!supabase) return () => {}
    const channel = supabase
      .channel(`room-invites:${userId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'game_room_players', filter: `user_id=eq.${userId}` }, onInvite)
      .subscribe()
    return () => void supabase?.removeChannel(channel)
  },
}
