import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { endSum, legalDominoes, sameTile, teamPoints, type DominoMove, type DominoState, type Tile } from '../../lib/board/dominoes'
import { TABLES, useBoardLook } from '../../lib/board/look'
import { cx } from '../../lib/cx'
import { DominoTile } from './Pieces'

type Play = Extract<DominoMove, { kind: 'play' }>

/**
 * The domino table: the line of tiles on the cloth, the others' hands face down, and the hand of
 * `seat` face up. Tap a tile that fits to play it; one that fits both ends asks which end.
 */
export function DominoView({
  state,
  seat,
  names,
  canMove,
  onMove,
}: {
  state: DominoState
  seat: number
  names: string[]
  canMove: boolean
  onMove: (m: DominoMove) => void
}) {
  const { t } = useTranslation()
  const look = useBoardLook()
  const reduce = useReducedMotion()
  // Bigger tiles on bigger screens; a long line gets smaller so it stays on the table.
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.innerWidth >= 640)
  useEffect(() => {
    const onResize = () => setWide(window.innerWidth >= 640)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  const chainSize = (wide ? 34 : 24) - (state.chain.length > 16 ? 4 : 0)
  const [picked, setPicked] = useState<Tile | null>(null)
  const legal = useMemo(() => (canMove ? legalDominoes(state) : []), [state, canMove])
  const plays = legal.filter((m): m is Play => m.kind === 'play')

  useEffect(() => {
    setPicked(null)
  }, [state])

  const hand = state.hands[seat] ?? []
  const pickedEnds = picked ? plays.filter((m) => sameTile(m.tile, picked)).map((m) => m.end) : []
  const tile = (a: number, b: number, size: number, extra?: { glow?: boolean; back?: boolean }) => <DominoTile a={a} b={b} vertical={a === b} skin={look.tiles} size={size} {...extra} />

  function tap(t: Tile) {
    const options = plays.filter((m) => sameTile(m.tile, t))
    if (!options.length) return
    if (options.length === 1) return onMove(options[0]!)
    setPicked(picked && sameTile(picked, t) ? null : t)
  }

  const others = names.map((_, i) => i).filter((i) => i !== seat)
  const fives = state.variant === 'fives'
  const sides = teamPoints(state)
  const scored = state.last?.scored

  const endButton = (end: 'L' | 'R') => (
    <motion.button
      key={`end-${end}`}
      type="button"
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      onClick={() => picked && onMove({ kind: 'play', tile: picked, end })}
      style={{ width: chainSize * 2, height: chainSize }}
      className="grid shrink-0 animate-pulse place-items-center rounded-[5px] border-2 border-dashed border-[#f2c14e] text-[0.65rem] font-bold text-[#f2c14e]"
      aria-label={t(end === 'L' ? 'tabletop.domino.left' : 'tabletop.domino.right')}
    >
      {end === 'L' ? '◀' : '▶'}
    </motion.button>
  )

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-wrap justify-center gap-2">
        {others.map((i) => (
          <li
            key={i}
            className={cx('flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors', state.turn === i && !state.over ? 'border-accent bg-accent/12' : 'border-line bg-surface')}
          >
            <span className="max-w-32 truncate font-semibold">{names[i]}</span>
            {state.pairs && i % 2 === seat % 2 && <span className="text-xs text-accent">{t('tabletop.domino.partner')}</span>}
            <span className="flex -space-x-3" aria-label={t('tabletop.domino.tilesLeft', { count: state.hands[i]!.length })}>
              {state.hands[i]!.slice(0, 7).map((_, k) => (
                <span key={k}>{tile(0, 1, 10, { back: true })}</span>
              ))}
            </span>
            <span className="text-xs text-muted tabular-nums">{state.hands[i]!.length}</span>
            {fives && !state.pairs && <span className="text-xs font-semibold text-coin tabular-nums">{state.points[i]}</span>}
          </li>
        ))}
      </ul>

      <div className="relative grid min-h-64 place-items-center overflow-hidden rounded-card px-4 pt-4 pb-8 shadow-[inset_0_0_40px_rgb(0_0_0/0.45)] sm:min-h-80" style={{ background: TABLES[look.table] }}>
        <div className="flex min-h-48 flex-wrap content-center items-center justify-center gap-1 sm:min-h-56">
          {pickedEnds.includes('L') && endButton('L')}
          <AnimatePresence initial={false}>
            {state.chain.map(([a, b], i) => (
              <motion.div
                key={`${Math.min(a, b)}-${Math.max(a, b)}`}
                layout={!reduce}
                initial={reduce ? false : { opacity: 0, scale: 0.4, y: 30 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                className={cx(i === 0 || i === state.chain.length - 1 ? 'rounded-[6px] ring-1 ring-white/0' : '')}
              >
                {tile(a, b, chainSize)}
              </motion.div>
            ))}
          </AnimatePresence>
          {pickedEnds.includes('R') && endButton('R')}
        </div>
        {!state.chain.length && <p className="absolute inset-0 grid place-items-center text-sm font-semibold text-white/70">{t('tabletop.domino.empty')}</p>}
        <div className="absolute bottom-2 left-3 flex items-center gap-3 text-xs font-semibold text-white/80">
          {state.variant !== 'block' && <span>{t('tabletop.domino.stock', { count: state.stock.length })}</span>}
          {fives && state.chain.length > 0 && <span>{t('tabletop.domino.ends', { sum: endSum(state.chain) })}</span>}
        </div>
        <AnimatePresence>
          {scored && (
            <motion.span
              key={`${state.chain.length}-${scored}`}
              initial={{ opacity: 0, y: 10, scale: 0.8 }}
              animate={{ opacity: 1, y: -10, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5 }}
              className="absolute top-3 right-3 rounded-full bg-coin px-3 py-1 text-sm font-bold text-black"
            >
              +{scored}
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      {fives && (
        <p className="text-center text-sm text-muted">
          {state.pairs
            ? t('tabletop.domino.pairsPoints', { us: sides[seat % 2], them: sides[(seat + 1) % 2] })
            : t('tabletop.domino.myPoints', { points: state.points[seat] })}
        </p>
      )}

      <div className="flex flex-col items-center gap-3">
        <div className="flex flex-wrap justify-center gap-2" role="group" aria-label={t('tabletop.domino.hand')}>
          <AnimatePresence initial={false}>
            {hand.map((h) => {
              const can = plays.some((m) => sameTile(m.tile, h))
              const on = picked !== null && sameTile(picked, h)
              return (
                <motion.button
                  key={`${h[0]}-${h[1]}`}
                  type="button"
                  layout={!reduce}
                  initial={reduce ? false : { opacity: 0, y: 20 }}
                  animate={{ opacity: canMove && !can ? 0.45 : 1, y: on ? -10 : can ? -4 : 0 }}
                  exit={{ opacity: 0, y: -30, scale: 0.7 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                  disabled={!can}
                  onClick={() => tap(h)}
                  aria-label={`${h[0]}–${h[1]}`}
                  className="rounded-[6px] disabled:cursor-default"
                >
                  <DominoTile a={h[0]} b={h[1]} vertical skin={look.tiles} size={wide ? 38 : 30} glow={on || (canMove && can)} />
                </motion.button>
              )
            })}
          </AnimatePresence>
        </div>
        {canMove && legal[0]?.kind === 'draw' && (
          <button type="button" className="btn btn-primary" onClick={() => onMove({ kind: 'draw' })}>
            {t('tabletop.domino.draw')}
          </button>
        )}
        {canMove && legal[0]?.kind === 'pass' && (
          <button type="button" className="btn btn-secondary" onClick={() => onMove({ kind: 'pass' })}>
            {t('tabletop.domino.pass')}
          </button>
        )}
      </div>
    </div>
  )
}
