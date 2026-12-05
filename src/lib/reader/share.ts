// Links to a book, a place in it or a quote from it, to send to friends (/s/<token>):
// supabase/migrations/20261205140000_reader_shares.sql keeps them, supabase/functions/reader-share
// copies a cloud book onto a friend's shelf.

import { supabase } from '../supabase'

export type SharedBook = {
  title: string
  author: string
  kind: string
  quote: string
  chapter: number
  block: number
  from: string
  cloud: boolean
  mine: boolean
  doc: string | null
}

export async function createShare(doc: string, quote: string, chapter: number, block: number): Promise<string> {
  if (!supabase) throw new Error('offline')
  const { data, error } = await supabase.rpc('reader_share_create', { p_doc: doc, p_quote: quote.slice(0, 1200), p_chapter: chapter, p_block: block })
  if (error || !data) throw error ?? new Error('share')
  return `${window.location.origin}/s/${data as string}`
}

export async function getShare(token: string): Promise<SharedBook | null> {
  if (!supabase) return null
  const { data } = await supabase.rpc('reader_share_get', { p_token: token })
  return (data as SharedBook | null) ?? null
}

/** Copies the shared cloud book onto the signed-in person's shelf; the new book's id. */
export async function addSharedBook(token: string): Promise<{ doc?: string; error?: string }> {
  if (!supabase) return { error: 'offline' }
  const { data, error } = await supabase.functions.invoke<{ ok: boolean; doc?: string; error?: string }>('reader-share', { body: { token } })
  if (error || !data) return { error: 'failed' }
  return data.ok ? { doc: data.doc } : { error: data.error ?? 'failed' }
}

/**
 * Sends a link out: the phone's own share sheet (Telegram, Viber, messages…) where there is one,
 * otherwise the link is copied. True when it was shared or copied.
 */
export async function sendLink(url: string, text: string): Promise<'shared' | 'copied' | 'failed'> {
  const nav = navigator as Navigator & { share?: (data: ShareData) => Promise<void>; canShare?: (data: ShareData) => boolean }
  if (nav.share && (!nav.canShare || nav.canShare({ url, text }))) {
    try {
      await nav.share({ url, text })
      return 'shared'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'failed'
    }
  }
  try {
    await navigator.clipboard.writeText(text ? `${text}\n${url}` : url)
    return 'copied'
  } catch {
    return 'failed'
  }
}

/** Saves a file to the device (the browser's download). */
export function saveToDevice(file: Blob, name: string): void {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
