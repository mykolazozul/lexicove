import type { BoardGame } from '../../lib/board/session'
import { ChessPiece, Disc, DominoTile } from './Pieces'
import { Mark } from './TttView'

const BACKGROUND: Record<BoardGame, string> = {
  chess: 'linear-gradient(135deg, #f0d9b5 0 50%, #b58863 50% 100%)',
  checkers: 'linear-gradient(135deg, #f0d9b5 0 50%, #b58863 50% 100%)',
  dominoes: 'radial-gradient(circle, #2f7d52, #164a2f)',
  tictactoe: '#fbfaf5',
  backgammon: 'linear-gradient(160deg, #8a5a36, #5f3c22)',
  battleship: 'linear-gradient(160deg, #4f8fd6, #24558f)',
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
      {game === 'dominoes' && (
        <span className="flex -rotate-12 gap-0.5">
          <DominoTile a={6} b={6} vertical skin="ivory" size={size === 'lg' ? 18 : 13} />
          <DominoTile a={5} b={2} vertical skin="ivory" size={size === 'lg' ? 18 : 13} />
        </span>
      )}
    </span>
  )
}
