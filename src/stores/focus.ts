import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { GameId } from '../lib/games'

// Focus mode (src/pages/FocusPage.tsx): the user's own workspace of panels on a grid, with its
// own look. Kept on this device.

export type PanelKind = 'entry' | 'table' | 'book' | 'game' | 'youtube' | 'music' | 'notes' | 'timer' | 'clock' | 'text'
export const PANEL_KINDS: PanelKind[] = ['entry', 'table', 'book', 'game', 'youtube', 'music', 'notes', 'timer', 'clock', 'text']

/**
 * Place on a grid of GRID_COLS × GRID_ROWS cells covering the screen, and the panel's own
 * touches from the right-click menu: a name of the user's, no title bar, no frame at all.
 */
export type Panel = {
  kind: PanelKind
  x: number
  y: number
  w: number
  h: number
  on: boolean
  z: number
  title?: string
  noTitle?: boolean
  bare?: boolean
  /** Always above the panels that aren't pinned. */
  pinned?: boolean
}

export const GRID_COLS = 24
export const GRID_ROWS = 16

export type Backdrop = 'color' | 'aurora' | 'night' | 'ocean' | 'forest' | 'sunset' | 'paper' | 'solid'
export const BACKDROPS: Backdrop[] = ['color', 'aurora', 'night', 'ocean', 'forest', 'sunset', 'paper', 'solid']

/** The user's own page colour: hue 0–360, lightness and saturation 0–100 (0 lightness is black). */
export type PageColor = { hue: number; light: number; sat: number }

export type FocusLook = {
  /** Accent hue, 0–360. */
  hue: number
  backdrop: Backdrop
  /** The colour of the 'color' backdrop. */
  page: PageColor
  /** Panels in the theme's colour, or in the page colour. */
  panelTint: 'theme' | 'page'
  /** How see-through the panels are, 0 (glass) – 100 (solid). */
  opacity: number
  /** Corner radius of the panels in px. */
  radius: number
  /** Text size, 85–130 %. */
  scale: number
  /** Gaps between panels in px. */
  gap: number
  /** Panel titles on top (always shown while arranging). */
  titles: boolean
  /** Full screen on entering (desktop app). */
  fullscreen: boolean
  /** The bar on top: always, only when the mouse is at the top edge, or never (right-click still works). */
  toolbar: 'show' | 'hover' | 'hide'
}

export const WORD_COLUMNS = ['word', 'translation', 'pronunciation', 'category', 'examples', 'explanation', 'added_on'] as const
export type WordColumn = (typeof WORD_COLUMNS)[number]
export const RULE_COLUMNS = ['rule', 'topic', 'explanation', 'examples', 'added_on'] as const
export type RuleColumn = (typeof RULE_COLUMNS)[number]

/** Parts of the word panel that can be taken away. */
export const ENTRY_PARTS = ['kind', 'translation', 'pronunciation', 'examples', 'explanation', 'category', 'tools', 'footer'] as const
export type EntryPart = (typeof ENTRY_PARTS)[number]

export type Preset = 'center' | 'video' | 'table' | 'play' | 'zen'
export const PRESETS: Preset[] = ['center', 'video', 'table', 'play', 'zen']

type Place = Pick<Panel, 'x' | 'y' | 'w' | 'h' | 'on'>
const OFF: Place = { x: 0, y: 0, w: 8, h: 6, on: false }

const LAYOUTS: Record<Preset, Partial<Record<PanelKind, Place>>> = {
  // The word in the middle, a game under it, the table on the right (the user's own idea).
  center: {
    entry: { x: 0, y: 0, w: 15, h: 7, on: true },
    game: { x: 0, y: 7, w: 15, h: 9, on: true },
    table: { x: 15, y: 0, w: 9, h: 16, on: true },
    youtube: { x: 0, y: 0, w: 12, h: 8, on: false },
    timer: { x: 19, y: 0, w: 5, h: 5, on: false },
    clock: { x: 19, y: 0, w: 5, h: 3, on: false },
  },
  // A video on the left, the word and notes beside it, the table under.
  video: {
    youtube: { x: 0, y: 0, w: 15, h: 10, on: true },
    entry: { x: 15, y: 0, w: 9, h: 6, on: true },
    notes: { x: 15, y: 6, w: 9, h: 4, on: true },
    table: { x: 0, y: 10, w: 24, h: 6, on: true },
  },
  // The whole table, with the word box and a timer on the side.
  table: {
    table: { x: 0, y: 0, w: 17, h: 16, on: true },
    entry: { x: 17, y: 0, w: 7, h: 8, on: true },
    timer: { x: 17, y: 8, w: 7, h: 8, on: true },
  },
  // A big game, a timer and the word box.
  play: {
    game: { x: 0, y: 0, w: 17, h: 16, on: true },
    entry: { x: 17, y: 0, w: 7, h: 9, on: true },
    timer: { x: 17, y: 9, w: 7, h: 7, on: true },
  },
  // Almost nothing: the word in the middle of an empty screen, and the time.
  zen: {
    entry: { x: 5, y: 4, w: 14, h: 8, on: true },
    clock: { x: 9, y: 0, w: 6, h: 3, on: true },
  },
}

function panelsOf(preset: Preset): Panel[] {
  return PANEL_KINDS.map((kind, i) => ({ kind, ...(LAYOUTS[preset][kind] ?? OFF), z: i + 1 }))
}

export const DEFAULT_LOOK: FocusLook = {
  hue: 293,
  backdrop: 'aurora',
  page: { hue: 293, light: 0, sat: 0 },
  panelTint: 'theme',
  opacity: 55,
  radius: 22,
  scale: 100,
  gap: 12,
  titles: true,
  fullscreen: true,
  toolbar: 'show',
}

type FocusState = {
  panels: Panel[]
  look: FocusLook
  game: GameId
  notes: string
  /** The words of the "text" panel: a goal, a quote, anything. */
  label: string
  /** The reader document shown in the "book" panel. */
  book: string
  setBook: (book: string) => void
  /** Desktop app: the function key that opens focus mode, "" for none. */
  key: string
  /** Pomodoro lengths in minutes. */
  work: number
  rest: number
  /** Generated background sound while focusing. */
  noise: 'off' | 'brown' | 'rain' | 'white'
  /** Columns shown in the table panel. */
  wordColumns: WordColumn[]
  ruleColumns: RuleColumn[]
  /** Parts of the word panel taken away from it. */
  entryHidden: EntryPart[]
  setColumns: (kind: 'words' | 'rules', columns: string[]) => void
  movePanel: (kind: PanelKind, place: Partial<Omit<Panel, 'kind'>>) => void
  raise: (kind: PanelKind) => void
  /** Two panels trade places and sizes (a panel dropped in place of another). */
  swapPanels: (a: PanelKind, b: PanelKind, aFrom: Pick<Panel, 'x' | 'y' | 'w' | 'h'>) => void
  togglePanel: (kind: PanelKind) => void
  usePreset: (preset: Preset) => void
  setLook: (look: Partial<FocusLook>) => void
  setGame: (game: GameId) => void
  setNotes: (notes: string) => void
  setLabel: (label: string) => void
  setKey: (key: string) => void
  setTimer: (work: number, rest: number) => void
  setNoise: (noise: FocusState['noise']) => void
  toggleEntryPart: (part: EntryPart) => void
  /** Back to how it was at first: layout, look and the panels' own touches. */
  resetAll: () => void
}

export const useFocus = create<FocusState>()(
  persist(
    (set, get) => ({
      panels: panelsOf('center'),
      look: DEFAULT_LOOK,
      game: 'memory',
      notes: '',
      label: '',
      book: '',
      setBook: (book) => set({ book }),
      key: 'F8',
      work: 25,
      rest: 5,
      noise: 'off',
      wordColumns: ['word', 'translation', 'category'],
      ruleColumns: ['rule', 'topic', 'explanation'],
      entryHidden: [],
      setColumns: (kind, columns) =>
        kind === 'words' ? set({ wordColumns: columns as WordColumn[] }) : set({ ruleColumns: columns as RuleColumn[] }),
      movePanel: (kind, place) => set({ panels: get().panels.map((p) => (p.kind === kind ? clamp({ ...p, ...place }) : p)) }),
      raise: (kind) => {
        const top = Math.max(...get().panels.map((p) => p.z))
        const panel = get().panels.find((p) => p.kind === kind)
        if (panel && panel.z !== top) set({ panels: get().panels.map((p) => (p.kind === kind ? { ...p, z: top + 1 } : p)) })
      },
      swapPanels: (a, b, aFrom) => {
        const target = get().panels.find((p) => p.kind === b)
        if (!target) return
        const top = Math.max(...get().panels.map((p) => p.z))
        set({
          panels: get().panels.map((p) =>
            p.kind === a ? { ...p, x: target.x, y: target.y, w: target.w, h: target.h, z: top + 1 } : p.kind === b ? { ...p, ...aFrom } : p,
          ),
        })
      },
      togglePanel: (kind) => {
        const panels = get().panels
        const top = Math.max(...panels.map((p) => p.z))
        set({
          panels: panels.map((p) => {
            if (p.kind !== kind) return p
            if (p.on) return { ...p, on: false }
            // Turned on: on a free part of the screen if there is one, not on top of the others.
            const others = panels.filter((q) => q.on && q.kind !== kind)
            const spot = overlaps(p, others) ? freeSpot(p.w, p.h, others) : null
            return { ...p, ...spot, on: true, z: top + 1 }
          }),
        })
      },
      // A layout moves the panels but keeps the names and touches the user gave them.
      usePreset: (preset) => {
        const touches = new Map(get().panels.map((p) => [p.kind, { title: p.title, noTitle: p.noTitle, bare: p.bare, pinned: p.pinned }]))
        set({ panels: panelsOf(preset).map((p) => ({ ...p, ...touches.get(p.kind) })) })
      },
      setLook: (look) => set({ look: { ...get().look, ...look } }),
      setGame: (game) => set({ game }),
      setNotes: (notes) => set({ notes: notes.slice(0, 20_000) }),
      setLabel: (label) => set({ label: label.slice(0, 500) }),
      setKey: (key) => set({ key }),
      setTimer: (work, rest) => set({ work, rest }),
      setNoise: (noise) => set({ noise }),
      toggleEntryPart: (part) => {
        const hidden = get().entryHidden
        set({ entryHidden: hidden.includes(part) ? hidden.filter((p) => p !== part) : [...hidden, part] })
      },
      resetAll: () => set({ panels: panelsOf('center'), look: DEFAULT_LOOK, entryHidden: [] }),
    }),
    {
      name: 'lexicove-focus',
      version: 3,
      // Version 2 added the page colour, version 3 the clock and text panels and the bar setting.
      migrate: (stored) => {
        const state = stored as { look?: Partial<FocusLook>; panels?: Panel[] }
        const panels = state.panels ?? []
        const missing = panelsOf('center').filter((p) => !panels.some((q) => q.kind === p.kind))
        return { ...state, look: { ...DEFAULT_LOOK, ...state.look }, panels: [...panels, ...missing] } as never
      },
    },
  ),
)

/** Keeps a panel on the grid and at least 2 × 2 cells big. */
function clamp(panel: Panel): Panel {
  const w = Math.max(2, Math.min(GRID_COLS, Math.round(panel.w)))
  const h = Math.max(2, Math.min(GRID_ROWS, Math.round(panel.h)))
  const x = Math.max(0, Math.min(GRID_COLS - w, Math.round(panel.x)))
  const y = Math.max(0, Math.min(GRID_ROWS - h, Math.round(panel.y)))
  return { ...panel, x, y, w, h }
}

function overlaps(a: Pick<Panel, 'x' | 'y' | 'w' | 'h'>, others: Panel[]): boolean {
  return others.some((b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h)
}

/** The first place where a panel of this size touches no other, trying smaller sizes too. */
export function freeSpot(w: number, h: number, others: Panel[]): Pick<Panel, 'x' | 'y' | 'w' | 'h'> | null {
  for (const [sw, sh] of [[w, h], [Math.max(3, w - 2), Math.max(3, h - 2)], [4, 3]] as const) {
    for (let y = 0; y + sh <= GRID_ROWS; y++) {
      for (let x = GRID_COLS - sw; x >= 0; x--) {
        const spot = { x, y, w: sw, h: sh }
        if (!overlaps(spot, others)) return spot
      }
    }
  }
  return null
}
