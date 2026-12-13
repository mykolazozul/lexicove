import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { cx } from '../../lib/cx'
import { poolSound } from '../../lib/board/look'
import { POCKETS, R, TABLE, freeSpot, simulate, targets, type Ball, type PoolMove, type PoolState } from '../../lib/board/pool'

/** Ball colours: 1-7 solids, 8 black, 9-15 the same colours striped. */
const BALL: Record<number, string> = { 1: '#f5c400', 2: '#1d4ed8', 3: '#dc2626', 4: '#6d28d9', 5: '#ea580c', 6: '#15803d', 7: '#7f1d1d', 8: '#111111' }
export const ballColor = (id: number) => BALL[id > 8 ? id - 8 : id] ?? '#ffffff'

/** A ball, lit from the top left: a solid colour, or white with a coloured band; a number disc. */
export function PoolBall({ id, x, y, r = R, plain, american, upright = 0 }: { id: number; x: number; y: number; r?: number; plain?: boolean; american?: boolean; /** Turns the number back upright on a turned table. */ upright?: number }) {
  const cue = id === 0
  const color = american ? '#b91c1c' : ballColor(id)
  const stripe = !american && id > 8
  const gid = `pb-${cue ? 'cue' : stripe ? 's' : 'f'}-${american ? 'a' : id > 8 ? id - 8 : id}`
  return (
    <g transform={`translate(${x} ${y})`}>
      {!plain && <ellipse cx={r * 0.25} cy={r * 0.35} rx={r * 1.05} ry={r * 0.95} fill="#000" opacity="0.35" />}
      <defs>
        <radialGradient id={gid} cx="0.35" cy="0.3" r="0.75">
          <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
          <stop offset="0.25" stopColor={cue ? '#fffdf5' : stripe ? '#fffdf5' : color} />
          <stop offset="1" stopColor={cue ? '#cfcabd' : stripe ? '#d8d2c4' : shade(color)} />
        </radialGradient>
        {stripe && (
          <radialGradient id={`${gid}-band`} cx="0.35" cy="0.3" r="0.8">
            <stop offset="0" stopColor={color} />
            <stop offset="1" stopColor={shade(color)} />
          </radialGradient>
        )}
      </defs>
      <circle r={r} fill={`url(#${gid})`} />
      {stripe && (
        <>
          <clipPath id={`${gid}-clip`}>
            <circle r={r} />
          </clipPath>
          <rect x={-r} y={-r * 0.52} width={r * 2} height={r * 1.04} fill={`url(#${gid}-band)`} clipPath={`url(#${gid}-clip)`} />
        </>
      )}
      {!cue && (
        <>
          <circle r={r * 0.46} fill="#fff" />
          <text y={r * 0.2} transform={upright ? `rotate(${upright})` : undefined} textAnchor="middle" fontSize={r * (id > 9 ? 0.5 : 0.62)} fontWeight="800" fill="#111" fontFamily="system-ui, sans-serif">
            {id}
          </text>
        </>
      )}
      <ellipse cx={-r * 0.35} cy={-r * 0.42} rx={r * 0.32} ry={r * 0.2} fill="#fff" opacity="0.7" transform={`rotate(-30 ${-r * 0.35} ${-r * 0.42})`} />
    </g>
  )
}

/** Keeps the finger's drag on the element even off it (never fails on a pointer it doesn't know). */
function capture(e: ReactPointerEvent) {
  try {
    ;(e.target as Element).setPointerCapture?.(e.pointerId)
  } catch {
    // A pointer the browser doesn't track: the drag still works while over the element.
  }
}

function shade(hex: string): string {
  const n = parseInt(hex.slice(1), 16)
  const f = (v: number) => Math.round(v * 0.45)
  return `rgb(${f((n >> 16) & 255)}, ${f((n >> 8) & 255)}, ${f(n & 255)})`
}

/** Where a shot along an angle first meets a ball (for the aim line and the ghost ball). */
function aimAt(balls: Ball[], cue: Ball, angle: number): { x: number; y: number; ball: Ball | null } {
  const dx = Math.cos(angle)
  const dy = Math.sin(angle)
  let best = Infinity
  let hit: Ball | null = null
  for (const b of balls) {
    if (b.in || b.id === 0) continue
    const fx = b.x - cue.x
    const fy = b.y - cue.y
    const t = fx * dx + fy * dy
    if (t <= 0) continue
    const d2 = fx * fx + fy * fy - t * t
    const rr = (R * 2) ** 2
    if (d2 > rr) continue
    const back = Math.sqrt(rr - d2)
    if (t - back < best) {
      best = t - back
      hit = b
    }
  }
  if (hit) return { x: cue.x + dx * best, y: cue.y + dy * best, ball: hit }
  // To the cushion.
  const tx = dx > 0 ? (TABLE.w - R - cue.x) / dx : dx < 0 ? (R - cue.x) / dx : Infinity
  const ty = dy > 0 ? (TABLE.h - R - cue.y) / dy : dy < 0 ? (R - cue.y) / dy : Infinity
  const t = Math.min(tx, ty)
  return { x: cue.x + dx * t, y: cue.y + dy * t, ball: null }
}

type Props = { state: PoolState; canMove: boolean; onMove: (move: PoolMove) => void }

/**
 * The table from above: wooden rails with diamonds, cloth, six pockets, the balls. On your turn
 * aim by pointing (or dragging) where the cue ball should go; the aim line shows the first ball it
 * will meet, the ghost of the cue ball there and where both will run; set the strength and the
 * spin below and shoot. A shot plays out frame by frame with its clicks and thuds.
 */
export function PoolView({ state, canMove, onMove }: Props) {
  const { t } = useTranslation()
  const reduce = useReducedMotion()
  const svg = useRef<SVGSVGElement>(null)
  const [angle, setAngle] = useState(0)
  const [power, setPower] = useState(0.55)
  const [spin, setSpin] = useState(0)
  const [frame, setFrame] = useState<Array<[number, number, boolean]> | null>(null)
  const [placing, setPlacing] = useState<{ x: number; y: number } | null>(null)
  const american = state.variant === 'poolAmerican'
  // On a narrow screen the table stands upright, so the balls are twice the size.
  const [upright, setUpright] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)')
    const on = () => setUpright(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  const table = useRef<SVGGElement>(null)

  // Replaying the last shot, frame by frame, with its sounds.
  const playing = frame !== null
  useEffect(() => {
    const last = state.last
    if (!last || reduce) return
    const run = simulate(last.before, last.shot, true)
    let k = 0
    let raf = 0
    let prevT = performance.now()
    const byFrame = new Map<number, typeof run.events>()
    for (const e of run.events) {
      const f = Math.floor(e.step / 4)
      byFrame.set(f, [...(byFrame.get(f) ?? []), e])
    }
    poolSound('cue', last.shot.power)
    const tick = (now: number) => {
      // 60 frames a second, whatever the screen's rate.
      const due = Math.floor((now - prevT) / (1000 / 60))
      if (due > 0) {
        prevT += due * (1000 / 60)
        for (let d = 0; d < due && k < run.frames.length; d++, k++) {
          for (const e of byFrame.get(k) ?? []) poolSound(e.kind === 'pocket' ? 'pocket' : e.kind === 'rail' ? 'rail' : 'hit', e.speed / 400)
        }
        setFrame(run.frames[Math.min(k, run.frames.length - 1)]!)
      }
      if (k < run.frames.length) raf = requestAnimationFrame(tick)
      else setFrame(null)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      setFrame(null)
    }
  }, [state.moves]) // eslint-disable-line react-hooks/exhaustive-deps

  // What's drawn: the replay's frame, or where the balls are.
  const shown: Ball[] = useMemo(() => {
    if (frame && state.last) return state.last.before.map((b, i) => ({ ...b, x: frame[i]![0], y: frame[i]![1], in: frame[i]![2] }))
    if (placing) return state.balls.map((b) => (b.id === 0 ? { ...b, x: placing.x, y: placing.y, in: false } : b))
    return state.balls
  }, [frame, state.balls, state.last, placing])
  const cue = shown.find((b) => b.id === 0)!
  const aiming = canMove && !playing && state.winner === null && !(state.inHand && !state.placed)
  const aim = aiming ? aimAt(shown, cue, angle) : null
  const legal = new Set(targets(state))

  // Aim at the first legal ball when the turn comes round.
  useEffect(() => {
    if (!canMove) return
    const first = state.balls.find((b) => !b.in && legal.has(b.id))
    const c = state.balls.find((b) => b.id === 0)!
    if (first) setAngle(Math.atan2(first.y - c.y, first.x - c.x))
  }, [canMove, state.moves]) // eslint-disable-line react-hooks/exhaustive-deps

  const point = (e: ReactPointerEvent) => {
    const el = svg.current
    if (!el) return null
    const pt = el.createSVGPoint()
    pt.x = e.clientX
    pt.y = e.clientY
    const m = table.current?.getScreenCTM() ?? el.getScreenCTM()
    if (!m) return null
    const p = pt.matrixTransform(m.inverse())
    return { x: p.x, y: p.y }
  }
  const dragging = useRef(false)
  const onDown = (e: ReactPointerEvent) => {
    if (!canMove || playing) return
    dragging.current = true
    capture(e)
    onDrag(e)
  }
  const onDrag = (e: ReactPointerEvent) => {
    if (!dragging.current) return
    const p = point(e)
    if (!p) return
    if (state.inHand && !state.placed) {
      const x = Math.max(R, Math.min(TABLE.w - R, p.x))
      const y = Math.max(R, Math.min(TABLE.h - R, p.y))
      if (freeSpot(state.balls, x, y)) setPlacing({ x, y })
      return
    }
    if (Math.hypot(p.x - cue.x, p.y - cue.y) > 1) setAngle(Math.atan2(p.y - cue.y, p.x - cue.x))
  }
  const onUp = () => {
    dragging.current = false
    if (state.inHand && !state.placed && placing) {
      onMove({ kind: 'place', x: placing.x, y: placing.y })
      setPlacing(null)
    }
  }

  const lastFoul = state.last?.foul
  const pull = 4 + power * 18

  return (
    // A phone turned sideways: the table on the left as tall as the screen, the cue's controls beside it.
    <div className="flex flex-col gap-3 land:flex-row land:items-center land:justify-center">
      <div className={cx('relative mx-auto w-full land:mx-0 land:w-[min(calc((100dvh-7.5rem)*1.85),calc(100vw-15rem))] land:max-w-none land:shrink-0', upright ? 'max-w-[min(100%,calc((100dvh-25rem)*0.56))]' : 'max-w-[min(60rem,calc((100dvh-18rem)*1.85))] min-w-[min(100%,20rem)]')}>
        <svg
          ref={svg}
          viewBox={upright ? `-16 -16 ${TABLE.h + 32} ${TABLE.w + 32}` : `-16 -16 ${TABLE.w + 32} ${TABLE.h + 32}`}
          className={cx('block w-full touch-none select-none', canMove && !playing && 'cursor-crosshair')}
          onPointerDown={onDown}
          onPointerMove={onDrag}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          role="img"
          aria-label={t('tabletop.pool.table')}
        >
          <defs>
            <linearGradient id="pool-wood" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#7a4321" />
              <stop offset="0.5" stopColor="#5a2e14" />
              <stop offset="1" stopColor="#3b1d0b" />
            </linearGradient>
            <pattern id="pool-grain" width="40" height="6" patternUnits="userSpaceOnUse">
              <path d="M0 3 Q10 1 20 3 T40 3" fill="none" stroke="#000" strokeOpacity="0.12" strokeWidth="0.8" />
            </pattern>
            <radialGradient id="pool-felt" cx="0.5" cy="0.45" r="0.7">
              <stop offset="0" stopColor="#1f8a5a" />
              <stop offset="0.7" stopColor="#146b44" />
              <stop offset="1" stopColor="#0d4d31" />
            </radialGradient>
            <radialGradient id="pool-pocket" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#000" />
              <stop offset="0.75" stopColor="#0a0a0a" />
              <stop offset="1" stopColor="#3b2a1a" />
            </radialGradient>
          </defs>
          <g ref={table} transform={upright ? `translate(${TABLE.h} 0) rotate(90)` : undefined}>
          {/* Rails: wood with grain, then the cushions. */}
          <rect x={-16} y={-16} width={TABLE.w + 32} height={TABLE.h + 32} rx="10" fill="url(#pool-wood)" />
          <rect x={-16} y={-16} width={TABLE.w + 32} height={TABLE.h + 32} rx="10" fill="url(#pool-grain)" />
          <rect x={-5} y={-5} width={TABLE.w + 10} height={TABLE.h + 10} rx="3" fill="#0b3f28" />
          <rect x={0} y={0} width={TABLE.w} height={TABLE.h} fill="url(#pool-felt)" />
          <rect x={0} y={0} width={TABLE.w} height={TABLE.h} fill="url(#pool-grain)" opacity="0.25" />
          {/* Diamonds on the rails, the head string and the foot spot. */}
          {[1, 2, 3, 5, 6, 7].map((k) => (
            <g key={k} fill="#f1e4c7">
              <path d={`M${(TABLE.w / 8) * k} -11 l1.4 1.4 l-1.4 1.4 l-1.4 -1.4z`} />
              <path d={`M${(TABLE.w / 8) * k} ${TABLE.h + 8.2} l1.4 1.4 l-1.4 1.4 l-1.4 -1.4z`} />
            </g>
          ))}
          {[1, 2, 3].map((k) => (
            <g key={k} fill="#f1e4c7">
              <path d={`M-11 ${(TABLE.h / 4) * k} l1.4 1.4 l-1.4 1.4 l-1.4 -1.4z`} />
              <path d={`M${TABLE.w + 11} ${(TABLE.h / 4) * k} l1.4 1.4 l-1.4 1.4 l-1.4 -1.4z`} />
            </g>
          ))}
          <line x1={TABLE.w / 4} y1={0} x2={TABLE.w / 4} y2={TABLE.h} stroke="#fff" strokeOpacity="0.08" strokeWidth="0.6" />
          <circle cx={TABLE.w * 0.72} cy={TABLE.h / 2} r="0.9" fill="#fff" opacity="0.3" />
          {POCKETS.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={p.r + 1.4} fill="url(#pool-pocket)" stroke="#2a1a0c" strokeWidth="1.2" />
          ))}

          {/* Aim: the line to the first ball, the ghost cue ball there, where both will run. */}
          {aim && (
            <g pointerEvents="none">
              <line x1={cue.x} y1={cue.y} x2={aim.x} y2={aim.y} stroke="#fff" strokeOpacity="0.75" strokeWidth="0.6" strokeDasharray="2 1.6" />
              <circle cx={aim.x} cy={aim.y} r={R} fill="none" stroke="#fff" strokeOpacity="0.8" strokeWidth="0.5" />
              {aim.ball && (
                <>
                  <line x1={aim.ball.x} y1={aim.ball.y} x2={aim.ball.x + (aim.ball.x - aim.x) * 6} y2={aim.ball.y + (aim.ball.y - aim.y) * 6} stroke={legal.has(aim.ball.id) ? '#fde68a' : '#f87171'} strokeWidth="0.6" strokeOpacity="0.9" />
                  {(() => {
                    // The cue ball glances off at right angles to the object ball's path.
                    const nx = (aim.ball.x - aim.x) / (R * 2)
                    const ny = (aim.ball.y - aim.y) / (R * 2)
                    const along = Math.cos(angle) * nx + Math.sin(angle) * ny
                    const tx = Math.cos(angle) - along * nx
                    const ty = Math.sin(angle) - along * ny
                    return <line x1={aim.x} y1={aim.y} x2={aim.x + tx * 18} y2={aim.y + ty * 18} stroke="#fff" strokeOpacity="0.45" strokeWidth="0.5" strokeDasharray="1.5 1.5" />
                  })()}
                </>
              )}
            </g>
          )}

          {/* The balls. */}
          {shown.map((b) => (b.in ? null : <PoolBall key={b.id} id={b.id} x={b.x} y={b.y} american={american} upright={upright ? -90 : 0} />))}

          {/* The cue, pulled back as far as the shot is hard. */}
          {aiming && (
            <g transform={`translate(${cue.x} ${cue.y}) rotate(${(angle * 180) / Math.PI})`} pointerEvents="none">
              <defs>
                <linearGradient id="pool-cue" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0" stopColor="#f5f5f4" />
                  <stop offset="0.02" stopColor="#3b82f6" />
                  <stop offset="0.04" stopColor="#f3e3c3" />
                  <stop offset="0.6" stopColor="#d8b27a" />
                  <stop offset="0.62" stopColor="#1f2937" />
                  <stop offset="1" stopColor="#7a2e14" />
                </linearGradient>
              </defs>
              <g transform={`translate(${-R - pull} 0) rotate(180)`}>
                <path d="M0 -0.7 L110 -1.6 L110 1.6 L0 0.7 Z" fill="url(#pool-cue)" stroke="#00000055" strokeWidth="0.2" />
              </g>
            </g>
          )}
          {/* The cue ball in hand: a ring to show it can be moved. */}
          {canMove && state.inHand && !state.placed && !playing && (
            <circle cx={cue.x} cy={cue.y} r={R + 2.5} fill="none" stroke="#fde68a" strokeWidth="0.8" strokeDasharray="2 1.5" className="animate-pulse" pointerEvents="none" />
          )}
          </g>
        </svg>

        <AnimatePresence>
          {!playing && lastFoul && (
            <motion.p key={state.moves} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="pointer-events-none absolute top-[6%] left-1/2 -translate-x-1/2 rounded-full bg-[#dc2626] px-3 py-1 text-xs font-bold text-white shadow-lg sm:text-sm">
              {t(`tabletop.pool.fouls.${lastFoul}`)}
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      {/* Strength, spin and the shot. */}
      {canMove && state.winner === null && (
        <div className="mx-auto flex w-full max-w-xl flex-wrap items-center justify-center gap-3 land:mx-0 land:w-52 land:flex-col land:items-stretch land:gap-2">
          {state.inHand && !state.placed ? (
            <p className="rounded-full bg-[#fde68a]/15 px-3 py-1.5 text-sm font-semibold text-[#fde68a]">{t('tabletop.pool.placeHint')}</p>
          ) : (
            <>
              <PowerBar value={power} onChange={setPower} label={t('tabletop.pool.power')} />
              <SpinPicker value={spin} onChange={setSpin} label={t('tabletop.pool.spin')} />
              <motion.button
                whileTap={{ scale: 0.94 }}
                type="button"
                disabled={playing}
                className="btn btn-primary h-11 px-6 text-base shadow-[var(--shadow-accent)]"
                onClick={() => onMove({ kind: 'shoot', angle, power, spin })}
              >
                {t('tabletop.pool.shoot')}
              </motion.button>
            </>
          )}
        </div>
      )}
    </div>
  )
}

/** The shot's strength: a bar to drag, green for soft to red for hard. */
function PowerBar({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  const bar = useRef<HTMLDivElement>(null)
  const set = (clientX: number) => {
    const r = bar.current?.getBoundingClientRect()
    if (!r) return
    onChange(Math.max(0.08, Math.min(1, (clientX - r.left) / r.width)))
  }
  return (
    <div className="flex min-w-[12rem] flex-1 flex-col gap-1 land:flex-none">
      <span className="flex justify-between text-xs text-muted">
        {label}
        <span className="tabular-nums">{Math.round(value * 100)}%</span>
      </span>
      <div
        ref={bar}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(value * 100)}
        className="relative h-6 cursor-pointer touch-none rounded-full bg-surface"
        onPointerDown={(e) => {
          capture(e)
          set(e.clientX)
        }}
        onPointerMove={(e) => e.buttons && set(e.clientX)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowUp') onChange(Math.min(1, value + 0.05))
          if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') onChange(Math.max(0.08, value - 0.05))
        }}
      >
        <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${value * 100}%`, background: 'linear-gradient(90deg, #22c55e, #eab308 55%, #ef4444)' }} />
        <div className="absolute top-1/2 size-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#1f2937] shadow-lg" style={{ left: `${value * 100}%` }} />
      </div>
    </div>
  )
}

/** Where the cue strikes the cue ball: high (follow), centre, low (draw). */
function SpinPicker({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <span className="text-xs text-muted">{label}</span>
      <button
        type="button"
        aria-label={label}
        className="relative size-12 rounded-full border-2 border-line bg-gradient-to-br from-white to-[#d8d2c4]"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          const y = (e.clientY - r.top) / r.height
          onChange(Math.round((0.5 - y) * 2 * 2) / 2)
        }}
      >
        <span className="absolute left-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#dc2626] ring-2 ring-white" style={{ top: `${50 - value * 32}%` }} />
      </button>
    </div>
  )
}
