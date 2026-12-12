import { describe, expect, it } from 'vitest'
import { newBattleship, playShips, randomFleet, shipsBotMove, validFleet, type ShipState } from './battleship'

function seeded(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
}

function ready(variant: ShipState['variant'] = 'fleet'): ShipState {
  let s = newBattleship(variant)
  s = playShips(s, { kind: 'place', side: 0, ships: randomFleet(variant, seeded(1)) })
  return playShips(s, { kind: 'place', side: 1, ships: randomFleet(variant, seeded(2)) })
}

describe('sea battle', () => {
  it('random fleets follow the rules; touching or bent ships do not', () => {
    for (const v of ['fleet', 'fleetSmall', 'fleetBonus'] as const) for (let i = 1; i < 30; i++) expect(validFleet(v, randomFleet(v, seeded(i)))).toBe(true)
    const touching = [[0, 1, 2, 3], [11, 12, 13], [30, 31, 32], [50, 51], [54, 55], [58, 59], [70], [72], [74], [76]]
    expect(validFleet('fleet', touching)).toBe(false)
    const bent = [[0, 1, 11, 12], [30, 31, 32], [34, 35, 36], [50, 51], [54, 55], [58, 59], [70], [72], [74], [76]]
    expect(validFleet('fleet', bent)).toBe(false)
  })

  it('a hit shoots again, a miss passes, a sunk ship marks its surroundings', () => {
    let s = ready()
    const target = s.fleets[1]!.find((ship) => ship.length === 1)![0]!
    s = playShips(s, { kind: 'fire', cell: target })
    expect(s.turn).toBe(0)
    expect(s.shots[0][target]).toBe('s')
    expect(s.shots[0].filter((v) => v === 'a').length).toBeGreaterThan(0)
    const water = s.shots[0].findIndex((v, i) => !v && !s.fleets[1]!.flat().includes(i))
    s = playShips(s, { kind: 'fire', cell: water })
    expect(s.turn).toBe(1)
  })

  it('bonus: radar counts ship squares and takes the turn; double shot survives one miss', () => {
    let s = ready('fleetBonus')
    s = playShips(s, { kind: 'radar', cell: 44 })
    expect(s.scans[0][0]!.cell).toBe(44)
    expect(s.turn).toBe(1)
    s = playShips(s, { kind: 'double' })
    const water = s.shots[1].findIndex((v, i) => !v && !s.fleets[0]!.flat().includes(i))
    s = playShips(s, { kind: 'fire', cell: water })
    expect(s.turn).toBe(1)
  })

  it('bots sink a whole fleet', () => {
    for (const level of ['easy', 'normal', 'hard'] as const) {
      let s = ready('fleetBonus')
      const random = seeded(7)
      for (let i = 0; i < 400 && s.winner === null; i++) s = playShips(s, shipsBotMove(s, level, random))
      expect(s.winner).not.toBeNull()
    }
  })
})
