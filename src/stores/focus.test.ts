import { describe, expect, it } from 'vitest'
import { freeSpot, type Panel } from './focus'

const panel = (x: number, y: number, w: number, h: number): Panel => ({ kind: 'entry', x, y, w, h, on: true, z: 1 })

describe('freeSpot', () => {
  it('finds room beside the panels already there', () => {
    expect(freeSpot(6, 4, [panel(0, 0, 15, 16)])).toEqual({ x: 18, y: 0, w: 6, h: 4 })
  })

  it('tries a smaller size when the screen is nearly full', () => {
    expect(freeSpot(8, 6, [panel(0, 0, 20, 16)])).toEqual({ x: 20, y: 0, w: 4, h: 3 })
  })

  it('gives up when there is no room at all', () => {
    expect(freeSpot(4, 3, [panel(0, 0, 24, 16)])).toBeNull()
  })
})
