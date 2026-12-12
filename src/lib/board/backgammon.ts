// Backgammon ("нарди") in two kinds, for Lexicove's board games.
// - short: classic backgammon. A single checker can be hit and goes to the bar; it must come
//   back in before anything else moves; two or more checkers hold a point.
// - long (довгі нарди): no hitting; one checker on a point holds it. Each side starts with all
//   15 on its "head" and may take only one from there per turn (two on a first roll of 6-6, 4-4
//   or 3-3). Six points in a row may not be built unless an enemy checker is already past them.
// Both: dice, doubles played four times, as many dice as can be played must be (the bigger one
// if only one can), all checkers home before bearing off. First to bear off all 15 wins; a
// win before the other side bore off any is a gammon ("марс").
// Points are 0–23 on the board. Each side counts its own way along: `p` 0 is the start, 23 the
// last point; 18–23 is home. Side 0's checkers are positive counts, side 1's negative.

export type BgVariant = 'short' | 'long'
export const BG_VARIANTS: BgVariant[] = ['short', 'long']

export type Side = 0 | 1
export type From = number | 'bar'
export type To = number | 'off'
export type BgMove = { kind: 'roll'; dice?: [number, number] } | { kind: 'step'; from: From; to: To; die: number }
export type BgState = {
  variant: BgVariant
  points: number[]
  bar: [number, number]
  off: [number, number]
  turn: Side
  phase: 'roll' | 'move'
  /** Dice still to play this turn, and the roll itself (for the dice on screen). */
  dice: number[]
  rolled: [number, number] | null
  /** Long: checkers taken from the head this turn, and whether each side has had its first turn. */
  fromHead: number
  started: [boolean, boolean]
  /** This turn's steps so far (squares to highlight), and the side that couldn't move at all. */
  steps: Array<{ from: From; to: To }>
  blocked: Side | null
  winner: Side | null
  gammon: boolean
  turns: number
}

/** The board point of a side's own step count `p`. */
export function absOf(variant: BgVariant, side: Side, p: number): number {
  if (side === 0) return 23 - p
  return variant === 'short' ? p : (11 - p + 24) % 24
}
export function pOf(variant: BgVariant, side: Side, abs: number): number {
  if (side === 0) return 23 - abs
  return variant === 'short' ? abs : (11 - abs + 24) % 24
}

const sign = (side: Side) => (side === 0 ? 1 : -1)
const mine = (s: BgState, side: Side, abs: number) => Math.max(0, s.points[abs]! * sign(side))
const theirs = (s: BgState, side: Side, abs: number) => Math.max(0, -s.points[abs]! * sign(side))

export function newBackgammon(variant: BgVariant = 'short'): BgState {
  const points = new Array(24).fill(0)
  const put = (side: Side, p: number, n: number) => (points[absOf(variant, side, p)] += n * sign(side))
  for (const side of [0, 1] as const) {
    if (variant === 'short') {
      put(side, 0, 2)
      put(side, 11, 5)
      put(side, 16, 3)
      put(side, 18, 5)
    } else put(side, 0, 15)
  }
  return { variant, points, bar: [0, 0], off: [0, 0], turn: 0, phase: 'roll', dice: [], rolled: null, fromHead: 0, started: [false, false], steps: [], blocked: null, winner: null, gammon: false, turns: 0 }
}

/** The step count of every checker of a side still on the board (bar = -1). */
function positions(s: BgState, side: Side): number[] {
  const out: number[] = []
  for (let n = 0; n < s.bar[side]; n++) out.push(-1)
  for (let abs = 0; abs < 24; abs++) for (let n = 0; n < mine(s, side, abs); n++) out.push(pOf(s.variant, side, abs))
  return out
}

function allHome(s: BgState, side: Side): boolean {
  return s.bar[side] === 0 && positions(s, side).every((p) => p >= 18)
}

function headLimit(s: BgState): number {
  if (s.variant !== 'long') return 99
  const r = s.rolled
  const special = r && r[0] === r[1] && [3, 4, 6].includes(r[0]) && !s.started[s.turn]
  return special ? 2 : 1
}

/** Long: whether the side now holds six points in a row with no enemy checker past them. */
function badPrime(s: BgState, side: Side): boolean {
  const enemy: Side = side === 0 ? 1 : 0
  const held = (p: number) => mine(s, side, absOf(s.variant, side, p)) > 0
  for (let start = 0; start + 5 < 24; start++) {
    let run = true
    for (let k = 0; k < 6 && run; k++) run = held(start + k)
    if (!run) continue
    // In the enemy's own counting, an enemy checker past the block has a higher step than all six.
    const blockForEnemy = [0, 1, 2, 3, 4, 5].map((k) => pOf(s.variant, enemy, absOf(s.variant, side, start + k)))
    const top = Math.max(...blockForEnemy)
    if (!positions(s, enemy).some((p) => p > top) && s.off[enemy] === 0) return true
  }
  return false
}

/** One step with one die, or null when it can't be made. */
function stepWith(s: BgState, from: From, die: number): { to: To; next: BgState } | null {
  const side = s.turn
  if (s.bar[side] > 0 && from !== 'bar') return null
  if (from === 'bar' && s.bar[side] === 0) return null
  const p = from === 'bar' ? -1 : pOf(s.variant, side, from)
  if (from !== 'bar' && mine(s, side, from) === 0) return null
  if (s.variant === 'long' && p === 0 && s.fromHead >= headLimit(s)) return null
  const target = p + die
  const next: BgState = { ...s, points: s.points.slice(), bar: [...s.bar] as [number, number], off: [...s.off] as [number, number], steps: s.steps.slice() }
  if (from === 'bar') next.bar[side]--
  else next.points[from] = next.points[from]! - sign(side)
  if (s.variant === 'long' && p === 0) next.fromHead = s.fromHead + 1
  let to: To
  if (target > 23) {
    if (!allHome(s, side)) return null
    // A bigger die bears off only the checker farthest from the end.
    if (target > 24 && positions(s, side).some((q) => q < p)) return null
    next.off[side]++
    to = 'off'
  } else {
    const abs = absOf(s.variant, side, target)
    const enemy = theirs(s, side, abs)
    if (s.variant === 'long' ? enemy > 0 : enemy > 1) return null
    if (enemy === 1) {
      next.points[abs] = 0
      next.bar[side === 0 ? 1 : 0]++
    }
    next.points[abs] = next.points[abs]! + sign(side)
    to = abs
  }
  if (s.variant === 'long' && badPrime(next, side)) return null
  next.steps.push({ from, to })
  return { to, next }
}

type Step = { from: From; to: To; die: number; next: BgState }

function stepsFrom(s: BgState): Step[] {
  const out: Step[] = []
  const tried = new Set<number>()
  for (const die of s.dice) {
    if (tried.has(die)) continue
    tried.add(die)
    const froms: From[] = s.bar[s.turn] > 0 ? ['bar'] : [...Array(24).keys()].filter((abs) => mine(s, s.turn, abs) > 0)
    for (const from of froms) {
      const done = stepWith(s, from, die)
      if (done) {
        const dice = s.dice.slice()
        dice.splice(dice.indexOf(die), 1)
        out.push({ from, to: done.to, die, next: { ...done.next, dice } })
      }
    }
  }
  return out
}

/** The most dice that can still be played from here. */
function deepest(s: BgState, want: number): number {
  if (!s.dice.length || want <= 0) return 0
  let best = 0
  for (const st of stepsFrom(s)) {
    best = Math.max(best, 1 + deepest(st.next, want - 1))
    if (best >= want) break
  }
  return best
}

/** The steps that may be played now: only those that let the most dice be used. */
function allowed(s: BgState): Step[] {
  const steps = stepsFrom(s)
  if (!steps.length) return []
  const most = deepest(s, s.dice.length)
  let ok = steps.filter((st) => 1 + deepest(st.next, most - 1) >= most)
  // Only one die can be played: it has to be the bigger one, if the bigger one can be.
  if (most === 1 && s.dice.length === 2 && s.dice[0] !== s.dice[1]) {
    const big = Math.max(...s.dice)
    if (ok.some((st) => st.die === big)) ok = ok.filter((st) => st.die === big)
  }
  return ok
}

export function legalBg(s: BgState): BgMove[] {
  if (s.winner !== null) return []
  if (s.phase === 'roll') return [{ kind: 'roll' }]
  return allowed(s).map((st) => ({ kind: 'step', from: st.from, to: st.to, die: st.die }))
}

function endTurn(s: BgState): BgState {
  const started: [boolean, boolean] = [...s.started] as [boolean, boolean]
  started[s.turn] = true
  return { ...s, turn: s.turn === 0 ? 1 : 0, phase: 'roll', dice: [], fromHead: 0, started, turns: s.turns + 1 }
}

export function playBg(s: BgState, move: BgMove, random: () => number = Math.random): BgState {
  if (s.winner !== null) throw new Error('illegal')
  if (move.kind === 'roll') {
    if (s.phase !== 'roll') throw new Error('illegal')
    const roll: [number, number] = move.dice ?? [1 + Math.floor(random() * 6), 1 + Math.floor(random() * 6)]
    const dice = roll[0] === roll[1] ? [roll[0], roll[0], roll[0], roll[0]] : [roll[0], roll[1]]
    const next: BgState = { ...s, phase: 'move', dice, rolled: roll, steps: [], blocked: null, fromHead: 0 }
    // Nothing can be played: the turn passes at once.
    if (!allowed(next).length) return { ...endTurn(next), blocked: s.turn }
    return next
  }
  const match = allowed(s).find((st) => st.from === move.from && st.die === move.die)
  if (!match || match.to !== move.to) throw new Error('illegal')
  let next = match.next
  if (next.off[s.turn] === 15) return { ...next, winner: s.turn, gammon: next.off[s.turn === 0 ? 1 : 0] === 0, dice: [] }
  if (!next.dice.length || !allowed(next).length) next = endTurn(next)
  return next
}

// —— The bot ——

function pips(s: BgState, side: Side): number {
  return positions(s, side).reduce((n, p) => n + (24 - p), 0)
}

function judge(s: BgState, side: Side, level: 'easy' | 'normal' | 'hard'): number {
  const enemy: Side = side === 0 ? 1 : 0
  if (s.winner === side) return 1e6
  let v = (pips(s, enemy) - pips(s, side)) * 2 + s.off[side] * 8
  for (let abs = 0; abs < 24; abs++) {
    const n = mine(s, side, abs)
    const p = pOf(s.variant, side, abs)
    if (s.variant === 'short') {
      if (n >= 2) v += p >= 18 ? 14 : 8
      if (n === 1) {
        // A lone checker in reach of the enemy can be hit.
        const reach = positions(s, enemy).filter((q) => {
          const d = pOf(s.variant, enemy, abs) - q
          return d > 0 && d <= 12
        }).length
        v -= level === 'hard' ? 6 + reach * 3 : 8
      }
    } else if (n > 0) v += 5 + (p >= 12 ? 2 : 0)
  }
  if (s.variant === 'short') v += s.bar[enemy] * 25 - s.bar[side] * 25
  return v
}

/** Every way to play the rest of the dice, as final positions with their first step. */
function finals(s: BgState, out: Array<{ first: Step; end: BgState }>, first: Step | null, seen: Set<string>) {
  const steps = allowed(s)
  if (!steps.length || !s.dice.length) {
    if (!first) return
    const key = s.points.join(',') + s.bar + s.off
    if (!seen.has(key)) {
      seen.add(key)
      out.push({ first, end: s })
    }
    return
  }
  for (const st of steps) finals(st.next, out, first ?? st, seen)
}

export function bgBotMove(s: BgState, level: 'easy' | 'normal' | 'hard', random: () => number = Math.random): BgMove {
  if (s.phase === 'roll') return { kind: 'roll' }
  const options: Array<{ first: Step; end: BgState }> = []
  finals(s, options, null, new Set())
  if (!options.length) return legalBg(s)[0]!
  if (level === 'easy' && random() < 0.4) {
    const pick = options[Math.floor(random() * options.length)]!.first
    return { kind: 'step', from: pick.from, to: pick.to, die: pick.die }
  }
  let best = options[0]!
  let bestValue = -Infinity
  for (const o of options) {
    const value = judge(o.end, s.turn, level) + random() * (level === 'hard' ? 0.5 : 4)
    if (value > bestValue) {
      bestValue = value
      best = o
    }
  }
  return { kind: 'step', from: best.first.from, to: best.first.to, die: best.first.die }
}

/** The pips each side still has to travel (shown under the board). */
export function pipCount(s: BgState, side: Side): number {
  return pips(s, side)
}
