// Videos in focus mode: subtitles a person adds to a video (SRT, WebVTT or plain text), what they
// watched and where it stopped, and what they put aside for later, kept in their account
// (supabase/migrations/20261201150000_video_items.sql), so every device has it.

import { supabase } from './supabase'

export type Cue = { start: number; end: number; text: string }
export type VideoItem = { video_id: string; kind: 'history' | 'later'; title: string; channel: string; position: number; captions: string | null; updated_at: string }

/** "00:01:02,500" or "01:02.5" → seconds. */
function seconds(stamp: string): number {
  const parts = stamp.trim().replace(',', '.').split(':').map(Number)
  if (parts.some((n) => Number.isNaN(n))) return NaN
  return parts.reduce((total, part) => total * 60 + part, 0)
}

/**
 * The lines of subtitles with their times. SRT and WebVTT both have "start --> end" lines; text
 * without times becomes one line per sentence, without times (it can still be read and tapped).
 * Tags (<i>, <c.colour>, {\an8}) and speaker marks go.
 */
export function parseCaptions(raw: string): Cue[] {
  const text = raw.replace(/\r/g, '').replace(/^﻿/, '')
  const timed = /(\d{1,2}:)?\d{1,2}:\d{2}[.,]\d{1,3}\s*-->\s*(\d{1,2}:)?\d{1,2}:\d{2}[.,]\d{1,3}/
  const clean = (line: string) =>
    line
      .replace(/<[^>]+>/g, '')
      .replace(/\{[^}]*\}/g, '')
      .replace(/^-\s*/, '')
      .replace(/\s+/g, ' ')
      .trim()
  if (!timed.test(text)) {
    return text
      .split(/(?<=[.!?])\s+|\n+/)
      .map(clean)
      .filter(Boolean)
      .map((line) => ({ start: NaN, end: NaN, text: line }))
  }
  const cues: Cue[] = []
  for (const block of text.split(/\n{2,}/)) {
    const lines = block.split('\n')
    const at = lines.findIndex((line) => line.includes('-->'))
    if (at < 0) continue
    const [from, to] = lines[at]!.split('-->')
    const start = seconds(from!)
    const end = seconds(to!.trim().split(/\s+/)[0]!)
    const words = lines.slice(at + 1).map(clean).filter(Boolean).join(' ')
    if (!words || Number.isNaN(start)) continue
    // Auto-made subtitles repeat the previous line before adding to it: keep only what is new.
    const last = cues.at(-1)
    if (last && words.startsWith(last.text) && words.length > last.text.length) {
      cues.push({ start, end, text: words.slice(last.text.length).trim() })
      continue
    }
    if (last && last.text === words) {
      last.end = end
      continue
    }
    cues.push({ start, end: Number.isNaN(end) ? start + 3 : end, text: words })
  }
  return cues
}

/** The line being said at a moment (the last one that started by then). */
export function cueAt(cues: Cue[], time: number): number {
  let found = -1
  for (let i = 0; i < cues.length; i++) {
    if (Number.isNaN(cues[i]!.start)) return -1
    if (cues[i]!.start <= time + 0.15) found = i
    else break
  }
  return found
}

/** "1:23" or "1:02:03". */
export function clock(total: number): string {
  const s = Math.max(0, Math.floor(total))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const rest = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${rest}` : `${m}:${rest}`
}

/** A link to the very moment of a video. */
export function momentLink(videoId: string, at: number): string {
  return `https://youtu.be/${videoId}?t=${Math.max(0, Math.floor(at))}`
}

async function signedIn(): Promise<boolean> {
  if (!supabase) return false
  const { data } = await supabase.auth.getSession()
  return Boolean(data.session)
}

export async function loadVideos(kind: VideoItem['kind'], limit = 12): Promise<VideoItem[]> {
  if (!supabase || !(await signedIn())) return []
  const { data, error } = await supabase
    .from('video_items')
    .select('video_id, kind, title, channel, position, captions, updated_at')
    .eq('kind', kind)
    .order('updated_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return (data ?? []) as VideoItem[]
}

/** One video's own row (its subtitles and where it stopped), if any. */
export async function videoItem(videoId: string): Promise<VideoItem | null> {
  if (!supabase || !(await signedIn())) return null
  const { data } = await supabase
    .from('video_items')
    .select('video_id, kind, title, channel, position, captions, updated_at')
    .eq('video_id', videoId)
    .eq('kind', 'history')
    .maybeSingle()
  return (data as VideoItem | null) ?? null
}

/** Watched: kept with where it stopped (and the subtitles, when given). */
export async function saveWatched(item: { video_id: string; title?: string; channel?: string; position?: number; captions?: string | null }): Promise<void> {
  if (!supabase || !(await signedIn())) return
  const row: Record<string, unknown> = { video_id: item.video_id, kind: 'history', updated_at: new Date().toISOString() }
  if (item.title) row.title = item.title.slice(0, 300)
  if (item.channel) row.channel = item.channel.slice(0, 200)
  if (item.position !== undefined) row.position = Math.max(0, Math.floor(item.position))
  if (item.captions !== undefined) row.captions = item.captions
  await supabase.from('video_items').upsert(row, { onConflict: 'user_id,video_id,kind' })
}

export async function setLater(item: { video_id: string; title: string; channel: string }, on: boolean): Promise<void> {
  if (!supabase || !(await signedIn())) return
  if (on) await supabase.from('video_items').upsert({ ...item, kind: 'later', updated_at: new Date().toISOString() }, { onConflict: 'user_id,video_id,kind' })
  else await supabase.from('video_items').delete().eq('video_id', item.video_id).eq('kind', 'later')
}

export async function forgetVideo(videoId: string, kind: VideoItem['kind']): Promise<void> {
  if (!supabase) return
  await supabase.from('video_items').delete().eq('video_id', videoId).eq('kind', kind)
}

/** A video's title and channel (YouTube's public oEmbed, through supabase/functions/youtube). */
export async function videoInfo(videoId: string): Promise<{ title: string; channel: string } | null> {
  if (!supabase) return null
  const { data } = await supabase.functions.invoke<{ title?: string; channel?: string }>('youtube', { body: { action: 'info', id: videoId } })
  return data?.title ? { title: data.title, channel: data.channel ?? '' } : null
}

export const thumbOf = (videoId: string) => `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`
