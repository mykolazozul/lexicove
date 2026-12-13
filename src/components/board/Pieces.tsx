import { Crown } from '../icons'
import { DISC_COLORS, PIP_COLORS, TILE_SKINS, type ChessSet, type DiscColor, type TileSkin } from '../../lib/board/look'

const SOLID: Record<string, string> = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
const OUTLINE: Record<string, string> = { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' }
const LETTER: Record<string, string> = { k: 'K', q: 'Q', r: 'R', b: 'B', n: 'N', p: '' }

/**
 * The pieces' shapes on a 100×100 grid, in the classic (Staunton) style: a two-step base, a body,
 * a collar and the head. Drawn for Lexicove.
 */
const BASE = ['M20 93q0-6 7-7h46q7 1 7 7Z', 'M26 86q1-5 7-6h34q6 1 7 6Z']
const SHAPES: Record<string, string[]> = {
  p: ['M38 80q4-14 7-22h10q3 8 7 22Z', 'M35 58q0-5 6-6h18q6 1 6 6Z', 'M50 26a13 13 0 1 1 0 26a13 13 0 1 1 0-26Z'],
  r: ['M34 80l3-34h26l3 34Z', 'M31 46q0-5 5-6h28q5 1 5 6Z', 'M32 40V21h8v7h5v-7h10v7h5v-7h8v19Z'],
  n: [
    'M31 80l3-13q-5-9 0-17l12-10q-6 4-12 6q-7 1-8-6q3-11 18-17l4-9l5 8q18 3 20 26q1 16-4 32Z',
    'M58 26q10 10 9 34',
  ],
  b: ['M38 80q5-13 7-22h10q2 9 7 22Z', 'M35 58q0-5 6-6h18q6 1 6 6Z', 'M50 16q15 11 13 28q-2 6-6 8H43q-4-2-6-8q-2-17 13-28Z', 'M50 7a4.5 4.5 0 1 1 0 9a4.5 4.5 0 1 1 0-9Z'],
  q: ['M37 80q5-15 6-27h14q1 12 6 27Z', 'M34 53q0-5 6-6h20q6 1 6 6Z', 'M35 47l-6-23l12 13l3-19l6 17l6-17l3 19l12-13l-6 23Z', 'M29 17a4 4 0 1 1 0 8a4 4 0 1 1 0-8ZM44 12a4 4 0 1 1 0 8a4 4 0 1 1 0-8ZM56 12a4 4 0 1 1 0 8a4 4 0 1 1 0-8ZM71 17a4 4 0 1 1 0 8a4 4 0 1 1 0-8Z'],
  k: ['M37 80q5-15 6-27h14q1 12 6 27Z', 'M34 53q0-5 6-6h20q6 1 6 6Z', 'M36 47q-3-18 14-20q17 2 14 20Z', 'M47 6h6v6h6v6h-6v9h-6v-9h-6v-6h6Z'],
}

/** The materials: light, middle and dark of the turned wood or stone, its outline, and a shine. */
const MATERIALS = {
  staunton: { w: ['#ffffff', '#ece6dc', '#b5ab9b', '#5b5448'], b: ['#70707c', '#2f2f38', '#0d0d11', '#000000'] },
  wood: { w: ['#fff0cf', '#e4c08a', '#a5733d', '#6b4521'], b: ['#a3714b', '#5c3820', '#28150a', '#140a04'] },
  metal: { w: ['#ffffff', '#cdd2da', '#737b88', '#3f4652'], b: ['#fff4b8', '#e3b33c', '#7d5a12', '#4f3806'] },
  glass: { w: ['#ffffff', '#d8ecff', '#86b2d8', '#5d8fbd'], b: ['#9aa0bd', '#3a3f57', '#141726', '#07080f'] },
} as const

/** A drawn piece, turned like a real one: lit from the left, a shine down its side, a shadow below. */
function DrawnPiece({ type, white, set }: { type: string; white: boolean; set: 'staunton' | 'wood' | 'metal' | 'glass' | 'neon' }) {
  const id = `${set}-${white ? 'w' : 'b'}`
  const shapes = [...BASE, ...SHAPES[type]!]
  if (set === 'neon') {
    const line = white ? '#7fe3ff' : '#ff7ad9'
    return (
      <svg viewBox="0 0 100 100" className="size-[90%]" aria-hidden="true" style={{ filter: `drop-shadow(0 0 4px ${line})` }}>
        {shapes.map((d, i) => (
          <path key={i} d={d} fill="none" stroke={line} strokeWidth={3.5} strokeLinejoin="round" />
        ))}
      </svg>
    )
  }
  const [light, mid, dark, line] = MATERIALS[set][white ? 'w' : 'b']
  const glass = set === 'glass'
  return (
    <svg viewBox="0 0 100 100" className="size-[92%]" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-body`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={mid} />
          <stop offset="0.28" stopColor={light} />
          <stop offset="0.62" stopColor={mid} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
        <radialGradient id={`${id}-shine`} cx="0.35" cy="0.3" r="0.55">
          <stop offset="0" stopColor="#ffffff" stopOpacity={set === 'metal' ? 0.75 : 0.45} />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="50" cy="94" rx="30" ry="4" fill="#000" opacity="0.35" />
      <g opacity={glass ? 0.88 : 1}>
        {shapes.map((d, i) => (
          <path key={i} d={d} fill={type === 'n' && i === shapes.length - 1 ? 'none' : `url(#${id}-body)`} stroke={line} strokeWidth={type === 'n' && i === shapes.length - 1 ? 2.5 : 2} strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {/* A soft shine over the upper part, the way light falls on a turned piece. */}
        {shapes.slice(BASE.length).map((d, i) => (type === 'n' && i === SHAPES.n!.length - 1 ? null : <path key={`s${i}`} d={d} fill={`url(#${id}-shine)`} stroke="none" />))}
      </g>
      {type === 'n' && <circle cx="47" cy="31" r="2.6" fill={white ? line : '#ffffffaa'} />}
    </svg>
  )
}

/**
 * A chess piece: one of the drawn sets, or the chess symbols of the system font (U+FE0E keeps them text, never
 * emoji). "solid": both colours filled, white ones outlined; "outline": the classic printed set;
 * "letters": a round token with the piece's letter.
 */
export function ChessPiece({ piece, set, className }: { piece: string; set: ChessSet; className?: string }) {
  const type = piece.toLowerCase()
  const white = piece !== type
  if (set === 'staunton' || set === 'wood' || set === 'metal' || set === 'glass' || set === 'neon') return <DrawnPiece type={type} white={white} set={set} />
  if (set === 'letters') {
    return (
      <span
        className={`grid aspect-square w-[78%] place-items-center rounded-full font-display text-[42cqw] leading-none font-bold shadow-[0_2px_4px_rgb(0_0_0/0.35)] ${className ?? ''}`}
        style={{ background: white ? 'linear-gradient(#ffffff, #d9d6cf)' : 'linear-gradient(#3a3a42, #15151a)', color: white ? '#1c1c22' : '#f4f4f6', border: `2px solid ${white ? '#a8a29a' : '#000'}` }}
      >
        {LETTER[type] || '•'}
      </span>
    )
  }
  const glyph = (set === 'outline' ? (white ? OUTLINE : SOLID) : SOLID)[type]! + '︎'
  return (
    <span
      aria-hidden="true"
      className={`chess-glyph select-none leading-none ${className ?? ''}`}
      style={
        set === 'outline'
          ? { color: '#111', textShadow: white ? '0 0 2px #fff, 0 0 1px #fff' : '0 0 2px rgb(255 255 255 / 0.5)' }
          : white
            ? { color: '#fbfaf6', WebkitTextStroke: '1.2px #2a2620', textShadow: '0 2px 3px rgb(0 0 0 / 0.35)' }
            : { color: '#1e1d22', WebkitTextStroke: '0.6px #000', textShadow: '0 2px 3px rgb(0 0 0 / 0.35)' }
      }
    >
      {glyph}
    </span>
  )
}

/** A draughts piece: a disc with a rim and rings; a king wears a crown. */
/**
 * A draughts piece as a real one: a thick disc seen slightly from above, its side showing below
 * the face, two grooves on the face, a shine, a shadow on the board. A king wears a crown.
 */
export function Disc({ piece, colors }: { piece: string; colors: DiscColor }) {
  const side = piece.toLowerCase() === 'w' ? 'w' : 'b'
  const [face, rim] = DISC_COLORS[colors][side]
  const king = piece === 'W' || piece === 'B'
  const id = `disc-${colors}-${side}`
  return (
    <span className="relative grid aspect-square w-[84%] place-items-center">
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" aria-hidden="true">
        <defs>
          <radialGradient id={`${id}-face`} cx="0.38" cy="0.32" r="0.75">
            <stop offset="0" stopColor={face} />
            <stop offset="0.65" stopColor={face} />
            <stop offset="1" stopColor={rim} />
          </radialGradient>
          <linearGradient id={`${id}-side`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor={rim} />
            <stop offset="0.35" stopColor={face} stopOpacity="0.85" />
            <stop offset="1" stopColor={rim} />
          </linearGradient>
        </defs>
        <ellipse cx="50" cy="90" rx="40" ry="7" fill="#000" opacity="0.35" />
        {/* The side: the disc's thickness, under the face. */}
        <path d="M8 50v10a42 30 0 0 0 84 0V50Z" fill={`url(#${id}-side)`} />
        <ellipse cx="50" cy="60" rx="42" ry="30" fill={rim} opacity="0.55" />
        <ellipse cx="50" cy="50" rx="42" ry="30" fill={`url(#${id}-face)`} stroke={rim} strokeWidth="1.5" />
        <ellipse cx="50" cy="50" rx="31" ry="22" fill="none" stroke={rim} strokeOpacity="0.55" strokeWidth="2.2" />
        <ellipse cx="50" cy="50" rx="21" ry="15" fill="none" stroke={rim} strokeOpacity="0.4" strokeWidth="1.6" />
        <ellipse cx="36" cy="38" rx="16" ry="7" fill="#fff" opacity={side === 'w' ? 0.55 : 0.22} transform="rotate(-18 36 38)" />
      </svg>
      {king && <Crown className="relative -mt-[18%] size-[46%] drop-shadow-[0_1px_1px_rgb(0_0_0/0.5)]" style={{ color: '#f2c14e' }} weight="fill" />}
    </span>
  )
}

const SPOTS: Record<number, Array<[number, number]>> = {
  0: [],
  1: [[1, 1]],
  2: [[0, 0], [2, 2]],
  3: [[0, 0], [1, 1], [2, 2]],
  4: [[0, 0], [0, 2], [2, 0], [2, 2]],
  5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]],
  6: [[0, 0], [1, 0], [2, 0], [0, 2], [1, 2], [2, 2]],
}

/** A domino tile; `vertical` stands it up (doubles stand across the line). `back` shows it face down. */
export function DominoTile({ a, b, vertical = false, skin, size = 28, back = false, glow = false }: { a: number; b: number; vertical?: boolean; skin: TileSkin; size?: number; back?: boolean; glow?: boolean }) {
  const s = TILE_SKINS[skin]
  const w = vertical ? size : size * 2
  const h = vertical ? size * 2 : size
  const W = vertical ? 28 : 56
  const H = vertical ? 56 : 28
  const half = (value: number, offset: number) =>
    SPOTS[value]!.map(([row, col], i) => {
      // Spots on a 3×3 grid inside each half; the grid turns with the tile. Each is pressed in:
      // a dark dot with a light rim at its lower right.
      const x = vertical ? 6 + col * 8 : offset + 6 + col * 8
      const y = vertical ? offset + 6 + row * 8 : 6 + row * 8
      const fill = s.pip === 'rainbow' ? PIP_COLORS[value] : s.pip
      return (
        <g key={`${offset}-${i}`}>
          <circle cx={x + 0.45} cy={y + 0.45} r={2.4} fill="#fff" opacity={0.35} />
          <circle cx={x} cy={y} r={2.3} fill={fill} />
        </g>
      )
    })
  const id = `tile-${skin}-${back ? 'b' : 'f'}`
  // A real tile: its thickness shows along the bottom edge, the top is lit from above.
  return (
    <svg width={w} height={h} viewBox={`0 0 ${W} ${H}`} className="block shrink-0 drop-shadow-[0_2px_2px_rgb(0_0_0/0.4)]" aria-label={back ? undefined : `${a}–${b}`} role={back ? undefined : 'img'}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="0.75" y="2.5" width={W - 1.5} height={H - 3.25} rx="4" fill={s.edge} />
      <rect x="0.75" y="0.75" width={W - 1.5} height={H - 3.5} rx="4" fill={back ? s.edge : s.face} stroke={glow ? '#f2c14e' : s.edge} strokeWidth={glow ? 2 : 1.2} />
      <rect x="0.75" y="0.75" width={W - 1.5} height={H - 3.5} rx="4" fill={`url(#${id})`} />
      {back ? (
        <rect x="5" y="5" width={W - 10} height={H - 12} rx="2.5" fill="none" stroke={s.line} strokeWidth="1.2" />
      ) : (
        <>
          {vertical ? <line x1="4" y1="27" x2="24" y2="27" stroke={s.line} strokeWidth="1.2" /> : <line x1="28" y1="4" x2="28" y2="22.5" stroke={s.line} strokeWidth="1.2" />}
          <g transform={vertical ? 'translate(0 -0.8)' : 'translate(0 -0.9)'}>
            {half(a, 0)}
            {half(b, vertical ? 27 : 28)}
          </g>
        </>
      )}
    </svg>
  )
}
