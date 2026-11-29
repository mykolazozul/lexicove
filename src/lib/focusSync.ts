// Focus mode keeps the linked Notion tables in step by itself: a few seconds after each change
// it sends it (and takes Notion's own changes), and it looks at Notion every few minutes.

import { create } from 'zustand'
import { useLibrary } from '../stores/library'

const AFTER_CHANGE_MS = 2500
export const PULL_EVERY_MS = 3 * 60_000

type SyncState = { at: number | null; error: string | null; added: number }

/** The last sync of this focus session and how many words and rules it added. */
export const useFocusSync = create<SyncState>()(() => ({ at: null, error: null, added: 0 }))

let timer: ReturnType<typeof setTimeout> | undefined

function linked(): boolean {
  return useLibrary.getState().sources.length > 0
}

export async function syncNow(): Promise<void> {
  clearTimeout(timer)
  if (!linked() || useLibrary.getState().syncing) return
  try {
    await useLibrary.getState().sync()
    useFocusSync.setState({ at: Date.now(), error: null })
  } catch (error) {
    useFocusSync.setState({ at: Date.now(), error: error instanceof Error ? error.message : 'sync' })
  }
}

/** A word or rule changed: send it to Notion soon (several quick edits go together). */
export function requestSync(): void {
  if (!linked()) return
  clearTimeout(timer)
  timer = setTimeout(() => void syncNow(), AFTER_CHANGE_MS)
}

export function countAdded(): void {
  useFocusSync.setState((state) => ({ added: state.added + 1 }))
}
