import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { create } from 'zustand'
import { Loader2, MessageCircle, Send, Share } from './icons'
import { Modal } from './Modal'
import { PersonAvatar } from './community/People'
import { community, dmRoom, type FriendEntry } from '../lib/community'
import { sendLink } from '../lib/reader/share'
import { useViewer } from '../lib/viewer'
import { useProfile } from '../stores/profile'
import { toast } from '../stores/toast'

type Request = { url: string; text: string }

const useShare = create<{ request: Request | null }>()(() => ({ request: null }))

/** Shares a link: into the general chat, to a friend's private chat, or out through other apps. */
export function shareLink(url: string, text: string) {
  useShare.setState({ request: { url, text } })
}

/** Mounted once in the app shell; shows whatever shareLink asks to share. */
export function ShareSheet() {
  const { t } = useTranslation()
  const viewer = useViewer()
  const me = useProfile((s) => s.profile?.id ?? '')
  const request = useShare((s) => s.request)
  const [friends, setFriends] = useState<FriendEntry[]>([])
  const [sending, setSending] = useState<string | null>(null)
  const close = () => useShare.setState({ request: null })

  useEffect(() => {
    if (!request || viewer.isGuest) return
    community
      .friends()
      .then((list) => setFriends(list.filter((f) => f.status === 'friend')))
      .catch(() => {})
  }, [request, viewer.isGuest])

  async function toRoom(room: string) {
    if (!request) return
    setSending(room)
    try {
      await community.send(room, `${request.text}\n${request.url}`)
      toast(t('share.sent'), 'ok')
      close()
    } catch {
      toast(t('errors.generic'), 'error')
    } finally {
      setSending(null)
    }
  }

  async function elsewhere() {
    if (!request) return
    const sent = await sendLink(request.url, request.text)
    if (sent === 'copied') toast(t('reader.share.copied'), 'ok')
    if (sent !== 'failed') close()
  }

  const row = 'flex w-full items-center gap-3 rounded-control px-3 py-2.5 text-left hover:bg-surface disabled:opacity-60'

  return (
    <Modal open={request !== null} onClose={close} title={t('share.title')}>
      {request && (
        <div className="flex flex-col gap-1">
          <p className="mb-2 line-clamp-2 rounded-control bg-surface px-3 py-2 text-sm text-muted">{request.text}</p>
          {!viewer.isGuest && (
            <>
              <button type="button" className={row} disabled={sending !== null} onClick={() => void toRoom('general')}>
                <span className="bg-gradient-accent grid size-9 place-items-center rounded-full text-on-accent">
                  <MessageCircle className="size-4" />
                </span>
                <span className="flex-1 font-semibold">{t('share.general')}</span>
                {sending === 'general' ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4 text-muted" />}
              </button>
              {friends.length > 0 && <p className="mt-2 px-3 text-[0.6875rem] font-semibold tracking-wide text-subtle uppercase">{t('share.friends')}</p>}
              <ul className="flex max-h-64 flex-col overflow-y-auto">
                {friends.map((f) => {
                  const room = dmRoom(me, f.user.id)
                  return (
                    <li key={f.id}>
                      <button type="button" className={row} disabled={sending !== null} onClick={() => void toRoom(room)}>
                        <PersonAvatar user={f.user} size={36} />
                        <span className="min-w-0 flex-1 truncate font-semibold">{f.user.display_name}</span>
                        {sending === room ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4 text-muted" />}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
          <button type="button" className={`${row} mt-1 border-t border-line pt-3`} onClick={() => void elsewhere()}>
            <span className="grid size-9 place-items-center rounded-full bg-surface">
              <Share className="size-4" />
            </span>
            <span className="flex-1 font-semibold">{t('share.elsewhere')}</span>
          </button>
        </div>
      )}
    </Modal>
  )
}
