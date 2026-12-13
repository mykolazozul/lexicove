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
    const lines: string[] = []
    for (let i = -16; i <= 16; i++) lines.push(`M${600 + i * 18} 190 L${600 + i * 160} ${H}`)
    for (let k = 0; k < 9; k++) {
      const y = 190 + (H - 190) * (k / 8) ** 1.8
      lines.push(`M0 ${y} L${W} ${y}`)
    }
    return lines.join(' ')
  }, [])
  return (
    <>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0d0221" />
          <stop offset="0.55" stopColor="#3b0a63" />
          <stop offset="1" stopColor="#ff2a6d" />
        </linearGradient>
        <linearGradient id={`${id}-sun`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff275" />
          <stop offset="0.5" stopColor="#ff8c42" />
          <stop offset="1" stopColor="#ff2a6d" />
        </linearGradient>
        <clipPath id={`${id}-cut`}>
          {Array.from({ length: 7 }, (_, i) => (
            <rect key={i} x={-W} y={i * 22 + (i > 2 ? (i - 2) * 3 : 0)} width={W * 2} height={22 - (i > 2 ? (i - 2) * 3 : 0)} />
          ))}
        </clipPath>
        <filter id={`${id}-glow`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="6" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <linearGradient id={`${id}-floor`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1a0633" />
          <stop offset="1" stopColor="#090014" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-sky)`} />
      <Stars seed={3} count={70} top={150} />
      <g transform="translate(600 40)" clipPath={`url(#${id}-cut)`}>
        <circle cx="0" cy="80" r="80" fill={`url(#${id}-sun)`} filter={`url(#${id}-glow)`} transform="translate(0 0)" />
      </g>
      <path d={ridge(21, 190, 55, 70, true)} fill="#2b0a4a" />
      <path d={ridge(22, 190, 30, 50, true)} fill="#16052b" />
      <rect y="190" width={W} height={H - 190} fill={`url(#${id}-floor)`} />
      <path d={grid} stroke="#ff2a6d" strokeWidth="1.6" fill="none" opacity="0.85" filter={`url(#${id}-glow)`} className="banner-grid-run" />
      <rect y="188" width={W} height="3" fill="#ff7bd5" opacity="0.8" filter={`url(#${id}-glow)`} />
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

function Northern({ id }: { id: string }) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#020617" />
          <stop offset="0.7" stopColor="#0b2545" />
          <stop offset="1" stopColor="#13315c" />
        </linearGradient>
        <linearGradient id={`${id}-a1`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a78bfa" stopOpacity="0" />
          <stop offset="0.5" stopColor="#34d399" stopOpacity="0.9" />
          <stop offset="1" stopColor="#34d399" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}-a2`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f0abfc" stopOpacity="0" />
          <stop offset="0.5" stopColor="#818cf8" stopOpacity="0.8" />
          <stop offset="1" stopColor="#22d3ee" stopOpacity="0" />
        </linearGradient>
        <filter id={`${id}-blur`} x="-20%" y="-50%" width="140%" height="200%">
          <feGaussianBlur stdDeviation="14" />
        </filter>
        <linearGradient id={`${id}-lake`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b2545" />
          <stop offset="1" stopColor="#020617" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-sky)`} />
      <Stars seed={9} count={140} top={200} />
      <g filter={`url(#${id}-blur)`} className="banner-aurora-sway">
        <path d="M-50 120 C200 20 380 170 620 80 S1000 10 1260 90 L1260 180 C1000 100 820 200 620 160 S200 120 -50 210Z" fill={`url(#${id}-a1)`} />
        <path d="M-50 70 C250 150 450 20 700 110 S1050 60 1260 30 L1260 100 C1050 140 900 70 700 170 S250 90 -50 140Z" fill={`url(#${id}-a2)`} opacity="0.8" />
      </g>
      <path d={ridge(41, 215, 60, 90, true)} fill="#0a1a33" />
      <path d={pines(42, 232, 60, 26)} fill="#030a17" />
      <rect y="232" width={W} height={H - 232} fill={`url(#${id}-lake)`} />
      <g opacity="0.3" transform={`translate(0 ${232 * 2}) scale(1 -1)`} filter={`url(#${id}-blur)`}>
        <path d="M-50 120 C200 20 380 170 620 80 S1000 10 1260 90 L1260 180 C1000 100 820 200 620 160 S200 120 -50 210Z" fill={`url(#${id}-a1)`} />
      </g>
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
  const waves = [
    { y: 170, c: '#2a6f97', a: 10 },
    { y: 195, c: '#1f5f86', a: 12 },
    { y: 222, c: '#164e73', a: 14 },
    { y: 252, c: '#0d3b5c', a: 16 },
    { y: 282, c: '#082a44', a: 18 },
  ]
  const wave = (y: number, a: number) => {
    let d = `M-200 ${H} L-200 ${y}`
    for (let x = -200; x <= W + 400; x += 100) d += ` Q${x + 25} ${y - a} ${x + 50} ${y} T${x + 100} ${y}`
    return `${d} L${W + 400} ${H}Z`
  }
  return (
    <>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffb703" />
          <stop offset="0.45" stopColor="#fb8500" />
          <stop offset="1" stopColor="#e76f51" />
        </linearGradient>
        <radialGradient id={`${id}-sun`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fffbe6" />
          <stop offset="0.6" stopColor="#ffd166" />
          <stop offset="1" stopColor="#ffd166" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-glint`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff3c4" stopOpacity="0.9" />
          <stop offset="1" stopColor="#fff3c4" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-sky)`} />
      <circle cx="760" cy="150" r="90" fill={`url(#${id}-sun)`} />
      <g fill="#fff" opacity="0.6">
        <path d="M200 70 q20 -14 40 0 q20 -14 40 0" stroke="#7c2d12" strokeWidth="2.5" fill="none" />
        <path d="M290 50 q12 -9 24 0 q12 -9 24 0" stroke="#7c2d12" strokeWidth="2" fill="none" />
      </g>
      {waves.map((w, i) => (
        <path key={i} d={wave(w.y, w.a)} fill={w.c} className={i % 2 ? 'banner-wave-a' : 'banner-wave-b'} />
      ))}
      <path d="M700 165 L820 165 L860 300 L660 300Z" fill={`url(#${id}-glint)`} opacity="0.45" />
      <g stroke="#fff" strokeOpacity="0.5" strokeWidth="2" strokeLinecap="round">
        <path d="M720 185h40M735 205h50M705 230h30M745 255h60" />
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
  const city = useMemo(() => {
    const r = rng(99)
    const back: Array<{ x: number; w: number; h: number }> = []
    const front: Array<{ x: number; w: number; h: number; win: Array<[number, number, string]> }> = []
    for (let x = -10; x < W; x += 40 + r() * 50) back.push({ x, w: 40 + r() * 60, h: 90 + r() * 120 })
    for (let x = -20; x < W; x += 60 + r() * 70) {
      const w = 50 + r() * 70
      const h = 60 + r() * 140
      const win: Array<[number, number, string]> = []
      for (let wy = H - 60 - h + 10; wy < H - 70; wy += 12) {
        for (let wx = x + 6; wx < x + w - 8; wx += 10) {
          if (r() < 0.45) win.push([wx, wy, r() < 0.7 ? '#fde68a' : r() < 0.5 ? '#67e8f9' : '#f0abfc'])
        }
      }
      front.push({ x, w, h, win })
    }
    return { back, front }
  }, [])
  return (
    <>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0f0326" />
          <stop offset="0.6" stopColor="#4c1d95" />
          <stop offset="1" stopColor="#db2777" />
        </linearGradient>
        <filter id={`${id}-glow`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3.5" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <linearGradient id={`${id}-street`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1a0b2e" />
          <stop offset="1" stopColor="#05010d" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-sky)`} />
      <Stars seed={5} count={50} top={120} />
      <circle cx="1020" cy="70" r="34" fill="#fce7f3" opacity="0.9" filter={`url(#${id}-glow)`} />
      <g fill="#2e1065" opacity="0.9">
        {city.back.map((b, i) => (
          <rect key={i} x={b.x} y={H - 60 - b.h} width={b.w} height={b.h} />
        ))}
      </g>
      <g>
        {city.front.map((b, i) => (
          <g key={i}>
            <rect x={b.x} y={H - 60 - b.h} width={b.w} height={b.h} fill="#12062a" />
            <rect x={b.x} y={H - 60 - b.h} width={b.w} height="2" fill={i % 2 ? '#f472b6' : '#22d3ee'} filter={`url(#${id}-glow)`} />
            {b.win.map(([x, y, c], k) => (
              <rect key={k} x={x} y={y} width="5" height="6" fill={c} opacity="0.85" className={k % 17 === 0 ? 'banner-flicker' : undefined} />
            ))}
          </g>
        ))}
      </g>
      <g fontFamily="'Arial Black', Impact, sans-serif" fontWeight="900" filter={`url(#${id}-glow)`}>
        <text x="215" y="140" fontSize="30" fill="none" stroke="#f472b6" strokeWidth="2.2" className="banner-flicker-slow">OPEN</text>
        <text x="760" y="120" fontSize="26" fill="none" stroke="#22d3ee" strokeWidth="2">WORDS</text>
      </g>
      <rect y={H - 60} width={W} height="60" fill={`url(#${id}-street)`} />
      <g opacity="0.35" filter={`url(#${id}-glow)`}>
        <rect x="0" y={H - 58} width={W} height="2" fill="#f472b6" />
        <path d="M230 250 h40 M780 262 h60 M480 275 h30 M1000 256 h50" stroke="#22d3ee" strokeWidth="3" />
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
