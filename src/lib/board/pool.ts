// Billiards (pool), seen from above: a table 254 × 127 cm with six pockets, balls that roll,
// slow down, knock into each other and bounce off the cushions. A shot is an angle, a power and a
// spin (follow or draw); the same shot from the same table always plays out the same way, so the
// one who shoots works it out and everyone sees the same table after it.
//
// Rule sets:
//  - Eight ball: solids (1-7) and stripes (9-15), the first ball potted after the break decides
//    who has which; clear yours, then pot the 8. The 8 too early, or with a foul, loses.
//  - Nine ball: hit the lowest ball on the table first; whoever pots the 9 (on a legal shot) wins.
//  - American: fifteen balls, any of them counts; the first to pot eight wins.
//  - Quick: six balls, the first to pot four wins (a short game for a phone).
// A foul (the cue ball potted, nothing hit, the wrong ball hit first) hands the turn over with the
// cue ball in hand: the other player puts it anywhere.

export type PoolVariant = 'poolEight' | 'poolNine' | 'poolAmerican' | 'poolQuick'
export type PoolLevel = 'easy' | 'normal' | 'hard'

export const TABLE = { w: 254, h: 127 }
export const R = 2.86
const POCKETS = [
  { x: 0, y: 0, r: 6.6 },
  { x: TABLE.w / 2, y: -1.2, r: 5.8 },
  { x: TABLE.w, y: 0, r: 6.6 },
  { x: 0, y: TABLE.h, r: 6.6 },
  { x: TABLE.w / 2, y: TABLE.h + 1.2, r: 5.8 },
  { x: TABLE.w, y: TABLE.h, r: 6.6 },
]
export { POCKETS }
/** The fastest the cue ball leaves the tip (cm/s), how fast the cloth slows balls (cm/s²). */
export const MAX_SPEED = 560
const FRICTION = 26
const RAIL = 0.78
const DT = 1 / 240
export const HEAD = { x: TABLE.w * 0.25, y: TABLE.h / 2 }
export const FOOT = { x: TABLE.w * 0.72, y: TABLE.h / 2 }

export type Ball = { id: number; x: number; y: number; in: boolean }
export type PoolEvent = { kind: 'hit' | 'rail' | 'pocket'; ball: number; step: number; speed: number }
export type Shot = { angle: number; power: number; spin: number }
export type PoolState = {
  variant: PoolVariant
  balls: Ball[]
  turn: 0 | 1
  /** Eight ball: which group each player has (null until decided). */
  groups: [Group | null, Group | null]
  /** The balls each player has potted (counted ones). */
  potted: [number[], number[]]
  /** The player to shoot may put the cue ball anywhere first. */
  inHand: boolean
  /** The cue ball has been put down this turn (it can still be moved before the shot). */
  placed?: boolean
  broke: boolean
  /** The last shot and the table before it, so a screen can play it out again. */
  last: { shot: Shot; before: Ball[]; by: 0 | 1; potted: number[]; foul: Foul | null; firstHit: number | null; /** How long it rolled, in steps of 1/240 s. */ steps: number } | null
  moves: number
  winner: 0 | 1 | null
  reason: 'cleared' | 'eight' | 'eightEarly' | 'nine' | 'count' | null
}
export type Group = 'solid' | 'stripe'
export type Foul = 'scratch' | 'miss' | 'wrongFirst'
export type PoolMove = { kind: 'place'; x: number; y: number } | { kind: 'shoot'; angle: number; power: number; spin: number }

const groupOf = (id: number): Group | 'eight' | 'cue' => (id === 0 ? 'cue' : id === 8 ? 'eight' : id < 8 ? 'solid' : 'stripe')
/** How many balls win American and Quick. */
export const TARGET: Partial<Record<PoolVariant, number>> = { poolAmerican: 8, poolQuick: 4 }

/** The balls racked for the rule set (the cue ball at the head spot). */
function rack(variant: PoolVariant): Ball[] {
  const balls: Ball[] = [{ id: 0, x: HEAD.x, y: HEAD.y, in: false }]
  const dx = R * 2 * Math.cos(Math.PI / 6) + 0.02
  const spot = (row: number, k: number) => ({ x: FOOT.x + row * dx, y: FOOT.y + (k - row / 2) * (R * 2 + 0.02) })
  if (variant === 'poolNine') {
    // A diamond: the 1 at the front, the 9 in the middle.
    const order = [1, 2, 3, 4, 9, 5, 6, 7, 8]
    const rows = [1, 2, 3, 2, 1]
    let n = 0
    rows.forEach((count, row) => {
      for (let k = 0; k < count; k++) {
        const y = FOOT.y + (k - (count - 1) / 2) * (R * 2 + 0.02)
        balls.push({ id: order[n++]!, x: FOOT.x + row * dx, y, in: false })
      }
    })
    return balls
  }
  if (variant === 'poolQuick') {
    let id = 1
    for (let row = 0; row < 3; row++) for (let k = 0; k <= row; k++) balls.push({ id: id++, ...spot(row, k), in: false })
    return balls
  }
  // Fifteen in a triangle; the 8 in the middle, a solid and a stripe in the back corners.
  const order = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 13, 6, 14, 7, 15]
  let n = 0
  for (let row = 0; row < 5; row++) for (let k = 0; k <= row; k++) balls.push({ id: order[n++]!, ...spot(row, k), in: false })
  return balls
}

export function newPool(variant: PoolVariant): PoolState {
  return { variant, balls: rack(variant), turn: 0, groups: [null, null], potted: [[], []], inHand: false, broke: false, last: null, moves: 0, winner: null, reason: null }
}

/**
 * Plays a shot out to the end: every ball rolling, colliding and bouncing until all stop.
 * Returns the balls where they ended, what was potted (in order), the first ball the cue ball
 * touched, the sounds along the way, and (if asked) the positions every few steps to draw.
 */
export function simulate(start: Ball[], shot: Shot, keepFrames = false): { balls: Ball[]; potted: number[]; firstHit: number | null; events: PoolEvent[]; frames: Array<Array<[number, number, boolean]>>; steps: number } {
  const balls = start.map((b) => ({ ...b, vx: 0, vy: 0 }))
  const cue = balls.find((b) => b.id === 0)!
  const speed = Math.max(0.03, Math.min(1, shot.power)) * MAX_SPEED
  cue.vx = Math.cos(shot.angle) * speed
  cue.vy = Math.sin(shot.angle) * speed
  let spin = Math.max(-1, Math.min(1, shot.spin))
  const potted: number[] = []
  const events: PoolEvent[] = []
  const frames: Array<Array<[number, number, boolean]>> = []
  let firstHit: number | null = null
  const live = () => balls.filter((b) => !b.in)
  let steps = 0
  for (let step = 0; step < 240 * 14; step++) {
    steps = step
    let moving = false
    for (const b of balls) {
      if (b.in) continue
      const v = Math.hypot(b.vx, b.vy)
      if (v === 0) continue
      moving = true
      const slow = Math.max(0, v - FRICTION * DT)
      const k = slow / v
      b.vx *= k
      b.vy *= k
      if (slow < 0.6) {
        b.vx = 0
        b.vy = 0
      }
      b.x += b.vx * DT
      b.y += b.vy * DT
      // A pocket swallows a ball whose centre gets close enough.
      const pocket = POCKETS.find((p) => Math.hypot(b.x - p.x, b.y - p.y) < p.r)
      if (pocket) {
        b.in = true
        b.vx = 0
        b.vy = 0
        potted.push(b.id)
        events.push({ kind: 'pocket', ball: b.id, step, speed: v })
        continue
      }
      // Cushions, except at a pocket's mouth.
      const nearPocket = POCKETS.some((p) => Math.hypot(b.x - p.x, b.y - p.y) < p.r + R * 1.6)
      if (!nearPocket) {
        if (b.x < R && b.vx < 0) (b.x = R), (b.vx = -b.vx * RAIL), events.push({ kind: 'rail', ball: b.id, step, speed: v })
        if (b.x > TABLE.w - R && b.vx > 0) (b.x = TABLE.w - R), (b.vx = -b.vx * RAIL), events.push({ kind: 'rail', ball: b.id, step, speed: v })
        if (b.y < R && b.vy < 0) (b.y = R), (b.vy = -b.vy * RAIL), events.push({ kind: 'rail', ball: b.id, step, speed: v })
        if (b.y > TABLE.h - R && b.vy > 0) (b.y = TABLE.h - R), (b.vy = -b.vy * RAIL), events.push({ kind: 'rail', ball: b.id, step, speed: v })
      } else {
        // In the jaws: kept on the table's edge so nothing escapes it.
        b.x = Math.max(-R, Math.min(TABLE.w + R, b.x))
        b.y = Math.max(-R, Math.min(TABLE.h + R, b.y))
      }
    }
    // Balls knocking into each other.
    const on = live()
    for (let i = 0; i < on.length; i++) {
      for (let j = i + 1; j < on.length; j++) {
        const a = on[i]!
        const b = on[j]!
        const dx = b.x - a.x
        const dy = b.y - a.y
        const d = Math.hypot(dx, dy)
        if (d >= R * 2 || d === 0) continue
        const nx = dx / d
        const ny = dy / d
        const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny
        // Pushed apart so they don't stick.
        const push = (R * 2 - d) / 2
        a.x -= nx * push
        a.y -= ny * push
        b.x += nx * push
        b.y += ny * push
        if (rel <= 0) continue
        const imp = rel * 0.97
        a.vx -= imp * nx
        a.vy -= imp * ny
        b.vx += imp * nx
        b.vy += imp * ny
        events.push({ kind: 'hit', ball: a.id === 0 ? b.id : a.id, step, speed: rel })
        if (firstHit === null && (a.id === 0 || b.id === 0)) {
          firstHit = a.id === 0 ? b.id : a.id
          // Follow or draw: the cue ball keeps rolling on, or comes back.
          const c = a.id === 0 ? a : b
          if (spin !== 0) {
            const was = rel
            c.vx += Math.cos(shot.angle) * was * spin * 0.55
            c.vy += Math.sin(shot.angle) * was * spin * 0.55
            spin = 0
          }
        }
      }
    }
    if (keepFrames && step % 4 === 0) frames.push(balls.map((b) => [b.x, b.y, b.in]))
    if (!moving) break
  }
  if (keepFrames) frames.push(balls.map((b) => [b.x, b.y, b.in]))
  return { balls: balls.map(({ id, x, y, in: gone }) => ({ id, x, y, in: gone })), potted, firstHit, events, frames, steps }
}

/** Whether the cue ball may stand here (on the table, touching no ball). */
export function freeSpot(balls: Ball[], x: number, y: number): boolean {
  if (x < R || x > TABLE.w - R || y < R || y > TABLE.h - R) return false
  return balls.every((b) => b.id === 0 || b.in || Math.hypot(b.x - x, b.y - y) >= R * 2 + 0.1)
}

/** The balls a player may hit first now. */
export function targets(s: PoolState, player = s.turn): number[] {
  const on = s.balls.filter((b) => !b.in && b.id !== 0).map((b) => b.id)
  if (s.variant === 'poolNine') return [Math.min(...on)]
  if (s.variant !== 'poolEight') return on
  const g = s.groups[player]
  if (!g) return on.filter((id) => id !== 8)
  const mine = on.filter((id) => groupOf(id) === g)
  return mine.length ? mine : [8]
}

function nearestFree(balls: Ball[], x: number, y: number): { x: number; y: number } {
  for (let r = 0; r < 60; r += 1.5) {
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
      const px = x + Math.cos(a) * r
      const py = y + Math.sin(a) * r
      if (freeSpot(balls, px, py)) return { x: px, y: py }
    }
  }
  return { x, y }
}

export function playPool(prev: PoolState, move: PoolMove): PoolState {
  if (prev.winner !== null) throw new Error('over')
  const s: PoolState = { ...prev, balls: prev.balls.map((b) => ({ ...b })), groups: [...prev.groups] as PoolState['groups'], potted: [[...prev.potted[0]], [...prev.potted[1]]], moves: prev.moves + 1 }
  const p = s.turn
  const o = (1 - p) as 0 | 1
  if (move.kind === 'place') {
    if (!s.inHand || !freeSpot(s.balls, move.x, move.y)) throw new Error('illegal')
    const cue = s.balls.find((b) => b.id === 0)!
    cue.x = move.x
    cue.y = move.y
    cue.in = false
    s.placed = true
    return s
  }
  const before = s.balls.map((b) => ({ ...b }))
  const allowed = targets(s)
  const run = simulate(s.balls, { angle: move.angle, power: move.power, spin: move.spin })
  s.balls = run.balls
  s.inHand = false
  s.placed = false
  const cuePotted = run.potted.includes(0)
  let foul: Foul | null = cuePotted ? 'scratch' : run.firstHit === null ? 'miss' : !allowed.includes(run.firstHit) ? 'wrongFirst' : null
  // The break: any ball first is fine.
  if (!s.broke && foul === 'wrongFirst') foul = null
  s.broke = true
  const counted = run.potted.filter((id) => id !== 0)
  let keep = false
  let winner: 0 | 1 | null = null
  let reason: PoolState['reason'] = null

  // The 8 down on the break: back on its spot, nobody loses for it.
  if (s.variant === 'poolEight' && !prev.broke && counted.includes(8)) {
    const eight8 = s.balls.find((b) => b.id === 8)!
    const spot = nearestFree(s.balls, FOOT.x, FOOT.y)
    eight8.in = false
    eight8.x = spot.x
    eight8.y = spot.y
    counted.splice(counted.indexOf(8), 1)
  }
  if (s.variant === 'poolEight') {
    const eight = counted.includes(8)
    if (eight) {
      // The 8 wins only when your group was already cleared and the shot was clean.
      const g = s.groups[p]
      const wasCleared = g !== null && before.every((b) => b.id === 0 || b.id === 8 || groupOf(b.id) !== g || b.in)
      if (wasCleared && !foul) ((winner = p), (reason = 'eight'))
      else ((winner = o), (reason = 'eightEarly'))
    } else {
      // The table decides who has which group: the first ball potted cleanly after the break.
      if (!foul && s.groups[p] === null && counted.length) {
        const g = groupOf(counted[0]!) as Group
        s.groups[p] = g
        s.groups[o] = g === 'solid' ? 'stripe' : 'solid'
      }
      for (const id of counted) {
        const owner = s.groups[0] === groupOf(id) ? 0 : s.groups[1] === groupOf(id) ? 1 : p
        s.potted[owner].push(id)
      }
      const g = s.groups[p]
      keep = !foul && counted.some((id) => g === null || groupOf(id) === g)
    }
  } else if (s.variant === 'poolNine') {
    s.potted[p].push(...counted.filter((id) => id !== 9))
    if (counted.includes(9)) {
      if (!foul) ((winner = p), (reason = 'nine'))
      else {
        // Potted on a foul: the 9 comes back to its spot.
        const nine = s.balls.find((b) => b.id === 9)!
        const spot = nearestFree(s.balls, FOOT.x, FOOT.y)
        nine.in = false
        nine.x = spot.x
        nine.y = spot.y
      }
    }
    keep = !foul && counted.length > 0
  } else {
    s.potted[p].push(...counted)
    if (s.potted[p].length >= TARGET[s.variant]!) ((winner = p), (reason = 'count'))
    keep = !foul && counted.length > 0
  }

  // The cue ball comes back after a scratch, for the next player to place.
  if (cuePotted) {
    const cue = s.balls.find((b) => b.id === 0)!
    const spot = nearestFree(s.balls, HEAD.x, HEAD.y)
    cue.in = false
    cue.x = spot.x
    cue.y = spot.y
  }
  s.last = { shot: { angle: move.angle, power: move.power, spin: move.spin }, before, by: p, potted: run.potted, foul, firstHit: run.firstHit, steps: run.steps }
  if (winner !== null) {
    s.winner = winner
    s.reason = reason
    return s
  }
  // Nothing left to pot in American/Quick: whoever has more wins.
  if ((s.variant === 'poolAmerican' || s.variant === 'poolQuick') && s.balls.every((b) => b.id === 0 || b.in)) {
    s.winner = s.potted[0].length >= s.potted[1].length ? 0 : 1
    s.reason = 'count'
    return s
  }
  if (!keep) {
    s.turn = o
    s.inHand = foul !== null
  }
  return s
}

/** The point to aim the cue ball at to send a ball into a pocket (where the cue ball must touch it). */
function ghost(ball: Ball, pocket: { x: number; y: number }) {
  const dx = pocket.x - ball.x
  const dy = pocket.y - ball.y
  const d = Math.hypot(dx, dy)
  return { x: ball.x - (dx / d) * R * 2, y: ball.y - (dy / d) * R * 2, dist: d }
}

/**
 * The bot: for each ball it may hit and each pocket, aims the cue ball at the point that sends
 * the ball in, tries a few strengths (playing each out) and takes the best (its own ball potted,
 * no foul, the cue ball left somewhere useful). Weaker bots aim less exactly. No good shot: a soft
 * one at a legal ball. With the ball in hand, it puts the cue ball where its best shot is easy.
 */
export function poolBotMove(s: PoolState, level: PoolLevel, random: () => number = Math.random): PoolMove {
  const p = s.turn
  const cue = s.balls.find((b) => b.id === 0)!
  const allowed = new Set(targets(s))
  const balls = s.balls.filter((b) => !b.in && b.id !== 0)
  type Plan = { angle: number; power: number; spin: number; score: number }
  const plans: Plan[] = []
  if (s.inHand && !s.placed) {
    // A straight shot: the cue ball behind the ghost point, in line with the pocket.
    let best: { x: number; y: number; score: number } | null = null
    for (const b of balls) {
      if (!allowed.has(b.id)) continue
      for (const pocket of POCKETS) {
        const g = ghost(b, pocket)
        const dx = (g.x - b.x) / (R * 2)
        const dy = (g.y - b.y) / (R * 2)
        const x = g.x + dx * 26
        const y = g.y + dy * 26
        if (!freeSpot(s.balls, x, y)) continue
        const score = -g.dist + random()
        if (!best || score > best.score) best = { x, y, score }
      }
    }
    if (best) return { kind: 'place', x: best.x, y: best.y }
    const spot = nearestFree(s.balls, HEAD.x, HEAD.y)
    return { kind: 'place', x: spot.x, y: spot.y }
  }
  // The break: hard, straight at the rack.
  if (!s.broke) {
    const front = balls.reduce((a, b) => (a.x < b.x ? a : b))
    return { kind: 'shoot', angle: Math.atan2(front.y - cue.y, front.x - cue.x) + (random() - 0.5) * 0.01, power: 0.95, spin: 0 }
  }
  for (const b of balls) {
    if (!allowed.has(b.id)) continue
    for (const pocket of POCKETS) {
      const g = ghost(b, pocket)
      const toGhost = Math.atan2(g.y - cue.y, g.x - cue.x)
      const toPocket = Math.atan2(pocket.y - b.y, pocket.x - b.x)
      let cut = Math.abs(toGhost - toPocket)
      if (cut > Math.PI) cut = Math.PI * 2 - cut
      if (cut > 1.25) continue
      plans.push({ angle: toGhost, power: 0, spin: 0, score: -cut * 40 - g.dist * 0.1 - Math.hypot(g.x - cue.x, g.y - cue.y) * 0.05 })
    }
  }
  plans.sort((a, b) => b.score - a.score)
  const noise = level === 'easy' ? 0.05 : level === 'normal' ? 0.018 : 0.006
  let best: { move: PoolMove; score: number } | null = null
  const tries = level === 'easy' ? 6 : level === 'normal' ? 12 : 20
  for (const plan of plans.slice(0, tries)) {
    for (const power of [0.32, 0.5, 0.72]) {
      for (const spin of level === 'hard' ? [0, 0.6, -0.6] : [0]) {
        const angle = plan.angle
        const out = playPool(s, { kind: 'shoot', angle, power, spin })
        let score = 0
        if (out.winner === p) score += 1000
        else if (out.winner !== null) score -= 1000
        if (out.last?.foul) score -= 200
        if (out.turn === p) score += 120
        score += (out.potted[p].length - s.potted[p].length) * 30
        // The cue ball left with something to shoot at next.
        if (out.turn === p) score += next(out) * 5
        if (!best || score > best.score) best = { move: { kind: 'shoot', angle, power, spin }, score }
      }
    }
  }
  if (best && best.score > 0) {
    const m = best.move as Extract<PoolMove, { kind: 'shoot' }>
    return { ...m, angle: m.angle + (random() - 0.5) * noise }
  }
  // No good pot: a soft shot at a legal ball.
  const legal = balls.filter((b) => allowed.has(b.id))
  const target = legal.length ? legal[Math.floor(random() * legal.length)]! : balls[0]!
  return { kind: 'shoot', angle: Math.atan2(target.y - cue.y, target.x - cue.x) + (random() - 0.5) * noise, power: 0.35, spin: 0 }
}

/** How many easy shots a table leaves (for the bot's positional play). */
function next(s: PoolState): number {
  const cue = s.balls.find((b) => b.id === 0)!
  const allowed = new Set(targets(s))
  let n = 0
  for (const b of s.balls) {
    if (b.in || !allowed.has(b.id)) continue
    for (const pocket of POCKETS) {
      const g = ghost(b, pocket)
      const toGhost = Math.atan2(g.y - cue.y, g.x - cue.x)
      const toPocket = Math.atan2(pocket.y - b.y, pocket.x - b.x)
      let cut = Math.abs(toGhost - toPocket)
      if (cut > Math.PI) cut = Math.PI * 2 - cut
      if (cut < 0.7) n++
    }
  }
  return n
}
