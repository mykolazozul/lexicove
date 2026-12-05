import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Check, Loader2, Users } from '../icons'
import { Modal } from '../Modal'
import { PersonAvatar, PersonName } from '../community/People'
import { community, type FriendEntry } from '../../lib/community'
import { cx } from '../../lib/cx'
import type { GameMeta, GameWord } from '../../lib/games'
import { pickRoomWords, RoomError, rooms } from '../../lib/rooms'
import { toast } from '../../stores/toast'

const MAX_FRIENDS = 3

/** "Play with friends": pick up to three friends, and a room opens with these words for everyone. */
export function PlayWithFriends({ meta, words }: { meta: GameMeta; words: GameWord[] }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [friends, setFriends] = useState<FriendEntry[] | null>(null)
  const [picked, setPicked] = useState<string[]>([])
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setPicked([])
    community
      .friends()
      .then((list) => setFriends(list.filter((f) => f.status === 'friend')))
      .catch(() => setFriends([]))
  }, [open])

  function toggle(id: string) {
    setPicked((list) => (list.includes(id) ? list.filter((x) => x !== id) : list.length >= MAX_FRIENDS ? list : [...list, id]))
  }

  async function create() {
    setBusy(true)
    try {
      const id = await rooms.create(meta.id, pickRoomWords(meta, words), picked)
      setOpen(false)
      navigate(`/play/${id}`)
    } catch (error) {
      toast(t(`rooms.errors.${error instanceof RoomError ? error.code : 'unknown'}`, { defaultValue: t('errors.generic') }), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button type="button" className="btn btn-secondary h-12 px-5" onClick={() => setOpen(true)}>
        <Users className="size-5" />
        {t('rooms.withFriends')}
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={t('rooms.pickTitle')}
        footer={
          <button type="button" className="btn btn-primary w-full" disabled={busy || picked.length === 0} onClick={() => void create()}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Users className="size-4" />}
            {t('rooms.invite', { count: picked.length + 1 })}
          </button>
        }
      >
        <p className="mb-3 text-sm text-muted">{t('rooms.pickText')}</p>
        {friends === null ? (
          <div className="h-32 animate-pulse rounded-card bg-surface" />
        ) : friends.length === 0 ? (
          <p className="rounded-control border border-line py-8 text-center text-sm text-muted">{t('rooms.noFriends')}</p>
        ) : (
          <ul className="flex flex-col gap-1.5" role="group" aria-label={t('rooms.pickTitle')}>
            {friends.map((entry) => {
              const on = picked.includes(entry.user.id)
              const full = !on && picked.length >= MAX_FRIENDS
              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    disabled={full}
                    onClick={() => toggle(entry.user.id)}
                    className={cx(
                      'flex w-full items-center gap-3 rounded-control border px-3 py-2.5 text-left transition-[border-color,background-color] duration-150',
                      on ? 'border-accent bg-accent/8' : 'border-line hover:bg-surface',
                      full && 'opacity-50',
                    )}
                  >
                    <span className="relative shrink-0">
                      <PersonAvatar user={entry.user} size={36} />
                      <span className={cx('absolute -right-0.5 -bottom-0.5 size-3 rounded-full ring-2 ring-[var(--elevated)]', entry.online ? 'bg-success' : 'bg-line')} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <PersonName user={entry.user} />
                      <span className="block text-xs text-muted">{entry.online ? t('community.online') : t('community.offline')}</span>
                    </span>
                    <span
                      className={cx(
                        'grid size-6 shrink-0 place-items-center rounded-full border transition-colors duration-150',
                        on ? 'border-accent bg-accent text-on-accent' : 'border-line',
                      )}
                      aria-hidden="true"
                    >
                      {on && <Check className="size-3.5" strokeWidth={3} />}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </Modal>
    </>
  )
}
