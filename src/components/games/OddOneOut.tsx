import { useCallback, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Card } from '../ui'
import { TimerBar, useCountdown, useKeys } from './QuizGames'
import { useSound } from '../../lib/cosmetics'
import { cx } from '../../lib/cx'
import { oddRound, type OddRound } from '../../lib/games'
import { missed } from '../../lib/gameMisses'
import type { GameProps } from '../../pages/GamePage'

const ODD_SECONDS = 60

/** The topic's name without its emoji, for the reveal under each word. */
function topicName(category: string | undefined): string {
  return (category ?? '').replace(/^[^\p{L}]+/u, '').trim()
}

/**
 * Four words, three from one topic: tap the one that doesn't belong. Knowing what a word means
 * matters here, not just its translation. After each tap the topics show for a moment.
 */
export function OddOneOut({ words, onFinish, options }: GameProps) {
  const { t } = useTranslation()
  const sound = useSound()
  const [score, setScore] = useState(0)
  const scoreRef = useRef(0)
  const left = useCountdown(options?.seconds ?? ODD_SECONDS, () => onFinish(scoreRef.current))
  const next = useCallback((): OddRound => oddRound(words) ?? { words: words.slice(0, 4), odd: 0 }, [words])
  const [round, setRound] = useState(next)
  const [picked, setPicked] = useState<number | null>(null)

  function choose(i: number) {
    if (picked !== null || left === 0) return
    setPicked(i)
    const right = i === round.odd
    sound(right ? 'correct' : 'wrong')
    if (right) {
      scoreRef.current += 1
      setScore(scoreRef.current)
    } else {
      missed(round.words[round.odd])
      missed(round.words[i])
    }
    setTimeout(() => {
      setPicked(null)
      setRound(next())
    }, right ? 900 : 1700)
  }

  useKeys(['1', '2', '3', '4'], (index) => choose(index))

  return (
    <div className="flex flex-col gap-4">
      <TimerBar left={left} total={options?.seconds ?? ODD_SECONDS} score={score} />
      <Card glow className="flex flex-col gap-4">
        <p className="text-center text-sm text-muted">{t('games.odd.ask')}</p>
        <div className="grid grid-cols-2 gap-2.5">
          {round.words.map((word, i) => {
            const shown = picked !== null
            return (
              <button
                key={`${word.id}-${i}`}
                type="button"
                disabled={shown}
                onClick={() => choose(i)}
                className={cx(
                  'flex min-h-24 flex-col items-center justify-center gap-1 rounded-control border px-3 py-3 text-center transition-colors',
                  shown && i === round.odd ? 'is-right' : shown && picked === i ? 'is-wrong' : 'border-line bg-surface hover:border-accent/60',
                )}
              >
                <span lang="en" className="font-display text-xl font-semibold break-words">
                  {word.word}
                </span>
                {shown && (
                  <span className="text-xs text-muted">
                    <span lang="uk">{word.translation}</span> · {topicName(word.category)}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </Card>
    </div>
  )
}
