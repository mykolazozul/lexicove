// A guest's answers today, kept on this device only (a guest has no account to count them in),
// so the daily goal on the home page moves for them too.

const KEY = 'lexicove-guest-today'

function todayKey(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function guestToday(): number {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as { day?: string; count?: number }
    return saved.day === todayKey() ? (saved.count ?? 0) : 0
  } catch {
    return 0
  }
}

export function countGuestAnswer(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ day: todayKey(), count: guestToday() + 1 }))
  } catch {
    // A full or blocked storage only means the goal doesn't move.
  }
}
