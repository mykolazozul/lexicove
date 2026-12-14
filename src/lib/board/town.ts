// "Town" (Містечко): a trading board game of Lexicove's own. Two to four players go round a
// 28-square board of a little town, buy plots, take rent, and build on a whole quarter: a kiosk,
// a café, a shop, then a mall. Taxes go into the town's money box, which whoever stops on the
// Treasury takes. A traffic jam costs a turn. Whoever can't pay goes bankrupt; the last one left
// wins (or, in a quick game, the richest after the set number of rounds). Players can trade plots
// and money, put plots under the bank's pledge for cash, and a plot nobody buys goes to auction.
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
  | { kind: 'mortgage'; player: number; cell: number; amount: number }
  | { kind: 'redeem'; player: number; cell: number; amount: number }
  | { kind: 'auction'; cell: number }
  | { kind: 'bid'; player: number; amount: number }
  | { kind: 'fold'; player: number }
  | { kind: 'won'; player: number; cell: number; amount: number }
  | { kind: 'unsold'; cell: number }
  | { kind: 'offer'; player: number; to: number }
  | { kind: 'accepted'; player: number; to: number }
  | { kind: 'declined'; player: number; to: number }
  | { kind: 'partners'; player: number; to: number; group: number }
  | { kind: 'withdrawn'; player: number; to: number }
  | { kind: 'share'; player: number; to: number; amount: number }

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
  /** Plots pledged to the bank: no rent, no building, until bought back. */
  mortgaged: boolean[]
  /** A plot nobody bought, going to the highest bid: who is still in, whose call it is. */
  auction: Auction | null
  /** A trade put to another player, waiting for their answer. */
  offer: Offer | null
  /** Each player's worth at the start of every round (and at the end), for the summary chart. */
  history: number[][]
  /** Rent each player has taken in, for the summary. */
  earned: number[]
  /** The round each player last put a trade to someone (bots offer once a round at most). */
  offered: number[]
  /** Shared quarters: two players who own a quarter between them, rent doubled and split. */
  partners: Partnership[]
}

export type Partnership = { group: number; a: number; b: number }

export type Auction = { cell: number; bid: number; leader: number; bidders: number[]; at: number }
export type Deal = { cells: number[]; money: number }
export type Offer = { from: number; to: number; give: Deal; get: Deal; /** A shared quarter proposed instead of a trade. */ partner?: number }
/** A plot's pledge (half its price) and what it costs to take it back (a tenth more). */
export const pledgeOf = (cell: number) => Math.floor(CELLS[cell]!.price! / 2)
export const redeemOf = (cell: number) => Math.ceil((CELLS[cell]!.price! / 2) * 1.1)
export const MIN_BID = 10

export type TownMove =
  | { kind: 'roll'; dice?: [number, number] }
  | { kind: 'buy' }
  | { kind: 'skip' }
  /** Leaves the free plot as it is: no purchase and no auction. */
  | { kind: 'nobuy' }
  | { kind: 'build'; cell: number }
  | { kind: 'sell'; cell: number }
  | { kind: 'mortgage'; cell: number }
  | { kind: 'redeem'; cell: number }
  | { kind: 'bid'; amount: number }
  | { kind: 'fold' }
  | { kind: 'offer'; to: number; give: Deal; get: Deal }
  | { kind: 'partner'; to: number; group: number }
  | { kind: 'accept' }
  | { kind: 'decline' }
  /** The one who put a trade takes it back before the answer. */
  | { kind: 'cancel' }
  | { kind: 'end' }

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
    mortgaged: CELLS.map(() => false),
    auction: null,
    offer: null,
    history: [new Array(n).fill(START_MONEY)],
    earned: new Array(n).fill(0),
    offered: new Array(n).fill(0),
    partners: [],
  }
}

/** A game saved before trades, auctions and pledges came in: given their empty starting values. */
export function townCompat(s: TownState): TownState {
  if (s.mortgaged && s.history && s.earned && s.offered && s.partners && s.auction !== undefined && s.offer !== undefined) return s
  return {
    ...s,
    mortgaged: s.mortgaged ?? CELLS.map(() => false),
    auction: s.auction ?? null,
    offer: s.offer ?? null,
    history: s.history ?? [new Array(s.players).fill(START_MONEY)],
    earned: s.earned ?? new Array(s.players).fill(0),
    offered: s.offered ?? new Array(s.players).fill(0),
    partners: s.partners ?? [],
  }
}

/** Whose call it is now: the bidder in an auction, the one a trade is put to, or whose turn it is. */
export function actorOf(s: TownState): number {
  if (s.auction) return s.auction.bidders[s.auction.at]!
  if (s.offer) return s.offer.to
  return s.turn
}

/** The cells of a quarter. */
export function groupCells(group: number): number[] {
  return CELLS.flatMap((c, i) => (c.kind === 'plot' && c.group === group ? [i] : []))
}

/** A player's partner in a shared quarter, while the two of them still own all of it (or -1). */
export function partnerOf(s: TownState, player: number, group: number): number {
  for (const x of s.partners ?? []) {
    if (x.group !== group || (x.a !== player && x.b !== player)) continue
    const other = x.a === player ? x.b : x.a
    if (s.out[other] || s.out[player]) continue
    if (groupCells(group).every((i) => s.owner[i] === player || s.owner[i] === other)) return other
  }
  return -1
}

/** Whether a player owns the whole quarter (alone, or with a partner in a shared quarter). */
export function ownsGroup(s: TownState, player: number, group: number): boolean {
  const cells = groupCells(group)
  if (cells.every((i) => s.owner[i] === player)) return true
  const other = partnerOf(s, player, group)
  return other >= 0 && cells.every((i) => s.owner[i] === player || s.owner[i] === other) && cells.some((i) => s.owner[i] === player)
}

/** Quarters two players could share: all of it theirs between them, each with a plot, not shared yet. */
export function shareable(s: TownState, a: number, b: number): number[] {
  return GROUPS.flatMap((_, g) => {
    const cells = groupCells(g)
    const ok = cells.every((i) => s.owner[i] === a || s.owner[i] === b) && cells.some((i) => s.owner[i] === a) && cells.some((i) => s.owner[i] === b)
    return ok && partnerOf(s, a, g) < 0 ? [g] : []
  })
}

/** What standing on a square costs its visitor (0 when there's nothing to pay). */
export function rentOf(s: TownState, cell: number): number {
  const c = CELLS[cell]!
  const owner = s.owner[cell]!
  if (owner < 0 || s.out[owner] || s.mortgaged?.[cell]) return 0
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

/** A player's own plots in a quarter. */
const mineIn = (s: TownState, player: number, group: number) => groupCells(group).filter((j) => s.owner[j] === player)

/**
 * The plots a player could build on now: any plot of theirs (a whole quarter isn't needed - it
 * doubles the rent of empty plots instead), built evenly across their plots in that quarter, not
 * pledged, money enough.
 */
export function buildable(s: TownState, player = s.turn): number[] {
  if (s.phase !== 'act' && s.phase !== 'roll') return []
  return CELLS.flatMap((c, i) => {
    if (c.kind !== 'plot' || s.owner[i] !== player || s.level[i]! >= MAX_LEVEL) return []
    const mine = mineIn(s, player, c.group!)
    if (mine.some((j) => s.mortgaged?.[j])) return []
    const lowest = Math.min(...mine.map((j) => s.level[j]!))
    if (s.level[i]! > lowest) return []
    return s.money[player]! >= c.build! ? [i] : []
  })
}

/** The plots a player could sell a building from (the highest in their quarter first). */
export function sellable(s: TownState, player = s.turn): number[] {
  return CELLS.flatMap((c, i) => {
    if (c.kind !== 'plot' || s.owner[i] !== player || s.level[i]! === 0) return []
    const highest = Math.max(...mineIn(s, player, c.group!).map((j) => s.level[j]!))
    return s.level[i] === highest ? [i] : []
  })
}

/** What a player is worth: money, plots at their price, buildings at their cost. */
export function worth(s: TownState, player: number): number {
  if (s.out[player]) return 0
  return CELLS.reduce((sum, c, i) => (s.owner[i] === player ? sum + (c.price ?? 0) + s.level[i]! * (c.build ?? 0) : sum), s.money[player]!)
}

/** Plots a player can pledge (nothing built on their plots in that quarter) or buy back. */
export function pledgeable(s: TownState, player = s.turn): number[] {
  return CELLS.flatMap((c, i) => {
    if (s.owner[i] !== player || s.mortgaged?.[i] || !c.price) return []
    if (c.kind === 'plot' && mineIn(s, player, c.group!).some((j) => s.level[j]! > 0)) return []
    return [i]
  })
}
export function redeemable(s: TownState, player = s.turn): number[] {
  return CELLS.flatMap((_, i) => (s.owner[i] === player && s.mortgaged?.[i] && s.money[player]! >= redeemOf(i) ? [i] : []))
}
/** Plots that can change hands in a trade: nothing built on their owner's plots in that quarter. */
export function tradeable(s: TownState, player: number): number[] {
  return CELLS.flatMap((c, i) => {
    if (s.owner[i] !== player || !c.price) return []
    if (c.kind === 'plot' && mineIn(s, player, c.group!).some((j) => s.level[j]! > 0)) return []
    return [i]
  })
}
function dealOk(s: TownState, player: number, deal: Deal): boolean {
  const own = tradeable(s, player)
  return deal.money >= 0 && deal.money <= s.money[player]! && deal.cells.every((c) => own.includes(c)) && new Set(deal.cells).size === deal.cells.length
}

export function legalTown(s: TownState): TownMove[] {
  if (s.winner !== null) return []
  if (s.auction) {
    const me = actorOf(s)
    const raise = s.auction.bid + MIN_BID
    return [...(s.money[me]! >= raise ? [{ kind: 'bid' as const, amount: raise }] : []), { kind: 'fold' }]
  }
  if (s.offer) return [{ kind: 'accept' }, { kind: 'decline' }]
  if (s.phase === 'roll') return [{ kind: 'roll' }, ...buildable(s).map((cell) => ({ kind: 'build' as const, cell })), ...sellable(s).map((cell) => ({ kind: 'sell' as const, cell }))]
  if (s.phase === 'buy') return [{ kind: 'buy' }, { kind: 'skip' }, { kind: 'nobuy' }]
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
  // Still short: plots go under the bank's pledge, the cheapest first.
  if (s.money[player]! < amount) {
    for (const cell of pledgeable(s, player).sort((a, b) => CELLS[a]!.price! - CELLS[b]!.price!)) {
      if (s.money[player]! >= amount) break
      s.mortgaged[cell] = true
      s.money[player] = s.money[player]! + pledgeOf(cell)
      ev.push({ kind: 'mortgage', player, cell, amount: pledgeOf(cell) })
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
      s.mortgaged[i] = false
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
  // Into the jam ends the turn: a double rolled on the way there earns no second roll.
  s.doubles = 0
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
      s.phase = 'buy'
      return
    }
    // Partners in a shared quarter don't pay each other.
    if (owner !== player && !(c.kind === 'plot' && partnerOf(s, owner, c.group!) === player)) {
      const rent = rentOf(s, cell)
      if (rent > 0) {
        const before = s.money[owner]!
        charge(s, player, rent, owner, ev)
        const paid = s.money[owner]! - before
        s.earned[owner] = s.earned[owner]! + paid
        ev.splice(ev.length, 0, { kind: 'rent', player, to: owner, cell, amount: paid })
        // A shared quarter: half the rent goes to the partner.
        const mate = c.kind === 'plot' ? partnerOf(s, owner, c.group!) : -1
        if (mate >= 0 && paid > 1) {
          const half = Math.floor(paid / 2)
          s.money[owner] = s.money[owner]! - half
          s.money[mate] = s.money[mate]! + half
          s.earned[owner] = s.earned[owner]! - half
          s.earned[mate] = s.earned[mate]! + half
          ev.push({ kind: 'share', player: owner, to: mate, amount: half })
        }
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

function nextRound(s: TownState) {
  s.round += 1
  s.history = [...s.history, Array.from({ length: s.players }, (_, p) => worth(s, p))]
}

function finish(s: TownState) {
  const before = s.winner
  finishInner(s)
  if (before === null && s.winner !== null) s.history = [...s.history, Array.from({ length: s.players }, (_, p) => worth(s, p))]
}

function finishInner(s: TownState) {
  const alive = s.out.flatMap((o, i) => (o ? [] : [i]))
  if (alive.length === 1) {
    s.winner = alive[0]!
    s.reason = 'bankrupt'
  } else if (s.variant === 'townQuick' && s.round > QUICK_ROUNDS) {
    s.winner = alive.reduce((best, p) => (worth(s, p) > worth(s, best) ? p : best), alive[0]!)
    s.reason = 'richest'
  }
}

/** Moves an auction on: to the next bidder still in, or ends it when nobody else is left. */
function stepAuction(s: TownState, ev: TownEvent[], folded = false) {
  const a = s.auction!
  const others = a.bidders.filter((b) => b !== a.leader)
  if (others.length === 0 || a.bidders.length === 0) {
    // Sold to the highest bid, or nobody wanted it.
    if (a.leader >= 0) {
      s.money[a.leader] = s.money[a.leader]! - a.bid
      s.owner[a.cell] = a.leader
      ev.push({ kind: 'won', player: a.leader, cell: a.cell, amount: a.bid })
    } else ev.push({ kind: 'unsold', cell: a.cell })
    s.auction = null
    return
  }
  let at = folded ? a.at % a.bidders.length : (a.at + 1) % a.bidders.length
  // The leader isn't asked to outbid themselves.
  if (a.bidders[at] === a.leader) at = (at + 1) % a.bidders.length
  s.auction = { ...a, at }
}

export function playTown(saved: TownState, move: TownMove, random: () => number = Math.random): TownState {
  const prev = townCompat(saved)
  if (prev.winner !== null) throw new Error('over')
  const s: TownState = { ...prev, pos: [...prev.pos], money: [...prev.money], owner: [...prev.owner], level: [...prev.level], out: [...prev.out], skip: [...prev.skip], passes: [...prev.passes], mortgaged: [...prev.mortgaged], earned: [...prev.earned], offered: [...(prev.offered ?? new Array(prev.players).fill(0))], partners: [...(prev.partners ?? [])], events: [], moves: prev.moves + 1 }
  const p = s.turn
  const actor = actorOf(prev)
  // An auction or a trade waiting for an answer: only that answer will do.
  if ((s.auction && move.kind !== 'bid' && move.kind !== 'fold') || (s.offer && move.kind !== 'accept' && move.kind !== 'decline' && move.kind !== 'cancel')) throw new Error('illegal')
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
      // Nobody bought it here: it goes to auction among everyone still in the game.
      const cell = s.pos[p]!
      const bidders = Array.from({ length: s.players }, (_, k) => (p + 1 + k) % s.players).filter((k) => !s.out[k] && s.money[k]! >= MIN_BID)
      if (bidders.length) {
        s.auction = { cell, bid: 0, leader: -1, bidders, at: 0 }
        ev.push({ kind: 'auction', cell })
      }
      break
    }
    case 'nobuy': {
      if (s.phase !== 'buy') throw new Error('illegal')
      s.phase = 'act'
      break
    }
    case 'bid': {
      const a = s.auction
      if (!a || move.amount < a.bid + MIN_BID || move.amount > s.money[actor]!) throw new Error('illegal')
      s.auction = { ...a, bid: move.amount, leader: actor }
      ev.push({ kind: 'bid', player: actor, amount: move.amount })
      stepAuction(s, ev)
      break
    }
    case 'fold': {
      const a = s.auction
      if (!a) throw new Error('illegal')
      const bidders = a.bidders.filter((b) => b !== actor)
      ev.push({ kind: 'fold', player: actor })
      // The bidder after the one who left is now at the same place in the list.
      s.auction = { ...a, bidders, at: a.at >= bidders.length ? 0 : a.at }
      stepAuction(s, ev, true)
      break
    }
    case 'mortgage': {
      if (s.phase === 'buy' || !pledgeable(s, p).includes(move.cell)) throw new Error('illegal')
      s.mortgaged[move.cell] = true
      s.money[p] = s.money[p]! + pledgeOf(move.cell)
      ev.push({ kind: 'mortgage', player: p, cell: move.cell, amount: pledgeOf(move.cell) })
      break
    }
    case 'redeem': {
      if (s.phase === 'buy' || !redeemable(s, p).includes(move.cell)) throw new Error('illegal')
      s.mortgaged[move.cell] = false
      s.money[p] = s.money[p]! - redeemOf(move.cell)
      ev.push({ kind: 'redeem', player: p, cell: move.cell, amount: redeemOf(move.cell) })
      break
    }
    case 'offer': {
      if (s.phase === 'buy' || move.to === p || s.out[move.to] || move.to < 0 || move.to >= s.players) throw new Error('illegal')
      if (!dealOk(s, p, move.give) || !dealOk(s, move.to, move.get)) throw new Error('illegal')
      if (!move.give.cells.length && !move.get.cells.length) throw new Error('illegal')
      s.offer = { from: p, to: move.to, give: move.give, get: move.get }
      s.offered[p] = s.round
      ev.push({ kind: 'offer', player: p, to: move.to })
      break
    }
    case 'partner': {
      if (s.phase === 'buy' || move.to === p || s.out[move.to] || !shareable(s, p, move.to).includes(move.group)) throw new Error('illegal')
      s.offer = { from: p, to: move.to, give: { cells: [], money: 0 }, get: { cells: [], money: 0 }, partner: move.group }
      s.offered[p] = s.round
      ev.push({ kind: 'offer', player: p, to: move.to })
      break
    }
    case 'accept': {
      const o = s.offer
      if (!o) throw new Error('illegal')
      if (o.partner !== undefined) {
        s.offer = null
        if (shareable(s, o.from, o.to).includes(o.partner)) {
          s.partners = [...s.partners.filter((x) => x.group !== o.partner), { group: o.partner, a: o.from, b: o.to }]
          ev.push({ kind: 'partners', player: o.to, to: o.from, group: o.partner })
        } else ev.push({ kind: 'declined', player: o.to, to: o.from })
        break
      }
      if (!dealOk(s, o.from, o.give) || !dealOk(s, o.to, o.get)) {
        s.offer = null
        ev.push({ kind: 'declined', player: o.to, to: o.from })
        break
      }
      for (const c of o.give.cells) s.owner[c] = o.to
      for (const c of o.get.cells) s.owner[c] = o.from
      s.money[o.from] = s.money[o.from]! - o.give.money + o.get.money
      s.money[o.to] = s.money[o.to]! + o.give.money - o.get.money
      s.offer = null
      ev.push({ kind: 'accepted', player: o.to, to: o.from })
      break
    }
    case 'cancel': {
      const o = s.offer
      if (!o) throw new Error('illegal')
      s.offer = null
      ev.push({ kind: 'withdrawn', player: o.from, to: o.to })
      break
    }
    case 'decline': {
      const o = s.offer
      if (!o) throw new Error('illegal')
      s.offer = null
      ev.push({ kind: 'declined', player: o.to, to: o.from })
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
        if (next === 0) nextRound(s)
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
      if (next === 0) nextRound(s)
    } while (s.out[next])
    s.turn = next
    finish(s)
  }
  return s
}

/** How much a set of plots is worth to a player: a plot that completes their quarter counts for more. */
function dealValue(s: TownState, player: number, cells: number[], gaining: boolean): number {
  return cells.reduce((sum, cell) => {
    const c = CELLS[cell]!
    let v = c.price!
    if (c.kind === 'plot') {
      const rest = groupCells(c.group!).filter((i) => !cells.includes(i))
      const whole = rest.every((i) => s.owner[i] === player)
      if (gaining && whole) v *= 2.2
      if (!gaining && rest.every((i) => s.owner[i] === s.offer?.from || cells.includes(i))) v *= 1.6
    }
    return sum + v
  }, 0)
}

/**
 * The bot: buys while it keeps a cushion of money (a bigger one the stronger it is, and it buys a
 * quarter's last plot whatever it costs), bids up to what a plot is worth to it, weighs trades
 * (and offers one for the last plot of a quarter), builds evenly on whole quarters, buys back
 * pledged plots when it's rich, ends its turn.
 */
export function townBotMove(saved: TownState, level: TownLevel, random: () => number = Math.random): TownMove {
  const s = townCompat(saved)
  const cushion = level === 'hard' ? 150 : level === 'normal' ? 250 : 350
  if (s.auction) {
    const me = actorOf(s)
    const a = s.auction
    const c = CELLS[a.cell]!
    const completes = c.kind === 'plot' && groupCells(c.group!).every((i) => i === a.cell || s.owner[i] === me)
    // A plot that would give a rival a whole quarter (double rent, then houses): worth paying to
    // keep from them - unless it's an easy bot, which doesn't look that far.
    const blocks = level !== 'easy' && c.kind === 'plot' && a.leader !== me && [...new Set(groupCells(c.group!).filter((i) => i !== a.cell).map((i) => s.owner[i]))].some((o) => o !== undefined && o >= 0 && o !== me && groupCells(c.group!).every((i) => i === a.cell || s.owner[i] === o))
    const want = completes ? 1.6 : blocks ? (level === 'hard' ? 1.45 : 1.25) : 1
    const limit = Math.min(s.money[me]! - Math.floor(cushion / 2), Math.round(c.price! * want * (level === 'easy' ? 0.75 : level === 'normal' ? 0.95 : 1.1)))
    // Big steps while far from its limit, small ones near it: auctions don't drag.
    const next = a.bid + Math.max(MIN_BID, Math.round(((limit - a.bid) * 0.4) / 10) * 10)
    if (next <= limit && !(level === 'easy' && random() < 0.25)) return { kind: 'bid', amount: next }
    return { kind: 'fold' }
  }
  if (s.offer) {
    const me = s.offer.to
    const o = s.offer
    // A shared quarter doubles the rent on plots it already has: worth it, unless it's careless.
    if (o.partner !== undefined) return level === 'easy' && random() < 0.4 ? { kind: 'decline' } : { kind: 'accept' }
    const gain = dealValue(s, me, o.give.cells, true) + o.give.money
    const loss = dealValue(s, me, o.get.cells, false) + o.get.money
    const need = level === 'hard' ? 60 : level === 'normal' ? 20 : -30
    return gain - loss >= need && s.money[me]! - o.get.money >= 0 ? { kind: 'accept' } : { kind: 'decline' }
  }
  const p = s.turn
  if (s.phase === 'buy') {
    const cell = s.pos[p]!
    const c = CELLS[cell]!
    const left = s.money[p]! - c.price!
    if (left < 0) return { kind: 'skip' }
    if (level === 'easy' && random() < 0.3) return { kind: 'skip' }
    const completes = c.kind === 'plot' && groupCells(c.group!).every((i) => i === cell || s.owner[i] === p)
    // A quarter someone else nearly has: worth blocking.
    const blocks = c.kind === 'plot' && level === 'hard' && groupCells(c.group!).some((i) => i !== cell && s.owner[i]! >= 0 && s.owner[i] !== p)
    return left >= cushion || (completes && left >= 0) || (blocks && left >= 60) ? { kind: 'buy' } : { kind: 'skip' }
  }
  if (s.phase === 'act' || s.phase === 'roll') {
    // Rich again: take pledged plots back.
    const back = redeemable(s, p).filter((i) => s.money[p]! - redeemOf(i) >= cushion + 300)
    if (back.length) return { kind: 'redeem', cell: back[0]! }
    // One plot short of a quarter: offer its owner a good price (or to share it), once a round.
    if (level !== 'easy' && s.phase === 'roll' && (s.offered?.[p] ?? 0) < s.round) {
      for (let q = 0; q < s.players; q++) {
        if (q === p || s.out[q]) continue
        const g = shareable(s, p, q)[0]
        if (g !== undefined && random() < 0.5) return { kind: 'partner', to: q, group: g }
      }
      for (let g = 0; g < GROUPS.length; g++) {
        const cells = groupCells(g)
        const missing = cells.filter((i) => s.owner[i] !== p)
        if (missing.length !== 1 || cells.filter((i) => s.owner[i] === p).length < 1) continue
        const cell = missing[0]!
        const holder = s.owner[cell]!
        if (holder < 0 || s.out[holder] || !tradeable(s, holder).includes(cell)) continue
        const price = Math.ceil((CELLS[cell]!.price! * (level === 'hard' ? 1.5 : 1.7)) / 10) * 10
        if (s.money[p]! - price < cushion) continue
        return { kind: 'offer', to: holder, give: { cells: [], money: price }, get: { cells: [cell], money: 0 } }
      }
    }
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
