import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { motion, useReducedMotion } from 'motion/react'
import { legalTtt, type TttState } from '../../lib/board/tictactoe'
import { MARKS, PAPERS, useBoardLook } from '../../lib/board/look'
import { cx } from '../../lib/cx'

/** An X or an O, drawn stroke by stroke when it's new. */
export function Mark({ kind, fresh, color, weight = 12 }: { kind: string; fresh: boolean; color: string; weight?: number }) {
  const reduce = useReducedMotion()
  const draw = fresh && !reduce
  const t = (delay: number) => ({ duration: 0.22, delay, ease: 'easeOut' as const })
  return (
    <svg viewBox="0 0 100 100" className="size-full" aria-hidden="true">
      {kind === 'x' ? (
        <>
          <motion.path d="M22 22 L78 78" stroke={color} strokeWidth={weight} strokeLinecap="round" fill="none" initial={draw ? { pathLength: 0 } : false} animate={{ pathLength: 1 }} transition={t(0)} />
          <motion.path d="M78 22 L22 78" stroke={color} strokeWidth={weight} strokeLinecap="round" fill="none" initial={draw ? { pathLength: 0 } : false} animate={{ pathLength: 1 }} transition={t(0.16)} />
        </>
      ) : kind === 'o' ? (
        <motion.circle cx="50" cy="50" r="29" stroke={color} strokeWidth={weight} strokeLinecap="round" fill="none" transform="rotate(-90 50 50)" initial={draw ? { pathLength: 0 } : false} animate={{ pathLength: 1 }} transition={{ duration: 0.35, ease: 'easeOut' }} />
      ) : null}
    </svg>
  )
}

/**
 * The noughts-and-crosses board: a grid of any size, or nine small boards in a big one. The
 * winning line is drawn across once there is one.
 */
export function TttView({ state, canMove, onMove }: { state: TttState; canMove: boolean; onMove: (cell: number) => void }) {
  const { t } = useTranslation()
  const look = useBoardLook()
  const paper = PAPERS[look.paper]
  const marks = MARKS[look.marks]
  const legal = useMemo(() => new Set(canMove ? legalTtt(state) : []), [state, canMove])
  const color = (m: string) => (m === 'x' ? marks.x : marks.o)

  if (state.variant === 'ultimate') {
    return (
      <div className="relative aspect-square w-full overflow-hidden rounded-card p-2 shadow-[0_10px_30px_rgb(0_0_0/0.35)]" style={{ background: paper.grid }} role="grid" aria-label={t('tabletop.boardLabel')}>
        <div className="grid size-full grid-cols-3 grid-rows-3 gap-2">
          {Array.from({ length: 9 }, (_, b) => {
            const decided = state.boards[b]
            // Where the next move goes (for whoever's turn it is): the boards in play stand out
            // with a bright frame and a gentle pulse; the rest fade back.
            const active = !state.over && !decided && (state.forced === null || state.forced === b)
            const focus = !state.over && state.forced !== null
            return (
              <motion.div
                key={b}
                animate={active && focus ? { boxShadow: ['0 0 0 3px ' + (canMove ? 'var(--accent)' : '#f6d24a'), '0 0 0 6px ' + (canMove ? 'var(--accent)' : '#f6d24a') + '66', '0 0 0 3px ' + (canMove ? 'var(--accent)' : '#f6d24a')] } : { boxShadow: active ? '0 0 0 2px ' + (canMove ? 'var(--accent)' : '#f6d24a') + 'aa' : '0 0 0 0px transparent' }}
                transition={active && focus ? { duration: 1.6, repeat: Infinity } : { duration: 0.2 }}
                className={cx('relative grid grid-cols-3 grid-rows-3 gap-[2px] rounded-md p-[3px] transition-opacity', !state.over && !active && 'opacity-45')}
                style={{ background: paper.line }}
              >
                {Array.from({ length: 9 }, (_, q) => {
                  const cell = b * 9 + q
                  const m = state.cells[cell]!
                  return (
                    <button key={q} type="button" role="gridcell" aria-label={`${b + 1}·${q + 1}`} disabled={!legal.has(cell)} onClick={() => onMove(cell)} className={cx('relative grid place-items-center rounded-[3px] p-[8%] enabled:hover:brightness-95', state.last === cell && 'ring-2 ring-inset ring-[#f6d24a]')} style={{ background: paper.bg }}>
                      {m && <Mark kind={m} fresh={state.last === cell} color={color(m)} weight={14} />}
                    </button>
                  )
                })}
                {decided && (
                  <motion.div initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} className="pointer-events-none absolute inset-0 grid place-items-center rounded-md p-[12%]" style={{ background: `${paper.bg}d9` }}>
                    {decided === 'd' ? <span className="text-2xl font-bold" style={{ color: paper.grid }}>=</span> : <Mark kind={decided} fresh color={color(decided)} weight={10} />}
                  </motion.div>
                )}
              </motion.div>
            )
          })}
        </div>
        {state.line && <WinLine line={state.line} size={3} color={color(state.winner === 1 ? 'o' : 'x')} />}
      </div>
    )
  }

  const size = state.size
  const gap = size <= 3 ? 6 : size <= 6 ? 3 : 1
  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-card shadow-[0_10px_30px_rgb(0_0_0/0.35)]" style={{ background: size <= 3 ? paper.bg : paper.line, padding: size <= 3 ? 12 : 2 }} role="grid" aria-label={t('tabletop.boardLabel')}>
      <div className="grid size-full" style={{ gridTemplateColumns: `repeat(${size}, 1fr)`, gridTemplateRows: `repeat(${size}, 1fr)`, gap, background: size <= 3 ? paper.grid : paper.line }}>
        {state.cells.map((m, cell) => (
          <button
            key={cell}
            type="button"
            role="gridcell"
            aria-label={`${Math.floor(cell / size) + 1}·${(cell % size) + 1}${m ? ` ${m.toUpperCase()}` : ''}`}
            disabled={!legal.has(cell)}
            onClick={() => onMove(cell)}
            className={cx('relative grid place-items-center enabled:hover:brightness-95', size > 6 ? 'p-[6%]' : 'p-[12%]')}
            style={{ background: paper.bg }}
          >
            {m && <Mark kind={m} fresh={state.last === cell} color={color(m)} weight={size <= 3 ? 10 : size <= 10 ? 13 : 15} />}
            {state.last === cell && size > 3 && <span className="pointer-events-none absolute inset-[8%] rounded-full ring-2 ring-[#f6d24a]/80" />}
          </button>
        ))}
      </div>
      {state.line && <WinLine line={state.line} size={size} color={color(state.cells[state.line[0]!]!)} pad={size <= 3 ? 12 : 2} />}
    </div>
  )
}

/** A stroke across the winning line, from its first square's centre to its last. */
function WinLine({ line, size, color, pad = 8 }: { line: number[]; size: number; color: string; pad?: number }) {
  const centre = (cell: number) => ({ x: ((cell % size) + 0.5) * (100 / size), y: (Math.floor(cell / size) + 0.5) * (100 / size) })
  const a = centre(line[0]!)
  const b = centre(line[line.length - 1]!)
  return (
    <svg viewBox="0 0 100 100" className="pointer-events-none absolute" style={{ inset: pad, width: `calc(100% - ${pad * 2}px)`, height: `calc(100% - ${pad * 2}px)` }} aria-hidden="true">
      <motion.line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={color} strokeWidth={size <= 3 ? 3 : 1.6} strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, delay: 0.25 }} opacity={0.85} />
    </svg>
  )
}
