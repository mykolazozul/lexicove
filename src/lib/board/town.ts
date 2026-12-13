// "Town" (Містечко): a trading board game of Lexicove's own. Two to four players go round a
// 28-square board of a little town, buy plots, take rent, and build on a whole quarter: a kiosk,
// a café, a shop, then a mall. Taxes go into the town's money box, which whoever stops on the
// Treasury takes. A traffic jam costs a turn. Whoever can't pay goes bankrupt; the last one left
// wins (or, in a quick game, the richest after the set number of rounds).
//
// Everything random (dice, the shuffled event cards) is decided by the one who moves; the state
// that comes out is what everyone sees, so online play needs nothing more.

export type TownVariant = 'townClassic' | 'townQuick'
export type TownLevel = 'easy' | 'normal' | 'hard'

export type CellKind = 'start' | 'plot' | 'station' | 'event' | 'tax' | 'rest' | 'treasury' | 'jam'
export type Cell = { kind: CellKind; id: string; group?: number; price?: number; rent?: number; build?: number; tax?: number }

/** The quarters: their colour on the board and what a building costs there. */
export const GROUPS = [
  { id: 'bakery', color: '#c98a5a', build: 50 },
  { id: 'embankment', color: '#4fb3d9', build: 50 },
  { id: 'market', color: '#e0679a', build: 100 },
  { id: 'park', color: '#5cbf6a', build: 100 },
  { id: 'tech', color: '#8b7cf6', build: 150 },
  { id: 'oldtown', color: '#e8a33d', build: 150 },
  { id: 'hills', color: '#e2574c', build: 200 },
] as const

const plot = (id: string, group: number, price: number): Cell => ({ kind: 'plot', id, group, price, rent: Math.round(price / 10), build: GROUPS[group]!.build })

/** The board, from Start round the town. Corners at 0, 7, 14 and 21. */
export const CELLS: Cell[] = [
  { kind: 'start', id: 'start' },
  plot('bakery1', 0, 60),
  { kind: 'event', id: 'post' },
  plot('bakery2', 0, 80),
  { kind: 'tax', id: 'tax', tax: 100 },
  { kind: 'station', id: 'station', price: 200 },
  plot('embankment1', 1, 100),
  { kind: 'rest', id: 'rest' },
  plot('embankment2', 1, 100),
  plot('embankment3', 1, 120),
  { kind: 'event', id: 'fair' },
  plot('market1', 2, 140),
  plot('market2', 2, 140),
  plot('market3', 2, 160),
  { kind: 'treasury', id: 'treasury' },
  plot('park1', 3, 180),
  { kind: 'event', id: 'post' },
  plot('park2', 3, 200),
  { kind: 'station', id: 'port', price: 200 },
  plot('tech1', 4, 220),
  plot('tech2', 4, 240),
  { kind: 'jam', id: 'jam' },
  plot('oldtown1', 5, 260),
  plot('oldtown2', 5, 260),
  { kind: 'tax', id: 'toll', tax: 75 },
  plot('oldtown3', 5, 280),
  plot('hills1', 6, 320),
  plot('hills2', 6, 350),
]
export const SIZE = CELLS.length
export const START_MONEY = 1500
export const SALARY = 200
/** Rent on a plot by how much is built on it (0 nothing, 4 a mall), times the plain rent. */
export const RENT_TIMES = [1, 4, 10, 22, 36]
export const MAX_LEVEL = 4
/** A quick game ends after this many rounds; the richest wins. */
export const QUICK_ROUNDS = 15

/** The event cards (Post and Fair share one shuffled deck). */
export type Card =
  | { id: string; kind: 'gain'; amount: number }
  | { id: string; kind: 'pay'; amount: number }
  | { id: string; kind: 'goto'; cell: number }
  | { id: string; kind: 'back'; steps: number }
  | { id: string; kind: 'each'; amount: number }
  | { id: string; kind: 'collect'; amount: number }
  | { id: string; kind: 'repairs'; per: number }
  | { id: string; kind: 'jam' }
  | { id: string; kind: 'pass' }
  | { id: string; kind: 'station' }
export const CARDS: Card[] = [
  { id: 'bonus', kind: 'gain', amount: 150 },
  { id: 'lottery', kind: 'gain', amount: 100 },
  { id: 'refund', kind: 'gain', amount: 50 },
  { id: 'birthday', kind: 'collect', amount: 25 },
  { id: 'fine', kind: 'pay', amount: 50 },
  { id: 'doctor', kind: 'pay', amount: 100 },
  { id: 'parking', kind: 'pay', amount: 30 },
  { id: 'toStart', kind: 'goto', cell: 0 },
  { id: 'toHills', kind: 'goto', cell: 27 },
  { id: 'toPark', kind: 'goto', cell: 15 },
  { id: 'back3', kind: 'back', steps: 3 },
  { id: 'treat', kind: 'each', amount: 20 },
  { id: 'repairs', kind: 'repairs', per: 25 },
  { id: 'jam', kind: 'jam' },
  { id: 'pass', kind: 'pass' },
  { id: 'nearestStation', kind: 'station' },
]

/** Something that happened, for the screen to show and animate. */
export type TownEvent =
  | { kind: 'roll'; player: number; dice: [number, number] }
  | { kind: 'move'; player: number; from: number; to: number; steps: number; jump?: boolean }
  | { kind: 'salary'; player: number; amount: number }
  | { kind: 'buy'; player: number; cell: number; amount: number }
  | { kind: 'rent'; player: number; to: number; cell: number; amount: number }
  | { kind: 'tax'; player: number; cell: number; amount: number }
  | { kind: 'treasury'; player: number; amount: number }
  | { kind: 'card'; player: number; card: string }
  | { kind: 'gain'; player: number; amount: number }
  | { kind: 'pay'; player: number; amount: number }
  | { kind: 'transfer'; player: number; to: number; amount: number }
  | { kind: 'build'; player: number; cell: number; level: number; amount: number }
  | { kind: 'sell'; player: number; cell: number; amount: number }
  | { kind: 'jam'; player: number }
  | { kind: 'skipped'; player: number }
  | { kind: 'freed'; player: number }
  | { kind: 'bankrupt'; player: number; to: number | null }

export type TownState = {
  variant: TownVariant
  players: number
  pos: number[]
  money: number[]
  /** Who owns each square (-1: nobody, or it can't be owned). */
  owner: number[]
  /** What is built on each plot, 0 to 4. */
  level: number[]
  out: boolean[]
  /** Next turn lost in a jam. */
  skip: boolean[]
  /** "Way out" cards held, each spares one jam. */
  passes: number[]
  turn: number
  phase: 'roll' | 'buy' | 'act'
  dice: [number, number] | null
  doubles: number
  /** The Treasury's money box. */
  pot: number
  deck: number[]
  deckAt: number
  round: number
  /** What happened on the last move, in order. */
  events: TownEvent[]
  moves: number
  winner: number | null
  reason: 'bankrupt' | 'richest' | null
}

export type TownMove = { kind: 'roll'; dice?: [number, number] } | { kind: 'buy' } | { kind: 'skip' } | { kind: 'build'; cell: number } | { kind: 'sell'; cell: number } | { kind: 'end' }

function shuffled(n: number, random: () => number): number[] {
  const out = Array.from({ length: n }, (_, i) => i)
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

export function newTown(variant: TownVariant, players: number, random: () => number = Math.random): TownState {
  const n = Math.min(4, Math.max(2, players))
  return {
    variant,
    players: n,
    pos: new Array(n).fill(0),
    money: new Array(n).fill(START_MONEY),
    owner: CELLS.map(() => -1),
    level: CELLS.map(() => 0),
    out: new Array(n).fill(false),
    skip: new Array(n).fill(false),
    passes: new Array(n).fill(0),
    turn: 0,
    phase: 'roll',
    dice: null,
    doubles: 0,
    pot: 0,
    deck: shuffled(CARDS.length, random),
    deckAt: 0,
    round: 1,
    events: [],
    moves: 0,
    winner: null,
    reason: null,
  }
}

/** The cells of a quarter. */
export function groupCells(group: number): number[] {
  return CELLS.flatMap((c, i) => (c.kind === 'plot' && c.group === group ? [i] : []))
}

/** Whether a player owns the whole quarter. */
export function ownsGroup(s: TownState, player: number, group: number): boolean {
  return groupCells(group).every((i) => s.owner[i] === player)
}

/** What standing on a square costs its visitor (0 when there's nothing to pay). */
export function rentOf(s: TownState, cell: number): number {
  const c = CELLS[cell]!
  const owner = s.owner[cell]!
  if (owner < 0 || s.out[owner]) return 0
  if (c.kind === 'station') {
    const count = CELLS.filter((x, i) => x.kind === 'station' && s.owner[i] === owner).length
    return count >= 2 ? 100 : 40
  }
  if (c.kind !== 'plot') return 0
  const level = s.level[cell]!
  if (level > 0) return c.rent! * RENT_TIMES[level]!
  // A whole quarter with nothing built yet: double rent.
  return ownsGroup(s, owner, c.group!) ? c.rent! * 2 : c.rent!
}

/** The plots a player could build on now: a whole quarter, built evenly, money enough. */
export function buildable(s: TownState, player = s.turn): number[] {
  if (s.phase !== 'act' && s.phase !== 'roll') return []
  return CELLS.flatMap((c, i) => {
    if (c.kind !== 'plot' || s.owner[i] !== player || s.level[i]! >= MAX_LEVEL) return []
    if (!ownsGroup(s, player, c.group!)) return []
    const lowest = Math.min(...groupCells(c.group!).map((j) => s.level[j]!))
    if (s.level[i]! > lowest) return []
    return s.money[player]! >= c.build! ? [i] : []
  })
}

/** The plots a player could sell a building from (the highest in their quarter first). */
export function sellable(s: TownState, player = s.turn): number[] {
  return CELLS.flatMap((c, i) => {
    if (c.kind !== 'plot' || s.owner[i] !== player || s.level[i]! === 0) return []
    const highest = Math.max(...groupCells(c.group!).map((j) => s.level[j]!))
    return s.level[i] === highest ? [i] : []
  })
}

/** What a player is worth: money, plots at their price, buildings at their cost. */
export function worth(s: TownState, player: number): number {
  if (s.out[player]) return 0
  return CELLS.reduce((sum, c, i) => (s.owner[i] === player ? sum + (c.price ?? 0) + s.level[i]! * (c.build ?? 0) : sum), s.money[player]!)
}

export function legalTown(s: TownState): TownMove[] {
  if (s.winner !== null) return []
  if (s.phase === 'roll') return [{ kind: 'roll' }, ...buildable(s).map((cell) => ({ kind: 'build' as const, cell })), ...sellable(s).map((cell) => ({ kind: 'sell' as const, cell }))]
  if (s.phase === 'buy') return [{ kind: 'buy' }, { kind: 'skip' }]
  return [{ kind: 'end' }, ...buildable(s).map((cell) => ({ kind: 'build' as const, cell })), ...sellable(s).map((cell) => ({ kind: 'sell' as const, cell }))]
}

/** Moves money from a player (to another, or to the Treasury when `to` is null); bankrupts if it can't be found. */
function charge(s: TownState, player: number, amount: number, to: number | null, ev: TownEvent[]) {
  if (amount <= 0) return
  // Short of money: buildings are sold back at half their cost, the most built first.
  if (s.money[player]! < amount) {
    const owned = CELLS.flatMap((_, i) => (s.owner[i] === player && s.level[i]! > 0 ? [i] : [])).sort((a, b) => s.level[b]! - s.level[a]!)
    for (const cell of owned) {
      while (s.level[cell]! > 0 && s.money[player]! < amount) {
        const back = Math.floor(CELLS[cell]!.build! / 2)
        s.level[cell] = s.level[cell]! - 1
        s.money[player] = s.money[player]! + back
        ev.push({ kind: 'sell', player, cell, amount: back })
      }
    }
  }
  if (s.money[player]! >= amount) {
    s.money[player] = s.money[player]! - amount
    if (to === null) s.pot += amount
    else s.money[to] = s.money[to]! + amount
    return
  }
  // Bankrupt: whatever money is left goes to the creditor; the plots go back to the town.
  const left = Math.max(0, s.money[player]!)
  if (to === null) s.pot += left
  else s.money[to] = s.money[to]! + left
  s.money[player] = 0
  s.out[player] = true
  for (let i = 0; i < SIZE; i++) {
    if (s.owner[i] === player) {
      s.owner[i] = -1
      s.level[i] = 0
    }
  }
  ev.push({ kind: 'bankrupt', player, to })
}

/** Goes forward `steps` squares (wrapping, with the salary for passing Start). */
function advance(s: TownState, player: number, steps: number, ev: TownEvent[]) {
  const from = s.pos[player]!
  const to = (from + steps) % SIZE
  s.pos[player] = to
  ev.push({ kind: 'move', player, from, to, steps })
  if (from + steps >= SIZE) {
    s.money[player] = s.money[player]! + SALARY
    ev.push({ kind: 'salary', player, amount: SALARY })
  }
}

function sendToJam(s: TownState, player: number, ev: TownEvent[]) {
  const jam = CELLS.findIndex((c) => c.kind === 'jam')
  ev.push({ kind: 'move', player, from: s.pos[player]!, to: jam, steps: 0, jump: true })
  s.pos[player] = jam
  if (s.passes[player]! > 0) {
    s.passes[player] = s.passes[player]! - 1
    ev.push({ kind: 'freed', player })
  } else {
    s.skip[player] = true
    ev.push({ kind: 'jam', player })
  }
}

/** What happens where a player stopped. */
function land(s: TownState, player: number, ev: TownEvent[], depth = 0) {
  const cell = s.pos[player]!
  const c = CELLS[cell]!
  if (c.kind === 'plot' || c.kind === 'station') {
    const owner = s.owner[cell]!
    if (owner < 0) {
      s.phase = s.money[player]! >= c.price! ? 'buy' : 'act'
      return
    }
    if (owner !== player) {
      const rent = rentOf(s, cell)
      if (rent > 0) {
        ev.push({ kind: 'rent', player, to: owner, cell, amount: Math.min(rent, Math.max(0, s.money[player]!)) })
        charge(s, player, rent, owner, ev)
      }
    }
  } else if (c.kind === 'tax') {
    ev.push({ kind: 'tax', player, cell, amount: c.tax! })
    charge(s, player, c.tax!, null, ev)
  } else if (c.kind === 'treasury') {
    if (s.pot > 0) {
      ev.push({ kind: 'treasury', player, amount: s.pot })
      s.money[player] = s.money[player]! + s.pot
      s.pot = 0
    }
  } else if (c.kind === 'jam') {
    sendToJam(s, player, ev)
  } else if (c.kind === 'event' && depth < 2) {
    const card = CARDS[s.deck[s.deckAt % s.deck.length]!]!
    s.deckAt += 1
    ev.push({ kind: 'card', player, card: card.id })
    switch (card.kind) {
      case 'gain':
        s.money[player] = s.money[player]! + card.amount
        ev.push({ kind: 'gain', player, amount: card.amount })
        break
      case 'pay':
        ev.push({ kind: 'pay', player, amount: card.amount })
        charge(s, player, card.amount, null, ev)
        break
      case 'collect':
        for (let p = 0; p < s.players; p++) {
          if (p === player || s.out[p]) continue
          ev.push({ kind: 'transfer', player: p, to: player, amount: card.amount })
          charge(s, p, card.amount, player, ev)
        }
        break
      case 'each':
        for (let p = 0; p < s.players; p++) {
          if (p === player || s.out[p] || s.out[player]) continue
          ev.push({ kind: 'transfer', player, to: p, amount: card.amount })
          charge(s, player, card.amount, p, ev)
        }
        break
      case 'repairs': {
        const built = s.level.reduce((sum, l, i) => (s.owner[i] === player ? sum + l : sum), 0)
        if (built > 0) {
          ev.push({ kind: 'pay', player, amount: built * card.per })
          charge(s, player, built * card.per, null, ev)
        }
        break
      }
      case 'goto':
      case 'station': {
        const target = card.kind === 'goto' ? card.cell : nearestStation(cell)
        const steps = (target - cell + SIZE) % SIZE
        advance(s, player, steps, ev)
        land(s, player, ev, depth + 1)
        return
      }
      case 'back': {
        const to = (cell - card.steps + SIZE) % SIZE
        ev.push({ kind: 'move', player, from: cell, to, steps: -card.steps })
        s.pos[player] = to
        land(s, player, ev, depth + 1)
        return
      }
      case 'jam':
        sendToJam(s, player, ev)
        break
      case 'pass':
        s.passes[player] = s.passes[player]! + 1
        break
    }
  }
  if (s.phase !== 'buy') s.phase = 'act'
}

function nearestStation(from: number): number {
  for (let k = 1; k <= SIZE; k++) if (CELLS[(from + k) % SIZE]!.kind === 'station') return (from + k) % SIZE
  return from
}

function finish(s: TownState) {
  const alive = s.out.flatMap((o, i) => (o ? [] : [i]))
  if (alive.length === 1) {
    s.winner = alive[0]!
    s.reason = 'bankrupt'
  } else if (s.variant === 'townQuick' && s.round > QUICK_ROUNDS) {
    s.winner = alive.reduce((best, p) => (worth(s, p) > worth(s, best) ? p : best), alive[0]!)
    s.reason = 'richest'
  }
}

export function playTown(prev: TownState, move: TownMove, random: () => number = Math.random): TownState {
  if (prev.winner !== null) throw new Error('over')
  const s: TownState = { ...prev, pos: [...prev.pos], money: [...prev.money], owner: [...prev.owner], level: [...prev.level], out: [...prev.out], skip: [...prev.skip], passes: [...prev.passes], events: [], moves: prev.moves + 1 }
  const p = s.turn
  const ev = s.events
  switch (move.kind) {
    case 'roll': {
      if (s.phase !== 'roll') throw new Error('illegal')
      // Stuck in a jam: this turn is lost.
      if (s.skip[p]) {
        s.skip[p] = false
        s.dice = null
        s.doubles = 0
        ev.push({ kind: 'skipped', player: p })
        s.phase = 'act'
        break
      }
      const dice: [number, number] = move.dice ?? [1 + Math.floor(random() * 6), 1 + Math.floor(random() * 6)]
      s.dice = dice
      ev.push({ kind: 'roll', player: p, dice })
      const double = dice[0] === dice[1]
      s.doubles = double ? s.doubles + 1 : 0
      // A third double in a row: too fast for the town's roads.
      if (s.doubles >= 3) {
        s.doubles = 0
        sendToJam(s, p, ev)
        s.phase = 'act'
        break
      }
      advance(s, p, dice[0] + dice[1], ev)
      land(s, p, ev)
      break
    }
    case 'buy': {
      if (s.phase !== 'buy') throw new Error('illegal')
      const cell = s.pos[p]!
      const price = CELLS[cell]!.price!
      if (s.owner[cell] !== -1 || s.money[p]! < price) throw new Error('illegal')
      s.money[p] = s.money[p]! - price
      s.owner[cell] = p
      ev.push({ kind: 'buy', player: p, cell, amount: price })
      s.phase = 'act'
      break
    }
    case 'skip': {
      if (s.phase !== 'buy') throw new Error('illegal')
      s.phase = 'act'
      break
    }
    case 'build': {
      if (!buildable(s, p).includes(move.cell)) throw new Error('illegal')
      const cost = CELLS[move.cell]!.build!
      s.money[p] = s.money[p]! - cost
      s.level[move.cell] = s.level[move.cell]! + 1
      ev.push({ kind: 'build', player: p, cell: move.cell, level: s.level[move.cell]!, amount: cost })
      break
    }
    case 'sell': {
      if (!sellable(s, p).includes(move.cell)) throw new Error('illegal')
      const back = Math.floor(CELLS[move.cell]!.build! / 2)
      s.money[p] = s.money[p]! + back
      s.level[move.cell] = s.level[move.cell]! - 1
      ev.push({ kind: 'sell', player: p, cell: move.cell, amount: back })
      break
    }
    case 'end': {
      if (s.phase !== 'act') throw new Error('illegal')
      // A double rolls again (unless the player went bankrupt or into a jam).
      const again = s.dice !== null && s.dice[0] === s.dice[1] && s.doubles > 0 && !s.out[p] && !s.skip[p]
      s.phase = 'roll'
      if (again) break
      s.dice = null
      s.doubles = 0
      let next = p
      do {
        next = (next + 1) % s.players
        if (next === 0) s.round += 1
      } while (s.out[next] && next !== p)
      s.turn = next
      break
    }
  }
  finish(s)
  // Whoever went bankrupt on their own turn hands it straight on.
  if (s.winner === null && s.out[p] && s.turn === p) {
    s.phase = 'roll'
    s.dice = null
    s.doubles = 0
    let next = p
    do {
      next = (next + 1) % s.players
      if (next === 0) s.round += 1
    } while (s.out[next])
    s.turn = next
    finish(s)
  }
  return s
}

/**
 * The bot: buys while it keeps a cushion of money (a bigger one the stronger it is, and it buys a
 * quarter's last plot whatever it costs), builds evenly on whole quarters, ends its turn.
 */
export function townBotMove(s: TownState, level: TownLevel, random: () => number = Math.random): TownMove {
  const p = s.turn
  const cushion = level === 'hard' ? 150 : level === 'normal' ? 250 : 350
  if (s.phase === 'buy') {
    const cell = s.pos[p]!
    const c = CELLS[cell]!
    const left = s.money[p]! - c.price!
    if (level === 'easy' && random() < 0.3) return { kind: 'skip' }
    const completes = c.kind === 'plot' && groupCells(c.group!).every((i) => i === cell || s.owner[i] === p)
    // A quarter someone else nearly has: worth blocking.
    const blocks = c.kind === 'plot' && level === 'hard' && groupCells(c.group!).some((i) => i !== cell && s.owner[i]! >= 0 && s.owner[i] !== p)
    return left >= cushion || (completes && left >= 0) || (blocks && left >= 60) ? { kind: 'buy' } : { kind: 'skip' }
  }
  if (s.phase === 'act' || s.phase === 'roll') {
    const can = buildable(s, p).filter((i) => s.money[p]! - CELLS[i]!.build! >= cushion + (level === 'easy' ? 200 : 0))
    if (can.length && (level !== 'easy' || random() < 0.5)) {
      // The dearest quarter first: it earns the most.
      can.sort((a, b) => (CELLS[b]!.rent ?? 0) - (CELLS[a]!.rent ?? 0))
      return { kind: 'build', cell: can[0]! }
    }
    return s.phase === 'roll' ? { kind: 'roll' } : { kind: 'end' }
  }
  return { kind: 'end' }
}
