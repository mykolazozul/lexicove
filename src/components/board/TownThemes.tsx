import { useMemo } from 'react'

/**
 * Town's looks: the season or mood of the town in the middle of the board, the board's frame and
 * squares, and what drifts through the air (snow, petals, leaves, fireflies, sparkles).
 */
export const TOWN_THEMES = ['sunset', 'spring', 'summer', 'autumn', 'winter', 'night', 'candy'] as const
export type TownTheme = (typeof TOWN_THEMES)[number]

type Look = {
  sky: [string, string, string]
  sun: string
  moon?: boolean
  stars?: boolean
  clouds: string
  hillBack: string
  hill: [string, string]
  hillFront: string
  walls: [string, string]
  roofs: string[]
  windows: string
  windowGlow?: boolean
  snow?: boolean
  trees?: string
  shade: number
  frame: string
  square: string
  fx?: 'snow' | 'petals' | 'leaves' | 'fireflies' | 'sparkles' | 'birds'
}

const ROOFS = ['#c98a5a', '#4fb3d9', '#e0679a', '#8b7cf6', '#e8a33d', '#5cbf6a', '#e2574c', '#4fb3d9']

export const LOOKS: Record<TownTheme, Look> = {
  sunset: { sky: ['#5b4bc4', '#c4669b', '#ffb27a'], sun: '#fff6d0', clouds: '#ffffff', hillBack: '#6aa86f', hill: ['#4c9e5a', '#2c6b3c'], hillFront: '#245a32', walls: ['#f6e7d8', '#ffffff'], roofs: ROOFS, windows: '#ffc94d', shade: 0.18, frame: '#2c2550', square: '#fbf8f1', fx: 'birds' },
  spring: { sky: ['#8ec5ff', '#c9e6ff', '#fde2f0'], sun: '#fffbea', clouds: '#ffffff', hillBack: '#9ee3a0', hill: ['#6fd17a', '#3fa055'], hillFront: '#2f8a45', walls: ['#fff7fb', '#ffffff'], roofs: ['#f472b6', '#60a5fa', '#f9a8d4', '#a78bfa', '#fb923c', '#34d399', '#f472b6', '#60a5fa'], windows: '#bfe3ff', trees: '#f9a8d4', shade: 0, frame: '#3b4f7a', square: '#fffafc', fx: 'petals' },
  summer: { sky: ['#1e90ff', '#5fb8ff', '#bfe9ff'], sun: '#fffde0', clouds: '#ffffff', hillBack: '#f3d28b', hill: ['#5cc26b', '#2f9a4a'], hillFront: '#228040', walls: ['#fff8e1', '#ffffff'], roofs: ['#ef4444', '#0ea5e9', '#f59e0b', '#22c55e', '#e11d48', '#06b6d4', '#f97316', '#0ea5e9'], windows: '#9fd8ff', trees: '#22c55e', shade: 0, frame: '#1d4f86', square: '#fffdf5', fx: 'birds' },
  autumn: { sky: ['#f6a15b', '#f7c58f', '#fde7c6'], sun: '#fff1cc', clouds: '#fff3e0', hillBack: '#d99a4e', hill: ['#c76b2d', '#8a4318'], hillFront: '#6b3311', walls: ['#fbead6', '#fff6ea'], roofs: ['#a0522d', '#c2410c', '#b45309', '#7c2d12', '#ea580c', '#92400e', '#dc2626', '#a16207'], windows: '#ffd88a', trees: '#ea580c', shade: 0.05, frame: '#5a2e14', square: '#fff8ef', fx: 'leaves' },
  winter: { sky: ['#6f8fc6', '#a9c3e6', '#e6f0fb'], sun: '#ffffff', clouds: '#ffffff', hillBack: '#dfe9f6', hill: ['#f4f8ff', '#cfdcee'], hillFront: '#bccbe2', walls: ['#eef3fb', '#ffffff'], roofs: ['#8fa6c9', '#6d8cc0', '#a5b7d6', '#7b93bd', '#9fb2d2', '#6d8cc0', '#8fa6c9', '#7b93bd'], windows: '#ffd27a', snow: true, trees: '#3f6b5a', shade: 0.04, frame: '#3a5276', square: '#f6f9ff', fx: 'snow' },
  night: { sky: ['#0b1030', '#1d2b5c', '#3b3f7a'], sun: '#fdf6d8', moon: true, stars: true, clouds: '#9aa6d6', hillBack: '#273a5e', hill: ['#1f3550', '#132238'], hillFront: '#0d1828', walls: ['#3a4268', '#4a5280'], roofs: ['#5b4b8a', '#3f5c8f', '#6a4a7f', '#4b4c8f', '#5e5a8a', '#3d6a6a', '#6b4a5f', '#3f5c8f'], windows: '#ffd36b', windowGlow: true, shade: 0, frame: '#151a38', square: '#eceaf6', fx: 'fireflies' },
  candy: { sky: ['#ffb3d9', '#ffd6ec', '#fff0d9'], sun: '#ffffff', clouds: '#ffffff', hillBack: '#b8f0e0', hill: ['#9be7d0', '#6fd3b9'], hillFront: '#ff9fcf', walls: ['#fff0f8', '#fffbe8'], roofs: ['#ff7ab8', '#7ad3ff', '#ffb86b', '#c39bff', '#7dffb3', '#ff7ab8', '#ffd36b', '#7ad3ff'], windows: '#ffffff', shade: 0, frame: '#d14f93', square: '#fff7fb', fx: 'sparkles' },
}

const HOUSES: Array<[number, number, number, number]> = [
  [60, 380, 50, 90],
  [120, 350, 60, 130],
  [190, 390, 46, 80],
  [250, 330, 70, 150],
  [330, 370, 54, 110],
  [395, 395, 50, 80],
  [455, 345, 62, 130],
  [525, 385, 56, 90],
]

/** The town in the middle of the board, in a theme. */
export function Skyline({ theme }: { theme: TownTheme }) {
  const l = LOOKS[theme]
  const id = `sky-${theme}`
  return (
    <svg viewBox="0 0 600 600" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={l.sky[0]} />
          <stop offset="0.45" stopColor={l.sky[1]} />
          <stop offset="0.78" stopColor={l.sky[2]} />
        </linearGradient>
        <radialGradient id={`${id}-sun`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={l.sun} />
          <stop offset="0.4" stopColor={l.sun} stopOpacity="0.55" />
          <stop offset="1" stopColor={l.sun} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-hill`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={l.hill[0]} />
          <stop offset="1" stopColor={l.hill[1]} />
        </linearGradient>
        <filter id={`${id}-glow`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <rect width="600" height="600" fill={`url(#${id}-sky)`} />
      {l.stars && <SkyStars />}
      <circle cx="430" cy={l.moon ? 150 : 300} r="150" fill={`url(#${id}-sun)`} opacity={l.moon ? 0.5 : 1} />
      <circle cx="430" cy={l.moon ? 150 : 300} r={l.moon ? 34 : 46} fill={l.sun} opacity="0.95" />
      {l.moon && <circle cx="446" cy="140" r="30" fill={l.sky[0]} />}
      <g fill={l.clouds} opacity={l.moon ? 0.25 : 0.6} className="town-clouds">
        <ellipse cx="140" cy="110" rx="70" ry="12" />
        <ellipse cx="180" cy="98" rx="40" ry="10" />
        <ellipse cx="470" cy="190" rx="60" ry="9" />
      </g>
      <path d="M0 400 Q150 340 300 380 T600 360 V600 H0Z" fill={l.hillBack} opacity="0.7" />
      {l.trees &&
        [30, 230, 380, 580].map((x, i) => (
          <g key={i}>
            <rect x={x - 3} y={392} width="6" height="22" fill="#6b4226" />
            <circle cx={x} cy={385} r={18 + (i % 2) * 4} fill={l.trees} />
            {l.snow && <path d={`M${x - 17} ${381} Q${x} ${360} ${x + 17} ${381} Q${x} ${374} ${x - 17} ${381}Z`} fill="#fff" />}
          </g>
        ))}
      {HOUSES.map(([x, y, w, h], i) => (
        <g key={i}>
          <rect x={x} y={y} width={w} height={h} fill={l.walls[i % 2]} />
          <path d={`M${x - 6} ${y} L${x + w / 2} ${y - 30} L${x + w + 6} ${y}Z`} fill={l.roofs[i % l.roofs.length]} />
          {l.snow && <path d={`M${x - 6} ${y} L${x + w / 2} ${y - 30} L${x + w + 6} ${y} L${x + w - 2} ${y - 6} L${x + w / 2} ${y - 22} L${x + 2} ${y - 6}Z`} fill="#fff" />}
          <g filter={l.windowGlow ? `url(#${id}-glow)` : undefined}>
            {Array.from({ length: Math.floor(h / 30) }, (_, row) =>
              [0, 1].map((col) => (
                <rect key={`${row}-${col}`} x={x + 10 + col * (w - 28)} y={y + 14 + row * 28} width="8" height="11" rx="1.5" fill={l.windows} opacity={l.windowGlow ? ((row + col + i) % 4 === 0 ? 0.25 : 1) : 0.75 + ((row + col + i) % 3) * 0.1} />
              )),
            )}
          </g>
        </g>
      ))}
      <path d="M0 470 Q160 430 320 470 T600 455 V600 H0Z" fill={`url(#${id}-hill)`} />
      <path d="M0 520 Q200 495 400 525 T600 515 V600 H0Z" fill={l.hillFront} />
      {l.shade > 0 && <rect width="600" height="600" fill="#1a1238" opacity={l.shade} />}
    </svg>
  )
}

function SkyStars() {
  const stars = useMemo(() => Array.from({ length: 60 }, (_, i) => ({ x: (i * 137.5) % 600, y: (i * 61.3) % 320, r: 0.8 + (i % 3) * 0.6, d: (i % 7) * 0.5 })), [])
  return (
    <g fill="#fff">
      {stars.map((s, i) => (
        <circle key={i} cx={s.x} cy={s.y} r={s.r} className="banner-twinkle" style={{ animationDelay: `${s.d}s` }} />
      ))}
    </g>
  )
}

/** What drifts over the town: snow, petals, leaves, fireflies, sparkles, birds. */
export function Drift({ theme }: { theme: TownTheme }) {
  const fx = LOOKS[theme].fx
  const bits = useMemo(() => Array.from({ length: fx === 'birds' ? 3 : 22 }, (_, i) => ({ x: (i * 37) % 100, d: (i * 0.73) % 8, s: 6 + ((i * 13) % 7), z: 0.6 + ((i * 7) % 5) / 6 })), [fx])
  if (!fx) return null
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {bits.map((b, i) => {
        if (fx === 'birds')
          return (
            <svg key={i} viewBox="0 0 20 8" className="town-bird absolute w-5" style={{ top: `${12 + i * 7}%`, animationDelay: `${i * 4}s`, animationDuration: `${18 + i * 4}s` }}>
              <path d="M1 6 Q5 1 10 5 Q15 1 19 6" fill="none" stroke="#2a2540" strokeWidth="1.6" strokeLinecap="round" opacity="0.6" />
            </svg>
          )
        const shape =
          fx === 'snow' ? (
            <span className="block size-full rounded-full bg-white shadow-[0_0_4px_white]" />
          ) : fx === 'petals' ? (
            <span className="block size-full rounded-[60%_10%_60%_10%] bg-[#f9a8d4]" />
          ) : fx === 'leaves' ? (
            <span className="block size-full rounded-[70%_0_70%_0] bg-[#ea580c]" style={{ background: i % 2 ? '#ea580c' : '#f59e0b' }} />
          ) : fx === 'fireflies' ? (
            <span className="block size-full rounded-full bg-[#fde68a] shadow-[0_0_8px_3px_rgb(253_230_138/0.7)]" />
          ) : (
            <span className="block size-full rotate-45 bg-white shadow-[0_0_6px_white]" style={{ clipPath: 'polygon(50% 0, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0 50%, 38% 38%)' }} />
          )
        return (
          <span
            key={i}
            className={fx === 'fireflies' || fx === 'sparkles' ? 'town-float absolute' : 'town-fall absolute'}
            style={{ left: `${b.x}%`, top: fx === 'fireflies' || fx === 'sparkles' ? `${30 + ((i * 29) % 60)}%` : '-5%', width: b.s * b.z, height: b.s * b.z, animationDelay: `${b.d}s`, animationDuration: `${(fx === 'snow' ? 7 : 9) / b.z}s` }}
          >
            {shape}
          </span>
        )
      })}
    </div>
  )
}
