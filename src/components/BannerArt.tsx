import { useId, useMemo, type ReactNode } from 'react'

/**
 * The profile banners, drawn as small illustrations: layered scenes with light, depth, a fine
 * grain and a little movement, all in SVG (nothing to download). Each fills its box, cropped to
 * the middle, so it looks right on a phone card and a wide profile alike.
 */

/** The same "random" every time, so a banner looks the same on every visit. */
function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let x = Math.imul(a ^ (a >>> 15), 1 | a)
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

const W = 1200
const H = 300

/** A fine film grain over the picture, so the gradients don't look flat. */
function Grain({ id, opacity = 0.18 }: { id: string; opacity?: number }) {
  return (
    <>
      <filter id={`${id}-grain`} x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
        <feColorMatrix values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 1.4 -0.45" />
      </filter>
      <rect width={W} height={H} filter={`url(#${id}-grain)`} opacity={opacity} style={{ mixBlendMode: 'overlay' }} />
    </>
  )
}

/** Stars: many small dots, a few bigger ones that twinkle. */
function Stars({ seed, count, top = H, color = '#fff' }: { seed: number; count: number; top?: number; color?: string }) {
  const stars = useMemo(() => {
    const r = rng(seed)
    return Array.from({ length: count }, () => ({ x: r() * W, y: r() * top, s: r() ** 3 * 2.2 + 0.4, o: 0.35 + r() * 0.65, t: r() }))
  }, [seed, count, top])
  return (
    <g>
      {stars.map((s, i) => (
        <circle key={i} cx={s.x} cy={s.y} r={s.s} fill={color} opacity={s.o} className={s.s > 1.8 ? 'banner-twinkle' : undefined} style={s.s > 1.8 ? { animationDelay: `${s.t * 4}s` } : undefined} />
      ))}
    </g>
  )
}

/** A ridge line across the picture: a jagged or rolling edge, filled down to the bottom. */
function ridge(seed: number, base: number, amp: number, step: number, sharp: boolean): string {
  const r = rng(seed)
  let d = `M0 ${H} L0 ${base}`
  for (let x = 0; x <= W + step; x += step) {
    const y = base - r() * amp
    d += sharp ? ` L${x} ${y}` : ` Q${x - step / 2} ${y - amp * 0.3} ${x} ${y}`
  }
  return `${d} L${W} ${H}Z`
}

/** A row of pine trees along a line. */
function pines(seed: number, base: number, size: number, gap: number): string {
  const r = rng(seed)
  let d = ''
  for (let x = -20; x < W + 40; x += gap * (0.6 + r() * 0.8)) {
    const h = size * (0.7 + r() * 0.6)
    const w = h * 0.36
    const y = base + r() * 8
    d += `M${x} ${y - h} L${x + w * 0.5} ${y - h * 0.62} L${x + w * 0.3} ${y - h * 0.62} L${x + w * 0.8} ${y - h * 0.28} L${x + w * 0.5} ${y - h * 0.28} L${x + w} ${y} L${x - w} ${y} L${x - w * 0.5} ${y - h * 0.28} L${x - w * 0.8} ${y - h * 0.28} L${x - w * 0.3} ${y - h * 0.62} L${x - w * 0.5} ${y - h * 0.62}Z `
  }
  return d
}

function Words({ id }: { id: string }) {
  const words = useMemo(() => {
    const list = ['serendipity', 'wander', 'luminous', 'whisper', 'brave', 'cozy', 'journey', 'bloom', 'echo', 'vivid', 'kindred', 'glow', 'spark', 'dream', 'ripple', 'tale', 'hello', 'curious']
    const r = rng(7)
    return list.map((w, i) => ({ w, x: (i / list.length) * W + r() * 60 - 20, y: 40 + r() * 230, s: 18 + r() ** 2 * 54, o: 0.12 + r() * 0.5, blur: r() < 0.35 }))
  }, [])
  return (
    <>
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#312e81" />
          <stop offset="0.5" stopColor="#6d28d9" />
          <stop offset="1" stopColor="#db2777" />
        </linearGradient>
        <radialGradient id={`${id}-glow`} cx="0.7" cy="0.2" r="0.6">
          <stop offset="0" stopColor="#fde68a" stopOpacity="0.45" />
          <stop offset="1" stopColor="#fde68a" stopOpacity="0" />
        </radialGradient>
        <filter id={`${id}-soft`}>
          <feGaussianBlur stdDeviation="3" />
        </filter>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-bg)`} />
      <rect width={W} height={H} fill={`url(#${id}-glow)`} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <circle key={i} cx={120 + i * 200} cy={60 + (i % 3) * 80} r={30 + (i % 2) * 40} fill="#fff" opacity={0.05} filter={`url(#${id}-soft)`} />
      ))}
      <g className="banner-drift-slow" fontFamily="Georgia, 'Times New Roman', serif" fontStyle="italic">
        {words.map((w, i) => (
          <text key={i} x={w.x} y={w.y} fontSize={w.s} fill="#fff" opacity={w.o} filter={w.blur ? `url(#${id}-soft)` : undefined}>
            {w.w}
          </text>
        ))}
      </g>
      <Grain id={id} />
    </>
  )
}

function Topo({ id }: { id: string }) {
  const lines = useMemo(() => {
    const peaks = [
      { x: 260, y: 140, n: 14 },
      { x: 760, y: 210, n: 12 },
      { x: 1080, y: 70, n: 9 },
    ]
    const out: Array<{ d: string; major: boolean }> = []
    for (const [pi, p] of peaks.entries()) {
      const r = rng(30 + pi)
      const wob = Array.from({ length: 4 }, () => r() * 0.22)
      for (let k = 1; k <= p.n; k++) {
        const rad = k * 22
        let d = ''
        for (let a = 0; a <= 64; a++) {
          const t = (a / 64) * Math.PI * 2
          const w = 1 + wob.reduce((s, v, j) => s + v * Math.sin(t * (j + 2) + j) * 0.25, 0)
          const x = p.x + Math.cos(t) * rad * 1.6 * w
          const y = p.y + Math.sin(t) * rad * w
          d += `${a ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`
        }
        out.push({ d: `${d}Z`, major: k % 4 === 0 })
      }
    }
    return out
  }, [])
  return (
    <>
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0f3d3e" />
          <stop offset="1" stopColor="#0b1f2a" />
        </linearGradient>
        <radialGradient id={`${id}-light`} cx="0.25" cy="0.4" r="0.7">
          <stop offset="0" stopColor="#5eead4" stopOpacity="0.28" />
          <stop offset="1" stopColor="#5eead4" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-bg)`} />
      <rect width={W} height={H} fill={`url(#${id}-light)`} />
      {lines.map((l, i) => (
        <path key={i} d={l.d} fill="none" stroke={l.major ? '#99f6e4' : '#5eead4'} strokeOpacity={l.major ? 0.6 : 0.28} strokeWidth={l.major ? 1.6 : 1} />
      ))}
      <g fill="#ccfbf1" fontFamily="ui-monospace, monospace" fontSize="11" opacity="0.6">
        <text x="270" y="146">1420</text>
        <text x="770" y="216">980</text>
        <circle cx="260" cy="140" r="3" />
        <circle cx="760" cy="210" r="3" />
      </g>
      <Grain id={id} opacity={0.14} />
    </>
  )
}

function Paper({ id }: { id: string }) {
  const layers = [
    { seed: 11, base: 150, amp: 40, color: '#fde2e4' },
    { seed: 12, base: 185, amp: 45, color: '#fbc4ab' },
    { seed: 13, base: 215, amp: 40, color: '#f4978e' },
    { seed: 14, base: 245, amp: 35, color: '#f08080' },
    { seed: 15, base: 275, amp: 28, color: '#c94f6d' },
  ]
  return (
    <>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff1e6" />
          <stop offset="1" stopColor="#ffd6a5" />
        </linearGradient>
        <filter id={`${id}-shadow`} x="-5%" y="-20%" width="110%" height="140%">
          <feDropShadow dx="0" dy="-4" stdDeviation="5" floodColor="#7a2e3b" floodOpacity="0.35" />
        </filter>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-sky)`} />
      <circle cx="900" cy="95" r="48" fill="#ffb4a2" />
      <circle cx="900" cy="95" r="48" fill="#fff" opacity="0.25" />
      {layers.map((l) => (
        <path key={l.seed} d={ridge(l.seed, l.base, l.amp, 120, false)} fill={l.color} filter={`url(#${id}-shadow)`} />
      ))}
      <Grain id={id} opacity={0.22} />
    </>
  )
}

function Halftone({ id }: { id: string }) {
  const dots = useMemo(() => {
    const out: Array<{ x: number; y: number; r: number }> = []
    for (let y = 8; y < H; y += 16) {
      for (let x = (y / 16) % 2 ? 8 : 0; x < W; x += 16) {
        const d = Math.hypot((x - 900) / 1.4, y - 150) / 520
        out.push({ x, y, r: Math.max(0, 6.5 * (1 - d)) })
      }
    }
    return out
  }, [])
  return (
    <>
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffd60a" />
          <stop offset="1" stopColor="#ff7b00" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-bg)`} />
      <g opacity="0.85">
        {Array.from({ length: 18 }, (_, i) => {
          const a = (i / 18) * Math.PI * 2
          const b = a + Math.PI / 36
          return <path key={i} d={`M900 150 L${900 + Math.cos(a) * 1400} ${150 + Math.sin(a) * 1400} L${900 + Math.cos(b) * 1400} ${150 + Math.sin(b) * 1400}Z`} fill="#fff" opacity="0.18" />
        })}
      </g>
      <g fill="#e63946">
        {dots.map((d, i) => (d.r > 0.4 ? <circle key={i} cx={d.x} cy={d.y} r={d.r} /> : null))}
      </g>
      <g transform="translate(120 70) rotate(-6)">
        <path d="M0 40 Q-10 -10 60 -18 L250 -30 Q300 -30 300 20 Q305 70 250 75 L120 82 L70 120 L80 80 Q-5 85 0 40Z" fill="#fff" stroke="#1d1d1f" strokeWidth="6" strokeLinejoin="round" />
        <text x="150" y="42" textAnchor="middle" fontFamily="'Arial Black', Impact, sans-serif" fontSize="48" fontWeight="900" fill="#1d1d1f">WOW!</text>
      </g>
      <Grain id={id} opacity={0.12} />
    </>
  )
}

function Synthwave({ id }: { id: string }) {
  const grid = useMemo(() => {
    const v: string[] = []
    for (let i = -24; i <= 24; i++) v.push(`M${600 + i * 14} 196 L${600 + i * 150} ${H}`)
    const h: number[] = []
    for (let k = 1; k < 12; k++) h.push(196 + (H - 196) * (k / 11) ** 2)
    return { v: v.join(' '), h }
  }, [])
  const palm = (x: number, s: number, flip: boolean) => (
    <g transform={`translate(${x} 196) scale(${flip ? -s : s} ${s})`} fill="#0a0216">
      <path d="M0 0 C4 -40 2 -80 12 -118 L17 -117 C8 -80 10 -40 7 0Z" />
      <path d="M14 -118 C-20 -130 -48 -118 -66 -96 C-38 -112 -14 -114 14 -112Z" />
      <path d="M14 -118 C40 -136 70 -128 88 -104 C58 -118 36 -118 14 -112Z" />
      <path d="M14 -118 C0 -150 -30 -156 -50 -150 C-24 -146 -4 -134 12 -114Z" />
      <path d="M14 -118 C30 -156 60 -160 80 -148 C54 -146 32 -136 16 -114Z" />
      <path d="M14 -118 C10 -100 -4 -70 -18 -58 C-2 -78 4 -98 12 -114Z" />
    </g>
  )
  return (
    <>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#05010f" />
          <stop offset="0.35" stopColor="#1b0539" />
          <stop offset="0.62" stopColor="#5b0f6e" />
          <stop offset="0.66" stopColor="#ff3d81" />
        </linearGradient>
        <linearGradient id={`${id}-sun`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff9a6" />
          <stop offset="0.45" stopColor="#ffb347" />
          <stop offset="1" stopColor="#ff2e88" />
        </linearGradient>
        <radialGradient id={`${id}-halo`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ff4fa3" stopOpacity="0.65" />
          <stop offset="1" stopColor="#ff4fa3" stopOpacity="0" />
        </radialGradient>
        <mask id={`${id}-bands`}>
          <rect x="-200" y="-200" width="400" height="400" fill="#fff" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <rect key={i} x="-200" y={8 + i * 13} width="400" height={2 + i * 1.6} fill="#000" />
          ))}
        </mask>
        <linearGradient id={`${id}-mtn`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a0b5e" />
          <stop offset="1" stopColor="#12032a" />
        </linearGradient>
        <linearGradient id={`${id}-floor`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a0548" />
          <stop offset="1" stopColor="#07000f" />
        </linearGradient>
        <linearGradient id={`${id}-fade`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.15" />
          <stop offset="0.25" stopColor="#fff" stopOpacity="1" />
        </linearGradient>
        <mask id={`${id}-gridmask`}>
          <rect y="196" width={W} height={H - 196} fill={`url(#${id}-fade)`} />
        </mask>
        <filter id={`${id}-glow`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <linearGradient id={`${id}-refl`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff8fc7" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ff8fc7" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-sky)`} />
      <Stars seed={3} count={110} top={150} />
      <circle cx="600" cy="140" r="150" fill={`url(#${id}-halo)`} />
      <g transform="translate(600 120)">
        <circle r="84" fill={`url(#${id}-sun)`} mask={`url(#${id}-bands)`} />
      </g>
      <path d={ridge(21, 196, 70, 80, true)} fill={`url(#${id}-mtn)`} />
      <path d={ridge(21, 196, 70, 80, true).replace(/ L1200 300Z$/, '').replace(/^M0 300 L0/, 'M0')} fill="none" stroke="#ff4fd8" strokeWidth="1.6" opacity="0.7" filter={`url(#${id}-glow)`} />
      <path d={ridge(22, 196, 32, 55, true)} fill="#0d0220" />
      <rect y="196" width={W} height={H - 196} fill={`url(#${id}-floor)`} />
      <path d="M540 196 L660 196 L720 300 L480 300Z" fill={`url(#${id}-refl)`} />
      <g mask={`url(#${id}-gridmask)`} filter={`url(#${id}-glow)`}>
        <path d={grid.v} stroke="#ff3dd2" strokeWidth="1.3" fill="none" />
        <g className="banner-grid-run">
          {grid.h.map((y, i) => (
            <path key={i} d={`M0 ${y} L${W} ${y}`} stroke="#ff3dd2" strokeWidth={1 + i * 0.12} />
          ))}
        </g>
      </g>
      <rect y="194" width={W} height="3" fill="#ffd1f0" filter={`url(#${id}-glow)`} />
      {palm(110, 1.1, false)}
      {palm(205, 0.8, true)}
      {palm(1080, 1.05, true)}
      {palm(990, 0.75, false)}
      <Grain id={id} opacity={0.12} />
    </>
  )
}

function Blueprint({ id }: { id: string }) {
  return (
    <>
      <defs>
        <pattern id={`${id}-fine`} width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M20 0H0V20" fill="none" stroke="#fff" strokeOpacity="0.08" />
        </pattern>
        <pattern id={`${id}-major`} width="100" height="100" patternUnits="userSpaceOnUse">
          <path d="M100 0H0V100" fill="none" stroke="#fff" strokeOpacity="0.18" />
        </pattern>
        <radialGradient id={`${id}-bg`} cx="0.5" cy="0.4" r="0.8">
          <stop offset="0" stopColor="#1d5fbf" />
          <stop offset="1" stopColor="#0b2a63" />
        </radialGradient>
        <marker id={`${id}-arrow`} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0 0L10 5L0 10Z" fill="#cfe3ff" />
        </marker>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-bg)`} />
      <rect width={W} height={H} fill={`url(#${id}-fine)`} />
      <rect width={W} height={H} fill={`url(#${id}-major)`} />
      <g fill="none" stroke="#e6f0ff" strokeWidth="1.6" fontFamily="Georgia, serif">
        <text x="90" y="200" fontSize="170" strokeOpacity="0.85">Aa</text>
        <text x="420" y="170" fontSize="110" strokeOpacity="0.6">Bb</text>
        <circle cx="880" cy="130" r="80" strokeDasharray="6 6" strokeOpacity="0.6" />
        <circle cx="880" cy="130" r="4" fill="#e6f0ff" />
        <path d="M880 130 L940 76" strokeOpacity="0.8" />
        <path d="M80 245 H330" markerStart={`url(#${id}-arrow)`} markerEnd={`url(#${id}-arrow)`} strokeOpacity="0.8" />
        <path d="M80 236V254M330 236V254" strokeOpacity="0.8" />
        <path d="M1010 40 L1150 40 L1150 200 L1010 200Z M1010 40 L1150 200 M1150 40 L1010 200" strokeOpacity="0.4" />
        <path d="M720 260 Q800 200 880 260 T1040 260" strokeOpacity="0.5" />
      </g>
      <g fill="#cfe3ff" fontFamily="ui-monospace, monospace" fontSize="13" opacity="0.85">
        <text x="180" y="270">250 mm</text>
        <text x="945" y="70">R 80</text>
        <text x="1016" y="222">FIG. 3 — LETTERFORM</text>
        <text x="420" y="200">x-height 0.52</text>
      </g>
      <Grain id={id} opacity={0.12} />
    </>
  )
}

/** The time of day where the viewer is, for the banner that follows it. */
type Phase = 'night' | 'dawn' | 'day' | 'dusk'
function phaseNow(): Phase {
  const h = new Date().getHours()
  if (h >= 5 && h < 9) return 'dawn'
  if (h >= 9 && h < 17) return 'day'
  if (h >= 17 && h < 21) return 'dusk'
  return 'night'
}
const NORTH: Record<Phase, { sky: [string, string, string]; a1: [string, string]; a2: [string, string]; aurora: number; stars: number; mtn: string; pines: string; sun?: string }> = {
  night: { sky: ['#020617', '#0b2545', '#13315c'], a1: ['#a78bfa', '#34d399'], a2: ['#f0abfc', '#818cf8'], aurora: 1, stars: 140, mtn: '#0a1a33', pines: '#030a17' },
  dawn: { sky: ['#1e2a5a', '#8a5a9e', '#f6a6a1'], a1: ['#f9a8d4', '#5eead4'], a2: ['#fde68a', '#c4b5fd'], aurora: 0.5, stars: 40, mtn: '#3a2f5e', pines: '#17122b', sun: '#ffd8a8' },
  day: { sky: ['#2f6fb0', '#79b4e3', '#d6ecf8'], a1: ['#e0f2fe', '#a7f3d0'], a2: ['#ffffff', '#c7d2fe'], aurora: 0.3, stars: 0, mtn: '#5b7c9c', pines: '#1f3b4d', sun: '#fffbe6' },
  dusk: { sky: ['#1b1446', '#7a2f6b', '#f08a5d'], a1: ['#c084fc', '#34d399'], a2: ['#fb7185', '#818cf8'], aurora: 0.7, stars: 60, mtn: '#2b1d4a', pines: '#120a24', sun: '#ffb27a' },
}

function Northern({ id }: { id: string }) {
  const phase = phaseNow()
  const p = NORTH[phase]
  const auroraTop = 'M-50 120 C200 20 380 170 620 80 S1000 10 1260 90 L1260 180 C1000 100 820 200 620 160 S200 120 -50 210Z'
  return (
    <>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.sky[0]} />
          <stop offset="0.65" stopColor={p.sky[1]} />
          <stop offset="1" stopColor={p.sky[2]} />
        </linearGradient>
        <linearGradient id={`${id}-a1`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.a1[0]} stopOpacity="0" />
          <stop offset="0.5" stopColor={p.a1[1]} stopOpacity="0.9" />
          <stop offset="1" stopColor={p.a1[1]} stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}-a2`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.a2[0]} stopOpacity="0" />
          <stop offset="0.5" stopColor={p.a2[1]} stopOpacity="0.8" />
          <stop offset="1" stopColor={p.a2[1]} stopOpacity="0" />
        </linearGradient>
        <filter id={`${id}-blur`} x="-20%" y="-50%" width="140%" height="200%">
          <feGaussianBlur stdDeviation="14" />
        </filter>
        <radialGradient id={`${id}-sun`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={p.sun ?? '#fff'} />
          <stop offset="0.3" stopColor={p.sun ?? '#fff'} stopOpacity="0.8" />
          <stop offset="1" stopColor={p.sun ?? '#fff'} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-lake`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.sky[1]} />
          <stop offset="1" stopColor={p.sky[0]} />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-sky)`} />
      {p.stars > 0 && <Stars seed={9} count={p.stars} top={200} />}
      {p.sun && <circle cx={phase === 'day' ? 900 : phase === 'dawn' ? 250 : 950} cy={phase === 'day' ? 70 : 205} r={phase === 'day' ? 90 : 120} fill={`url(#${id}-sun)`} />}
      <g filter={`url(#${id}-blur)`} className="banner-aurora-sway" opacity={p.aurora}>
        <path d={auroraTop} fill={`url(#${id}-a1)`} />
        <path d="M-50 70 C250 150 450 20 700 110 S1050 60 1260 30 L1260 100 C1050 140 900 70 700 170 S250 90 -50 140Z" fill={`url(#${id}-a2)`} opacity="0.8" />
      </g>
      <path d={ridge(41, 215, 60, 90, true)} fill={p.mtn} />
      <path d={pines(42, 232, 60, 26)} fill={p.pines} />
      <rect y="232" width={W} height={H - 232} fill={`url(#${id}-lake)`} />
      <g opacity={0.3 * p.aurora} transform={`translate(0 ${232 * 2}) scale(1 -1)`} filter={`url(#${id}-blur)`}>
        <path d={auroraTop} fill={`url(#${id}-a1)`} />
      </g>
      <rect y="232" width={W} height="1.5" fill="#fff" opacity="0.18" />
      <Grain id={id} opacity={0.14} />
    </>
  )
}

function Galaxy({ id }: { id: string }) {
  const arms = useMemo(() => {
    const r = rng(77)
    return Array.from({ length: 380 }, () => {
      const arm = r() < 0.5 ? 0 : Math.PI
      const t = r() ** 0.7 * 5.2
      const a = arm + t * 0.9 + (r() - 0.5) * 0.5
      const rad = t * 46
      return { x: 840 + Math.cos(a) * rad * 1.8, y: 150 + Math.sin(a) * rad * 0.55, s: r() * 1.6 + 0.3, o: 0.3 + r() * 0.7, c: r() < 0.25 ? '#f9a8d4' : r() < 0.5 ? '#a5b4fc' : '#ffffff' }
    })
  }, [])
  return (
    <>
      <defs>
        <radialGradient id={`${id}-bg`} cx="0.7" cy="0.5" r="0.9">
          <stop offset="0" stopColor="#1e1145" />
          <stop offset="0.6" stopColor="#0a0620" />
          <stop offset="1" stopColor="#030014" />
        </radialGradient>
        <filter id={`${id}-nebula`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.004 0.012" numOctaves="4" seed="5" />
          <feColorMatrix values="0.9 0 0 0 0.25  0 0.2 0 0 0.05  0.6 0 0.8 0 0.3  0 0 0 2.2 -1" />
          <feGaussianBlur stdDeviation="2" />
        </filter>
        <radialGradient id={`${id}-core`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff7ed" />
          <stop offset="0.25" stopColor="#fbcfe8" stopOpacity="0.9" />
          <stop offset="1" stopColor="#7c3aed" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-bg)`} />
      <rect width={W} height={H} filter={`url(#${id}-nebula)`} opacity="0.75" />
      <Stars seed={13} count={160} />
      <g className="banner-spin" style={{ transformOrigin: '840px 150px' }}>
        {arms.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={s.s} fill={s.c} opacity={s.o} />
        ))}
      </g>
      <ellipse cx="840" cy="150" rx="120" ry="44" fill={`url(#${id}-core)`} />
      <Grain id={id} opacity={0.12} />
    </>
  )
}

function Ocean({ id }: { id: string }) {
  const layers = [
    { y: 176, a: 5, len: 70, top: '#3f8fbf', bot: '#2a6f97', speed: 'banner-wave-b' },
    { y: 196, a: 7, len: 90, top: '#2f7cab', bot: '#1d5c85', speed: 'banner-wave-a' },
    { y: 220, a: 9, len: 120, top: '#226a98', bot: '#154b70', speed: 'banner-wave-b' },
    { y: 248, a: 12, len: 150, top: '#185b86', bot: '#0d3a5a', speed: 'banner-wave-a' },
    { y: 280, a: 15, len: 190, top: '#0f4a72', bot: '#062640', speed: 'banner-wave-b' },
  ]
  const wave = (y: number, a: number, len: number, closed: boolean) => {
    let d = `M${-len * 2} ${y}`
    for (let x = -len * 2; x <= W + len * 2; x += len) d += ` Q${x + len / 4} ${y - a} ${x + len / 2} ${y} T${x + len} ${y}`
    return closed ? `${d} L${W + len * 2} ${H} L${-len * 2} ${H}Z` : d
  }
  const glints = useMemo(() => {
    const r = rng(61)
    return Array.from({ length: 46 }, () => {
      const y = 176 + r() ** 1.4 * 120
      const spread = 30 + (y - 176) * 0.9
      return { x: 780 + (r() - 0.5) * spread * 2, y, w: 6 + r() * 26 * ((y - 160) / 140), d: r() * 3 }
    })
  }, [])
  return (
    <>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3d2c8d" />
          <stop offset="0.35" stopColor="#c0397a" />
          <stop offset="0.65" stopColor="#ff8a4c" />
          <stop offset="0.6" stopColor="#ffb25b" />
        </linearGradient>
        <radialGradient id={`${id}-sun`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fffdf0" />
          <stop offset="0.35" stopColor="#ffe29a" />
          <stop offset="0.6" stopColor="#ffb25b" stopOpacity="0.6" />
          <stop offset="1" stopColor="#ff8a4c" stopOpacity="0" />
        </radialGradient>
        <filter id={`${id}-cloud`} x="-20%" y="-50%" width="140%" height="200%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
        {layers.map((l, i) => (
          <linearGradient key={i} id={`${id}-w${i}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={l.top} />
            <stop offset="1" stopColor={l.bot} />
          </linearGradient>
        ))}
        <linearGradient id={`${id}-path`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe7a3" stopOpacity="0.8" />
          <stop offset="1" stopColor="#ffe7a3" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-sky)`} />
      <g filter={`url(#${id}-cloud)`} opacity="0.85">
        <ellipse cx="260" cy="70" rx="170" ry="16" fill="#ffb3a7" />
        <ellipse cx="330" cy="58" rx="90" ry="12" fill="#ffd6c2" />
        <ellipse cx="1000" cy="110" rx="160" ry="12" fill="#ffc1a1" />
        <ellipse cx="520" cy="120" rx="120" ry="9" fill="#ffd0a8" />
        <ellipse cx="900" cy="45" rx="110" ry="10" fill="#e88bb0" opacity="0.7" />
      </g>
      <circle cx="780" cy="168" r="120" fill={`url(#${id}-sun)`} />
      <circle cx="780" cy="168" r="34" fill="#fffbe8" />
      <path d="M90 176 Q140 150 200 160 Q250 145 300 176Z" fill="#2c2350" opacity="0.8" />
      <path d="M1040 176 Q1090 160 1130 166 Q1170 156 1210 176Z" fill="#2c2350" opacity="0.7" />
      <rect y="174" width={W} height={H - 174} fill="#2a6f97" />
      {layers.map((l, i) => (
        <g key={i} className={l.speed}>
          <path d={wave(l.y, l.a, l.len, true)} fill={`url(#${id}-w${i})`} />
          <path d={wave(l.y, l.a, l.len, false)} fill="none" stroke="#bfe6ff" strokeOpacity={0.25 + i * 0.05} strokeWidth="1.4" />
        </g>
      ))}
      <path d="M760 176 L800 176 L900 300 L660 300Z" fill={`url(#${id}-path)`} opacity="0.55" />
      <g fill="#fff6d6">
        {glints.map((g, i) => (
          <rect key={i} x={g.x - g.w / 2} y={g.y} width={g.w} height="2" rx="1" opacity="0.8" className="banner-twinkle" style={{ animationDelay: `${g.d}s` }} />
        ))}
      </g>
      <g stroke="#3b1b3f" strokeWidth="2.2" fill="none" strokeLinecap="round" className="banner-birds">
        <path d="M200 70 q12 -10 24 0 q12 -10 24 0" />
        <path d="M262 52 q8 -7 16 0 q8 -7 16 0" />
        <path d="M168 92 q6 -5 12 0 q6 -5 12 0" />
      </g>
      <Grain id={id} opacity={0.14} />
    </>
  )
}

function Forest({ id }: { id: string }) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3b1d60" />
          <stop offset="0.5" stopColor="#c2410c" />
          <stop offset="1" stopColor="#fdba74" />
        </linearGradient>
        <radialGradient id={`${id}-sun`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff7ed" />
          <stop offset="0.5" stopColor="#fed7aa" />
          <stop offset="1" stopColor="#fed7aa" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-mist`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fde68a" stopOpacity="0" />
          <stop offset="1" stopColor="#fde68a" stopOpacity="0.35" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-sky)`} />
      <circle cx="850" cy="175" r="110" fill={`url(#${id}-sun)`} />
      <path d={pines(51, 205, 90, 40)} fill="#7c2d12" opacity="0.55" />
      <rect y="150" width={W} height="80" fill={`url(#${id}-mist)`} />
      <path d={pines(52, 240, 110, 34)} fill="#431407" opacity="0.8" />
      <rect y="190" width={W} height="70" fill={`url(#${id}-mist)`} opacity="0.7" />
      <path d={pines(53, 290, 150, 30)} fill="#1c0a03" />
      <rect y="282" width={W} height="20" fill="#1c0a03" />
      <g stroke="#1c0a03" strokeWidth="2.4" fill="none" strokeLinecap="round" className="banner-birds">
        <path d="M300 80 q10 -8 20 0 q10 -8 20 0" />
        <path d="M350 60 q8 -6 16 0 q8 -6 16 0" />
        <path d="M265 100 q7 -5 14 0 q7 -5 14 0" />
      </g>
      <Grain id={id} opacity={0.16} />
    </>
  )
}

function NeonCity({ id }: { id: string }) {
  const STREET = 238
  const city = useMemo(() => {
    const r = rng(99)
    const far: string[] = []
    for (let x = -10; x < W; ) {
      const w = 30 + r() * 50
      const h = 60 + r() * 110
      far.push(`M${x} ${STREET} V${STREET - h} H${x + w} V${STREET}Z`)
      x += w + r() * 6
    }
    const mid: Array<{ x: number; w: number; h: number; spire: boolean }> = []
    for (let x = -10; x < W; ) {
      const w = 40 + r() * 60
      mid.push({ x, w, h: 70 + r() * 120, spire: r() < 0.25 })
      x += w + 4 + r() * 10
    }
    const near: Array<{ x: number; w: number; h: number; win: Array<[number, number, string, number]>; trim: string }> = []
    for (let x = -20; x < W; ) {
      const w = 60 + r() * 80
      const h = 50 + r() * 110
      const win: Array<[number, number, string, number]> = []
      for (let wy = STREET - h + 10; wy < STREET - 10; wy += 11) {
        for (let wx = x + 7; wx < x + w - 9; wx += 9) {
          const v = r()
          if (v < 0.5) win.push([wx, wy, v < 0.36 ? '#ffd88a' : v < 0.44 ? '#7ef0ff' : '#ff9ce3', r()])
        }
      }
      near.push({ x, w, h, win, trim: r() < 0.5 ? '#ff4fd8' : '#29e7ff' })
      x += w + 6 + r() * 18
    }
    return { far: far.join(' '), mid, near }
  }, [])
  const scene = (
    <>
      <path d={city.far} fill="#3a1670" opacity="0.7" />
      {city.mid.map((b, i) => (
        <g key={i} fill="#22094a">
          <rect x={b.x} y={STREET - b.h} width={b.w} height={b.h} />
          {b.spire && <path d={`M${b.x + b.w / 2 - 2} ${STREET - b.h} V${STREET - b.h - 34} H${b.x + b.w / 2 + 2} V${STREET - b.h}Z`} />}
          {b.spire && <circle cx={b.x + b.w / 2} cy={STREET - b.h - 36} r="2.5" fill="#ff4f6d" className="banner-flicker-slow" />}
        </g>
      ))}
      {city.near.map((b, i) => (
        <g key={i}>
          <rect x={b.x} y={STREET - b.h} width={b.w} height={b.h} fill={`url(#${id}-bld)`} />
          <rect x={b.x} y={STREET - b.h} width={b.w} height="2.5" fill={b.trim} filter={`url(#${id}-glow)`} />
          <rect x={b.x} y={STREET - b.h} width="2" height={b.h} fill={b.trim} opacity="0.35" />
          {b.win.map(([x, y, c, f], k) => (
            <rect key={k} x={x} y={y} width="5" height="6" rx="0.6" fill={c} opacity={0.55 + f * 0.45} className={k % 23 === 0 ? 'banner-flicker' : undefined} />
          ))}
        </g>
      ))}
    </>
  )
  return (
    <>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#07021a" />
          <stop offset="0.5" stopColor="#2b0b5e" />
          <stop offset="0.85" stopColor="#8a1a7a" />
          <stop offset="1" stopColor="#ff3d9a" />
        </linearGradient>
        <linearGradient id={`${id}-bld`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1c0840" />
          <stop offset="1" stopColor="#0b0320" />
        </linearGradient>
        <filter id={`${id}-glow`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id={`${id}-wet`} x="0" y="0" width="100%" height="100%">
          <feGaussianBlur stdDeviation="2.5 1" />
        </filter>
        <radialGradient id={`${id}-moon`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffe6f6" stopOpacity="0.7" />
          <stop offset="1" stopColor="#ffe6f6" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-haze`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff3d9a" stopOpacity="0" />
          <stop offset="1" stopColor="#ff3d9a" stopOpacity="0.4" />
        </linearGradient>
        <linearGradient id={`${id}-street`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#140630" stopOpacity="0.55" />
          <stop offset="1" stopColor="#030008" stopOpacity="0.95" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-sky)`} />
      <Stars seed={5} count={70} top={120} />
      <circle cx="1030" cy="62" r="70" fill={`url(#${id}-moon)`} />
      <circle cx="1030" cy="62" r="26" fill="#fde7f3" />
      <circle cx="1040" cy="56" r="24" fill="#2b0b5e" opacity="0.55" />
      {scene}
      <rect y={STREET - 70} width={W} height="70" fill={`url(#${id}-haze)`} />
      <g fontFamily="'Arial Black', Impact, sans-serif" fontWeight="900" filter={`url(#${id}-glow)`}>
        <rect x="196" y="112" width="96" height="36" rx="6" fill="none" stroke="#ff4fd8" strokeWidth="2" opacity="0.8" />
        <text x="244" y="139" textAnchor="middle" fontSize="24" fill="#ffd1f5" stroke="#ff4fd8" strokeWidth="1.2" className="banner-flicker-slow">OPEN</text>
        <text x="800" y="132" fontSize="24" fill="#d6fbff" stroke="#29e7ff" strokeWidth="1.2">WORDS</text>
        <path d="M640 90 l14 -24 l14 24 z" fill="none" stroke="#ffe066" strokeWidth="2" />
      </g>
      {/* The wet street: the city again, upside down and blurred, under a dark sheen. */}
      <g transform={`translate(0 ${STREET * 2}) scale(1 -1)`} filter={`url(#${id}-wet)`} opacity="0.55">
        {scene}
      </g>
      <rect y={STREET} width={W} height={H - STREET} fill={`url(#${id}-street)`} />
      <rect y={STREET} width={W} height="1.5" fill="#ff7be0" opacity="0.7" filter={`url(#${id}-glow)`} />
      <g opacity="0.7" filter={`url(#${id}-glow)`} strokeLinecap="round">
        <path d="M120 268 h70 M520 282 h46 M880 262 h90" stroke="#29e7ff" strokeWidth="2.5" />
        <path d="M300 276 h60 M700 270 h40 M1050 286 h70" stroke="#ff4fd8" strokeWidth="2.5" />
      </g>
      <Grain id={id} opacity={0.12} />
    </>
  )
}

const ART: Record<string, (p: { id: string }) => ReactNode> = {
  words: Words,
  topo: Topo,
  paper: Paper,
  halftone: Halftone,
  synthwave: Synthwave,
  blueprint: Blueprint,
  northern: Northern,
  galaxy: Galaxy,
  ocean: Ocean,
  forest: Forest,
  neoncity: NeonCity,
}

export function hasBannerArt(style: string | undefined): boolean {
  return Boolean(style && ART[style])
}

/** The banner's picture, filling its box behind whatever sits on it. */
export function BannerArt({ style }: { style: string }) {
  const id = `ba${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const Art = ART[style]
  if (!Art) return null
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className="pointer-events-none absolute inset-0 size-full" aria-hidden="true">
      <Art id={id} />
    </svg>
  )
}
