// Subtitles as something to read (src/stores/reader.ts, kind "subtitles"): SRT, WebVTT, or the
// text YouTube's "Show transcript" gives when copied (a time on one line, the words on the next).
// The lines become paragraphs of a few sentences, in parts of about five minutes, each headed by
// the time it starts at, so a passage can be found in the video again.

import { parseCaptions, type Cue } from '../videos'
import { HEADING } from './ocr'

export type SubtitlePage = { paragraphs: string[]; confidence: number }

const STAMP = /^(\d{1,2}:)?\d{1,2}:\d{2}$/

function seconds(stamp: string): number {
  return stamp.split(':').map(Number).reduce((total, part) => total * 60 + part, 0)
}

export function clock(total: number): string {
  const s = Math.max(0, Math.floor(total))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
}

/** A YouTube transcript copied as text: "0:01\nHello there\n0:04\nand welcome". */
function transcriptCues(text: string): Cue[] | null {
  const lines = text.replace(/\r/g, '').split('\n').map((l) => l.trim()).filter(Boolean)
  const stamps = lines.filter((l) => STAMP.test(l) || /^(\d{1,2}:)?\d{1,2}:\d{2}\s+\S/.test(l)).length
  if (stamps < 2 || stamps < lines.length / 4) return null
  const cues: Cue[] = []
  let at = 0
  for (const line of lines) {
    const inline = line.match(/^((?:\d{1,2}:)?\d{1,2}:\d{2})\s+(.+)$/)
    if (STAMP.test(line)) at = seconds(line)
    else if (inline) cues.push({ start: seconds(inline[1]!), end: seconds(inline[1]!), text: inline[2]! })
    else cues.push({ start: at, end: at, text: line })
  }
  return cues
}

/** Lines of subtitles → pages of paragraphs, with the time each part starts at as its heading. */
export function subtitlePages(raw: string, partSeconds = 300): SubtitlePage[] {
  const cues = transcriptCues(raw) ?? parseCaptions(raw)
  const lines = cues
    .map((c) => ({ ...c, text: c.text.replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim() }))
    // Automatic subtitles repeat the line before as they roll; keep each line once.
    .filter((c, i, all) => c.text && c.text !== all[i - 1]?.text)
  if (!lines.length) return []
  const timed = lines.some((c) => c.start > 0)
  const pages: SubtitlePage[] = []
  let page: string[] = []
  let paragraph = ''
  let pageStart = lines[0]!.start
  const flush = () => {
    if (paragraph.trim()) page.push(paragraph.trim())
    paragraph = ''
  }
  for (const cue of lines) {
    if (timed && cue.start - pageStart >= partSeconds && (page.length || paragraph)) {
      flush()
      pages.push({ paragraphs: [`${HEADING}▶ ${clock(pageStart)}`, ...page], confidence: 100 })
      page = []
      pageStart = cue.start
    }
    paragraph += (paragraph ? ' ' : '') + cue.text
    // A paragraph ends with a sentence once it has some length.
    if (paragraph.length > 280 && /[.!?…]["”’)]?$/.test(cue.text)) flush()
    else if (paragraph.length > 700) flush()
  }
  flush()
  if (page.length) pages.push({ paragraphs: timed ? [`${HEADING}▶ ${clock(pageStart)}`, ...page] : page, confidence: 100 })
  return pages.slice(0, 400)
}

/** The video id in a YouTube link, or null. */
export function youTubeId(url: string): string | null {
  const m = url.trim().match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,20})/)
  return m?.[1] ?? null
}
