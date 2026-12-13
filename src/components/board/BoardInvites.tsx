import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion } from 'motion/react'
import { Play, X } from '../icons'
import { BoardError, matches, type BoardInvite } from '../../lib/board/matches'
import { useAuth } from '../../stores/auth'
import { toast } from '../../stores/toast'
import { GameArt } from './GameArt'
import { BotFaces, botNames } from './BotAvatar'

/** An invite to a board game (chess, draughts, dominoes) pops up anywhere in the app. */
export function BoardInvites() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const userId = useAuth((s) => s.session?.user.id)
  const [invites, setInvites] = useState<Array<BoardInvite & { watch?: boolean }>>([])
  const [busy, setBusy] = useState(false)

  // Invites to play first, then invites to watch a friend's game.
  const load = useCallback(
    () =>
      Promise.all([matches.invites(), matches.watchList().catch(() => [] as BoardInvite[])])
        .then(([play, watch]) => setInvites([...play, ...watch.map((w) => ({ ...w, watch: true }))]))
        .catch(() => {}),
    [],
  )

  useEffect(() => {
    if (!userId) return
    void load()
    const stopPlay = matches.watchInvites(userId, () => void load())
    const stopWatch = matches.watchWatchInvites(userId, () => void load())
    const stop = () => {
      stopPlay()
      stopWatch()
    }
    const timer = setInterval(() => document.visibilityState === 'visible' && void load(), 30_000)
    return () => {
      stop()
      clearInterval(timer)
    }
  }, [userId, load])

  // Not over a game or a duel in progress.
  const busyElsewhere = pathname.startsWith('/play/') || pathname.startsWith('/duel/') || pathname.startsWith('/board/match/')
  const invite = busyElsewhere ? undefined : invites[0]

  async function respond(accept: boolean) {
    if (!invite) return
    setBusy(true)
    try {
      if (invite.watch) await matches.watchSeen(invite.id)
      else await matches.respond(invite.id, accept)
      setInvites((list) => list.filter((item) => item.id !== invite.id))
      if (accept) navigate(`/board/match/${invite.id}`)
    } catch (error) {
      toast(t(`tabletop.errors.${error instanceof BoardError ? error.code : 'unknown'}`, { defaultValue: t('errors.generic') }), 'error')
      void load()
    } finally {
      setBusy(false)
    }
  }


  return (
    <AnimatePresence>
      {invite && (
        <motion.div
          key={invite.id}
          role="alertdialog"
          aria-label={t(invite.watch ? 'tabletop.watch.inviteTitle' : 'tabletop.inviteTitle', { name: invite.host.display_name, game: t(`tabletop.games.${invite.game}.name`) })}
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-x-4 bottom-24 z-50 bg-elevated border-2 border-accent/50 shadow-[0_16px_48px_rgb(0_0_0/0.65)] mx-auto flex max-w-md flex-col gap-3 rounded-card bg-elevated p-4 lg:right-6 lg:bottom-6 lg:left-auto lg:mx-0 lg:w-96"
        >
          <div className="flex items-center gap-3">
            <GameArt game={invite.game} />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{t(invite.watch ? 'tabletop.watch.inviteTitle' : 'tabletop.inviteTitle', { name: invite.host.display_name, game: t(`tabletop.games.${invite.game}.name`) })}</p>
              <p className="flex min-w-0 items-center gap-1.5 text-xs text-muted">
                <span className="truncate">{t(`tabletop.variants.${invite.variant}.name`)}</span>
                {'bots' in invite && (invite.bots ?? 0) > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <BotFaces count={invite.bots ?? 0} level={invite.level ?? 'normal'} />
                    <span className="truncate">{botNames(invite.bots ?? 0, invite.level ?? 'normal', t).join(', ')}</span>
                  </>
                )}
              </p>
            </div>
            {invites.length > 1 && <span className="rounded-full bg-accent/15 px-2 py-0.5 text-xs font-bold text-accent">+{invites.length - 1}</span>}
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn btn-primary flex-1" disabled={busy} onClick={() => void respond(true)}>
              <Play className="size-4" />
              {invite.watch ? t('tabletop.watch.go') : t('tabletop.join')}
            </button>
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void respond(false)} aria-label={t('tabletop.decline')}>
              <X className="size-4" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
