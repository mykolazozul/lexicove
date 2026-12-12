// Draughts (checkers) with four sets of rules, for Lexicove's board games.
// - ukrainian: 8×8, men take backwards too, flying kings, taking is a must (any line, not the
//   longest), a man reaching the far row mid-capture becomes a king and goes on taking as one.
// - english: 8×8, men take forwards only, kings move one square, taking is a must.
// - international: 10×10, men take backwards, flying kings, the line taking the most is a must,
//   a man becomes a king only if it ends its move on the far row.
// - giveaway: Ukrainian rules, but whoever loses all pieces (or can't move) wins.
// The board is size×size, square = row*size+col, row 0 at the bottom (white's side). Pieces:
// 'w' white man, 'W' white king, 'b' black man, 'B' black king, '' empty. White moves first.

export type CheckersVariant = 'ukrainian' | 'english' | 'international' | 'giveaway'
export const CHECKERS_VARIANTS: CheckersVariant[] = ['ukrainian', 'english', 'international', 'giveaway']

export type Side = 'w' | 'b'
/** A move: the squares it passes through (from, landing squares…) and the squares taken. */
export type CheckersMove = { path: number[]; taken: number[] }
export type CheckersState = { variant: CheckersVariant; size: number; board: string[]; turn: Side; quiet: number; last: CheckersMove | null; moves: number }
export type CheckersResult = { over: false } | { over: true; winner: Side | null; reason: 'noPieces' | 'noMoves' | 'draw' }

type Rules = { size: number; rows: number; backTake: boolean; flying: boolean; longest: boolean; promoteMid: boolean; giveaway: boolean }

export function rulesOf(variant: CheckersVariant): Rules {
  if (variant === 'english') return { size: 8, rows: 3, backTake: false, flying: false, longest: false, promoteMid: false, giveaway: false }
  if (variant === 'international') return { size: 10, rows: 4, backTake: true, flying: true, longest: true, promoteMid: false, giveaway: false }
  return { size: 8, rows: 3, backTake: true, flying: true, longest: false, promoteMid: true, giveaway: variant === 'giveaway' }
}

const sideOf = (p: string): Side | null => (!p ? null : p.toLowerCase() === 'w' ? 'w' : 'b')
const isKing = (p: string) => p === 'W' || p === 'B'
const other = (s: Side): Side => (s === 'w' ? 'b' : 'w')

/** Dark squares only: the ones where (row + col) is even, a1 being dark. */
export const playable = (size: number, sq: number) => (Math.floor(sq / size) + (sq % size)) % 2 === 0

export function newCheckers(variant: CheckersVariant = 'ukrainian'): CheckersState {
  const r = rulesOf(variant)
  const board: string[] = new Array(r.size * r.size).fill('')
  for (let sq = 0; sq < board.length; sq++) {
    if (!playable(r.size, sq)) continue
    const row = Math.floor(sq / r.size)
    if (row < r.rows) board[sq] = 'w'
    else if (row >= r.size - r.rows) board[sq] = 'b'
  }
  return { variant, size: r.size, board, turn: 'w', quiet: 0, last: null, moves: 0 }
}

const DIRS = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const

function at(size: number, row: number, col: number): number {
  return row < 0 || col < 0 || row >= size || col >= size ? -1 : row * size + col
}

/** Every capture line from `from`, as far as each goes. */
function captures(s: CheckersState, r: Rules, from: number, piece: string, board: string[], taken: number[], path: number[], out: CheckersMove[]) {
  const size = s.size
  const me = sideOf(piece)!
  const row = Math.floor(from / size)
  const col = from % size
  const forward = me === 'w' ? 1 : -1
  let extended = false
  for (const [dr, dc] of DIRS) {
    if (!isKing(piece) && !r.backTake && dr !== forward) continue
    if (isKing(piece) && r.flying) {
      // Slide to the first piece; it must be an enemy not taken yet, with free squares after it.
      let k = 1
      let sq = at(size, row + dr * k, col + dc * k)
      while (sq >= 0 && !board[sq]) sq = at(size, row + dr * ++k, col + dc * k)
      if (sq < 0 || sideOf(board[sq]!) === me || taken.includes(sq)) continue
      const victim = sq
      let j = k + 1
      let land = at(size, row + dr * j, col + dc * j)
      const found: CheckersMove[] = []
      while (land >= 0 && !board[land]) {
        extended = true
        const next = board.slice()
        next[from] = ''
        next[land] = piece
        captures(s, r, land, piece, next, [...taken, victim], [...path, land], found)
        land = at(size, row + dr * ++j, col + dc * j)
      }
      // A king must land where it can go on taking, when there is such a square.
      const longer = found.filter((m) => m.taken.length > taken.length + 1)
      out.push(...(longer.length ? longer : found))
      continue
    }
    const victim = at(size, row + dr, col + dc)
    const land = at(size, row + 2 * dr, col + 2 * dc)
    if (victim < 0 || land < 0 || !board[victim] || sideOf(board[victim]!) === me || taken.includes(victim) || board[land]) continue
    extended = true
    const next = board.slice()
    next[from] = ''
    const lastRow = me === 'w' ? size - 1 : 0
    let moved = piece
    const crowned = !isKing(piece) && Math.floor(land / size) === lastRow
    if (crowned && r.promoteMid) moved = piece.toUpperCase()
    next[land] = moved
    // English rules: a man crowned while taking stops there.
    if (crowned && !r.promoteMid && !r.longest) out.push({ path: [...path, land], taken: [...taken, victim] })
    else captures(s, r, land, moved, next, [...taken, victim], [...path, land], out)
  }
  // Taken pieces stay on the board until the move ends (they can't be jumped twice).
  if (!extended && taken.length) out.push({ path, taken })
}

export function legalCheckers(s: CheckersState): CheckersMove[] {
  const r = rulesOf(s.variant)
  const size = s.size
  const takes: CheckersMove[] = []
  for (let sq = 0; sq < s.board.length; sq++) {
    const p = s.board[sq]!
    if (sideOf(p) !== s.turn) continue
    captures(s, r, sq, p, s.board, [], [sq], takes)
  }
  if (takes.length) {
    if (!r.longest) return dedupe(takes)
    const most = Math.max(...takes.map((m) => m.taken.length))
    return dedupe(takes.filter((m) => m.taken.length === most))
  }
  const out: CheckersMove[] = []
  const forward = s.turn === 'w' ? 1 : -1
  for (let sq = 0; sq < s.board.length; sq++) {
    const p = s.board[sq]!
    if (sideOf(p) !== s.turn) continue
    const row = Math.floor(sq / size)
    const col = sq % size
    for (const [dr, dc] of DIRS) {
      if (!isKing(p) && dr !== forward) continue
      let k = 1
      let to = at(size, row + dr, col + dc)
      while (to >= 0 && !s.board[to]) {
        out.push({ path: [sq, to], taken: [] })
        if (!(isKing(p) && r.flying)) break
        to = at(size, row + dr * ++k, col + dc * k)
      }
    }
  }
  return out
}

function dedupe(moves: CheckersMove[]): CheckersMove[] {
  const seen = new Set<string>()
  return moves.filter((m) => {
    const key = m.path.join('-') + '/' + [...m.taken].sort((a, b) => a - b).join(',')
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export function sameCheckersMove(a: CheckersMove, b: CheckersMove): boolean {
  return a.path.join('-') === b.path.join('-') && [...a.taken].sort().join() === [...b.taken].sort().join()
}

export function playCheckers(s: CheckersState, m: CheckersMove, check = true): CheckersState {
  if (check && !legalCheckers(s).some((x) => sameCheckersMove(x, m))) throw new Error('illegal')
  const r = rulesOf(s.variant)
  const board = s.board.slice()
  const from = m.path[0]!
  const to = m.path[m.path.length - 1]!
  let piece = board[from]!
  board[from] = ''
  for (const sq of m.taken) board[sq] = ''
  const lastRow = s.turn === 'w' ? s.size - 1 : 0
  const crossed = r.promoteMid ? m.path.some((sq) => Math.floor(sq / s.size) === lastRow) : Math.floor(to / s.size) === lastRow
  if (!isKing(piece) && crossed) piece = piece.toUpperCase()
  board[to] = piece
  const quiet = m.taken.length || !isKing(s.board[from]!) ? 0 : s.quiet + 1
  return { ...s, board, turn: other(s.turn), quiet, last: m, moves: s.moves + 1 }
}

export function checkersResult(s: CheckersState): CheckersResult {
  const r = rulesOf(s.variant)
  const mine = s.board.some((p) => sideOf(p) === s.turn)
  if (!mine) return { over: true, winner: r.giveaway ? s.turn : other(s.turn), reason: 'noPieces' }
  if (!legalCheckers(s).length) return { over: true, winner: r.giveaway ? s.turn : other(s.turn), reason: 'noMoves' }
  // 30 moves each with only kings moving and nothing taken: a draw.
  if (s.quiet >= 60) return { over: true, winner: null, reason: 'draw' }
  return { over: false }
}

// —— The bot ——

function score(s: CheckersState): number {
  const r = rulesOf(s.variant)
  let total = 0
  for (let sq = 0; sq < s.board.length; sq++) {
    const p = s.board[sq]!
    if (!p) continue
    const row = Math.floor(sq / s.size)
    const advance = sideOf(p) === 'w' ? row : s.size - 1 - row
    const value = isKing(p) ? 300 : 100 + advance * 4
    total += sideOf(p) === s.turn ? value : -value
  }
  return r.giveaway ? -total : total
}

function search(s: CheckersState, depth: number, alpha: number, beta: number): number {
  const result = checkersResult(s)
  if (result.over) return result.winner === null ? 0 : result.winner === s.turn ? 100000 + depth : -100000 - depth
  if (depth <= 0) return score(s)
  for (const m of legalCheckers(s)) {
    const value = -search(playCheckers(s, m, false), depth - 1, -beta, -alpha)
    if (value >= beta) return beta
    if (value > alpha) alpha = value
  }
  return alpha
}

export function checkersBotMove(s: CheckersState, level: 'easy' | 'normal' | 'hard', random: () => number = Math.random): CheckersMove {
  const moves = legalCheckers(s)
  if (moves.length === 1) return moves[0]!
  if (level === 'easy' && random() < 0.35) return moves[Math.floor(random() * moves.length)]!
  const depth = level === 'easy' ? 2 : level === 'normal' ? 4 : 6
  let best = moves[0]!
  let bestValue = -Infinity
  for (const m of moves) {
    const value = -search(playCheckers(s, m, false), depth - 1, -Infinity, -bestValue + 0) + random() * 6
    if (value > bestValue) {
      bestValue = value
      best = m
    }
  }
  return best
}
