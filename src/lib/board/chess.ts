// Chess with a few sets of rules, written for Lexicove's board games (src/pages/BoardPage.tsx).
// The board is 64 squares, a1 = 0 … h8 = 63; white pieces in capitals (PNBRQK), black in small
// letters, '' for an empty square. Every function is pure: a move gives a new state.

export type ChessVariant = 'classic' | 'koth' | 'threeCheck' | 'antichess' | 'pawns' | 'odds'
export const CHESS_VARIANTS: ChessVariant[] = ['classic', 'koth', 'threeCheck', 'antichess', 'pawns', 'odds']

export type Color = 'w' | 'b'
export type ChessMove = { from: number; to: number; promo?: string }
export type ChessState = {
  variant: ChessVariant
  board: string[]
  turn: Color
  castling: string
  ep: number
  half: number
  checks: { w: number; b: number }
  /** How many times each position has been on the board (for a draw by repetition). */
  seen: Record<string, number>
  history: string[]
  last: ChessMove | null
}
export type ChessResult = { over: false } | { over: true; winner: Color | null; reason: 'mate' | 'stalemate' | 'hill' | 'checks' | 'noPieces' | 'promoted' | 'repetition' | 'fifty' | 'material' }

const START = 'rnbqkbnrpppppppp' + '.'.repeat(32) + 'PPPPPPPPRNBQKBNR'

const N = [-17, -15, -10, -6, 6, 10, 15, 17]
const KING = [-9, -8, -7, -1, 1, 7, 8, 9]
const DIAG = [-9, -7, 7, 9]
const LINE = [-8, -1, 1, 8]

export const file = (sq: number) => sq & 7
export const rank = (sq: number) => sq >> 3
export const squareName = (sq: number) => 'abcdefgh'[file(sq)]! + (rank(sq) + 1)
const colorOf = (piece: string): Color | null => (!piece ? null : piece === piece.toUpperCase() ? 'w' : 'b')
const other = (c: Color): Color => (c === 'w' ? 'b' : 'w')

/** One step from `sq` by `d` stays on the board without wrapping round an edge. */
function step(sq: number, d: number): number {
  const to = sq + d
  if (to < 0 || to > 63) return -1
  if (Math.abs(file(to) - file(sq)) > 2) return -1
  return to
}

function positionKey(s: Pick<ChessState, 'board' | 'turn' | 'castling' | 'ep'>): string {
  return s.board.map((p) => p || '.').join('') + s.turn + s.castling + s.ep
}

export function newChess(variant: ChessVariant = 'classic'): ChessState {
  // The board text is from the 8th rank down; squares count from a1 up.
  let rows = START
  if (variant === 'pawns') rows = '....k...pppppppp' + '.'.repeat(32) + 'PPPPPPPP....K...'
  const top = rows.match(/.{8}/g)!
  const board: string[] = []
  for (let r = 7; r >= 0; r--) for (const ch of top[r]!) board.push(ch === '.' ? '' : ch)
  // Odds: the stronger side (black, who is the bot or the better player) plays without a queen.
  if (variant === 'odds') board[59] = ''
  const castling = variant === 'pawns' || variant === 'antichess' ? '' : 'KQkq'
  const state: ChessState = { variant, board, turn: 'w', castling, ep: -1, half: 0, checks: { w: 0, b: 0 }, seen: {}, history: [], last: null }
  state.seen[positionKey(state)] = 1
  return state
}

/** Whether `by` attacks square `sq`. */
export function attacked(board: readonly string[], sq: number, by: Color): boolean {
  const own = (p: string, type: string) => p === (by === 'w' ? type.toUpperCase() : type)
  for (const d of N) {
    const from = step(sq, d)
    if (from >= 0 && own(board[from]!, 'n')) return true
  }
  for (const d of KING) {
    const from = step(sq, d)
    if (from >= 0 && own(board[from]!, 'k')) return true
  }
  const pawnFrom = by === 'w' ? [-9, -7] : [7, 9]
  for (const d of pawnFrom) {
    const from = step(sq, d)
    if (from >= 0 && own(board[from]!, 'p')) return true
  }
  for (const [dirs, types] of [[DIAG, 'bq'], [LINE, 'rq']] as const) {
    for (const d of dirs) {
      let at = sq
      for (;;) {
        const next = step(at, d)
        if (next < 0 || Math.abs(file(next) - file(at)) > 1) break
        at = next
        const p = board[at]!
        if (p) {
          if (colorOf(p) === by && types.includes(p.toLowerCase())) return true
          break
        }
      }
    }
  }
  return false
}

function kingSquare(board: readonly string[], c: Color): number {
  return board.indexOf(c === 'w' ? 'K' : 'k')
}

export function inCheck(s: ChessState, c: Color = s.turn): boolean {
  if (s.variant === 'antichess') return false
  const k = kingSquare(s.board, c)
  return k >= 0 && attacked(s.board, k, other(c))
}

/** Moves that follow how the pieces move, before checking the king is safe. */
function pseudo(s: ChessState): ChessMove[] {
  const out: ChessMove[] = []
  const { board, turn } = s
  const promoPieces = s.variant === 'antichess' ? ['q', 'r', 'b', 'n', 'k'] : ['q', 'r', 'b', 'n']
  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq]!
    if (!p || colorOf(p) !== turn) continue
    const type = p.toLowerCase()
    if (type === 'p') {
      const dir = turn === 'w' ? 8 : -8
      const startRank = turn === 'w' ? 1 : 6
      const lastRank = turn === 'w' ? 7 : 0
      const push = (to: number) => {
        if (rank(to) === lastRank && s.variant !== 'pawns') for (const promo of promoPieces) out.push({ from: sq, to, promo })
        else out.push({ from: sq, to })
      }
      const one = sq + dir
      if (one >= 0 && one < 64 && !board[one]) {
        push(one)
        const two = sq + 2 * dir
        if (rank(sq) === startRank && !board[two]) out.push({ from: sq, to: two })
      }
      for (const d of turn === 'w' ? [7, 9] : [-9, -7]) {
        const to = step(sq, d)
        if (to < 0 || Math.abs(file(to) - file(sq)) !== 1) continue
        if ((board[to] && colorOf(board[to]!) !== turn) || to === s.ep) push(to)
      }
      continue
    }
    if (type === 'n' || type === 'k') {
      for (const d of type === 'n' ? N : KING) {
        const to = step(sq, d)
        if (to < 0) continue
        if (type === 'k' && Math.abs(file(to) - file(sq)) > 1) continue
        if (!board[to] || colorOf(board[to]!) !== turn) out.push({ from: sq, to })
      }
      if (type === 'k') castles(s, sq, out)
      continue
    }
    const dirs = type === 'b' ? DIAG : type === 'r' ? LINE : [...DIAG, ...LINE]
    for (const d of dirs) {
      let at = sq
      for (;;) {
        const next = step(at, d)
        if (next < 0 || Math.abs(file(next) - file(at)) > 1) break
        at = next
        if (!board[at]) {
          out.push({ from: sq, to: at })
          continue
        }
        if (colorOf(board[at]!) !== turn) out.push({ from: sq, to: at })
        break
      }
    }
  }
  return out
}

function castles(s: ChessState, k: number, out: ChessMove[]) {
  const { board, turn, castling } = s
  if (!castling || inCheck(s, turn)) return
  const base = turn === 'w' ? 0 : 56
  if (k !== base + 4) return
  const enemy = other(turn)
  const short = turn === 'w' ? 'K' : 'k'
  const long = turn === 'w' ? 'Q' : 'q'
  if (castling.includes(short) && !board[base + 5] && !board[base + 6] && board[base + 7]?.toLowerCase() === 'r' && !attacked(board, base + 5, enemy) && !attacked(board, base + 6, enemy))
    out.push({ from: k, to: base + 6 })
  if (castling.includes(long) && !board[base + 3] && !board[base + 2] && !board[base + 1] && board[base]?.toLowerCase() === 'r' && !attacked(board, base + 3, enemy) && !attacked(board, base + 2, enemy))
    out.push({ from: k, to: base + 2 })
}

/** The board after a move, without the bookkeeping (used to test the king's safety). */
function place(board: readonly string[], m: ChessMove, ep: number): string[] {
  const next = board.slice()
  const p = next[m.from]!
  const type = p.toLowerCase()
  next[m.to] = m.promo ? (colorOf(p) === 'w' ? m.promo.toUpperCase() : m.promo) : p
  next[m.from] = ''
  if (type === 'p' && m.to === ep) next[m.to + (colorOf(p) === 'w' ? -8 : 8)] = ''
  if (type === 'k' && Math.abs(m.to - m.from) === 2) {
    const short = m.to > m.from
    const rookFrom = short ? m.from + 3 : m.from - 4
    const rookTo = short ? m.from + 1 : m.from - 1
    next[rookTo] = next[rookFrom]!
    next[rookFrom] = ''
  }
  return next
}

export function legalMoves(s: ChessState): ChessMove[] {
  const moves = pseudo(s)
  if (s.variant === 'antichess') {
    // Taking is a must when possible; the king is a piece like any other and castling is out.
    const takes = moves.filter((m) => s.board[m.to] || (s.board[m.from]!.toLowerCase() === 'p' && m.to === s.ep))
    return takes.length ? takes : moves
  }
  return moves.filter((m) => {
    const board = place(s.board, m, s.ep)
    const k = kingSquare(board, s.turn)
    return k < 0 || !attacked(board, k, other(s.turn))
  })
}

/** The move written in short algebraic notation (Nf3, exd5, O-O, e8=Q+). */
function san(s: ChessState, m: ChessMove, legal: readonly ChessMove[], after: ChessState): string {
  const p = s.board[m.from]!
  const type = p.toLowerCase()
  if (type === 'k' && Math.abs(m.to - m.from) === 2) return m.to > m.from ? 'O-O' : 'O-O-O'
  const capture = Boolean(s.board[m.to]) || (type === 'p' && m.to === s.ep)
  let text = ''
  if (type === 'p') text = capture ? 'abcdefgh'[file(m.from)]! : ''
  else {
    text = type.toUpperCase()
    const twins = legal.filter((o) => o.to === m.to && o.from !== m.from && s.board[o.from] === p)
    if (twins.length) {
      if (twins.every((o) => file(o.from) !== file(m.from))) text += 'abcdefgh'[file(m.from)]
      else if (twins.every((o) => rank(o.from) !== rank(m.from))) text += String(rank(m.from) + 1)
      else text += squareName(m.from)
    }
  }
  text += (capture ? 'x' : '') + squareName(m.to)
  if (m.promo) text += '=' + m.promo.toUpperCase()
  const result = chessResult(after)
  if (result.over && result.reason === 'mate') text += '#'
  else if (inCheck(after)) text += '+'
  return text
}

export function sameMove(a: ChessMove, b: ChessMove): boolean {
  return a.from === b.from && a.to === b.to && (a.promo ?? '') === (b.promo ?? '')
}

/** Plays a move (checked to be legal); `withSan` false skips the notation (the bot's search). */
export function playChess(s: ChessState, m: ChessMove, withSan = true): ChessState {
  const legal = withSan ? legalMoves(s) : null
  if (legal && !legal.some((x) => sameMove(x, m))) throw new Error('illegal')
  const p = s.board[m.from]!
  const type = p.toLowerCase()
  const capture = Boolean(s.board[m.to]) || (type === 'p' && m.to === s.ep)
  const board = place(s.board, m, s.ep)
  let castling = s.castling
  const drop = (chars: string) => (castling = castling.replace(new RegExp(`[${chars}]`, 'g'), ''))
  if (p === 'K') drop('KQ')
  if (p === 'k') drop('kq')
  for (const sq of [m.from, m.to]) {
    if (sq === 0) drop('Q')
    if (sq === 7) drop('K')
    if (sq === 56) drop('q')
    if (sq === 63) drop('k')
  }
  const ep = type === 'p' && Math.abs(m.to - m.from) === 16 ? (m.from + m.to) / 2 : -1
  const turn = other(s.turn)
  const next: ChessState = { ...s, board, turn, castling, ep, half: type === 'p' || capture ? 0 : s.half + 1, checks: { ...s.checks }, last: m, seen: s.seen, history: s.history }
  if (s.variant === 'threeCheck' && inCheck(next)) next.checks[s.turn] += 1
  if (withSan) {
    const key = positionKey(next)
    next.seen = { ...s.seen, [key]: (s.seen[key] ?? 0) + 1 }
    next.history = [...s.history, san(s, m, legal!, next)]
  }
  return next
}

function material(board: readonly string[]) {
  return board.filter(Boolean).map((p) => p.toLowerCase())
}

export function chessResult(s: ChessState): ChessResult {
  const v = s.variant
  const mover = other(s.turn)
  if (v === 'koth' && s.last) {
    const k = kingSquare(s.board, mover)
    if ([27, 28, 35, 36].includes(k)) return { over: true, winner: mover, reason: 'hill' }
  }
  if (v === 'threeCheck' && s.checks[mover] >= 3) return { over: true, winner: mover, reason: 'checks' }
  if (v === 'pawns' && s.last) {
    const lastRank = mover === 'w' ? 7 : 0
    if (s.board[s.last.to]?.toLowerCase() === 'p' && rank(s.last.to) === lastRank) return { over: true, winner: mover, reason: 'promoted' }
  }
  if (v === 'antichess') {
    if (!s.board.some((p) => p && colorOf(p) === s.turn)) return { over: true, winner: s.turn, reason: 'noPieces' }
    if (!legalMoves(s).length) return { over: true, winner: s.turn, reason: 'stalemate' }
  } else if (!legalMoves(s).length) {
    if (v === 'pawns' && !inCheck(s)) return { over: true, winner: mover, reason: 'stalemate' }
    return inCheck(s) ? { over: true, winner: mover, reason: 'mate' } : { over: true, winner: null, reason: 'stalemate' }
  }
  if ((s.seen[positionKey(s)] ?? 0) >= 3) return { over: true, winner: null, reason: 'repetition' }
  if (s.half >= 100) return { over: true, winner: null, reason: 'fifty' }
  if (v !== 'antichess' && v !== 'pawns') {
    const left = material(s.board).filter((p) => p !== 'k')
    if (left.length === 0 || (left.length === 1 && (left[0] === 'n' || left[0] === 'b'))) return { over: true, winner: null, reason: 'material' }
  }
  return { over: false }
}

// —— The bot ——

const VALUE: Record<string, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 }
// Piece-square tables from white's side, a1 first: centre and advanced pawns are worth a little more.
const CENTER = [0, 1, 2, 3, 3, 2, 1, 0]
function placeBonus(type: string, sq: number, c: Color): number {
  const f = file(sq)
  const r = c === 'w' ? rank(sq) : 7 - rank(sq)
  if (type === 'p') return r * 8 + (f >= 2 && f <= 5 ? r * 3 : 0)
  if (type === 'n') return (CENTER[f]! + CENTER[r]!) * 8 - 20
  if (type === 'b') return (CENTER[f]! + CENTER[r]!) * 4
  if (type === 'r') return r === 6 ? 15 : 0
  if (type === 'q') return (CENTER[f]! + CENTER[r]!) * 2
  return r === 0 && (f <= 2 || f >= 6) ? 15 : -r * 5
}

/** The position from the side to move's point of view (higher is better for it). */
function evaluate(s: ChessState): number {
  let score = 0
  for (let sq = 0; sq < 64; sq++) {
    const p = s.board[sq]
    if (!p) continue
    const c = colorOf(p)!
    const type = p.toLowerCase()
    let value = VALUE[type]! + placeBonus(type, sq, c)
    if (s.variant === 'antichess') value = -VALUE[type]! - (type === 'k' ? 100 : 0)
    if (s.variant === 'koth' && type === 'k') value += (CENTER[file(sq)]! + CENTER[rank(sq)]!) * 25
    score += c === s.turn ? value : -value
  }
  if (s.variant === 'threeCheck') score += (s.checks[s.turn] - s.checks[other(s.turn)]) * 250
  return score
}

const WIN = 1_000_000

function search(s: ChessState, depth: number, alpha: number, beta: number, ply: number): number {
  const result = chessResult(s)
  if (result.over) return result.winner === null ? 0 : result.winner === s.turn ? WIN - ply : -WIN + ply
  if (depth <= 0) return quiet(s, alpha, beta, 3)
  const moves = ordered(s, legalMoves(s))
  for (const m of moves) {
    const score = -search(playChess(s, m, false), depth - 1, -beta, -alpha, ply + 1)
    if (score >= beta) return beta
    if (score > alpha) alpha = score
  }
  return alpha
}

/** Captures only, so the search doesn't stop in the middle of an exchange. */
function quiet(s: ChessState, alpha: number, beta: number, left: number): number {
  const stand = evaluate(s)
  if (left <= 0 || s.variant === 'antichess') return stand
  if (stand >= beta) return beta
  if (stand > alpha) alpha = stand
  for (const m of ordered(s, legalMoves(s).filter((x) => s.board[x.to]))) {
    const score = -quiet(playChess(s, m, false), -beta, -alpha, left - 1)
    if (score >= beta) return beta
    if (score > alpha) alpha = score
  }
  return alpha
}

function ordered(s: ChessState, moves: ChessMove[]): ChessMove[] {
  const gain = (m: ChessMove) => (s.board[m.to] ? VALUE[s.board[m.to]!.toLowerCase()]! * 10 - VALUE[s.board[m.from]!.toLowerCase()]! : 0) + (m.promo === 'q' ? 800 : 0)
  return moves.slice().sort((a, b) => gain(b) - gain(a))
}

export type BotLevel = 'easy' | 'normal' | 'hard'

/** The bot's move: easy looks one move ahead and errs now and then, normal two, hard three. */
export function chessBotMove(s: ChessState, level: BotLevel, random: () => number = Math.random): ChessMove {
  const moves = legalMoves(s)
  if (moves.length === 1) return moves[0]!
  const depth = level === 'easy' ? 1 : level === 'normal' ? 2 : 3
  if (level === 'easy' && random() < 0.3) return moves[Math.floor(random() * moves.length)]!
  let best: ChessMove[] = []
  let bestScore = -Infinity
  for (const m of ordered(s, moves)) {
    const score = -search(playChess(s, m, false), depth - 1, -Infinity, Infinity, 1) + random() * (level === 'hard' ? 4 : 20)
    if (score > bestScore) {
      bestScore = score
      best = [m]
    }
  }
  return best[0] ?? moves[0]!
}
