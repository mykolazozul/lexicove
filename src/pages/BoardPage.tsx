import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Bot, Loader2, Play, RotateCcw, Users } from '../components/icons'
import { BoardPlay, type Seat } from '../components/board/BoardPlay'
import { GameArt } from '../components/board/GameArt'
import { TownLeaderboard } from '../components/board/TownLeaderboard'
import { BoardLeaderboard } from '../components/board/BoardLeaderboard'
import { FriendPicker } from '../components/games/PlayWithFriends'
import { Card, Segmented, Switch } from '../components/ui'
import { cx } from '../lib/cx'
import { BoardError, matches } from '../lib/board/matches'
import { BOARD_GAMES, CLOCKS, HAS_CLOCK, HAS_COOP, MANY_PLAYERS, TWO_SIDES, endBy, newSession, seatsFor, slotToMove, VARIANTS, type BoardGame, type Level, type Opponent, type Session, type Variant } from '../lib/board/session'
import { useAuth } from '../stores/auth'
import { toast } from '../stores/toast'
import { botPersona } from '../lib/board/bots'
import { useViewer } from '../lib/viewer'
import { openGame, readSaved, rememberLocal, savedKey, setOpenGame, type Saved } from '../lib/board/local'
import { deleteCloud, deviceId, loadCloud, saveCloud, watchCloud } from '../lib/board/cloud'

/**
 * A board game (/board/chess, /board/checkers, /board/dominoes): pick the rules, who to play
 * with (the bot, a friend on this device, a friend online, or a friend and you against the bot),
 * the bot's strength and the clock; then play. A game on this device is kept, to go on with later.
 */
export function BoardPage() {
  const { t } = useTranslation()
  const { game: param = 'chess' } = useParams()
  const game = (BOARD_GAMES as string[]).includes(param) ? (param as BoardGame) : 'chess'
  const navigate = useNavigate()
  const viewer = useViewer()
  const myId = useAuth((s) => s.session?.user.id ?? null)
  const [variant, setVariant] = useState<Variant>(VARIANTS[game][0]!)
  const [opponent, setOpponent] = useState<Opponent>('bot')
  const [level, setLevel] = useState<Level>('normal')
  const [clock, setClock] = useState(0)
  const [color, setColor] = useState<'w' | 'b' | 'random'>('w')
  const [players, setPlayers] = useState(2)
  const [pairs, setPairs] = useState(false)
  const [teamBot, setTeamBot] = useState(false)
  const [friends, setFriends] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  // A game that was open when the page reloaded (a new version of the site, a refresh) opens
  // straight away where it stopped, instead of the setup with a "Continue" button.
  const [playing, setPlaying] = useState<Saved | null>(() => (openGame() === game ? readSaved(game) : null))
  const [saved, setSaved] = useState<Saved | null>(() => readSaved(game))

  // Another game picked (from one board game's page to another's): start that one's setup afresh.
  // Not on the first render, which already opened the right game (a reload keeps it going).
  const shownGame = useRef(game)
  useEffect(() => {
    if (shownGame.current === game) return
    shownGame.current = game
    setVariant(VARIANTS[game][0]!)
    setClock(0)
    setOpponent((o) => (o === 'coop' && !HAS_COOP[game] ? 'bot' : o))
    setSaved(readSaved(game))
    setPlaying(openGame() === game ? readSaved(game) : null)
  }, [game])

  // A game on this device is kept as it goes, and forgotten once it ends; one nobody has moved in
  // yet (only started, or only the bot's first move) isn't kept at all.
  useEffect(() => {
    if (!playing || playing.touched === false) return
    if (playing.session.end) {
      localStorage.removeItem(savedKey(game))
      rememberLocal(playing)
    }
    else localStorage.setItem(savedKey(game), JSON.stringify({ ...playing, savedAt: Date.now() }))
  }, [playing, game])

  // The same game in the account, so it goes on on another device; finished, it's forgotten there too.
  useEffect(() => {
    if (!playing || !myId || playing.touched === false) return
    if (playing.session.end) {
      void deleteCloud(game).catch(() => {})
      return
    }
    const id = window.setTimeout(() => void saveCloud(myId, game, { ...playing, savedAt: Date.now() }).catch(() => {}), 800)
    return () => window.clearTimeout(id)
  }, [playing, game, myId])

  // A newer copy from another device: offered here as the game to continue.
  useEffect(() => {
    if (!myId) return
    let off = false
    void loadCloud(game)
      .then((cloud) => {
        if (off || !cloud || cloud.device === deviceId() || cloud.state.session.end) return
        const local = readSaved(game)
        if (local && (local.savedAt ?? 0) >= (cloud.state.savedAt ?? 0)) return
        setSaved(cloud.state)
        setPlaying((now) => (now && (now.savedAt ?? 0) < (cloud.state.savedAt ?? 0) ? null : now))
      })
      .catch(() => {})
    return () => {
      off = true
    }
  }, [game, myId])

  // Picked up on another device while open here: this one steps back.
  useEffect(() => {
    if (!myId || !playing || playing.session.end) return
    return watchCloud(myId, game, (cloud) => {
      setPlaying(null)
      setSaved(cloud.state)
      toast(t('tabletop.elsewhere'), 'ok', '📱')
    })
  }, [myId, game, playing !== null && !playing.session.end]) // eslint-disable-line react-hooks/exhaustive-deps
  // Which game is open in this tab, so a reload comes back into it (cleared on leaving it).
  useEffect(() => {
    if (!playing || playing.session.end) return
    setOpenGame(game)
    return () => setOpenGame(null)
  }, [playing !== null && !playing.session.end, game]) // eslint-disable-line react-hooks/exhaustive-deps

  const online = opponent === 'friend' || opponent === 'coop'
  const needFriends = online ? (MANY_PLAYERS(game) && opponent === 'friend' ? Math.max(1, (pairs ? 4 : players) - 1) : 1) : 0
  const usesBot = opponent === 'bot' || opponent === 'coop' || (MANY_PLAYERS(game) && opponent === 'friend' && friends.length < (pairs ? 3 : players - 1))

  const opponents: Array<{ value: Opponent; label: string }> = [
    { value: 'bot', label: t('tabletop.setup.vsBot') },
    { value: 'local', label: t('tabletop.setup.local') },
    ...(viewer.isGuest ? [] : [
      { value: 'friend' as Opponent, label: t('tabletop.setup.friend') },
      ...(HAS_COOP[game] ? [{ value: 'coop' as Opponent, label: t('tabletop.setup.coop') }] : []),
    ]),
  ]
  // The side names in the colour choice: white and black, X and O, or who fires first.
  const sideLabels: [string, string] =
    game === 'tictactoe' ? ['✕', '◯'] : game === 'battleship' || game === 'billiards' ? [t('tabletop.setup.first'), t('tabletop.setup.second')] : [t('tabletop.white'), t('tabletop.black')]

  function seatNames(s: Session): Seat[] {
    let bot = 0
    let local = 1
    return s.slots.map((slot) => {
      if (slot.kind === 'bot') {
        const p = botPersona(s.level, bot++, s.slots.filter((x) => x.kind === 'bot').length)
        return { name: t('tabletop.botPersona', { name: p.name }), bot: true, botId: p.id }
      }
      if (slot.kind === 'local') return { name: t('tabletop.playerN', { n: ++local }) }
      return { name: viewer.isGuest ? t('tabletop.you') : viewer.name, avatarUrl: viewer.avatarUrl }
    })
  }

  async function start() {
    const seating = seatsFor(game, opponent, { friends, players, pairs, me: myId, teamBot })
    let sides = seating.sides
    // Chess and draughts: the colour I asked for (the other side moves first if I'm black).
    if (TWO_SIDES(game)) {
      const black = color === 'b' || (color === 'random' && Math.random() < 0.5)
      if (black) sides = [sides[1]!, sides[0]!]
    }
    const pick = HAS_CLOCK[game] ? (CLOCKS[clock] ?? null) : null
    const session = newSession({ game, variant, level, slots: seating.slots, sides, clock: pick, pairs: pairs || opponent === 'coop' })
    if (!online) {
      setPlaying({ session, seats: seatNames(session), touched: false })
      return
    }
    if (!myId) return
    setBusy(true)
    try {
      // Online, every seat is named by its account: "me" means something else on each screen.
      const absolute: Session = { ...session, slots: session.slots.map((slot) => (slot.kind === 'me' ? { kind: 'user', userId: myId } : slot)) }
      const id = await matches.create(absolute, myId, slotToMove(absolute))
      navigate(`/board/match/${id}`)
    } catch (error) {
      toast(t(`tabletop.errors.${error instanceof BoardError ? error.code : 'unknown'}`, { defaultValue: t('errors.generic') }), 'error')
    } finally {
      setBusy(false)
    }
  }

  const title = `${t(`tabletop.games.${game}.name`)} · ${t(`tabletop.variants.${(playing?.session.variant ?? variant) as string}.name`)}`

  if (playing) {
    const s = playing.session
    const controls = s.slots.map((_, i) => i)
    const bots = s.slots.flatMap((slot, i) => (slot.kind === 'bot' ? [i] : []))
    // Friends sharing this device: nobody is "me", the end names the winner instead.
    const hotSeat = s.slots.some((x) => x.kind === 'local')
    const me = hotSeat ? [] : s.slots.flatMap((slot, i) => (slot.kind === 'me' ? [i] : []))
    return (
      <BoardPlay
        session={s}
        seats={playing.seats}
        controls={controls}
        bots={bots}
        me={me}
        title={title}
        onChange={(next) => setPlaying({ ...playing, session: next, touched: playing.touched !== false || !bots.includes(slotToMove(s)) })}
        rewardable={!hotSeat && me.length === 1 && bots.length > 0}
        onResign={() => setPlaying({ ...playing, session: { ...s, end: endBy(s, hotSeat ? slotToMove(s) : (me[0] ?? 0), 'resigned') } })}
        onAgain={() => {
          const again = newSession({ game: s.game, variant: s.variant, level: s.level, slots: s.slots, sides: s.sides, clock: s.clock ? { base: s.clock.base / 60_000, inc: s.clock.inc / 1000 } : null, pairs: game === 'dominoes' && (s.g as { pairs?: boolean }).pairs })
          setPlaying({ ...playing, session: again, touched: false })
        }}
      />
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <Link to="/games?tab=board" className="inline-flex items-center gap-1.5 self-start text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" />
        {t('tabletop.allGames')}
      </Link>
      <Card className="flex items-center gap-4">
        <GameArt game={game} />
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold">{t(`tabletop.games.${game}.name`)}</h1>
          <p className="text-sm text-muted">{t(`tabletop.games.${game}.about`)}</p>
        </div>
      </Card>

      {saved && !saved.session.end && (
        <Card className="flex flex-wrap items-center gap-3">
          <RotateCcw className="size-5 text-accent" />
          <p className="min-w-0 flex-1 text-sm">{t('tabletop.setup.resume', { rules: t(`tabletop.variants.${saved.session.variant}.name`) })}</p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              // The clock stood still while it was put away; this device takes the game over at once.
              const clock = saved.session.clock
              const next: Saved = { ...saved, session: clock && clock.at !== null ? { ...saved.session, clock: { ...clock, at: Date.now() } } : saved.session, savedAt: Date.now() }
              setPlaying(next)
              if (myId) void saveCloud(myId, game, next).catch(() => {})
            }}
          >
            {t('tabletop.setup.resumeButton')}
          </button>
        </Card>
      )}

      <Card className="flex flex-col gap-5">
        <section>
          <h2 className="mb-2 text-sm font-semibold">{t('tabletop.setup.rules')}</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {VARIANTS[game].map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={variant === v}
                onClick={() => setVariant(v)}
                className={cx('flex flex-col gap-1 rounded-control border p-3 text-left transition-colors', variant === v ? 'border-accent bg-accent/10' : 'border-line hover:bg-surface')}
              >
                <span className="font-semibold">{t(`tabletop.variants.${v}.name`)}</span>
                <span className="text-xs text-muted">{t(`tabletop.variants.${v}.short`)}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold">{t('tabletop.setup.opponent')}</h2>
          <div className="flex flex-wrap gap-1.5">
            {opponents.map((o) => (
              <button key={o.value} type="button" aria-pressed={opponent === o.value} onClick={() => setOpponent(o.value)} className={cx('inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm', opponent === o.value ? 'border-accent bg-accent/12 text-fg' : 'border-line bg-surface text-muted hover:text-fg')}>
                {o.value === 'bot' ? <Bot className="size-4" /> : <Users className="size-4" />}
                {o.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted">{t(`tabletop.setup.${opponent}Hint${game === 'dominoes' ? 'Domino' : game === 'town' ? 'Town' : game === 'chameleon' ? 'Cham' : ''}`)}</p>
          {viewer.isGuest && (
            <p className="text-xs text-muted">
              {t('tabletop.setup.guestOnline')}{' '}
              <Link to="/welcome?mode=signup" className="font-semibold text-accent hover:underline">{t('guestGate.signIn')}</Link>
            </p>
          )}
        </section>

        {MANY_PLAYERS(game) && (
          <section className="flex flex-wrap items-center gap-4">
            <div className="flex flex-col gap-2">
              <h2 className="text-sm font-semibold">{t('tabletop.setup.players')}</h2>
              <Segmented
                label={t('tabletop.setup.players')}
                value={String(pairs || opponent === 'coop' ? 4 : players)}
                onChange={(v) => {
                  setPlayers(Number(v))
                  if (Number(v) !== 4) setPairs(false)
                }}
                options={['2', '3', '4'].map((v) => ({ value: v, label: v }))}
              />
            </div>
            {game === 'dominoes' && (players === 4 || opponent === 'coop') && (
              <button type="button" aria-pressed={pairs || opponent === 'coop'} disabled={opponent === 'coop'} onClick={() => setPairs((p) => !p)} className={cx('mt-6 rounded-full border px-3 py-1.5 text-sm', pairs || opponent === 'coop' ? 'border-accent bg-accent/12' : 'border-line bg-surface text-muted')}>
                {t('tabletop.setup.pairs')}
              </button>
            )}
          </section>
        )}

        {opponent === 'coop' && TWO_SIDES(game) && (
          <section className="flex items-start justify-between gap-4 rounded-control border border-line p-3">
            <span>
              <span className="block text-sm font-semibold">{t('tabletop.setup.teamBot')}</span>
              <span className="block text-xs text-muted">{t('tabletop.setup.teamBotHint')}</span>
            </span>
            <Switch checked={teamBot} onChange={setTeamBot} label={t('tabletop.setup.teamBot')} />
          </section>
        )}

        {TWO_SIDES(game) && opponent !== 'local' && (
          <section className="flex flex-col gap-2">
            <h2 className="text-sm font-semibold">{t('tabletop.setup.color')}</h2>
            <Segmented
              label={t('tabletop.setup.color')}
              value={color}
              onChange={setColor}
              options={[
                { value: 'w', label: sideLabels[0] },
                { value: 'b', label: sideLabels[1] },
                { value: 'random', label: t('tabletop.setup.random') },
              ]}
            />
          </section>
        )}

        {usesBot && (
          <section className="flex flex-col gap-2">
            <h2 className="text-sm font-semibold">{t('tabletop.setup.level')}</h2>
            <Segmented label={t('tabletop.setup.level')} value={level} onChange={setLevel} options={(['easy', 'normal', 'hard'] as Level[]).map((v) => ({ value: v, label: t(`tabletop.levels.${v}`) }))} />
          </section>
        )}

        {HAS_CLOCK[game] && <section className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold">{t('tabletop.setup.clock')}</h2>
          <div className="flex flex-wrap gap-1.5">
            {CLOCKS.map((c, i) => (
              <button key={i} type="button" aria-pressed={clock === i} onClick={() => setClock(i)} className={cx('rounded-full border px-3 py-1.5 text-sm tabular-nums', clock === i ? 'border-accent bg-accent/12 text-fg' : 'border-line bg-surface text-muted hover:text-fg')}>
                {c ? (c.inc ? t('tabletop.setup.clockInc', { min: c.base, sec: c.inc }) : t('tabletop.setup.clockMin', { min: c.base })) : t('tabletop.setup.noClock')}
              </button>
            ))}
          </div>
        </section>}

        {online && (
          <section className="flex flex-col gap-2">
            <h2 className="text-sm font-semibold">{t('tabletop.setup.pickFriends', { count: needFriends })}</h2>
            <FriendPicker picked={friends} onChange={setFriends} max={needFriends} />
          </section>
        )}

        <button type="button" className="btn btn-primary self-start" disabled={busy || (online && friends.length < 1)} onClick={() => void start()}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
          {online ? t('tabletop.setup.invite') : t('tabletop.setup.start')}
        </button>
      </Card>

      {/* Town's richest games, among friends or everyone. */}
      {game === 'town' && !viewer.isGuest && <TownLeaderboard />}
      {game !== 'town' && !viewer.isGuest && <BoardLeaderboard game={game} />}
    </div>
  )
}

