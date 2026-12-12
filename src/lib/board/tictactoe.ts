// Noughts and crosses on boards of several sizes, and the "board of boards" (ultimate):
// - ttt3: 3×3, three in a row; ttt4: 6×6, four in a row; five10/15/19: five in a row on a
//   10×10, 15×15 or 19×19 board.
// - ultimate: nine small boards in a big one. The square you play in a small board sends the
//   other player to the small board in the same place; winning a small board takes its square of
//   the big board, three big squares in a row win. Sent to a finished board, you may play anywhere.
// X (side 0) moves first. Cells are numbered row by row; ultimate: board * 9 + square.

export type TttVariant = 'ttt3' | 'ttt4' | 'gomoku10' | 'gomoku15' | 'gomoku19' | 'ultimate'
export const TTT_VARIANTS: TttVariant[] = ['ttt3', 'ttt4', 'gomoku10', 'gomoku15', 'gomoku19', 'ultimate']

export type TttState = {
  variant: TttVariant
  size: number
  win: number
  /** '' empty, 'x' or 'o'. */
  cells: string[]
  turn: 0 | 1
  last: number | null
  /** The cells of the winning line once there is one (ultimate: the big board's squares). */
  line: number[] | null
  winner: 0 | 1 | null
  over: boolean
  /** Ultimate: who took each small board ('' open, 'x', 'o', 'd' drawn), and where to play next (null: anywhere). */
  boards: string[]
  forced: number | null
  moves: number
}

const SHAPES: Record<Exclude<TttVariant, 'ultimate'>, { size: number; win: number }> = {
  ttt3: { size: 3, win: 3 },
  ttt4: { size: 6, win: 4 },
  gomoku10: { size: 10, win: 5 },
  gomoku15: { size: 15, win: 5 },
  gomoku19: { size: 19, win: 5 },
}

export function newTtt(variant: TttVariant = 'ttt3'): TttState {
  if (variant === 'ultimate') return { variant, size: 9, win: 3, cells: new Array(81).fill(''), turn: 0, last: null, line: null, winner: null, over: false, boards: new Array(9).fill(''), forced: null, moves: 0 }
  const { size, win } = SHAPES[variant]
  return { variant, size, win, cells: new Array(size * size).fill(''), turn: 0, last: null, line: null, winner: null, over: false, boards: [], forced: null, moves: 0 }
}

const mark = (side: 0 | 1) => (side === 0 ? 'x' : 'o')
const DIRS = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
] as const

/** The line of `win` through `at` on a size×size grid of `cells`, if `at` completes one. */
function lineThrough(cells: readonly string[], size: number, win: number, at: number): number[] | null {
  const m = cells[at]
  if (!m || m === 'd') return null
  const r0 = Math.floor(at / size)
  const c0 = at % size
  for (const [dr, dc] of DIRS) {
    const line = [at]
    for (const sign of [1, -1]) {
      let r = r0 + dr * sign
      let c = c0 + dc * sign
      while (r >= 0 && c >= 0 && r < size && c < size && cells[r * size + c] === m) {
        line.push(r * size + c)
        r += dr * sign
        c += dc * sign
      }
    }
    if (line.length >= win) return line.sort((a, b) => a - b)
  }
  return null
}

export function legalTtt(s: TttState): number[] {
  if (s.over) return []
  if (s.variant !== 'ultimate') return s.cells.flatMap((v, i) => (v ? [] : [i]))
  const out: number[] = []
  for (let b = 0; b < 9; b++) {
    if (s.boards[b]) continue
    if (s.forced !== null && s.forced !== b) continue
    for (let q = 0; q < 9; q++) if (!s.cells[b * 9 + q]) out.push(b * 9 + q)
  }
  return out
}

export function playTtt(s: TttState, cell: number, check = true): TttState {
  if (check && !legalTtt(s).includes(cell)) throw new Error('illegal')
  const cells = s.cells.slice()
  cells[cell] = mark(s.turn)
  const next: TttState = { ...s, cells, last: cell, moves: s.moves + 1, turn: s.turn === 0 ? 1 : 0 }
  if (s.variant !== 'ultimate') {
    const line = lineThrough(cells, s.size, s.win, cell)
    if (line) return { ...next, line, winner: s.turn, over: true }
    if (cells.every(Boolean)) return { ...next, over: true }
    return next
  }
  const b = Math.floor(cell / 9)
  const q = cell % 9
  const boards = s.boards.slice()
  const small = cells.slice(b * 9, b * 9 + 9)
  if (lineThrough(small, 3, 3, q)) boards[b] = mark(s.turn)
  else if (small.every(Boolean)) boards[b] = 'd'
  next.boards = boards
  if (boards[b] === mark(s.turn)) {
    const line = lineThrough(boards, 3, 3, b)
    if (line) return { ...next, line, winner: s.turn, over: true }
  }
  next.forced = boards[q] ? null : q
  if (boards.every(Boolean)) {
    // Every small board decided with no line: most boards taken wins.
    const x = boards.filter((v) => v === 'x').length
    const o = boards.filter((v) => v === 'o').length
    return { ...next, over: true, winner: x === o ? null : x > o ? 0 : 1 }
  }
  return next
}

// —— The bot ——

/** Classic 3×3, played perfectly (with the moves that win soonest first). */
function perfect(s: TttState): { score: number; move: number } {
  if (s.over) return { score: s.winner === null ? 0 : -10 + 0, move: -1 }
  let best = { score: -Infinity, move: -1 }
  for (const m of legalTtt(s)) {
    const after = playTtt(s, m, false)
    const score = after.over ? (after.winner === null ? 0 : 10 - after.moves * 0.01) : -perfect(after).score * 0.99
    if (score > best.score) best = { score, move: m }
  }
  return best
}

const PATTERN = [0, 1, 12, 160, 3000, 100000]

/**
 * How good a free square is on a big board, for `side`: the runs it would make in the four
 * directions (longer and less blocked is better). Attack and defence both count.
 */
function cellValue(s: TttState, at: number, side: 0 | 1): number {
  const size = s.size
  const r0 = Math.floor(at / size)
  const c0 = at % size
  let total = 0
  for (const who of [side, side === 0 ? 1 : 0] as const) {
    const m = mark(who)
    for (const [dr, dc] of DIRS) {
      let count = 1
      let open = 0
      for (const sign of [1, -1]) {
        let r = r0 + dr * sign
        let c = c0 + dc * sign
        while (r >= 0 && c >= 0 && r < size && c < size && s.cells[r * size + c] === m) {
          count++
          r += dr * sign
          c += dc * sign
        }
        if (r >= 0 && c >= 0 && r < size && c < size && !s.cells[r * size + c]) open++
      }
      const run = Math.min(count, s.win)
      if (run >= s.win) total += who === side ? 1_000_000 : 500_000
      else if (open > 0) total += PATTERN[Math.min(5, run + (s.win - 5 < 0 ? 5 - s.win : 0))]! * open * (who === side ? 1.1 : 1)
    }
  }
  return total
}

/** Ultimate: a rough score of the position for the side to move. */
function ultimateScore(s: TttState): number {
  const me = mark(s.turn)
  const them = mark(s.turn === 0 ? 1 : 0)
  let score = 0
  const weight = [3, 2, 3, 2, 4, 2, 3, 2, 3]
  s.boards.forEach((v, b) => {
    if (v === me) score += 100 * weight[b]!
    else if (v === them) score -= 100 * weight[b]!
    else if (!v) for (let q = 0; q < 9; q++) {
      const c = s.cells[b * 9 + q]
      if (c === me) score += weight[q]!
      else if (c === them) score -= weight[q]!
    }
  })
  return score
}

function ultimateSearch(s: TttState, depth: number, alpha: number, beta: number): number {
  if (s.over) return s.winner === null ? 0 : -100000 - depth
  if (depth === 0) return ultimateScore(s)
  for (const m of legalTtt(s)) {
    const v = -ultimateSearch(playTtt(s, m, false), depth - 1, -beta, -alpha)
    if (v >= beta) return beta
    if (v > alpha) alpha = v
  }
  return alpha
}

export function tttBotMove(s: TttState, level: 'easy' | 'normal' | 'hard', random: () => number = Math.random): number {
  const moves = legalTtt(s)
  if (moves.length === 1) return moves[0]!
  const slip = level === 'easy' ? 0.35 : level === 'normal' ? 0.08 : 0
  if (random() < slip) return moves[Math.floor(random() * moves.length)]!
  if (s.variant === 'ttt3') return perfect(s).move
  if (s.variant === 'ultimate') {
    const depth = level === 'hard' ? 4 : level === 'normal' ? 3 : 1
    let best = moves[0]!
    let bestValue = -Infinity
    for (const m of moves) {
      const v = -ultimateSearch(playTtt(s, m, false), depth - 1, -Infinity, Infinity) + random() * 2
      if (v > bestValue) {
        bestValue = v
        best = m
      }
    }
    return best
  }
  // Big boards: only squares near stones are worth a look; the first move goes to the centre.
  if (s.moves === 0) return Math.floor(s.size / 2) * s.size + Math.floor(s.size / 2)
  const near = moves.filter((at) => {
    const r = Math.floor(at / s.size)
    const c = at % s.size
    for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
      const rr = r + dr
      const cc = c + dc
      if (rr >= 0 && cc >= 0 && rr < s.size && cc < s.size && s.cells[rr * s.size + cc]) return true
    }
    return false
  })
  const noise = level === 'hard' ? 0.02 : 0.25
  let best = near[0] ?? moves[0]!
  let bestValue = -Infinity
  for (const at of near) {
    const v = cellValue(s, at, s.turn) * (1 + random() * noise)
    if (v > bestValue) {
      bestValue = v
      best = at
    }
  }
  return best
}
