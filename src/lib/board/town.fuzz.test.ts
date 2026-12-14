import { describe, expect, it } from 'vitest'
import { CELLS, actorOf, newTown, playTown, townBotMove, type TownState } from './town'

function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let x = Math.imul(a ^ (a >>> 15), 1 | a)
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

describe('town fuzz', () => {
  it('bots play hundreds of games without breaking the rules', () => {
    let problems: string[] = []
    let finished = 0
    for (let seed = 1; seed <= 300; seed++) {
      const random = rng(seed)
      const level = (['easy', 'normal', 'hard'] as const)[seed % 3]!
      let s: TownState = newTown(seed % 2 ? 'townClassic' : 'townQuick', 2 + (seed % 3), random)
      for (let i = 0; i < 4000 && s.winner === null; i++) {
        const before = s
        const move = townBotMove(s, level, random)
        s = playTown(s, move, random)
        for (let p = 0; p < s.players; p++) if (!s.out[p] && s.money[p]! < 0) problems.push(`seed ${seed}: negative money`)
        CELLS.forEach((_, c) => {
          if (s.level[c]! > 0 && s.owner[c]! < 0) problems.push(`seed ${seed}: building on unowned ${c}`)
          // A building only goes away by being sold (or a bankruptcy).
          if (s.level[c]! < before.level[c]! && !s.events.some((e) => (e.kind === 'sell' && e.cell === c) || e.kind === 'bankrupt')) problems.push(`seed ${seed}: level lost on ${c} after ${move.kind}`)
        })
        if (s.auction && s.auction.bidders.length === 0) problems.push(`seed ${seed}: empty auction`)
        void actorOf(s)
      }
      if (s.winner !== null) finished++
      if (problems.length > 5) break
    }
    problems = [...new Set(problems)]
    expect(problems.slice(0, 5)).toEqual([])
    expect(finished).toBeGreaterThan(200)
    // 300 games take a few seconds, more on a busy machine running the other tests alongside.
  }, 120_000)
})
