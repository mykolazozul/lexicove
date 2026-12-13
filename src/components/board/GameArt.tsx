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
      {game === 'town' && (
        <svg viewBox="0 0 100 100" className="size-full">
          <circle cx="72" cy="30" r="12" fill="#fff3c4" />
          <path d="M0 70 Q25 58 50 66 T100 62 V100 H0Z" fill="#5cbf6a" />
          <rect x="14" y="44" width="18" height="30" rx="2" fill="#fef3e2" />
          <path d="M11 46 L23 34 L35 46Z" fill="#e2574c" />
          <rect x="38" y="30" width="22" height="44" rx="2" fill="#ffffff" />
          <path d="M36 32 L49 20 L62 32Z" fill="#4fb3d9" />
          <rect x="66" y="48" width="20" height="26" rx="2" fill="#fef3e2" />
          <path d="M63 50 L76 40 L89 50Z" fill="#8b7cf6" />
          {[[18, 52], [24, 52], [42, 38], [52, 38], [42, 50], [52, 50], [70, 56], [78, 56]].map(([x, y], i) => (
            <rect key={i} x={x} y={y} width="5" height="6" rx="1" fill="#ffc94d" />
          ))}
          <rect x="45" y="62" width="8" height="12" rx="1" fill="#c98a5a" />
          <g transform="translate(70 78) rotate(-12)">
            <rect x="-9" y="-9" width="18" height="18" rx="4" fill="#fff" stroke="#d9d4f3" strokeWidth="1.5" />
            <circle cx="-4" cy="-4" r="2" fill="#7b5cd6" />
            <circle cx="4" cy="4" r="2" fill="#7b5cd6" />
            <circle cx="0" cy="0" r="2" fill="#7b5cd6" />
          </g>
        </svg>
      )}
      {game === 'dominoes' && (
        <span className="flex -rotate-12 gap-0.5">
          <DominoTile a={6} b={6} vertical skin="ivory" size={size === 'lg' ? 18 : 13} />
          <DominoTile a={5} b={2} vertical skin="ivory" size={size === 'lg' ? 18 : 13} />
        </span>
      )}
    </span>
  )
}
