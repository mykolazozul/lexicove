// How the board games look, kept on this device: board colours, chess pieces, draughts colours,
// domino tiles, the table, and a couple of helpers (move hints, coordinates). Plus the soft
// sounds of a piece put down or taken.

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { useSettings } from '../../stores/settings'

export const BOARD_THEMES = {
  wood: { light: '#f0d9b5', dark: '#b58863' },
  green: { light: '#eeeed2', dark: '#769656' },
  blue: { light: '#dee3e6', dark: '#8ca2ad' },
  violet: { light: '#e4dcfb', dark: '#8b6fe0' },
  coral: { light: '#f8e6d8', dark: '#d9826a' },
  night: { light: '#5a5f6e', dark: '#30333d' },
} as const
export type BoardTheme = keyof typeof BOARD_THEMES

export const CHESS_SETS = ['solid', 'outline', 'letters'] as const
export type ChessSet = (typeof CHESS_SETS)[number]

/** Draughts pieces: the light side's colours, then the dark side's (face, rim). */
export const DISC_COLORS = {
  classic: { w: ['#fbf7ee', '#cfc6b3'], b: ['#2b2b30', '#0f0f12'] },
  red: { w: ['#f1ece2', '#c9bfae'], b: ['#d4433b', '#8f231e'] },
  wood: { w: ['#f3dcae', '#c49a5c'], b: ['#7a4a2a', '#4a2a16'] },
  violet: { w: ['#ffffff', '#cfc7ee'], b: ['#7c5cd6', '#4b329a'] },
  gold: { w: ['#e7e9ee', '#a9aeb9'], b: ['#f2c14e', '#b8862a'] },
} as const
export type DiscColor = keyof typeof DISC_COLORS

export const TILE_SKINS = {
  ivory: { face: '#fbf8f1', edge: '#d9d2c3', pip: '#1d1d22', line: '#b9b1a0' },
  onyx: { face: '#1f2027', edge: '#0d0d11', pip: '#f4f4f6', line: '#4a4b55' },
  violet: { face: '#7c5cd6', edge: '#4f37a3', pip: '#ffffff', line: '#a993ef' },
  rainbow: { face: '#fbf8f1', edge: '#d9d2c3', pip: 'rainbow', line: '#b9b1a0' },
} as const
export type TileSkin = keyof typeof TILE_SKINS
/** Pips in colour by number (the "rainbow" tiles). */
export const PIP_COLORS = ['', '#e5484d', '#f2994a', '#e2b300', '#30a46c', '#3e8ef7', '#8e4ec6']

export const TABLES = {
  felt: 'radial-gradient(ellipse at center, #2f7d52 0%, #1d5a39 70%, #164a2f 100%)',
  wood: 'radial-gradient(ellipse at center, #9a6a43 0%, #7a4f2f 70%, #5f3c22 100%)',
  navy: 'radial-gradient(ellipse at center, #2c3e66 0%, #1c2a4a 70%, #141f38 100%)',
  dark: 'radial-gradient(ellipse at center, #2a2b33 0%, #1a1b21 70%, #121318 100%)',
} as const
export type TableTheme = keyof typeof TABLES

type Look = {
  board: BoardTheme
  chessSet: ChessSet
  discs: DiscColor
  tiles: TileSkin
  table: TableTheme
  hints: boolean
  coords: boolean
  set: (look: Partial<Omit<Look, 'set'>>) => void
}

export const useBoardLook = create<Look>()(
  persist(
    (set) => ({ board: 'wood', chessSet: 'solid', discs: 'classic', tiles: 'ivory', table: 'felt', hints: true, coords: true, set: (look) => set(look) }),
    { name: 'lexicove-board-look' },
  ),
)

let audio: AudioContext | null = null

/** A short wooden knock: softer for a move, brighter and double for a capture. */
export function knock(kind: 'move' | 'take' | 'end' = 'move') {
  if (!useSettings.getState().sounds || typeof window === 'undefined') return
  try {
    audio ??= new AudioContext()
    const ctx = audio
    const hit = (delay: number, freq: number, gain: number) => {
      const t = ctx.currentTime + delay
      const osc = ctx.createOscillator()
      const amp = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(freq, t)
      osc.frequency.exponentialRampToValueAtTime(freq * 0.55, t + 0.09)
      amp.gain.setValueAtTime(gain, t)
      amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.12)
      osc.connect(amp).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.13)
    }
    if (kind === 'move') hit(0, 420, 0.18)
    else if (kind === 'take') {
      hit(0, 520, 0.2)
      hit(0.06, 360, 0.16)
    } else {
      hit(0, 523, 0.14)
      hit(0.12, 659, 0.14)
      hit(0.24, 784, 0.16)
    }
  } catch {
    // No sound where the browser won't allow it.
  }
}
