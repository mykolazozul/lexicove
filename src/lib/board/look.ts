// How the board games look, kept on this device: board colours, chess pieces, draughts colours,
// domino tiles, the table, and a couple of helpers (move hints, coordinates). Plus the soft
// sounds of a piece put down or taken.

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { TownTheme } from '../../components/board/TownThemes'
import { useSettings } from '../../stores/settings'

/**
 * Board colours; some with a texture (lightBg/darkBg: wood grain, veined marble, felt), drawn in
 * CSS so nothing extra is downloaded. light/dark stay the plain colours (backgammon's points,
 * the coordinates, the previews).
 */
type BoardColours = { light: string; dark: string; lightBg?: string; darkBg?: string }
export const BOARD_THEMES = {
  wood: { light: '#f0d9b5', dark: '#b58863' },
  walnut: {
    light: '#e8c99a',
    dark: '#7a4b2a',
    lightBg: `repeating-linear-gradient(92deg, rgb(120 80 40 / 0.10) 0 1px, transparent 1px 7px), repeating-linear-gradient(88deg, rgb(120 80 40 / 0.10) 0 1px, transparent 1px 13px), linear-gradient(160deg, #e8c99a, #e8c99a)`,
    darkBg: `repeating-linear-gradient(92deg, rgb(30 15 5 / 0.18) 0 1px, transparent 1px 7px), repeating-linear-gradient(88deg, rgb(30 15 5 / 0.18) 0 1px, transparent 1px 13px), linear-gradient(160deg, #7a4b2a, #7a4b2a)`,
  },
  marble: {
    light: '#eeebe5',
    dark: '#6f747c',
    lightBg: 'radial-gradient(120% 80% at 20% 10%, rgb(255 255 255 / 0.9), transparent 60%), linear-gradient(125deg, transparent 40%, rgb(150 150 160 / 0.25) 42%, transparent 46%), linear-gradient(35deg, transparent 60%, rgb(160 160 170 / 0.2) 62%, transparent 65%), #e9e6df',
    darkBg: 'radial-gradient(120% 80% at 20% 10%, rgb(255 255 255 / 0.18), transparent 60%), linear-gradient(125deg, transparent 40%, rgb(255 255 255 / 0.14) 42%, transparent 46%), linear-gradient(35deg, transparent 60%, rgb(255 255 255 / 0.1) 62%, transparent 65%), #5f646c',
  },
  felt: {
    light: '#e9e4cf',
    dark: '#2f6b4a',
    lightBg: 'radial-gradient(rgb(0 0 0 / 0.04) 1px, transparent 1px) 0 0 / 4px 4px, #e9e4cf',
    darkBg: 'radial-gradient(rgb(255 255 255 / 0.05) 1px, transparent 1px) 0 0 / 4px 4px, #2f6b4a',
  },
  green: { light: '#eeeed2', dark: '#769656' },
  blue: { light: '#dee3e6', dark: '#8ca2ad' },
  violet: { light: '#e4dcfb', dark: '#8b6fe0' },
  coral: { light: '#f8e6d8', dark: '#d9826a' },
  night: { light: '#5a5f6e', dark: '#30333d' },
} satisfies Record<string, BoardColours>
export type BoardTheme = keyof typeof BOARD_THEMES
/** A board square's background: its texture when it has one. */
export function squareBg(theme: BoardTheme, dark: boolean): string {
  const c: BoardColours = BOARD_THEMES[theme]
  return dark ? (c.darkBg ?? c.dark) : (c.lightBg ?? c.light)
}

export const CHESS_SETS = ['staunton', 'wood', 'metal', 'glass', 'neon', 'solid', 'outline', 'letters'] as const
export type ChessSet = (typeof CHESS_SETS)[number]

/** Draughts pieces: the light side's colours, then the dark side's (face, rim). */
export const DISC_COLORS = {
  classic: { w: ['#fbf7ee', '#cfc6b3'], b: ['#2b2b30', '#0f0f12'] },
  red: { w: ['#f1ece2', '#c9bfae'], b: ['#d4433b', '#8f231e'] },
  wood: { w: ['#f3dcae', '#c49a5c'], b: ['#7a4a2a', '#4a2a16'] },
  violet: { w: ['#ffffff', '#cfc7ee'], b: ['#7c5cd6', '#4b329a'] },
  gold: { w: ['#e7e9ee', '#a9aeb9'], b: ['#f2c14e', '#b8862a'] },
  marble: { w: ['#f8f5ef', '#b8b0a2'], b: ['#45454f', '#121216'] },
  glass: { w: ['#e9f5ff', '#8fb6d8'], b: ['#5a6185', '#1c2033'] },
  jade: { w: ['#f4efe3', '#c2b597'], b: ['#3f9e7a', '#1d5b44'] },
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

/** Noughts and crosses: the paper (background, grid lines) and the marks' colours (X, O). */
export const PAPERS = {
  notebook: { bg: '#fbfaf5', line: '#b9cfe8', grid: '#5b6b80' },
  chalk: { bg: '#24392f', line: '#4f6b5c', grid: '#e8efe9' },
  night: { bg: '#1c1d24', line: '#33343f', grid: '#9a9db0' },
  violet: { bg: '#f1ecff', line: '#d6cbfb', grid: '#6a51c9' },
} as const
export type Paper = keyof typeof PAPERS
export const MARKS = {
  classic: { x: '#2f6fe0', o: '#e5484d' },
  neon: { x: '#22d3ee', o: '#f472b6' },
  ink: { x: '#1d1d22', o: '#1d1d22' },
  gold: { x: '#7c5cd6', o: '#e0a50f' },
} as const
export type Marks = keyof typeof MARKS

/** Sea battle: the water, its grid, and the ships. */
export const SEAS = {
  ocean: { water: '#dcecfb', grid: '#9fc2e6', ship: '#43597a', hit: '#e5484d', miss: '#5a7da3' },
  night: { water: '#14223a', grid: '#2a3f63', ship: '#8aa4cc', hit: '#ff6b6b', miss: '#6c86ad' },
  paper: { water: '#fbfaf5', grid: '#b9cfe8', ship: '#3a3f4b', hit: '#d13438', miss: '#5b6b80' },
  lagoon: { water: '#d6f5ef', grid: '#8fd3c5', ship: '#2c6e63', hit: '#e5484d', miss: '#3f8f81' },
} as const
export type Sea = keyof typeof SEAS

type Look = {
  board: BoardTheme
  chessSet: ChessSet
  discs: DiscColor
  tiles: TileSkin
  table: TableTheme
  hints: boolean
  coords: boolean
  /** The bots say a word now and then. */
  botTalk: boolean
  /** Town's look (TownThemes). */
  town: TownTheme
  paper: Paper
  marks: Marks
  sea: Sea
  set: (look: Partial<Omit<Look, 'set'>>) => void
}

export const useBoardLook = create<Look>()(
  persist(
    (set) => ({ board: 'wood', chessSet: 'staunton', discs: 'classic', tiles: 'ivory', table: 'felt', hints: true, coords: true, botTalk: true, town: 'sunset', paper: 'notebook', marks: 'classic', sea: 'ocean', set: (look) => set(look) }),
    { name: 'lexicove-board-look' },
  ),
)

let audio: AudioContext | null = null

/**
 * The browser keeps sound asleep until the page is touched; a move that arrives from a friend
 * (no tap of mine) would be silent. The first touch wakes it, and every sound wakes it again.
 */
function wake(): AudioContext {
  audio ??= new AudioContext()
  if (audio.state === 'suspended') void audio.resume().catch(() => {})
  return audio
}
if (typeof window !== 'undefined') {
  const first = () => {
    try {
      wake()
    } catch {
      // No sound here.
    }
  }
  window.addEventListener('pointerdown', first, { once: true })
  window.addEventListener('keydown', first, { once: true })
}

/** A burst of noise through a filter: a splash (high, soft) or a blast (low, loud). */
function noise(ctx: AudioContext, delay: number, length: number, from: number, to: number, gain: number) {
  const t = ctx.currentTime + delay
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * length), ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2
  const source = ctx.createBufferSource()
  source.buffer = buffer
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(from, t)
  filter.frequency.exponentialRampToValueAtTime(to, t + length)
  const amp = ctx.createGain()
  amp.gain.setValueAtTime(gain, t)
  amp.gain.exponentialRampToValueAtTime(0.0001, t + length)
  source.connect(filter).connect(amp).connect(ctx.destination)
  source.start(t)
  source.stop(t + length)
}

/** Sea battle: a splash for a miss, a blast for a hit, a bigger blast and a sinking tone for a sunk ship. */
export function seaSound(kind: 'miss' | 'hit' | 'sunk') {
  if (!useSettings.getState().sounds || typeof window === 'undefined') return
  try {
    const ctx = wake()
    if (kind === 'miss') {
      noise(ctx, 0, 0.35, 3200, 600, 0.22)
      noise(ctx, 0.08, 0.25, 1800, 400, 0.12)
      return
    }
    noise(ctx, 0, kind === 'sunk' ? 0.9 : 0.45, kind === 'sunk' ? 900 : 1400, 80, kind === 'sunk' ? 0.55 : 0.4)
    if (kind === 'sunk') {
      noise(ctx, 0.25, 0.7, 600, 60, 0.35)
      const t = ctx.currentTime + 0.2
      const osc = ctx.createOscillator()
      const amp = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(220, t)
      osc.frequency.exponentialRampToValueAtTime(55, t + 1.1)
      amp.gain.setValueAtTime(0.18, t)
      amp.gain.exponentialRampToValueAtTime(0.0001, t + 1.2)
      osc.connect(amp).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 1.25)
    }
  } catch {
    // No sound where the browser won't allow it.
  }
}

/** A short wooden knock: softer for a move, brighter and double for a capture. */
export function knock(kind: 'move' | 'take' | 'end' = 'move') {
  if (!useSettings.getState().sounds || typeof window === 'undefined') return
  try {
    const ctx = wake()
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

/** A short tone: a bell-like note for coins and building. */
function tone(ctx: AudioContext, delay: number, freq: number, length: number, gain: number, type: OscillatorType = 'sine') {
  const t = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  const amp = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t)
  amp.gain.setValueAtTime(0.0001, t)
  amp.gain.exponentialRampToValueAtTime(gain, t + 0.008)
  amp.gain.exponentialRampToValueAtTime(0.0001, t + length)
  osc.connect(amp).connect(ctx.destination)
  osc.start(t)
  osc.stop(t + length + 0.02)
}

/**
 * Town's sounds: dice rattling and landing, coins clinking (paid or taken), a building going up
 * (hammer taps and a rising chime), a card turned over, an auction's gavel, a bankruptcy.
 */
export function townSound(kind: 'dice' | 'coins' | 'gain' | 'build' | 'card' | 'gavel' | 'step' | 'bankrupt') {
  if (!useSettings.getState().sounds || typeof window === 'undefined') return
  try {
    const ctx = wake()
    switch (kind) {
      case 'dice':
        // A rattle in the hand, then two dice landing.
        for (let i = 0; i < 9; i++) noise(ctx, i * 0.07 + Math.random() * 0.02, 0.05, 5200, 1600, 0.14)
        noise(ctx, 0.78, 0.09, 2600, 500, 0.3)
        noise(ctx, 0.88, 0.08, 2400, 500, 0.22)
        break
      case 'step':
        noise(ctx, 0, 0.05, 1800, 400, 0.08)
        break
      case 'coins':
        // Several coins chinking, a little falling in pitch.
        ;[0, 0.06, 0.13, 0.19, 0.24].forEach((d, i) => {
          tone(ctx, d, 2600 - i * 120, 0.18, 0.08, 'triangle')
          tone(ctx, d, 3900 - i * 160, 0.1, 0.04)
        })
        break
      case 'gain':
        ;[0, 0.07, 0.14].forEach((d, i) => tone(ctx, d, 1568 + i * 330, 0.25, 0.09, 'triangle'))
        break
      case 'build':
        noise(ctx, 0, 0.06, 1200, 300, 0.25)
        noise(ctx, 0.14, 0.06, 1200, 300, 0.25)
        ;[523, 659, 784, 1047].forEach((f, i) => tone(ctx, 0.3 + i * 0.08, f, 0.35, 0.08, 'triangle'))
        break
      case 'card':
        noise(ctx, 0, 0.22, 6000, 1200, 0.12)
        tone(ctx, 0.16, 880, 0.3, 0.05)
        break
      case 'gavel':
        noise(ctx, 0, 0.1, 900, 120, 0.4)
        tone(ctx, 0, 180, 0.15, 0.12, 'square')
        break
      case 'bankrupt':
        ;[392, 330, 262, 196].forEach((f, i) => tone(ctx, i * 0.16, f, 0.4, 0.08, 'sawtooth'))
        break
    }
  } catch {
    // No sound here.
  }
}

/** Billiards: the click of balls (louder the harder), a cushion's thud, a ball dropping into a pocket, the cue's tap. */
export function poolSound(kind: 'hit' | 'rail' | 'pocket' | 'cue', strength = 0.5) {
  if (!useSettings.getState().sounds || typeof window === 'undefined') return
  try {
    const ctx = wake()
    const s = Math.max(0.08, Math.min(1, strength))
    if (kind === 'hit') {
      tone(ctx, 0, 2400 + s * 900, 0.05, 0.05 + s * 0.12, 'sine')
      noise(ctx, 0, 0.03, 7000, 2500, 0.05 + s * 0.15)
    } else if (kind === 'rail') noise(ctx, 0, 0.08, 900, 200, 0.05 + s * 0.18)
    else if (kind === 'pocket') {
      noise(ctx, 0, 0.12, 700, 120, 0.25)
      tone(ctx, 0.06, 140, 0.18, 0.12, 'triangle')
    } else {
      tone(ctx, 0, 1200, 0.04, 0.08 + s * 0.08, 'triangle')
      noise(ctx, 0, 0.03, 4000, 1000, 0.08 + s * 0.1)
    }
  } catch {
    // No sound here.
  }
}
