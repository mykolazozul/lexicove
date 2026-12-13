import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Check, Gamepad2, Loader2, Puzzle, Swords, Users, Zap } from '../icons'
import { Modal } from '../Modal'
import { PersonAvatar, PersonName } from '../community/People'
import { community, type FriendEntry } from '../../lib/community'
import { cx } from '../../lib/cx'
import { GAMES, gameMeta, loadDeckWords, playable, type GameMeta, type GameWord } from '../../lib/games'
import { pickRoomWords, ROOM_MAX, RoomError, rooms, type RoomMode } from '../../lib/rooms'
import { useLibrary } from '../../stores/library'
import { toast } from '../../stores/toast'
import { Emoji } from '../Emoji'
import { VERB_COUNTS, verbsForRoom } from '../../lib/irregularVerbs'
import { idiomsForRoom } from '../../lib/idioms'

/** The player's own words for a game when there are enough, otherwise the mixed starter deck. */
async function wordsFor(meta: GameMeta): Promise<GameWord[]> {
  const library = useLibrary.getState()
  if (!library.loaded) await library.load().catch(() => {})
  const mine = playable(meta, useLibrary.getState().words)
  if (mine.length >= meta.needs) return mine
  return playable(meta, await loadDeckWords('mix'))
}

function errorText(t: (key: string, options?: Record<string, unknown>) => string, error: unknown) {
  return t(`rooms.errors.${error instanceof RoomError ? error.code : 'unknown'}`, { defaultValue: t('errors.generic') })
}

/** Friends to pick, with who's online; `max` of them at most. */
export function FriendPicker({ picked, onChange, max, exclude = [] }: { picked: string[]; onChange: (ids: string[]) => void; max: number; exclude?: string[] }) {
  const { t } = useTranslation()
  const [friends, setFriends] = useState<FriendEntry[] | null>(null)
  useEffect(() => {
    community
      .friends()
      .then((list) => setFriends(list.filter((f) => f.status === 'friend' && !exclude.includes(f.user.id))))
      .catch(() => setFriends([]))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (friends === null) return <div className="h-32 animate-pulse rounded-card bg-surface" />
  if (friends.length === 0) return <p className="rounded-control border border-line py-8 text-center text-sm text-muted">{t('rooms.noFriends')}</p>
  return (
    <ul className="flex flex-col gap-1.5" role="group" aria-label={t('rooms.pickTitle')}>
      {friends.map((entry) => {
        const on = picked.includes(entry.user.id)
        const full = !on && picked.length >= max
        return (
          <li key={entry.id}>
            <button
              type="button"
              aria-pressed={on}
              disabled={full}
              onClick={() => onChange(on ? picked.filter((x) => x !== entry.user.id) : [...picked, entry.user.id])}
              className={cx(
                'flex w-full items-center gap-3 rounded-control border px-3 py-2.5 text-left transition-[border-color,background-color] duration-(--dur-hover)',
                on ? 'border-accent bg-accent/10' : 'border-line hover:bg-surface',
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
              <span className={cx('grid size-6 shrink-0 place-items-center rounded-full border transition-colors', on ? 'border-accent bg-accent text-on-accent' : 'border-line')} aria-hidden="true">
                {on && <Check className="size-3.5" strokeWidth={3} />}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/**
 * Setting up a game with friends: which game (when it isn't chosen yet), versus or co-op, and who.
 * Opened from a game's start screen, from a friend's row or page, or to call more people in.
 */
export function RoomSetupModal({
  open,
  onClose,
  game,
  words,
  preselect = [],
}: {
  open: boolean
  onClose: () => void
  game?: GameMeta
  words?: GameWord[]
  preselect?: string[]
}) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [chosen, setChosen] = useState<GameMeta | undefined>(game)
  const [mode, setMode] = useState<RoomMode>('versus')
  const [picked, setPicked] = useState<string[]>(preselect)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setChosen(game)
    setPicked(preselect)
    setMode('versus')
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  // Irregular verbs are played as a duel: the same verbs for everyone, the best score wins.
  const verbsDuel = chosen?.id === 'verbs' || chosen?.id === 'idioms' || chosen?.id === 'idiompairs'
  const modes: Array<{ value: RoomMode; icon: typeof Swords }> = verbsDuel ? [{ value: 'versus', icon: Swords }] : [
    { value: 'versus', icon: Swords },
    { value: 'coop', icon: Users },
    { value: 'race', icon: Zap },
    ...(chosen?.id === 'crossword' ? [{ value: 'duo' as const, icon: Puzzle }] : []),
  ]

  async function create() {
    if (!chosen) return
    setBusy(true)
    try {
      // A race is always played on translations (the speed round's words), whatever game was open.
      // Idioms too: the same phrases for everyone, the best score wins.
      if (chosen.id === 'idioms' || chosen.id === 'idiompairs') {
        const id = await rooms.create(chosen.id, idiomsForRoom('mix', Math.random), picked, 'versus')
        onClose()
        navigate(`/play/${id}`)
        return
      }
      if (chosen.id === 'verbs') {
        const id = await rooms.create('verbs', verbsForRoom(VERB_COUNTS.normal, Math.random), picked, 'versus')
        onClose()
        navigate(`/play/${id}`)
        return
      }
      const play = mode === 'race' ? gameMeta('speed')! : chosen
      const pool = words && play.id === game?.id ? words : await wordsFor(play)
      if (pool.length < Math.max(play.needs, mode === 'race' ? 4 : 0)) throw new RoomError('bad_words')
      // A shared crossword for three or more gets a bigger grid (12 words instead of 8).
      const size = mode === 'duo' && picked.length >= 2 ? 16 : undefined
      const id = await rooms.create(play.id, pickRoomWords(play, pool, size), picked, mode)
      onClose()
      navigate(`/play/${id}`)
    } catch (error) {
      toast(errorText(t, error), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={chosen ? t(`games.items.${chosen.id}.name`) : t('rooms.pickGame')}
      footer={
        <button type="button" className="btn btn-primary w-full" disabled={busy || !chosen || picked.length === 0} onClick={() => void create()}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Users className="size-4" />}
          {t('rooms.invite', { count: picked.length + 1 })}
        </button>
      }
    >
      <div className="flex flex-col gap-5">
        {!game && (
          <section>
            <p className="type-overline mb-2">{t('rooms.whichGame')}</p>
            <div role="radiogroup" aria-label={t('rooms.whichGame')} className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {GAMES.filter((g) => !g.voice && (!g.ownList || g.id === 'verbs' || g.id === 'idioms' || g.id === 'idiompairs')).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  role="radio"
                  aria-checked={chosen?.id === g.id}
                  onClick={() => {
                    setChosen(g)
                    if (mode === 'duo' && g.id !== 'crossword') setMode('versus')
                  }}
                  className={cx(
                    'lift flex flex-col items-center gap-1 rounded-control border px-1.5 py-2.5 text-center',
                    chosen?.id === g.id ? 'border-accent bg-accent/12 ring-2 ring-accent/25' : 'border-line bg-surface hover:bg-surface-hover',
                  )}
                >
                  <span className="text-2xl" aria-hidden="true">
                    <Emoji e={g.emoji} />
                  </span>
                  <span className="line-clamp-2 text-xs leading-tight font-semibold">{t(`games.items.${g.id}.name`)}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        <section>
          <p className="type-overline mb-2">{t('rooms.modeTitle')}</p>
          {/* Up to four ways to play: a 2×2 grid on a phone, one row from a tablet up. */}
          <div role="radiogroup" aria-label={t('rooms.modeTitle')} className={cx('grid grid-cols-2 gap-2', modes.length > 3 ? 'sm:grid-cols-4' : 'sm:grid-cols-3')}>
            {modes.map(({ value, icon: Icon }) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={mode === value}
                onClick={() => setMode(value)}
                className={cx(
                  'flex min-h-11 items-center justify-center gap-1.5 rounded-control border px-2 py-2 text-sm font-semibold transition-colors',
                  mode === value ? 'border-accent bg-accent/12 text-fg ring-2 ring-accent/25' : 'border-line bg-surface text-muted hover:text-fg',
                )}
              >
                <Icon className="size-4 shrink-0" />
                <span className="truncate">{t(`rooms.modes.${value}`)}</span>
              </button>
            ))}
          </div>
          <p className="type-caption mt-2">{t(`rooms.modes.${mode}Hint`)}{mode === 'duo' && ` ${t('rooms.duo.hint3')}`}</p>
        </section>

        <section>
          <p className="type-overline mb-2">{t('rooms.whoTitle', { count: ROOM_MAX - 1 })}</p>
          <FriendPicker picked={picked} onChange={setPicked} max={ROOM_MAX - 1} />
        </section>
      </div>
    </Modal>
  )
}

/** "With friends" on a game's start screen: that game, these words. */
export function PlayWithFriends({ meta, words }: { meta: GameMeta; words: GameWord[] }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="btn btn-secondary h-12 px-5" onClick={() => setOpen(true)}>
        <Users className="size-5" />
        {t('rooms.withFriends')}
      </button>
      <RoomSetupModal open={open} onClose={() => setOpen(false)} game={meta} words={words} />
    </>
  )
}

/** "Play together" next to a friend: the game is chosen in the window, the friend is already in. */
export function PlayTogetherButton({ friendId, compact = false }: { friendId: string; compact?: boolean }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        className={compact ? 'btn btn-secondary size-9 shrink-0 px-0 sm:w-auto sm:px-3' : 'btn btn-secondary'}
        onClick={() => setOpen(true)}
        aria-label={t('rooms.playTogether')}
        title={t('rooms.playTogether')}
      >
        <Gamepad2 className="size-4" />
        {!compact && t('rooms.playTogether')}
      </button>
      <RoomSetupModal open={open} onClose={() => setOpen(false)} preselect={[friendId]} />
    </>
  )
}

/** The host calls more friends into a room still waiting in the lobby. */
export function InviteMoreModal({ open, onClose, roomId, inRoom }: { open: boolean; onClose: () => void; roomId: string; inRoom: string[] }) {
  const { t } = useTranslation()
  const [picked, setPicked] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (open) setPicked([])
  }, [open])
  const room = Math.max(0, ROOM_MAX - inRoom.length)

  async function invite() {
    setBusy(true)
    try {
      await rooms.invite(roomId, picked)
      toast(t('rooms.invited', { count: picked.length }), 'ok')
      onClose()
    } catch (error) {
      toast(errorText(t, error), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('rooms.inviteMore')}
      footer={
        <button type="button" className="btn btn-primary w-full" disabled={busy || picked.length === 0} onClick={() => void invite()}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Users className="size-4" />}
          {t('rooms.sendInvites', { count: picked.length })}
        </button>
      }
    >
      <p className="type-caption mb-3">{t('rooms.roomLeft', { count: room })}</p>
      {open && <FriendPicker picked={picked} onChange={setPicked} max={room} exclude={inRoom} />}
    </Modal>
  )
}
