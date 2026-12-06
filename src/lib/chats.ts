// The chats page's list: the public rooms and my private chats, each with its last message and how
// many came since I last looked (supabase/migrations/20261207190000_chat_threads.sql).

import { create } from 'zustand'
import type { PublicCard } from './community'
import { supabase } from './supabase'

export type Thread = {
  room: string
  kind: 'room' | 'dm'
  partner: PublicCard | null
  last: { body: string; image: boolean; deleted: boolean; user: string; at: string } | null
  unread: number
}

type ChatsState = {
  threads: Thread[]
  loaded: boolean
  load: () => Promise<void>
  /** A conversation looked at: its new messages are read. */
  read: (room: string) => Promise<void>
}

let reading: Promise<void> | null = null

export const useChats = create<ChatsState>()((set, get) => ({
  threads: [],
  loaded: false,
  load: async () => {
    if (!supabase) return
    const { data, error } = await supabase.rpc('chat_threads')
    if (!error && data) set({ threads: data as Thread[], loaded: true })
  },
  read: async (room) => {
    if (!supabase) return
    set({ threads: get().threads.map((t) => (t.room === room ? { ...t, unread: 0 } : t)) })
    // One write at a time is plenty when messages pour in.
    if (reading) return
    reading = (async () => {
      await supabase!.rpc('chat_mark_read', { p_room: room })
    })().finally(() => {
      reading = null
    })
    await reading
  },
}))

/** All the messages waiting, for the badge in the menu. */
export function unreadTotal(threads: readonly Thread[]): number {
  return threads.reduce((sum, t) => sum + t.unread, 0)
}
