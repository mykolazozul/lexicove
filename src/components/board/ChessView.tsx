import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { inCheck, legalMoves, type ChessMove, type ChessState } from '../../lib/board/chess'
import { useBoardLook } from '../../lib/board/look'
import { ChessPiece } from './Pieces'
import { SquareBoard, useIds, type BoardPiece } from './SquareBoard'

/** The squares a chess move changes: the piece, plus the rook in castling; and what it takes. */
function changes(before: readonly string[], m: ChessMove | null): { moved: Array<[number, number]>; taken: number[] } {
  if (!m) return { moved: [], taken: [] }
  const p = before[m.from] ?? ''
  const moved: Array<[number, number]> = [[m.from, m.to]]
  const taken: number[] = []
  if (before[m.to]) taken.push(m.to)
  if (p.toLowerCase() === 'p' && m.from % 8 !== m.to % 8 && !before[m.to]) taken.push(m.to + (p === 'P' ? -8 : 8))
  if (p.toLowerCase() === 'k' && Math.abs(m.to - m.from) === 2) moved.push(m.to > m.from ? [m.from + 3, m.from + 1] : [m.from - 4, m.from - 1])
  return { moved, taken }
}

/**
 * A chess board to play on: tap a piece to see where it can go, tap a square to move there.
 * A pawn reaching the far rank asks which piece it becomes.
 */
export function ChessView({ state, prev, flipped, canMove, onMove }: { state: ChessState; prev: ChessState | null; flipped: boolean; canMove: boolean; onMove: (m: ChessMove) => void }) {
  const { t } = useTranslation()
  const look = useBoardLook()
  const [selected, setSelected] = useState<number | null>(null)
  const [promo, setPromo] = useState<ChessMove[] | null>(null)
  const legal = useMemo(() => (canMove ? legalMoves(state) : []), [state, canMove])

  useEffect(() => {
    setSelected(null)
    setPromo(null)
  }, [state])

  const { moved, taken } = changes(prev?.board ?? state.board, prev ? state.last : null)
  const ids = useIds(state.board, moved, taken, state)
  // A pawn just promoted: the new piece arrives with a beam of light (once per move).
  const promoted = prev && state.last?.promo ? state.last.to : -1
  const promoKey = `promo-${state.history.length}-${state.last?.from}-${state.last?.to}`
  const pieces: BoardPiece[] = state.board.flatMap((p, sq) =>
    p
      ? [
          {
            id: ids[sq]!,
            sq,
            node: <ChessPiece piece={p} set={look.chessSet} />,
            path: moved.find(([, to]) => to === sq) ? [moved.find(([, to]) => to === sq)![0], sq] : undefined,
            flourish: sq === promoted ? { kind: 'promote' as const, key: promoKey } : undefined,
          },
        ]
      : [],
  )

  const fromHere = selected === null ? [] : legal.filter((m) => m.from === selected)
  const targets = look.hints ? [...new Set(fromHere.map((m) => m.to))] : []
  const captureTargets = targets.filter((sq) => state.board[sq] || (state.board[selected!]?.toLowerCase() === 'p' && sq === state.ep))
  const king = state.board.indexOf(state.turn === 'w' ? 'K' : 'k')

  function onSquare(sq: number) {
    if (!canMove) return
    const options = fromHere.filter((m) => m.to === sq)
    if (options.length > 1) return setPromo(options)
    if (options.length === 1) return onMove(options[0]!)
    setSelected(legal.some((m) => m.from === sq) ? (selected === sq ? null : sq) : null)
  }

  const white = state.turn === 'w'
  return (
    <div className="relative">
      <SquareBoard
        size={8}
        theme={look.board}
        pieces={pieces}
        flipped={flipped}
        coords={look.coords}
        selected={selected}
        targets={targets}
        captureTargets={captureTargets}
        last={state.last ? [state.last.from, state.last.to] : []}
        danger={inCheck(state) ? king : null}
        onSquare={onSquare}
        label={t('tabletop.boardLabel')}
      />
      {promo && (
        <div className="absolute inset-0 z-10 grid place-items-center bg-black/45 backdrop-blur-[2px]" role="dialog" aria-label={t('tabletop.promote')}>
          <div className="glass flex flex-col items-center gap-3 rounded-card bg-elevated p-4">
            <p className="text-sm font-semibold">{t('tabletop.promote')}</p>
            <div className="flex gap-2">
              {promo.map((m) => (
                <button key={m.promo} type="button" onClick={() => onMove(m)} className="grid size-16 place-items-center rounded-control border border-line bg-surface [container-type:inline-size] hover:border-accent" aria-label={t(`tabletop.pieces.${m.promo}`)}>
                  <ChessPiece piece={white ? m.promo!.toUpperCase() : m.promo!} set={look.chessSet} />
                </button>
              ))}
            </div>
            <button type="button" className="text-xs text-muted hover:text-fg" onClick={() => setPromo(null)}>
              {t('common.cancel')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
