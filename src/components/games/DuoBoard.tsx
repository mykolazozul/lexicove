import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Eye, Type, Users, X } from '../icons'
import { Modal } from '../Modal'
import { PersonAvatar } from '../community/People'
import { Crossword } from './Crossword'
import { cx } from '../../lib/cx'
import { buildCrossword, type CrosswordEntry } from '../../lib/games'
import { RoomError, rooms, seeded, type DuoAsk, type Room } from '../../lib/rooms'
import { toast } from '../../stores/toast'

const key = (row: number, col: number) => `${row},${col}`
const entryKey = (entry: CrosswordEntry) => `${entry.number}-${entry.dir}`

/** Each player's colour in the grid, in the room's order. */
export const DUO_COLORS = ['var(--accent)', '#22c55e', '#f59e0b', '#ec4899', '#06b6d4', '#ef4444']

/**
 * Puzzle for two: the room's crossword, built from the same seed on every screen. Clues are dealt
 * out in turn, so each player reads only theirs; letters anyone types show up for all at once,
 * coloured by who typed them. A clue I can't read I can ask its holder about.
 */
export function DuoBoard({ room }: { room: Room }) {
  const { t } = useTranslation()
  const big = room.words.length >= 12
  const puzzle = useMemo(
    () => buildCrossword(room.words.map((w) => ({ word: w.word, clue: w.translation })), big ? 12 : 8, seeded(room.id)),
    [room.id, room.words, big],
  )
  const [values, setValues] = useState<Record<string, string>>({})
  const [by, setBy] = useState<Record<string, string>>({})
  const [asks, setAsks] = useState<DuoAsk[]>([])
  const [asking, setAsking] = useState<CrosswordEntry | null>(null)
  const pending = useRef(new Map<string, string>())

  const players = useMemo(() => room.players.filter((p) => p.state === 'joined'), [room.players])
  const colorOf = useCallback((id: string) => DUO_COLORS[Math.max(0, players.findIndex((p) => p.user.id === id)) % DUO_COLORS.length]!, [players])
  const nameOf = useCallback((id: string) => players.find((p) => p.user.id === id)?.user.display_name ?? '', [players])

  const load = useCallback(async () => {
    try {
      const server = await rooms.duoCells(room.id)
      // Letters I've just typed win over an older copy from the server until it catches up.
      for (const [cell, letter] of pending.current) {
        if ((server.values[cell] ?? '') === letter) pending.current.delete(cell)
        else if (letter) {
          server.values[cell] = letter
          server.by[cell] = room.me
        } else delete server.values[cell]
      }
      setValues(server.values)
      setBy(server.by)
    } catch {
      // The next change tries again.
    }
  }, [room.id, room.me])

  // Answers to my questions arrive here, and questions for me.
  const known = useRef(new Map<number, DuoAsk['status']>())
  // Each change I make is nudged to the others over the socket, so their screens follow at once.
  const nudgeCells = useRef<() => void>(() => {})
  const nudgeAsks = useRef<() => void>(() => {})

  const loadAsks = useCallback(async () => {
    try {
      const list = await rooms.duoAsks(room.id)
      for (const ask of list) {
        const before = known.current.get(ask.id)
        if (before === 'open' && ask.status !== 'open' && ask.from_user === room.me) {
          const name = nameOf(ask.to_user)
          if (ask.status === 'no') toast(t('rooms.duo.declined', { name }), 'error')
          else toast(t(ask.kind === 'clue' ? 'rooms.duo.shown' : 'rooms.duo.lettered', { name }), 'ok')
        }
        known.current.set(ask.id, ask.status)
      }
      setAsks(list)
    } catch {
      // The next change tries again.
    }
  }, [room.id, room.me, nameOf, t])

  // The answers go to the server once, so it can tell when the grid is done.
  useEffect(() => {
    if (!puzzle) return
    const answers: Record<string, string> = {}
    for (const entry of puzzle.entries) {
      for (let i = 0; i < entry.word.length; i++) {
        answers[entry.dir === 'across' ? key(entry.row, entry.col + i) : key(entry.row + i, entry.col)] = entry.word[i]!
      }
    }
    void rooms.duoLayout(room.id, answers).catch(() => {})
  }, [puzzle, room.id])

  useEffect(() => {
    void load()
    void loadAsks()
    const cells = rooms.watchCells(room.id, () => void load())
    const asksFeed = rooms.watchAsks(room.id, () => void loadAsks())
    nudgeCells.current = cells.nudge
    nudgeAsks.current = asksFeed.nudge
    const safety = setInterval(() => {
      if (document.visibilityState !== 'visible') return
      void load()
      void loadAsks()
    }, 4000)
    return () => {
      cells.stop()
      asksFeed.stop()
      clearInterval(safety)
    }
  }, [room.id, load, loadAsks])

  // Clues are dealt round the table in number order: player 0 gets the 1st, 3rd…, player 1 the 2nd, 4th…
  const order = useMemo(
    () => [...(puzzle?.entries ?? [])].sort((a, b) => a.number - b.number || (a.dir === 'across' ? -1 : 1)),
    [puzzle],
  )
  const ownerOf = useCallback((entry: CrosswordEntry) => players[order.indexOf(entry) % Math.max(players.length, 1)], [players, order])
  const holder = useCallback(
    (entry: CrosswordEntry): string | null => {
      const owner = ownerOf(entry)
      return !owner || owner.user.id === room.me ? null : owner.user.display_name
    },
    [ownerOf, room.me],
  )
  const shownToMe = useMemo(
    () => new Set(asks.filter((a) => a.from_user === room.me && a.kind === 'clue' && a.status === 'yes').map((a) => a.entry)),
    [asks, room.me],
  )
  const revealed = useCallback((entry: CrosswordEntry) => shownToMe.has(entryKey(entry)), [shownToMe])

  function onLetter(cell: string, letter: string) {
    pending.current.set(cell, letter)
    setValues((v) => {
      const next = { ...v }
      if (letter) next[cell] = letter
      else delete next[cell]
      return next
    })
    setBy((b) => ({ ...b, [cell]: room.me }))
    rooms.duoType(room.id, cell, letter).then(() => nudgeCells.current(), () => {
      pending.current.delete(cell)
      toast(t('errors.generic'), 'error')
      void load()
    })
  }

  async function ask(kind: DuoAsk['kind']) {
    if (!asking) return
    const owner = ownerOf(asking)
    setAsking(null)
    if (!owner) return
    try {
      const id = await rooms.duoAsk(room.id, owner.user.id, entryKey(asking), key(asking.row, asking.col), kind)
      known.current.set(id, 'open')
      nudgeAsks.current()
      toast(t('rooms.duo.sent', { name: owner.user.display_name }), 'ok')
      void loadAsks()
    } catch (error) {
      toast(t(error instanceof RoomError && error.code === 'too_fast' ? 'rooms.duo.waitAnswer' : 'errors.generic'), 'error')
    }
  }

  async function answer(item: DuoAsk, yes: boolean) {
    setAsks((list) => list.map((a) => (a.id === item.id ? { ...a, status: yes ? 'yes' : 'no' } : a)))
    try {
      await rooms.duoAnswer(item.id, yes)
      nudgeAsks.current()
      nudgeCells.current()
    } catch {
      toast(t('errors.generic'), 'error')
    }
    void loadAsks()
    void load()
  }

  const colors = useMemo(() => Object.fromEntries(Object.entries(by).filter(([, id]) => id).map(([cell, id]) => [cell, colorOf(id)])), [by, colorOf])
  const mine = order.filter((entry) => holder(entry) === null).length
  const incoming = asks.filter((a) => a.to_user === room.me && a.status === 'open')
  const entryLabel = (entry: string) => {
    const [number, dir] = entry.split('-')
    return `${number} ${t(dir === 'across' ? 'games.crossword.across' : 'games.crossword.down').toLowerCase()}`
  }

  return (
    <div className="flex flex-col gap-3">
      {incoming.map((item) => (
        <div key={item.id} className="react-pop flex flex-wrap items-center gap-3 rounded-control border border-accent/50 bg-accent/10 px-3 py-2.5" role="alert">
          <span className="min-w-0 flex-1 text-sm">
            <span className="font-semibold">{nameOf(item.from_user)}</span>{' '}
            {t(item.kind === 'clue' ? 'rooms.duo.wantsClue' : 'rooms.duo.wantsLetter', { entry: entryLabel(item.entry) })}
          </span>
          <span className="flex gap-2">
            <button type="button" className="btn btn-primary h-9 px-3 text-sm" onClick={() => void answer(item, true)}>
              <Check className="size-4" />
              {t(item.kind === 'clue' ? 'rooms.duo.show' : 'rooms.duo.give')}
            </button>
            <button type="button" className="btn btn-secondary h-9 px-3 text-sm" onClick={() => void answer(item, false)}>
              <X className="size-4" />
              {t('rooms.duo.notNow')}
            </button>
          </span>
        </div>
      ))}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-control border border-line bg-surface px-3 py-2 text-sm text-muted">
        <span className="inline-flex items-center gap-2">
          <Users className="size-4 shrink-0 text-accent" />
          {t('rooms.duo.yours', { count: mine, total: order.length })}
        </span>
        <span className="flex flex-wrap gap-2">
          {players.map((p) => (
            <span key={p.user.id} className="inline-flex items-center gap-1.5 text-xs">
              <span className="size-2.5 rounded-full" style={{ background: colorOf(p.user.id) }} aria-hidden="true" />
              <PersonAvatar user={p.user} size={18} />
              <span className={cx('max-w-24 truncate', p.user.id === room.me && 'font-semibold text-fg')}>{p.user.display_name}</span>
            </span>
          ))}
        </span>
      </div>

      <Crossword words={room.words} onFinish={() => {}} shared={{ puzzle, values, onLetter, holder, revealed, onAsk: setAsking, colors }} />

      <Modal open={asking !== null} onClose={() => setAsking(null)} title={asking ? t('rooms.duo.askTitle', { name: holder(asking) ?? '' }) : ''}>
        {asking && (
          <div className="flex flex-col gap-2">
            <p className="type-caption mb-1">{t('rooms.duo.askHint', { entry: entryLabel(entryKey(asking)), count: asking.word.length })}</p>
            <button type="button" className="lift flex items-center gap-3 rounded-control border border-line bg-surface px-4 py-3 text-left" onClick={() => void ask('clue')}>
              <Eye className="size-5 shrink-0 text-accent" />
              <span>
                <span className="block font-semibold">{t('rooms.duo.askClue')}</span>
                <span className="block text-xs text-muted">{t('rooms.duo.askClueHint')}</span>
              </span>
            </button>
            <button type="button" className="lift flex items-center gap-3 rounded-control border border-line bg-surface px-4 py-3 text-left" onClick={() => void ask('letter')}>
              <Type className="size-5 shrink-0 text-accent" />
              <span>
                <span className="block font-semibold">{t('rooms.duo.askLetter')}</span>
                <span className="block text-xs text-muted">{t('rooms.duo.askLetterHint')}</span>
              </span>
            </button>
          </div>
        )}
      </Modal>
    </div>
  )
}
