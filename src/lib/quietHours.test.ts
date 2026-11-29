import { describe, expect, it } from 'vitest'
import { inQuietHours } from './quietHours'

const at = (hour: number) => new Date(2026, 10, 29, hour, 30)

describe('inQuietHours', () => {
  it('is never quiet when off', () => {
    expect(inQuietHours('off', at(3))).toBe(false)
  })

  it('handles a span across midnight', () => {
    expect(inQuietHours('22-8', at(23))).toBe(true)
    expect(inQuietHours('22-8', at(2))).toBe(true)
    expect(inQuietHours('22-8', at(7))).toBe(true)
    expect(inQuietHours('22-8', at(8))).toBe(false)
    expect(inQuietHours('22-8', at(15))).toBe(false)
    expect(inQuietHours('22-8', at(21))).toBe(false)
  })

  it('handles a span inside one day', () => {
    expect(inQuietHours('9-18', at(9))).toBe(true)
    expect(inQuietHours('9-18', at(17))).toBe(true)
    expect(inQuietHours('9-18', at(18))).toBe(false)
    expect(inQuietHours('9-18', at(8))).toBe(false)
  })
})
