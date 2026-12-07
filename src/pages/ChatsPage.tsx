import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ImagePlus as ImageIcon, MessageCircle, Plus, Search } from '../components/icons'
import { Modal } from '../components/Modal'
import { GuestNotice } from '../components/GuestNotice'
import { ChatView } from '../components/community/ChatView'
import { PersonAvatar } from '../components/community/People'
import { useChats, type Thread } from '../lib/chats'
import { community, dmRoom, type ChatRoom, type FriendEntry } from '../lib/community'
import { cx } from '../lib/cx'
import { formatTime } from '../lib/time'
import { useViewer } from '../lib/viewer'
import { useProfile } from '../stores/profile'

/**
 * Chats (/chats), laid out like a messenger: the conversations on the left (the public rooms, then
 * private chats, newest first, each with its last message and what's unread), the open one on the
 * right. On a phone the list and the conversation take the screen in turn. Friends online sit on
 * top of the list; "New" starts a chat with any friend.
 */
export function ChatsPage() {
  const { t } = useTranslation()
  const viewer = useViewer()
  const me = useProfile((s) => s.profile?.id) ?? ''
  const [params, setParams] = useSearchParams()
  const room = params.get('room')
  const { threads, loaded, load } = useChats()
  const [rooms, setRooms] = useState<ChatRoom[]>([])
  const [friends, setFriends] = useState<FriendEntry[]>([])
  const [query, setQuery] = useState('')
  const [picking, setPicking] = useState(false)

  useEffect(() => {
    if (viewer.isGuest) return
    void load()
    community.rooms().then(setRooms).catch(() => {})
    const friendsNow = () => community.friends().then(setFriends).catch(() => {})
    void friendsNow()
    // The list keeps itself fresh while the page is open.
    const timer = setInterval(() => {
      if (document.visibilityState !== 'visible') return
      void load()
      void friendsNow()
    }, 15_000)
    return () => clearInterval(timer)
  }, [viewer.isGuest, load])

  // What was unread in each chat when it was opened: it opens at the first new message.
  const unreadAtOpen = useRef<Record<string, number>>({})
  const open = (next: string) => {
    unreadAtOpen.current[next] = threads.find((th) => th.room === next)?.unread ?? 0
    setParams({ room: next })
  }
  const pals = friends.filter((f) => f.status === 'friend')
  const online = pals.filter((f) => f.online)
  const onlineIds = new Set(online.map((f) => f.user.id))

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return threads
    return threads.filter((th) => (th.partner?.display_name ?? t(`community.rooms.${th.room}.title`, { defaultValue: th.room })).toLowerCase().includes(q))
  }, [threads, query, t])

  if (viewer.isGuest) return <GuestNotice title={t('community.guestTitle')} text={t('community.guestText')} />

  // On a wide screen a conversation is always open; on a phone only once picked.
  const current = room ?? 'general'

  return (
    <div className="grid h-[calc(100dvh-9.875rem-env(safe-area-inset-bottom))] min-h-[22rem] w-full grid-cols-[minmax(0,1fr)] gap-4 lg:h-[calc(100dvh-8.75rem)] lg:grid-cols-[20rem_minmax(0,1fr)] xl:grid-cols-[22rem_minmax(0,1fr)]">
      <section className={cx('glass min-h-0 flex-col overflow-hidden rounded-card', room ? 'hidden lg:flex' : 'flex')} aria-label={t('chats.title')}>
        <header className="flex items-center gap-2 px-4 pt-4 pb-3">
          <h1 className="flex-1 font-display text-xl font-semibold">{t('chats.title')}</h1>
          <button type="button" className="btn btn-primary h-9 px-3 text-sm" onClick={() => setPicking(true)} disabled={pals.length === 0}>
            <Plus className="size-4" />
            {t('chats.new')}
          </button>
        </header>
        <label className="relative mx-4 mb-3 block">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle" />
          <input className="input h-10 w-full rounded-full pl-9" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('chats.search')} aria-label={t('chats.search')} />
        </label>

        {/* Friends here right now: a tap opens the chat with them. */}
        {online.length > 0 && (
          <div className="mb-2 px-4">
            <p className="type-overline mb-2">{t('community.onlineNow')}</p>
            <ul className="flex gap-3 overflow-x-auto pb-1">
              {online.map((f) => (
                <li key={f.id}>
                  <button type="button" onClick={() => open(dmRoom(me, f.user.id))} className="flex w-14 flex-col items-center gap-1" title={f.user.display_name}>
                    <span className="relative">
                      <PersonAvatar user={f.user} size={44} />
                      <span className="absolute right-0 bottom-0 size-3 rounded-full bg-success ring-2 ring-[var(--bg)]" />
                    </span>
                    <span className="w-full truncate text-center text-[0.6875rem] text-muted">{f.user.display_name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
          {!loaded && Array.from({ length: 4 }, (_, i) => <li key={i} className="mx-2 my-1.5 h-14 animate-pulse rounded-card bg-surface" />)}
          {loaded && shown.length === 0 && <li className="px-4 py-10 text-center text-sm text-muted">{t('chats.none')}</li>}
          {shown.map((thread) => (
            <ThreadRow
              key={thread.room}
              thread={thread}
              me={me}
              icon={rooms.find((r) => r.id === thread.room)?.icon}
              online={thread.partner ? onlineIds.has(thread.partner.id) : false}
              active={current === thread.room}
              onOpen={() => open(thread.room)}
            />
          ))}
        </ul>
      </section>

      <div className={cx('min-h-0', room ? 'flex' : 'hidden lg:flex')}>
        <ChatView key={current} room={current} unreadAtOpen={unreadAtOpen.current[current]} onRoom={open} onBack={room ? () => setParams({}) : undefined} className="min-h-0 w-full flex-1" />
      </div>

      <Modal open={picking} onClose={() => setPicking(false)} title={t('chats.newTitle')}>
        <ul className="flex max-h-[60vh] flex-col gap-1 overflow-y-auto">
          {pals.map((f) => (
            <li key={f.id}>
              <button
                type="button"
                onClick={() => {
                  setPicking(false)
                  open(dmRoom(me, f.user.id))
                }}
                className="flex w-full items-center gap-3 rounded-control px-3 py-2 text-left hover:bg-surface"
              >
                <span className="relative">
                  <PersonAvatar user={f.user} size={36} />
                  {f.online && <span className="absolute right-0 bottom-0 size-2.5 rounded-full bg-success ring-2 ring-[var(--elevated)]" />}
                </span>
                <span className="min-w-0 flex-1 truncate font-semibold">{f.user.display_name}</span>
                <MessageCircle className="size-4 text-muted" />
              </button>
            </li>
          ))}
        </ul>
      </Modal>
    </div>
  )
}

function ThreadRow({ thread, me, icon, online, active, onOpen }: { thread: Thread; me: string; icon?: string; online: boolean; active: boolean; onOpen: () => void }) {
  const { t, i18n } = useTranslation()
  const name = thread.partner?.display_name ?? t(`community.rooms.${thread.room}.title`, { defaultValue: thread.room })
  const last = thread.last
  const preview = !last
    ? t(thread.kind === 'dm' ? 'chats.sayHi' : 'chats.empty')
    : last.deleted
      ? t('chats.deleted')
      : last.body || (last.image ? t('chats.photo') : '')
  const mineLast = last?.user === me
  const at = last ? new Date(last.at) : null
  const today = at && at.toDateString() === new Date().toDateString()

  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        aria-current={active ? 'true' : undefined}
        className={cx('relative flex w-full items-center gap-3 rounded-card px-3 py-2.5 text-left transition-colors', active ? 'bg-accent/12' : 'hover:bg-surface')}
      >
        {active && <span className="absolute top-3 bottom-3 left-0 w-1 rounded-full bg-gradient-accent" aria-hidden="true" />}
        <span className="relative shrink-0">
          {thread.partner ? (
            <PersonAvatar user={thread.partner} size={44} />
          ) : (
            <span className="grid size-11 place-items-center rounded-full bg-gradient-to-br from-accent/35 to-accent/5 text-2xl ring-1 ring-accent/30" aria-hidden="true">
              {icon ?? '💬'}
            </span>
          )}
          {online && <span className="absolute right-0 bottom-0 size-3 rounded-full bg-success ring-2 ring-[var(--bg)]" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className={cx('min-w-0 flex-1 truncate', thread.unread ? 'font-bold text-fg' : 'font-semibold')}>{name}</span>
            {at && (
              <span className={cx('shrink-0 text-[0.6875rem] tabular-nums', thread.unread ? 'font-semibold text-accent' : 'text-subtle')}>
                {today ? formatTime(at, i18n.language) : at.toLocaleDateString(i18n.language, { day: 'numeric', month: 'short' })}
              </span>
            )}
          </span>
          <span className="flex items-center gap-2">
            <span className={cx('flex min-w-0 flex-1 items-center gap-1 truncate text-sm', thread.unread ? 'text-fg' : 'text-muted')}>
              {mineLast && <span className="shrink-0 text-subtle">{t('chats.you')}</span>}
              {last?.image && !last.body && <ImageIcon className="size-3.5 shrink-0" />}
              <span className="truncate">{preview}</span>
            </span>
            {thread.unread > 0 && (
              <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-accent px-1.5 text-[0.6875rem] font-bold text-on-accent tabular-nums">{thread.unread}</span>
            )}
          </span>
        </span>
      </button>
    </li>
  )
}
