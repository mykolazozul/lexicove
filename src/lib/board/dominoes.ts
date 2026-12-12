// Dominoes (the double-six set of 28) with three sets of rules, two to four players, and pairs.
// - draw: whoever can't play takes from the stock until they can (or it runs out, then passes).
// - block: no stock to take from; whoever can't play passes.
// - fives: like draw, but each play that makes the open ends add up to 5, 10, 15… scores that
//   many points; whoever goes out gets the others' pips, rounded to fives. Most points wins.
// Whoever holds the highest double starts with it. A hand going out wins the round; when nobody
// can play, the fewest pips win. With four players in pairs, partners sit opposite (0+2, 1+3).

export type DominoVariant = 'draw' | 'block' | 'fives'
export const DOMINO_VARIANTS: DominoVariant[] = ['draw', 'block', 'fives']

export type Tile = [number, number]
export type DominoMove = { kind: 'play'; tile: Tile; end: 'L' | 'R' } | { kind: 'draw' } | { kind: 'pass' }
export type DominoState = {
  variant: DominoVariant
  players: number
  pairs: boolean
  hands: Tile[][]
  stock: Tile[]
  /** The line on the table, left to right, each tile turned to match its neighbours. */
  chain: Tile[]
  turn: number
  passes: number
  /** Points per player (fives); pairs add their two. */
  points: number[]
  last: { player: number; move: DominoMove; scored?: number } | null
  over: { winner: number | null; team?: number; reason: 'out' | 'blocked'; pips: number[] } | null
}

export const sameTile = (a: Tile, b: Tile) => (a[0] === b[0] && a[1] === b[1]) || (a[0] === b[1] && a[1] === b[0])
export const pips = (hand: readonly Tile[]) => hand.reduce((n, t) => n + t[0] + t[1], 0)
export const teamOf = (s: Pick<DominoState, 'pairs'>, player: number) => (s.pairs ? player % 2 : player)

function fullSet(): Tile[] {
  const out: Tile[] = []
  for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) out.push([a, b])
  return out
}

export function handSize(players: number): number {
  return players === 2 ? 7 : players === 3 ? 6 : 5
}

export function newDominoes(variant: DominoVariant, players: number, pairs = false, random: () => number = Math.random): DominoState {
  const set = fullSet()
  for (let i = set.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[set[i], set[j]] = [set[j]!, set[i]!]
  }
  const size = variant === 'block' && players === 4 ? 7 : handSize(players)
  const hands = Array.from({ length: players }, (_, i) => set.slice(i * size, (i + 1) * size))
  const stock = variant === 'block' ? [] : set.slice(players * size)
  // The highest double starts; with none, the heaviest tile.
  let turn = 0
  let best = -1
  hands.forEach((hand, player) =>
    hand.forEach((t) => {
      const weight = (t[0] === t[1] ? 100 : 0) + t[0] + t[1]
      if (weight > best) {
        best = weight
        turn = player
      }
    }),
  )
  return { variant, players, pairs: pairs && players === 4, hands, stock, chain: [], turn, passes: 0, points: new Array(players).fill(0), last: null, over: null }
}

export function ends(s: DominoState): { left: number; right: number } | null {
  if (!s.chain.length) return null
  return { left: s.chain[0]![0], right: s.chain[s.chain.length - 1]![1] }
}

/** The tile the first move must be: the highest double (or the heaviest tile) in the starter's hand. */
function opener(hand: readonly Tile[]): Tile {
  return [...hand].sort((a, b) => (b[0] === b[1] ? 100 : 0) + b[0] + b[1] - ((a[0] === a[1] ? 100 : 0) + a[0] + a[1]))[0]!
}

export function legalDominoes(s: DominoState): DominoMove[] {
  if (s.over) return []
  const hand = s.hands[s.turn]!
  if (!s.chain.length) return [{ kind: 'play', tile: opener(hand), end: 'R' }]
  const e = ends(s)!
  const out: DominoMove[] = []
  for (const tile of hand) {
    if (tile.includes(e.left)) out.push({ kind: 'play', tile, end: 'L' })
    if (tile.includes(e.right) && !(e.left === e.right && tile.includes(e.left))) out.push({ kind: 'play', tile, end: 'R' })
  }
  if (out.length) return out
  return s.stock.length ? [{ kind: 'draw' }] : [{ kind: 'pass' }]
}

/** What the open ends add up to (a double at an end counts both halves). */
export function endSum(chain: readonly Tile[]): number {
  if (!chain.length) return 0
  const first = chain[0]!
  const last = chain[chain.length - 1]!
  if (chain.length === 1) return first[0] + first[1]
  return (first[0] === first[1] ? first[0] * 2 : first[0]) + (last[0] === last[1] ? last[1] * 2 : last[1])
}

export function playDominoes(s: DominoState, move: DominoMove): DominoState {
  const legal = legalDominoes(s)
  const ok = legal.some((m) => m.kind === move.kind && (m.kind !== 'play' || (move.kind === 'play' && sameTile(m.tile, move.tile) && m.end === move.end)))
  if (!ok) throw new Error('illegal')
  const next: DominoState = { ...s, hands: s.hands.map((h) => h.slice()), stock: s.stock.slice(), chain: s.chain.slice(), points: s.points.slice() }
  const player = s.turn
  if (move.kind === 'draw') {
    next.hands[player]!.push(next.stock.pop()!)
    next.last = { player, move }
    return next
  }
  if (move.kind === 'pass') {
    next.passes += 1
    next.last = { player, move }
    next.turn = (player + 1) % s.players
    if (next.passes >= s.players) finish(next, null)
    return next
  }
  const hand = next.hands[player]!
  hand.splice(hand.findIndex((t) => sameTile(t, move.tile)), 1)
  const [a, b] = move.tile
  if (!next.chain.length) next.chain.push([a, b])
  else if (move.end === 'L') {
    const left = next.chain[0]![0]
    next.chain.unshift(b === left ? [a, b] : [b, a])
  } else {
    const right = next.chain[next.chain.length - 1]![1]
    next.chain.push(a === right ? [a, b] : [b, a])
  }
  let scored = 0
  if (s.variant === 'fives') {
    const sum = endSum(next.chain)
    if (sum > 0 && sum % 5 === 0) {
      scored = sum
      next.points[player]! += sum
    }
  }
  next.passes = 0
  next.last = { player, move, scored: scored || undefined }
  next.turn = (player + 1) % s.players
  if (!hand.length) finish(next, player)
  return next
}

function finish(s: DominoState, outPlayer: number | null) {
  const counts = s.hands.map(pips)
  const teams = s.pairs ? [counts[0]! + counts[2]!, counts[1]! + counts[3]!] : counts
  let winnerTeam: number | null
  if (outPlayer !== null) winnerTeam = teamOf(s, outPlayer)
  else {
    const low = Math.min(...teams)
    winnerTeam = teams.filter((n) => n === low).length > 1 ? null : teams.indexOf(low)
  }
  if (s.variant === 'fives' && winnerTeam !== null) {
    // The winner takes the others' pips, rounded to the nearest five.
    const others = teams.reduce((n, v, i) => (i === winnerTeam ? n : n + v), 0)
    const bonus = Math.round(others / 5) * 5
    const taker = outPlayer ?? (s.pairs ? winnerTeam : winnerTeam)
    s.points[taker]! += bonus
    const totals = teamPoints(s)
    const top = Math.max(...totals)
    winnerTeam = totals.filter((n) => n === top).length > 1 ? null : totals.indexOf(top)
  }
  s.over = { winner: winnerTeam, team: s.pairs ? (winnerTeam ?? undefined) : undefined, reason: outPlayer !== null ? 'out' : 'blocked', pips: counts }
}

/** Points per side: per player, or per pair. */
export function teamPoints(s: Pick<DominoState, 'pairs' | 'points'>): number[] {
  return s.pairs ? [s.points[0]! + s.points[2]!, s.points[1]! + s.points[3]!] : s.points.slice()
}

/** The bot: easy plays anything, normal the heaviest tile, hard also hunts fives and keeps variety. */
export function dominoBotMove(s: DominoState, level: 'easy' | 'normal' | 'hard', random: () => number = Math.random): DominoMove {
  const moves = legalDominoes(s)
  const plays = moves.filter((m): m is Extract<DominoMove, { kind: 'play' }> => m.kind === 'play')
  if (!plays.length) return moves[0]!
  if (level === 'easy') return plays[Math.floor(random() * plays.length)]!
  const hand = s.hands[s.turn]!
  const value = (m: Extract<DominoMove, { kind: 'play' }>) => {
    let v = m.tile[0] + m.tile[1] + (m.tile[0] === m.tile[1] ? 3 : 0)
    if (level === 'hard') {
      const after = playDominoes(s, m)
      const sum = endSum(after.chain)
      if (s.variant === 'fives' && sum % 5 === 0) v += sum * 2
      // Keep numbers in hand that match the new open ends.
      const e = ends(after)
      if (e) v += hand.filter((t) => !sameTile(t, m.tile) && (t.includes(e.left) || t.includes(e.right))).length * 2
    }
    return v + random()
  }
  return plays.reduce((best, m) => (value(m) > value(best) ? m : best))
}
