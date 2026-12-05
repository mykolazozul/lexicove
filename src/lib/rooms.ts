// Game rooms: any game with up to three friends, the same words for everyone, scores live
// (supabase/migrations/20261206140000_game_rooms.sql). The page listens to the room's rows
// through Realtime and asks for the whole state again whenever one changes.

import type { PublicCard } from './community'
import type { GameId, GameMeta, GameWord } from './games'
import { supabase } from './supabase'

export type RoomPlayer = { user: PublicCard; state: 'invited' | 'joined' | 'declined' | 'left'; score: number | null; finished_at: string | null }

/** Versus: the best score wins. Co-op: everyone's score goes to one goal. */
export type RoomMode = 'versus' | 'coop'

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
  return 12
}

/** A fair pool for the room, shuffled once by the host, with long texts cut short. */
export function pickRoomWords(meta: GameMeta, words: readonly GameWord[]): GameWord[] {
  const list = [...words]
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const swap = list[i]!
    list[i] = list[j]!
    list[j] = swap
  }
  return list.slice(0, Math.max(meta.needs, roomPool(meta))).map((w) => ({
    id: w.id,
    word: w.word.slice(0, 80),
    translation: w.translation.slice(0, 160),
    pronunciation: (w.pronunciation ?? '').slice(0, 80),
    examples: (w.examples ?? '').slice(0, 400),
    explanation: (w.explanation ?? '').slice(0, 200),
    category: (w.category ?? '').slice(0, 60),
  }))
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
