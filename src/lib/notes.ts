// The notification list (the bell in the header): notes kept on the server — a friend beat a
// record, invited to a game, sent or accepted a friend request, an achievement opened, the account
// verified. Each is read or unread; opening one marks it read. Friends coming online are only a
// passing pop-up, not kept here (they'd crowd out everything else).

import { create } from 'zustand'
import { dmRoom, type PublicCard } from './community'
import { formatScore, gameMeta, variantLabel } from './games'
import { supabase } from './supabase'
import { formatNumber } from '../components/charts'

export type Note = {
  id: number
  kind: string
  user: PublicCard | null
  data: { game?: string; variant?: string; score?: number; room?: string; id?: string }
  created_at: string
  read: boolean
  /** Where an invite to a game stands now (room_invite only). */
  status?: 'open' | 'joined' | 'playing' | 'started' | 'finished' | 'expired' | 'declined' | 'left' | 'cancelled' | 'gone' | null
}

/** Invite states in which the room can still be opened. */
const LIVE = new Set(['open', 'joined', 'playing'])

type NotesState = {
  items: Note[]
  unread: number
  loaded: boolean
  load: () => Promise<void>
  /** Marks the notes given read, or all of them. */
  markRead: (ids?: number[]) => Promise<void>
}

export const useNotes = create<NotesState>()((set, get) => ({
  items: [],
  unread: 0,
  loaded: false,
  load: async () => {
    if (!supabase) return
    const { data, error } = await supabase.rpc('my_notes', { p_limit: 40 })
    if (error || !data) return
    const result = data as { unread: number; items: Note[] }
    set({ items: result.items, unread: result.unread, loaded: true })
  },
  markRead: async (ids) => {
    const fresh = get().items.filter((n) => !n.read && (!ids || ids.includes(n.id)))
    if (!fresh.length || !supabase) return
    // At once on screen; the server follows.
    set({
      items: get().items.map((n) => (!ids || ids.includes(n.id) ? { ...n, read: true } : n)),
      unread: Math.max(0, get().unread - fresh.length),
    })
    await supabase.rpc('notes_read', { p_ids: ids ?? null })
  },
}))

/**
 * Notes that need an answer or are time-sensitive (an open invite, a friend request, a record just
 * lost) are counted on the bell; the rest (an achievement, a request accepted, being verified) only
 * light a small dot.
 */
export function isUrgent(note: Note): boolean {
  if (note.kind === 'room_invite') return !note.status || note.status === 'open' || note.status === 'playing'
  return note.kind === 'friend_request' || note.kind === 'record_beaten' || note.kind === 'town_beaten'
}

type T = (key: string, options?: Record<string, unknown>) => string

/** How a note reads, its icon and where it leads (and, when it's from someone, their chat). */
export function noteView(note: Note, t: T, me: string | null): { icon: string; text: string; to: string; chat?: string; badge?: { text: string; live: boolean } } {
  const name = note.user?.display_name ?? '?'
  const chat = note.user && me ? `/chats?room=${encodeURIComponent(dmRoom(me, note.user.id))}` : undefined
  const meta = note.data.game ? gameMeta(note.data.game) : undefined
  const game = meta ? [t(`games.items.${meta.id}.name`), variantLabel(note.data.variant ?? '', t)].filter(Boolean).join(' · ') : ''
  switch (note.kind) {
    case 'record_beaten':
      return { icon: meta?.emoji ?? '🏆', text: t('friends.beatRecord', { name, game, score: meta ? formatScore(meta, note.data.score ?? 0, t) : note.data.score }), to: meta ? `/games/${meta.id}` : '/games', chat }
    case 'town_beaten':
      // A friend's new best in Town, above mine.
      return { icon: '🏆', text: t('notes.townBeaten', { name, score: formatNumber(note.data.score ?? 0) }), to: '/board/town', chat }
    case 'room_invite': {
      // An invite no longer open leads to the game to play alone, and says why.
      const live = !note.status || LIVE.has(note.status)
      return {
        icon: '🎮',
        text: t('notes.roomInvite', { name, game }),
        to: live && note.data.room ? `/play/${note.data.room}` : meta ? `/games/${meta.id}` : '/games',
        chat,
        badge: note.status ? { text: t(`notes.invite.${note.status}`), live } : undefined,
      }
    }
    case 'friend_request':
      return { icon: '👋', text: t('notes.friendRequest', { name }), to: '/community?tab=friends' }
    case 'friend_accepted':
      return { icon: '🤝', text: t('notes.friendAccepted', { name }), to: note.user ? `/people/${note.user.id}` : '/community?tab=friends', chat }
    case 'achievement':
      return { icon: '🏅', text: t('notes.achievement', { title: t(`achievements.items.${note.data.id}.title`, { defaultValue: note.data.id ?? '' }) }), to: '/profile' }
    case 'verified':
      return { icon: '✅', text: t('profile.badge.youAreVerified'), to: '/profile' }
    default:
      return { icon: '🔔', text: t('notes.other'), to: '/' }
  }
}

/** "5 min ago", "yesterday", in the app's language. */
export function ago(iso: string, lang: string, now = Date.now()): string {
  const seconds = Math.round((Date.parse(iso) - now) / 1000)
  const format = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' })
  const abs = Math.abs(seconds)
  if (abs < 60) return format.format(0, 'second')
  if (abs < 3600) return format.format(Math.round(seconds / 60), 'minute')
  if (abs < 86_400) return format.format(Math.round(seconds / 3600), 'hour')
  if (abs < 7 * 86_400) return format.format(Math.round(seconds / 86_400), 'day')
  return new Date(iso).toLocaleDateString(lang, { day: 'numeric', month: 'short' })
}
