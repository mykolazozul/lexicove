import type { BoardGame } from '../../lib/board/session'
import { ChessPiece, Disc, DominoTile } from './Pieces'

/** A small picture of each board game, for its card and its page. */
export function GameArt({ game, size = 'md' }: { game: BoardGame; size?: 'md' | 'lg' }) {
  const box = size === 'lg' ? 'size-20' : 'size-14'
  return (
    <span className={`relative grid ${box} shrink-0 place-items-center overflow-hidden rounded-control shadow-[var(--shadow-accent)]`} style={{ background: game === 'dominoes' ? 'radial-gradient(circle, #2f7d52, #164a2f)' : 'linear-gradient(135deg, #f0d9b5 0 50%, #b58863 50% 100%)' }} aria-hidden="true">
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
      {game === 'dominoes' && (
        <span className="flex -rotate-12 gap-0.5">
          <DominoTile a={6} b={6} vertical skin="ivory" size={size === 'lg' ? 18 : 13} />
          <DominoTile a={5} b={2} vertical skin="ivory" size={size === 'lg' ? 18 : 13} />
        </span>
      )}
    </span>
  )
}
