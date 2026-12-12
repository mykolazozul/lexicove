import { Crown } from '../icons'
import { DISC_COLORS, PIP_COLORS, TILE_SKINS, type ChessSet, type DiscColor, type TileSkin } from '../../lib/board/look'

const SOLID: Record<string, string> = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
const OUTLINE: Record<string, string> = { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' }
const LETTER: Record<string, string> = { k: 'K', q: 'Q', r: 'R', b: 'B', n: 'N', p: '' }

/**
 * A chess piece drawn with the chess symbols of the system font (U+FE0E keeps them text, never
 * emoji). "solid": both colours filled, white ones outlined; "outline": the classic printed set;
 * "letters": a round token with the piece's letter.
 */
export function ChessPiece({ piece, set, className }: { piece: string; set: ChessSet; className?: string }) {
  const type = piece.toLowerCase()
  const white = piece !== type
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
export function Disc({ piece, colors }: { piece: string; colors: DiscColor }) {
  const side = piece.toLowerCase() === 'w' ? 'w' : 'b'
  const [face, rim] = DISC_COLORS[colors][side]
  const king = piece === 'W' || piece === 'B'
  return (
    <span
      className="relative grid aspect-square w-[80%] place-items-center rounded-full"
      style={{
        background: `radial-gradient(circle at 35% 30%, ${face} 0%, ${face} 55%, ${rim} 100%)`,
        boxShadow: `0 3px 0 ${rim}, 0 5px 8px rgb(0 0 0 / 0.35), inset 0 0 0 3px rgb(255 255 255 / 0.12)`,
      }}
    >
      <span className="absolute inset-[18%] rounded-full" style={{ boxShadow: `inset 0 0 0 2px ${rim}55` }} />
      {king && <Crown className="relative size-[52%]" style={{ color: side === 'w' ? rim : face === '#2b2b30' ? '#f2c14e' : '#fff' }} weight="fill" />}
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
  const half = (value: number, offset: number) =>
    SPOTS[value]!.map(([row, col], i) => {
      // Spots on a 3×3 grid inside each half; the grid turns with the tile.
      const x = vertical ? 6 + col * 8 : offset + 6 + col * 8
      const y = vertical ? offset + 6 + row * 8 : 6 + row * 8
      return <circle key={`${offset}-${i}`} cx={x} cy={y} r={2.3} fill={s.pip === 'rainbow' ? PIP_COLORS[value] : s.pip} />
    })
  return (
    <svg width={w} height={h} viewBox={vertical ? '0 0 28 56' : '0 0 56 28'} className="block shrink-0 drop-shadow-[0_2px_2px_rgb(0_0_0/0.35)]" aria-label={back ? undefined : `${a}–${b}`} role={back ? undefined : 'img'}>
      <rect x="0.75" y="0.75" width={vertical ? 26.5 : 54.5} height={vertical ? 54.5 : 26.5} rx="4" fill={back ? s.edge : s.face} stroke={glow ? '#f2c14e' : s.edge} strokeWidth={glow ? 2 : 1.5} />
      {back ? (
        <rect x="5" y="5" width={vertical ? 18 : 46} height={vertical ? 46 : 18} rx="2.5" fill="none" stroke={s.line} strokeWidth="1.2" />
      ) : (
        <>
          {vertical ? <line x1="4" y1="28" x2="24" y2="28" stroke={s.line} strokeWidth="1.2" /> : <line x1="28" y1="4" x2="28" y2="24" stroke={s.line} strokeWidth="1.2" />}
          {half(a, 0)}
          {half(b, 28)}
        </>
      )}
    </svg>
  )
}
