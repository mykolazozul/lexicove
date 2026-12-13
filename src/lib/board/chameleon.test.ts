import { describe, expect, it } from 'vitest'
import { DECK, HAND_SIZE, cardOf, chameleonBotMove, legalCards, newChameleon, playChameleon, playable, type ChamState } from './chameleon'

const find = (color: string, sign: string, skip = 0) => DECK.filter((c) => c.color === color && c.sign === sign)[skip]!.id

function rig(over: Partial<ChamState>): ChamState {
  const s = newChameleon('chamClassic', 3, () => 0.42)
  return { ...s, ...over }
}

describe('chameleon', () => {
  it('deals seven each and turns up a number', () => {
    const s = newChameleon('chamClassic', 4)
    expect(DECK).toHaveLength(108)
    expect(s.hands.every((h) => h.length === HAND_SIZE)).toBe(true)
    expect(/\d/.test(cardOf(s.discard[0]!).sign)).toBe(true)
    expect(s.deck.length + s.discard.length + 4 * HAND_SIZE).toBe(108)
  })

  it('plays on colour or sign, chameleons anywhere', () => {
    const s = rig({ discard: [find('r', '5')], color: 'r', hands: [[find('r', '1'), find('b', '5'), find('b', '1'), find('w', 'W')], [find('g', '2')], [find('y', '3')]] })
    expect(legalCards(s).sort()).toEqual([find('r', '1'), find('b', '5'), find('w', 'W')].sort())
    const after = playChameleon(s, { kind: 'play', card: find('w', 'W'), color: 'g' })
    expect(after.color).toBe('g')
    expect(after.turn).toBe(1)
  })

  it('skip, turn around, take two', () => {
    const base = { discard: [find('r', '5')], color: 'r' as const, hands: [[find('r', 'S'), find('r', 'T'), find('r', '+'), find('y', '1')], [find('g', '2'), find('g', '3')], [find('y', '3'), find('y', '4')]] }
    expect(playChameleon(rig(base), { kind: 'play', card: find('r', 'S') }).turn).toBe(2)
    const turned = playChameleon(rig(base), { kind: 'play', card: find('r', 'T') })
    expect(turned.dir).toBe(-1)
    expect(turned.turn).toBe(2)
    const two = playChameleon(rig(base), { kind: 'play', card: find('r', '+') })
    expect(two.hands[1]).toHaveLength(4)
    expect(two.turn).toBe(2)
  })

  it('stacking passes the pile on, and whoever can’t takes it all', () => {
    let s = { ...newChameleon('chamStack', 3, () => 0.3) }
    s = { ...s, discard: [find('r', '5')], color: 'r', hands: [[find('r', '+'), find('y', '1')], [find('g', '+'), find('g', '3')], [find('y', '3'), find('y', '4')]] }
    s = playChameleon(s, { kind: 'play', card: find('r', '+') })
    expect(s.pending).toBe(2)
    expect(playable(s, find('g', '3'))).toBe(false)
    s = playChameleon(s, { kind: 'play', card: find('g', '+') })
    expect(s.pending).toBe(4)
    s = playChameleon(s, { kind: 'draw' })
    expect(s.hands[2]).toHaveLength(6)
    expect(s.turn).toBe(0)
  })

  it('catches a player who didn’t say "last card"', () => {
    let s = rig({ discard: [find('r', '5')], color: 'r', hands: [[find('r', '1'), find('y', '1')], [find('g', '2'), find('g', '3')], [find('y', '3')]] })
    s = playChameleon(s, { kind: 'play', card: find('r', '1') })
    expect(s.unsafe).toBe(0)
    s = playChameleon(s, { kind: 'catch' })
    expect(s.hands[0]).toHaveLength(3)
    const called = playChameleon(rig({ discard: [find('r', '5')], color: 'r', hands: [[find('r', '1'), find('y', '1')], [find('g', '2')], [find('y', '3')]] }), { kind: 'play', card: find('r', '1'), call: true })
    expect(called.unsafe).toBeNull()
  })

  it('seven swaps hands, zero passes them on', () => {
    const mk = () => ({ ...newChameleon('chamSevenZero', 3, () => 0.3), discard: [find('r', '5')], color: 'r' as const, hands: [[find('r', '7'), find('r', '0'), find('y', '1')], [find('g', '2')], [find('y', '3'), find('y', '4'), find('y', '5'), find('y', '6')]] })
    const swapped = playChameleon(mk(), { kind: 'play', card: find('r', '7'), target: 1 })
    expect(swapped.hands[0]).toEqual([find('g', '2')])
    const rotated = playChameleon(mk(), { kind: 'play', card: find('r', '0') })
    expect(rotated.hands[1]).toEqual([find('r', '7'), find('y', '1')])
  })

  it('bots finish games in every rule set without illegal moves', () => {
    for (const variant of ['chamClassic', 'chamStack', 'chamDrawUntil', 'chamSevenZero'] as const) {
      for (const level of ['easy', 'normal', 'hard'] as const) {
        let s = newChameleon(variant, 4)
        for (let i = 0; i < 3000 && s.winner === null; i++) s = playChameleon(s, chameleonBotMove(s, level))
        expect(s.winner).not.toBeNull()
        // Every card is still somewhere.
        expect(s.hands.flat().length + s.deck.length + s.discard.length).toBe(108)
      }
    }
  })
})
