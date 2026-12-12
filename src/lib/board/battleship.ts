// Sea battle for Lexicove's board games.
// - fleet: 10×10, ships of 4, 3, 3, 2, 2, 2, 1, 1, 1, 1 squares.
// - fleetSmall: 8×8, ships of 3, 2, 2, 1, 1, 1: a quick game.
// - fleetBonus: the classic fleet, plus one radar (shows how many ship squares are in a 3×3 area; it
//   takes the turn) and one double shot (a miss doesn't end the turn once).
// Ships stand in straight lines and never touch, not even at a corner. A hit shoots again;
// a sunk ship's neighbouring squares are marked as empty. Sinking the whole fleet wins.
// Online, each fleet stays on the server (supabase/migrations/…_board_more_games.sql), which
// answers every shot; this file plays the same rules on one device or against the bot.

export type ShipVariant = 'fleet' | 'fleetSmall' | 'fleetBonus'
export const SHIP_VARIANTS: ShipVariant[] = ['fleet', 'fleetSmall', 'fleetBonus']

export type Side = 0 | 1
export type Fleet = number[][]
export type ShipMove = { kind: 'place'; side: Side; ships: Fleet } | { kind: 'fire'; cell: number } | { kind: 'radar'; cell: number } | { kind: 'double' }
export type ShipState = {
  variant: ShipVariant
  size: number
  phase: 'place' | 'fire'
  /** Each side's fleet; null until placed, and the other side's is never sent online. */
  fleets: [Fleet | null, Fleet | null]
  placed: [boolean, boolean]
  turn: Side
  /** What each side has fired at the other's sea: '' not yet, 'm' miss, 'h' hit, 's' sunk, 'a' around a sunk ship (no shot, but nothing can be there). */
  shots: [string[], string[]]
  /** The enemy ships each side has sunk. */
  sunk: [Fleet, Fleet]
  bonus: [{ radar: number; double: number }, { radar: number; double: number }]
  scans: [Array<{ cell: number; count: number }>, Array<{ cell: number; count: number }>]
  /** Shots left this turn whatever happens (the double shot). */
  extra: number
  winner: Side | null
  last: { side: Side; cell: number; result: 'm' | 'h' | 's' | 'scan' } | null
  moves: number
}

export function shapeOf(variant: ShipVariant): { size: number; ships: number[] } {
  return variant === 'fleetSmall' ? { size: 8, ships: [3, 2, 2, 1, 1, 1] } : { size: 10, ships: [4, 3, 3, 2, 2, 2, 1, 1, 1, 1] }
}

export function newBattleship(variant: ShipVariant = 'fleet'): ShipState {
  const { size } = shapeOf(variant)
  const empty = () => new Array(size * size).fill('')
  const bonus = variant === 'fleetBonus' ? { radar: 1, double: 1 } : { radar: 0, double: 0 }
  return { variant, size, phase: 'place', fleets: [null, null], placed: [false, false], turn: 0, shots: [empty(), empty()], sunk: [[], []], bonus: [{ ...bonus }, { ...bonus }], scans: [[], []], extra: 0, winner: null, last: null, moves: 0 }
}

/** The squares around a set of squares (corners too), on the board. */
export function around(cells: readonly number[], size: number): number[] {
  const out = new Set<number>()
  for (const c of cells) {
    const r = Math.floor(c / size)
    const k = c % size
    for (let dr = -1; dr <= 1; dr++) for (let dk = -1; dk <= 1; dk++) {
      const rr = r + dr
      const kk = k + dk
      if (rr >= 0 && kk >= 0 && rr < size && kk < size) out.add(rr * size + kk)
    }
  }
  for (const c of cells) out.delete(c)
  return [...out]
}

/** A ship's squares from its first square, length and direction, or null if it leaves the board. */
export function shipAt(start: number, length: number, across: boolean, size: number): number[] | null {
  const r = Math.floor(start / size)
  const c = start % size
  if (across ? c + length > size : r + length > size) return null
  return Array.from({ length }, (_, i) => (across ? start + i : start + i * size))
}

/** Whether a fleet is the variant's, in straight lines, on the board, with no ships touching. */
export function validFleet(variant: ShipVariant, ships: Fleet): boolean {
  const { size, ships: lengths } = shapeOf(variant)
  if (ships.length !== lengths.length) return false
  if ([...ships.map((s) => s.length)].sort().join() !== [...lengths].sort().join()) return false
  const taken = new Set<number>()
  for (const ship of ships) {
    const cells = [...ship].sort((a, b) => a - b)
    if (cells.some((c) => !Number.isInteger(c) || c < 0 || c >= size * size)) return false
    const across = cells.length === 1 || cells[1]! - cells[0]! === 1
    const line = shipAt(cells[0]!, cells.length, across, size)
    if (!line || line.join() !== cells.join()) return false
    for (const c of cells) if (taken.has(c)) return false
    for (const n of [...cells, ...around(cells, size)]) if (taken.has(n)) return false
    for (const c of cells) taken.add(c)
  }
  return true
}

/** A fleet placed at random, by the rules. */
export function randomFleet(variant: ShipVariant, random: () => number = Math.random): Fleet {
  const { size, ships } = shapeOf(variant)
  for (;;) {
    const fleet: Fleet = []
    const blocked = new Set<number>()
    let ok = true
    for (const length of ships) {
      let placed = false
      for (let tries = 0; tries < 200 && !placed; tries++) {
        const cells = shipAt(Math.floor(random() * size * size), length, random() < 0.5, size)
        if (!cells || cells.some((c) => blocked.has(c))) continue
        fleet.push(cells)
        for (const c of [...cells, ...around(cells, size)]) blocked.add(c)
        placed = true
      }
      if (!placed) ok = false
    }
    if (ok) return fleet
  }
}

export function legalShips(s: ShipState): ShipMove[] {
  if (s.winner !== null || s.phase !== 'fire') return []
  const free = s.shots[s.turn]!.flatMap((v, i) => (v ? [] : [i]))
  const out: ShipMove[] = free.map((cell) => ({ kind: 'fire', cell }))
  if (s.bonus[s.turn].double > 0 && s.extra === 0) out.push({ kind: 'double' })
  if (s.bonus[s.turn].radar > 0) for (let cell = 0; cell < s.size * s.size; cell++) out.push({ kind: 'radar', cell })
  return out
}

export function playShips(s: ShipState, move: ShipMove): ShipState {
  if (move.kind === 'place') {
    if (s.phase !== 'place' || s.placed[move.side] || !validFleet(s.variant, move.ships)) throw new Error('illegal')
    const fleets = [...s.fleets] as ShipState['fleets']
    const placed = [...s.placed] as [boolean, boolean]
    fleets[move.side] = move.ships
    placed[move.side] = true
    return { ...s, fleets, placed, phase: placed[0] && placed[1] ? 'fire' : 'place' }
  }
  if (s.phase !== 'fire' || s.winner !== null) throw new Error('illegal')
  const me = s.turn
  const enemy: Side = me === 0 ? 1 : 0
  const fleet = s.fleets[enemy]
  if (!fleet) throw new Error('hidden')
  const bonus = [{ ...s.bonus[0] }, { ...s.bonus[1] }] as ShipState['bonus']
  if (move.kind === 'double') {
    if (bonus[me].double < 1 || s.extra > 0) throw new Error('illegal')
    bonus[me].double--
    return { ...s, bonus, extra: 1 }
  }
  if (move.kind === 'radar') {
    if (bonus[me].radar < 1) throw new Error('illegal')
    bonus[me].radar--
    const area = [move.cell, ...around([move.cell], s.size)]
    const count = fleet.flat().filter((c) => area.includes(c)).length
    const scans = [[...s.scans[0]], [...s.scans[1]]] as ShipState['scans']
    scans[me].push({ cell: move.cell, count })
    return { ...s, bonus, scans, turn: enemy, extra: 0, last: { side: me, cell: move.cell, result: 'scan' }, moves: s.moves + 1 }
  }
  if (s.shots[me]![move.cell]) throw new Error('illegal')
  const shots = [s.shots[0].slice(), s.shots[1].slice()] as ShipState['shots']
  const sunk = [[...s.sunk[0]], [...s.sunk[1]]] as ShipState['sunk']
  const ship = fleet.find((cells) => cells.includes(move.cell))
  let result: 'm' | 'h' | 's' = 'm'
  if (!ship) shots[me][move.cell] = 'm'
  else {
    shots[me][move.cell] = 'h'
    result = 'h'
    if (ship.every((c) => shots[me][c] === 'h' || shots[me][c] === 's')) {
      result = 's'
      for (const c of ship) shots[me][c] = 's'
      for (const c of around(ship, s.size)) if (!shots[me][c]) shots[me][c] = 'a'
      sunk[me].push(ship)
    }
  }
  const next: ShipState = { ...s, shots, sunk, bonus, last: { side: me, cell: move.cell, result }, moves: s.moves + 1 }
  if (sunk[me].length === fleet.length) return { ...next, winner: me, extra: 0 }
  // A hit shoots again; a miss passes the turn, unless the double shot still holds one.
  if (result === 'm') {
    if (s.extra > 0) return { ...next, extra: s.extra - 1 }
    return { ...next, turn: enemy, extra: 0 }
  }
  return next
}

// —— The bot ——

/** How many ways the enemy's remaining ships could cover each square, given what is known. */
function heat(s: ShipState, me: Side): number[] {
  const { ships } = shapeOf(s.variant)
  const shot = s.shots[me]
  const left = [...ships]
  for (const ship of s.sunk[me]) left.splice(left.indexOf(ship.length), 1)
  const hits = shot.flatMap((v, i) => (v === 'h' ? [i] : []))
  const map = new Array(s.size * s.size).fill(0)
  for (const length of left) {
    for (let start = 0; start < s.size * s.size; start++) {
      for (const across of length === 1 ? [true] : [true, false]) {
        const cells = shipAt(start, length, across, s.size)
        if (!cells || cells.some((c) => shot[c] === 'm' || shot[c] === 's' || shot[c] === 'a')) continue
        const covers = cells.filter((c) => shot[c] === 'h').length
        const weight = hits.length ? (covers ? 1 + covers * 40 : 0.2) : 1
        for (const c of cells) if (!shot[c]) map[c] += weight
      }
    }
  }
  return map
}

export function shipsBotMove(s: ShipState, level: 'easy' | 'normal' | 'hard', random: () => number = Math.random): ShipMove {
  const me = s.turn
  const shot = s.shots[me]
  const free = shot.flatMap((v, i) => (v ? [] : [i]))
  const hasTarget = shot.some((v) => v === 'h')
  if (level !== 'easy' && s.bonus[me].double > 0 && s.extra === 0 && hasTarget) return { kind: 'double' }
  if (level === 'hard' && s.bonus[me].radar > 0 && !hasTarget && s.moves > 8) {
    const map = heat(s, me)
    const best = free.reduce((a, b) => (map[b]! > map[a]! ? b : a), free[0]!)
    return { kind: 'radar', cell: best }
  }
  if (level === 'easy' && (!hasTarget || random() < 0.5)) return { kind: 'fire', cell: free[Math.floor(random() * free.length)]! }
  const map = heat(s, me)
  let best = free[0]!
  let bestValue = -1
  for (const c of free) {
    const v = map[c]! * (level === 'hard' ? 1 : 1 + random() * 0.6) + random() * 0.01
    if (v > bestValue) {
      bestValue = v
      best = c
    }
  }
  return { kind: 'fire', cell: best }
}
