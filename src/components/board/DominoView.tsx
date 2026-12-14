import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { endSum, legalDominoes, sameTile, teamPoints, type DominoMove, type DominoState, type Tile } from '../../lib/board/dominoes'
import { TABLES, useBoardLook } from '../../lib/board/look'
import { cx } from '../../lib/cx'
import { DominoTile } from './Pieces'

type Play = Extract<DominoMove, { kind: 'play' }>

/** A number that counts up to `to` after `delay` seconds. */
function CountUp({ to, delay }: { to: number; delay: number }) {
  const [shown, setShown] = useState(0)
  useEffect(() => {
    let raf = 0
    const start = performance.now() + delay * 1000
    const tick = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - start) / 700))
      setShown(Math.round(to * k))
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [to, delay])
  return <>{shown}</>
}

/** A tile turning face up: the back first, then (after `delay`) the face, as a card turns. */
function FlipTile({ tile, skin, size, delay }: { tile: Tile; skin: Parameters<typeof DominoTile>[0]['skin']; size: number; delay: number }) {
  return (
    <span className="relative inline-grid [perspective:300px]">
      <motion.span className="grid [transform-style:preserve-3d]" initial={{ rotateY: 180 }} animate={{ rotateY: 0 }} transition={{ duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] }}>
        <span className="[backface-visibility:hidden]">
          <DominoTile a={tile[0]} b={tile[1]} vertical skin={skin} size={size} />
        </span>
        <span className="absolute inset-0 [backface-visibility:hidden] [transform:rotateY(180deg)]">
          <DominoTile a={0} b={0} vertical skin={skin} size={size} back />
        </span>
      </motion.span>
    </span>
  )
}

/**
 * The domino table: the line of tiles on the cloth, the others' hands face down, and the hand of
 * `seat` face up. Tap a tile that fits to play it; one that fits both ends asks which end.
 */
export function DominoView({
  state,
  seat,
  names,
  avatars,
  canMove,
  onMove,
  talk,
}: {
  state: DominoState
  seat: number
  names: string[]
  /** Each player's face, by their name. */
  avatars?: ReactNode[]
  /** A bot's line, shown under that bot's name. */
  talk?: { player: number; node: (align: 'left' | 'center' | 'right') => ReactNode }
  canMove: boolean
  onMove: (m: DominoMove) => void
}) {
  const { t } = useTranslation()
  const look = useBoardLook()
  const reduce = useReducedMotion()
  // Bigger tiles on bigger screens (not on a phone turned sideways: it is short); a long line gets smaller so it stays on the table.
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.innerWidth >= 640 && window.innerHeight > 540)
  useEffect(() => {
    const onResize = () => setWide(window.innerWidth >= 640 && window.innerHeight > 540)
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
  const crowd = others.length > 1
  const fish = state.over?.reason === 'blocked'
  const pipsOf = (i: number) => (state.hands[i] ?? []).reduce((sum, [x, y]) => sum + x + y, 0)
  // The wave goes round the table starting after me; my own hand is counted last.
  const order = (i: number) => (i === seat ? names.length - 1 : others.indexOf(i))
  const fishWinner = (i: number) => state.over?.winner !== null && state.over?.winner !== undefined && (state.pairs ? i % 2 === state.over.winner : i === state.over.winner)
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
    // A phone turned sideways: the table on the left as tall as the screen; the others' fans above
    // my tiles on the right.
    <div className="flex flex-col gap-3 land:grid land:grid-cols-[minmax(0,1fr)_minmax(15rem,19rem)] land:grid-rows-[auto_1fr_auto] land:gap-x-3 land:gap-y-2">
      {/* The others hold their tiles face down, fanned in a half circle as in a hand, swaying a
          little; a tile played flies out of the fan. */}
      {/* Several others share one row on a phone: smaller fans, short names. */}
      <ul className={cx("items-end justify-center gap-y-3", crowd ? "grid grid-cols-3 gap-x-1 sm:flex sm:flex-wrap sm:gap-x-6" : "flex flex-wrap gap-x-6", "land:col-start-2 land:row-start-1 land:gap-x-2 land:gap-y-1")}>
        {others.map((i) => {
          const count = state.hands[i]!.length
          const shown = Math.min(count, 14)
          // Each tile on its own along an arc (the fan turns about a point well below it), so
          // they can be counted; wider for more tiles, never past 100 degrees.
          const step = shown > 1 ? Math.min(11, 100 / (shown - 1)) : 0
          const turn = state.turn === i && !state.over
          // "Fish": nobody can play, so every hand turns face up, player after player, and its
          // pips are counted.
          if (fish && !reduce)
            return (
              <li key={i} className="relative flex min-w-0 flex-col items-center gap-1">
                {talk?.player === i && talk.node('center')}
                <div className="flex flex-wrap justify-center gap-0.5">
                  {state.hands[i]!.map((tile, k) => (
                    <FlipTile key={k} tile={tile} skin={look.tiles} size={wide ? 20 : 15} delay={0.5 + order(i) * 0.35 + k * 0.08} />
                  ))}
                </div>
                <span className={cx('flex max-w-full items-center gap-1.5 rounded-full border py-1', crowd ? 'px-1.5 text-xs sm:px-3 sm:text-sm' : 'px-3 text-sm', fishWinner(i) ? 'border-coin bg-coin/15' : 'border-line bg-surface')}>
                  {avatars?.[i] && <span className="-ml-2 grid shrink-0 place-items-center [&>*]:size-5! [&_img]:size-5! [&_svg]:size-5!">{avatars[i]}</span>}
                <span className={cx("truncate font-semibold", crowd ? "max-w-16 sm:max-w-32" : "max-w-32")}>{avatars?.[i] ? names[i]!.replace(/\s*\(.*\)\s*$/, '') : names[i]}</span>
                  <span className="text-xs font-bold text-coin tabular-nums">
                    <CountUp to={pipsOf(i)} delay={0.6 + order(i) * 0.35} />
                  </span>
                </span>
              </li>
            )
          return (
            <li key={i} className="relative flex min-w-0 flex-col items-center gap-1">
                {talk?.player === i && talk.node('center')}
              <motion.div
                className={cx("relative sm:h-24 sm:w-72 land:h-12 land:w-36", crowd ? "h-12 w-[6.5rem]" : "h-20 w-56")}
                animate={reduce ? undefined : { rotate: turn ? [0, -2, 2, 0] : [0, 0.8, -0.8, 0] }}
                transition={{ duration: turn ? 1.6 : 4, repeat: Infinity, ease: 'easeInOut' }}
                aria-label={t('tabletop.domino.tilesLeft', { count })}
                role="img"
              >
                <AnimatePresence initial={false}>
                  {Array.from({ length: shown }, (_, k) => {
                    const angle = (k - (shown - 1) / 2) * step
                    return (
                      <motion.span
                        key={k}
                        className="absolute bottom-0 left-1/2"
                        style={{ transformOrigin: '50% 320%' }}
                        // A tile taken from the stock drops in from above; one played leaves downwards.
                        initial={reduce ? false : { opacity: 0, y: -50, rotate: angle, x: '-50%', scale: 0.7 }}
                        animate={{ opacity: 1, y: 0, rotate: angle, x: '-50%', scale: 1 }}
                        exit={{ opacity: 0, y: 70, scale: 0.6, transition: { duration: 0.35 } }}
                        transition={{ type: 'spring', stiffness: 260, damping: 22 }}
                      >
                        <DominoTile a={0} b={0} vertical skin={look.tiles} size={wide ? 20 : crowd ? 10 : 16} back />
                      </motion.span>
                    )
                  })}
                </AnimatePresence>
              </motion.div>
              <span className={cx('flex max-w-full items-center gap-1.5 rounded-full border py-1 transition-colors', crowd ? 'px-1.5 text-xs sm:px-3 sm:text-sm' : 'px-3 text-sm', turn ? 'border-accent bg-accent/12' : 'border-line bg-surface')}>
                {avatars?.[i] && <span className="-ml-2 grid shrink-0 place-items-center [&>*]:size-5! [&_img]:size-5! [&_svg]:size-5!">{avatars[i]}</span>}
                <span className={cx("truncate font-semibold", crowd ? "max-w-16 sm:max-w-32" : "max-w-32")}>{avatars?.[i] ? names[i]!.replace(/\s*\(.*\)\s*$/, '') : names[i]}</span>
                {state.pairs && i % 2 === seat % 2 && <span className="text-xs text-accent">{crowd ? '★' : t('tabletop.domino.partner')}</span>}
                <span className="text-xs text-muted tabular-nums">{count}</span>
                {fives && !state.pairs && <span className="text-xs font-semibold text-coin tabular-nums">{state.points[i]}</span>}
              </span>
            </li>
          )
        })}
      </ul>

      <div className="relative grid min-h-64 place-items-center overflow-hidden rounded-card px-4 pt-4 pb-8 shadow-[inset_0_0_40px_rgb(0_0_0/0.45)] sm:min-h-80 land:col-start-1 land:row-span-3 land:row-start-1 land:h-[calc(100dvh-4.5rem)] land:min-h-0" style={{ background: TABLES[look.table] }}>
        <div className="flex min-h-48 flex-wrap content-center items-center justify-center gap-1 sm:min-h-56 land:min-h-0">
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
        <AnimatePresence>
          {fish && !reduce && (
            <motion.div
              key="fish"
              className="pointer-events-none absolute inset-0 grid place-items-center"
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 1, 1, 0.9] }}
              transition={{ duration: 1.2 }}
            >
              <motion.p
                className="flex items-center gap-2 rounded-full bg-black/55 px-5 py-2 font-display text-2xl font-bold text-white shadow-lg backdrop-blur sm:text-3xl"
                initial={{ scale: 0.4, rotate: -8 }}
                animate={{ scale: [0.4, 1.15, 1], rotate: [-8, 3, 0] }}
                transition={{ duration: 0.6 }}
              >
                <motion.span animate={{ rotate: [0, -12, 12, -8, 0] }} transition={{ duration: 1.2, delay: 0.4 }} aria-hidden="true">
                  🐟
                </motion.span>
                {t('tabletop.domino.fish')}
              </motion.p>
            </motion.div>
          )}
        </AnimatePresence>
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
        <p className="text-center text-sm text-muted land:col-start-2 land:row-start-2 land:self-end land:text-xs">
          {state.pairs
            ? t('tabletop.domino.pairsPoints', { us: sides[seat % 2], them: sides[(seat + 1) % 2] })
            : t('tabletop.domino.myPoints', { points: state.points[seat] })}
        </p>
      )}

      <div className="flex flex-col items-center gap-3 land:col-start-2 land:row-start-3 land:gap-2">
        <div className="flex flex-wrap justify-center gap-2 land:gap-1" role="group" aria-label={t('tabletop.domino.hand')}>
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
        {fish && !reduce && (
          <motion.span initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 + order(seat) * 0.35 }} className={cx('rounded-full border px-3 py-1 text-sm font-semibold', fishWinner(seat) ? 'border-coin bg-coin/15 text-coin' : 'border-line bg-surface')}>
            {t('tabletop.pipsLeft', { count: pipsOf(seat) })}
          </motion.span>
        )}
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
