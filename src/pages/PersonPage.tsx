import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Lock, MessageCircle, Swords, UserCheck, UserPlus } from '../components/icons'
import { AchievementTile } from '../components/AchievementTile'
import { Banner, DisplayName, TitleBadge, UserAvatar, VerifiedBadge } from '../components/cosmetics'
import { ChallengeModal } from '../components/community/DuelsView'
import { PlayTogetherButton } from '../components/games/PlayWithFriends'
import { errorText, RoleBadge } from '../components/community/People'
import { relativeTime } from '../components/words/NotionPanel'
import { Card, Reveal, SectionTitle } from '../components/ui'
import { community, dmRoom, TIER_ICONS, TIERS, type PublicProfile } from '../lib/community'
import { cx } from '../lib/cx'
import { formatScore, GAMES } from '../lib/games'
import { levelFromXp } from '../lib/progression'
import { useViewer } from '../lib/viewer'
import { useEconomy, useLook } from '../stores/economy'
import { useProfile } from '../stores/profile'
import { toast } from '../stores/toast'
import { Emoji } from '../components/Emoji'
import { EmojiText } from '../components/Emoji'
import { formatNumber } from '../components/charts'

/**
 * Someone's whole profile (/people/<id>). Anyone signed in sees the card and the numbers;
 * friends also see the achievements, game records and duels, and whether they're online.
 */
export function PersonPage() {
  const { t, i18n } = useTranslation()
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const viewer = useViewer()
  const me = useProfile((s) => s.profile?.id)
  const { achievements, loadCatalog } = useEconomy()
  const [profile, setProfile] = useState<PublicProfile | null | undefined>(undefined)
  const [busy, setBusy] = useState(false)
  const [challenge, setChallenge] = useState(false)

  const load = useCallback(
    () =>
      community
        .profile(id)
        .then((p) => setProfile(p ?? null))
        .catch(() => setProfile(null)),
    [id],
  )

  useEffect(() => {
    void loadCatalog()
    void load()
    // A friend's "online" follows them while the page is open.
    const timer = setInterval(() => document.visibilityState === 'visible' && void load(), 30_000)
    return () => clearInterval(timer)
  }, [load, loadCatalog])

  const look = useLook(profile?.user.equipped)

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

  if (profile === undefined) return <div className="h-64 animate-pulse rounded-card bg-surface" />
  if (profile === null)
    return (
      <Card className="py-12 text-center">
        <p className="text-muted">{t('person.gone')}</p>
        <Link to="/community?tab=friends" className="btn btn-secondary mt-5">
          {t('person.back')}
        </Link>
      </Card>
    )

  const user = profile.user
  const close = profile.me || profile.friendship === 'friend'
  const unlocked = new Map((profile.unlocked ?? []).map((a) => [a.id, a.at]))
  const shown = achievements.filter((a) => unlocked.has(a.id))
  const records = GAMES.filter((g) => profile.games?.[g.id] !== undefined)
  const date = (iso: string) => new Date(iso).toLocaleDateString(i18n.language, { day: 'numeric', month: 'long', year: 'numeric' })

  const stats = [
    { label: t('common.level', { level: levelFromXp(user.xp).level }), value: `${formatNumber(user.xp)} XP` },
    { label: t(`league.tiers.${TIERS[profile.league_tier]}`), value: TIER_ICONS[profile.league_tier] },
    { label: t('community.card.streak'), value: `🔥 ${profile.streak}`, hint: t('community.card.best', { count: profile.best_streak }) },
    { label: t('community.card.achievements'), value: `🏅 ${profile.achievements}` },
    { label: t('person.answers'), value: formatNumber(profile.answers) },
    ...(profile.duels ? [{ label: t('person.rating'), value: `⚔️ ${profile.duels.rating}`, hint: t('person.duelRecord', { wins: profile.duels.wins, losses: profile.duels.losses }) }] : []),
  ]

  return (
    <div className="flex flex-col gap-6">
      <Reveal>
        <button type="button" onClick={() => (history.length > 1 ? navigate(-1) : navigate('/community?tab=friends'))} className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-fg">
          <ArrowLeft className="size-4" />
          {t('person.back')}
        </button>
      </Reveal>

      <Reveal>
        <Card padding="p-0" className="overflow-hidden">
          <Banner banner={look.banner} className="h-24 sm:h-32" />
          <div className="relative z-10 -mt-10 flex flex-col gap-4 px-5 pb-5 sm:flex-row sm:items-end">
            <span className="relative self-start rounded-full bg-elevated p-1">
              <UserAvatar name={user.display_name} url={user.avatar_url} size={88} avatar={look.avatar} frame={look.frame} />
              {profile.online !== null && profile.online !== undefined && (
                <span className={cx('absolute right-1.5 bottom-1.5 size-4 rounded-full ring-3 ring-[var(--elevated)]', profile.online ? 'bg-success' : 'bg-line')} />
              )}
            </span>
            <div className="min-w-0 flex-1 sm:pb-1">
              <div className="flex flex-wrap items-center gap-2">
                <DisplayName name={user.display_name} color={look.nameColor} className="font-display text-2xl font-semibold" />
                {user.verified && <VerifiedBadge badge={user.badge} />}
                <RoleBadge role={user.role} />
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                {user.username && <span>@{user.username}</span>}
                <TitleBadge title={look.title} />
                {!profile.me && profile.online ? (
                  <span className="font-semibold text-success">{t('community.online')}</span>
                ) : !profile.me && profile.last_seen_at ? (
                  <span>{t('person.seen', { when: relativeTime(profile.last_seen_at, i18n.language) })}</span>
                ) : null}
              </div>
            </div>
            {!profile.me && (
              <div className="flex flex-wrap gap-2">
                {profile.friendship === null && (
                  <button type="button" className="btn btn-primary" disabled={busy || viewer.isGuest} onClick={() => act(() => community.addFriend({ id: user.id }), t('friends.sent'))}>
                    <UserPlus className="size-4" />
                    {t('friends.add')}
                  </button>
                )}
                {profile.friendship === 'incoming' && (
                  <button type="button" className="btn btn-primary" disabled={busy} onClick={() => act(() => community.addFriend({ id: user.id }), t('friends.accepted'))}>
                    <UserCheck className="size-4" />
                    {t('friends.accept')}
                  </button>
                )}
                {profile.friendship === 'outgoing' && (
                  <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => act(() => community.removeFriend(user.id))}>
                    {t('friends.cancel')}
                  </button>
                )}
                {profile.friendship === 'friend' && (
                  <>
                    <button type="button" className="btn btn-primary" onClick={() => me && navigate(`/chats?room=${encodeURIComponent(dmRoom(me, user.id))}`)}>
                      <MessageCircle className="size-4" />
                      {t('friends.message')}
                    </button>
                    <PlayTogetherButton friendId={user.id} />
                    <button type="button" className="btn btn-secondary" onClick={() => setChallenge(true)}>
                      <Swords className="size-4" />
                      {t('duels.challenge')}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </Card>
      </Reveal>

      <Reveal>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {stats.map((stat) => (
            <li key={stat.label} className="rounded-control border border-line bg-surface px-3 py-3" title={stat.hint}>
              <div className="font-display text-lg font-semibold tabular-nums"><EmojiText text={String(stat.value)} /></div>
              <div className="truncate text-xs text-muted">{stat.label}</div>
              {stat.hint && <div className="truncate text-xs text-subtle">{stat.hint}</div>}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-subtle">{t('profile.memberSince', { date: date(profile.created_at) })}</p>
      </Reveal>

      {close ? (
        <>
          <section>
            <SectionTitle>{t('person.achievements', { count: shown.length, total: achievements.length })}</SectionTitle>
            {shown.length === 0 ? (
              <Card className="py-8 text-center text-sm text-muted">{t('person.noAchievements')}</Card>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {shown.map((achievement) => (
                  <AchievementTile key={achievement.id} achievement={achievement} unlockedAt={unlocked.get(achievement.id)} current={null} />
                ))}
              </ul>
            )}
          </section>

          {(profile.decks?.length ?? 0) > 0 && (
            <section>
              <SectionTitle>{t('person.decks', { count: profile.decks!.length })}</SectionTitle>
              <Card padding="p-0" className="divide-y divide-line overflow-hidden">
                {profile.decks!.map((deck) => (
                  <Link key={deck.id} to={`/decks?deck=${deck.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface">
                    <span className="text-xl" aria-hidden="true"><Emoji e="🗂️" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{deck.title}</span>
                      <span className="block text-xs text-muted">
                        {t('person.deckWords', { count: deck.words })}
                        {deck.level ? ` · ${deck.level.toUpperCase()}` : ''} · <Emoji e="♥" /> {deck.likes}
                      </span>
                    </span>
                    {deck.copied && <span className="rounded-full bg-success/12 px-2 py-0.5 text-xs font-semibold text-success">{t('person.taken')}</span>}
                  </Link>
                ))}
              </Card>
            </section>
          )}

          {(profile.books?.length ?? 0) > 0 && (
            <section>
              <SectionTitle>{t('person.books', { count: profile.books!.length })}</SectionTitle>
              <Card padding="p-0" className="divide-y divide-line overflow-hidden">
                {profile.books!.map((book) => (
                  <Link key={book.token} to={`/s/${book.token}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface">
                    <span className="text-xl" aria-hidden="true"><Emoji e={book.kind === 'pdf' ? '📄' : book.kind === 'photos' ? '📷' : '📘'} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{book.title}</span>
                      <span className="block truncate text-xs text-muted">{book.author || (book.cloud ? t('person.bookCloud') : t('person.bookDevice'))}</span>
                    </span>
                  </Link>
                ))}
              </Card>
            </section>
          )}

          <section>
            <SectionTitle>{t('person.records')}</SectionTitle>
            {records.length === 0 ? (
              <Card className="py-8 text-center text-sm text-muted">{t('person.noRecords')}</Card>
            ) : (
              <Card padding="p-0" className="divide-y divide-line overflow-hidden">
                {records.map((game) => (
                  <Link key={game.id} to={`/games/${game.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface">
                    <span className="text-xl" aria-hidden="true">
                      <Emoji e={game.emoji} />
                    </span>
                    <span className="min-w-0 flex-1 truncate font-semibold">{t(`games.items.${game.id}.name`)}</span>
                    <span className="font-display font-semibold tabular-nums">{formatScore(game, profile.games![game.id]!, t)}</span>
                  </Link>
                ))}
              </Card>
            )}
          </section>
        </>
      ) : (
        <Card className="flex items-center gap-3 text-sm text-muted">
          <Lock className="size-5 shrink-0 text-subtle" />
          {t('person.friendsOnly')}
        </Card>
      )}

      {challenge && <ChallengeModal friend={user} onClose={() => setChallenge(false)} />}
    </div>
  )
}
