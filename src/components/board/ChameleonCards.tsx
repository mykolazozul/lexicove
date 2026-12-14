import { cx } from '../../lib/cx'
import { cardOf, type Color } from '../../lib/board/chameleon'

/** Each colour: its main shade, a darker one for depth, and a light one for highlights. */
export const CHAM_COLORS: Record<Color | 'w', { main: string; dark: string; light: string }> = {
  r: { main: '#ef4444', dark: '#b91c1c', light: '#fca5a5' },
  y: { main: '#f5b301', dark: '#b45309', light: '#fde68a' },
  g: { main: '#16a34a', dark: '#14532d', light: '#86efac' },
  b: { main: '#2563eb', dark: '#1e3a8a', light: '#93c5fd' },
  w: { main: '#2a2540', dark: '#141022', light: '#6d5fa8' },
}

/** The chameleon itself: a curled tail, a crest, a big eye — the game's own mark. */
export function ChameleonMark({ className, colors = ['#ef4444', '#f5b301', '#16a34a', '#2563eb'], x, y, width, height, gid = 'cham-body' }: { className?: string; colors?: string[]; x?: number; y?: number; width?: number; height?: number; /** Its gradient's id: one of its own when two in other colours show at once. */ gid?: string }) {
  // Inside another picture (a card) it takes a place and size there; alone, its class sizes it.
  return (
    <svg viewBox="0 0 64 48" x={x} y={y} width={width} height={height} className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={colors[0]} />
          <stop offset="0.35" stopColor={colors[1]} />
          <stop offset="0.65" stopColor={colors[2]} />
          <stop offset="1" stopColor={colors[3]} />
        </linearGradient>
      </defs>
      {/* Tail curling under, body, head with a crest. */}
      <path d="M14 30 Q4 30 5 22 Q6 14 14 15 Q20 16 19 22 Q18 26 14 25 Q11 24 12 21" fill="none" stroke={`url(#${gid})`} strokeWidth="4.5" strokeLinecap="round" />
      <path d="M14 26 Q20 16 34 15 Q44 14 50 18 L58 22 Q60 25 56 27 L50 28 Q44 36 32 36 Q20 36 14 26 Z" fill={`url(#${gid})`} stroke="#1d1830" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M36 15 Q40 9 46 12" fill="none" stroke="#1d1830" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="45" cy="21" r="5" fill="#fff" stroke="#1d1830" strokeWidth="1.4" />
      <circle cx="46.5" cy="21" r="2.2" fill="#1d1830" />
      <path d="M22 36 L20 42 M32 36 L33 42" stroke="#1d1830" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M24 22 Q28 20 32 22 M26 28 Q30 26 34 28" stroke="#fff" strokeOpacity="0.5" strokeWidth="1.4" fill="none" strokeLinecap="round" />
    </svg>
  )
}

/** A card's sign, drawn: numbers as text, the action cards as pictures. */
function Sign({ sign, color, big }: { sign: string; color: string; big?: boolean }) {
  if (/\d/.test(sign)) {
    return (
      <text x="50" y={big ? 66 : 64} textAnchor="middle" fontSize={big ? 46 : 40} fontWeight="900" fontFamily="'Manrope', 'Segoe UI', system-ui, sans-serif" fill={color} stroke="#fff" strokeWidth="1" paintOrder="stroke">
        {sign}
      </text>
    )
  }
  const s = { fill: 'none', stroke: color, strokeWidth: 7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  if (sign === 'S') return <g><circle cx="50" cy="50" r="18" {...s} /><path d="M37 63 L63 37" {...s} /></g>
  if (sign === 'T') return <g><path d="M34 46 Q36 32 52 32 L60 32" {...s} /><path d="M55 25 L62 32 L55 39" {...s} /><path d="M66 54 Q64 68 48 68 L40 68" {...s} /><path d="M45 61 L38 68 L45 75" {...s} /></g>
  if (sign === '+') return <text x="50" y="62" textAnchor="middle" fontSize="34" fontWeight="900" fontFamily="'Manrope', system-ui, sans-serif" fill={color}>+2</text>
  return null
}

/**
 * A card, face up or face down. Colour cards: their colour with a soft wave pattern, the sign big
 * in a white diamond and small in two corners. Chameleons: dark, with the four colours and the
 * chameleon. The back: the game's mark on deep violet.
 */
export function ChamCard({ id, back, className, dim, glow }: { id?: number; back?: boolean; className?: string; dim?: boolean; glow?: boolean }) {
  if (back || id === undefined) {
    // The back: deep violet with a fine gold lattice, a double gold frame with corner ornaments,
    // and in the middle a medallion — rays, a ring of the four colours, the chameleon.
    const ring = (['r', 'y', 'g', 'b'] as const).map((k, i) => {
      const a0 = (i * Math.PI) / 2 - Math.PI / 2 + 0.06
      const a1 = a0 + Math.PI / 2 - 0.12
      const r = 23
      return <path key={k} d={`M${50 + Math.cos(a0) * r} ${75 + Math.sin(a0) * r} A${r} ${r} 0 0 1 ${50 + Math.cos(a1) * r} ${75 + Math.sin(a1) * r}`} fill="none" stroke={CHAM_COLORS[k].main} strokeWidth="4.2" strokeLinecap="round" />
    })
    const corner = (x: number, y: number, rot: number) => (
      <g transform={`translate(${x} ${y}) rotate(${rot})`} fill="none" stroke="#e9c46a" strokeWidth="1.1" strokeLinecap="round">
        <path d="M0 9 Q0 0 9 0" />
        <path d="M3 12 Q3 3 12 3" opacity="0.6" />
        <circle cx="4.5" cy="4.5" r="1.4" fill="#e9c46a" stroke="none" />
      </g>
    )
    return (
      <svg viewBox="0 0 100 150" className={cx('block drop-shadow-[0_3px_5px_rgb(0_0_0/0.35)]', className)} aria-hidden="true">
        <defs>
          <linearGradient id="cham-back" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#4a2bb8" />
            <stop offset="0.55" stopColor="#2a1677" />
            <stop offset="1" stopColor="#140a3d" />
          </linearGradient>
          <pattern id="cham-lattice" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <path d="M0 0 H10 M0 0 V10" fill="none" stroke="#e9c46a" strokeOpacity="0.13" strokeWidth="0.7" />
          </pattern>
          <radialGradient id="cham-glow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#a78bfa" stopOpacity="0.55" />
            <stop offset="1" stopColor="#a78bfa" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="cham-shine" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.18" />
            <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="96" height="146" rx="12" fill="url(#cham-back)" stroke="#fff" strokeWidth="3" />
        <rect x="7" y="7" width="86" height="136" rx="8" fill="url(#cham-lattice)" />
        <rect x="8" y="8" width="84" height="134" rx="7" fill="none" stroke="#e9c46a" strokeWidth="1.2" />
        <rect x="11" y="11" width="78" height="128" rx="5" fill="none" stroke="#e9c46a" strokeOpacity="0.55" strokeWidth="0.6" />
        {corner(12, 12, 0)}
        {corner(88, 12, 90)}
        {corner(88, 138, 180)}
        {corner(12, 138, 270)}
        {/* Little diamonds above and below the medallion. */}
        <path d="M50 22 l3 5 l-3 5 l-3 -5z M50 118 l3 5 l-3 5 l-3 -5z" fill="#e9c46a" />
        <path d="M50 34 V44 M50 106 V116" stroke="#e9c46a" strokeOpacity="0.6" strokeWidth="0.8" />
        <circle cx="50" cy="75" r="40" fill="url(#cham-glow)" />
        {Array.from({ length: 24 }, (_, i) => {
          const a2 = (i / 24) * Math.PI * 2
          return <line key={i} x1={50 + Math.cos(a2) * 27} y1={75 + Math.sin(a2) * 27} x2={50 + Math.cos(a2) * (i % 2 ? 31 : 35)} y2={75 + Math.sin(a2) * (i % 2 ? 31 : 35)} stroke="#e9c46a" strokeOpacity="0.5" strokeWidth="0.8" strokeLinecap="round" />
        })}
        {ring}
        <circle cx="50" cy="75" r="19.5" fill="#1a0f45" stroke="#e9c46a" strokeWidth="0.8" />
        <ChameleonMark x={33} y={62} width={34} height={26} />
        <rect x="2" y="2" width="96" height="146" rx="12" fill="url(#cham-shine)" />
      </svg>
    )
  }
  const card = cardOf(id)
  const c = CHAM_COLORS[card.color]
  const wild = card.color === 'w'
  const gid = `cham-${card.color}`
  return (
    <svg viewBox="0 0 100 150" className={cx('block drop-shadow-[0_3px_5px_rgb(0_0_0/0.35)] transition-[filter,opacity]', dim && 'opacity-55 saturate-50', glow && 'drop-shadow-[0_0_10px_rgb(255_255_255/0.6)]', className)} role="img" aria-label={`${card.color}${card.sign}`}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor={c.light} />
          <stop offset="0.25" stopColor={c.main} />
          <stop offset="1" stopColor={c.dark} />
        </linearGradient>
        <pattern id={`${gid}-wave`} width="24" height="12" patternUnits="userSpaceOnUse">
          <path d="M0 6 Q6 0 12 6 T24 6" fill="none" stroke="#fff" strokeOpacity="0.12" strokeWidth="1.5" />
        </pattern>
      </defs>
      <rect x="2" y="2" width="96" height="146" rx="12" fill={`url(#${gid})`} stroke="#fff" strokeWidth="3" />
      <rect x="8" y="8" width="84" height="134" rx="8" fill={`url(#${gid}-wave)`} />
      {wild ? (
        <g>
          {/* Four colour petals around the chameleon. */}
          {(['r', 'y', 'g', 'b'] as const).map((k, i) => (
            <path key={k} d="M50 75 L50 37 A38 38 0 0 1 88 75 Z" fill={CHAM_COLORS[k].main} transform={`rotate(${i * 90} 50 75)`} opacity="0.95" />
          ))}
          <circle cx="50" cy="75" r="22" fill="#fff" />
          <ChameleonMark x={31} y={61} width={38} height={28} />
          {card.sign === 'F' && (
            <text x="50" y="136" textAnchor="middle" fontSize="20" fontWeight="900" fill="#fff" fontFamily="'Manrope', system-ui, sans-serif">
              +4
            </text>
          )}
        </g>
      ) : (
        <g>
          <rect x="22" y="47" width="56" height="56" rx="14" fill="#fff" transform="rotate(45 50 75)" />
          <g transform="translate(0 25)">
            <Sign sign={card.sign} color={c.main} big />
          </g>
        </g>
      )}
      {/* The sign small in two corners, readable in a fanned hand. */}
      <g>
        <text x="14" y="26" fontSize="17" fontWeight="900" fill="#fff" fontFamily="'Manrope', system-ui, sans-serif">
          {cornerOf(card.sign)}
        </text>
        <text x="86" y="124" fontSize="17" fontWeight="900" fill="#fff" fontFamily="'Manrope', system-ui, sans-serif" transform="rotate(180 86 129)" textAnchor="start">
          {cornerOf(card.sign)}
        </text>
      </g>
    </svg>
  )
}

function cornerOf(sign: string): string {
  if (sign === 'S') return '⊘'
  if (sign === 'T') return '⇄'
  if (sign === '+') return '+2'
  if (sign === 'W') return '★'
  if (sign === 'F') return '+4'
  return sign
}
