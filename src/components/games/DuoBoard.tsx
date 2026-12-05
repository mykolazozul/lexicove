import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Users } from '../icons'
import { Crossword } from './Crossword'
import { buildCrossword, type CrosswordEntry } from '../../lib/games'
import { rooms, seeded, type Room } from '../../lib/rooms'
import { toast } from '../../stores/toast'

const key = (row: number, col: number) => `${row},${col}`

/**
 * Puzzle for two: the room's crossword, built from the same seed on every screen. Clues are dealt
 * out in turn, so each player reads only theirs; letters anyone types show up for all at once.
 */
export function DuoBoard({ room }: { room: Room }) {
  const { t } = useTranslation()
  const puzzle = useMemo(
    () => buildCrossword(room.words.map((w) => ({ word: w.word, clue: w.translation })), 8, seeded(room.id)),
    [room.id, room.words],
  )
  const [values, setValues] = useState<Record<string, string>>({})
  const pending = useRef(new Map<string, string>())

  const load = useCallback(async () => {
    try {
      const server = await rooms.duoCells(room.id)
      // Letters I've just typed win over an older copy from the server until it catches up.
      for (const [cell, letter] of pending.current) {
        if ((server[cell] ?? '') === letter) pending.current.delete(cell)
        else if (letter) server[cell] = letter
        else delete server[cell]
      }
      setValues(server)
    } catch {
      // The next change tries again.
    }
  }, [room.id])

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
    const stop = rooms.watchCells(room.id, () => void load())
    const safety = setInterval(() => document.visibilityState === 'visible' && void load(), 4000)
    return () => {
      stop()
      clearInterval(safety)
    }
  }, [room.id, load])

  // Clues are dealt round the table in number order: player 0 gets the 1st, 3rd…, player 1 the 2nd, 4th…
  const players = room.players.filter((p) => p.state === 'joined')
  const order = useMemo(
    () => [...(puzzle?.entries ?? [])].sort((a, b) => a.number - b.number || (a.dir === 'across' ? -1 : 1)),
    [puzzle],
  )
  const holder = useCallback(
    (entry: CrosswordEntry): string | null => {
      if (players.length === 0) return null
      const owner = players[order.indexOf(entry) % players.length]
      return !owner || owner.user.id === room.me ? null : owner.user.display_name
    },
    [players, order, room.me],
  )

  function onLetter(cell: string, letter: string) {
    pending.current.set(cell, letter)
    setValues((v) => {
      const next = { ...v }
      if (letter) next[cell] = letter
      else delete next[cell]
      return next
    })
    rooms.duoType(room.id, cell, letter).catch(() => {
      pending.current.delete(cell)
      toast(t('errors.generic'), 'error')
      void load()
    })
  }

  const mine = order.filter((entry) => holder(entry) === null).length

  return (
    <div className="flex flex-col gap-3">
      <p className="flex items-center gap-2 rounded-control border border-line bg-surface px-3 py-2 text-sm text-muted">
        <Users className="size-4 shrink-0 text-accent" />
        {t('rooms.duo.yours', { count: mine, total: order.length })}
      </p>
      <Crossword words={room.words} onFinish={() => {}} shared={{ puzzle, values, onLetter, holder }} />
    </div>
  )
}
