import { create } from 'zustand'
import { supabase } from '../lib/supabase'

/** A group of my own words ("Travel", "Exam"), picked by hand; shown beside the language levels. */
export type WordGroup = { id: string; name: string; word_ids: string[] }

type GroupsState = {
  groups: WordGroup[]
  loaded: boolean
  load: () => Promise<void>
  create: (name: string, wordIds: string[]) => Promise<WordGroup | null>
  rename: (id: string, name: string) => Promise<void>
  setWords: (id: string, wordIds: string[]) => Promise<void>
  remove: (id: string) => Promise<void>
  reset: () => void
}

const clean = (name: string) => name.trim().replace(/\s+/g, ' ').slice(0, 40)

export const useGroups = create<GroupsState>()((set, get) => ({
  groups: [],
  loaded: false,
  load: async () => {
    if (!supabase) return
    const { data, error } = await supabase.from('word_groups').select('id, name, word_ids').order('created_at')
    if (!error) set({ groups: (data ?? []) as WordGroup[], loaded: true })
  },
  create: async (name, wordIds) => {
    if (!supabase || !clean(name)) return null
    const { data, error } = await supabase.from('word_groups').insert({ name: clean(name), word_ids: [...new Set(wordIds)].slice(0, 1000) }).select('id, name, word_ids').single()
    if (error) throw error
    set({ groups: [...get().groups, data as WordGroup] })
    return data as WordGroup
  },
  rename: async (id, name) => {
    if (!supabase || !clean(name)) return
    const { error } = await supabase.from('word_groups').update({ name: clean(name) }).eq('id', id)
    if (error) throw error
    set({ groups: get().groups.map((g) => (g.id === id ? { ...g, name: clean(name) } : g)) })
  },
  setWords: async (id, wordIds) => {
    if (!supabase) return
    const ids = [...new Set(wordIds)].slice(0, 1000)
    const { error } = await supabase.from('word_groups').update({ word_ids: ids }).eq('id', id)
    if (error) throw error
    set({ groups: get().groups.map((g) => (g.id === id ? { ...g, word_ids: ids } : g)) })
  },
  remove: async (id) => {
    if (!supabase) return
    const { error } = await supabase.from('word_groups').delete().eq('id', id)
    if (error) throw error
    set({ groups: get().groups.filter((g) => g.id !== id) })
  },
  reset: () => set({ groups: [], loaded: false }),
}))
