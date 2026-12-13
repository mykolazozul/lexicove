import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { motion } from 'motion/react'
import { Card } from '../ui'
import { TimerBar, useCountdown } from './QuizGames'
import type { GameProps } from '../../pages/GamePage'
import { useSound } from '../../lib/cosmetics'
import { cx } from '../../lib/cx'
import { targetLang } from '../../lib/target'
import { idiomsFor, idiomsFromRoom, meaningOf, seeded, type Idiom, type IdiomSet } from '../../lib/idioms'

const SECONDS = 60
const PER_BOARD = 5

/**
 * Idioms and abbreviations against the clock: phrases on the left, meanings on the right, joined
 * one pair at a time. A board cleared brings the next five; a point for each pair joined.
 */
export function IdiomPairs(props: GameProps) {
  const { t } = useTranslation()
  if (targetLang() !== 'en') return <Card className="py-10 text-center text-muted">{t('games.verbs.englishOnly')}</Card>
  return <Boards {...props} />
}

function shuffle<T>(list: T[], random: () => number): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

function Boards({ words, onFinish, options }: GameProps) {
  const { t, i18n } = useTranslation()
  const sound = useSound()
  const set: IdiomSet = (options?.mode as IdiomSet | undefined) ?? 'mix'
  const total = options?.seconds ?? SECONDS
  const lang = i18n.language
  const items = useMemo(() => {
    // Phrases whose meanings read the same can't share a board, or a pair would be a guess.
    const seen = new Set<string>()
    return (idiomsFromRoom(words) ?? idiomsFor(set)).filter((item) => {
      const m = meaningOf(item, lang)
      if (seen.has(m)) return false
      seen.add(m)
      return true
    })
  }, [words, set, lang])
  const [board, setBoard] = useState(0)
  const phrases = useMemo(() => {
    const start = (board * PER_BOARD) % Math.max(1, items.length - PER_BOARD)
    return items.slice(start, start + PER_BOARD)
  }, [board, items])
  // In a duel the meanings are mixed the same way for everyone.
  const duel = useMemo(() => idiomsFromRoom(words) !== null, [words])
  const meanings = useMemo(() => shuffle(phrases, duel ? seeded(board + 1) : Math.random), [phrases, duel, board])
  const [done, setDone] = useState<Set<Idiom>>(new Set())
  const [picked, setPicked] = useState<{ side: 'l' | 'r'; item: Idiom } | null>(null)
  const [miss, setMiss] = useState<{ l: Idiom; r: Idiom } | null>(null)
  const scoreRef = useRef(0)
  const [score, setScore] = useState(0)
  const left = useCountdown(total, () => onFinish(scoreRef.current, { right: scoreRef.current }))

  function pick(side: 'l' | 'r', item: Idiom) {
    if (left === 0 || done.has(item)) return
    if (!picked || picked.side === side) {
      setPicked(picked?.item === item ? null : { side, item })
      return
    }
    if (picked.item === item) {
      sound('correct')
      scoreRef.current += 1
      setScore(scoreRef.current)
      const next = new Set(done).add(item)
      setDone(next)
      setPicked(null)
      // The board cleared: the next five, after a moment to see it.
      if (next.size === phrases.length) {
        window.setTimeout(() => {
          setDone(new Set())
          setBoard((b) => b + 1)
        }, 350)
      }
    } else {
      sound('wrong')
      setMiss(side === 'r' ? { l: picked.item, r: item } : { l: item, r: picked.item })
      setPicked(null)
      window.setTimeout(() => setMiss(null), 450)
    }
  }

  const cell = (side: 'l' | 'r', item: Idiom) => {
    const isDone = done.has(item)
    const isPicked = picked?.side === side && picked.item === item
    const isMiss = miss?.[side] === item
    return (
      <motion.button
        key={`${board}-${side}-${item.en}`}
        type="button"
        disabled={isDone}
        onClick={() => pick(side, item)}
        initial={{ opacity: 0, y: 8 }}
        animate={isMiss ? { opacity: 1, y: 0, x: [0, -6, 6, -4, 4, 0] } : { opacity: isDone ? 0.35 : 1, y: 0, scale: isDone ? 0.96 : 1 }}
        transition={{ duration: isMiss ? 0.35 : 0.2 }}
        lang={side === 'l' ? 'en' : undefined}
        className={cx(
          'flex h-full min-h-14 w-full items-center rounded-control border px-3 py-2 text-left text-sm leading-snug transition-colors',
          side === 'l' && 'font-semibold',
          isDone ? 'border-success/50 bg-success/10 text-success' : isMiss ? 'border-danger bg-danger/10' : isPicked ? 'border-accent bg-accent/15' : 'border-line bg-surface hover:border-accent/50',
        )}
      >
        {side === 'l' ? item.en : meaningOf(item, lang)}
      </motion.button>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <TimerBar left={left} total={total} score={score} />
      <Card glow className="flex flex-col gap-3">
        <p className="text-center text-sm text-muted">{t('games.idiompairs.hint')}</p>
        <div className="grid grid-cols-2 gap-2 sm:gap-3">
          {/* Row by row, so both sides of a row are the same height. */}
          {phrases.flatMap((item, i) => [cell('l', item), cell('r', meanings[i]!)])}
        </div>
      </Card>
    </div>
  )
}
