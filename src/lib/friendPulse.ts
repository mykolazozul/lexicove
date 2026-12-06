// Every 15 seconds, while the app is in front: which friends are online and any new notes for me
// (a friend beat my record). Shows them as toasts unless friend alerts are off in Settings.

import i18n from 'i18next'
import { gameMeta, formatScore } from './games'
import { supabase } from './supabase'
import { useSettings } from '../stores/settings'
import { toast } from '../stores/toast'

type Pulse = {
  online: Array<{ id: string; name: string }>
  notes: Array<{ kind: string; from: string; name: string | null; data: { game?: string; score?: number } }>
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
    // The first look only learns who's there already; after that, newcomers get a toast.
    if (known && alerts) {
      for (const friend of pulse.online) if (!known.has(friend.id)) toast(i18n.t('friends.cameOnline', { name: friend.name }), 'ok', '🟢')
    }
    known = now
    // Being verified is news whatever the friend alerts say.
    for (const note of pulse.notes) if (note.kind === 'verified') toast(i18n.t('profile.badge.youAreVerified'), 'reward', '✅')
    if (!alerts) return
    for (const note of pulse.notes) {
      if (note.kind !== 'record_beaten' || !note.data.game) continue
      const meta = gameMeta(note.data.game)
      if (!meta) continue
      toast(
        i18n.t('friends.beatRecord', {
          name: note.name ?? '?',
          game: i18n.t(`games.items.${meta.id}.name`),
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
  return () => {
    stopped = true
    clearInterval(timer)
    document.removeEventListener('visibilitychange', back)
  }
}
