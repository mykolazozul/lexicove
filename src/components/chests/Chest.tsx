import { useEffect, useId, useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { cx } from '../../lib/cx'
import { formatNumber } from '../charts'

// Drawn chests (one shape, four finishes), coins that burst out of them and a counting number.
// Shared by the daily chest on the home page and the chests in the shop.

export type ChestTier = 'wood' | 'silver' | 'gold' | 'legend'

const FINISH: Record<
  ChestTier,
  { wood: [string, string, string]; side: [string, string]; metal: [string, string, string]; gem: [string, string]; glow: string; grain: string; sparkle: boolean }
> = {
  wood: { wood: ['#c98a4b', '#9a5e2c', '#6b3c19'], side: ['#7a4620', '#4f2a10'], metal: ['#e2e7ee', '#8d97a6', '#4b5361'], gem: ['#ffe28a', '#e0a21c'], glow: '#ffd56b', grain: '#3d1f08', sparkle: false },
  silver: { wood: ['#6f7f99', '#4c5a72', '#323d50'], side: ['#3c4860', '#252e3e'], metal: ['#ffffff', '#c3ccda', '#7d889b'], gem: ['#a5f3fc', '#0891b2'], glow: '#bae6fd', grain: '#1b2230', sparkle: false },
  gold: { wood: ['#7a2e1a', '#5a1f10', '#3d1208'], side: ['#4a180b', '#2c0d05'], metal: ['#fff6c8', '#f4c430', '#a86b05'], gem: ['#fca5a5', '#dc2626'], glow: '#fde68a', grain: '#230903', sparkle: true },
  legend: { wood: ['#3b1a78', '#2a105c', '#180838'], side: ['#22104a', '#12072a'], metal: ['#fdf4ff', '#e9a8ff', '#9d4edd'], gem: ['#a5f3fc', '#06b6d4'], glow: '#f0abfc', grain: '#0d0420', sparkle: true },
}

/** A rivet: a round head with its own little highlight. */
function Rivet({ x, y, id }: { x: number; y: number; id: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r="2.1" fill={`url(#mt${id})`} />
      <circle cx={x - 0.6} cy={y - 0.7} r="0.7" fill="#fff" opacity="0.9" />
    </g>
  )
}

/** A four-pointed glint. */
function Glint({ x, y, s = 1, delay = 0 }: { x: number; y: number; s?: number; delay?: number }) {
  return (
    <motion.path
      d={`M${x} ${y - 5 * s} L${x + 1.2 * s} ${y - 1.2 * s} L${x + 5 * s} ${y} L${x + 1.2 * s} ${y + 1.2 * s} L${x} ${y + 5 * s} L${x - 1.2 * s} ${y + 1.2 * s} L${x - 5 * s} ${y} L${x - 1.2 * s} ${y - 1.2 * s} Z`}
      fill="#fff"
      initial={{ opacity: 0, scale: 0.4 }}
      animate={{ opacity: [0, 1, 0], scale: [0.4, 1, 0.4] }}
      transition={{ duration: 1.8, repeat: Infinity, delay, repeatDelay: 1.6 }}
      style={{ transformOrigin: `${x}px ${y}px`, transformBox: 'view-box' }}
    />
  )
}

/**
 * A chest drawn in three-quarter view: planked wood with grain, a darker side face, metal corners
 * and straps with rivets, a carved lock plate with a gem, soft occlusion under the lid. Shut, it
 * may shake; open, the lid swings back and light pours out.
 */
export function ChestArt({ tier = 'wood', open = false, shaking = false, dim = false, className }: { tier?: ChestTier; open?: boolean; shaking?: boolean; dim?: boolean; className?: string }) {
  const id = useId().replace(/:/g, '')
  const f = FINISH[tier]
  const reduce = useReducedMotion()
  const grain = (x1: number, x2: number, y: number, k: number) => (
    <path
      key={`${x1}-${y}-${k}`}
      d={`M${x1} ${y} C${x1 + (x2 - x1) * 0.3} ${y - 1.4} ${x1 + (x2 - x1) * 0.6} ${y + 1.6} ${x2} ${y + 0.2}`}
      stroke={f.grain}
      strokeOpacity="0.28"
      strokeWidth="0.7"
      fill="none"
    />
  )
  return (
    <motion.svg
      viewBox="0 0 160 140"
      className={cx('block overflow-visible', dim && 'opacity-45 saturate-50', className)}
      aria-hidden="true"
      animate={shaking && !reduce ? { rotate: [0, -4, 4, -5, 5, -3, 3, 0], y: [0, -3, 0, -4, 0, -2, 0, 0] } : { rotate: 0, y: 0 }}
      transition={{ duration: 0.75, ease: 'easeInOut' }}
    >
      <defs>
        <linearGradient id={`wf${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={f.wood[0]} />
          <stop offset="0.55" stopColor={f.wood[1]} />
          <stop offset="1" stopColor={f.wood[2]} />
        </linearGradient>
        <linearGradient id={`ws${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={f.side[0]} />
          <stop offset="1" stopColor={f.side[1]} />
        </linearGradient>
        <linearGradient id={`mt${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={f.metal[0]} />
          <stop offset="0.45" stopColor={f.metal[1]} />
          <stop offset="1" stopColor={f.metal[2]} />
        </linearGradient>
        <linearGradient id={`mv${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={f.metal[2]} />
          <stop offset="0.35" stopColor={f.metal[0]} />
          <stop offset="0.6" stopColor={f.metal[1]} />
          <stop offset="1" stopColor={f.metal[2]} />
        </linearGradient>
        <radialGradient id={`gm${id}`} cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.25" stopColor={f.gem[0]} />
          <stop offset="1" stopColor={f.gem[1]} />
        </radialGradient>
        <radialGradient id={`gl${id}`} cx="50%" cy="100%" r="90%">
          <stop offset="0" stopColor={f.glow} stopOpacity="1" />
          <stop offset="0.5" stopColor={f.glow} stopOpacity="0.45" />
          <stop offset="1" stopColor={f.glow} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`ao${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0.45" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`sh${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.22" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* ground shadow */}
      <ellipse cx="82" cy="130" rx="62" ry="7" fill="#000" opacity="0.32" />

      {/* light pouring out when open */}
      {open && (
        <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }}>
          <path d="M26 66 L-6 -24 L170 -24 L132 66 Z" fill={`url(#gl${id})`} />
          {[-34, -16, 0, 16, 34].map((a, i) => (
            <motion.rect
              key={a}
              x="79"
              y="-30"
              width="4"
              height="96"
              rx="2"
              fill={f.glow}
              opacity="0.35"
              style={{ transformOrigin: '81px 66px', transformBox: 'view-box', rotate: a }}
              animate={{ opacity: [0.15, 0.45, 0.15] }}
              transition={{ duration: 1.6, repeat: Infinity, delay: i * 0.2 }}
            />
          ))}
        </motion.g>
      )}

      {/* side face (right) */}
      <path d="M128 64 L148 56 L148 112 L128 124 Z" fill={`url(#ws${id})`} />
      <path d="M148 56 L148 112 L145 114 L145 58 Z" fill={`url(#mt${id})`} opacity="0.9" />
      {/* front face: three planks with grain */}
      <rect x="18" y="64" width="110" height="60" rx="3" fill={`url(#wf${id})`} />
      {[84, 104].map((y) => (
        <g key={y}>
          <rect x="18" y={y - 1} width="110" height="2" fill="#000" opacity="0.28" />
          <rect x="18" y={y + 1} width="110" height="1" fill="#fff" opacity="0.08" />
        </g>
      ))}
      {[70, 76, 90, 96, 110, 116].map((y, k) => grain(40, 106, y, k))}
      {/* occlusion under the lid */}
      <rect x="18" y="64" width="110" height="12" fill={`url(#ao${id})`} />
      {/* straps and corners */}
      {[34, 104].map((x) => (
        <g key={x}>
          <rect x={x} y="64" width="10" height="60" fill={`url(#mv${id})`} />
          <rect x={x} y="64" width="10" height="60" fill="none" stroke="#000" strokeOpacity="0.25" strokeWidth="0.6" />
          <Rivet x={x + 5} y={72} id={id} />
          <Rivet x={x + 5} y={94} id={id} />
          <Rivet x={x + 5} y={116} id={id} />
        </g>
      ))}
      <path d="M16 118 H130 V126 C130 127.5 129 128 127.5 128 H18.5 C17 128 16 127.5 16 126 Z" fill={`url(#mt${id})`} />
      <path d="M16 62 H24 V128 H18 C16.9 128 16 127.1 16 126 Z" fill={`url(#mv${id})`} />
      <path d="M122 62 H130 V126 C130 127.1 129.1 128 128 128 H122 Z" fill={`url(#mv${id})`} />
      {[70, 122].map((y) => (
        <g key={y}>
          <Rivet x={20} y={y} id={id} />
          <Rivet x={126} y={y} id={id} />
        </g>
      ))}

      {/* inside, seen when open */}
      {open && (
        <g>
          <path d="M20 66 L126 66 L146 58 L40 58 Z" fill="#120a04" />
          <path d="M20 66 L126 66 L146 58 L40 58 Z" fill={`url(#gl${id})`} opacity="0.7" />
        </g>
      )}

      {/* lid: shut, it sits on the body; open, it swings back */}
      <motion.g
        style={{ transformOrigin: '80px 62px', transformBox: 'view-box' }}
        animate={open ? { y: -30, scaleY: 0.5, skewX: -6 } : { y: 0, scaleY: 1, skewX: 0 }}
        transition={{ type: 'spring', stiffness: 220, damping: 15 }}
      >
        {/* lid side */}
        {[0.2, 0.4, 0.6, 0.8, 1].map((k) => (
          <path key={k} transform={`translate(${20 * k} ${-8 * k})`} d="M16 64 V44 C16 26 38 16 72 16 C106 16 130 26 130 44 V64 Z" fill={`url(#ws${id})`} />
        ))}
        <path transform="translate(20 -8)" d="M16 46 C16 28 38 18 72 18 C106 18 130 28 130 46" stroke="#fff" strokeOpacity="0.12" strokeWidth="1" fill="none" />
        {/* lid front: a barrel top */}
        <path d="M16 64 V44 C16 26 38 16 72 16 C106 16 130 26 130 44 V64 Z" fill={`url(#wf${id})`} />
        {[28, 40, 52].map((y, k) => grain(30, 116, y, 10 + k))}
        <path d="M16 46 C16 28 38 18 72 18 C106 18 130 28 130 46" stroke="#fff" strokeOpacity="0.16" strokeWidth="1.5" fill="none" />
        <path d="M28 30 C40 22 56 20 70 20" stroke={`url(#sh${id})`} strokeWidth="5" fill="none" strokeLinecap="round" />
        {/* lid straps */}
        {[34, 104].map((x) => (
          <g key={x}>
            <path d={`M${x} 64 V${x < 80 ? 26 : 26} C${x} 22 ${x + 10} 21 ${x + 10} 24 V64 Z`} fill={`url(#mv${id})`} />
            <Rivet x={x + 5} y={34} id={id} />
            <Rivet x={x + 5} y={52} id={id} />
          </g>
        ))}
        {/* rim */}
        <rect x="14" y="58" width="118" height="8" rx="3" fill={`url(#mt${id})`} />
        <rect x="14" y="58" width="118" height="2" rx="1" fill="#fff" opacity="0.45" />
        <path d="M132 58 L150 51 L150 57 L132 66 Z" fill={`url(#mt${id})`} opacity="0.85" />
      </motion.g>

      {/* lock plate with a gem */}
      {!open && (
        <g>
          <path d="M62 58 H84 V76 C84 82 78 86 73 88 C68 86 62 82 62 76 Z" fill={`url(#mt${id})`} stroke="#000" strokeOpacity="0.3" strokeWidth="0.6" />
          <path d="M64 60 H82 V64 H64 Z" fill="#fff" opacity="0.35" />
          <ellipse cx="73" cy="71" rx="5.4" ry="6.2" fill={`url(#gm${id})`} stroke="#000" strokeOpacity="0.35" strokeWidth="0.5" />
          <ellipse cx="71.4" cy="68.6" rx="1.6" ry="2" fill="#fff" opacity="0.85" />
          <path d="M71.5 79 H74.5 V83 H71.5 Z" fill="#000" opacity="0.45" />
        </g>
      )}

      {/* glints on the finer chests */}
      {f.sparkle && !dim && (
        <g>
          <Glint x={30} y={30} s={0.9} />
          <Glint x={118} y={78} s={0.7} delay={0.9} />
          <Glint x={86} y={22} s={0.6} delay={1.6} />
        </g>
      )}
    </motion.svg>
  )
}

/** Gold coins bursting up out of a point and raining down around it. */
export function CoinBurst({ count = 16, run }: { count?: number; run: number }) {
  const reduce = useReducedMotion()
  const coins = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.9
        const power = 70 + Math.random() * 70
        return { i, x: Math.cos(angle) * power, y: Math.sin(angle) * power, delay: Math.random() * 0.15, spin: (Math.random() - 0.5) * 720, size: 14 + Math.random() * 8 }
      }),
    [count, run], // eslint-disable-line react-hooks/exhaustive-deps
  )
  if (reduce || run === 0) return null
  return (
    <div className="pointer-events-none absolute inset-0 z-10" aria-hidden="true">
      {coins.map((c) => (
        <motion.span
          key={`${run}-${c.i}`}
          className="absolute top-1/2 left-1/2"
          initial={{ x: 0, y: 0, opacity: 0, rotate: 0, scale: 0.4 }}
          animate={{ x: [0, c.x, c.x * 1.25], y: [0, c.y, c.y + 140], opacity: [0, 1, 1, 0], rotate: c.spin, scale: 1 }}
          transition={{ duration: 1.3, delay: c.delay, ease: [0.2, 0.6, 0.4, 1], times: [0, 0.4, 1] }}
        >
          <Coin size={c.size} centered />
        </motion.span>
      ))}
    </div>
  )
}

/** A coin that flies out of a chest; `centered` puts its middle on the spot it starts from. */
export function Coin({ size = 18, centered = false }: { size?: number; centered?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className="shrink-0" style={centered ? { marginLeft: -size / 2, marginTop: -size / 2 } : undefined}>
      <circle cx="12" cy="12" r="11" fill="#d99a06" />
      <circle cx="12" cy="12" r="8.5" fill="#fbbf24" />
      <circle cx="12" cy="12" r="8.5" fill="none" stroke="#fde68a" strokeWidth="1.2" />
      <path d="M9.5 8.5 C10.5 7.4 14.5 7.4 14.5 9.6 C14.5 12 9.5 11.6 9.5 14.2 C9.5 16.6 13.6 16.6 14.6 15.4 M12 6.4 V17.6" stroke="#b45309" strokeWidth="1.4" fill="none" strokeLinecap="round" />
    </svg>
  )
}

/** A number that counts up to `to` over about a second. */
export function CountUp({ to, className }: { to: number; className?: string }) {
  const [shown, setShown] = useState(0)
  const reduce = useReducedMotion()
  useEffect(() => {
    if (reduce) return setShown(to)
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / 1000)
      setShown(Math.round(to * (1 - Math.pow(1 - p, 3))))
      if (p < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [to, reduce])
  return <span className={cx('tabular-nums', className)}>{formatNumber(shown)}</span>
}
