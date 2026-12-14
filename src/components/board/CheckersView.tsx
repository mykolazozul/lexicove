import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { legalCheckers, type CheckersMove, type CheckersState } from '../../lib/board/checkers'
import { useBoardLook } from '../../lib/board/look'
import { Disc } from './Pieces'
import { SquareBoard, useIds, type BoardPiece } from './SquareBoard'

/**
 * A draughts board to play on: tap a piece, then where it lands. A capture of several pieces
 * goes by its last square (the piece then slides through every jump); when two lines end on the
 * same square, tapping the squares on the way picks one.
 */
export function CheckersView({ state, prev, flipped, canMove, onMove }: { state: CheckersState; prev: CheckersState | null; flipped: boolean; canMove: boolean; onMove: (m: CheckersMove) => void }) {
  const { t } = useTranslation()
  const look = useBoardLook()
  const [selected, setSelected] = useState<number | null>(null)
  const [via, setVia] = useState<number[]>([])
  const legal = useMemo(() => (canMove ? legalCheckers(state) : []), [state, canMove])

  useEffect(() => {
    setSelected(null)
    setVia([])
  }, [state])

  const last = state.last
  const moved: Array<[number, number]> = last ? [[last.path[0]!, last.path[last.path.length - 1]!]] : []
  const ids = useIds(state.board, moved, last?.taken ?? [], state)
  // A man just crowned: the second disc drops onto it (once per move).
  const end = last ? last.path[last.path.length - 1]! : -1
  const crowned = prev && last && prev.board[last.path[0]!] === prev.board[last.path[0]!]?.toLowerCase() && state.board[end] === state.board[end]?.toUpperCase() ? end : -1
  const pieces: BoardPiece[] = state.board.flatMap((p, sq) =>
    p
      ? [
          {
            id: ids[sq]!,
            sq,
            node: <Disc piece={p} colors={look.discs} />,
            path: last && sq === end ? last.path : undefined,
            flourish: sq === crowned ? { kind: 'crown' as const, key: `crown-${state.moves}-${end}`, under: <Disc piece={p.toLowerCase()} colors={look.discs} /> } : undefined,
          },
        ]
      : [],
  )

  const fromHere = selected === null ? [] : legal.filter((m) => m.path[0] === selected && via.every((sq, i) => m.path[i + 1] === sq))
  const ends = [...new Set(fromHere.map((m) => m.path[m.path.length - 1]!))]
  const steps = [...new Set(fromHere.map((m) => m.path[via.length + 1]!).filter((sq) => sq !== undefined))]
  const targets = look.hints ? [...new Set([...ends, ...steps])] : []
  // Pieces that must take are shown: taking is a must in every rule set.
  const mustTake = legal.some((m) => m.taken.length > 0)

  function onSquare(sq: number) {
    if (!canMove) return
    if (selected !== null) {
      const finishing = fromHere.filter((m) => m.path[m.path.length - 1] === sq)
      if (finishing.length === 1) return onMove(finishing[0]!)
      if (fromHere.some((m) => m.path[via.length + 1] === sq)) {
        const nextVia = [...via, sq]
        const left = fromHere.filter((m) => m.path[via.length + 1] === sq)
        if (left.length === 1 && left[0]!.path.length === nextVia.length + 1) return onMove(left[0]!)
        return setVia(nextVia)
      }
    }
    setVia([])
    setSelected(legal.some((m) => m.path[0] === sq) ? (selected === sq ? null : sq) : null)
  }

  return (
    <div className="flex flex-col gap-2">
      <SquareBoard
        size={state.size}
        theme={look.board}
        pieces={pieces}
        flipped={flipped}
        coords={look.coords}
        selected={selected}
        targets={targets}
        last={last ? [last.path[0]!, last.path[last.path.length - 1]!] : []}
        onSquare={onSquare}
        label={t('tabletop.boardLabel')}
      />
      {canMove && mustTake && <p className="text-center text-xs font-semibold text-coin">{t('tabletop.mustTake')}</p>}
    </div>
  )
}
