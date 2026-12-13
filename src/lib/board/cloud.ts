import { supabase } from '../supabase'
import type { BoardGame } from './session'
import type { Saved } from './local'

/**
 * A game against bots kept in the account too, so it goes on on another device. The device that
 * saves last is the one playing; the others, told by realtime, step back.
 */
const DEVICE_KEY = 'lexicove-device'

/** This browser's own id (random, kept on the device). */
export function deviceId(): string {
  try {
    let id = localStorage.getItem(DEVICE_KEY)
    if (!id) {
      id = crypto.randomUUID()
      localStorage.setItem(DEVICE_KEY, id)
    }
    return id
  } catch {
    return 'unknown'
  }
}

export type CloudSave = { game: BoardGame; state: Saved; device: string; updated_at: string }

export async function loadCloud(game: BoardGame): Promise<CloudSave | null> {
  if (!supabase) return null
  const { data } = await supabase.from('board_saves').select('game, state, device, updated_at').eq('game', game).maybeSingle()
  return (data as CloudSave | null) ?? null
}

export async function listCloud(): Promise<CloudSave[]> {
  if (!supabase) return []
  const { data } = await supabase.from('board_saves').select('game, state, device, updated_at').order('updated_at', { ascending: false })
  return (data as CloudSave[] | null) ?? []
}

export async function saveCloud(userId: string, game: BoardGame, state: Saved): Promise<void> {
  if (!supabase) return
  await supabase.from('board_saves').upsert({ user_id: userId, game, state, device: deviceId(), updated_at: new Date().toISOString() })
}

export async function deleteCloud(game: BoardGame): Promise<void> {
  if (!supabase) return
  await supabase.from('board_saves').delete().eq('game', game)
}

/** Calls back when another device saves this game (it's being played there now). */
export function watchCloud(userId: string, game: BoardGame, onElsewhere: (save: CloudSave) => void): () => void {
  if (!supabase) return () => {}
  const channel = supabase
    .channel(`board-save-${game}-${deviceId()}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'board_saves', filter: `user_id=eq.${userId}` }, (payload) => {
      const row = payload.new as Partial<CloudSave> | undefined
      if (row?.game === game && row.device && row.device !== deviceId() && row.state) onElsewhere(row as CloudSave)
    })
    .subscribe()
  return () => void supabase?.removeChannel(channel)
}
