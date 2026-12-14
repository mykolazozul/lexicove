import { useId } from 'react'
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

/**
 * The chameleon, the game's own mark: a head in profile looking right - the tall casque over its
 * head, the turret eye with its rings and a bright pupil, scales, the long smile of the jaw, a
 * striped throat - coloured in `colors` from the back of the casque to the snout, lit from above.
 */
export function ChameleonMark({ className, colors = ['#ef4444', '#f5b301', '#16a34a', '#2563eb'], x, y, width, height, gid }: { className?: string; colors?: string[]; x?: number; y?: number; width?: number; height?: number; /** Its gradients' ids (each drawing gets its own otherwise). */ gid?: string }) {
  const own = useId().replace(/:/g, '')
  const id = gid ?? `cham-${own}`
  const ink = '#1d1830'
  // Inside another picture (a card) it takes a place and size there; alone, its class sizes it.
  // The picture is cut to the head itself (outline included), so it sits centred wherever it goes.
  return (
    <svg viewBox="2.3 2.4 60.6 41.6" x={x} y={y} width={width} height={height} className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-skin`} x1="0" y1="0" x2="1" y2="0.6">
          <stop offset="0" stopColor={colors[0]} />
          <stop offset="0.38" stopColor={colors[1]} />
          <stop offset="0.68" stopColor={colors[2]} />
          <stop offset="1" stopColor={colors[3]} />
        </linearGradient>
        {/* Light from above, shade under the jaw. */}
        <linearGradient id={`${id}-light`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.45" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.35" />
        </linearGradient>
        <radialGradient id={`${id}-eye`} cx="0.38" cy="0.32" r="0.75">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.3" />
        </radialGradient>
        <pattern id={`${id}-scales`} width="4" height="4" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.1" fill="#fff" opacity="0.22" />
        </pattern>
        <clipPath id={`${id}-clip`}>
          <path d="M5 40 C3 29 7 17 16 9 C22 4 31 3 37 8 C40 11 43 14 47 16 C53 18 58 22 60.5 27 C62 30 60 33 56 34.5 C50 37 44 39 37 40.5 C27 42.5 14 44 5 40 Z" />
        </clipPath>
      </defs>
      {/* The head and its casque in one shape. */}
      <path d="M5 40 C3 29 7 17 16 9 C22 4 31 3 37 8 C40 11 43 14 47 16 C53 18 58 22 60.5 27 C62 30 60 33 56 34.5 C50 37 44 39 37 40.5 C27 42.5 14 44 5 40 Z" fill={`url(#${id}-skin)`} />
      <g clipPath={`url(#${id}-clip)`}>
        <rect width="64" height="48" fill={`url(#${id}-scales)`} />
        {/* Rows of bigger scales along the casque. */}
        {[[14, 14], [19, 10.5], [25, 8.5], [31, 9], [12, 21], [18, 17], [24, 14.5], [30, 14.5]].map(([cx, cy], i) => (
          <circle key={i} cx={cx} cy={cy} r={1.5} fill="none" stroke={ink} strokeOpacity="0.28" strokeWidth="0.6" />
        ))}
        {/* The throat: soft stripes. */}
        {[0, 1, 2, 3].map((k) => (
          <path key={k} d={`M${30 + k * 5} 42 Q${31 + k * 5} 37 ${34 + k * 5} 35`} fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="1.3" strokeLinecap="round" />
        ))}
        <rect width="64" height="48" fill={`url(#${id}-light)`} />
      </g>
      {/* Outline, the ridge of the casque, the brow. */}
      <path d="M5 40 C3 29 7 17 16 9 C22 4 31 3 37 8 C40 11 43 14 47 16 C53 18 58 22 60.5 27 C62 30 60 33 56 34.5 C50 37 44 39 37 40.5 C27 42.5 14 44 5 40 Z" fill="none" stroke={ink} strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M8 31 C9 21 15 12 24 8.5" fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M34 15 C38 13.5 43 14.5 46 17.5" fill="none" stroke={ink} strokeWidth="1.2" strokeLinecap="round" />
      {/* The long smile of the jaw, and a nostril. */}
      <path d="M60 29.5 C54 31.5 47 32 41 31.5" fill="none" stroke={ink} strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="56.5" cy="24.5" r="0.9" fill={ink} />
      {/* The turret eye: rings round a little opening, the pupil looking ahead. */}
      <circle cx="39.5" cy="23" r="8" fill={`url(#${id}-skin)`} stroke={ink} strokeWidth="1.4" />
      <circle cx="39.5" cy="23" r="8" fill={`url(#${id}-eye)`} />
      <circle cx="40.2" cy="22.8" r="5.6" fill="none" stroke={ink} strokeOpacity="0.35" strokeWidth="0.8" />
      <circle cx="40.8" cy="22.6" r="3.6" fill="#fffbe6" stroke={ink} strokeWidth="1" />
      <circle cx="41.6" cy="22.4" r="2" fill={ink} />
      <circle cx="40.9" cy="21.6" r="0.75" fill="#fff" />
    </svg>
  )
}

const FONT = "'Manrope', 'Segoe UI', system-ui, sans-serif"

/**
 * A card's sign, drawn big: numbers as type (6 and 9 underlined so they can't be mixed up), the
 * action cards as pictures. Each with a dark offset shadow under it, so it stands off the card.
 */
function Sign({ sign, color }: { sign: string; color: string }) {
  const draw = (stroke: string, dx = 0, dy = 0, opacity = 1) => {
    if (/\d/.test(sign))
      return (
        <g transform={`translate(${dx} ${dy})`} opacity={opacity}>
          <text x="50" y="92" textAnchor="middle" fontSize="50" fontWeight="900" fontFamily={FONT} fill={stroke} letterSpacing="-1">
            {sign}
          </text>
          {(sign === '6' || sign === '9') && <rect x="38" y="96" width="24" height="4.5" rx="2.2" fill={stroke} />}
        </g>
      )
    const st = { fill: 'none', stroke, strokeWidth: 8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
    if (sign === 'S')
      return (
        <g transform={`translate(${dx} ${dy})`} opacity={opacity}>
          <circle cx="50" cy="75" r="19" {...st} />
          <path d="M36.5 88.5 L63.5 61.5" {...st} />
        </g>
      )
    if (sign === 'T')
      return (
        <g transform={`translate(${dx} ${dy})`} opacity={opacity}>
          <path d="M33 71 Q35 56 52 56 L61 56" {...st} />
          <path d="M55 48.5 L62.5 56 L55 63.5" {...st} />
          <path d="M67 79 Q65 94 48 94 L39 94" {...st} />
          <path d="M45 86.5 L37.5 94 L45 101.5" {...st} />
        </g>
      )
    if (sign === '+')
      return (
        <g transform={`translate(${dx} ${dy})`} opacity={opacity}>
          {/* Two cards fanned behind, "+2" big over them. */}
          <rect x="31" y="52" width="20" height="28" rx="3.5" fill="none" stroke={stroke} strokeOpacity="0.35" strokeWidth="2.4" transform="rotate(-14 41 66)" />
          <rect x="49" y="52" width="20" height="28" rx="3.5" fill="none" stroke={stroke} strokeOpacity="0.35" strokeWidth="2.4" transform="rotate(14 59 66)" />
          <text x="50" y="90" textAnchor="middle" fontSize="31" fontWeight="900" fontFamily={FONT} fill={stroke} letterSpacing="-1">
            +2
          </text>
        </g>
      )
    return null
  }
  return (
    <g>
      {draw('#000', 1.6, 2.2, 0.22)}
      {draw(color)}
    </g>
  )
}

/** The small sign in a corner, readable in a fanned hand, with a pip of the card's colour. */
function Index({ sign, x, y, flip }: { sign: string; x: number; y: number; flip?: boolean }) {
  // The big sign drawn small, in white (a picture, not a font's symbol), centred on (x, y) inside
  // the inner frame; the bottom one is the top one turned round, the same distance from its edges.
  const picture = sign !== 'W' && sign !== 'F' && sign !== '+'
  return (
    <g transform={flip ? `rotate(180 ${x} ${y})` : undefined}>
      {picture ? (
        <g transform={`translate(${x} ${y}) scale(0.3) translate(-50 -75)`}>
          <Sign sign={sign} color="#fff" />
        </g>
      ) : (
        <text x={x} y={y + 4.6} textAnchor="middle" fontSize={sign === 'W' ? 13 : 11} fontWeight="900" fontFamily={FONT} fill="#fff">
          {cornerOf(sign)}
        </text>
      )}
    </g>
  )
}

/** Shared gradients for the faces, once per page (the same ids drawn twice paint the same). */
function FaceDefs({ gid, c }: { gid: string; c: { main: string; dark: string; light: string } }) {
  return (
    <defs>
      <linearGradient id={gid} x1="0" y1="0" x2="0.45" y2="1">
        <stop offset="0" stopColor={c.light} />
        <stop offset="0.22" stopColor={c.main} />
        <stop offset="1" stopColor={c.dark} />
      </linearGradient>
      {/* Chameleon scales, faint. */}
      <pattern id={`${gid}-scales`} width="10" height="9" patternUnits="userSpaceOnUse">
        <path d="M0 9 Q5 1 10 9" fill="none" stroke="#fff" strokeOpacity="0.13" strokeWidth="1.1" />
        <path d="M-5 4.5 Q0 -3.5 5 4.5 M5 4.5 Q10 -3.5 15 4.5" fill="none" stroke="#fff" strokeOpacity="0.07" strokeWidth="1" />
      </pattern>
      <linearGradient id="cham-gloss" x1="0" y1="0" x2="0.7" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity="0.42" />
        <stop offset="0.32" stopColor="#fff" stopOpacity="0.06" />
        <stop offset="0.33" stopColor="#fff" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity="0.12" />
      </linearGradient>
      <radialGradient id="cham-oval" cx="0.4" cy="0.32" r="0.8">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.75" stopColor="#f4f1fb" />
        <stop offset="1" stopColor="#dcd6ee" />
      </radialGradient>
      <linearGradient id="cham-gold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fff1b8" />
        <stop offset="0.3" stopColor="#e9c46a" />
        <stop offset="0.55" stopColor="#b8862b" />
        <stop offset="0.8" stopColor="#f3d982" />
        <stop offset="1" stopColor="#a8741c" />
      </linearGradient>
    </defs>
  )
}

/**
 * A card, face up or face down. Colour cards: their colour with chameleon scales, a white inner
 * frame, the sign big on a white tilted oval with a shadow under it, and small in two corners;
 * gloss across the top. Chameleons: midnight with a gold frame, four glossy petals and the
 * chameleon in a white medallion. The back: deep violet, a gold lattice and gold frame, a
 * medallion with rays and the four colours, and a sheen of foil.
 */
export function ChamCard({ id, back, className, dim, glow }: { id?: number; back?: boolean; className?: string; dim?: boolean; glow?: boolean }) {
  if (back || id === undefined) {
    const ring = (['r', 'y', 'g', 'b'] as const).map((k, i) => {
      const a0 = (i * Math.PI) / 2 - Math.PI / 2 + 0.07
      const a1 = a0 + Math.PI / 2 - 0.14
      const r = 22.5
      return <path key={k} d={`M${50 + Math.cos(a0) * r} ${75 + Math.sin(a0) * r} A${r} ${r} 0 0 1 ${50 + Math.cos(a1) * r} ${75 + Math.sin(a1) * r}`} fill="none" stroke={CHAM_COLORS[k].main} strokeWidth="5" strokeLinecap="round" />
    })
    const corner = (x: number, y: number, rot: number) => (
      <g transform={`translate(${x} ${y}) rotate(${rot})`} fill="none" stroke="url(#cham-gold)" strokeWidth="1.3" strokeLinecap="round">
        <path d="M0 11 Q0 0 11 0" />
        <path d="M3.5 14 Q3.5 3.5 14 3.5" opacity="0.6" />
        <path d="M6 6 q3 -5 8 -3 M6 6 q-5 3 -3 8" opacity="0.8" />
        <circle cx="5.5" cy="5.5" r="1.7" fill="url(#cham-gold)" stroke="none" />
      </g>
    )
    return (
      <svg viewBox="0 0 100 150" className={cx('block drop-shadow-[0_3px_5px_rgb(0_0_0/0.35)]', className)} aria-hidden="true">
        <FaceDefs gid="cham-back-face" c={CHAM_COLORS.w} />
        <defs>
          <linearGradient id="cham-back" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#5333c9" />
            <stop offset="0.5" stopColor="#2b1679" />
            <stop offset="1" stopColor="#120933" />
          </linearGradient>
          <pattern id="cham-lattice" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <path d="M0 0 H9 M0 0 V9" fill="none" stroke="#f3d982" strokeOpacity="0.14" strokeWidth="0.6" />
            <circle cx="0" cy="0" r="0.9" fill="#f3d982" fillOpacity="0.25" />
          </pattern>
          <radialGradient id="cham-glow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#b79cff" stopOpacity="0.6" />
            <stop offset="1" stopColor="#b79cff" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="cham-medal" cx="0.4" cy="0.35" r="0.7">
            <stop offset="0" stopColor="#2c1b6e" />
            <stop offset="1" stopColor="#0e0730" />
          </radialGradient>
          {/* Foil: a band of light across the card. */}
          <linearGradient id="cham-foil" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0.28" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.4" stopColor="#ffffff" stopOpacity="0.2" />
            <stop offset="0.46" stopColor="#fdf2c4" stopOpacity="0.12" />
            <stop offset="0.6" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect x="1.5" y="1.5" width="97" height="147" rx="11" fill="#fff" />
        <rect x="4" y="4" width="92" height="142" rx="9" fill="url(#cham-back)" />
        <rect x="7" y="7" width="86" height="136" rx="7" fill="url(#cham-lattice)" />
        <rect x="8.5" y="8.5" width="83" height="133" rx="6.5" fill="none" stroke="url(#cham-gold)" strokeWidth="1.6" />
        <rect x="11.5" y="11.5" width="77" height="127" rx="4.5" fill="none" stroke="url(#cham-gold)" strokeOpacity="0.55" strokeWidth="0.7" />
        {corner(13, 13, 0)}
        {corner(87, 13, 90)}
        {corner(87, 137, 180)}
        {corner(13, 137, 270)}
        <path d="M50 20 l3.4 5.6 l-3.4 5.6 l-3.4 -5.6z M50 119 l3.4 5.6 l-3.4 5.6 l-3.4 -5.6z" fill="url(#cham-gold)" />
        <path d="M50 33 V44 M50 106 V117" stroke="url(#cham-gold)" strokeOpacity="0.7" strokeWidth="0.9" />
        <circle cx="50" cy="75" r="42" fill="url(#cham-glow)" />
        {Array.from({ length: 32 }, (_, i) => {
          const a2 = (i / 32) * Math.PI * 2
          const long = i % 2 === 0
          return <line key={i} x1={50 + Math.cos(a2) * 27} y1={75 + Math.sin(a2) * 27} x2={50 + Math.cos(a2) * (long ? 36 : 31)} y2={75 + Math.sin(a2) * (long ? 36 : 31)} stroke="url(#cham-gold)" strokeOpacity={long ? 0.75 : 0.45} strokeWidth={long ? 1 : 0.7} strokeLinecap="round" />
        })}
        <circle cx="50" cy="75" r="26" fill="none" stroke="url(#cham-gold)" strokeWidth="1" />
        {ring}
        <circle cx="50" cy="75" r="19.5" fill="url(#cham-medal)" stroke="url(#cham-gold)" strokeWidth="1.4" />
        <circle cx="50" cy="75" r="17" fill="none" stroke="url(#cham-gold)" strokeOpacity="0.4" strokeWidth="0.6" />
        <ChameleonMark x={35.5} y={65.05} width={29} height={19.9} />
        <rect x="4" y="4" width="92" height="142" rx="9" fill="url(#cham-foil)" />
        <rect x="4" y="4" width="92" height="142" rx="9" fill="url(#cham-gloss)" opacity="0.6" />
      </svg>
    )
  }
  const card = cardOf(id)
  const c = CHAM_COLORS[card.color]
  const wild = card.color === 'w'
  const gid = `cham-${card.color}`
  return (
    <svg viewBox="0 0 100 150" className={cx('block drop-shadow-[0_3px_5px_rgb(0_0_0/0.35)] transition-[filter,opacity]', dim && 'opacity-55 saturate-50', glow && 'drop-shadow-[0_0_10px_rgb(255_255_255/0.6)]', className)} role="img" aria-label={`${card.color}${card.sign}`}>
      <FaceDefs gid={gid} c={c} />
      {/* The white border of a printed card, then the colour. */}
      <rect x="1.5" y="1.5" width="97" height="147" rx="11" fill="#fff" />
      <rect x="4.5" y="4.5" width="91" height="141" rx="8.5" fill={`url(#${gid})`} />
      <rect x="4.5" y="4.5" width="91" height="141" rx="8.5" fill={`url(#${gid}-scales)`} />
      {wild ? (
        <g>
          <rect x="8" y="8" width="84" height="134" rx="6" fill="none" stroke="url(#cham-gold)" strokeWidth="1.4" />
          {/* A ring of the four colours round the chameleon, each a glossy segment, and rays of gold. */}
          {Array.from({ length: 24 }, (_, i) => {
            const t = (i / 24) * Math.PI * 2
            return <line key={i} x1={50 + Math.cos(t) * 37} y1={75 + Math.sin(t) * 37} x2={50 + Math.cos(t) * (i % 2 ? 40 : 44)} y2={75 + Math.sin(t) * (i % 2 ? 40 : 44)} stroke="url(#cham-gold)" strokeOpacity="0.7" strokeWidth="1" strokeLinecap="round" />
          })}
          {(['r', 'y', 'g', 'b'] as const).map((k, i) => {
            const a0 = (i * Math.PI) / 2 - Math.PI / 2 + 0.05
            const a1 = a0 + Math.PI / 2 - 0.1
            const R = 34
            const r = 22
            const pt = (rad: number, t: number) => `${50 + Math.cos(t) * rad} ${75 + Math.sin(t) * rad}`
            return (
              <g key={k}>
                <path d={`M${pt(R, a0)} A${R} ${R} 0 0 1 ${pt(R, a1)} L${pt(r, a1)} A${r} ${r} 0 0 0 ${pt(r, a0)} Z`} fill={CHAM_COLORS[k].main} stroke="#fff" strokeOpacity="0.55" strokeWidth="0.8" />
                <path d={`M${pt(R - 3, a0 + 0.12)} A${R - 3} ${R - 3} 0 0 1 ${pt(R - 3, a1 - 0.12)}`} fill="none" stroke="#fff" strokeOpacity="0.4" strokeWidth="2.2" strokeLinecap="round" />
              </g>
            )
          })}
          <circle cx="50" cy="75" r="20.5" fill="url(#cham-oval)" stroke="url(#cham-gold)" strokeWidth="2" />
          {card.sign === 'F' ? (
            <g>
              <text x="51" y="84.5" textAnchor="middle" fontSize="25" fontWeight="900" fontFamily={FONT} fill="#000" opacity="0.2" letterSpacing="-1">
                +4
              </text>
              <text x="50" y="83" textAnchor="middle" fontSize="25" fontWeight="900" fontFamily={FONT} fill="#1d1830" letterSpacing="-1">
                +4
              </text>
            </g>
          ) : (
            <ChameleonMark x={35} y={64.7} width={30} height={20.6} />
          )}
        </g>
      ) : (
        <g>
          <rect x="9" y="9" width="82" height="132" rx="6" fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="1.2" />
          {/* The white oval, tilted, with a shadow under it. */}
          <ellipse cx="51.5" cy="78" rx="30" ry="44" fill="#000" opacity="0.18" transform="rotate(28 51.5 78)" />
          <ellipse cx="50" cy="75" rx="30" ry="44" fill="url(#cham-oval)" transform="rotate(28 50 75)" />
          <ellipse cx="50" cy="75" rx="27" ry="41" fill="none" stroke={c.main} strokeOpacity="0.25" strokeWidth="1" transform="rotate(28 50 75)" />
          <Sign sign={card.sign} color={c.main} />
        </g>
      )}
      <Index sign={card.sign} x={21} y={25} />
      <Index sign={card.sign} x={79} y={125} flip />
      <rect x="4.5" y="4.5" width="91" height="141" rx="8.5" fill="url(#cham-gloss)" />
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
