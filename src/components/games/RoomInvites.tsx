import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion } from 'motion/react'
import { Play, X } from '../icons'
import { PersonAvatar } from '../community/People'
import { gameMeta } from '../../lib/games'
import { RoomError, rooms, type RoomInvite } from '../../lib/rooms'
import { useAuth } from '../../stores/auth'
import { toast } from '../../stores/toast'
import { Emoji } from '../Emoji'

/** An invite to play a game together pops up anywhere in the app, the moment it's sent. */
export function RoomInvites() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const userId = useAuth((s) => s.session?.user.id)
  const [invites, setInvites] = useState<RoomInvite[]>([])
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => rooms.invites().then(setInvites).catch(() => {}), [])

  useEffect(() => {
    if (!userId) return
    void load()
    const stop = rooms.watchInvites(userId, () => void load())
    const timer = setInterval(() => document.visibilityState === 'visible' && void load(), 30_000)
    return () => {
      stop()
      clearInterval(timer)
    }
  }, [userId, load])

  // Not over a game or a duel in progress.
  const busyElsewhere = pathname.startsWith('/play/') || pathname.startsWith('/duel/')
  const invite = busyElsewhere ? undefined : invites[0]

  async function respond(accept: boolean) {
    if (!invite) return
    setBusy(true)
    try {
      await rooms.respond(invite.id, accept)
      setInvites((list) => list.filter((item) => item.id !== invite.id))
      if (accept) navigate(`/play/${invite.id}`)
    } catch (error) {
      toast(t(`rooms.errors.${error instanceof RoomError ? error.code : 'unknown'}`, { defaultValue: t('errors.generic') }), 'error')
      void load()
    } finally {
      setBusy(false)
    }
  }

  const meta = invite ? gameMeta(invite.game) : undefined

  return (
    <AnimatePresence>
      {invite && meta && (
        <motion.div
          key={invite.id}
          role="alertdialog"
          aria-label={t('rooms.inviteTitle', { name: invite.host.display_name, game: t(`games.items.${meta.id}.name`) })}
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-x-4 bottom-24 z-50 bg-elevated border-2 border-accent/50 shadow-[0_16px_48px_rgb(0_0_0/0.65)] mx-auto flex max-w-md flex-col gap-3 rounded-card bg-elevated p-4 lg:right-6 lg:bottom-6 lg:left-auto lg:mx-0 lg:w-96"
        >
          <div className="flex items-center gap-3">
            <PersonAvatar user={invite.host} size={40} />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{t('rooms.inviteTitle', { name: invite.host.display_name, game: t(`games.items.${meta.id}.name`) })}</p>
              <p className="text-xs text-muted">
                <Emoji e={meta.emoji} /> {t('rooms.subtitle', { count: invite.players })}
              </p>
            </div>
            {invites.length > 1 && <span className="rounded-full bg-accent/15 px-2 py-0.5 text-xs font-bold text-accent">+{invites.length - 1}</span>}
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn btn-primary flex-1" disabled={busy} onClick={() => void respond(true)}>
              <Play className="size-4" />
              {t('rooms.join')}
            </button>
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void respond(false)} aria-label={t('rooms.decline')}>
              <X className="size-4" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
