import { describe, expect, it } from 'vitest'
import { CELLS, MIN_BID, actorOf, legalTown, newTown, playTown, townBotMove, type TownState } from './town'

/** A game with player 0 standing on a free plot, asked whether to buy it. */
function atPlot(players: number, cell = CELLS.findIndex((c) => c.kind === 'plot')): TownState {
  const s = newTown('townClassic', players, () => 0.5)
  return { ...s, pos: s.pos.map((x, i) => (i === 0 ? cell : x)), phase: 'buy' }
}

describe('town auction', () => {
  it('starts with the next player and ends with the one who passed', () => {
    const s = playTown(atPlot(3), { kind: 'skip' })
    expect(s.auction?.bidders).toEqual([1, 2, 0])
    expect(actorOf(s)).toBe(1)
  })

  it('nobody bids: the plot stays unsold and nobody pays', () => {
    let s = playTown(atPlot(3), { kind: 'skip' })
    const cell = s.auction!.cell
    for (let i = 0; i < 3; i++) s = playTown(s, { kind: 'fold' })
    expect(s.auction).toBeNull()
    expect(s.owner[cell]).toBe(-1)
    expect(s.money).toEqual([1500, 1500, 1500])
    expect(s.events.some((e) => e.kind === 'unsold')).toBe(true)
  })

  it('the last one in wins and pays their bid; the leader is never asked to outbid themselves', () => {
    let s = playTown(atPlot(3), { kind: 'skip' })
    const cell = s.auction!.cell
    s = playTown(s, { kind: 'bid', amount: 40 }) // player 1
    expect(actorOf(s)).toBe(2)
    s = playTown(s, { kind: 'bid', amount: 90 }) // player 2
    expect(actorOf(s)).toBe(0)
    s = playTown(s, { kind: 'fold' }) // player 0
    expect(actorOf(s)).toBe(1)
    s = playTown(s, { kind: 'fold' }) // player 1: player 2 wins
    expect(s.auction).toBeNull()
    expect(s.owner[cell]).toBe(2)
    expect(s.money[2]).toBe(1500 - 90)
    expect(s.money[1]).toBe(1500)
    // It's still player 0's turn, to end it.
    expect(s.turn).toBe(0)
    expect(s.phase).toBe('act')
  })

  it('one bidder left with no bid yet still gets the chance', () => {
    let s = playTown(atPlot(2), { kind: 'skip' })
    s = playTown(s, { kind: 'fold' }) // player 1
    expect(actorOf(s)).toBe(0)
    const cell = s.auction!.cell
    s = playTown(s, { kind: 'bid', amount: MIN_BID })
    expect(s.owner[cell]).toBe(0)
    expect(s.money[0]).toBe(1500 - MIN_BID)
  })

  it('no bid over your money, no bid under the minimum raise, no other move meanwhile', () => {
    let s = playTown(atPlot(2), { kind: 'skip' })
    s = { ...s, money: [1500, 30] }
    expect(() => playTown(s, { kind: 'bid', amount: 40 })).toThrow()
    expect(() => playTown(s, { kind: 'bid', amount: 5 })).toThrow()
    expect(() => playTown(s, { kind: 'end' })).toThrow()
    expect(legalTown(s)).toEqual([{ kind: 'bid', amount: MIN_BID }, { kind: 'fold' }])
  })

  it("players who can't afford the smallest bid aren't in it", () => {
    let s = atPlot(3)
    s = { ...s, money: [1500, 5, 1500] }
    s = playTown(s, { kind: 'skip' })
    expect(s.auction?.bidders).toEqual([2, 0])
  })

  it('a strong bot bids more to keep a rival from a whole quarter', () => {
    const plots = CELLS.map((c, i) => [c, i] as const).filter(([c]) => c.kind === 'plot')
    const group = plots[0]![0].group!
    const quarter = plots.filter(([c]) => c.group === group).map(([, i]) => i)
    const target = quarter[quarter.length - 1]!
    // Player 2 owns the rest of the quarter; bot 1 bids on the last plot.
    let s = atPlot(3, target)
    s = { ...s, owner: s.owner.map((o, i) => (quarter.includes(i) && i !== target ? 2 : o)) }
    s = playTown(s, { kind: 'skip' })
    let high = 0
    while (s.auction && actorOf(s) === 1) {
      const m = townBotMove(s, 'hard', () => 0.9)
      if (m.kind !== 'bid') break
      high = m.amount
      s = { ...playTown(s, m), auction: s.auction && { ...s.auction, bid: m.amount, leader: 2, at: 0 } }
    }
    expect(high).toBeGreaterThan(CELLS[target]!.price! * 1.1)
  })

  it('bots always finish an auction, never bidding more than they have', () => {
    for (const level of ['easy', 'normal', 'hard'] as const) {
      for (let k = 0; k < 40; k++) {
        let s = playTown(atPlot(4), { kind: 'skip' })
        let guard = 0
        while (s.auction && guard++ < 500) {
          const me = actorOf(s)
          const m = townBotMove(s, level)
          if (m.kind === 'bid') expect(m.amount).toBeLessThanOrEqual(s.money[me]!)
          s = playTown(s, m)
        }
        expect(s.auction).toBeNull()
        expect(s.money.every((x) => x >= 0)).toBe(true)
      }
    }
  })
})
