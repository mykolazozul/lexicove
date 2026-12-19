import { create } from 'zustand'
import { supabase } from './supabase'

export type FeedbackKind = 'bug' | 'idea' | 'other'

/** Longest picture the server keeps: 700 000 characters for an account, 300 000 for a guest. */
const MAX_SHOT = { user: 650_000, guest: 290_000 }

/**
 * Before the copy is made, the page is walked once and marked:
 * - data-shot-dy: pinned to the screen (the sidebar, the glows, a sticky header). The copy isn't
 *   scrolled, so it is moved up by the scroll, and these would move with it; they get moved back.
 * - data-shot-ph: wholly off the screen. Copying thousands of rows took 15 s on a long word list,
 *   so such a block goes in empty, at its own size, and nothing around it moves.
 * - data-shot-drop: not shown at all (display: none), so left out.
 */
function prepare(): HTMLElement[] {
  const marked: HTMLElement[] = []
  const y = window.scrollY
  const bottom = window.innerHeight
  const walk = (el: HTMLElement, pinned: boolean) => {
    const style = getComputedStyle(el)
    if (style.display === 'none') {
      el.dataset.shotDrop = ''
      marked.push(el)
      return
    }
    if (!pinned && (style.position === 'fixed' || style.position === 'sticky')) {
      let dy = y
      if (style.position === 'sticky') {
        const now = el.getBoundingClientRect().top
        const inline = el.style.position
        el.style.position = 'static'
        dy = now - el.getBoundingClientRect().top
        el.style.position = inline
      }
      if (Math.abs(dy) >= 0.5) {
        const [x = '0px', ty = '0px', z] = style.translate === 'none' ? [] : style.translate.split(' ')
        el.dataset.shotDy = [x, `calc(${ty} + ${dy}px)`, z].filter(Boolean).join(' ')
        marked.push(el)
      }
      pinned = true
    } else if (!pinned && style.display !== 'inline' && style.display !== 'contents') {
      const rect = el.getBoundingClientRect()
      if (rect.height > 0 && (rect.bottom < 0 || rect.top > bottom)) {
        el.dataset.shotPh = `${rect.width}x${rect.height}`
        marked.push(el)
        return
      }
    }
    for (const child of el.children) if (child instanceof HTMLElement) walk(child, pinned)
  }
  for (const child of document.body.children) if (child instanceof HTMLElement) walk(child, false)
  return marked
}

/** What goes into the copy: no hidden parts, nothing inside an off-screen block, no passwords. */
function keep(node: Node) {
  if (node instanceof HTMLInputElement && node.type === 'password') return false
  if (node instanceof HTMLElement && 'shotDrop' in node.dataset) return false
  return !node.parentElement || !('shotPh' in node.parentElement.dataset)
}

/** Applies the marks to the copy. */
function applyMarks(root: Node) {
  if (!(root instanceof Element)) return
  for (const el of root.querySelectorAll<HTMLElement>('[data-shot-dy]')) {
    el.style.translate = el.dataset.shotDy ?? ''
    delete el.dataset.shotDy
  }
  for (const el of root.querySelectorAll<HTMLElement>('[data-shot-ph]')) {
    const [w, h] = (el.dataset.shotPh ?? '0x0').split('x')
    Object.assign(el.style, { boxSizing: 'border-box', width: `${w}px`, height: `${h}px`, minHeight: '0', maxHeight: 'none', flex: 'none', overflow: 'hidden' })
    delete el.dataset.shotPh
  }
}

function unmark(marked: HTMLElement[]) {
  for (const el of marked) {
    delete el.dataset.shotDy
    delete el.dataset.shotPh
    delete el.dataset.shotDrop
  }
}

/**
 * A JPEG of what is on the screen right now, as a data URL, or null if the browser can't make one.
 * The page scrolls the window, so the copy is shifted up by the scroll and cut to the window.
 */
export async function captureScreen(guest: boolean): Promise<string | null> {
  try {
    const { domToJpeg } = await import('modern-screenshot')
    const width = window.innerWidth
    const height = window.innerHeight
    const limit = guest ? MAX_SHOT.guest : MAX_SHOT.user
    // Phones stay sharp; wide screens are scaled down to 1280 px across.
    let scale = Math.min(1.5, 1280 / width, window.devicePixelRatio || 1)
    let quality = 0.72
    const marked = prepare()
    try {
      for (let attempt = 0; attempt < 4; attempt++) {
        const url = await domToJpeg(document.body, {
          width,
          height,
          scale,
          quality,
          backgroundColor: getComputedStyle(document.body).backgroundColor || '#ffffff',
          filter: keep,
          onCloneNode: applyMarks,
          style: {
            transform: `translateY(-${window.scrollY}px)`,
            minHeight: `${document.body.scrollHeight}px`,
          },
          timeout: 8000,
        })
        if (url.length <= limit) return url
        scale *= 0.75
        quality = Math.max(0.45, quality - 0.1)
      }
    } finally {
      unmark(marked)
    }
    return null
  } catch {
    return null
  }
}

/** A few facts that help reproduce a problem: screen, language, theme, browser. */
export function pageMeta(language: string): Record<string, string | number> {
  const root = document.documentElement
  return {
    viewport: `${window.innerWidth}×${window.innerHeight}`,
    dpr: Math.round((window.devicePixelRatio || 1) * 100) / 100,
    language,
    theme: root.dataset.theme ?? 'default',
    mode: getComputedStyle(root).colorScheme.includes('dark') ? 'dark' : 'light',
    style: root.dataset.style ?? '',
    agent: navigator.userAgent.slice(0, 300),
  }
}

export async function sendFeedback(input: {
  kind: FeedbackKind
  message: string
  url: string
  screenshot: string | null
  meta: Record<string, unknown>
}) {
  if (!supabase) throw new Error('offline')
  const { data, error } = await supabase.rpc('send_feedback', {
    p_kind: input.kind,
    p_message: input.message,
    p_url: input.url,
    p_screenshot: input.screenshot,
    p_meta: input.meta,
  })
  if (error) throw new Error(error.message.includes('too_many') ? 'too_many' : error.message)
  return data as number
}

type FeedbackState = {
  open: boolean
  busy: boolean
  shot: string | null
  url: string
  /** Takes the picture first (so the dialog isn't in it), then opens the dialog. */
  start: (guest: boolean) => Promise<void>
  close: () => void
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export const useFeedback = create<FeedbackState>()((set, get) => ({
  open: false,
  busy: false,
  shot: null,
  url: '',
  start: async (guest) => {
    if (get().busy || get().open) return
    const url = window.location.pathname + window.location.search
    set({ busy: true })
    // Let a menu that started this close and its fade end, so it isn't in the picture.
    await wait(320)
    const shot = await captureScreen(guest)
    set({ busy: false, open: true, shot, url })
  },
  close: () => set({ open: false, shot: null }),
}))
