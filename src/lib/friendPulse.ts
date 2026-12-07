// Every 15 seconds, while the app is in front: which friends are online and any new notes for me
// (a friend beat my record). Shows them as toasts unless friend alerts are off in Settings.

import i18n from 'i18next'
import { gameMeta, formatScore, variantLabel } from './games'
import { supabase } from './supabase'
import { useChats } from './chats'
import { useNotes } from './notes'
import { useSettings } from '../stores/settings'
import { toast } from '../stores/toast'

type Pulse = {
  online: Array<{ id: string; name: string }>
  notes: Array<{ kind: string; from: string; name: string | null; data: { game?: string; variant?: string; score?: number } }>
}

/** Away for less than this and back again isn't news: no "came online" for a short break. */
export const AWAY_MS = 5 * 60_000
const SEEN_KEY = 'lexicove-friends-seen'

/**
 * The friends who have just come online after a real absence: online now, not online at the last
 * look, and not seen online for AWAY_MS before that (a dropped connection, a page reloaded or a
 * minute away doesn't count). Also gives the updated "last seen online" times.
 */
export function cameOnline(
  online: readonly string[],
  before: ReadonlySet<string>,
  lastSeen: Readonly<Record<string, number>>,
  now: number,
): { arrived: string[]; seen: Record<string, number> } {
  const arrived = online.filter((id) => !before.has(id) && now - (lastSeen[id] ?? 0) > AWAY_MS)
  const seen: Record<string, number> = {}
  // Kept for a day at most: older ones mean nothing any more.
  for (const [id, at] of Object.entries(lastSeen)) if (now - at < 86_400_000) seen[id] = at
  for (const id of online) seen[id] = now
  return { arrived, seen }
}

function readSeen(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) ?? '{}') as Record<string, number>
  } catch {
    return {}
  }
}

/** Starts the pulse; returns a stop function. */
export function startFriendPulse(): () => void {
  let known: Set<string> | null = null
  let stopped = false
  const beat = async () => {
    if (stopped || !supabase || document.visibilityState !== 'visible') return
    const { data, error } = await supabase.rpc('friend_pulse')
    if (error || !data) return
    const pulse = data as Pulse
    const alerts = useSettings.getState().friendAlerts
    const now = new Set(pulse.online.map((f) => f.id))
    // The first look only learns who's there already; after that, a friend back after a real
    // absence gets a toast. When each was last seen online is kept on the device (and shared by
    // its tabs), so a reload or a second tab doesn't announce everyone again.
    const { arrived, seen } = cameOnline([...now], known ?? now, readSeen(), Date.now())
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify(seen))
    } catch {
      // Storage full or off: only this tab's memory, then.
    }
    if (known && alerts) {
      for (const friend of pulse.online) if (arrived.includes(friend.id)) toast(i18n.t('friends.cameOnline', { name: friend.name }), 'ok', '🟢')
    }
    known = now
    // What's unread in the chats, for the menu's badge.
    void useChats.getState().load()
    // Something new for the bell's list.
    if (pulse.notes.length) void useNotes.getState().load()
    // Being verified and friend requests are news whatever the friend alerts say.
    for (const note of pulse.notes) {
      if (note.kind === 'verified') toast(i18n.t('profile.badge.youAreVerified'), 'reward', '✅', '/profile')
      if (note.kind === 'friend_request') toast(i18n.t('notes.friendRequest', { name: note.name ?? '?' }), 'ok', '👋', '/community?tab=friends')
      if (note.kind === 'friend_accepted') toast(i18n.t('notes.friendAccepted', { name: note.name ?? '?' }), 'reward', '🤝', `/people/${note.from}`)
    }
    if (!alerts) return
    for (const note of pulse.notes) {
      if (note.kind !== 'record_beaten' || !note.data.game) continue
      const meta = gameMeta(note.data.game)
      if (!meta) continue
      toast(
        i18n.t('friends.beatRecord', {
          name: note.name ?? '?',
          // The setup the record was set in, when not the usual one: "Speed round (30 sec)".
          game: [i18n.t(`games.items.${meta.id}.name`), variantLabel(note.data.variant ?? '', i18n.t.bind(i18n) as never)].filter(Boolean).join(' · '),
          score: formatScore(meta, note.data.score ?? 0, i18n.t.bind(i18n) as never),
        }),
        'reward',
        meta.emoji,
        // Tapped: straight to the game, to win the record back.
        `/games/${meta.id}`,
      )
    }
  }
  void beat()
  const timer = setInterval(() => void beat(), 15_000)
  const back = () => void beat()
  document.addEventListener('visibilitychange', back)

  // Live: a note for me (a record beaten, an invite, a friend request) or a new chat message comes
  // over the socket at once; the 15-second pulse stays as the safety net and for who's online.
  let live: ReturnType<NonNullable<typeof supabase>['channel']> | null = null
  let chatsSoon: ReturnType<typeof setTimeout> | null = null
  void supabase?.auth.getSession().then(({ data }) => {
    const uid = data.session?.user.id
    if (!uid || stopped || !supabase) return
    live = supabase
      .channel('me:' + uid)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notes', filter: 'user_id=eq.' + uid }, () => void beat())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages' }, (payload) => {
        // A burst of messages is one reload of the list.
        if ((payload.new as { user_id?: string }).user_id === uid || chatsSoon) return
        chatsSoon = setTimeout(() => {
          chatsSoon = null
          void useChats.getState().load()
        }, 600)
      })
      .subscribe()
  })
  return () => {
    stopped = true
    clearInterval(timer)
    if (chatsSoon) clearTimeout(chatsSoon)
    document.removeEventListener('visibilitychange', back)
    if (live) void supabase?.removeChannel(live)
  }
}
