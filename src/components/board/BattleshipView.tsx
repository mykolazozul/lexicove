import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { around, randomFleet, shapeOf, shipAt, validFleet, type Fleet, type ShipMove, type ShipState } from '../../lib/board/battleship'
import { SEAS, seaSound, useBoardLook } from '../../lib/board/look'
import { cx } from '../../lib/cx'
import { RotateCw, Shuffle, Target, Trash2, Zap } from '../icons'

const LETTERS = 'ABCDEFGHIJ'

type Drawn = { cells: number[]; sunk?: boolean; ghost?: 'ok' | 'bad'; faint?: boolean; /** Just sunk: it heels over and goes down. */ sinking?: boolean }

/** How long the shell flies before it lands (s); the mark on the square waits for it. */
const FLIGHT = 0.55

/** A ship drawn over its squares: a hull with a pointed bow, a deck line and a turret per square. */
function Hull({ ship, size, colors }: { ship: Drawn; size: number; colors: { ship: string; hit: string; water: string } }) {
  const cells = [...ship.cells].sort((x, y) => x - y)
  const across = cells.length === 1 || cells[1]! - cells[0]! === 1
  const r0 = Math.floor(cells[0]! / size)
  const c0 = cells[0]! % size
  const len = cells.length
  // Drawn across, then turned for a ship standing down the sea.
  const x0 = 0
  const x1 = len
  const hull = `M${x0 + 0.12} 0.17 L${x1 - 0.45} 0.17 Q${x1 - 0.02} 0.5 ${x1 - 0.45} 0.83 L${x0 + 0.12} 0.83 Q${x0 + 0.02} 0.5 ${x0 + 0.12} 0.17 Z`
  const fill = ship.ghost === 'bad' ? '#e5484d' : ship.sunk ? '#2b2f38' : colors.ship
  const transform = across ? `translate(${c0} ${r0})` : `translate(${c0 + 1} ${r0}) rotate(90)`
  const reduce = useReducedMotion()
  const sinking = ship.sinking && !reduce
  return (
    <g transform={transform} opacity={ship.ghost ? 0.5 : ship.faint ? 0.45 : 1}>
      {sinking && (
        <motion.g initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0] }} transition={{ duration: 1.8, delay: FLIGHT + 0.5 }}>
          {Array.from({ length: Math.max(3, len * 2) }, (_, i) => (
            <motion.circle
              key={i}
              cx={0.3 + (i * (len - 0.5)) / Math.max(3, len * 2)}
              r={0.06 + (i % 3) * 0.025}
              fill="none"
              stroke="rgb(255 255 255 / 0.8)"
              strokeWidth={0.025}
              initial={{ cy: 0.6 }}
              animate={{ cy: [0.6, -0.1 - (i % 2) * 0.2] }}
              transition={{ duration: 1.2, delay: FLIGHT + 0.6 + (i % 4) * 0.15 }}
            />
          ))}
        </motion.g>
      )}
      <motion.g
        style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
        // A sunk ship lies low and heeled over; the one just hit goes there slowly.
        initial={sinking ? { rotate: 0, scale: 1, opacity: 1 } : false}
        animate={sinking ? { rotate: [0, -5, -9], scale: [1, 0.95, 0.88], opacity: [1, 0.95, 0.6] } : ship.sunk ? { rotate: -9, scale: 0.88, opacity: 0.6 } : { rotate: 0, scale: 1, opacity: 1 }}
        transition={{ duration: 1.6, delay: FLIGHT + 0.35, ease: 'easeIn' }}
      >
      <path d={hull} fill={fill} stroke={ship.sunk ? colors.hit : 'rgb(0 0 0 / 0.35)'} strokeWidth={ship.sunk ? 0.07 : 0.04} />
      <line x1={x0 + 0.22} y1={0.5} x2={x1 - 0.5} y2={0.5} stroke="rgb(255 255 255 / 0.22)" strokeWidth={0.04} />
      {Array.from({ length: len }, (_, i) => (
        <circle key={i} cx={x0 + i + 0.48} cy={0.5} r={len === 1 ? 0.15 : 0.13} fill="rgb(255 255 255 / 0.55)" />
      ))}
      {len >= 3 && <rect x={x0 + len / 2 - 0.35} y={0.32} width={0.5} height={0.36} rx={0.06} fill="rgb(255 255 255 / 0.35)" />}
      </motion.g>
    </g>
  )
}

/**
 * A sea grid: the water and its squares, the ships drawn whole over them, and the marks of the
 * shots on top. Every square keeps its size whatever is drawn in it.
 */
function Sea({
  size,
  label,
  render,
  ships = [],
  onCell,
  onHover,
  active,
  small,
  shot,
}: {
  size: number
  label: string
  render: (cell: number) => React.ReactNode
  ships?: Drawn[]
  onCell?: (cell: number) => void
  onHover?: (cell: number | null) => void
  active?: boolean
  small?: boolean
  /** The shot just fired at this sea: a shell flies in from the shooter's side and lands. */
  shot?: { cell: number; result: 'm' | 'h' | 's'; key: string; from: 'below' | 'above' }
}) {
  const look = useBoardLook()
  const sea = SEAS[look.sea]
  const grid = { gridTemplateColumns: `repeat(${size}, 1fr)`, gridTemplateRows: `repeat(${size}, 1fr)` }
  return (
    <div className={cx('flex flex-col gap-1', small ? 'order-first mx-auto w-full max-w-[12rem] md:order-none md:mx-0 md:max-w-[16rem] land:order-none land:mx-0 land:max-w-[8.5rem]' : 'w-full')}>
      <p className="text-xs font-semibold text-muted">{label}</p>
      <div className={cx('relative aspect-square w-full overflow-hidden rounded-control transition-shadow', active && 'shadow-[0_0_0_3px_var(--accent)]')} style={{ background: sea.grid }} onPointerLeave={() => onHover?.(null)}>
        <div className="grid size-full gap-px" style={grid}>
          {Array.from({ length: size * size }, (_, cell) => (
            <button
              key={cell}
              type="button"
              disabled={!onCell}
              onClick={() => onCell?.(cell)}
              onPointerEnter={() => onHover?.(cell)}
              aria-label={`${LETTERS[cell % size]}${Math.floor(cell / size) + 1}`}
              className="min-h-0 min-w-0 enabled:cursor-pointer enabled:hover:brightness-95"
              style={{ background: sea.water }}
            />
          ))}
        </div>
        <svg viewBox={`0 0 ${size} ${size}`} preserveAspectRatio="none" className="pointer-events-none absolute inset-0 size-full" aria-hidden="true">
          {ships.map((ship, i) => (
            <Hull key={ship.cells.join('-') + i} ship={ship} size={size} colors={sea} />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 grid gap-px" style={grid}>
          {Array.from({ length: size * size }, (_, cell) => (
            <span key={cell} className="relative grid min-h-0 min-w-0 place-items-center">
              {render(cell)}
            </span>
          ))}
        </div>
        {shot && <Shot key={shot.key} size={size} cell={shot.cell} result={shot.result} from={shot.from} />}
      </div>
    </div>
  )
}

const WOUND = '#f59e0b'

/**
 * A shell's flight and what it does: it arcs in from the shooter's side (its shadow running
 * straight across the water), then rings spread on the water for a miss, or fire and smoke rise
 * from a hit (bigger when the ship goes down).
 */
function Shot({ size, cell, result, from }: { size: number; cell: number; result: 'm' | 'h' | 's'; from: 'below' | 'above' }) {
  const reduce = useReducedMotion()
  if (reduce) return null
  const x = ((cell % size) + 0.5) * (100 / size)
  const y = (Math.floor(cell / size) + 0.5) * (100 / size)
  const startX = 50
  const startY = from === 'below' ? 112 : -12
  const peak = Math.min(startY, y) - 22
  const c = 100 / size
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* The shadow on the water, straight to the square, growing as the shell comes down. */}
      <motion.span
        className="absolute -translate-1/2 rounded-full bg-black/35 blur-[1px]"
        style={{ width: `${c * 0.5}%`, height: `${c * 0.28}%` }}
        initial={{ left: `${startX}%`, top: `${startY}%`, opacity: 0, scale: 0.4 }}
        animate={{ left: `${x}%`, top: `${y + c * 0.2}%`, opacity: [0, 0.6, 0.8, 0], scale: [0.4, 0.7, 1, 1] }}
        transition={{ duration: FLIGHT, ease: 'linear', opacity: { duration: FLIGHT + 0.05, times: [0, 0.3, 0.95, 1] } }}
      />
      {/* The shell, on an arc. */}
      <motion.span
        className="absolute -translate-1/2 rounded-full"
        style={{ width: `${c * 0.34}%`, aspectRatio: '1', background: 'radial-gradient(circle at 35% 30%, #9aa3ad, #2b3038 70%)', boxShadow: '0 0 0 1px rgb(0 0 0 / 0.4)' }}
        initial={{ left: `${startX}%`, top: `${startY}%`, scale: 1.1, opacity: 1 }}
        animate={{ left: [`${startX}%`, `${(startX + x) / 2}%`, `${x}%`], top: [`${startY}%`, `${peak}%`, `${y}%`], scale: [1.1, 1.6, 0.8], opacity: [1, 1, 1, 0] }}
        transition={{ duration: FLIGHT, ease: 'easeIn', opacity: { duration: FLIGHT + 0.05, times: [0, 0.5, 0.95, 1] } }}
      />
      {result === 'm' &&
        [0, 1, 2].map((k) => (
          <motion.span
            key={k}
            className="absolute -translate-1/2 rounded-full border-2 border-white/80"
            style={{ left: `${x}%`, top: `${y}%`, width: `${c}%`, aspectRatio: '1' }}
            initial={{ scale: 0.2, opacity: 0 }}
            animate={{ scale: [0.2, 1.6 + k * 0.5], opacity: [0.9, 0] }}
            transition={{ duration: 0.9, delay: FLIGHT + k * 0.18, ease: 'easeOut' }}
          />
        ))}
      {result === 'm' &&
        Array.from({ length: 6 }, (_, k) => {
          const a = (k / 6) * Math.PI * 2
          return (
            <motion.span
              key={'d' + k}
              className="absolute size-[1.4%] rounded-full bg-white/90"
              style={{ left: `${x}%`, top: `${y}%` }}
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 1, 0], x: [0, Math.cos(a) * 14], y: [0, Math.sin(a) * 14 - 12, Math.sin(a) * 14] }}
              transition={{ duration: 0.6, delay: FLIGHT, ease: 'easeOut' }}
            />
          )
        })}
      {result !== 'm' && (
        <>
          <motion.span
            className="absolute -translate-1/2 rounded-full"
            style={{ left: `${x}%`, top: `${y}%`, width: `${c * (result === 's' ? 2.2 : 1.5)}%`, aspectRatio: '1', background: 'radial-gradient(circle, #fff7c2 0%, #ffb020 30%, #ff5a1f 55%, transparent 72%)' }}
            initial={{ scale: 0.2, opacity: 0 }}
            animate={{ scale: [0.2, 1.2, 0.9, 0.3], opacity: [0, 1, 0.9, 0] }}
            transition={{ duration: 0.9, delay: FLIGHT, times: [0, 0.2, 0.55, 1] }}
          />
          {Array.from({ length: result === 's' ? 6 : 4 }, (_, k) => (
            <motion.span
              key={k}
              className="absolute -translate-1/2 rounded-full bg-[#3a3f47]/70 blur-[2px]"
              style={{ left: `${x + (k - 1.5) * c * 0.18}%`, top: `${y}%`, width: `${c * (0.5 + (k % 3) * 0.18)}%`, aspectRatio: '1' }}
              initial={{ opacity: 0, y: 0, scale: 0.4 }}
              animate={{ opacity: [0, 0.85, 0], y: [0, -26 - k * 7], scale: [0.4, 1.4] }}
              transition={{ duration: 1.5, delay: FLIGHT + 0.2 + k * 0.12, ease: 'easeOut' }}
            />
          ))}
        </>
      )}
    </div>
  )
}

/** The mark of a shot: a splash for a miss, an orange cross for a wounded ship, a red one for a sunk ship. */
function Marker({ kind, fresh }: { kind: 'm' | 'h' | 's' | 'a'; fresh: boolean }) {
  const look = useBoardLook()
  const sea = SEAS[look.sea]
  const reduce = useReducedMotion()
  const pop = fresh && !reduce ? { initial: { scale: 0.2, opacity: 0 }, animate: { scale: 1, opacity: 1 }, transition: { type: 'spring' as const, stiffness: 500, damping: 18, delay: FLIGHT } } : {}
  if (kind === 'm') return <motion.span {...pop} className="size-[24%] rounded-full" style={{ background: sea.miss }} />
  // Around a sunk ship: no shot was fired, the square is only crossed off, lightly.
  if (kind === 'a')
    return (
      <motion.span
        initial={reduce ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.4, delay: 0.2 }}
        className="absolute inset-0"
        style={{ background: `repeating-linear-gradient(135deg, ${sea.miss}38 0 2px, transparent 2px 6px)` }}
      />
    )
  const color = kind === 'h' ? WOUND : sea.hit
  return (
    <>
      <motion.svg {...pop} viewBox="0 0 100 100" className="absolute size-[72%]" aria-hidden="true">
        <path d="M22 22 L78 78 M78 22 L22 78" stroke={color} strokeWidth={kind === 's' ? 18 : 14} strokeLinecap="round" />
      </motion.svg>
      {fresh && !reduce && <motion.span initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: [0.4, 2.2], opacity: [0.8, 0] }} transition={{ duration: 0.6, delay: FLIGHT }} className="absolute inset-0 rounded-full" style={{ background: color }} />}
    </>
  )
}

/** What the marks mean. */
function Legend() {
  const { t } = useTranslation()
  const look = useBoardLook()
  const sea = SEAS[look.sea]
  const cross = (color: string) => (
    <svg viewBox="0 0 100 100" className="size-3.5" aria-hidden="true">
      <path d="M22 22 L78 78 M78 22 L22 78" stroke={color} strokeWidth="16" strokeLinecap="round" />
    </svg>
  )
  return (
    <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted">
      <li className="inline-flex items-center gap-1.5">
        <span className="size-2 rounded-full" style={{ background: sea.miss }} />
        {t('tabletop.sea.legend.miss')}
      </li>
      <li className="inline-flex items-center gap-1.5">
        <span className="size-3 rounded-sm" style={{ background: `repeating-linear-gradient(135deg, ${sea.miss}66 0 2px, transparent 2px 5px)`, outline: `1px solid ${sea.grid}` }} />
        {t('tabletop.sea.legend.around')}
      </li>
      <li className="inline-flex items-center gap-1.5">
        {cross(WOUND)}
        {t('tabletop.sea.legend.wounded')}
      </li>
      <li className="inline-flex items-center gap-1.5">
        <span className="inline-flex items-center rounded-sm px-0.5" style={{ background: '#2b2f38', outline: `1px solid ${sea.hit}` }}>{cross(sea.hit)}</span>
        {t('tabletop.sea.legend.sunk')}
      </li>
    </ul>
  )
}

/** Placing a fleet: pick a ship, turn it, tap where it starts; or let it be placed at random. */
function Placement({ variant, size, onDone }: { variant: ShipState['variant']; size: number; onDone: (fleet: Fleet) => void }) {
  const { t } = useTranslation()
  const lengths = shapeOf(variant).ships
  const [fleet, setFleet] = useState<Fleet>([])
  const [across, setAcross] = useState(true)
  const [hover, setHover] = useState<number | null>(null)
  const left = useMemo(() => {
    const rest = [...lengths]
    for (const ship of fleet) rest.splice(rest.indexOf(ship.length), 1)
    return rest
  }, [fleet, lengths])
  const [pick, setPick] = useState<number | null>(lengths[0] ?? null)
  useEffect(() => {
    if (pick === null || !left.includes(pick)) setPick(left[0] ?? null)
  }, [left, pick])

  const blocked = new Set(fleet.flatMap((ship) => [...ship, ...around(ship, size)]))
  const preview = hover !== null && pick !== null ? shipAt(hover, pick, across, size) : null
  const previewOk = Boolean(preview && preview.every((c) => !blocked.has(c)))

  function tap(cell: number) {
    const hit = fleet.findIndex((ship) => ship.includes(cell))
    if (hit >= 0) return setFleet(fleet.filter((_, i) => i !== hit))
    if (pick === null) return
    const cells = shipAt(cell, pick, across, size)
    if (!cells || cells.some((c) => blocked.has(c))) return
    setFleet([...fleet, cells])
  }

  const ready = left.length === 0 && validFleet(variant, fleet)
  return (
    // A sideways phone: the sea on the left as tall as the screen, the ships and buttons beside it.
    <div className="mx-auto flex w-full max-w-md flex-col gap-3 land:grid land:max-w-none land:grid-cols-[calc(100dvh-6rem)_minmax(0,1fr)] land:content-center land:items-center land:gap-x-4 land:gap-y-2">
      <p className="text-center text-sm text-muted land:col-start-2 land:row-start-1 land:text-left land:text-xs">{t('tabletop.sea.placeHint')}</p>
      <div className="land:col-start-1 land:row-span-3 land:row-start-1">
      <Sea
        size={size}
        label={t('tabletop.sea.mySea')}
        onCell={tap}
        onHover={setHover}
        ships={[...fleet.map((cells) => ({ cells })), ...(preview ? [{ cells: preview, ghost: previewOk ? ('ok' as const) : ('bad' as const) }] : [])]}
        render={() => null}
      />
      </div>
      <div className="flex flex-wrap items-center justify-center gap-1.5 land:col-start-2 land:justify-start" role="group" aria-label={t('tabletop.sea.ships')}>
        {[...new Set(lengths)].map((length) => {
          const count = left.filter((l) => l === length).length
          return (
            <button key={length} type="button" disabled={!count} aria-pressed={pick === length} onClick={() => setPick(length)} className={cx('flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs', pick === length && count ? 'border-accent bg-accent/12' : 'border-line bg-surface', !count && 'opacity-40')}>
              <span className="flex gap-0.5">
                {Array.from({ length }, (_, i) => (
                  <span key={i} className="size-2.5 rounded-[2px] bg-current" />
                ))}
              </span>
              ×{count}
            </button>
          )
        })}
      </div>
      <div className="flex flex-wrap justify-center gap-2 land:col-start-2 land:justify-start">
        <button type="button" className="btn btn-secondary" onClick={() => setAcross((a) => !a)}>
          <RotateCw className="size-4" />
          {across ? t('tabletop.sea.across') : t('tabletop.sea.down')}
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => setFleet(randomFleet(variant))}>
          <Shuffle className="size-4" />
          {t('tabletop.sea.random')}
        </button>
        {fleet.length > 0 && (
          <button type="button" className="btn btn-secondary" onClick={() => setFleet([])} aria-label={t('tabletop.sea.clear')}>
            <Trash2 className="size-4" />
          </button>
        )}
        <button type="button" className="btn btn-primary" disabled={!ready} onClick={() => onDone(fleet)}>
          {t('tabletop.sea.ready')}
        </button>
      </div>
    </div>
  )
}

/**
 * Sea battle: placing the fleet first, then the enemy's sea to fire at (with the bonus radar and
 * double shot where the rules have them) and my own sea with their shots on it.
 */
export function BattleshipView({ state, seat, fleet, canMove, onMove }: { state: ShipState; seat: 0 | 1; fleet: Fleet | null; canMove: boolean; onMove: (m: ShipMove) => void }) {
  const { t } = useTranslation()
  const [radar, setRadar] = useState(false)
  const enemy: 0 | 1 = seat === 0 ? 1 : 0
  const last = state.last

  useEffect(() => {
    setRadar(false)
  }, [state])

  // Every new shot is heard, whoever fired it (mine, the friend's, the bot's); not on opening.
  const heard = useRef(state.moves)
  useEffect(() => {
    if (state.moves === heard.current) return
    heard.current = state.moves
    const result = state.last?.result
    if (result === 'm') seaSound('miss')
    else if (result === 'h') seaSound('hit')
    else if (result === 's') seaSound('sunk')
  }, [state.moves, state.last])

  if (state.phase === 'place') {
    if (!state.placed[seat] && canMove) return <Placement variant={state.variant} size={state.size} onDone={(ships) => onMove({ kind: 'place', side: seat, ships })} />
    return <p className="py-16 text-center text-sm text-muted">{t('tabletop.sea.waitingPlace')}</p>
  }

  const mine = state.shots[seat]
  const theirs = state.shots[enemy]
  const myShips = new Set((fleet ?? []).flat())
  const scans = state.scans[seat]
  const bonus = state.bonus[seat]

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_16rem] md:items-start land:grid-cols-[minmax(0,1fr)_8.5rem] land:gap-3">
        <Sea
          size={state.size}
          label={t('tabletop.sea.enemySea')}
          active={canMove}
          shot={last && last.side === seat && last.result !== 'scan' ? { cell: last.cell, result: last.result, key: `${state.moves}`, from: 'below' } : undefined}
          ships={[
            ...state.sunk[seat].map((cells) => ({ cells, sunk: true, sinking: last?.side === seat && last.result === 's' && cells.includes(last.cell) })),
            // Once it's over, the ships still afloat are shown too.
            ...(state.winner !== null && state.fleets[enemy] ? state.fleets[enemy]!.filter((cells) => !state.sunk[seat].some((s) => s.join() === cells.join())).map((cells) => ({ cells, faint: true })) : []),
          ]}
          onCell={canMove ? (cell) => (radar ? onMove({ kind: 'radar', cell }) : !mine[cell] && onMove({ kind: 'fire', cell })) : undefined}
          render={(cell) => {
            const v = mine[cell]
            const scan = scans.find((s) => s.cell === cell)
            const fresh = last?.side === seat && last.cell === cell
            return (
              <>
                {v && <Marker kind={v as 'm' | 'h' | 's' | 'a'} fresh={fresh} />}
                {scan && <span className="absolute top-0.5 right-0.5 grid size-[45%] place-items-center rounded-full bg-accent text-[0.6rem] font-bold text-on-accent">{scan.count}</span>}
              </>
            )
          }}
        />
        <Sea
          small
          size={state.size}
          label={t('tabletop.sea.mySea')}
          shot={last && last.side === enemy && last.result !== 'scan' ? { cell: last.cell, result: last.result, key: `${state.moves}`, from: 'above' } : undefined}
          ships={(fleet ?? []).map((cells) => ({ cells, sunk: cells.every((c) => theirs[c] === 's'), sinking: last?.side === enemy && last.result === 's' && cells.includes(last.cell) }))}
          render={(cell) => {
            const v = theirs[cell]
            const fresh = last?.side === enemy && last.cell === cell
            if (!v || (v === 'm' && myShips.has(cell))) return null
            return <Marker kind={v as 'm' | 'h' | 's' | 'a'} fresh={fresh} />
          }}
        />
      </div>
      <div className="flex min-h-9 flex-wrap items-center justify-center gap-2 text-sm">
        <AnimatePresence>
          {last && (last.result === 'h' || last.result === 's') && (
            <motion.span key={`${state.moves}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={cx('rounded-full px-3 py-1 font-semibold', last.result === 'h' ? 'bg-[#f59e0b]/15 text-[#d97706]' : 'bg-danger/15 text-danger')}>
              {t(`tabletop.sea.result.${last.result}`, { cell: `${LETTERS[last.cell % state.size]}${Math.floor(last.cell / state.size) + 1}` })}
            </motion.span>
          )}
        </AnimatePresence>
        {state.variant === 'fleetBonus' && canMove && (
          <>
            <button type="button" disabled={!bonus.radar} aria-pressed={radar} onClick={() => setRadar((r) => !r)} className={cx('inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5', radar ? 'border-accent bg-accent/12' : 'border-line bg-surface', !bonus.radar && 'opacity-40')}>
              <Target className="size-4" />
              {t('tabletop.sea.radar', { count: bonus.radar })}
            </button>
            <button type="button" disabled={!bonus.double || state.extra > 0} onClick={() => onMove({ kind: 'double' })} className={cx('inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5', state.extra > 0 ? 'border-accent bg-accent/12' : 'border-line bg-surface', !bonus.double && state.extra === 0 && 'opacity-40')}>
              <Zap className="size-4" />
              {state.extra > 0 ? t('tabletop.sea.doubleOn') : t('tabletop.sea.double', { count: bonus.double })}
            </button>
          </>
        )}
      </div>
      {state.variant === 'fleetBonus' && <p className={cx('min-h-4 text-center text-xs text-accent', !radar && 'invisible')}>{t('tabletop.sea.radarHint')}</p>}
      <Legend />
    </div>
  )
}
