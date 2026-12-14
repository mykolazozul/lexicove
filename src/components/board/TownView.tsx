import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Modal } from '../Modal'
import { TownArt } from './TownArt'
import { AuctionPanel, Holdings, OfferPanel, RivalDeeds, TradeComposer } from './TownPanels'
import { Drift, LOOKS, Skyline } from './TownThemes'
import { townSound, useBoardLook } from '../../lib/board/look'
import { cx } from '../../lib/cx'
import {
  CARDS,
  CELLS,
  GROUPS,
  MAX_LEVEL,
  QUICK_ROUNDS,
  RENT_TIMES,
  SIZE,
  buildable,
  pledgeable,
  redeemable,
  pledgeOf,
  redeemOf,
  tradeable,
  townCompat,
  partnerOf,
  groupCells,
  ownsGroup,
  rentOf,
  sellable,
  worth,
  type Cell,
  type TownEvent,
  type TownMove,
  type TownState,
} from '../../lib/board/town'

/** Each player's colour: their pawn, their flags on the plots they own. */
export const TOWN_COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b'] as const
/** A pawn's step, and how long the dice roll before it sets off. */
export const STEP_MS = 290
export const DICE_MS = 1150

/** Where a square sits on the 8×8 board: Start at the bottom right, round to the left and up. */
function spot(i: number): { r: number; c: number; side: 'b' | 'l' | 't' | 'r' | 'corner' } {
  if (i === 0) return { r: 7, c: 7, side: 'corner' }
  if (i < 7) return { r: 7, c: 7 - i, side: 'b' }
  if (i === 7) return { r: 7, c: 0, side: 'corner' }
  if (i < 14) return { r: 14 - i, c: 0, side: 'l' }
  if (i === 14) return { r: 0, c: 0, side: 'corner' }
  if (i < 21) return { r: 0, c: i - 14, side: 't' }
  if (i === 21) return { r: 0, c: 7, side: 'corner' }
  return { r: i - 21, c: 7, side: 'r' }
}

/** The town's own money: a little golden coin with a house on it. */
export function TownCoin({ className = 'size-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={cx('inline-block shrink-0', className)} aria-hidden="true">
      <defs>
        <radialGradient id="town-coin" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#fff3b0" />
          <stop offset="0.55" stopColor="#f6c445" />
          <stop offset="1" stopColor="#c98a16" />
        </radialGradient>
      </defs>
      <circle cx="10" cy="10" r="9" fill="url(#town-coin)" stroke="#a86f0c" strokeWidth="1" />
      <path d="M6 10.5 L10 6.8 L14 10.5 V14 H6Z" fill="#a86f0c" opacity="0.85" />
    </svg>
  )
}

function Money({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-1 tabular-nums', className)}>
      <TownCoin />
      {value.toLocaleString()}
    </span>
  )
}

/** A number that counts to its new value instead of jumping. */
function useCountUp(value: number): number {
  const [shown, setShown] = useState(value)
  const from = useRef(value)
  useEffect(() => {
    const start = performance.now()
    const a = from.current
    let raf = 0
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 650)
      const eased = 1 - (1 - t) ** 3
      setShown(Math.round(a + (value - a) * eased))
      if (t < 1) raf = requestAnimationFrame(tick)
      else from.current = value
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value])
  return shown
}

/** Small pictures for the squares: what each quarter and each corner is. */
function CellIcon({ cell, className }: { cell: Cell; className?: string }) {
  const g = cell.group !== undefined ? GROUPS[cell.group]!.id : cell.id
  const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  const pic: Record<string, ReactNode> = {
    bakery: <path {...stroke} d="M4 13 Q4 7 10 7 Q16 7 16 13 Z M7 9.5 L8.5 12.5 M10 9 L10 12.5 M13 9.5 L11.5 12.5" />,
    embankment: <path {...stroke} d="M3 14 Q5.5 12 8 14 T13 14 T18 14 M6 11 L14 11 L12.5 8 L7.5 8 Z M10 8 V4.5 L13 6" />,
    market: <path {...stroke} d="M3.5 8 L5 4.5 H15 L16.5 8 Q15 9.5 13.3 8 Q11.6 9.5 10 8 Q8.4 9.5 6.7 8 Q5 9.5 3.5 8 Z M5 9 V15 H15 V9 M8.5 15 V11.5 H11.5 V15" />,
    park: <path {...stroke} d="M10 16 V11 M10 11 C5 11 5 4 10 4 C15 4 15 11 10 11 M6 16 H14" />,
    tech: <path {...stroke} d="M6 6 H14 V14 H6 Z M8.5 8.5 H11.5 V11.5 H8.5 Z M8 4 V6 M12 4 V6 M8 14 V16 M12 14 V16 M4 8 H6 M4 12 H6 M14 8 H16 M14 12 H16" />,
    oldtown: <path {...stroke} d="M6 16 V8 L10 4 L14 8 V16 Z M8.5 16 V12.5 Q10 11 11.5 12.5 V16 M6 8 H14" />,
    hills: <path {...stroke} d="M2.5 15.5 Q7 7 11 11 Q14 8 17.5 15.5 Z M11 8 L13 6.5 L15 8 V10.5 H11 Z" />,
    station: <path {...stroke} d="M6 4 H14 Q15.5 4 15.5 5.5 V12 Q15.5 13.5 14 13.5 H6 Q4.5 13.5 4.5 12 V5.5 Q4.5 4 6 4 Z M4.5 9 H15.5 M7 11.3 H7.1 M13 11.3 H13.1 M6.5 16 L8 13.5 M13.5 16 L12 13.5" />,
    port: <path {...stroke} d="M10 4 V16 M7 7 H13 M4.5 11 Q5 16 10 16 Q15 16 15.5 11 M10 4.5 A1.5 1.5 0 1 1 10 4.4" />,
    post: <path {...stroke} d="M3.5 6 H16.5 V14.5 H3.5 Z M3.5 6 L10 11 L16.5 6" />,
    fair: <path {...stroke} d="M3.5 9 L10 3.5 L16.5 9 M5 9 V15.5 H15 V9 M10 3.5 V9 M7.5 15.5 Q10 11 12.5 15.5" />,
    tax: <path {...stroke} d="M7 5 H13 L12 7.5 Q16 9.5 16 13 Q16 16 10 16 Q4 16 4 13 Q4 9.5 8 7.5 Z M10 10 V14 M8.7 11 H11.3" />,
    toll: <path {...stroke} d="M4 16 V6 M4 7.5 H16 L14.5 10 H4 M7 7.5 L8.5 10 M11 7.5 L12.5 10" />,
    start: <path {...stroke} d="M4 10 H15 M11 6 L15 10 L11 14" />,
    rest: <path {...stroke} d="M4 11 H16 M5 11 V15 M15 11 V15 M4 8 H16 V11 M6 6 Q10 4 14 6" />,
    treasury: <path {...stroke} d="M4 9 Q4 5 10 5 Q16 5 16 9 V15 H4 Z M4 9 H16 M9 9 V11.5 H11 V9" />,
    jam: <path {...stroke} d="M8 4 H12 L15 16 H5 Z M6.4 10 H13.6 M7.4 7 H12.6 M3.5 16 H16.5" />,
  }
  return (
    <svg viewBox="0 0 20 20" className={className} aria-hidden="true">
      {pic[g] ?? pic[cell.kind]}
    </svg>
  )
}

/**
 * Building, in the middle of the town: a crane rises and swings its arm in, the new building grows
 * out of the ground floor by floor in the quarter's colour (a kiosk with an awning, a café whose
 * chimney smokes, a shop with a sign, a mall), then it all settles and fades.
 */
function BuildScene({ level, color }: { level: number; color: string }) {
  const floors = level === 1 ? 1 : level === 2 ? 2 : level === 3 ? 3 : 4
  const w = level === 4 ? 92 : level === 3 ? 60 : level === 2 ? 54 : 40
  const fh = level === 4 ? 17 : 18
  const x = 92 - w / 2
  const ground = 118
  const floor = (k: number) => (
    <motion.g key={k} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, delay: 0.55 + k * 0.32 }}>
      <rect x={x} y={ground - (k + 1) * fh} width={w} height={fh + 0.5} fill={color} stroke="#0006" strokeWidth="1" />
      {Array.from({ length: Math.max(1, Math.floor(w / 16)) }, (_, j) => (
        <rect key={j} x={x + 6 + j * 16} y={ground - (k + 1) * fh + 5} width="8" height="8" rx="1" fill="#fff6c9" stroke="#0003" strokeWidth="0.6" />
      ))}
    </motion.g>
  )
  const top = ground - floors * fh
  const done = 0.55 + floors * 0.32
  return (
    <motion.div
      className="pointer-events-none absolute inset-0 z-10 grid place-items-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 1, 1, 0] }}
      transition={{ duration: done + 1.9, times: [0, 0.08, 0.8, 1] }}
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_60%,rgb(0_0_0/0.45),transparent_70%)]" />
      <svg viewBox="0 0 200 140" className="relative w-[78%]" aria-hidden="true">
        {/* Ground and its shadow. */}
        <ellipse cx="96" cy={ground + 4} rx="80" ry="7" fill="#000" opacity="0.3" />
        <rect x="14" y={ground} width="172" height="5" rx="2.5" fill="#6b5a45" />
        {/* The crane: the mast rises, the arm swings in, the hook comes down and goes up again. */}
        <motion.g style={{ transformBox: 'fill-box', transformOrigin: 'bottom' }} initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 0.4, ease: 'easeOut' }}>
          <rect x="160" y="22" width="6" height={ground - 22} fill="#f5b301" stroke="#7a5600" strokeWidth="0.8" />
          {Array.from({ length: Math.floor((ground - 26) / 10) }, (_, k) => (
            <path key={k} d={`M160 ${26 + k * 10} L166 ${32 + k * 10}`} stroke="#7a5600" strokeWidth="0.8" />
          ))}
        </motion.g>
        <motion.g style={{ transformOrigin: '163px 24px' }} initial={{ rotate: -70, opacity: 0 }} animate={{ rotate: [-70, 4, 0], opacity: 1 }} transition={{ duration: 0.6, delay: 0.3 }}>
          <rect x="70" y="20" width="100" height="5" fill="#f5b301" stroke="#7a5600" strokeWidth="0.8" />
          <rect x="166" y="18" width="12" height="9" fill="#7a5600" />
          <motion.g initial={{ y: 0 }} animate={{ y: [0, top - 44, top - 44, 0] }} transition={{ duration: floors * 0.32 + 0.6, delay: 0.55, times: [0, 0.35, 0.7, 1] }}>
            <line x1="96" y1="25" x2="96" y2="40" stroke="#333" strokeWidth="1" />
            <path d="M93 40 h6 v3 q-3 4 -6 0 z" fill="#555" />
          </motion.g>
        </motion.g>
        {/* The building, floor by floor. */}
        {Array.from({ length: floors }, (_, k) => floor(k))}
        <motion.g initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 14, delay: done }}>
          {level === 1 && (
            <>
              <path d={`M${x - 6} ${top} L${x + w + 6} ${top} L${x + w} ${top - 8} L${x} ${top - 8} Z`} fill="#fff" />
              {[0, 1, 2, 3, 4].map((k) => (
                <path key={k} d={`M${x - 6 + k * ((w + 12) / 5)} ${top} h${(w + 12) / 10} l-1.5 -8 h-${(w + 12) / 10 - 3} z`} fill={color} />
              ))}
            </>
          )}
          {level === 2 && (
            <>
              <path d={`M${x - 4} ${top} L${x + w / 2} ${top - 18} L${x + w + 4} ${top} Z`} fill="#8a3b2e" stroke="#0006" strokeWidth="1" />
              <rect x={x + w - 14} y={top - 20} width="7" height="12" fill="#6b3a2e" />
            </>
          )}
          {level === 3 && (
            <>
              <rect x={x - 2} y={top - 5} width={w + 4} height="5" fill="#fff" />
              <rect x={x + w / 2 - 16} y={top - 15} width="32" height="10" rx="2" fill="#fff" stroke={color} strokeWidth="1.5" />
            </>
          )}
          {level === 4 && (
            <>
              <rect x={x + w / 2 - 14} y={top - 9} width="28" height="9" rx="2" fill="#fff" stroke={color} strokeWidth="1.5" />
              <path d={`M${x + w / 2} ${top - 9} V${top - 22}`} stroke="#fff" strokeWidth="1.5" />
              <motion.path d={`M${x + w / 2} ${top - 22} l10 3 l-10 3 z`} fill="#ef4444" animate={{ skewY: [0, 6, -4, 0] }} transition={{ duration: 1, repeat: 2, delay: done }} />
            </>
          )}
        </motion.g>
        {/* Chimney smoke over the café. */}
        {level === 2 &&
          [0, 1, 2, 3].map((k) => (
            <motion.circle
              key={k}
              cx={x + w - 10.5}
              r={3 + k}
              fill="#d1d5db"
              initial={{ cy: top - 22, opacity: 0 }}
              animate={{ cy: [top - 22, top - 48 - k * 4], cx: [x + w - 10.5, x + w - 4 + k * 3], opacity: [0, 0.75, 0] }}
              transition={{ duration: 1.4, delay: done + 0.2 + k * 0.3, ease: 'easeOut' }}
            />
          ))}
        {/* Dust when it's done. */}
        {[-1, 1].map((d) => (
          <motion.ellipse key={d} cy={ground - 2} rx="8" ry="4" fill="#cbb89a" initial={{ cx: 92, opacity: 0 }} animate={{ cx: [92, 92 + d * 60], opacity: [0, 0.7, 0] }} transition={{ duration: 0.8, delay: done }} />
        ))}
      </svg>
    </motion.div>
  )
}

/** What's built on a plot: one to three little houses, or a mall. */
function Buildings({ level, color }: { level: number; color: string }) {
  if (level === 0) return null
  if (level === MAX_LEVEL)
    return (
      <motion.svg initial={{ scale: 0, y: 6 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 16 }} viewBox="0 0 24 14" className="h-3.5 w-6 drop-shadow-[0_1px_1.5px_rgb(0_0_0/0.5)] sm:h-5 sm:w-8" aria-hidden="true">
        <rect x="2" y="3" width="20" height="11" rx="1.5" fill={color} stroke="#0004" strokeWidth="0.8" />
        <rect x="9" y="0.8" width="6" height="3" rx="0.8" fill="#fff" stroke={color} strokeWidth="0.8" />
        {[5, 9.5, 14, 18.5].map((x) => (
          <rect key={x} x={x - 1.2} y="6" width="2.4" height="2.6" rx="0.4" fill="#fff6c9" />
        ))}
        <rect x="10.5" y="10" width="3" height="4" fill="#fff" />
      </motion.svg>
    )
  return (
    <span className="flex gap-[1px]">
      {Array.from({ length: level }, (_, i) => (
        <motion.svg key={i} initial={{ scale: 0, y: 6 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 15, delay: i * 0.05 }} viewBox="0 0 10 10" className="size-[0.8rem] drop-shadow-[0_1px_1.5px_rgb(0_0_0/0.5)] sm:size-4" aria-hidden="true">
          <path d="M1 5 L5 1.2 L9 5 V9.4 H1 Z" fill={color} stroke="#0005" strokeWidth="0.7" strokeLinejoin="round" />
          <rect x="4" y="6" width="2" height="3.4" fill="#fff" />
        </motion.svg>
      ))}
    </span>
  )
}

const DIE_PIPS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[26, 26], [50, 50], [74, 74]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]],
  6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
}

/** Where each face sits on the cube, and how the cube turns to show it on top (rotateX, rotateY). */
const DIE_FACES: Record<number, { place: string; show: [number, number] }> = {
  1: { place: 'rotateY(0deg)', show: [0, 0] },
  6: { place: 'rotateY(180deg)', show: [0, 180] },
  2: { place: 'rotateY(90deg)', show: [0, -90] },
  5: { place: 'rotateY(-90deg)', show: [0, 90] },
  3: { place: 'rotateX(90deg)', show: [-90, 0] },
  4: { place: 'rotateX(-90deg)', show: [90, 0] },
}

/** One face of the die: ivory with a soft shine, its pips sunk in (the one in red). */
function DieFace({ n, place, shade }: { n: number; place: string; shade: number }) {
  return (
    <div className="absolute inset-0 overflow-hidden rounded-[22%] border border-[#d6d0ea]" style={{ transform: `${place} translateZ(50cqw)`, background: `linear-gradient(140deg, #ffffff, #ece8f8 70%, #dcd6ef)`, boxShadow: `inset 0 0 0 1px #fff, inset 0 -6px 10px rgb(0 0 0 / ${0.08 + shade})`, backfaceVisibility: 'hidden' }}>
      <svg viewBox="0 0 100 100" className="size-full" aria-hidden="true">
        {DIE_PIPS[n]!.map(([x, y], i) => (
          <g key={i}>
            <circle cx={x} cy={y + 1.2} r="9" fill="#fff" opacity="0.8" />
            <circle cx={x} cy={y} r="8.5" fill={n === 1 ? '#d8453a' : '#2a2540'} />
            <circle cx={x - 2.5} cy={y - 2.8} r="2.4" fill="#fff" opacity="0.35" />
          </g>
        ))}
      </svg>
      <div className="absolute inset-0" style={{ background: `rgb(20 10 40 / ${shade})` }} />
    </div>
  )
}

/**
 * A die, a real cube: thrown in from the side, it tumbles through the air, bounces twice and
 * settles showing `value` on top, its shadow growing and shrinking under it. At rest it sits a
 * little turned, so two of its sides show.
 */
function Die({ value, rolling, delay = 0 }: { value: number; rolling: boolean; delay?: number }) {
  const reduce = useReducedMotion()
  const [rx, ry] = DIE_FACES[value]!.show
  // Rest a little turned, so the cube reads as a cube.
  const tilt = { x: rx - 14, y: ry + 18 }
  // Spins on the way: whole turns, so it ends on the right face (from a random start).
  const spin = useMemo(() => ({ x: 360 * (2 + Math.floor(Math.random() * 2)), y: 360 * (1 + Math.floor(Math.random() * 2)), side: Math.random() < 0.5 ? -1 : 1 }), [])
  const throwing = rolling && !reduce
  const T = DICE_MS / 1000 - 0.1
  return (
    <div className="relative size-11 [perspective:420px] [container-type:size] sm:size-14 land:size-10" role="img" aria-label={String(value)}>
      {/* The shadow on the table: small while the die is high, full as it lands. */}
      <motion.span
        className="absolute -bottom-[14%] left-1/2 h-[18%] w-[86%] -translate-x-1/2 rounded-[50%] bg-black/40 blur-[3px]"
        initial={throwing ? { scale: 0.3, opacity: 0, x: `${spin.side * 90}%` } : false}
        animate={{ scale: throwing ? [0.3, 0.45, 1, 0.7, 1, 0.9, 1] : 1, opacity: throwing ? [0, 0.4, 0.9, 0.6, 0.9, 0.8, 0.9] : 0.9, x: '0%' }}
        transition={{ duration: T, delay, times: [0, 0.2, 0.42, 0.56, 0.72, 0.86, 1], ease: 'easeOut', x: { duration: T * 0.42, delay, ease: 'easeOut' } }}
      />
      {/* The flight: in from the side on an arc, then two bounces. */}
      <motion.div
        className="absolute inset-0"
        initial={throwing ? { x: `${spin.side * 170}%`, y: '-90%' } : false}
        animate={throwing ? { x: [`${spin.side * 170}%`, `${spin.side * 60}%`, '0%', '0%', '0%', '0%', '0%'], y: ['-90%', '-140%', '0%', '-38%', '0%', '-10%', '0%'] } : { x: '0%', y: '0%' }}
        transition={{ duration: T, delay, times: [0, 0.2, 0.42, 0.56, 0.72, 0.86, 1], ease: 'easeOut' }}
      >
        <motion.div
          className="absolute inset-0 [transform-style:preserve-3d]"
          initial={throwing ? { rotateX: tilt.x - spin.x, rotateY: tilt.y - spin.y, rotateZ: spin.side * -90 } : false}
          animate={{ rotateX: tilt.x, rotateY: tilt.y, rotateZ: 0 }}
          transition={{ duration: throwing ? T * 0.9 : 0, delay, ease: [0.16, 0.9, 0.3, 1] }}
        >
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <DieFace key={n} n={n} place={DIE_FACES[n]!.place} shade={n === value ? 0 : n === 6 || n === 4 ? 0.22 : 0.1} />
          ))}
        </motion.div>
      </motion.div>
    </div>
  )
}

/** A player's pawn: a glossy piece in their colour. */
function Pawn({ color, active }: { color: string; active: boolean }) {
  return (
    <svg viewBox="0 0 24 30" className={cx('h-full w-auto drop-shadow-[0_3px_3px_rgb(0_0_0/0.5)]', active && 'drop-shadow-[0_0_6px_rgb(255_255_255/0.8)]')} aria-hidden="true">
      <defs>
        <radialGradient id={`pawn-${color.slice(1)}`} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#fff" stopOpacity="0.85" />
          <stop offset="0.35" stopColor={color} />
          <stop offset="1" stopColor={color} stopOpacity="0.75" />
        </radialGradient>
      </defs>
      <ellipse cx="12" cy="27.5" rx="9" ry="2.2" fill="#000" opacity="0.3" />
      <path d="M4 27 Q4 22 9 20.5 Q7 18 8 15.5 L16 15.5 Q17 18 15 20.5 Q20 22 20 27 Z" fill={`url(#pawn-${color.slice(1)})`} stroke="#0003" strokeWidth="0.8" />
      <circle cx="12" cy="9.5" r="6.2" fill={`url(#pawn-${color.slice(1)})`} stroke="#0003" strokeWidth="0.8" />
      <ellipse cx="10" cy="7.5" rx="2.2" ry="1.4" fill="#fff" opacity="0.7" />
    </svg>
  )
}

type Props = {
  state: TownState
  names: string[]
  avatars: ReactNode[]
  /** Which players this screen plays for (to say "you"). */
  mine: number[]
  canMove: boolean
  onMove: (move: TownMove) => void
  /** Players this screen moves for (friends on one device too): who may take back their own trade. */
  controls?: number[]
  /** A bot's line, shown under its purse. */
  talk?: { player: number; node: ReactNode }
}

/**
 * The town: the board round the edge, the town itself in the middle with the dice, what just
 * happened and the buttons, the players' purses above. Pawns walk square by square, the dice
 * tumble, event cards turn over, money counts up and down, houses pop up on the plots.
 */
export function TownView({ state: saved, names, avatars, mine, canMove, onMove, talk, controls }: Props) {
  const state = useMemo(() => townCompat(saved), [saved])
  const { t } = useTranslation()
  const reduce = useReducedMotion()
  const [detail, setDetail] = useState<number | null>(null)
  const [building, setBuilding] = useState(false)
  const [trading, setTrading] = useState(false)
  const theme = useBoardLook((l) => l.town) ?? 'sunset'
  const look = LOOKS[theme] ?? LOOKS.sunset

  // Where each pawn is drawn: it walks to where the state says, a square at a time.
  const [shown, setShown] = useState<number[]>(state.pos)
  const pawnsAt = useRef<number[]>(state.pos)
  const [walking, setWalking] = useState(false)
  const target = useRef(state.pos)
  useEffect(() => {
    target.current = state.pos
    if (reduce) {
      pawnsAt.current = state.pos
      setShown(state.pos)
      return
    }
    const rolledNow = state.events.some((e) => e.kind === 'roll')
    if (rolledNow) townSound('dice')
    const jumps = new Set(state.events.flatMap((e) => (e.kind === 'move' && (e.jump || e.steps < 0) ? [e.player] : [])))
    let alive = true
    setWalking(true)
    let timer = 0
    const step = () => {
      if (!alive) return
      const cur = pawnsAt.current
      let moved = false
      const next = cur.map((p, i) => {
        const goal = target.current[i]!
        if (p === goal) return p
        moved = true
        return jumps.has(i) ? goal : (p + 1) % SIZE
      })
      if (!moved) {
        setWalking(false)
        return
      }
      pawnsAt.current = next
      setShown(next)
      townSound('step')
      timer = window.setTimeout(step, STEP_MS)
    }
    const id = window.setTimeout(step, rolledNow ? DICE_MS : 380)
    return () => {
      alive = false
      window.clearTimeout(id)
      window.clearTimeout(timer)
    }
  }, [state.pos.join(), state.moves]) // eslint-disable-line react-hooks/exhaustive-deps

  // What just happened, shown once the pawn has arrived.
  const [feed, setFeed] = useState<{ moves: number; events: TownEvent[] } | null>(null)
  // Coins flying with the money: from one purse to another, into the Treasury, to and from the bank.
  const root = useRef<HTMLDivElement>(null)
  const purses = useRef<Array<HTMLDivElement | null>>([])
  const pot = useRef<HTMLDivElement>(null)
  const [flights, setFlights] = useState<Flight[]>([])
  const launch = (events: TownEvent[], key: number) => {
    const box = root.current?.getBoundingClientRect()
    if (!box || reduce) return
    const at = (el: Element | null | undefined) => {
      const r = el?.getBoundingClientRect()
      return r ? { x: r.left + r.width / 2 - box.left, y: r.top + r.height / 2 - box.top } : null
    }
    const bank = at(pot.current)
    const purse = (p: number) => at(purses.current[p])
    const out: Flight[] = []
    events.forEach((e, n) => {
      let from: Point | null = null
      let to: Point | null = null
      if (e.kind === 'rent' || e.kind === 'transfer' || e.kind === 'share') [from, to] = [purse(e.player), purse(e.to)]
      else if (e.kind === 'tax' || e.kind === 'pay' || e.kind === 'buy' || e.kind === 'build' || e.kind === 'redeem' || e.kind === 'won') [from, to] = [purse(e.player), bank]
      else if (e.kind === 'treasury' || e.kind === 'salary' || e.kind === 'gain' || e.kind === 'mortgage' || e.kind === 'sell') [from, to] = [bank, purse(e.player)]
      if (from && to && 'amount' in e && e.amount > 0) out.push({ id: `${key}-${n}`, from, to, count: Math.min(7, 2 + Math.round(e.amount / 60)), delay: out.length * 0.25 })
    })
    if (!out.length) return
    setFlights(out)
    window.setTimeout(() => setFlights((f) => (f[0]?.id === out[0]!.id ? [] : f)), 2200)
  }
  useEffect(() => {
    if (!state.events.length) return
    const steps = state.events.reduce((n, e) => (e.kind === 'move' && !e.jump ? n + Math.abs(e.steps) : n), 0)
    const rolledNow = state.events.some((e) => e.kind === 'roll')
    const delay = reduce ? 0 : (rolledNow ? DICE_MS : 150) + steps * STEP_MS
    const events = state.events
    const id = window.setTimeout(() => {
      setFeed({ moves: state.moves, events })
      launch(events, state.moves)
      // What happened, heard as it shows.
      const has = (...kinds: string[]) => events.some((e) => kinds.includes(e.kind))
      if (has('bankrupt')) townSound('bankrupt')
      else if (has('won', 'unsold')) townSound('gavel')
      else if (has('build')) townSound('build')
      else if (has('card')) townSound('card')
      if (has('rent', 'transfer', 'share', 'tax', 'buy', 'pay', 'redeem')) window.setTimeout(() => townSound('coins'), has('card') ? 500 : 0)
      else if (has('salary', 'gain', 'treasury', 'mortgage', 'sell')) window.setTimeout(() => townSound('gain'), has('card') ? 500 : 0)
    }, delay)
    return () => window.clearTimeout(id)
  }, [state.moves]) // eslint-disable-line react-hooks/exhaustive-deps
  const drawn = feed?.events.find((e) => e.kind === 'card') as Extract<TownEvent, { kind: 'card' }> | undefined
  // The card stays up a few seconds, then gets out of the way.
  const [cardGone, setCardGone] = useState<number | null>(null)
  useEffect(() => {
    if (!drawn || !feed) return
    const id = window.setTimeout(() => setCardGone(feed.moves), 3400)
    return () => window.clearTimeout(id)
  }, [feed]) // eslint-disable-line react-hooks/exhaustive-deps
  const card = drawn && cardGone !== feed?.moves ? drawn : undefined
  // Someone going bankrupt: a big moment for everyone at the table.
  const broke = feed?.events.find((e) => e.kind === 'bankrupt') as Extract<TownEvent, { kind: 'bankrupt' }> | undefined
  const [brokeGone, setBrokeGone] = useState<number | null>(null)
  useEffect(() => {
    if (!broke || !feed) return
    const id = window.setTimeout(() => setBrokeGone(feed.moves), 3600)
    return () => window.clearTimeout(id)
  }, [feed]) // eslint-disable-line react-hooks/exhaustive-deps
  const bankrupt = broke && brokeGone !== feed?.moves ? broke : undefined
  const rolled = state.events.find((e) => e.kind === 'roll') as Extract<TownEvent, { kind: 'roll' }> | undefined

  const who = (p: number) => (mine.includes(p) && mine.length === 1 ? t('tabletop.town.you') : names[p] ?? '')
  // Lines about me have their own wording ("you buy", not "you buys"); about something done to me, too.
  const isMe = (p: number | undefined) => p !== undefined && mine.length === 1 && mine.includes(p)
  const aboutMe = (p: number) => (isMe(p) ? '_me' : '')
  const meTo = (p: number, to: number) => (isMe(p) ? '_me' : isMe(to) ? '_to' : '')
  const cellName = (i: number) => t(`tabletop.town.cells.${CELLS[i]!.id}`)
  const line = (e: TownEvent): string | null => {
    switch (e.kind) {
      case 'buy':
        return t(`tabletop.town.log.buy${aboutMe(e.player)}`, { name: who(e.player), cell: cellName(e.cell), amount: e.amount })
      case 'rent':
        return t('tabletop.town.log.rent', { name: who(e.player), to: who(e.to), amount: e.amount, cell: cellName(e.cell) })
      case 'salary':
        return t('tabletop.town.log.salary', { name: who(e.player), amount: e.amount })
      case 'tax':
        return t(`tabletop.town.log.tax${aboutMe(e.player)}`, { name: who(e.player), amount: e.amount })
      case 'treasury':
        return t(`tabletop.town.log.treasury${aboutMe(e.player)}`, { name: who(e.player), amount: e.amount })
      case 'gain':
        return t('tabletop.town.log.gain', { name: who(e.player), amount: e.amount })
      case 'pay':
        return t('tabletop.town.log.pay', { name: who(e.player), amount: e.amount })
      case 'transfer':
        return t('tabletop.town.log.transfer', { name: who(e.player), to: who(e.to), amount: e.amount })
      case 'build':
        return t(`tabletop.town.log.build${e.level}${aboutMe(e.player)}`, { name: who(e.player), cell: cellName(e.cell) })
      case 'sell':
        return t(`tabletop.town.log.sell${aboutMe(e.player)}`, { name: who(e.player), cell: cellName(e.cell), amount: e.amount })
      case 'jam':
        return t(`tabletop.town.log.jam${aboutMe(e.player)}`, { name: who(e.player) })
      case 'skipped':
        return t(`tabletop.town.log.skipped${aboutMe(e.player)}`, { name: who(e.player) })
      case 'freed':
        return t(`tabletop.town.log.freed${aboutMe(e.player)}`, { name: who(e.player) })
      case 'bankrupt':
        return t(`tabletop.town.log.bankrupt${aboutMe(e.player)}`, { name: who(e.player) })
      case 'mortgage':
        return t(`tabletop.town.log.mortgage${aboutMe(e.player)}`, { name: who(e.player), cell: cellName(e.cell), amount: e.amount })
      case 'redeem':
        return t(`tabletop.town.log.redeem${aboutMe(e.player)}`, { name: who(e.player), cell: cellName(e.cell), amount: e.amount })
      case 'auction':
        return t('tabletop.town.log.auction', { cell: cellName(e.cell) })
      case 'bid':
        return t(`tabletop.town.log.bid${aboutMe(e.player)}`, { name: who(e.player), amount: e.amount })
      case 'fold':
        return t(`tabletop.town.log.fold${aboutMe(e.player)}`, { name: who(e.player) })
      case 'won':
        return t(`tabletop.town.log.won${aboutMe(e.player)}`, { name: who(e.player), cell: cellName(e.cell), amount: e.amount })
      case 'unsold':
        return t('tabletop.town.log.unsold', { cell: cellName(e.cell) })
      case 'offer':
        return t(`tabletop.town.log.offer${meTo(e.player, e.to)}`, { name: who(e.player), to: who(e.to) })
      case 'accepted':
        return t(`tabletop.town.log.accepted${aboutMe(e.player)}`, { name: who(e.player) })
      case 'declined':
        return t(`tabletop.town.log.declined${aboutMe(e.player)}`, { name: who(e.player) })
      case 'withdrawn':
        return t(`tabletop.town.log.withdrawn${aboutMe(e.player)}`, { name: who(e.player) })
      case 'partners':
        return t(`tabletop.town.log.partners${meTo(e.player, e.to)}`, { name: who(e.player), to: who(e.to), group: t(`tabletop.town.groups.${GROUPS[e.group]!.id}`) })
      case 'share':
        return t(`tabletop.town.log.share${meTo(e.player, e.to)}`, { name: who(e.player), to: who(e.to), amount: e.amount })
      default:
        return null
    }
  }
  const lines = (feed?.events ?? []).map(line).filter((l): l is string => Boolean(l))

  const me = state.turn
  const holder = mine.length === 1 ? mine[0]! : state.turn
  const others = Array.from({ length: state.players }, (_, i) => i).filter((i) => i !== holder)
  const rival = (p: number) => <RivalDeeds key={p} state={state} player={p} name={names[p] ?? ''} avatar={avatars[p]} onOpen={(cell) => setDetail(cell)} />
  const here = state.pos[me]!
  const hereCell = CELLS[here]!
  const canBuild = canMove && !walking ? buildable(state) : []
  const settled = !walking && (state.events.length === 0 || feed?.moves === state.moves)
  const busy = !settled && state.events.length > 0

  // Money changes float up beside each purse.
  const deltas = useMemo(() => {
    const d = new Array(state.players).fill(0) as number[]
    for (const e of feed?.events ?? []) {
      if (e.kind === 'buy' || e.kind === 'tax' || e.kind === 'pay' || e.kind === 'build') d[e.player] = d[e.player]! - e.amount
      if (e.kind === 'salary' || e.kind === 'treasury' || e.kind === 'gain' || e.kind === 'sell' || e.kind === 'mortgage') d[e.player] = d[e.player]! + e.amount
      if (e.kind === 'redeem' || e.kind === 'won') d[e.player] = d[e.player]! - e.amount
      if (e.kind === 'rent' || e.kind === 'transfer' || e.kind === 'share') {
        d[e.player] = d[e.player]! - e.amount
        d[e.to] = d[e.to]! + e.amount
      }
    }
    return d
  }, [feed, state.players])

  return (
    // A phone turned sideways: the board on the left as tall as the screen; the purses, your deeds
    // and the others' on the right, that side scrolling on its own.
    <div ref={root} className="relative flex flex-col gap-3 land:grid land:grid-cols-[auto_minmax(0,1fr)] land:grid-rows-[auto_minmax(0,1fr)] land:items-start land:gap-x-3 land:gap-y-2">
      <CoinFlights flights={flights} />
      {/* The players' purses. */}
      <div className={cx('grid gap-1.5 sm:gap-2 land:col-start-2 land:row-start-1 land:gap-1.5', state.players > 2 && 'land:grid-cols-2!', state.players === 2 ? 'grid-cols-2' : state.players === 3 ? 'grid-cols-3' : 'grid-cols-4')}>
        {names.slice(0, state.players).map((name, p) => (
          <Purse key={p} purseRef={(el) => { purses.current[p] = el }} name={name} avatar={avatars[p]} color={TOWN_COLORS[p]!} money={state.money[p]!} worth={worth(state, p)} out={state.out[p]!} active={state.turn === p && state.winner === null} delta={deltas[p]!} deltaKey={feed?.moves ?? 0} plots={CELLS.flatMap((c, i) => (state.owner[i] === p && c.group !== undefined ? [GROUPS[c.group]!.color] : state.owner[i] === p ? ['#94a3b8'] : []))}>
            {talk?.player === p && talk.node}
          </Purse>
        ))}
      </div>

      {/* The board, with the other players' deeds at its sides on a wide screen. */}
      <div className="xl:grid xl:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_minmax(0,15rem)] xl:items-start xl:gap-5 land:col-start-1 land:row-span-2 land:row-start-1">
      <aside className="hidden flex-col gap-3 xl:flex">{others.filter((_, k) => k % 2 === 0).map(rival)}</aside>
      <div className="relative mx-auto aspect-square w-full max-w-[min(44rem,calc(100dvh-13rem))] min-w-[min(100%,20rem)] select-none land:w-[calc(100dvh-4.5rem)] land:max-w-none land:min-w-0">
        <div className="absolute inset-0 grid grid-cols-[1.35fr_repeat(6,1fr)_1.35fr] grid-rows-[1.35fr_repeat(6,1fr)_1.35fr] gap-[2px] overflow-hidden rounded-[1.25rem] border p-[2px] shadow-[0_20px_50px_-12px_rgb(0_0_0/0.6)]" style={{ background: look.frame, borderColor: look.frame }}>
          {CELLS.map((cell, i) => (
            <Square key={i} i={i} cell={cell} state={state} name={cellName(i)} square={look.square} onOpen={() => setDetail(i)} />
          ))}
          {/* The town in the middle. */}
          <div className="relative col-start-2 col-end-8 row-start-2 row-end-8 overflow-hidden rounded-md [container-type:size]">
            <Skyline theme={theme} />
            <Drift theme={theme} />
            {(() => {
              const built = !reduce && feed?.events.find((e): e is Extract<TownEvent, { kind: 'build' }> => e.kind === 'build')
              return built ? <BuildScene key={feed!.moves} level={built.level} color={GROUPS[CELLS[built.cell]!.group!]!.color} /> : null
            })()}
            <div className="relative flex h-full flex-col items-center justify-center gap-[3%] p-[4%] text-center land:gap-[2%]">
              <div ref={pot} className="flex items-center gap-2 rounded-full bg-black/35 px-3 py-1 text-[0.7rem] font-semibold text-white backdrop-blur sm:text-xs">
                <CellIcon cell={CELLS[14]!} className="size-3.5" />
                {t('tabletop.town.pot')}: <Money value={state.pot} />
                {state.variant === 'townQuick' && <span className="text-white/70">· {t('tabletop.town.round', { round: Math.min(state.round, QUICK_ROUNDS), total: QUICK_ROUNDS })}</span>}
              </div>

              <div className="flex gap-3">
                <Die value={state.dice?.[0] ?? rolled?.dice[0] ?? 5} rolling={Boolean(rolled)} key={`a${state.moves}`} />
                <Die value={state.dice?.[1] ?? rolled?.dice[1] ?? 3} rolling={Boolean(rolled)} delay={0.08} key={`b${state.moves}`} />
              </div>

              <div className="flex min-h-[2.6rem] w-full max-w-[22rem] flex-col items-center justify-center gap-0.5 sm:min-h-[3.4rem] land:min-h-[2.2rem]">
                <AnimatePresence mode="popLayout">
                  {settled && lines.length > 0 ? (
                    <motion.div key={feed!.moves} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="flex flex-col gap-0.5">
                      {lines.slice(-2).map((l, i) => (
                        <p key={i} className="rounded-full bg-black/45 px-3 py-0.5 text-[0.68rem] leading-snug font-medium text-white backdrop-blur sm:text-sm">
                          {l}
                        </p>
                      ))}
                    </motion.div>
                  ) : (
                    <motion.p key="turn" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="rounded-full bg-black/40 px-3 py-1 text-xs font-semibold text-white backdrop-blur sm:text-sm">
                      {state.winner !== null ? '' : canMove && state.phase === 'buy' && settled ? t('tabletop.town.offer', { cell: cellName(here) }) : canMove ? t('tabletop.town.yourMove') : t('tabletop.town.theirMove', { name: names[me] })}
                    </motion.p>
                  )}
                </AnimatePresence>
              </div>

              {canMove && state.winner === null && !state.auction && !state.offer && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {state.phase === 'roll' && (
                    <motion.button whileTap={{ scale: 0.94 }} type="button" disabled={busy} className="btn btn-primary h-10 px-5 text-sm shadow-[var(--shadow-accent)] sm:h-11 land:h-8 sm:text-base" onClick={() => onMove({ kind: 'roll' })}>
                      {state.skip[me] ? t('tabletop.town.waitJam') : t('tabletop.town.roll')}
                    </motion.button>
                  )}
                  {state.phase === 'buy' && settled && (
                    <>
                      <motion.button initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} whileTap={{ scale: 0.94 }} type="button" disabled={state.money[me]! < hereCell.price!} title={state.money[me]! < hereCell.price! ? t('tabletop.town.short') : undefined} className="btn btn-primary h-10 px-4 text-sm sm:h-11 land:h-8" onClick={() => onMove({ kind: 'buy' })}>
                        {t('tabletop.town.buy')} <Money value={hereCell.price!} />
                      </motion.button>
                      <button type="button" className="btn h-10 bg-black/40 px-4 text-sm text-white backdrop-blur hover:bg-black/55 sm:h-11 land:h-8" onClick={() => onMove({ kind: 'skip' })}>
                        {t('tabletop.town.toAuction')}
                      </button>
                    </>
                  )}
                  {state.phase === 'act' && settled && (
                    <motion.button initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} whileTap={{ scale: 0.94 }} type="button" className="btn btn-primary h-10 px-5 text-sm sm:h-11 land:h-8" onClick={() => onMove({ kind: 'end' })}>
                      {state.dice && state.dice[0] === state.dice[1] && state.doubles > 0 && !state.skip[me] ? t('tabletop.town.again') : t('tabletop.town.end')}
                    </motion.button>
                  )}
                  {state.phase !== 'buy' && settled && Array.from({ length: state.players }, (_, i) => i).some((i) => i !== me && !state.out[i]) && (tradeable(state, me).length > 0 || state.players > 1) && (
                    <button type="button" className="btn h-10 bg-black/40 px-4 text-sm text-white backdrop-blur hover:bg-black/55 sm:h-11 land:h-8" onClick={() => setTrading(true)}>
                      {t('tabletop.town.tradeButton')}
                    </button>
                  )}
                  {canBuild.length > 0 && state.phase !== 'buy' && settled && (
                    <button type="button" className="btn h-10 bg-white/90 px-4 text-sm text-[#2a2540] hover:bg-white sm:h-11 land:h-8" onClick={() => setBuilding(true)}>
                      {t('tabletop.town.build')}
                    </button>
                  )}
                </div>
              )}
            </div>

            {state.auction && settled && <AuctionPanel state={state} names={names} canMove={canMove} onMove={onMove} />}
            {state.offer && settled && <OfferPanel state={state} names={names} mine={mine} canMove={canMove} canCancel={!canMove && (controls ?? mine).includes(state.offer.from)} onMove={onMove} />}
            <AnimatePresence>
              {bankrupt && (
                <motion.div
                  key={`broke${feed!.moves}`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="pointer-events-none absolute inset-0 z-20 grid place-items-center bg-[#1a0f16]/70 backdrop-blur-[2px]"
                >
                  {/* Coins falling out of a cracked piggy bank. */}
                  {Array.from({ length: 10 }, (_, k) => (
                    <motion.span key={k} className="absolute top-1/2 left-1/2" initial={{ x: 0, y: 0, opacity: 1 }} animate={{ x: (k - 4.5) * 22, y: [0, -40 - (k % 3) * 15, 160], opacity: [1, 1, 0], rotate: k * 70 }} transition={{ duration: 1.6, delay: 0.3 + k * 0.05, ease: 'easeIn' }}>
                      <TownCoin className="size-5" />
                    </motion.span>
                  ))}
                  <motion.div initial={{ scale: 0.5, rotate: -8 }} animate={{ scale: [0.5, 1.15, 1], rotate: [-8, 4, 0] }} transition={{ duration: 0.6 }} className="flex flex-col items-center gap-1 rounded-2xl border-2 border-[#ef4444] bg-[#fff1f1] px-5 py-3 text-center text-[#7f1d1d] shadow-[0_18px_40px_rgb(0_0_0/0.5)]">
                    <svg viewBox="0 0 64 48" className="h-12 w-16" aria-hidden="true">
                      <ellipse cx="32" cy="27" rx="24" ry="17" fill="#f9a8d4" stroke="#2a2540" strokeWidth="2" />
                      <path d="M30 10 L34 22 L28 28 L33 42" fill="none" stroke="#2a2540" strokeWidth="2.2" strokeLinejoin="round" />
                      <circle cx="20" cy="23" r="2.2" fill="#2a2540" />
                      <path d="M50 22 Q58 20 58 28 Q58 34 52 32" fill="#f9a8d4" stroke="#2a2540" strokeWidth="2" />
                      <path d="M16 42 V47 M44 42 V47" stroke="#2a2540" strokeWidth="3" strokeLinecap="round" />
                      <rect x="26" y="6" width="12" height="3" rx="1.5" fill="#2a2540" />
                    </svg>
                    <p className="font-display text-lg leading-tight font-bold sm:text-2xl">{t('tabletop.town.brokeTitle', { name: names[bankrupt.player] })}</p>
                    <p className="text-xs sm:text-sm">{bankrupt.to !== null ? t('tabletop.town.brokeTo', { name: names[bankrupt.to] }) : t('tabletop.town.brokeTown')}</p>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
            {/* An event card, turned over in the middle. */}
            <AnimatePresence>
              {card && settled && !state.auction && !state.offer && (
                <motion.div
                  key={`card${feed!.moves}`}
                  initial={reduce ? { opacity: 0 } : { rotateY: 180, scale: 0.6, opacity: 0 }}
                  animate={{ rotateY: 0, scale: 1, opacity: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ type: 'spring', stiffness: 220, damping: 20 }}
                  className="pointer-events-none absolute inset-x-[12%] top-[8%] z-10 rounded-2xl border-2 border-white/70 bg-gradient-to-br from-[#fff8e7] to-[#ffe2b8] p-3 text-center text-[#3b2a14] shadow-[0_18px_40px_rgb(0_0_0/0.45)] sm:p-4"
                  style={{ transformPerspective: 800 }}
                >
                  <TownArt id={card.card} className="mx-auto -mt-1 mb-1 size-14 drop-shadow-[0_2px_2px_rgb(0_0_0/0.2)] sm:size-20" />
                  <p className="text-[0.6rem] font-bold tracking-[0.18em] text-[#b0661a] uppercase sm:text-xs">{t('tabletop.town.cardTitle')}</p>
                  <p className="mt-1 font-display text-sm leading-snug font-semibold sm:text-lg">{t(`tabletop.town.cards.${card.card}`)}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* The pawns, over the board. */}
        <div className="pointer-events-none absolute inset-0">
          {shown.map((at, p) =>
            state.out[p] ? null : <PawnAt key={p} at={at} player={p} players={state.players} pos={shown} active={state.turn === p} />,
          )}
        </div>
      </div>
      <aside className="hidden flex-col gap-3 xl:flex">{others.filter((_, k) => k % 2 === 1).map(rival)}</aside>
      </div>

      {/* Your deeds under the board (in a game on one device, the one whose turn it is). */}
      <div className="flex flex-col gap-3 land:col-start-2 land:row-start-2 land:max-h-[calc(100dvh-9rem)] land:overflow-y-auto land:overscroll-contain land:pr-1">
      <Holdings state={state} player={holder} names={names} title={mine.length === 1 ? t('tabletop.town.yourHoldings') : t('tabletop.town.holdingsOf', { name: names[holder] })} onOpen={(cell) => setDetail(cell)} />
      {/* The other players' deeds, below on narrower screens. */}
      {others.length > 0 && <div className="grid gap-3 sm:grid-cols-2 xl:hidden land:grid-cols-1">{others.map(rival)}</div>}
      </div>

      <TradeComposer key={trading ? 'open' : 'closed'} open={trading} onClose={() => setTrading(false)} state={state} names={names} onMove={onMove} />

      <CellSheet i={detail} state={state} names={names} canMove={canMove && !walking} onClose={() => setDetail(null)} onMove={onMove} />

      <Modal open={building} onClose={() => setBuilding(false)} title={t('tabletop.town.buildTitle')}>
        <ul className="flex flex-col gap-2">
          {canBuild.map((i) => {
            const c = CELLS[i]!
            return (
              <li key={i}>
                <button
                  type="button"
                  className="flex w-full items-center gap-3 rounded-control border border-line bg-surface p-3 text-left hover:border-accent/50"
                  onClick={() => {
                    onMove({ kind: 'build', cell: i })
                    if (buildable({ ...state, money: state.money.map((m, k) => (k === state.turn ? m - c.build! : m)) }).length <= 1) setBuilding(false)
                  }}
                >
                  <span className="grid size-12 shrink-0 place-items-center rounded-control bg-white/90" style={{ boxShadow: `inset 0 -4px 0 ${GROUPS[c.group!]!.color}` }}>
                    <TownArt id={c.id} className="size-9" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{cellName(i)}</span>
                    <span className="block text-xs text-muted">{t(`tabletop.town.levels.${state.level[i]! + 1}`)} · {t('tabletop.town.rentNow', { amount: c.rent! * RENT_TIMES[state.level[i]! + 1]! })}</span>
                  </span>
                  <Money value={c.build!} className="font-semibold" />
                </button>
              </li>
            )
          })}
        </ul>
      </Modal>
    </div>
  )
}

function Purse({ purseRef, name, avatar, color, money, worth: total, out, active, delta, deltaKey, plots, children }: { purseRef?: (el: HTMLDivElement | null) => void; name: string; avatar: ReactNode; color: string; money: number; worth: number; out: boolean; active: boolean; delta: number; deltaKey: number; plots: string[]; children?: ReactNode }) {
  const { t } = useTranslation()
  const shown = useCountUp(money)
  return (
    <div
      ref={purseRef}
      className={cx('relative flex min-w-0 flex-col items-center gap-1 rounded-control border px-1.5 py-1.5 text-center transition-[border-color,background-color,box-shadow] duration-300 sm:flex-row sm:gap-2 sm:px-2.5 sm:py-2 sm:text-left', active ? 'bg-surface shadow-[0_0_0_1px_var(--accent),0_8px_24px_-10px_var(--accent)]' : 'border-line bg-surface/60', out && 'opacity-45 grayscale')}
      style={active ? { borderColor: 'var(--accent)' } : undefined}
    >
      <span className="relative shrink-0">
        {avatar}
        <span className="absolute -right-1 -bottom-1 size-3.5 rounded-full ring-2 ring-surface" style={{ background: color }} />
      </span>
      <span className="w-full min-w-0 flex-1">
        <span className="block truncate text-[0.68rem] font-semibold sm:text-sm">{name}</span>
        <span className="flex items-center justify-center gap-1.5 text-xs font-bold sm:justify-start sm:text-sm">
          {out ? <span className="text-danger">{t('tabletop.town.bankrupt')}</span> : <Money value={shown} />}
        </span>
        <span className="mt-0.5 flex h-1.5 justify-center gap-[2px] sm:justify-start" title={t('tabletop.town.worth', { amount: total })}>
          {plots.slice(0, 14).map((c, i) => (
            <span key={i} className="h-full w-1.5 rounded-sm" style={{ background: c }} />
          ))}
        </span>
      </span>
      <AnimatePresence>
        {delta !== 0 && (
          <motion.span
            key={deltaKey}
            initial={{ opacity: 0, y: 6, scale: 0.8 }}
            animate={{ opacity: [0, 1, 1, 0], y: -18, scale: 1 }}
            transition={{ duration: 1.8, times: [0, 0.15, 0.75, 1] }}
            className={cx('pointer-events-none absolute top-1 right-2 rounded-full px-1.5 text-xs font-bold tabular-nums', delta > 0 ? 'bg-success/20 text-success' : 'bg-danger/20 text-danger')}
          >
            {delta > 0 ? '+' : '−'}
            {Math.abs(delta)}
          </motion.span>
        )}
      </AnimatePresence>
      {children}
    </div>
  )
}

function Square({ i, cell, state, name, square, onOpen }: { i: number; cell: Cell; state: TownState; name: string; square: string; onOpen: () => void }) {
  const { r, c, side } = spot(i)
  const owner = state.owner[i]!
  const group = cell.group !== undefined ? GROUPS[cell.group]! : null
  const mate = owner >= 0 && cell.group !== undefined ? partnerOf(state, owner, cell.group) : -1
  const corner = side === 'corner'
  // The colour band sits on the side that faces the town.
  const band = side === 'b' ? 'top' : side === 't' ? 'bottom' : side === 'l' ? 'right' : side === 'r' ? 'left' : null
  const vertical = side === 'l' || side === 'r'
  const cornerBg: Record<string, string> = {
    start: 'linear-gradient(135deg, #fff4d6, #ffd98a)',
    rest: 'linear-gradient(135deg, #e3f7e5, #b6e6bd)',
    treasury: 'linear-gradient(135deg, #fff3c4, #f6c445)',
    jam: 'linear-gradient(135deg, #ffe1d6, #ffab91)',
  }
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group relative flex min-h-0 min-w-0 flex-col items-center justify-center overflow-hidden rounded-[3px] text-[#2a2540] transition-[filter] hover:brightness-105 focus-visible:z-10"
      style={{ gridRow: r + 1, gridColumn: c + 1, background: corner ? cornerBg[cell.id] : square }}
      aria-label={name}
    >
      {group && (
        <span
          className="absolute"
          style={{
            background: `linear-gradient(${vertical ? 90 : 180}deg, ${group.color}, color-mix(in oklab, ${group.color} 75%, black))`,
            ...(band === 'top' ? { top: 0, left: 0, right: 0, height: '22%' } : band === 'bottom' ? { bottom: 0, left: 0, right: 0, height: '22%' } : band === 'left' ? { top: 0, bottom: 0, left: 0, width: '22%' } : { top: 0, bottom: 0, right: 0, width: '22%' }),
          }}
        />
      )}
      {/* The owner's colour: a ring round the square. */}
      {/* Bought: light stripes and a frame in the owner's colour, and their little flag in the corner. */}
      {owner >= 0 && (
        <>
          <span
            className="pointer-events-none absolute inset-0 rounded-[3px]"
            style={{
              // A shared quarter: stripes in both partners' colours.
              background: mate >= 0
                ? `repeating-linear-gradient(135deg, color-mix(in oklab, ${TOWN_COLORS[owner]} 30%, transparent) 0 3px, transparent 3px 6px, color-mix(in oklab, ${TOWN_COLORS[mate]} 30%, transparent) 6px 9px, transparent 9px 12px)`
                : `repeating-linear-gradient(135deg, color-mix(in oklab, ${TOWN_COLORS[owner]} 22%, transparent) 0 3px, transparent 3px 8px)`,
              boxShadow: `inset 0 0 0 2.5px ${TOWN_COLORS[owner]}`,
            }}
          />
          <svg viewBox="0 0 12 14" className="pointer-events-none absolute top-[3px] right-[3px] z-[2] h-[22%] max-h-4 w-auto drop-shadow-[0_1px_1px_rgb(0_0_0/0.35)]" aria-hidden="true">
            <path d="M2 1 V13" stroke="#2a2540" strokeWidth="1.4" strokeLinecap="round" />
            <path d="M2.5 1.5 H11 L9 4.5 L11 7.5 H2.5 Z" fill={TOWN_COLORS[owner]} stroke="#2a2540" strokeWidth="0.8" strokeLinejoin="round" />
          </svg>
          {mate >= 0 && (
            <svg viewBox="0 0 12 14" className="pointer-events-none absolute top-[3px] right-[calc(3px+18%)] z-[2] h-[22%] max-h-4 w-auto drop-shadow-[0_1px_1px_rgb(0_0_0/0.35)]" aria-hidden="true">
              <path d="M2 1 V13" stroke="#2a2540" strokeWidth="1.4" strokeLinecap="round" />
              <path d="M2.5 1.5 H11 L9 4.5 L11 7.5 H2.5 Z" fill={TOWN_COLORS[mate]} stroke="#2a2540" strokeWidth="0.8" strokeLinejoin="round" />
            </svg>
          )}
        </>
      )}
      {/* Pledged to the bank: greyed and striped. */}
      {state.mortgaged[i] && <span className="pointer-events-none absolute inset-0 z-[1] rounded-[3px] bg-[repeating-linear-gradient(135deg,rgb(40_37_64/0.28)_0_4px,transparent_4px_9px)] backdrop-grayscale" />}
      <span className={cx('relative flex flex-col items-center justify-center gap-[2px] px-[2px]', group && (band === 'top' ? 'pt-[22%]' : band === 'bottom' ? 'pb-[22%]' : band === 'left' ? 'pl-[22%]' : 'pr-[22%]'))}>
        {group && state.level[i]! > 0 ? (
          <Buildings level={state.level[i]!} color={group.color} />
        ) : (
          <TownArt id={cell.id} className={cx(corner ? 'size-[62%] max-h-14 max-w-14' : 'size-[80%] max-h-9 max-w-9 sm:size-[62%]', 'drop-shadow-[0_1px_1px_rgb(0_0_0/0.18)]')} />
        )}
        <span className={cx('leading-[1.05] font-semibold', corner ? 'text-[0.5rem] sm:text-[0.62rem]' : 'hidden line-clamp-2 text-[0.5rem] sm:block md:text-[0.58rem]')}>{name}</span>
        {cell.price && owner < 0 && (
          <span className="flex items-center gap-[1px] text-[0.45rem] font-bold text-[#6b5b3a] tabular-nums sm:text-[0.55rem]">
            {cell.price}
          </span>
        )}
      </span>
      {cell.kind === 'treasury' && state.pot > 0 && (
        <span className="absolute top-1 right-1 rounded-full bg-[#a86f0c] px-1 text-[0.5rem] font-bold text-white tabular-nums sm:text-[0.6rem]">{state.pot}</span>
      )}
    </button>
  )
}

/** A pawn on its square; several on one square stand side by side. */
function PawnAt({ at, player, players, pos, active }: { at: number; player: number; players: number; pos: number[]; active: boolean }) {
  const { r, c } = spot(at)
  // The board's tracks: corners 1.35 wide, the rest 1 (out of 8.7).
  const unit = 100 / 8.7
  const offset = (k: number) => (k === 0 ? 0 : 1.35 + (k - 1)) * unit
  const width = (k: number) => (k === 0 || k === 7 ? 1.35 : 1) * unit
  const together = pos.map((p, i) => ({ p, i })).filter((x) => x.p === at && x.i < players)
  const k = together.findIndex((x) => x.i === player)
  const n = together.length
  const dx = n > 1 ? ((k % 2) - 0.5) * 0.42 : 0
  const dy = n > 2 ? (Math.floor(k / 2) - 0.5) * 0.4 : 0
  const left = offset(c) + width(c) * (0.5 + dx)
  const top = offset(r) + width(r) * (0.55 + dy)
  return (
    <motion.div
      className="absolute h-[6.2%] -translate-x-1/2 -translate-y-1/2"
      style={{ zIndex: active ? 6 : 5 }}
      initial={false}
      animate={{ left: `${left}%`, top: `${top}%` }}
      transition={{ type: 'spring', stiffness: 520, damping: 30, mass: 0.6 }}
    >
      <motion.div key={at} className="h-full" initial={{ y: 0 }} animate={{ y: [0, -9, 0] }} transition={{ duration: 0.22, ease: 'easeOut' }}>
        <Pawn color={TOWN_COLORS[player]!} active={active} />
      </motion.div>
    </motion.div>
  )
}

/** One square up close: what it is, its price and rents, who owns it, and building on it. */
function CellSheet({ i, state, names, canMove, onClose, onMove }: { i: number | null; state: TownState; names: string[]; canMove: boolean; onClose: () => void; onMove: (move: TownMove) => void }) {
  const { t } = useTranslation()
  const cell = i === null ? null : CELLS[i]!
  const group = cell?.group !== undefined ? GROUPS[cell.group]! : null
  const owner = i === null ? -1 : state.owner[i]!
  return (
    <Modal open={i !== null} onClose={onClose} title={cell ? t(`tabletop.town.cells.${cell.id}`) : ''}>
      {cell && i !== null && (
        <div className="flex flex-col gap-4">
          <div className="relative flex items-center gap-3 overflow-hidden rounded-card p-4 text-white" style={{ background: group ? `linear-gradient(135deg, ${group.color}, color-mix(in oklab, ${group.color} 55%, black))` : 'linear-gradient(135deg, #5b4bc4, #2c2550)' }}>
            <span className="grid size-20 shrink-0 place-items-center rounded-2xl bg-white/85 shadow-inner">
              <TownArt id={cell.id} className="size-16" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold tracking-wide uppercase opacity-80">{group ? t(`tabletop.town.groups.${group.id}`) : t(`tabletop.town.kinds.${cell.kind}`)}</p>
              <p className="text-sm opacity-90">{t(`tabletop.town.about.${cell.kind}`)}</p>
            </div>
          </div>
          {cell.price && (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
              <dt className="text-muted">{t('tabletop.town.price')}</dt>
              <dd className="text-right font-semibold"><Money value={cell.price} /></dd>
              <dt className="text-muted">{t('tabletop.town.owner')}</dt>
              <dd className="text-right font-semibold">
                {owner >= 0 ? (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full" style={{ background: TOWN_COLORS[owner] }} />
                    {names[owner]}
                  </span>
                ) : (
                  t('tabletop.town.free')
                )}
              </dd>
              {owner >= 0 && cell.group !== undefined && partnerOf(state, owner, cell.group) >= 0 && (
                <>
                  <dt className="text-muted">{t('tabletop.town.sharedWithLabel')}</dt>
                  <dd className="text-right font-semibold">{names[partnerOf(state, owner, cell.group)]}</dd>
                </>
              )}
              {owner >= 0 && (
                <>
                  <dt className="text-muted">{t('tabletop.town.rentHere')}</dt>
                  <dd className="text-right font-semibold"><Money value={rentOf(state, i)} /></dd>
                </>
              )}
            </dl>
          )}
          {cell.kind === 'plot' && (
            <div className="rounded-control border border-line">
              <p className="border-b border-line px-3 py-2 text-xs font-semibold tracking-wide text-subtle uppercase">{t('tabletop.town.rents')}</p>
              <ul className="divide-y divide-line text-sm">
                <li className="flex justify-between px-3 py-1.5"><span>{t('tabletop.town.levels.0')}</span><Money value={cell.rent!} /></li>
                <li className="flex justify-between px-3 py-1.5"><span>{t('tabletop.town.wholeQuarter')}</span><Money value={cell.rent! * 2} /></li>
                {[1, 2, 3, 4].map((l) => (
                  <li key={l} className={cx('flex justify-between px-3 py-1.5', state.level[i] === l && 'bg-accent/10 font-semibold')}>
                    <span>{t(`tabletop.town.levels.${l}`)}</span>
                    <Money value={cell.rent! * RENT_TIMES[l]!} />
                  </li>
                ))}
              </ul>
              <p className="border-t border-line px-3 py-2 text-xs text-muted">{t('tabletop.town.buildCost', { amount: cell.build })}</p>
            </div>
          )}
          {cell.kind === 'station' && <p className="text-sm text-muted">{t('tabletop.town.stationRent')}</p>}
          {cell.kind === 'plot' && owner === state.turn && canMove && (
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-primary flex-1" disabled={!buildable(state).includes(i)} onClick={() => onMove({ kind: 'build', cell: i })}>
                {t('tabletop.town.buildHere')} <Money value={cell.build!} />
              </button>
              {sellable(state).includes(i) && (
                <button type="button" className="btn btn-secondary" onClick={() => onMove({ kind: 'sell', cell: i })}>
                  {t('tabletop.town.sellHere', { amount: Math.floor(cell.build! / 2) })}
                </button>
              )}
              {!ownsGroup(state, owner, cell.group!) && <p className="w-full text-xs text-muted">{t('tabletop.town.needQuarter', { count: groupCells(cell.group!).length })}</p>}
            </div>
          )}
          {cell.price && owner === state.turn && canMove && !state.auction && !state.offer && state.phase !== 'buy' && (
            <div className="flex flex-col gap-1.5 rounded-control border border-line p-3">
              <p className="text-xs text-muted">{state.mortgaged[i] ? t('tabletop.town.pledged') : t('tabletop.town.pledgeHint')}</p>
              {state.mortgaged[i] ? (
                <button type="button" className="btn btn-secondary" disabled={!redeemable(state).includes(i)} onClick={() => onMove({ kind: 'redeem', cell: i })}>
                  {t('tabletop.town.redeem')} <Money value={redeemOf(i)} />
                </button>
              ) : (
                <button type="button" className="btn btn-secondary" disabled={!pledgeable(state).includes(i)} onClick={() => onMove({ kind: 'mortgage', cell: i })}>
                  {t('tabletop.town.mortgage')} <Money value={pledgeOf(i)} />
                </button>
              )}
            </div>
          )}
          {state.mortgaged[i] && owner !== state.turn && <p className="text-sm text-muted">{t('tabletop.town.pledged')}</p>}
        </div>
      )}
    </Modal>
  )
}

/** The event cards' ids, for the rules. */
export const TOWN_CARD_IDS = CARDS.map((c) => c.id)

type Point = { x: number; y: number }
type Flight = { id: string; from: Point; to: Point; count: number; delay: number }

/** Coins arcing from one place to another, one after another, with a little spin. */
function CoinFlights({ flights }: { flights: Flight[] }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-40" aria-hidden="true">
      {flights.flatMap((f) =>
        Array.from({ length: f.count }, (_, k) => {
          const lift = Math.min(90, 30 + Math.hypot(f.to.x - f.from.x, f.to.y - f.from.y) * 0.25)
          return (
            <motion.span
              key={`${f.id}-${k}`}
              className="absolute -mt-2.5 -ml-2.5 size-5"
              initial={{ x: f.from.x, y: f.from.y, scale: 0.4, opacity: 0, rotate: 0 }}
              animate={{
                x: [f.from.x, (f.from.x + f.to.x) / 2 + (k % 2 ? 10 : -10), f.to.x],
                y: [f.from.y, Math.min(f.from.y, f.to.y) - lift, f.to.y],
                scale: [0.5, 1.15, 0.7],
                opacity: [0, 1, 1, 0],
                rotate: [0, 200, 360],
              }}
              transition={{ duration: 0.85, delay: f.delay + k * 0.07, ease: 'easeInOut', opacity: { duration: 0.85, delay: f.delay + k * 0.07, times: [0, 0.15, 0.85, 1] } }}
            >
              <TownCoin className="size-5 drop-shadow-[0_2px_3px_rgb(0_0_0/0.4)]" />
            </motion.span>
          )
        }),
      )}
    </div>
  )
}
