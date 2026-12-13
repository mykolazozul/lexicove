import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { legalBg, pipCount, type BgMove, type BgState, type From } from '../../lib/board/backgammon'
import { BOARD_THEMES, DISC_COLORS, TABLES, useBoardLook } from '../../lib/board/look'
import { cx } from '../../lib/cx'

type Step = Extract<BgMove, { kind: 'step' }>

const W = 1000
const H = 760
const M = 26
const BAR = 56
const TRAY = 70
const PW = (W - 2 * M - BAR - TRAY) / 12
const R = PW * 0.45

/** Where a board point is drawn: column 0–11 from the left, and top or bottom row. */
function place(abs: number): { x: number; top: boolean } {
  // Top row: 12 → 23 left to right; bottom row: 11 → 0 left to right (0 at the bottom right).
  const top = abs >= 12
  const col = top ? abs - 12 : 11 - abs
  const x = M + col * PW + (col >= 6 ? BAR : 0) + PW / 2
  return { x, top }
}

const PIPS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 26], [72, 26], [28, 50], [72, 50], [28, 74], [72, 74]],
}

/** One die, tumbling in when it's rolled. */
function Die({ value, used, rollKey }: { value: number; used: boolean; rollKey: string }) {
  const reduce = useReducedMotion()
  return (
    <motion.svg
      key={rollKey}
      viewBox="0 0 100 100"
      className={cx('size-12 drop-shadow-[0_4px_6px_rgb(0_0_0/0.4)] sm:size-14', used && 'opacity-35')}
      initial={reduce ? false : { rotate: -200, scale: 0.4, y: -30 }}
      animate={{ rotate: 0, scale: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 260, damping: 16 }}
      aria-label={String(value)}
      role="img"
    >
      <rect x="4" y="4" width="92" height="92" rx="18" fill="#fbfaf6" stroke="#cfc8b8" strokeWidth="3" />
      {PIPS[value]!.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="8.5" fill="#1d1d22" />
      ))}
    </motion.svg>
  )
}

/**
 * The backgammon board: points as triangles, checkers stacked on them (a number when there are
 * more than five), the bar in the middle and the tray for checkers borne off on the right.
 * Tap a checker to see where it can go, then a highlighted point (or the tray) to move it.
 */
export function BackgammonView({ state, canMove, onMove }: { state: BgState; canMove: boolean; onMove: (m: BgMove) => void }) {
  const { t } = useTranslation()
  const look = useBoardLook()
  const colors = BOARD_THEMES[look.board]
  const discs = DISC_COLORS[look.discs]
  const [selected, setSelected] = useState<From | null>(null)
  const legal = useMemo(() => (canMove ? legalBg(state).filter((m): m is Step => m.kind === 'step') : []), [state, canMove])

  useEffect(() => {
    setSelected(null)
  }, [state])
  // With checkers on the bar there's only one place to move from.
  useEffect(() => {
    if (canMove && state.phase === 'move' && legal.length && legal.every((m) => m.from === 'bar')) setSelected('bar')
  }, [legal, canMove, state.phase])

  const fromHere = selected === null ? [] : legal.filter((m) => m.from === selected)
  const sources = new Set(legal.map((m) => m.from))
  const lastTo = new Set(state.steps.map((s) => s.to))
  const lastFrom = new Set(state.steps.map((s) => s.from))

  function tapPoint(abs: number) {
    if (!canMove) return
    const go = fromHere.find((m) => m.to === abs)
    if (go) return onMove(go)
    setSelected(sources.has(abs) ? (selected === abs ? null : abs) : null)
  }
  function tapOff() {
    const go = fromHere.find((m) => m.to === 'off')
    if (go) onMove(go)
  }

  const used = useMemo(() => {
    // Which of the rolled dice are spent (a double shows four dice).
    if (!state.rolled) return []
    const all = state.rolled[0] === state.rolled[1] ? [state.rolled[0], state.rolled[0], state.rolled[0], state.rolled[0]] : [...state.rolled]
    const left = [...state.dice]
    return all.map((d) => {
      const i = left.indexOf(d)
      if (i >= 0) {
        left.splice(i, 1)
        return { d, used: false }
      }
      return { d, used: true }
    })
  }, [state.rolled, state.dice])

  const checker = (side: 0 | 1, x: number, y: number, key: string, label?: number, glow?: boolean) => {
    const rim = discs[side === 0 ? 'w' : 'b'][1]
    return (
      <motion.g key={key} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }} transition={{ duration: 0.2 }} style={{ transformOrigin: `${x}px ${y}px` }}>
        {/* A thick checker: its side below, the face lit from the top left, a groove and a shine. */}
        <circle cx={x + 1.5} cy={y + 5} r={R} fill="#000" opacity={0.3} />
        <circle cx={x} cy={y + 3.5} r={R} fill={rim} />
        <circle cx={x} cy={y} r={R} fill={`url(#bg-face-${side})`} stroke={glow ? '#f6d24a' : rim} strokeWidth={glow ? 5 : 1.5} />
        <circle cx={x} cy={y} r={R * 0.66} fill="none" stroke={rim} strokeOpacity={0.5} strokeWidth={2} />
        <circle cx={x} cy={y} r={R * 0.42} fill="none" stroke={rim} strokeOpacity={0.35} strokeWidth={1.5} />
        <ellipse cx={x - R * 0.32} cy={y - R * 0.36} rx={R * 0.38} ry={R * 0.17} fill="#fff" opacity={side === 0 ? 0.55 : 0.22} transform={`rotate(-25 ${x - R * 0.32} ${y - R * 0.36})`} />
        {label !== undefined && (
          <text x={x} y={y + 9} textAnchor="middle" fontSize="26" fontWeight="700" fill={side === 0 ? '#1d1d22' : '#ffffff'}>
            {label}
          </text>
        )}
      </motion.g>
    )
  }

  const pointsLayer = Array.from({ length: 24 }, (_, abs) => {
    const { x, top } = place(abs)
    const n = state.points[abs]!
    const side: 0 | 1 = n > 0 ? 0 : 1
    const count = Math.abs(n)
    const isTarget = fromHere.some((m) => m.to === abs)
    const isSource = selected === abs
    const tip = top ? M + (H - 2 * M) * 0.42 : H - M - (H - 2 * M) * 0.42
    const base = top ? M : H - M
    const fill = abs % 2 === 0 ? colors.dark : colors.light
    const shown = Math.min(count, 5)
    return (
      <g key={abs} onClick={() => tapPoint(abs)} className={cx(canMove && (sources.has(abs) || isTarget) && 'cursor-pointer')}>
        <rect x={x - PW / 2} y={top ? M : H / 2} width={PW} height={H / 2 - M} fill="transparent" />
        <path d={`M${x - PW / 2 + 3} ${base} L${x + PW / 2 - 3} ${base} L${x} ${tip} Z`} fill={fill} opacity={0.95} stroke={isTarget ? '#f6d24a' : 'none'} strokeWidth={isTarget ? 5 : 0} />
        {isTarget && <circle cx={x} cy={tip + (top ? 26 : -26)} r={10} fill="#f6d24a" />}
        {(lastTo.has(abs) || lastFrom.has(abs)) && <rect x={x - PW / 2 + 4} y={top ? M - 6 : H - M + 2} width={PW - 8} height={4} rx={2} fill="#f6d24a" />}
        <AnimatePresence initial={false}>
          {Array.from({ length: shown }, (_, k) => {
            const y = top ? M + R + k * R * 2 : H - M - R - k * R * 2
            return checker(side, x, y, `${abs}-${side}-${k}`, k === shown - 1 && count > 5 ? count : undefined, isSource && k === shown - 1)
          })}
        </AnimatePresence>
      </g>
    )
  })

  const barX = M + 6 * PW + BAR / 2
  const trayX = W - M - TRAY / 2 + 6
  const offTarget = fromHere.some((m) => m.to === 'off')
  const rollKey = `${state.turns}-${state.rolled?.join('')}`

  return (
    <div className="flex flex-col gap-2">
      <div className="relative overflow-hidden rounded-card shadow-[0_10px_30px_rgb(0_0_0/0.35)]" style={{ background: TABLES[look.table] }}>
        <svg viewBox={`0 0 ${W} ${H}`} className="block w-full touch-manipulation select-none" role="img" aria-label={t('tabletop.boardLabel')}>
          <defs>
            {([0, 1] as const).map((side) => {
              const [face, rim] = discs[side === 0 ? 'w' : 'b']
              return (
                <radialGradient key={side} id={`bg-face-${side}`} cx="0.38" cy="0.32" r="0.75">
                  <stop offset="0" stopColor={face} />
                  <stop offset="0.65" stopColor={face} />
                  <stop offset="1" stopColor={rim} />
                </radialGradient>
              )
            })}
          </defs>
          <rect x={M - 8} y={M - 8} width={W - 2 * M - TRAY + 16} height={H - 2 * M + 16} rx="14" fill="none" stroke="#00000055" strokeWidth="6" />
          {pointsLayer}
          {/* The bar */}
          <rect x={M + 6 * PW} y={M - 8} width={BAR} height={H - 2 * M + 16} fill="#00000040" onClick={() => canMove && sources.has('bar') && setSelected('bar')} />
          <AnimatePresence initial={false}>
            {[0, 1].flatMap((side) =>
              Array.from({ length: Math.min(state.bar[side as 0 | 1], 4) }, (_, k) => checker(side as 0 | 1, barX, side === 0 ? H / 2 + R + 14 + k * R * 1.4 : H / 2 - R - 14 - k * R * 1.4, `bar-${side}-${k}`, k === 0 && state.bar[side as 0 | 1] > 1 ? state.bar[side as 0 | 1] : undefined, selected === 'bar' && side === state.turn)),
            )}
          </AnimatePresence>
          {/* The tray for checkers borne off */}
          <g onClick={tapOff} className={cx(offTarget && 'cursor-pointer')}>
            <rect x={W - M - TRAY + 12} y={M - 8} width={TRAY - 12} height={H - 2 * M + 16} rx="10" fill={offTarget ? '#f6d24a33' : '#00000030'} stroke={offTarget ? '#f6d24a' : 'none'} strokeWidth="4" />
            {[0, 1].map((side) =>
              Array.from({ length: state.off[side as 0 | 1] }, (_, k) => {
                const [face, rim] = discs[side === 0 ? 'w' : 'b']
                const y = side === 0 ? H - M - 6 - k * 13 : M + k * 13
                return <rect key={`off-${side}-${k}`} x={trayX - 20} y={y} width={40} height={10} rx={3} fill={face} stroke={rim} strokeWidth={1.5} />
              }),
            )}
          </g>
        </svg>

        <div className="pointer-events-none absolute inset-y-0 right-[calc(7%+12px)] left-[calc(50%+3%)] flex items-center justify-center gap-2">
          {state.rolled && state.phase === 'move' && used.map((u, i) => <Die key={i} value={u.d} used={u.used} rollKey={`${rollKey}-${i}`} />)}
        </div>
        {canMove && state.phase === 'roll' && (
          <div className="absolute inset-0 grid place-items-center">
            <motion.button type="button" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="btn btn-primary shadow-[var(--shadow-accent)]" onClick={() => onMove({ kind: 'roll' })}>
              🎲 {t('tabletop.bg.roll')}
            </motion.button>
          </div>
        )}
      </div>
      <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted tabular-nums">
        <span>{t('tabletop.bg.pips', { side: t('tabletop.white'), count: pipCount(state, 0) })}</span>
        <span>{t('tabletop.bg.pips', { side: t('tabletop.black'), count: pipCount(state, 1) })}</span>
        {state.blocked !== null && state.phase === 'roll' && <span className="font-semibold text-coin">{t('tabletop.bg.blocked', { side: t(state.blocked === 0 ? 'tabletop.white' : 'tabletop.black') })}</span>}
      </div>
    </div>
  )
}
