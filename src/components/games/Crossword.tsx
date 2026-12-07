import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { CheckCheck, Clock, Lightbulb } from '../icons'
import { Card } from '../ui'
import { GameBar } from './QuizGames'
import { useSound } from '../../lib/cosmetics'
import { cx } from '../../lib/cx'
import { keepLetters } from '../../lib/target'
import { buildCrossword, type Crossword as Puzzle, type CrosswordEntry, type Direction } from '../../lib/games'
import type { GameProps } from '../../pages/GamePage'
import { Emoji } from '../Emoji'

const HINT_SECONDS = 15
const key = (row: number, col: number) => `${row},${col}`

function cellsOf(entry: CrosswordEntry): string[] {
  return Array.from({ length: entry.word.length }, (_, i) => (entry.dir === 'across' ? key(entry.row, entry.col + i) : key(entry.row + i, entry.col)))
}

/**
 * A crossword played together (Puzzle for two): the grid is the same on every screen, letters come
 * from the room, and a clue held by someone else shows only whose it is.
 */
export type SharedGrid = {
  puzzle: Puzzle | null
  values: Record<string, string>
  onLetter: (cell: string, letter: string) => void
  /** Null when the clue is mine to read, otherwise the name of who holds it. */
  holder: (entry: CrosswordEntry) => string | null
  /** A clue someone showed me: readable, with who gave it. */
  revealed?: (entry: CrosswordEntry) => boolean
  /** Ask the holder of a clue for help. */
  onAsk?: (entry: CrosswordEntry) => void
  /** The colour of whoever typed each square. */
  colors?: Record<string, string>
}

/** Clues are the translations; fill in the English words. The time is the score, plus 15 seconds a hint. */
export function Crossword({ words, onFinish, shared, options }: GameProps & { shared?: SharedGrid }) {
  const { t } = useTranslation()
  const sound = useSound()
  // Small: four words for a quick one; big: fourteen.
  const size = options?.size === 'small' ? 4 : options?.size === 'big' ? 14 : 8
  const built = useMemo(() => (shared ? null : buildCrossword(words.map((w) => ({ word: w.word, clue: w.translation })), size)), [words, shared, size])
  const puzzle = shared ? shared.puzzle : built
  const started = useRef(Date.now())
  const [seconds, setSeconds] = useState(0)
  const [localValues, setValues] = useState<Record<string, string>>({})
  const values = shared ? shared.values : localValues
  const [active, setActive] = useState<{ cell: string; dir: Direction } | null>(() =>
    puzzle ? { cell: key(puzzle.entries[0]!.row, puzzle.entries[0]!.col), dir: puzzle.entries[0]!.dir } : null,
  )
  const [checked, setChecked] = useState(false)
  const [hints, setHints] = useState(0)
  const finished = useRef(false)
  const inputs = useRef(new Map<string, HTMLInputElement>())

  useEffect(() => {
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - started.current) / 1000)), 500)
    return () => clearInterval(timer)
  }, [])

  // Every square: its letter, which words pass through it and the clue number it starts.
  const cells = useMemo(() => {
    const map = new Map<string, { letter: string; entries: CrosswordEntry[]; number?: number }>()
    for (const entry of puzzle?.entries ?? []) {
      cellsOf(entry).forEach((cell, i) => {
        const item = map.get(cell) ?? { letter: entry.word[i]!, entries: [] }
        item.entries.push(entry)
        if (i === 0) item.number = entry.number
        map.set(cell, item)
      })
    }
    return map
  }, [puzzle])

  const solved = puzzle !== null && [...cells].every(([cell, item]) => values[cell] === item.letter)
  // A word filled in right stays as it is: its squares can't be changed any more.
  const locked = useMemo(() => {
    const set = new Set<string>()
    for (const entry of puzzle?.entries ?? []) {
      const list = cellsOf(entry)
      if (list.every((cell) => values[cell] === cells.get(cell)?.letter)) list.forEach((cell) => set.add(cell))
    }
    return set
  }, [puzzle, values, cells])

  // The grid as big as the screen allows, never taller than what's left below it.
  const gridBox = useRef<HTMLDivElement>(null)
  const [fitWidth, setFitWidth] = useState<number | null>(null)
  useEffect(() => {
    const box = gridBox.current
    if (!box || !puzzle) return
    const fit = () => {
      const top = box.getBoundingClientRect().top + window.scrollY
      const room = window.innerHeight - Math.max(0, top - window.scrollY) - 24
      setFitWidth(Math.max(240, (room * puzzle.width) / puzzle.height))
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [puzzle])
  useEffect(() => {
    if (!solved || finished.current) return
    finished.current = true
    sound('level')
    if (shared) return // the room ends a shared puzzle itself
    setTimeout(() => onFinish(Math.round((Date.now() - started.current) / 1000) + hints * HINT_SECONDS, { right: puzzle?.entries.length ?? 0, hints }), 700)
  }, [solved, hints, onFinish, sound])

  useEffect(() => {
    if (active) inputs.current.get(active.cell)?.focus()
  }, [active])

  // A word filled in right lights up, square by square; done once per word.
  const [wave, setWave] = useState<Map<string, number>>(new Map())
  const done = useRef(new Set<string>())
  useEffect(() => {
    const fresh = new Map<string, number>()
    for (const entry of puzzle?.entries ?? []) {
      const id = `${entry.dir}-${entry.number}`
      const list = cellsOf(entry)
      const right = list.every((cell) => values[cell] === cells.get(cell)?.letter)
      if (!right) done.current.delete(id)
      else if (!done.current.has(id)) {
        done.current.add(id)
        list.forEach((cell, i) => fresh.set(cell, i * 60))
      }
    }
    if (!fresh.size) return
    setWave(fresh)
    if (!solved) sound('correct')
    const timer = setTimeout(() => setWave(new Map()), 650 + fresh.size * 60)
    return () => clearTimeout(timer)
  }, [values]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!puzzle) return <Card className="py-10 text-center text-muted">{t('games.crossword.failed')}</Card>

  const entryAt = (cell: string, dir: Direction) => cells.get(cell)?.entries.find((e) => e.dir === dir)
  const current = active ? (entryAt(active.cell, active.dir) ?? cells.get(active.cell)?.entries[0]) : undefined
  const currentCells = new Set(current ? cellsOf(current) : [])

  function select(cell: string) {
    const item = cells.get(cell)
    if (!item) return
    if (active?.cell === cell && item.entries.length > 1) {
      setActive({ cell, dir: active.dir === 'across' ? 'down' : 'across' })
      return
    }
    const dir = active && item.entries.some((e) => e.dir === active.dir) ? active.dir : item.entries[0]!.dir
    setActive({ cell, dir })
  }

  function step(cell: string, by: number) {
    if (!current) return
    const list = cellsOf(current)
    const next = list[list.indexOf(cell) + by]
    if (next) setActive({ cell: next, dir: current.dir })
  }

  function type(cell: string, raw: string) {
    if (locked.has(cell)) {
      step(cell, 1)
      return
    }
    const letter = keepLetters(raw).slice(-1)
    setChecked(false)
    if (shared) shared.onLetter(cell, letter)
    else setValues((v) => ({ ...v, [cell]: letter }))
    if (letter) step(cell, 1)
  }

  function keyDown(cell: string, event: KeyboardEvent<HTMLInputElement>) {
    const [r, c] = cell.split(',').map(Number) as [number, number]
    const moves: Record<string, [number, number, Direction]> = {
      ArrowRight: [0, 1, 'across'],
      ArrowLeft: [0, -1, 'across'],
      ArrowDown: [1, 0, 'down'],
      ArrowUp: [-1, 0, 'down'],
    }
    if (event.key === 'Backspace' && locked.has(cell)) {
      event.preventDefault()
      step(cell, -1)
    } else if (event.key === 'Backspace' && shared && values[cell]) {
      event.preventDefault()
      shared.onLetter(cell, '')
    } else if (event.key === 'Backspace' && !values[cell]) {
      event.preventDefault()
      step(cell, -1)
    } else if (moves[event.key]) {
      event.preventDefault()
      const [dr, dc, dir] = moves[event.key]!
      const next = key(r + dr, c + dc)
      if (cells.has(next)) setActive({ cell: next, dir: entryAt(next, dir) ? dir : cells.get(next)!.entries[0]!.dir })
    }
  }

  function hint() {
    if (!active) return
    const item = cells.get(active.cell)
    if (!item || values[active.cell] === item.letter) return
    setHints((n) => n + 1)
    setValues((v) => ({ ...v, [active.cell]: item.letter }))
    step(active.cell, 1)
  }

  const clues = (dir: Direction) =>
    puzzle.entries
      .filter((entry) => entry.dir === dir)
      .sort((a, b) => a.number - b.number)
      .map((entry) => (
        <li key={`${dir}-${entry.number}`} className="flex items-start gap-1">
          <button
            type="button"
            onClick={() => setActive({ cell: key(entry.row, entry.col), dir })}
            className={cx(
              'min-w-0 flex-1 rounded-md px-2 py-1 text-left text-sm transition-colors',
              current === entry ? 'bg-accent/15 text-fg' : 'text-muted hover:text-fg',
              cellsOf(entry).every((cell) => values[cell] === cells.get(cell)?.letter) && 'line-through opacity-60',
            )}
          >
            <span className="font-bold">{entry.number}.</span>{' '}
            {shared?.holder(entry) && !shared.revealed?.(entry) ? (
              <span className="italic text-subtle"><Emoji e="🔒" /> {t('rooms.duo.held', { name: shared.holder(entry) })}</span>
            ) : (
              <span lang="uk">{entry.clue}</span>
            )}{' '}
            ({entry.word.length})
            {shared?.holder(entry) && shared.revealed?.(entry) && <span className="ml-1 text-xs text-subtle">· {shared.holder(entry)}</span>}
          </button>
          {shared?.onAsk && shared.holder(entry) && !shared.revealed?.(entry) && !cellsOf(entry).every((cell) => values[cell] === cells.get(cell)?.letter) && (
            <button type="button" onClick={() => shared.onAsk!(entry)} className="btn btn-ghost h-7 shrink-0 px-2 text-xs text-accent">
              {t('rooms.duo.ask')}
            </button>
          )}
        </li>
      ))

  return (
    <div className="flex flex-col gap-4">
      <GameBar>
        <span className="inline-flex items-center gap-1">
          <Clock className="size-4" />
          {t('games.seconds', { count: seconds + hints * HINT_SECONDS })}
        </span>
        <span className="ml-auto flex gap-2">
          {!shared && <button type="button" className="btn btn-ghost h-9 px-3 text-sm" onClick={hint}>
            <Lightbulb className="size-4 text-coin" />
            {t('games.crossword.hint')}
          </button>}
          <button type="button" className="btn btn-secondary h-9 px-3 text-sm" onClick={() => setChecked(true)}>
            <CheckCheck className="size-4" />
            {t('games.crossword.check')}
          </button>
        </span>
      </GameBar>

      <Card padding="p-2.5 sm:p-6" className="flex flex-col gap-5 lg:flex-row">
        {/* On a phone a wide puzzle scrolls sideways instead of shrinking past a finger tip. From a
            tablet up the whole puzzle fits the screen: its width is held to what the height allows
            (--fit: the screen height less the bars above it, times the puzzle's width over its height). */}
        <div className="mx-auto w-full max-w-md shrink-0 overflow-x-auto sm:max-w-none lg:min-w-0 lg:flex-1">
          <div
            ref={gridBox}
            className="mx-auto grid w-full gap-0.5 sm:max-w-(--fit)"
            style={{ '--fit': fitWidth ? `${fitWidth}px` : `calc((100dvh - 17rem) * ${puzzle.width} / ${puzzle.height})`, gridTemplateColumns: `repeat(${puzzle.width}, max(1.625rem, calc((100% - ${(puzzle.width - 1) * 2}px) / ${puzzle.width})))` } as React.CSSProperties}
          >
            {Array.from({ length: puzzle.height * puzzle.width }, (_, i) => {
              const cell = key(Math.floor(i / puzzle.width), i % puzzle.width)
              const item = cells.get(cell)
              if (!item) return <span key={cell} className="aspect-square" />
              const wrong = checked && values[cell] && values[cell] !== item.letter
              const delay = wave.get(cell)
              // Read out as e.g. "3 across, 5 down, row 2, column 4, letter A": unique for every square.
              const words = item.entries.map((e) => `${e.number} ${t(e.dir === 'across' ? 'games.crossword.across' : 'games.crossword.down').toLowerCase()}`).join(', ')
              const label = t('games.crossword.cellAt', { words, row: Math.floor(i / puzzle.width) + 1, col: (i % puzzle.width) + 1 }) + (values[cell] ? `, ${values[cell]}` : '')
              return (
                <label key={cell} className={cx('relative aspect-square', delay !== undefined && 'word-solved rounded-[3px]')} style={delay !== undefined ? ({ '--wave': `${delay}ms` } as React.CSSProperties) : undefined}>
                  {item.number && <span className="pointer-events-none absolute top-0 left-0.5 text-[0.55rem] leading-none font-bold text-subtle">{item.number}</span>}
                  <input
                    ref={(element) => {
                      if (element) inputs.current.set(cell, element)
                      else inputs.current.delete(cell)
                    }}
                    value={values[cell] ?? ''}
                    readOnly={locked.has(cell)}
                    onChange={(event) => type(cell, event.target.value)}
                    onKeyDown={(event) => keyDown(cell, event)}
                    onClick={() => select(cell)}
                    onFocus={() => active?.cell !== cell && select(cell)}
                    maxLength={2}
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    aria-label={label}
                    aria-invalid={wrong ? true : undefined}
                    style={shared?.colors?.[cell] && !solved ? { boxShadow: `inset 0 -3px 0 0 ${shared.colors[cell]}` } : undefined}
                    className={cx(
                      'size-full rounded-[3px] border text-center font-display text-sm font-bold uppercase caret-transparent outline-none sm:text-lg',
                      solved ? 'is-right' : wrong ? 'is-wrong text-danger' : locked.has(cell) && active?.cell !== cell ? 'border-success/40 bg-success/10 text-success' : active?.cell === cell ? 'border-accent bg-accent/25' : currentCells.has(cell) ? 'border-accent/50 bg-accent/10' : 'border-line bg-surface',
                    )}
                  />
                </label>
              )
            })}
          </div>
        </div>
        <div className="grid content-start gap-5 sm:grid-cols-2 lg:w-80 lg:flex-none lg:grid-cols-1 xl:w-96">
          <div>
            <h4 className="mb-1 text-sm font-semibold">{t('games.crossword.across')}</h4>
            <ol className="flex flex-col">{clues('across')}</ol>
          </div>
          <div>
            <h4 className="mb-1 text-sm font-semibold">{t('games.crossword.down')}</h4>
            <ol className="flex flex-col">{clues('down')}</ol>
          </div>
        </div>
      </Card>
    </div>
  )
}
