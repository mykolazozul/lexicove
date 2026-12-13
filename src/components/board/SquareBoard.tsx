import { useMemo, useRef, type ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { BOARD_THEMES, type BoardTheme } from '../../lib/board/look'

export type BoardPiece = { id: string; sq: number; node: ReactNode; /** Squares it went through to get here, for the move's animation. */ path?: number[] }

/**
 * A square board (8×8 or 10×10) with its pieces on a layer of their own: each piece slides from
 * square to square (through every square of a capture line), and a taken one fades away.
 * Squares count from the bottom-left (a1); `flipped` shows the board from the other side.
 */
export function SquareBoard({
  size,
  theme,
  pieces,
  flipped,
  coords,
  selected,
  targets,
  captureTargets,
  last,
  danger,
  onSquare,
  label,
}: {
  size: number
  theme: BoardTheme
  pieces: BoardPiece[]
  flipped: boolean
  coords: boolean
  selected: number | null
  targets: number[]
  captureTargets?: number[]
  last: number[]
  danger?: number | null
  onSquare: (sq: number) => void
  label: string
}) {
  const colors = BOARD_THEMES[theme]
  const reduce = useReducedMotion()
  const cell = 100 / size
  const pos = (sq: number) => {
    const col = sq % size
    const row = Math.floor(sq / size)
    return { x: (flipped ? size - 1 - col : col) * 100, y: (flipped ? row : size - 1 - row) * 100 }
  }
  const squares = useMemo(() => {
    const list: number[] = []
    for (let r = size - 1; r >= 0; r--) for (let c = 0; c < size; c++) list.push(r * size + c)
    return flipped ? list.reverse() : list
  }, [size, flipped])
  const letters = 'abcdefghij'.slice(0, size)
  // Keyframes for each piece's last move, kept between renders so they only play once.
  const paths = useRef(new Map<string, string>())

  return (
    <div className="relative aspect-square w-full touch-manipulation overflow-hidden rounded-card shadow-[0_10px_30px_rgb(0_0_0/0.35)] select-none" role="grid" aria-label={label}>
      <div className="grid size-full" style={{ gridTemplateColumns: `repeat(${size}, 1fr)`, gridTemplateRows: `repeat(${size}, 1fr)` }}>
        {squares.map((sq) => {
          const dark = (Math.floor(sq / size) + (sq % size)) % 2 === 0
          const isTarget = targets.includes(sq)
          const isCapture = captureTargets?.includes(sq)
          const col = sq % size
          const row = Math.floor(sq / size)
          const showFile = coords && row === (flipped ? size - 1 : 0)
          const showRank = coords && col === (flipped ? size - 1 : 0)
          return (
            <button
              key={sq}
              type="button"
              role="gridcell"
              aria-label={letters[col]! + (row + 1)}
              onClick={() => onSquare(sq)}
              className="relative outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset"
              style={{ background: dark ? colors.dark : colors.light }}
            >
              {last.includes(sq) && <span className="absolute inset-0 bg-[#f6d24a]/40" />}
              {selected === sq && <span className="absolute inset-0 bg-[#f6d24a]/60" />}
              {danger === sq && <span className="absolute inset-0 bg-[radial-gradient(circle,rgb(239_68_68/0.85)_0%,rgb(239_68_68/0.3)_45%,transparent_70%)]" />}
              {isTarget && !isCapture && <span className="absolute top-1/2 left-1/2 size-[30%] -translate-1/2 rounded-full bg-black/25" />}
              {isCapture && <span className="absolute inset-[4%] rounded-full border-[0.35rem] border-black/25" />}
              {showFile && (
                <span className="absolute right-[6%] bottom-[2%] text-[clamp(0.5rem,1.6vw,0.72rem)] font-bold" style={{ color: dark ? colors.light : colors.dark }}>
                  {letters[col]}
                </span>
              )}
              {showRank && (
                <span className="absolute top-[3%] left-[6%] text-[clamp(0.5rem,1.6vw,0.72rem)] font-bold" style={{ color: dark ? colors.light : colors.dark }}>
                  {row + 1}
                </span>
              )}
            </button>
          )
        })}
      </div>
      <div className="pointer-events-none absolute inset-0">
        <AnimatePresence initial={false}>
          {pieces.map((piece) => {
            const end = pos(piece.sq)
            const through = piece.path && piece.path.length > 1 ? piece.path.map(pos) : null
            const key = through ? piece.path!.join('-') : ''
            const fresh = through && paths.current.get(piece.id) !== key
            if (through) paths.current.set(piece.id, key)
            return (
              <motion.div
                key={piece.id}
                className="absolute top-0 left-0 grid place-items-center [container-type:inline-size]"
                style={{ width: `${cell}%`, height: `${cell}%` }}
                initial={false}
                animate={
                  fresh && !reduce
                    ? { x: through.map((p) => `${p.x}%`), y: through.map((p) => `${p.y}%`), opacity: 1, scale: 1 }
                    : { x: `${end.x}%`, y: `${end.y}%`, opacity: 1, scale: 1 }
                }
                exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.22, delay: reduce ? 0 : 0.18 } }}
                transition={{ duration: reduce ? 0 : fresh ? 0.22 * (through!.length - 1) : 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                {piece.node}
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </div>
  )
}

/**
 * Keeps an id on every piece from one position to the next, so the board can slide it rather
 * than redraw it. `moved` lists [from, to] pairs of the last move (two for castling), `taken` the
 * squares emptied by a capture. When the boards don't match (a new game, a jump of several moves),
 * every piece gets a fresh id.
 */
export function useIds(board: readonly string[], moved: Array<[number, number]>, taken: number[], key: unknown): string[] {
  const ref = useRef<{ key: unknown; board: readonly string[]; ids: string[] } | null>(null)
  const counter = useRef(0)
  const fresh = () => board.map((p) => (p ? `p${counter.current++}` : ''))
  const prev = ref.current
  // The same position again (a fresh copy from the server, say) is no new move: nothing moves.
  const same = prev !== null && prev.board.length === board.length && prev.board.every((p, i) => p === board[i])
  if (!prev) ref.current = { key, board, ids: fresh() }
  else if (prev.key !== key && same) ref.current = { ...prev, key }
  else if (prev.key !== key) {
    const ids = prev.ids.slice()
    for (const sq of taken) ids[sq] = ''
    const carried = moved.map(([from]) => ids[from]!)
    moved.forEach(([from]) => (ids[from] = ''))
    moved.forEach(([, to], i) => (ids[to] = carried[i] || `p${counter.current++}`))
    const fits = board.every((p, sq) => Boolean(p) === Boolean(ids[sq]))
    ref.current = { key, board, ids: fits ? ids : fresh() }
  }
  return ref.current!.ids
}
