// Desktop app: hours of the day without word cards, such as the night. A span may cross
// midnight ("22-8" is from 22:00 to 8:00 the next morning).

export const QUIET_HOURS = ['off', '22-8', '23-7', '21-9', '9-18'] as const
export type QuietHours = (typeof QUIET_HOURS)[number]

export function parseQuietHours(value: QuietHours): { from: number; to: number } | null {
  if (value === 'off') return null
  const [from = 0, to = 0] = value.split('-').map(Number)
  return { from, to }
}

/** Whether a card would land inside the quiet hours at this moment (local time). */
export function inQuietHours(value: QuietHours, now = new Date()): boolean {
  const span = parseQuietHours(value)
  if (!span) return false
  const hour = now.getHours()
  return span.from < span.to ? hour >= span.from && hour < span.to : hour >= span.from || hour < span.to
}
