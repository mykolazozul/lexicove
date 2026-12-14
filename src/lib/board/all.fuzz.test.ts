import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BOARD_GAMES, VARIANTS, apply, botMove, engineEnd, newSession, type BoardGame, type Level, type Session } from './session'
import type { BgState } from './backgammon'
import type { ChamState } from './chameleon'
import type { DominoState } from './dominoes'
import type { PoolState } from './pool'
import type { TownState } from './town'
import type { ChessState } from './chess'
import type { CheckersState } from './checkers'

/** Rules no game may break, whatever is played: nothing appears or vanishes. */
function check(s: Session, start: Session): string | null {
  const g = s.g as unknown
  if (s.game === 'backgammon') {
    const b = g as BgState
    for (const side of [0, 1] as const) {
      const sign = side === 0 ? 1 : -1
      const on = b.points.reduce((n, p) => n + Math.max(0, p * sign), 0)
      if (on + b.bar[side] + b.off[side] !== 15) return `backgammon side ${side}: ${on}+${b.bar[side]}+${b.off[side]} checkers`
    }
  }
  if (s.game === 'chameleon') {
    const c = g as ChamState
    const all = [...c.hands.flat(), ...c.deck, ...c.discard]
    if (all.length !== 108 || new Set(all).size !== 108) return `chameleon: ${all.length} cards, ${new Set(all).size} different`
  }
  if (s.game === 'dominoes') {
    const d = g as DominoState
    const tiles = (x: DominoState) => [...x.hands.flat(), ...x.stock, ...x.chain].map(([a, b]) => `${Math.min(a, b)}-${Math.max(a, b)}`)
    // Without a stock the tiles not dealt are set aside: as many as at the start, all different.
    const all = tiles(d)
    const was = tiles(start.g as DominoState).length
    if (all.length !== was || new Set(all).size !== was) return `dominoes: ${all.length} tiles of ${was}, ${new Set(all).size} different`
  }
  if (s.game === 'billiards') {
    const p = g as PoolState
    if (p.balls.length !== (start.g as PoolState).balls.length) return 'billiards: a ball went missing'
  }
  if (s.game === 'town') {
    const t = g as TownState
    if (t.money.some((m, i) => !t.out[i] && m < 0)) return `town: money below zero ${t.money}`
  }
  if (s.game === 'chess' || s.game === 'checkers') {
    const board = (g as ChessState | CheckersState).board
    const before = (start.g as ChessState | CheckersState).board
    const count = (b: readonly string[], white: boolean) => b.filter((p) => p && (p === p.toUpperCase()) === white).length
    if (s.game === 'chess' && (count(board, true) > count(before, true) || count(board, false) > count(before, false))) return 'chess: pieces appeared'
    if (s.game === 'checkers') {
      const w = board.filter((p) => p.toLowerCase() === 'w').length
      const b = board.filter((p) => p.toLowerCase() === 'b').length
      const w0 = before.filter((p) => p.toLowerCase() === 'w').length
      const b0 = before.filter((p) => p.toLowerCase() === 'b').length
      if (w > w0 || b > b0) return 'checkers: pieces appeared'
    }
  }
  return null
}

const LEVELS: Level[] = ['easy', 'normal', 'hard']
const GAMES_EACH: Partial<Record<BoardGame, number>> = { billiards: 3, town: 4, chess: 3, backgammon: 6, tictactoe: 4 }
const CAP: Partial<Record<BoardGame, number>> = { chess: 500, town: 4000, billiards: 1500, tictactoe: 400 }

/** The same games every run: the bots' dice, shuffles and aim come from a fixed sequence. */
function seeded(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

describe('every board game, bots against bots', () => {
  beforeEach(() => {
    vi.spyOn(Math, 'random').mockImplementation(seeded(11))
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })
  for (const game of BOARD_GAMES) {
    for (const variant of VARIANTS[game]) {
      it(`${game} / ${variant}: legal moves only, nothing lost, the game ends`, () => {
        const many = game === 'dominoes' || game === 'town' || game === 'chameleon'
        const runs = GAMES_EACH[game] ?? 8
        let unfinished = 0
        for (let k = 0; k < runs; k++) {
          const players = many ? 2 + (k % 3) : 2
          const level = LEVELS[k % 3]!
          const start = newSession({ game, variant, level, slots: Array.from({ length: players }, () => ({ kind: 'bot' as const })), sides: Array.from({ length: players }, (_, i) => [i]) })
          let s = start
          let n = 0
          const cap = CAP[game] ?? 3000
          while (!engineEnd(s) && n++ < cap) {
            const move = botMove(s)
            let next: Session
            try {
              next = apply(s, move)
            } catch (error) {
              throw new Error(`${game}/${variant} move ${n}: bot's move was refused: ${JSON.stringify(move).slice(0, 200)} (${String(error)})`)
            }
            const broken = check(next, start)
            if (broken) throw new Error(`${game}/${variant} move ${n}: ${broken}`)
            s = next
          }
          if (!engineEnd(s)) unfinished++
        }
        // Chess may run long between bots; everything else must finish.
        if (game !== 'chess') expect(unfinished).toBe(0)
      }, 240_000)
    }
  }
})
