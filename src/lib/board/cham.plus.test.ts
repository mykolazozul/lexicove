import { describe, expect, it } from 'vitest'
import { cardOf, newChameleon, playChameleon, type ChamState } from './chameleon'

const find = (pred: (c: ReturnType<typeof cardOf>) => boolean) => Array.from({ length: 108 }, (_, i) => i).find((i) => pred(cardOf(i)))!

describe('chameleon take-two', () => {
  for (const variant of ['chamClassic', 'chamDrawUntil', 'chamSevenZero', 'chamStack'] as const) {
    for (const players of [2, 3]) {
      it(`${variant}, ${players} players: the next one takes two and (unless stacking) misses the turn`, () => {
        let s: ChamState = newChameleon(variant, players, () => 0.3)
        const plus = find((c) => c.sign === '+' && c.color === 'r')
        const top = find((c) => c.color === 'r' && c.sign === '5')
        // Player 0 holds the +2; the pile shows a red 5.
        const others = s.hands.map((h) => h.filter((x) => x !== plus && x !== top))
        s = { ...s, hands: others.map((h, i) => (i === 0 ? [plus, ...h] : h)), discard: [top], deck: s.deck.filter((x) => x !== plus && x !== top), color: 'r' }
        const before = s.hands[1]!.length
        s = playChameleon(s, { kind: 'play', card: plus })
        if (variant === 'chamStack') {
          expect(s.pending).toBe(2)
          expect(s.turn).toBe(1)
          s = playChameleon(s, { kind: 'draw' })
          expect(s.hands[1]!.length).toBe(before + 2)
        } else {
          expect(s.hands[1]!.length).toBe(before + 2)
          expect(s.turn).toBe(players === 2 ? 0 : 2)
        }
      })
    }
  }
})
