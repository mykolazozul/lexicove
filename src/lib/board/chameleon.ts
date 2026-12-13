// "Chameleon" (Хамелеон): a shedding card game of Lexicove's own. Four colours of cards numbered
// 0 to 9, action cards (skip, turn around, take two), and chameleons that change the colour (one
// of them also makes the next player take four). Play a card of the same colour or the same
// number or sign; can't, then take one. Down to the last card, say so — or be caught and take two.
// The first with no cards wins.
//
// Rule sets: classic; stacking (a "take two" can be passed on with another, piling up); draw until
// you can play; seven and zero (a 7 swaps hands with a player you pick, a 0 passes every hand on).
//
// Everything random (the shuffle, reshuffles) is decided by the one who moves; the state that comes
// out is what everyone sees, as in the other games.

export type ChameleonVariant = 'chamClassic' | 'chamStack' | 'chamDrawUntil' | 'chamSevenZero'
export type ChameleonLevel = 'easy' | 'normal' | 'hard'
export type Color = 'r' | 'y' | 'g' | 'b'
export const COLORS: Color[] = ['r', 'y', 'g', 'b']
/** A card's sign: a number, Skip, Turn (reverse), Two (take two), Wild (chameleon), Four (chameleon + take four). */
export type Sign = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | 'S' | 'T' | '+' | 'W' | 'F'
export type Card = { id: number; color: Color | 'w'; sign: Sign }

/** The deck: 108 cards, the same in every game (shuffled differently). */
export const DECK: Card[] = (() => {
  const out: Card[] = []
  let id = 0
  for (const color of COLORS) {
    out.push({ id: id++, color, sign: '0' })
    for (const sign of ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'S', 'T', '+'] as Sign[]) {
      out.push({ id: id++, color, sign })
      out.push({ id: id++, color, sign })
    }
  }
  for (let k = 0; k < 4; k++) out.push({ id: id++, color: 'w', sign: 'W' })
  for (let k = 0; k < 4; k++) out.push({ id: id++, color: 'w', sign: 'F' })
  return out
})()
export const cardOf = (id: number) => DECK[id]!
export const HAND_SIZE = 7

export type ChamEvent =
  | { kind: 'play'; player: number; card: number; color: Color }
  | { kind: 'draw'; player: number; count: number }
  | { kind: 'skip'; player: number }
  | { kind: 'turn'; dir: 1 | -1 }
  | { kind: 'take'; player: number; count: number }
  | { kind: 'call'; player: number }
  | { kind: 'caught'; player: number; by: number }
  | { kind: 'swap'; player: number; with: number }
  | { kind: 'rotate' }
  | { kind: 'pass'; player: number }
  | { kind: 'shuffle' }
  | { kind: 'win'; player: number }

export type ChamState = {
  variant: ChameleonVariant
  players: number
  hands: number[][]
  deck: number[]
  discard: number[]
  /** The colour in play (a chameleon sets it). */
  color: Color
  turn: number
  dir: 1 | -1
  /** Stacking: cards waiting to be taken by whoever can't pass them on. */
  pending: number
  /** This turn's player has taken a card and may now play it (or pass). */
  drew: boolean
  /** Who is down to one card without having said so (until the next player moves). */
  unsafe: number | null
  /** Who has said "last card" for the card they're down to. */
  called: boolean[]
  events: ChamEvent[]
  moves: number
  winner: number | null
}

export type ChamMove =
  | { kind: 'play'; card: number; color?: Color; target?: number; call?: boolean }
  | { kind: 'draw' }
  | { kind: 'pass' }
  | { kind: 'catch' }

function shuffle(list: number[], random: () => number): number[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

export function newChameleon(variant: ChameleonVariant, players: number, random: () => number = Math.random): ChamState {
  const n = Math.min(4, Math.max(2, players))
  let deck = shuffle(DECK.map((c) => c.id), random)
  const hands = Array.from({ length: n }, () => deck.splice(0, HAND_SIZE))
  // The first card face up is a number.
  let first = deck.findIndex((id) => /\d/.test(cardOf(id).sign))
  if (first < 0) first = 0
  const top = deck.splice(first, 1)[0]!
  deck = [...deck]
  return { variant, players: n, hands, deck, discard: [top], color: cardOf(top).color as Color, turn: 0, dir: 1, pending: 0, drew: false, unsafe: null, called: new Array(n).fill(false), events: [], moves: 0, winner: null }
}

export const topCard = (s: ChamState) => cardOf(s.discard[s.discard.length - 1]!)

/** Whether a card can go on the pile now. */
export function playable(s: ChamState, id: number): boolean {
  const card = cardOf(id)
  const top = topCard(s)
  // A pile of "take" cards waiting: only another one passes it on (stacking).
  if (s.pending > 0) return card.sign === '+' || card.sign === 'F'
  if (card.color === 'w') return true
  return card.color === s.color || card.sign === top.sign
}

export function legalCards(s: ChamState, player = s.turn): number[] {
  if (s.winner !== null || player !== s.turn) return []
  const hand = s.hands[player]!
  // After taking a card, only that card may still be played.
  if (s.drew) {
    const last = hand[hand.length - 1]!
    return playable(s, last) ? [last] : []
  }
  return hand.filter((id) => playable(s, id))
}

function next(s: ChamState, from = s.turn, steps = 1): number {
  return (((from + s.dir * steps) % s.players) + s.players) % s.players
}

/** Takes cards from the deck, shuffling the pile back in when it runs out. */
function take(s: ChamState, player: number, count: number, random: () => number, ev: ChamEvent[]): number[] {
  const got: number[] = []
  for (let k = 0; k < count; k++) {
    if (!s.deck.length) {
      const top = s.discard[s.discard.length - 1]!
      const back = s.discard.slice(0, -1)
      if (!back.length) break
      s.deck = shuffle(back, random)
      s.discard = [top]
      ev.push({ kind: 'shuffle' })
    }
    const id = s.deck.shift()!
    s.hands[player] = [...s.hands[player]!, id]
    got.push(id)
  }
  if (got.length) ev.push({ kind: 'draw', player, count: got.length })
  // More than one card: no longer down to one.
  s.called[player] = false
  return got
}

/** The colour a player has most of (for a chameleon). */
export function bestColor(hand: number[]): Color {
  const count: Record<Color, number> = { r: 0, y: 0, g: 0, b: 0 }
  for (const id of hand) {
    const c = cardOf(id).color
    if (c !== 'w') count[c] += 1
  }
  return COLORS.reduce((best, c) => (count[c] > count[best] ? c : best), 'r' as Color)
}

export function playChameleon(prev: ChamState, move: ChamMove, random: () => number = Math.random): ChamState {
  if (prev.winner !== null) throw new Error('over')
  const s: ChamState = { ...prev, hands: prev.hands.map((h) => [...h]), deck: [...prev.deck], discard: [...prev.discard], called: [...prev.called], events: [], moves: prev.moves + 1 }
  const p = s.turn
  const ev = s.events
  switch (move.kind) {
    case 'catch': {
      // Down to one card and didn't say so: caught by the next one before they move, takes two.
      if (s.unsafe === null || s.unsafe === p) throw new Error('illegal')
      const caught = s.unsafe
      take(s, caught, 2, random, ev)
      ev.push({ kind: 'caught', player: caught, by: p })
      s.unsafe = null
      return s
    }
    case 'draw': {
      if (s.drew) throw new Error('illegal')
      s.unsafe = null
      // Stacking: whoever can't pass the pile on takes it all, and the turn goes on.
      if (s.pending > 0) {
        take(s, p, s.pending, random, ev)
        ev.push({ kind: 'take', player: p, count: s.pending })
        s.pending = 0
        s.turn = next(s)
        break
      }
      if (s.variant === 'chamDrawUntil') {
        // Keep taking until something fits (or the cards run out).
        for (let k = 0; k < 40; k++) {
          const got = take(s, p, 1, random, ev)
          if (!got.length || playable(s, got[0]!)) break
        }
        // Several "draw" events into one.
        const total = ev.filter((e) => e.kind === 'draw').reduce((n, e) => n + (e.kind === 'draw' ? e.count : 0), 0)
        s.events = [...ev.filter((e) => e.kind !== 'draw'), { kind: 'draw', player: p, count: total }]
      } else take(s, p, 1, random, ev)
      s.drew = true
      // Nothing to play with the new card: the turn passes by itself.
      if (!legalCards(s).length) {
        s.drew = false
        s.events.push({ kind: 'pass', player: p })
        s.turn = next(s)
      }
      break
    }
    case 'pass': {
      if (!s.drew) throw new Error('illegal')
      s.drew = false
      ev.push({ kind: 'pass', player: p })
      s.unsafe = null
      s.turn = next(s)
      break
    }
    case 'play': {
      if (!legalCards(s).includes(move.card)) throw new Error('illegal')
      const card = cardOf(move.card)
      s.unsafe = null
      s.hands[p] = s.hands[p]!.filter((id) => id !== move.card)
      s.discard = [...s.discard, move.card]
      s.drew = false
      s.color = card.color === 'w' ? (move.color ?? bestColor(s.hands[p]!)) : card.color
      ev.push({ kind: 'play', player: p, card: move.card, color: s.color })
      // Down to one card: said so (or not, and can be caught).
      if (s.hands[p]!.length === 1) {
        if (move.call) {
          s.called[p] = true
          ev.push({ kind: 'call', player: p })
        } else s.unsafe = p
      }
      if (s.hands[p]!.length === 0) {
        s.winner = p
        ev.push({ kind: 'win', player: p })
        return s
      }
      let steps = 1
      switch (card.sign) {
        case 'S':
          ev.push({ kind: 'skip', player: next(s) })
          steps = 2
          break
        case 'T':
          s.dir = s.dir === 1 ? -1 : 1
          ev.push({ kind: 'turn', dir: s.dir })
          // Two players: turning around is the same as skipping.
          if (s.players === 2) steps = 2
          break
        case '+':
        case 'F': {
          const n = card.sign === '+' ? 2 : 4
          if (s.variant === 'chamStack') {
            s.pending += n
          } else {
            const victim = next(s)
            take(s, victim, n, random, ev)
            ev.push({ kind: 'take', player: victim, count: n })
            ev.push({ kind: 'skip', player: victim })
            steps = 2
          }
          break
        }
        case '7':
          if (s.variant === 'chamSevenZero') {
            const other = move.target !== undefined && move.target !== p && move.target >= 0 && move.target < s.players ? move.target : next(s)
            ;[s.hands[p], s.hands[other]] = [s.hands[other]!, s.hands[p]!]
            ev.push({ kind: 'swap', player: p, with: other })
            s.called = s.called.map(() => false)
            s.unsafe = null
          }
          break
        case '0':
          if (s.variant === 'chamSevenZero') {
            // Every hand moves on to the next player, in the direction of play.
            const hands = s.hands
            s.hands = hands.map((_, i) => hands[(((i - s.dir) % s.players) + s.players) % s.players]!)
            ev.push({ kind: 'rotate' })
            s.called = s.called.map(() => false)
            s.unsafe = null
          }
          break
      }
      s.turn = next(s, p, steps)
      break
    }
  }
  return s
}

/**
 * The bot: keeps chameleons for when nothing else fits, hits the next player with action cards
 * when they're close to winning (harder bots more cleverly), picks the colour it holds most of,
 * says "last card" (an easy bot sometimes forgets), and catches a careless player.
 */
export function chameleonBotMove(s: ChamState, level: ChameleonLevel, random: () => number = Math.random): ChamMove {
  const p = s.turn
  if (s.unsafe !== null && s.unsafe !== p && random() < (level === 'easy' ? 0.3 : level === 'normal' ? 0.7 : 0.95)) return { kind: 'catch' }
  const cards = legalCards(s)
  if (!cards.length) return s.drew ? { kind: 'pass' } : { kind: 'draw' }
  const hand = s.hands[p]!
  const nextHand = s.hands[next(s)]!.length
  const score = (id: number) => {
    const c = cardOf(id)
    if (level === 'easy') return random()
    let v = 0
    if (c.color === 'w') v -= hand.length > 2 ? 30 : 0 // keep chameleons for later
    if (c.sign === '+' || c.sign === 'S' || c.sign === 'F') v += nextHand <= 2 ? 25 : 4
    if (c.color === s.color) v += 3
    // Playing a colour it holds a lot of keeps options open.
    if (c.color !== 'w') v += hand.filter((x) => cardOf(x).color === c.color).length
    if (/\d/.test(c.sign)) v += Number(c.sign) / 4 // shed the heavier numbers first
    return v + random() * (level === 'hard' ? 0.5 : 2)
  }
  const card = cards.reduce((best, id) => (score(id) > score(best) ? id : best), cards[0]!)
  const left = hand.filter((id) => id !== card)
  const color = cardOf(card).color === 'w' ? bestColor(left) : undefined
  // A 7 in seven-and-zero: swap with whoever holds the fewest cards.
  let target: number | undefined
  if (s.variant === 'chamSevenZero' && cardOf(card).sign === '7') {
    target = s.hands.reduce((best, h, i) => (i !== p && h.length < s.hands[best]!.length ? i : best), next(s))
  }
  const call = left.length === 1 && !(level === 'easy' && random() < 0.25)
  return { kind: 'play', card, color, target, call }
}
