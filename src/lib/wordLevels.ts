import { supabase } from './supabase'
import { requestSync } from './focusSync'
import { useLibrary, type Word } from '../stores/library'

import { cefrOf } from './cefr'
export { CEFR, cefrOf, type Cefr } from './cefr'

let running = false
const tried = new Set<string>()

/**
 * Words saved without a level get one from Gemini (60 at a time, answers cached for everyone),
 * written here and, for words from a Notion table, sent back there on the next sync. Runs once a
 * session per word; quietly does nothing without a Gemini key or past the day's share.
 */
export async function fillLevels(): Promise<void> {
  if (running || !supabase) return
  running = true
  try {
    for (let round = 0; round < 12; round++) {
      const todo = useLibrary.getState().words.filter((w: Word) => !w.level && !tried.has(w.id) && w.word.length <= 80)
      if (!todo.length) break
      const batch = todo.slice(0, 60)
      batch.forEach((w) => tried.add(w.id))
      const byLang = new Map<string, Word[]>()
      for (const w of batch) byLang.set(w.lang ?? 'en', [...(byLang.get(w.lang ?? 'en') ?? []), w])
      let saved = 0
      for (const [from, words] of byLang) {
        const { data, error } = await supabase.functions.invoke('lookup', { body: { action: 'levels', from, words: words.map((w) => w.word) } })
        if (error) return
        const answer = data as { available?: boolean; limited?: boolean; levels?: Record<string, string> }
        const levels = answer.levels ?? {}
        const rows = words.flatMap((w) => (cefrOf(levels[w.word.trim().replace(/\s+/g, ' ')]) ? [{ id: w.id, level: cefrOf(levels[w.word.trim().replace(/\s+/g, ' ')]) }] : []))
        if (rows.length) {
          const { data: count, error: saveError } = await supabase.rpc('words_set_levels', { p_levels: rows })
          // Refused by the database: nothing is shown as saved, and the next session tries again.
          if (saveError) {
            rows.forEach((r) => tried.delete(r.id))
            return
          }
          saved += Number(count) || 0
          const map = new Map(rows.map((r) => [r.id, r.level]))
          useLibrary.setState((s) => ({ words: s.words.map((w) => (map.has(w.id) ? { ...w, level: map.get(w.id)! } : w)) }))
        }
        if (answer.available === false || answer.limited) return
      }
      if (saved) requestSync()
    }
  } finally {
    running = false
  }
}
