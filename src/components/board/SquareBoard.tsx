import { useMemo, useRef, type ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { BOARD_THEMES, squareBg, type BoardTheme } from '../../lib/board/look'

export type BoardPiece = {
  id: string
  sq: number
  node: ReactNode
  /** Squares it went through to get here, for the move's animation. */
  path?: number[]
  /**
   * A moment when it arrives, played once per `key`: a pawn promoted (a beam of light, the piece
   * turning as it unfolds into the new one) or a man crowned (the second disc dropping onto
   * `under`, the first, with a bounce and a glint of the crown).
   */
  flourish?: { kind: 'promote' | 'crown'; key: string; under?: ReactNode }
}

/** How long a flourish shows after it starts (ms): long enough to replay on a re-render, no more. */
const FLOURISH_MS = 2600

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
  // When each flourish first showed, so it plays once and not again on a later visit.
  const flourishes = useRef(new Map<string, number>())
  const now = Date.now()
  const live = (key: string) => {
    const at = flourishes.current.get(key)
    if (at === undefined) {
      flourishes.current.set(key, now)
      return !reduce
    }
    return !reduce && now - at < FLOURISH_MS
  }
  const effects = pieces.flatMap((piece) => (piece.flourish && live(piece.flourish.key) ? [{ piece, delay: piece.path && piece.path.length > 1 ? 0.22 * (piece.path.length - 1) : 0.22 }] : []))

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
              style={{ background: squareBg(theme, dark) }}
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
      {/* Light and sparks of a flourish, under the pieces. */}
      <div className="pointer-events-none absolute inset-0">
        {effects.map(({ piece, delay }) => {
          const at = pos(piece.sq)
          const left = at.x * (cell / 100)
          const top = at.y * (cell / 100)
          const promote = piece.flourish!.kind === 'promote'
          return (
            <div key={piece.flourish!.key}>
              {promote && (
                <motion.span
                  className="absolute top-0 h-full"
                  style={{ left: `${left}%`, width: `${cell}%`, background: `linear-gradient(180deg, transparent, rgb(255 236 170 / 0.15) ${Math.max(0, top - 30)}%, rgb(255 244 200 / 0.85) ${top + cell / 2}%, rgb(255 236 170 / 0.15) ${Math.min(100, top + cell + 30)}%, transparent)`, mixBlendMode: 'screen' }}
                  initial={{ opacity: 0, scaleX: 0.2 }}
                  animate={{ opacity: [0, 1, 1, 0], scaleX: [0.2, 1, 0.8, 0.3] }}
                  transition={{ duration: 1.5, delay, times: [0, 0.2, 0.6, 1] }}
                />
              )}
              <motion.span
                className="absolute rounded-full border-2"
                style={{ left: `${left}%`, top: `${top}%`, width: `${cell}%`, height: `${cell}%`, borderColor: promote ? 'rgb(255 244 200 / 0.9)' : '#f2c14e' }}
                initial={{ opacity: 0, scale: 0.3 }}
                animate={{ opacity: [0, 1, 0], scale: [0.3, 1.1, 1.7] }}
                transition={{ duration: 0.9, delay: delay + (promote ? 0.35 : 0.45) }}
              />
              {Array.from({ length: 8 }, (_, k) => {
                const a = (k / 8) * Math.PI * 2 + 0.3
                return (
                  <motion.span
                    key={k}
                    className="absolute size-[1.2%] rounded-full"
                    style={{ left: `${left + cell / 2}%`, top: `${top + cell / 2}%`, background: promote ? '#fff4c8' : '#f6d365', boxShadow: '0 0 6px 2px rgb(255 220 120 / 0.8)' }}
                    initial={{ opacity: 0, x: 0, y: 0 }}
                    animate={{ opacity: [0, 1, 0], x: [0, Math.cos(a) * 34], y: [0, Math.sin(a) * 34] }}
                    transition={{ duration: 0.8, delay: delay + (promote ? 0.45 : 0.5), ease: 'easeOut' }}
                  />
                )
              })}
            </div>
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
                {(() => {
                  const f = piece.flourish
                  const effect = f && effects.find((e) => e.piece.flourish!.key === f.key)
                  if (!f || !effect) return piece.node
                  const delay = effect.delay
                  // Plain CSS animations (src/styles/index.css): the pieces' layer starts its pieces
                  // without their entrance, and motion's would be skipped with it.
                  if (f.kind === 'promote')
                    return (
                      <div key={f.key} className="grid size-full place-items-center [perspective:400px]">
                        <div className="grid size-full place-items-center [container-type:inline-size]" style={{ animation: `board-promote 0.95s cubic-bezier(0.22, 1, 0.36, 1) ${delay + 0.2}s both` }}>
                          {piece.node}
                        </div>
                      </div>
                    )
                  return (
                    <div key={f.key} className="relative grid size-full place-items-center [container-type:inline-size]">
                      <div className="absolute inset-0 grid place-items-center">{f.under}</div>
                      <div className="relative grid size-full place-items-center" style={{ animation: `board-crown-drop 0.75s ease-out ${delay + 0.1}s both` }}>
                        {piece.node}
                        {/* The glint across the crown when it lands. */}
                        <span className="pointer-events-none absolute top-[22%] left-1/2 h-[30%] w-[12%] rounded-full bg-white/90 blur-[1px]" style={{ animation: `board-glint 0.5s ease-out ${delay + 0.85}s both` }} />
                      </div>
                    </div>
                  )
                })()}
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
