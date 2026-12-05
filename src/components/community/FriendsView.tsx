import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { AtSign, Check, Copy, MessageCircle, Pencil, Swords, UserPlus, UserRound, X } from '../icons'
import { Card, SectionTitle } from '../ui'
import { ChallengeModal } from './DuelsView'
import { PlayTogetherButton } from '../games/PlayWithFriends'
import { errorText, StreakFlame, UserCardModal, UserLine, WeekXp } from './People'
import { community, type FriendEntry, type PublicCard } from '../../lib/community'
import { NameError, useProfile } from '../../stores/profile'
import { toast } from '../../stores/toast'
import { relativeTime } from '../words/NotionPanel'

const USERNAME = /^[A-Za-z0-9_]{3,24}$/

export function FriendsView({ onMessage }: { onMessage: (userId: string) => void }) {
  const { t, i18n } = useTranslation()
  const [friends, setFriends] = useState<FriendEntry[] | null>(null)
  const [search, setSearch] = useState('')
  const [busy, setBusy] = useState(false)
  const [card, setCard] = useState<string | null>(null)
  const [challenge, setChallenge] = useState<PublicCard | null>(null)

  const navigate = useNavigate()
  const load = useCallback(() => community.friends().then(setFriends).catch((error) => toast(errorText(t, error), 'error')), [t])
  // Who's online follows along: the list refreshes every 20 seconds while it's on screen.
  const [, tick] = useState(0)
  useEffect(() => {
    void load()
    const timer = setInterval(() => {
      if (document.visibilityState !== 'visible') return
      void community.friends().then(setFriends).catch(() => {})
      tick((n) => n + 1)
    }, 20_000)
    const back = () => document.visibilityState === 'visible' && void load()
    document.addEventListener('visibilitychange', back)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', back)
    }
  }, [load])

  async function act(action: () => Promise<unknown>, done?: string) {
    setBusy(true)
    try {
      await action()
      if (done) toast(done, 'ok')
      await load()
    } catch (error) {
      toast(errorText(t, error), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function add() {
    const username = search.trim().replace(/^@/, '')
    if (!USERNAME.test(username)) {
      toast(t('community.errors.no_such_user'), 'error')
      return
    }
    await act(async () => {
      const result = await community.addFriend({ username })
      toast(t(result === 'accepted' ? 'friends.accepted' : result === 'already' ? 'friends.already' : 'friends.sent'), 'ok')
      setSearch('')
    })
  }

  const incoming = friends?.filter((f) => f.status === 'incoming') ?? []
  const outgoing = friends?.filter((f) => f.status === 'outgoing') ?? []
  const accepted = friends?.filter((f) => f.status === 'friend') ?? []
  const onlineCount = accepted.filter((f) => f.online).length

  return (
    <div className="flex flex-col gap-6">
      {incoming.length > 0 && (
        <section>
          <SectionTitle>{t('friends.incoming', { count: incoming.length })}</SectionTitle>
          <Card padding="p-0" className="divide-y divide-line overflow-hidden">
            {incoming.map((entry) => (
              <div key={entry.id} className="flex items-center gap-3 px-4 py-3">
                <UserLine user={entry.user} onClick={() => setCard(entry.user.id)} subtitle={entry.user.username ? `@${entry.user.username}` : undefined} />
                <button type="button" className="btn btn-primary h-9 px-3" disabled={busy} onClick={() => act(() => community.respond(entry.id, true), t('friends.accepted'))}>
                  <Check className="size-4" />
                  <span className="hidden sm:inline">{t('friends.accept')}</span>
                </button>
                <button type="button" className="btn btn-ghost h-9 px-3" disabled={busy} onClick={() => act(() => community.respond(entry.id, false))} aria-label={t('friends.decline')}>
                  <X className="size-4" />
                </button>
              </div>
            ))}
          </Card>
        </section>
      )}

      <section>
        <SectionTitle>
          {t('friends.list', { count: accepted.length })}
          {onlineCount > 0 && <span className="ml-2 text-xs font-semibold text-success">● {t('friends.onlineNow', { count: onlineCount })}</span>}
        </SectionTitle>
        {friends === null ? (
          <div className="h-32 animate-pulse rounded-card bg-surface" />
        ) : accepted.length === 0 ? (
          <Card className="py-10 text-center text-sm text-muted">{t('friends.empty')}</Card>
        ) : (
          <Card padding="p-0" className="divide-y divide-line overflow-hidden">
            {accepted.map((entry) => (
              <div key={entry.id} className="flex items-center gap-2 px-4 py-3 sm:gap-3">
                <UserLine
                  user={entry.user}
                  online={entry.online}
                  onClick={() => navigate(`/people/${entry.user.id}`)}
                  subtitle={entry.online ? t('community.online') : entry.last_seen_at ? t('person.seen', { when: relativeTime(entry.last_seen_at, i18n.language) }) : undefined}
                />
                <span className="hidden flex-col items-end gap-0.5 sm:flex">
                  <WeekXp value={entry.week_xp} />
                  <StreakFlame value={entry.streak} />
                </span>
                <PlayTogetherButton friendId={entry.user.id} compact />
                <button type="button" className="btn btn-secondary size-9 shrink-0 px-0 sm:w-auto sm:px-3" onClick={() => setChallenge(entry.user)} aria-label={t('duels.challenge')}>
                  <Swords className="size-4" />
                </button>
                <button type="button" className="btn btn-secondary size-9 shrink-0 px-0 sm:w-auto sm:px-3" onClick={() => onMessage(entry.user.id)} aria-label={t('friends.message')}>
                  <MessageCircle className="size-4" />
                </button>
              </div>
            ))}
          </Card>
        )}
      </section>

      {outgoing.length > 0 && (
        <section>
          <SectionTitle>{t('friends.outgoing', { count: outgoing.length })}</SectionTitle>
          <Card padding="p-0" className="divide-y divide-line overflow-hidden">
            {outgoing.map((entry) => (
              <div key={entry.id} className="flex items-center gap-3 px-4 py-3">
                <UserLine user={entry.user} onClick={() => setCard(entry.user.id)} subtitle={t('friends.waiting')} />
                <button type="button" className="btn btn-ghost h-9 px-3 text-sm" disabled={busy} onClick={() => act(() => community.removeFriend(entry.user.id))}>
                  {t('friends.cancel')}
                </button>
              </div>
            ))}
          </Card>
        </section>
      )}

      <Card>
        <h3 className="font-display font-semibold">{t('friends.addTitle')}</h3>
        <p className="mt-1 text-sm text-muted">{t('friends.addText')}</p>
        <form
          className="mt-4 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            void add()
          }}
        >
          <label className="relative flex-1">
            <AtSign className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle" />
            <input className="input pl-10" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t('friends.placeholder')} autoComplete="off" />
          </label>
          <button type="submit" className="btn btn-primary" disabled={busy || !search.trim()}>
            <UserPlus className="size-4" />
            <span className="hidden sm:inline">{t('friends.add')}</span>
          </button>
        </form>
      </Card>

      <UsernameCard />


      {challenge && <ChallengeModal friend={challenge} onClose={() => setChallenge(null)} />}

      <UserCardModal
        userId={card}
        onClose={() => {
          setCard(null)
          void load()
        }}
        onMessage={onMessage}
      />
    </div>
  )
}


const DAY = 86_400_000

/** When a name may change again, or null if it may change now. Staff don't wait. */
function nextChange(changedAt: string | null | undefined, days: number, staff: boolean): Date | null {
  if (!changedAt || staff) return null
  const next = new Date(new Date(changedAt).getTime() + days * DAY)
  return next > new Date() ? next : null
}

function useNameRules() {
  const { t, i18n } = useTranslation()
  const role = useProfile((s) => s.profile?.role ?? 'user')
  const staff = role === 'admin' || role === 'owner'
  const date = (value: Date | string) =>
    new Date(value).toLocaleDateString(i18n.language, { day: 'numeric', month: 'long', year: 'numeric' })
  const errorText = (err: unknown) => {
    if (!(err instanceof NameError)) return t('names.errors.unknown')
    return t(`names.errors.${err.code}`, { date: err.until ? date(err.until) : '', defaultValue: t('names.errors.unknown') })
  }
  return { staff, date, errorText }
}

/** The name everyone sees, with its rules and when it may change next. */
export function DisplayNameCard() {
  const { t } = useTranslation()
  const name = useProfile((s) => s.profile?.display_name ?? '')
  const changedAt = useProfile((s) => s.profile?.display_name_changed_at)
  const setDisplayName = useProfile((s) => s.setDisplayName)
  const { staff, date, errorText } = useNameRules()
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const locked = nextChange(changedAt, 7, staff)

  async function save() {
    const next = value.trim().replace(/\s+/g, ' ')
    if (next === name) return setEditing(false)
    if (next.length < 2 || next.length > 32) return setError(t('names.errors.name_length'))
    setBusy(true)
    setError(null)
    try {
      await setDisplayName(next)
      setEditing(false)
      toast(t('names.saved'), 'ok')
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card padding="p-4 sm:p-5">
      {editing ? (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            void save()
          }}
        >
          <h3 className="font-display font-semibold">{t('names.title')}</h3>
          <div className="mt-3 flex gap-2">
            <input className="input flex-1" value={value} maxLength={32} autoFocus onChange={(event) => setValue(event.target.value)} autoComplete="nickname" />
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {t('friends.username.save')}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setEditing(false)}>
              {t('common.cancel')}
            </button>
          </div>
          <p className={error ? 'mt-2 text-xs text-danger' : 'mt-2 text-xs text-subtle'}>{error ?? t('names.rules')}</p>
        </form>
      ) : (
        <div className="flex items-center gap-3">
          <UserRound className="size-5 shrink-0 text-accent" />
          <div className="min-w-0 flex-1">
            <div className="text-xs text-muted">{t('names.title')}</div>
            <div className="truncate font-display font-semibold">{name}</div>
            {locked && <div className="mt-0.5 text-xs text-subtle">{t('names.nextChange', { date: date(locked) })}</div>}
          </div>
          <button
            type="button"
            className="btn btn-ghost h-9 px-3"
            aria-label={t('names.edit')}
            title={locked ? t('names.nextChange', { date: date(locked) }) : t('names.edit')}
            disabled={Boolean(locked)}
            onClick={() => {
              setValue(name)
              setError(null)
              setEditing(true)
            }}
          >
            <Pencil className="size-4" />
          </button>
        </div>
      )}
    </Card>
  )
}

/** The @name friends search for. */
export function UsernameCard() {
  const { t } = useTranslation()
  const username = useProfile((s) => s.profile?.username ?? null)
  const changedAt = useProfile((s) => s.profile?.username_changed_at)
  const setUsername = useProfile((s) => s.setUsername)
  const { staff, date, errorText } = useNameRules()
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const locked = username ? nextChange(changedAt, 30, staff) : null

  if (username && !editing) {
    return (
      <Card padding="p-4" className="flex items-center gap-3">
        <AtSign className="size-5 shrink-0 text-accent" />
        <div className="min-w-0 flex-1">
          <div className="text-xs text-muted">{t('friends.username.yours')}</div>
          <div className="truncate font-display font-semibold">@{username}</div>
          {locked && <div className="mt-0.5 text-xs text-subtle">{t('names.nextChange', { date: date(locked) })}</div>}
        </div>
        <button
          type="button"
          className="btn btn-ghost h-9 px-3"
          aria-label={t('friends.username.copy')}
          onClick={() => {
            void navigator.clipboard?.writeText(`@${username}`)
            toast(t('friends.username.copied'), 'ok')
          }}
        >
          <Copy className="size-4" />
        </button>
        <button
          type="button"
          className="btn btn-ghost h-9 px-3"
          aria-label={t('friends.username.edit')}
          title={locked ? t('names.nextChange', { date: date(locked) }) : t('friends.username.edit')}
          disabled={Boolean(locked)}
          onClick={() => {
            setValue(username)
            setError(null)
            setEditing(true)
          }}
        >
          <Pencil className="size-4" />
        </button>
      </Card>
    )
  }

  async function save() {
    const next = value.trim().replace(/^@/, '')
    if (!USERNAME.test(next)) {
      setError(t('friends.username.rules'))
      return
    }
    if (next === username) return setEditing(false)
    setBusy(true)
    setError(null)
    try {
      await setUsername(next)
      setEditing(false)
      toast(t('friends.username.saved'), 'ok')
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card glow={!username} padding="p-4 sm:p-5">
      <h3 className="font-display font-semibold">{t('friends.username.title')}</h3>
      <p className="mt-1 text-sm text-muted">{t('friends.username.text')}</p>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          void save()
        }}
      >
        <label className="relative flex-1">
          <AtSign className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle" />
          <input className="input pl-10" value={value} maxLength={25} onChange={(event) => setValue(event.target.value)} placeholder="nickname" autoComplete="off" />
        </label>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {t('friends.username.save')}
        </button>
        {username && (
          <button type="button" className="btn btn-ghost" onClick={() => setEditing(false)}>
            {t('common.cancel')}
          </button>
        )}
      </form>
      <p className={error ? 'mt-2 text-xs text-danger' : 'mt-2 text-xs text-subtle'}>{error ?? t('names.usernameRules')}</p>
    </Card>
  )
}
