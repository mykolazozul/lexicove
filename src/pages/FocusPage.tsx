import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion } from 'motion/react'
import {
  BookOpen,
  BookText,
  Check,
  Clock,
  Exit,
  Eye,
  EyeOff,
  Gamepad2,
  Grip,
  Pin,
  Headphones,
  Layers,
  LayoutGrid,
  Maximize,
  Palette,
  PenLine,
  Play,
  Plus,
  RotateCcw,
  TextCursorInput,
  Timer,
  Type,
  X,
  type LucideIcon,
} from '../components/icons'
import { confirmDialog, useConfirmOpen } from '../components/Confirm'
import { EntryPanel } from '../components/focus/EntryPanel'
import { LookDrawer, backdropStyle, pageCss } from '../components/focus/LookDrawer'
import { ClockPanel, GamePanel, NotesPanel, TextPanel, TimerPanel, VideoPanel } from '../components/focus/MediaPanels'
import { BookPanel } from '../components/focus/BookPanel'
import { TablePanel } from '../components/focus/TablePanel'
import { LogoMark } from '../components/Logo'
import { Select } from '../components/ui'
import { setFullscreen, youtubeClose } from '../lib/desktop'
import { PULL_EVERY_MS, syncNow, useFocusSync } from '../lib/focusSync'
import { isTauri } from '../lib/platform'
import { useViewer } from '../lib/viewer'
import { ENTRY_PARTS, GRID_COLS, GRID_ROWS, PANEL_KINDS, PRESETS, useFocus, type FocusLook, type Panel, type PanelKind, type Preset } from '../stores/focus'
import { useLibrary } from '../stores/library'
import { toast } from '../stores/toast'

const ICONS: Record<PanelKind, LucideIcon> = {
  entry: TextCursorInput,
  table: BookOpen,
  book: BookText,
  game: Gamepad2,
  youtube: Play,
  music: Headphones,
  notes: PenLine,
  timer: Timer,
  clock: Clock,
  text: Type,
}

const EASE = [0.22, 1, 0.36, 1] as const

type Menu = { x: number; y: number; panel: PanelKind | null }

/**
 * Focus mode: a screen of the user's own, made of panels (the word being written, the table of
 * words and rules, a game, two YouTube players, notes, a timer, a clock, words of their own) that
 * they place, size, rename, strip down and colour as they like. Right-click anywhere for the
 * menu; the bar on top can hide, down to a completely empty screen of one colour. Opened with a
 * function key (F8 unless changed) or from the menu.
 */
export function FocusPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { state } = useLocation() as { state: { from?: string } | null }
  const viewer = useViewer()
  const { panels, look } = useFocus()
  const { loaded, load } = useLibrary()
  const confirmOpen = useConfirmOpen()
  const [arranging, setArranging] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const [menu, setMenu] = useState<Menu | null>(null)
  const [full, setFull] = useState(() => isTauri && useFocus.getState().look.fullscreen)
  const [barShown, setBarShown] = useState(false)
  const wide = useWide()

  // The words and rules, then Notion every few minutes while here.
  useEffect(() => {
    if (viewer.isGuest) return
    if (!loaded) void load()
    useFocusSync.setState({ added: 0 })
    void syncNow()
    const timer = setInterval(() => void syncNow(), PULL_EVERY_MS)
    return () => clearInterval(timer)
  }, [viewer.isGuest]) // eslint-disable-line react-hooks/exhaustive-deps

  // Full screen in the desktop app (no window frame, no buttons at all), a window again on leaving.
  useEffect(() => {
    if (!isTauri) return
    void setFullscreen(full).catch(() => {})
  }, [full])
  useEffect(
    () => () => {
      if (isTauri) void setFullscreen(false).catch(() => {})
      void youtubeClose().catch(() => {})
    },
    [],
  )

  // With the bar on "hover", it slides in when the mouse touches the top edge.
  useEffect(() => {
    if (look.toolbar !== 'hover') return
    const onMove = (event: MouseEvent) => setBarShown((shown) => (shown ? event.clientY < 72 : event.clientY < 8))
    window.addEventListener('mousemove', onMove)
    return () => window.removeEventListener('mousemove', onMove)
  }, [look.toolbar])

  const leave = () => void navigate(state?.from ?? '/')
  const toggleFull = () => {
    if (isTauri) setFull((f) => !f)
    else if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    else if (document.fullscreenEnabled && document.documentElement.requestFullscreen) void document.documentElement.requestFullscreen().catch(() => {})
    // iPhone Safari lets no page go full screen; added to the home screen, Lexicove opens without the browser's bars.
    else toast(t('focus.fullscreenPhone'), 'ok', '📱')
  }

  const shown = panels.filter((p) => p.on)
  // A guest sees one sign-in invitation, in the first panel that needs an account.
  const firstLocked = viewer.isGuest ? shown.find((p) => ACCOUNT_PANELS.includes(p.kind))?.kind : undefined
  const covered = arranging || drawer || confirmOpen || menu !== null
  const bar = look.toolbar === 'show' || (look.toolbar === 'hover' && barShown)

  return (
    <div
      className="fixed inset-x-0 top-(--titlebar) bottom-0 z-40 flex flex-col overflow-hidden text-fg"
      aria-labelledby="focus-heading"
      style={rootStyle(look)}
      onContextMenu={(event) => {
        // Our own menu everywhere except inside text fields, where the usual copy and paste stay.
        if ((event.target as HTMLElement).closest('input, textarea, [contenteditable="true"]')) return
        event.preventDefault()
        const panel = (event.target as HTMLElement).closest<HTMLElement>('[data-panel]')?.dataset.panel as PanelKind | undefined
        setMenu({ x: event.clientX, y: event.clientY, panel: panel ?? null })
      }}
    >
      <h1 id="focus-heading" className="sr-only">{t('nav.focus')}</h1>
      <Backdrop look={look} />

      <AnimatePresence initial={false}>
        {bar && (
          <motion.header
            key="bar"
            initial={{ y: -48, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -48, opacity: 0 }}
            transition={{ duration: 0.28, ease: EASE }}
            onMouseLeave={() => look.toolbar === 'hover' && setBarShown(false)}
            className={`z-30 flex shrink-0 flex-wrap items-center gap-2 px-3 py-2 ${look.toolbar === 'hover' ? 'absolute inset-x-0 top-0 bg-bg/70 backdrop-blur-2xl' : 'relative'}`}
          >
            <TopBar arranging={arranging} drawer={drawer} wide={wide} onArrange={() => setArranging((a) => !a)} onDrawer={() => setDrawer((d) => !d)} onFull={toggleFull} onLeave={leave} />
          </motion.header>
        )}
      </AnimatePresence>

      {wide ? (
        <Grid panels={shown} arranging={arranging} gap={look.gap} top={look.toolbar === 'show' ? 0 : 12}>
          {(panel, dragHandle) => (
            <PanelFrame panel={panel} arranging={arranging} titles={look.titles} dragHandle={dragHandle} scale={look.scale}>
              <PanelBody kind={panel.kind} guest={viewer.isGuest} wall={panel.kind === firstLocked} covered={covered} />
            </PanelFrame>
          )}
        </Grid>
      ) : (
        <div className="relative flex min-h-0 flex-1 touch-pan-y flex-col gap-3 overflow-y-auto overscroll-contain p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {shown.map((panel) => (
            // On a phone the panels stand one under another, each with a height of its own (the clock
            // and the timer size their numbers by it).
            <div key={panel.kind} data-panel={panel.kind} className={`shrink-0 ${PHONE_HEIGHTS[panel.kind] ?? ''}`}>
              <PanelFrame panel={panel} arranging={false} titles dragHandle={null} scale={look.scale}>
                <PanelBody kind={panel.kind} guest={viewer.isGuest} wall={panel.kind === firstLocked} covered={covered} />
              </PanelFrame>
            </div>
          ))}
        </div>
      )}

      <AnimatePresence>
        {shown.length === 0 && look.toolbar === 'show' && (
          <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="pointer-events-none absolute inset-0 grid place-items-center text-center">
            <p className="max-w-xs text-sm text-muted">{t('focus.empty')}</p>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {drawer && (
          <motion.div key="drawer" initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 40, opacity: 0 }} transition={{ duration: 0.3, ease: EASE }} className="absolute inset-y-0 right-0 z-50 w-[min(360px,100%)]">
            <LookDrawer onClose={() => setDrawer(false)} />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {menu && (
          <ContextMenu
            key={`${menu.x}:${menu.y}`}
            menu={menu}
            arranging={arranging}
            full={isTauri ? full : Boolean(document.fullscreenElement)}
            onClose={() => setMenu(null)}
            onArrange={() => setArranging((a) => !a)}
            onDrawer={() => setDrawer(true)}
            onFull={toggleFull}
            onLeave={leave}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

function rootStyle(look: FocusLook): CSSProperties {
  // Panels in the page's own colour (a touch lighter), and dark text on a light page.
  const page = look.backdrop === 'color' ? look.page : null
  const tinted = page !== null && look.panelTint === 'page'
  const lightPage = page !== null && page.light > 60
  return {
    '--accent': `oklch(0.68 0.19 ${look.hue})`,
    '--accent-2': `oklch(0.74 0.15 ${look.hue + 45})`,
    '--panel-radius': `${look.radius}px`,
    ...(tinted && { '--bg': pageCss({ ...page, light: lightPage ? Math.max(0, page.light - 4) : Math.min(100, page.light + 5) }) }),
    ...(lightPage && { '--fg': '#15151c', '--muted': '#45455a', '--subtle': '#6b6b80', '--line': 'rgb(0 0 0 / 0.13)', '--surface': 'rgb(0 0 0 / 0.05)', colorScheme: 'light' }),
    '--panel-bg': `color-mix(in oklab, var(--bg) ${look.opacity}%, transparent)`,
    background: backdropStyle(look.backdrop, look.hue, look.page),
  } as CSSProperties
}

/** Slow drifting light over the picture backdrops; a plain colour stays perfectly still. */
const PHONE_HEIGHTS: Partial<Record<PanelKind, string>> = {
  table: 'h-[70dvh]',
  youtube: 'h-[70dvh]',
  music: 'h-[60dvh]',
  game: 'h-[70dvh]',
  book: 'h-[70dvh]',
  notes: 'h-64',
  timer: 'h-80',
  clock: 'h-44',
  text: 'h-36',
}

function Backdrop({ look }: { look: FocusLook }) {
  if (look.backdrop === 'color' || look.backdrop === 'solid') return null
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div className="focus-drift absolute -top-1/4 -left-1/4 size-[70vmax] rounded-full" style={{ background: `radial-gradient(circle, oklch(0.55 0.17 ${look.hue} / 0.22), transparent 65%)` }} />
      <div className="focus-drift focus-drift-slow absolute -right-1/4 -bottom-1/3 size-[60vmax] rounded-full" style={{ background: `radial-gradient(circle, oklch(0.6 0.15 ${look.hue + 70} / 0.16), transparent 65%)` }} />
    </div>
  )
}

function TopBar({ arranging, drawer, wide, onArrange, onDrawer, onFull, onLeave }: { arranging: boolean; drawer: boolean; wide: boolean; onArrange: () => void; onDrawer: () => void; onFull: () => void; onLeave: () => void }) {
  const { t } = useTranslation()
  const { panels, usePreset, togglePanel } = useFocus()
  return (
    <>
      <Link to="/" className="mr-1 flex items-center gap-2" title="Lexicove">
        <LogoMark className="size-7" />
        <span className="hidden text-sm font-semibold sm:inline">{t('focus.title')}</span>
      </Link>
      {/* On phones the panel buttons are a row of their own that scrolls sideways. */}
      <div className="order-last -mx-1 flex w-full items-center gap-1 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none] md:order-none md:mx-0 md:w-auto md:flex-1 md:flex-wrap md:overflow-visible md:px-0 md:pb-0">
        {PANEL_KINDS.map((kind) => {
          const Icon = ICONS[kind]
          const panel = panels.find((p) => p.kind === kind)
          return (
            <button
              key={kind}
              type="button"
              onClick={() => togglePanel(kind)}
              aria-pressed={panel?.on}
              title={panel?.title || t(`focus.panels.${kind}`)}
              className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-all duration-200 ${panel?.on ? 'bg-accent/20 text-fg ring-1 ring-accent/40' : 'text-muted hover:bg-surface hover:text-fg'}`}
            >
              <Icon className="size-3.5" />
              <span className="hidden xl:inline">{panel?.title || t(`focus.panels.${kind}`)}</span>
            </button>
          )
        })}
      </div>
      <Select
        label={t('focus.layout')}
        value={'' as Preset}
        placeholder={t('focus.layout')}
        onChange={(preset) => usePreset(preset)}
        options={PRESETS.map((p) => ({ value: p, label: t(`focus.presets.${p}`) }))}
        className="ml-auto w-32 sm:w-40 md:ml-0"
      />
      {wide && <BarButton icon={arranging ? X : LayoutGrid} label={t(arranging ? 'focus.done' : 'focus.arrange')} active={arranging} onClick={onArrange} />}
      <BarButton icon={Palette} label={t('focus.look.title')} active={drawer} onClick={onDrawer} />
      <BarButton icon={Maximize} label={t('focus.fullscreen')} onClick={onFull} />
      <BarButton icon={Exit} label={t('focus.exit')} onClick={onLeave} />
    </>
  )
}

function BarButton({ icon: Icon, label, onClick, active }: { icon: LucideIcon; label: string; onClick: () => void; active?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`grid size-9 place-items-center rounded-full transition-all duration-200 active:scale-90 ${active ? 'bg-accent text-white' : 'text-muted hover:bg-surface hover:text-fg'}`}
    >
      <Icon className="size-4.5" />
    </button>
  )
}

function useWide(): boolean {
  const query = '(min-width: 900px)'
  const [wide, setWide] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const media = window.matchMedia(query)
    const onChange = () => setWide(media.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])
  return wide
}

type DragHandle = (event: ReactPointerEvent, mode: 'move' | 'resize') => void

/**
 * The panels on a grid of cells. They move by their title and size by the corner at any time (in
 * arrange mode the whole panel is a handle); a panel lies on top of others where it is dropped, or,
 * dropped on the middle of another, the two trade places.
 */
function Grid({ panels, arranging, gap, top, children }: { panels: Panel[]; arranging: boolean; gap: number; top: number; children: (panel: Panel, drag: DragHandle | null) => ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const { t } = useTranslation()
  const { movePanel, raise, swapPanels } = useFocus()
  // The panel a drag would trade places with, lit while the pointer is over its middle.
  // Lights the panel a drag would trade places with, straight on the element: a React state here
  // re-rendered every panel (videos, tables) as the pointer crossed one.
  const setSwapWith = (kind: PanelKind | null) => {
    box.current?.querySelectorAll<HTMLElement>('[data-swap]').forEach((el) => el.removeAttribute('data-swap'))
    if (kind) box.current?.querySelector<HTMLElement>(`[data-panel="${kind}"]`)?.setAttribute('data-swap', 'true')
  }

  // The outline where a dragged panel will land; moved by hand, outside React, while dragging.
  const ghost = useRef<HTMLDivElement>(null)

  /**
   * Dragging stays smooth: the panel follows the pointer through a transform only (no React render,
   * no store write, no layout), an outline shows the cell it will snap to, and the store is written
   * once, on release. A resize shows the new size as the outline and applies it on release too.
   */
  const startDrag = (panel: Panel): DragHandle => (event, mode) => {
    const area = box.current?.getBoundingClientRect()
    if (!area || event.button !== 0) return
    event.preventDefault()
    // Raised for the drag by hand; the store learns the new order with the drop, in the same render.
    const cellW = area.width / GRID_COLS
    const cellH = area.height / GRID_ROWS
    const from = { x: event.clientX, y: event.clientY }
    const start = { ...panel }
    const target = event.currentTarget as HTMLElement
    const element = target.closest<HTMLElement>('[data-panel]')
    target.setPointerCapture(event.pointerId)
    box.current?.setAttribute('data-dragging', 'true')
    if (element) element.style.zIndex = '3000'
    let swapTarget: PanelKind | null = null
    let next = { x: start.x, y: start.y, w: start.w, h: start.h }
    let frame = 0
    let last: PointerEvent | null = null

    const place = (p: { x: number; y: number; w: number; h: number }) => {
      const g = ghost.current
      if (!g) return
      g.style.display = 'block'
      g.style.left = `${(p.x / GRID_COLS) * 100}%`
      g.style.top = `${(p.y / GRID_ROWS) * 100}%`
      g.style.width = `${(p.w / GRID_COLS) * 100}%`
      g.style.height = `${(p.h / GRID_ROWS) * 100}%`
    }

    const paint = () => {
      frame = 0
      const e = last
      if (!e) return
      const rawX = e.clientX - from.x
      const rawY = e.clientY - from.y
      const dx = Math.round(rawX / cellW)
      const dy = Math.round(rawY / cellH)
      if (mode === 'move') {
        if (element) element.style.transform = `translate3d(${rawX}px, ${rawY}px, 0)`
        next = {
          ...next,
          x: Math.min(Math.max(0, start.x + dx), GRID_COLS - start.w),
          y: Math.min(Math.max(0, start.y + dy), GRID_ROWS - start.h),
        }
      } else {
        next = {
          ...next,
          w: Math.min(Math.max(2, start.w + dx), GRID_COLS - start.x),
          h: Math.min(Math.max(2, start.h + dy), GRID_ROWS - start.y),
        }
      }
      // The pointer over the middle half of another panel: dropping there trades places.
      let under: PanelKind | null = null
      if (mode === 'move') {
        const cx = (e.clientX - area.left) / cellW
        const cy = (e.clientY - area.top) / cellH
        under =
          [...panels]
            .filter((p) => p.kind !== panel.kind)
            .sort((a, b) => b.z - a.z)
            .find((p) => cx > p.x + p.w * 0.25 && cx < p.x + p.w * 0.75 && cy > p.y + p.h * 0.25 && cy < p.y + p.h * 0.75)?.kind ?? null
      }
      if (under !== swapTarget) {
        swapTarget = under
        setSwapWith(under)
      }
      if (under) {
        if (ghost.current) ghost.current.style.display = 'none'
      } else place(next)
    }

    const move = (e: PointerEvent) => {
      last = e
      if (!frame) frame = requestAnimationFrame(paint)
    }
    const up = () => {
      if (frame) cancelAnimationFrame(frame)
      if (ghost.current) ghost.current.style.display = 'none'
      const swapped = swapTarget ? panels.find((p) => p.kind === swapTarget) : undefined
      const land = swapped ? { x: swapped.x, y: swapped.y } : { x: next.x, y: next.y }
      const commit = () => {
        if (swapTarget) swapPanels(panel.kind, swapTarget, { x: start.x, y: start.y, w: start.w, h: start.h })
        else if (next.x !== start.x || next.y !== start.y || next.w !== start.w || next.h !== start.h) movePanel(panel.kind, next)
        raise(panel.kind)
        setSwapWith(null)
        box.current?.removeAttribute('data-dragging')
        if (element) element.style.zIndex = ''
        // The panel now stands at its new cell: drop the offset without animating it back.
        requestAnimationFrame(() => {
          if (!element) return
          element.style.transition = 'none'
          element.style.transform = ''
          requestAnimationFrame(() => (element.style.transition = ''))
        })
      }
      if (mode === 'move' && element) {
        // Glide from the pointer to the cell it snaps to, then hand over to the layout.
        element.style.transition = 'transform var(--dur-hover) var(--ease-out)'
        element.style.transform = `translate3d(${(land.x - start.x) * cellW}px, ${(land.y - start.y) * cellH}px, 0)`
        window.setTimeout(commit, 180)
      } else commit()
      target.removeEventListener('pointermove', move)
      target.removeEventListener('pointerup', up)
      target.removeEventListener('pointercancel', up)
    }
    target.addEventListener('pointermove', move)
    target.addEventListener('pointerup', up)
    target.addEventListener('pointercancel', up)
  }

  return (
    <div ref={box} className="relative mx-3 mb-3 min-h-0 flex-1" style={{ marginTop: top }}>
      <AnimatePresence>
        {arranging && (
          <motion.div
            key="cells"
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.6 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute inset-0 rounded-2xl"
            style={{
              backgroundImage: 'linear-gradient(to right, var(--line) 1px, transparent 1px), linear-gradient(to bottom, var(--line) 1px, transparent 1px)',
              backgroundSize: `calc(100% / ${GRID_COLS}) calc(100% / ${GRID_ROWS})`,
            }}
          />
        )}
      </AnimatePresence>
      <div
        ref={ghost}
        aria-hidden="true"
        className="pointer-events-none absolute z-[2000] hidden rounded-[var(--panel-radius)] border-2 border-dashed border-accent/70 bg-accent/10"
      />
      <AnimatePresence>
        {panels.map((panel, i) => (
          <motion.div
            key={panel.kind}
            data-panel={panel.kind}
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.18 } }}
            transition={{ duration: 0.45, ease: EASE, delay: Math.min(i, 6) * 0.05 }}
            className="focus-panel absolute transition-[left,top,width,height] duration-(--dur-panel) ease-(--ease-out)"
            // On release, not press: a press that starts a drag would re-render every panel first.
            onPointerUp={() => raise(panel.kind)}
            style={{
              left: `${(panel.x / GRID_COLS) * 100}%`,
              top: `${(panel.y / GRID_ROWS) * 100}%`,
              width: `${(panel.w / GRID_COLS) * 100}%`,
              height: `${(panel.h / GRID_ROWS) * 100}%`,
              padding: gap / 2,
              zIndex: panel.z + (panel.pinned ? 1000 : 0),
            }}
          >
            {children(panel, startDrag(panel))}
            <div className="focus-swap pointer-events-none absolute inset-0 z-30 hidden place-items-center" style={{ padding: gap / 2 }}>
              <div className="grid size-full place-items-center border-2 border-dashed border-accent bg-accent/15 text-sm font-semibold text-accent" style={{ borderRadius: 'var(--panel-radius)' }}>
                {t('focus.swap')}
              </div>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

function PanelFrame({ panel, arranging, titles, dragHandle, scale, children }: { panel: Panel; arranging: boolean; titles: boolean; dragHandle: DragHandle | null; scale: number; children: ReactNode }) {
  const { t } = useTranslation()
  const togglePanel = useFocus((s) => s.togglePanel)
  const Icon = ICONS[panel.kind]
  const bare = panel.bare && !arranging
  const title = arranging || (titles && !panel.noTitle && !panel.bare)
  return (
    <section
      className={`group/panel relative flex h-full flex-col overflow-hidden transition-[border-color,box-shadow,background] duration-300 ${
        bare ? '' : `border shadow-[0_8px_40px_-12px_rgb(0_0_0/0.6)] backdrop-blur-2xl hover:shadow-[0_12px_48px_-12px_rgb(0_0_0/0.7)] ${arranging ? 'border-accent/60' : 'border-line/70'}`
      }`}
      style={{ borderRadius: 'var(--panel-radius)', background: bare ? 'transparent' : 'var(--panel-bg)' }}
    >
      {title && (
        <div
          onPointerDown={dragHandle ? (e) => dragHandle(e, 'move') : undefined}
          className={`flex h-9 shrink-0 items-center gap-2 border-b border-line/50 px-3 text-xs font-semibold text-muted select-none ${dragHandle ? 'cursor-grab active:cursor-grabbing' : ''} ${arranging ? 'bg-accent/10' : ''}`}
        >
          {arranging ? <Grip className="size-4" /> : <Icon className="size-3.5" />}
          {panel.pinned && !arranging && <Pin className="size-3 text-accent" aria-label={t('focus.menu.pinned')} />}
          <span className="flex-1 truncate">{panel.title || t(`focus.panels.${panel.kind}`)}</span>
          {arranging && (
            <button type="button" onPointerDown={(e) => e.stopPropagation()} onClick={() => togglePanel(panel.kind)} aria-label={t('focus.hide')} className="rounded-md p-0.5 hover:bg-surface hover:text-fg">
              <X className="size-3.5" />
            </button>
          )}
        </div>
      )}
      <div className="relative min-h-0 flex-1" style={panel.kind === 'youtube' || panel.kind === 'music' ? undefined : { zoom: scale / 100 }}>
        {children}
      </div>
      {!arranging && dragHandle && (
        // Sizing at any time: a small corner that shows when the pointer is on the panel.
        <div
          onPointerDown={(e) => dragHandle(e, 'resize')}
          className="absolute right-0 bottom-0 z-20 size-4 cursor-nwse-resize opacity-0 transition-opacity duration-300 group-hover/panel:opacity-70"
          aria-label={t('focus.resize')}
          style={{ background: 'linear-gradient(135deg, transparent 55%, var(--accent) 55%)', borderBottomRightRadius: 'var(--panel-radius)' }}
        />
      )}
      {arranging && (
        <>
          {/* While arranging, the content can't take clicks: only moving and sizing. */}
          <div className="absolute inset-x-0 top-9 bottom-0 z-10 grid place-items-center bg-bg/40 text-xs text-muted">
            {panel.w}×{panel.h}
          </div>
          <div
            onPointerDown={dragHandle ? (e) => dragHandle(e, 'resize') : undefined}
            className="absolute right-0 bottom-0 z-20 size-9 cursor-nwse-resize"
            aria-label={t('focus.resize')}
            style={{ background: 'linear-gradient(135deg, transparent 50%, var(--accent) 50%)', borderBottomRightRadius: 'var(--panel-radius)' }}
          />
        </>
      )}
    </section>
  )
}

const ACCOUNT_PANELS: PanelKind[] = ['entry', 'table', 'book']

function PanelBody({ kind, guest, wall, covered }: { kind: PanelKind; guest: boolean; wall: boolean; covered: boolean }) {
  const { t } = useTranslation()
  if (guest && ACCOUNT_PANELS.includes(kind)) {
    // One invitation to sign in is enough: the other account panels just say they need it.
    if (!wall) return <div className="grid h-full place-items-center p-6 text-center text-sm text-subtle">{t('focus.needsAccount')}</div>
    return (
      <div className="grid h-full place-items-center p-6 text-center">
        <div className="flex max-w-xs flex-col items-center gap-3">
          <p className="text-sm text-muted">{t('focus.guest')}</p>
          <Link to="/welcome" className="btn btn-primary h-9 px-4 text-sm">
            {t('focus.signIn')}
          </Link>
        </div>
      </div>
    )
  }
  switch (kind) {
    case 'entry':
      return <EntryPanel />
    case 'table':
      return <TablePanel />
    case 'book':
      return <BookPanel />
    case 'game':
      return <GamePanel />
    case 'youtube':
    case 'music':
      return <VideoPanel id={kind} covered={covered} />
    case 'notes':
      return <NotesPanel />
    case 'timer':
      return <TimerPanel />
    case 'clock':
      return <ClockPanel />
    case 'text':
      return <TextPanel />
  }
}

/**
 * The right-click menu: for the panel under the mouse (rename it, take away its title or its
 * whole frame, choose what the word panel shows, hide it) and for the screen (add panels,
 * layouts, the bar, the look, full screen).
 */
function ContextMenu({
  menu,
  arranging,
  full,
  onClose,
  onArrange,
  onDrawer,
  onFull,
  onLeave,
}: {
  menu: Menu
  arranging: boolean
  full: boolean
  onClose: () => void
  onArrange: () => void
  onDrawer: () => void
  onFull: () => void
  onLeave: () => void
}) {
  const { t } = useTranslation()
  const { panels, look, setLook, movePanel, togglePanel, raise, usePreset, entryHidden, toggleEntryPart, resetAll } = useFocus()
  const box = useRef<HTMLDivElement>(null)
  const [place, setPlace] = useState({ left: menu.x, top: menu.y })
  const [renaming, setRenaming] = useState(false)
  const panel = menu.panel ? panels.find((p) => p.kind === menu.panel) : undefined
  const hidden = panels.filter((p) => !p.on)

  // Keep the whole menu on the screen.
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    // offsetWidth and offsetHeight: the size without the opening animation’s scale.
    const width = el.offsetWidth
    const height = el.offsetHeight
    setPlace({ left: Math.max(8, Math.min(menu.x, window.innerWidth - width - 8)), top: Math.max(8, Math.min(menu.y, window.innerHeight - height - 8)) })
  }, [menu.x, menu.y, renaming])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const act = (fn: () => void) => () => {
    fn()
    onClose()
  }

  return (
    <>
      <div className="fixed inset-0 z-[60]" onPointerDown={onClose} onContextMenu={(e) => (e.preventDefault(), onClose())} />
      <motion.div
        ref={box}
        role="menu"
        initial={{ opacity: 0, scale: 0.95, y: -4 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.12 } }}
        transition={{ duration: 0.18, ease: EASE }}
        style={{ ...place, transformOrigin: 'top left' }}
        className="glass fixed z-[61] flex max-h-[85vh] w-64 flex-col overflow-y-auto rounded-2xl border border-line bg-bg/90 p-1.5 text-sm shadow-2xl backdrop-blur-2xl"
      >
        {panel && (
          <>
            {renaming ? (
              <form
                className="p-1.5"
                onSubmit={(e) => {
                  e.preventDefault()
                  const value = new FormData(e.currentTarget).get('title')?.toString().trim().slice(0, 40)
                  movePanel(panel.kind, { title: value || undefined })
                  onClose()
                }}
              >
                <input name="title" autoFocus defaultValue={panel.title ?? t(`focus.panels.${panel.kind}`)} className="input h-9 w-full text-base sm:text-sm" maxLength={40} />
              </form>
            ) : (
              <MenuLabel>{panel.title || t(`focus.panels.${panel.kind}`)}</MenuLabel>
            )}
            {!renaming && <MenuItem icon={PenLine} label={t('focus.menu.rename')} onClick={() => setRenaming(true)} />}
            <MenuItem icon={panel.noTitle ? Eye : EyeOff} label={t(panel.noTitle ? 'focus.menu.showTitle' : 'focus.menu.hideTitle')} onClick={act(() => movePanel(panel.kind, { noTitle: !panel.noTitle }))} />
            <MenuItem icon={Layers} label={t(panel.bare ? 'focus.menu.frame' : 'focus.menu.bare')} onClick={act(() => movePanel(panel.kind, { bare: !panel.bare }))} />
            <MenuItem icon={Layers} label={t('focus.menu.front')} onClick={act(() => raise(panel.kind))} />
            <MenuItem icon={Pin} label={t(panel.pinned ? 'focus.menu.unpin' : 'focus.menu.pin')} onClick={act(() => movePanel(panel.kind, { pinned: !panel.pinned }))} />
            {panel.kind === 'entry' && (
              <div className="my-1 flex flex-wrap gap-1 px-2">
                {ENTRY_PARTS.map((part) => {
                  const on = !entryHidden.includes(part)
                  return (
                    <button
                      key={part}
                      type="button"
                      onClick={() => toggleEntryPart(part)}
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] transition-colors ${on ? 'border-accent/50 bg-accent/15 text-fg' : 'border-line text-muted hover:text-fg'}`}
                    >
                      {on && <Check className="size-3" />}
                      {t(`focus.parts.${part}`)}
                    </button>
                  )
                })}
              </div>
            )}
            <MenuItem icon={X} label={t('focus.menu.hidePanel')} danger onClick={act(() => togglePanel(panel.kind))} />
            <Divider />
          </>
        )}

        {hidden.length > 0 && (
          <>
            <MenuLabel>{t('focus.menu.add')}</MenuLabel>
            <div className="flex flex-wrap gap-1 px-2 pb-1.5">
              {hidden.map((p) => {
                const Icon = ICONS[p.kind]
                return (
                  <button key={p.kind} type="button" onClick={act(() => togglePanel(p.kind))} className="inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 text-xs text-muted transition-colors hover:bg-accent/20 hover:text-fg">
                    <Plus className="size-3" />
                    <Icon className="size-3.5" />
                    {p.title || t(`focus.panels.${p.kind}`)}
                  </button>
                )
              })}
            </div>
            <Divider />
          </>
        )}

        <MenuLabel>{t('focus.layout')}</MenuLabel>
        <div className="flex flex-wrap gap-1 px-2 pb-1.5">
          {PRESETS.map((p) => (
            <button key={p} type="button" onClick={act(() => usePreset(p))} className="rounded-full bg-surface px-2.5 py-1 text-xs text-muted transition-colors hover:bg-accent/20 hover:text-fg">
              {t(`focus.presets.${p}`)}
            </button>
          ))}
        </div>
        <Divider />

        <MenuLabel>{t('focus.menu.bar')}</MenuLabel>
        <div className="grid grid-cols-3 gap-1 px-2 pb-1.5">
          {(['show', 'hover', 'hide'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={act(() => {
                setLook({ toolbar: mode })
                if (mode === 'hide') toast(t('focus.menu.barHidden'), 'ok', '🖱️')
              })}
              className={`rounded-control px-2 py-1.5 text-xs transition-colors ${look.toolbar === mode ? 'bg-accent text-white' : 'bg-surface text-muted hover:text-fg'}`}
            >
              {t(`focus.menu.bars.${mode}`)}
            </button>
          ))}
        </div>
        <Divider />

        <MenuItem icon={LayoutGrid} label={t(arranging ? 'focus.done' : 'focus.arrange')} onClick={act(onArrange)} />
        <MenuItem icon={Palette} label={`${t('focus.look.title')}…`} onClick={act(onDrawer)} />
        <MenuItem icon={Maximize} label={t(full ? 'focus.menu.window' : 'focus.fullscreen')} onClick={act(onFull)} />
        <MenuItem
          icon={RotateCcw}
          label={t('focus.menu.reset')}
          onClick={act(() => {
            void confirmDialog({ title: t('focus.menu.resetTitle'), text: t('focus.menu.resetText'), confirm: t('focus.menu.reset'), tone: 'danger' }).then((ok) => ok && resetAll())
          })}
        />
        <Divider />
        <MenuItem icon={Exit} label={t('focus.exit')} onClick={act(onLeave)} />
      </motion.div>
    </>
  )
}

function MenuLabel({ children }: { children: ReactNode }) {
  return <div className="truncate px-2.5 pt-1.5 pb-1 text-[11px] font-semibold tracking-wide text-subtle uppercase">{children}</div>
}

function MenuItem({ icon: Icon, label, onClick, danger }: { icon: LucideIcon; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={`flex items-center gap-2.5 rounded-control px-2.5 py-2 text-left transition-colors ${danger ? 'text-danger hover:bg-danger/12' : 'hover:bg-surface'}`}
    >
      <Icon className="size-4 shrink-0 opacity-80" />
      <span className="truncate">{label}</span>
    </button>
  )
}

function Divider() {
  return <div className="my-1 h-px bg-line/70" />
}
