import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Cards, MessageCircle, ShieldAlert, Swords, Users } from '../components/icons'
import { DecksView } from '../components/community/DecksView'
import { DuelsView } from '../components/community/DuelsView'
import { FriendsView } from '../components/community/FriendsView'
import { LeagueView } from '../components/community/LeagueView'
import { ModerationView } from '../components/community/ModerationView'
import { GuestNotice } from '../components/GuestNotice'
import { Reveal, Segmented } from '../components/ui'
import { ROLE_RANK } from '../lib/admin'
import { unreadTotal, useChats } from '../lib/chats'
import { community, dmRoom, type FriendEntry } from '../lib/community'
import { PersonAvatar } from '../components/community/People'
import { cx } from '../lib/cx'
import { useViewer } from '../lib/viewer'
import { useProfile } from '../stores/profile'

/** "duels" holds duels and the weekly league together; old links to ?tab=league still land there. */
type Tab = 'friends' | 'duels' | 'decks' | 'moderation'
type Compete = 'duels' | 'league'

/**
 * Community: friends, duels and the league, shared decks (and moderation for moderators). The
 * chats have a page of their own (/chats); old links to the chat tab go there. On a wide screen the
 * sections are a column on the left, on a phone a row of chips.
 */
export function CommunityPage() {
  const { t } = useTranslation()
  const viewer = useViewer()
  const navigate = useNavigate()
  const me = useProfile((s) => s.profile?.id)
  const [params, setParams] = useSearchParams()
  const isModerator = ROLE_RANK[viewer.role] >= ROLE_RANK.moderator
  const [waiting, setWaiting] = useState({ requests: 0, online: 0 })
  const [online, setOnline] = useState<FriendEntry[] | null>(null)
  const { threads, load: loadChats } = useChats()
  const unread = unreadTotal(threads)

  const requested = params.get('tab')
  const compete: Compete = requested === 'league' || params.get('part') === 'league' ? 'league' : 'duels'
  const tab: Tab =
    requested === 'league' ? 'duels' : requested && ['friends', 'duels', 'decks'].includes(requested) ? (requested as Tab) : requested === 'moderation' && isModerator ? 'moderation' : 'friends'

  const go = useCallback((next: Tab, extra?: Record<string, string>) => setParams({ tab: next, ...extra }, { replace: true }), [setParams])
  const openDm = useCallback((userId: string) => me && navigate(`/chats?room=${encodeURIComponent(dmRoom(me, userId))}`), [navigate, me])

  // Friend requests waiting and friends online.
  useEffect(() => {
    if (viewer.isGuest) return
    const count = () =>
      community
        .friends()
        .then((list) => {
          setWaiting({ requests: list.filter((f) => f.status === 'incoming').length, online: list.filter((f) => f.online).length })
          setOnline(list.filter((f) => f.status === 'friend' && f.online))
        })
        .catch(() => {})
    void count()
    void loadChats()
    const timer = setInterval(() => document.visibilityState === 'visible' && void count(), 20_000)
    return () => clearInterval(timer)
  }, [viewer.isGuest, tab, loadChats])

  // The chat used to be a tab here.
  if (requested === 'chat') {
    const room = params.get('room')
    return <Navigate to={room ? `/chats?room=${encodeURIComponent(room)}` : '/chats'} replace />
  }
  if (viewer.isGuest) return <GuestNotice title={t('community.guestTitle')} text={t('community.guestText')} />

  const sections = [
    { value: 'friends' as const, icon: Users },
    { value: 'duels' as const, icon: Swords },
    { value: 'decks' as const, icon: Cards },
    ...(isModerator ? [{ value: 'moderation' as const, icon: ShieldAlert }] : []),
  ]
  const label = (value: Tab) => t(`community.tabs.${value === 'duels' ? 'compete' : value}`)
  const badge = (value: Tab) =>
    value === 'friends' && waiting.requests > 0 ? (
      <span className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-xs font-bold text-on-accent tabular-nums" aria-label={t('friends.incoming', { count: waiting.requests })}>
        {waiting.requests}
      </span>
    ) : value === 'friends' && waiting.online > 0 ? (
      <span className="size-2 rounded-full bg-success shadow-[0_0_8px_var(--success)]" aria-label={t('friends.onlineNow', { count: waiting.online })} />
    ) : null

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start">
      {/* The sections: a column on the left on a wide screen, chips on a phone. */}
      <Reveal>
        <nav aria-label={t('nav.community')} className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-24">
          <Link
            to="/chats"
            className="glass ring-gradient lift group flex items-center gap-3 rounded-card px-4 py-3"
          >
            <span className="bg-gradient-accent grid size-10 shrink-0 place-items-center rounded-xl text-on-accent shadow-[var(--shadow-accent)]">
              <MessageCircle className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{t('chats.title')}</span>
              <span className="block text-xs leading-snug text-muted">{unread ? t('chats.unread', { count: unread }) : t('chats.open')}</span>
            </span>
            {unread > 0 ? (
              <span className="grid h-6 min-w-6 place-items-center rounded-full bg-accent px-1.5 text-xs font-bold text-on-accent tabular-nums">{unread > 99 ? '99+' : unread}</span>
            ) : (
              <ArrowRight className="size-4 text-muted transition-transform group-hover:translate-x-0.5" />
            )}
          </Link>
          <div role="tablist" className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:gap-1 lg:overflow-visible lg:pb-0">
            {sections.map(({ value, icon: Icon }) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={tab === value}
                onClick={() => go(value)}
                className={cx(
                  'relative flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-semibold whitespace-nowrap transition-colors lg:rounded-control lg:border-transparent lg:px-3 lg:py-2.5',
                  tab === value ? 'border-accent/40 bg-accent/12 text-fg lg:bg-surface-hover' : 'border-line text-muted hover:text-fg lg:hover:bg-surface',
                )}
              >
                {tab === value && <span className="bg-gradient-accent absolute top-2.5 bottom-2.5 left-0 hidden w-[3px] rounded-full lg:block" aria-hidden="true" />}
                <Icon className={cx('size-4 lg:size-5', tab === value && 'text-accent')} />
                <span className="lg:flex-1 lg:text-left">{label(value)}</span>
                {badge(value)}
              </button>
            ))}
          </div>

          {/* Who of my friends is here right now: a tap opens the chat with them. */}
          <div className="hidden lg:block">
            <p className="type-overline mt-3 mb-2 px-1">{t('community.onlineNow')}</p>
            {online === null ? (
              <div className="h-10 animate-pulse rounded-control bg-surface" />
            ) : online.length === 0 ? (
              <p className="px-1 text-sm text-muted">{t('community.nobodyOnline')}</p>
            ) : (
              <ul className="flex flex-col gap-1">
                {online.map((f) => (
                  <li key={f.id}>
                    <button type="button" onClick={() => openDm(f.user.id)} className="flex w-full items-center gap-2.5 rounded-control px-2 py-1.5 text-left text-sm hover:bg-surface">
                      <span className="relative">
                        <PersonAvatar user={f.user} size={28} />
                        <span className="absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full bg-success ring-2 ring-[var(--bg)]" />
                      </span>
                      <span className="min-w-0 flex-1 truncate font-semibold">{f.user.display_name}</span>
                      <MessageCircle className="size-4 text-subtle" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </nav>
      </Reveal>

      <div className="flex min-w-0 flex-col gap-5">
        {tab === 'friends' && <FriendsView onMessage={openDm} />}
        {tab === 'duels' && (
          <>
            <div>
              <Segmented
                label={t('community.tabs.compete')}
                value={compete}
                onChange={(part) => go('duels', part === 'league' ? { part } : undefined)}
                options={[
                  { value: 'duels', label: t('community.tabs.duels') },
                  { value: 'league', label: t('community.tabs.league') },
                ]}
              />
            </div>
            {compete === 'duels' ? <DuelsView /> : <LeagueView onMessage={openDm} />}
          </>
        )}
        {tab === 'decks' && <DecksView />}
        {tab === 'moderation' && <ModerationView />}
      </div>
    </div>
  )
}
