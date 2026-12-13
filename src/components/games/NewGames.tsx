import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Clock, Volume2 } from '../icons'
import { Card } from '../ui'
import { distinctByTranslation, GameBar, TimerBar, useCountdown, useKeys, useStopwatch } from './QuizGames'
import { useSound } from '../../lib/cosmetics'
import { cx } from '../../lib/cx'
import { canSpeak, speak } from '../../lib/speech'
import { makeCloze, pickDistractors, shuffle } from '../../lib/study'
import type { GameWord } from '../../lib/games'
import { missed } from '../../lib/gameMisses'
import { useConfusions, wordByOption } from '../../lib/confusions'
import { byLevel, type GameProps } from '../../pages/GamePage'

// Three games built on what learners say works best: recalling a word yourself (Memory),
// hearing it (Listen and pick) and meeting it in a sentence (Context).

// ---------- Memory ----------

const MEMORY_PAIRS = 6

type MemoryCard = { key: string; pair: string; text: string; lang: 'en' | 'uk' }

/** Cards face down: turn two at a time and find each word with its translation. The time is the score (from the first card turned). */
export function MemoryGame({ words, onFinish, options }: GameProps) {
  const { t } = useTranslation()
  const sound = useSound()
  const { seconds, elapsed, begin } = useStopwatch(false)
  const cards = useMemo<MemoryCard[]>(() => {
    const picked = distinctByTranslation(words, byLevel(options, [4, MEMORY_PAIRS, 8]))
    return shuffle(
      picked.flatMap((word) => [
        { key: `${word.id}-en`, pair: word.id, text: word.word, lang: 'en' as const },
        { key: `${word.id}-uk`, pair: word.id, text: word.translation, lang: 'uk' as const },
      ]),
    )
  }, [words, options])
  const [open, setOpen] = useState<string[]>([])
  const [found, setFound] = useState<Set<string>>(new Set())
  const [moves, setMoves] = useState(0)

  function turn(card: MemoryCard) {
    if (open.length === 2 || open.includes(card.key) || found.has(card.pair)) return
    begin()
    const next = [...open, card.key]
    setOpen(next)
    if (next.length < 2) return
    setMoves((n) => n + 1)
    const [first, second] = next.map((key) => cards.find((c) => c.key === key)!)
    if (first!.pair === second!.pair) {
      sound('correct')
      const done = new Set(found).add(first!.pair)
      setFound(done)
      setOpen([])
      if (done.size === cards.length / 2) setTimeout(() => onFinish(Math.round(elapsed()), { right: done.size }), 600)
    } else {
      sound('wrong')
      setTimeout(() => setOpen([]), 900)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <GameBar>
        <span className="inline-flex items-center gap-1">
          <Clock className="size-4" />
          {t('games.seconds', { count: seconds })}
        </span>
        <span>{t('games.memory.moves', { count: moves })}</span>
        <span>{t('games.memory.found', { found: found.size, total: cards.length / 2 })}</span>
      </GameBar>
      <p className="sr-only" aria-live="polite">
        {open.length === 2 ? open.map((key) => cards.find((c) => c.key === key)?.text).join(' · ') : ''}
      </p>
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
        {cards.map((card, index) => {
          const shown = open.includes(card.key) || found.has(card.pair)
          // "Card 5: matched, cheese" — where it is and what state it's in, for a screen reader.
          const state = found.has(card.pair) ? t('games.memory.matched', { text: card.text }) : shown ? t('games.memory.open', { text: card.text }) : t('games.memory.hidden')
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => turn(card)}
              aria-label={t('games.memory.card', { n: index + 1, total: cards.length, state })}
              aria-pressed={shown}
              className="memory-card group min-h-24 sm:min-h-28"
              data-open={shown || undefined}
            >
              {/* Two faces back to back; turning the card is a quick 3D flip (none with reduced motion). */}
              <span className="memory-inner">
                <span className="memory-face grid place-items-center rounded-card border-2 border-line bg-surface group-hover:border-accent/50" aria-hidden="true">
                  <span className="font-display text-2xl text-subtle">?</span>
                </span>
                <span
                  className={cx(
                    'memory-face memory-back grid place-items-center rounded-card border-2 p-2 text-center text-sm font-semibold break-words sm:text-base',
                    found.has(card.pair) ? 'border-success/50 bg-success/10 text-success' : 'border-accent bg-accent/10',
                  )}
                >
                  {/* A card face down has no word in the page at all, so it can't be read before it's turned. */}
                  {shown && <span lang={card.lang}>{card.text}</span>}
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

// ---------- Listen and pick ----------

const LISTEN_SECONDS = 60

/** The word is spoken, not shown: pick its translation. Keys 1 to 4, space to hear it again. */
export function ListenGame({ words, onFinish, options }: GameProps) {
  const { t } = useTranslation()
  const sound = useSound()
  const [score, setScore] = useState(0)
  const [finished, setFinished] = useState(false)
  const scoreRef = useMemo(() => ({ value: 0 }), [])
  const left = useCountdown(options?.seconds ?? LISTEN_SECONDS, () => {
    setFinished(true)
    onFinish(scoreRef.value)
  })
  const deck = useMemo(() => ({ list: [] as GameWord[] }), [])
  const next = useCallback(() => {
    if (deck.list.length === 0) deck.list = shuffle(words)
    const word = deck.list.pop()!
    const options = shuffle([word.translation, ...pickDistractors(word, words, 3, (w) => w.translation)])
    return { word, options, answer: options.indexOf(word.translation) }
  }, [words, deck])
  const [question, setQuestion] = useState(next)
  const [picked, setPicked] = useState<number | null>(null)

  useEffect(() => {
    if (!finished) speak(question.word.word, { rate: 0.9 })
  }, [question, finished])

  function choose(i: number) {
    if (picked !== null || left === 0) return
    setPicked(i)
    const right = i === question.answer
    sound(right ? 'correct' : 'wrong')
    if (!right) {
      missed(question.word)
      const other = wordByOption(question.options[i] ?? '', words)
      if (other) useConfusions.getState().note(question.word, other)
    }
    if (right) {
      scoreRef.value += 1
      setScore(scoreRef.value)
    }
    setTimeout(() => {
      setPicked(null)
      setQuestion(next())
    }, right ? 400 : 1100)
  }

  useKeys(['1', '2', '3', '4'], choose)
  useKeys([' '], () => speak(question.word.word, { rate: 0.6 }))

  if (!canSpeak) return <Card className="text-center text-sm text-muted">{t('games.listen.noVoice')}</Card>

  return (
    <div className="flex flex-col gap-4">
      <TimerBar left={left} total={options?.seconds ?? LISTEN_SECONDS} score={score} />
      <Card glow className="flex flex-col items-center gap-5">
        <button
          type="button"
          onClick={() => speak(question.word.word, { rate: 0.6 })}
          aria-label={t('games.listen.again')}
          className="grid size-20 place-items-center rounded-full bg-accent text-on-accent shadow-[var(--shadow-accent)] transition-transform hover:scale-105 active:scale-95"
        >
          <Volume2 className="size-9" />
        </button>
        <p className="text-sm text-muted">{picked !== null ? <span lang="en" className="font-semibold text-fg">{question.word.word}</span> : t('games.listen.hint')}</p>
        <div className="grid w-full gap-2.5 sm:grid-cols-2">
          {question.options.map((option, i) => (
            <button
              key={`${question.word.id}-${i}`}
              type="button"
              disabled={picked !== null}
              onClick={() => choose(i)}
              lang="uk"
              className={cx(
                'flex min-h-14 items-center gap-3 rounded-control border px-4 py-3 text-left font-semibold transition-colors',
                picked !== null && i === question.answer
                  ? 'is-right'
                  : picked === i
                    ? 'is-wrong'
                    : 'border-line bg-surface hover:border-accent/60',
              )}
            >
              <span className="grid size-6 shrink-0 place-items-center rounded-full border border-line text-xs text-subtle">{i + 1}</span>
              <span className="min-w-0 flex-1 break-words">{option}</span>
            </button>
          ))}
        </div>
      </Card>
    </div>
  )
}

// ---------- Context ----------

const CONTEXT_SECONDS = 60

/** A sentence from the words' own examples with one gap: which word fits? Keys 1 to 4. */
export function ContextGame({ words, onFinish, options }: GameProps) {
  const sound = useSound()
  const [score, setScore] = useState(0)
  const scoreRef = useMemo(() => ({ value: 0 }), [])
  const left = useCountdown(options?.seconds ?? CONTEXT_SECONDS, () => onFinish(scoreRef.value))
  const deck = useMemo(() => ({ list: [] as GameWord[] }), [])
  const next = useCallback(() => {
    if (deck.list.length === 0) deck.list = shuffle(words)
    const word = deck.list.pop()!
    const cloze = makeCloze(word)!
    const options = shuffle([word.word, ...pickDistractors(word, words, 3, (w) => w.word)])
    return { word, cloze, options, answer: options.indexOf(word.word) }
  }, [words, deck])
  const [question, setQuestion] = useState(next)
  const [picked, setPicked] = useState<number | null>(null)

  function choose(i: number) {
    if (picked !== null || left === 0) return
    setPicked(i)
    const right = i === question.answer
    sound(right ? 'correct' : 'wrong')
    if (!right) {
      missed(question.word)
      const other = wordByOption(question.options[i] ?? '', words)
      if (other) useConfusions.getState().note(question.word, other)
    }
    if (right) {
      scoreRef.value += 1
      setScore(scoreRef.value)
    }
    setTimeout(() => {
      setPicked(null)
      setQuestion(next())
    }, right ? 450 : 1300)
  }

  useKeys(['1', '2', '3', '4'], choose)

  return (
    <div className="flex flex-col gap-4">
      <TimerBar left={left} total={options?.seconds ?? CONTEXT_SECONDS} score={score} />
      <Card glow className="flex flex-col gap-5">
        <p lang="en" className="text-center font-display text-xl leading-relaxed font-semibold break-words sm:text-2xl">
          {question.cloze.before}
          <span
            className={cx(
              'mx-1 inline-block min-w-16 rounded-md border-b-2 px-2',
              picked === null ? 'border-accent text-transparent' : picked === question.answer ? 'border-success text-success' : 'border-danger text-danger',
            )}
          >
            {picked === null ? '____' : question.cloze.answer}
          </span>
          {question.cloze.after}
        </p>
        <p lang="uk" className="text-center text-sm text-muted">
          {question.word.translation}
        </p>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {question.options.map((option, i) => (
            <button
              key={`${question.word.id}-${i}`}
              type="button"
              disabled={picked !== null}
              onClick={() => choose(i)}
              lang="en"
              className={cx(
                'flex min-h-14 items-center gap-3 rounded-control border px-4 py-3 text-left font-semibold transition-colors',
                picked !== null && i === question.answer
                  ? 'is-right'
                  : picked === i
                    ? 'is-wrong'
                    : 'border-line bg-surface hover:border-accent/60',
              )}
            >
              <span className="grid size-6 shrink-0 place-items-center rounded-full border border-line text-xs text-subtle">{i + 1}</span>
              <span className="min-w-0 flex-1 break-words">{option}</span>
            </button>
          ))}
        </div>
      </Card>
    </div>
  )
}
