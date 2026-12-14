import { supabase } from '../supabase'
import { sideToMove, slotToMove, type Session } from './session'

/**
 * A game journal for hunting bugs: every move played on this screen, sent to the server or
 * received from it goes here with a short picture of the game before and after, and anything
 * that looks wrong (a seat moving that shouldn't, a version going back) is marked `warn`.
 * Lines go to the `board_journal` table in batches (signed-in players only) and the last few
 * hundred stay on this device too.
 */

type Line = { match: string; game: string; kind: string; data: Record<string, unknown>; client_at: string }

const KEEP = 'lexicove-board-journal'
const queue: Line[] = []
let timer: ReturnType<typeof setTimeout> | null = null

/** A short picture of a game: whose turn, how far, and what matters in that game. */
export function snap(s: Session): Record<string, unknown> {
  const out: Record<string, unknown> = { turns: s.turns, side: safe(() => sideToMove(s)), slot: safe(() => slotToMove(s)), end: s.end ? s.end.reason : null }
  const g = s.g as unknown as Record<string, unknown>
  if (s.game === 'town') {
    Object.assign(out, pick(g, ['turn', 'phase', 'pos', 'money', 'dice', 'doubles', 'jail', 'out', 'winner']))
    const ev = g.events as { kind: string; player?: number; from?: number; steps?: number; jump?: boolean }[] | undefined
    if (ev?.length) out.events = ev.slice(-6)
    // Passed or stopped on Start without the 200: the bug a player saw.
    const size = (g.owner as unknown[] | undefined)?.length ?? 28
    if (ev?.some((e) => e.kind === 'move' && !e.jump && (e.steps ?? 0) > 0 && (e.from ?? 0) + (e.steps ?? 0) >= size && !ev.some((x) => x.kind === 'salary' && x.player === e.player))) out.missedSalary = true
  } else if (s.game === 'chameleon') {
    Object.assign(out, pick(g, ['turn', 'dir', 'color', 'pending', 'winner', 'called', 'unsafe']))
    out.hands = (g.hands as unknown[][] | undefined)?.map((h) => h.length)
    out.top = (g.pile as unknown[] | undefined)?.at(-1)
    const ev = g.events as unknown[] | undefined
    if (ev?.length) out.events = ev.slice(-6)
  } else if (s.game === 'dominoes') {
    Object.assign(out, pick(g, ['turn', 'passes', 'over']))
    out.hands = (g.hands as unknown[][] | undefined)?.map((h) => h.length)
    out.stock = (g.stock as unknown[] | undefined)?.length
  } else Object.assign(out, pick(g, ['turn', 'winner', 'dice']))
  return out
}

function pick(g: Record<string, unknown>, keys: string[]) {
  const o: Record<string, unknown> = {}
  for (const k of keys) if (g[k] !== undefined) o[k] = g[k]
  return o
}

function safe<T>(f: () => T): T | null {
  try {
    return f()
  } catch {
    return null
  }
}

/** Writes one line to the journal. */
export function jot(match: string, game: string, kind: string, data: Record<string, unknown>) {
  for (const v of Object.values(data)) if (v && typeof v === 'object' && (v as Record<string, unknown>).missedSalary) kind = 'warn'
  const line: Line = { match, game, kind, data: trim(data), client_at: new Date().toISOString() }
  queue.push(line)
  try {
    const kept = JSON.parse(localStorage.getItem(KEEP) ?? '[]') as Line[]
    kept.push(line)
    localStorage.setItem(KEEP, JSON.stringify(kept.slice(-300)))
  } catch {
    // A full or blocked storage: the cloud copy is enough.
  }
  if (kind === 'warn') console.warn('[board journal]', line)
  if (!timer) timer = setTimeout(flush, 2500)
}

/** Keeps a line small: long lists cut short, the whole under 12 KB. */
function trim(data: Record<string, unknown>): Record<string, unknown> {
  const text = JSON.stringify(data, (_, v: unknown) => (Array.isArray(v) && v.length > 60 ? [...v.slice(0, 60), `…${v.length - 60} more`] : v))
  return text.length > 12000 ? { cut: text.slice(0, 12000) } : (JSON.parse(text) as Record<string, unknown>)
}

async function flush() {
  timer = null
  if (!supabase || queue.length === 0) return
  const { data } = await supabase.auth.getSession()
  if (!data.session) {
    queue.length = 0
    return
  }
  const rows = queue.splice(0, 100)
  const { error } = await supabase.from('board_journal').insert(rows)
  // A failed batch is dropped (the device copy stays): the journal must never get in the way.
  if (!error && queue.length && !timer) timer = setTimeout(flush, 500)
}

if (typeof window !== 'undefined') window.addEventListener('pagehide', () => void flush())
