import type { BoardGame } from '../../lib/board/session'
import { ChessPiece, Disc, DominoTile } from './Pieces'
import { Mark } from './TttView'
import { ChamCard } from './ChameleonCards'
import { PoolBall } from './PoolView'

const BACKGROUND: Record<BoardGame, string> = {
  chess: 'linear-gradient(135deg, #f0d9b5 0 50%, #b58863 50% 100%)',
  checkers: 'linear-gradient(135deg, #f0d9b5 0 50%, #b58863 50% 100%)',
  dominoes: 'radial-gradient(circle, #2f7d52, #164a2f)',
  tictactoe: '#fbfaf5',
  backgammon: 'linear-gradient(160deg, #8a5a36, #5f3c22)',
  battleship: 'linear-gradient(160deg, #4f8fd6, #24558f)',
  town: 'linear-gradient(170deg, #ffd59a 0%, #ff9f6b 45%, #7b5cd6 100%)',
  chameleon: 'radial-gradient(circle at 50% 40%, #2f8a5b, #14472d)',
  billiards: 'radial-gradient(circle at 50% 45%, #1f8a5a, #0d4d31)',
}

/** A small picture of each board game, for its card and its page. */
export function GameArt({ game, size = 'md' }: { game: BoardGame; size?: 'md' | 'lg' }) {
  const box = size === 'lg' ? 'size-20' : 'size-14'
  return (
    <span className={`relative grid ${box} shrink-0 place-items-center overflow-hidden rounded-control shadow-[var(--shadow-accent)]`} style={{ background: BACKGROUND[game] }} aria-hidden="true">
      {game === 'chess' && (
        <span className="grid size-full place-items-center [container-type:inline-size]">
          <ChessPiece piece="N" set="solid" />
        </span>
      )}
      {game === 'checkers' && (
        <span className="relative size-full">
          <span className="absolute top-[12%] left-[10%] grid size-[55%] place-items-center">
            <Disc piece="b" colors="red" />
          </span>
          <span className="absolute right-[8%] bottom-[10%] grid size-[55%] place-items-center">
            <Disc piece="W" colors="red" />
          </span>
        </span>
      )}
      {game === 'tictactoe' && (
        <span className="grid size-[82%] grid-cols-2 grid-rows-2 gap-[2px] bg-[#5b6b80]">
          {['x', 'o', 'o', 'x'].map((m, i) => (
            <span key={i} className="bg-[#fbfaf5] p-[8%]">
              <Mark kind={m} fresh={false} color={m === 'x' ? '#2f6fe0' : '#e5484d'} weight={14} />
            </span>
          ))}
        </span>
      )}
      {game === 'backgammon' && (
        <svg viewBox="0 0 100 100" className="size-full">
          {[0, 1, 2, 3].map((i) => (
            <path key={i} d={`M${8 + i * 22} 6 L${26 + i * 22} 6 L${17 + i * 22} 52 Z`} fill={i % 2 ? '#f0d9b5' : '#2b2b30'} opacity={0.9} />
          ))}
          <circle cx="38" cy="78" r="13" fill="#fbf7ee" stroke="#cfc6b3" strokeWidth="3" />
          <circle cx="64" cy="78" r="13" fill="#2b2b30" stroke="#0f0f12" strokeWidth="3" />
        </svg>
      )}
      {game === 'battleship' && (
        <svg viewBox="0 0 100 100" className="size-full">
          {[20, 40, 60, 80].map((v) => (
            <g key={v} stroke="#ffffff33" strokeWidth="1.5">
              <line x1={v} y1="0" x2={v} y2="100" />
              <line x1="0" y1={v} x2="100" y2={v} />
            </g>
          ))}
          <rect x="22" y="42" width="56" height="16" rx="4" fill="#dbe7f5" />
          <path d="M64 24 L76 36 M76 24 L64 36" stroke="#ff6b6b" strokeWidth="5" strokeLinecap="round" />
          <circle cx="30" cy="78" r="4" fill="#ffffffaa" />
        </svg>
      )}
      {game === 'billiards' && (
        <svg viewBox="0 0 40 40" className="size-full">
          <PoolBall id={1} x={15} y={22} r={5.2} />
          <PoolBall id={11} x={25} y={22} r={5.2} />
          <PoolBall id={8} x={20} y={13.5} r={5.2} />
          <PoolBall id={0} x={11} y={32} r={4.2} />
          <circle cx="35" cy="5" r="3" fill="#000" />
        </svg>
      )}
      {game === 'chameleon' && (
        <span className="relative size-full">
          <span className="absolute top-[14%] left-[16%] w-[42%] -rotate-12"><ChamCard id={20} className="w-full" /></span>
          <span className="absolute top-[12%] right-[16%] w-[42%] rotate-12"><ChamCard id={100} className="w-full" /></span>
        </span>
      )}
      {game === 'town' && <TownLogo />}
      {game === 'dominoes' && (
        <span className="flex -rotate-12 gap-0.5">
          <DominoTile a={6} b={6} vertical skin="ivory" size={size === 'lg' ? 18 : 13} />
          <DominoTile a={5} b={2} vertical skin="ivory" size={size === 'lg' ? 18 : 13} />
        </span>
      )}
    </span>
  )
}

/**
 * Town's picture: a little town on green hills in the evening sun - three houses with a lit and a
 * shaded wall, warm windows, roofs in the quarters' colours, a tree and a winding road - and in
 * front, a gold coin and a die.
 */
function TownLogo() {
  // One house drawn with two walls (front lit, side in shade) and a roof over both.
  const house = (x: number, base: number, w: number, h: number, depth: number, roof: string, roofDark: string, wins: Array<[number, number]>) => (
    <g>
      {/* Side wall in shade, going back to the right. */}
      <path d={`M${x + w} ${base} L${x + w + depth} ${base - depth * 0.55} L${x + w + depth} ${base - h - depth * 0.55} L${x + w} ${base - h} Z`} fill="#d9cdb8" />
      {/* Front wall. */}
      <rect x={x} y={base - h} width={w} height={h} fill="url(#town-wall)" />
      {/* Roof: front slope and side slope. */}
      <path d={`M${x - 2} ${base - h} L${x + w / 2} ${base - h - w * 0.5} L${x + w + 2} ${base - h} Z`} fill={roof} />
      <path d={`M${x + w / 2} ${base - h - w * 0.5} L${x + w / 2 + depth} ${base - h - w * 0.5 - depth * 0.55} L${x + w + depth + 2} ${base - h - depth * 0.55} L${x + w + 2} ${base - h} Z`} fill={roofDark} />
      {wins.map(([wx, wy], i) => (
        <g key={i}>
          <rect x={x + wx} y={base - h + wy} width="4.6" height="5.4" rx="0.8" fill="url(#town-window)" />
          <rect x={x + wx} y={base - h + wy} width="4.6" height="5.4" rx="0.8" fill="none" stroke="#8a6a3a" strokeOpacity="0.5" strokeWidth="0.6" />
        </g>
      ))}
    </g>
  )
  return (
    <svg viewBox="0 0 100 100" className="size-full">
      <defs>
        <linearGradient id="town-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffb983" />
          <stop offset="0.55" stopColor="#ffd9a3" />
          <stop offset="1" stopColor="#fff1d0" />
        </linearGradient>
        <radialGradient id="town-sun" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fffbe8" />
          <stop offset="0.45" stopColor="#ffe08a" />
          <stop offset="1" stopColor="#ffe08a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="town-hill-back" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8fd18a" />
          <stop offset="1" stopColor="#5daa63" />
        </linearGradient>
        <linearGradient id="town-hill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6cc46f" />
          <stop offset="1" stopColor="#2f8a4c" />
        </linearGradient>
        <linearGradient id="town-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fffaf0" />
          <stop offset="1" stopColor="#f1e4cc" />
        </linearGradient>
        <linearGradient id="town-window" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff3b0" />
          <stop offset="1" stopColor="#ffb84d" />
        </linearGradient>
        <radialGradient id="town-coin" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#fff6c2" />
          <stop offset="0.5" stopColor="#f6c343" />
          <stop offset="1" stopColor="#c98a1b" />
        </radialGradient>
      </defs>
      <rect width="100" height="100" fill="url(#town-sky)" />
      <circle cx="74" cy="26" r="20" fill="url(#town-sun)" />
      <circle cx="74" cy="26" r="8" fill="#fffbe8" />
      {/* A few birds. */}
      <path d="M18 20 q3 -3 6 0 q3 -3 6 0 M32 14 q2 -2 4 0 q2 -2 4 0" fill="none" stroke="#a0603a" strokeOpacity="0.55" strokeWidth="1.1" strokeLinecap="round" />
      <path d="M0 64 Q22 50 46 58 T100 52 V100 H0Z" fill="url(#town-hill-back)" />
      {house(9, 70, 17, 18, 6, '#e2574c', '#b53b32', [[3, 4], [9.5, 4], [3, 11]])}
      {house(36, 72, 20, 30, 7, '#4fa3d9', '#2f7bb0', [[3.5, 5], [11.5, 5], [3.5, 13], [11.5, 13], [3.5, 21]])}
      {house(67, 70, 15, 14, 5, '#8b7cf6', '#6655d6', [[2.5, 4], [8, 4]])}
      {/* The big house's door. */}
      <rect x="47.5" y="63" width="6" height="9" rx="3" fill="#a5683e" />
      {/* A tree by the big house. */}
      <rect x="30.4" y="62" width="1.8" height="8" fill="#7a4b22" />
      <circle cx="31.3" cy="59" r="5" fill="#3f9e4f" />
      <circle cx="29.5" cy="57.5" r="2.2" fill="#7ed07a" opacity="0.7" />
      <path d="M0 76 Q28 66 52 73 T100 70 V100 H0Z" fill="url(#town-hill)" />
      {/* The road winding down. */}
      <path d="M50 74 C46 82 58 86 52 100" fill="none" stroke="#f3e3bf" strokeWidth="7" strokeLinecap="round" />
      <path d="M50 74 C46 82 58 86 52 100" fill="none" stroke="#d9c49a" strokeWidth="1" strokeDasharray="2.5 3" />
      {/* A gold coin, standing a little turned. */}
      <g transform="translate(22 85)">
        <ellipse cx="0.8" cy="8.5" rx="9" ry="2.2" fill="#000" opacity="0.2" />
        <ellipse cx="0" cy="0" rx="9" ry="9.5" fill="#b37a17" />
        <ellipse cx="-1.4" cy="0" rx="8.4" ry="9.2" fill="url(#town-coin)" />
        <ellipse cx="-1.4" cy="0" rx="5.6" ry="6.4" fill="none" stroke="#b37a17" strokeOpacity="0.6" strokeWidth="1" />
        {/* An embossed star. */}
        <path d="M-1.40 -4.20 L-0.28 -1.34 L2.78 -1.16 L0.41 0.79 L1.19 3.76 L-1.40 2.10 L-3.99 3.76 L-3.21 0.79 L-5.58 -1.16 L-2.52 -1.34 Z" fill="#e0a52c" stroke="#9a6510" strokeWidth="0.7" strokeLinejoin="round" />
        <path d="M-6 -6 l1.6 0.8 l0.8 1.6 l0.8 -1.6 l1.6 -0.8 l-1.6 -0.8 l-0.8 -1.6 l-0.8 1.6 z" fill="#fff" transform="translate(-1 -1)" />
      </g>
      {/* A die, a cube with its top and side showing. */}
      <g transform="translate(78 84)">
        <ellipse cx="1" cy="9" rx="10" ry="2.4" fill="#000" opacity="0.22" />
        <path d="M-8 -4 L0 -8 L8 -4 L0 0 Z" fill="#ffffff" />
        <path d="M-8 -4 L0 0 L0 9 L-8 5 Z" fill="#ece8f8" />
        <path d="M0 0 L8 -4 L8 5 L0 9 Z" fill="#d6d0ea" />
        <path d="M-8 -4 L0 -8 L8 -4 L8 5 L0 9 L-8 5 Z" fill="none" stroke="#b9b2d6" strokeWidth="0.6" strokeLinejoin="round" />
        <ellipse cx="0" cy="-4" rx="1.3" ry="0.8" fill="#d8453a" />
        <circle cx="-5.6" cy="0.4" r="0.9" fill="#2a2540" />
        <circle cx="-2.4" cy="3.6" r="0.9" fill="#2a2540" />
        <circle cx="2.4" cy="0.6" r="0.9" fill="#2a2540" />
        <circle cx="5.6" cy="-1.2" r="0.9" fill="#2a2540" />
        <circle cx="2.4" cy="4.6" r="0.9" fill="#2a2540" />
        <circle cx="5.6" cy="2.8" r="0.9" fill="#2a2540" />
      </g>
    </svg>
  )
}
