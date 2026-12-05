import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Cards, MessageCircle, ShieldAlert, Swords, Users } from '../components/icons'
import { ChatView } from '../components/community/ChatView'
import { DecksView } from '../components/community/DecksView'
import { DuelsView } from '../components/community/DuelsView'
import { FriendsView } from '../components/community/FriendsView'
import { LeagueView } from '../components/community/LeagueView'
import { ModerationView } from '../components/community/ModerationView'
import { GuestNotice } from '../components/GuestNotice'
import { Reveal, Segmented } from '../components/ui'
import { ROLE_RANK } from '../lib/admin'
import { community, dmRoom } from '../lib/community'
import { cx } from '../lib/cx'
import { useViewer } from '../lib/viewer'
import { useProfile } from '../stores/profile'

/** "duels" holds duels and the weekly league together; old links to ?tab=league still land there. */
type Tab = 'chat' | 'friends' | 'duels' | 'decks' | 'moderation'
type Compete = 'duels' | 'league'

export function CommunityPage() {
  const { t } = useTranslation()
  const viewer = useViewer()
  const me = useProfile((s) => s.profile?.id)
  const [params, setParams] = useSearchParams()
  const isModerator = ROLE_RANK[viewer.role] >= ROLE_RANK.moderator
  const [waiting, setWaiting] = useState({ requests: 0, online: 0 })

  const requested = params.get('tab')
  const compete: Compete = requested === 'league' || params.get('part') === 'league' ? 'league' : 'duels'
  const tab: Tab =
    requested === 'league' ? 'duels' : requested && ['chat', 'friends', 'duels', 'decks'].includes(requested) ? (requested as Tab) : requested === 'moderation' && isModerator ? 'moderation' : 'chat'
  const room = params.get('room')

  const go = useCallback((next: Tab, extra?: Record<string, string>) => setParams({ tab: next, ...extra }, { replace: true }), [setParams])
  const openDm = useCallback((userId: string) => me && go('chat', { room: dmRoom(me, userId) }), [go, me])

  // Friend requests waiting and friends online, on the Friends tab itself.
  useEffect(() => {
    if (viewer.isGuest) return
    const count = () =>
      community
        .friends()
        .then((list) => setWaiting({ requests: list.filter((f) => f.status === 'incoming').length, online: list.filter((f) => f.online).length }))
        .catch(() => {})
    void count()
    const timer = setInterval(() => document.visibilityState === 'visible' && void count(), 60_000)
    return () => clearInterval(timer)
  }, [viewer.isGuest, tab])

  if (viewer.isGuest) return <GuestNotice title={t('community.guestTitle')} text={t('community.guestText')} />

  const tabs = [
    { value: 'chat' as const, icon: MessageCircle },
    { value: 'friends' as const, icon: Users },
    { value: 'duels' as const, icon: Swords },
    { value: 'decks' as const, icon: Cards },
    ...(isModerator ? [{ value: 'moderation' as const, icon: ShieldAlert }] : []),
  ]

  return (
    <div className="flex flex-col gap-5">
      <Reveal>
        <div role="tablist" aria-label={t('nav.community')} className="flex gap-1 overflow-x-auto rounded-control border border-line bg-surface p-1">
          {tabs.map(({ value, icon: Icon }) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              onClick={() => go(value)}
              className={cx(
                'flex flex-1 items-center justify-center gap-2 rounded-[calc(var(--radius-md)-4px)] px-3 py-2 text-sm font-semibold whitespace-nowrap transition-colors',
                tab === value ? 'bg-elevated text-fg shadow-[var(--shadow-card)]' : 'text-muted hover:text-fg',
              )}
            >
              <Icon className="hidden size-4 sm:block" />
              {t(`community.tabs.${value === 'duels' ? 'compete' : value}`)}
              {value === 'friends' && waiting.requests > 0 ? (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-xs font-bold text-on-accent tabular-nums" aria-label={t('friends.incoming', { count: waiting.requests })}>
                  {waiting.requests}
                </span>
              ) : value === 'friends' && waiting.online > 0 ? (
                <span className="size-2 rounded-full bg-success" aria-label={t('friends.onlineNow', { count: waiting.online })} />
              ) : null}
            </button>
          ))}
        </div>
      </Reveal>

      {tab === 'chat' && <ChatView initialRoom={room} />}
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
  )
}
