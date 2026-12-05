import { useCallback, useMemo, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Lightbulb, RotateCcw } from '../icons'
import { Card } from '../ui'
import { TimerBar, useCountdown } from './QuizGames'
import { useSound } from '../../lib/cosmetics'
import { cx } from '../../lib/cx'
import type { GameWord } from '../../lib/games'
import { checkTyped, makeCloze, shuffle } from '../../lib/study'
import type { GameProps } from '../../pages/GamePage'

/** A deck that deals the words one by one and reshuffles when it runs out. */
function useDeck<T>(items: readonly T[]) {
  const pile = useRef<T[]>([])
  return useCallback(() => {
    if (pile.current.length === 0) pile.current = shuffle([...items])
    return pile.current.pop()!
  }, [items])
}

/** A short check or cross that pops in over the card after an answer. */
function Verdict({ right }: { right: boolean | null }) {
  const { t } = useTranslation()
  if (right === null) return null
  return (
    <span
      className={cx('react-pop absolute top-1/2 right-2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-sm font-bold text-white', right ? 'bg-success' : 'bg-danger')}
      aria-live="assertive"
      aria-label={t(right ? 'games.truefalse.right' : 'games.truefalse.wrong')}
    >
      {right ? '✓' : '✕'}
    </span>
  )
}

// ---------- Missing letters ----------

const GAPS_SECONDS = 75

/** Hides about two letters in five, never the first one. */
export function hideLetters(word: string, random = Math.random): string[] {
  const letters = [...word]
  const open = letters.map((ch, i) => i === 0 || !/\p{L}/u.test(ch))
  const candidates = letters.map((_, i) => i).filter((i) => !open[i])
  const hide = Math.max(1, Math.round(candidates.length * 0.4))
  const shuffled = [...candidates].sort(() => random() - 0.5).slice(0, hide)
  return letters.map((ch, i) => (shuffled.includes(i) ? '_' : ch))
}

/** The word with some letters gone and its translation: type it whole. A clean answer is 2 points, after a hint 1. */
export function GapsGame({ words, onFinish }: GameProps) {
  const { t } = useTranslation()
  const sound = useSound()
  const deal = useDeck(words)
  const make = useCallback(() => {
    const word = deal()
    return { word, mask: hideLetters(word.word) }
  }, [deal])
  const [card, setCard] = useState(make)
  const [value, setValue] = useState('')
  const [hinted, setHinted] = useState(false)
  const [right, setRight] = useState<boolean | null>(null)
  const scoreRef = useRef(0)
  const [score, setScore] = useState(0)
  const left = useCountdown(GAPS_SECONDS, () => onFinish(scoreRef.current))

  function next() {
    setCard(make())
    setValue('')
    setHinted(false)
    setRight(null)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (right !== null || left === 0 || !value.trim()) return
    const ok = checkTyped(value, card.word.word) === 'exact'
    sound(ok ? 'correct' : 'wrong')
    if (ok) {
      scoreRef.current += hinted ? 1 : 2
      setScore(scoreRef.current)
    }
    setRight(ok)
    window.setTimeout(next, ok ? 550 : 1400)
  }

  function hint() {
    const at = card.mask.indexOf('_')
    if (at < 0) return
    setHinted(true)
    setCard({ ...card, mask: card.mask.map((ch, i) => (i === at ? [...card.word.word][i]! : ch)) })
  }

  return (
    <div className="flex flex-col gap-4">
      <TimerBar left={left} total={GAPS_SECONDS} score={score} />
      <Card glow className="flex flex-col items-center gap-4 py-8 text-center">
        <p
          lang="en"
          className={cx('relative rounded-control border border-transparent px-10 py-2 font-display text-3xl font-semibold tracking-[0.18em] break-all sm:text-4xl', right === true && 'is-right', right === false && 'is-wrong')}
          aria-label={t('games.gaps.masked')}
        >
          {right === false ? card.word.word : card.mask.join('')}
          <Verdict right={right} />
        </p>
        <p lang="uk" className="text-lg text-muted">{card.word.translation}</p>
        <form onSubmit={submit} className="flex w-full max-w-sm gap-2">
          <input
            className="input text-center text-lg"
            lang="en"
            autoFocus
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={t('games.gaps.placeholder')}
            aria-label={t('games.gaps.placeholder')}
          />
          <button type="submit" className="btn btn-primary px-4" aria-label={t('games.check')}>
            <ArrowRight className="size-5" />
          </button>
        </form>
        <button type="button" className="btn btn-ghost h-9 px-3 text-sm" onClick={hint} disabled={right !== null || !card.mask.includes('_')}>
          <Lightbulb className="size-4 text-coin" />
          {t('games.gaps.hint')}
        </button>
      </Card>
    </div>
  )
}

// ---------- Speed translation ----------

const TRANSLATE_SECONDS = 60

/** The translation shown, the English word typed: as many as fit in a minute. A typo still counts. */
export function TranslateGame({ words, onFinish }: GameProps) {
  const { t } = useTranslation()
  const sound = useSound()
  const deal = useDeck(words)
  const [word, setWord] = useState<GameWord>(deal)
  const [value, setValue] = useState('')
  const [right, setRight] = useState<boolean | null>(null)
  const scoreRef = useRef(0)
  const [score, setScore] = useState(0)
  const left = useCountdown(TRANSLATE_SECONDS, () => onFinish(scoreRef.current))

  function next() {
    setWord(deal())
    setValue('')
    setRight(null)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (right !== null || left === 0 || !value.trim()) return
    const ok = checkTyped(value, word.word) !== 'wrong'
    sound(ok ? 'correct' : 'wrong')
    if (ok) {
      scoreRef.current += 1
      setScore(scoreRef.current)
    }
    setRight(ok)
    window.setTimeout(next, ok ? 450 : 1300)
  }

  return (
    <div className="flex flex-col gap-4">
      <TimerBar left={left} total={TRANSLATE_SECONDS} score={score} />
      <Card glow className="flex flex-col items-center gap-4 py-8 text-center">
        <p lang="uk" className="font-display text-2xl font-semibold text-balance sm:text-3xl">{word.translation}</p>
        {right === false && (
          <p lang="en" className="text-lg font-semibold text-danger">
            {word.word}
          </p>
        )}
        <form onSubmit={submit} className="flex w-full max-w-sm gap-2">
          <span className="relative flex-1">
          <input
            className={cx('input text-center text-lg', right === true && 'is-right', right === false && 'is-wrong')}
            lang="en"
            autoFocus
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={t('games.translate.placeholder')}
            aria-label={t('games.translate.placeholder')}
          />
          <Verdict right={right} />
          </span>
          <button type="submit" className="btn btn-primary px-4" aria-label={t('games.check')}>
            <ArrowRight className="size-5" />
          </button>
        </form>
        <button type="button" className="btn btn-ghost h-9 px-3 text-sm" onClick={next} disabled={right !== null}>
          {t('games.translate.skip')}
        </button>
      </Card>
    </div>
  )
}

// ---------- Build the sentence ----------

const SENTENCE_SECONDS = 90

/** The English sentence of an example line, without its translation or source. */
export function englishOf(line: string): string {
  return line.split(' — ')[0]!.replace(/\s*\((📖|▶)[^)]*\)\s*$/u, '').trim()
}

/** An example of the word cut into its words: tap them in order. Each sentence is a point. */
export function SentenceGame({ words, onFinish }: GameProps) {
  const { t } = useTranslation()
  const sound = useSound()
  const pool = useMemo(
    () =>
      words
        .map((word) => {
          const cloze = makeCloze(word)
          const sentence = cloze ? englishOf(cloze.sentence) : ''
          const parts = sentence.split(/\s+/).filter(Boolean)
          return parts.length >= 3 && parts.length <= 12 ? { word, parts } : null
        })
        .filter((item): item is { word: GameWord; parts: string[] } => item !== null),
    [words],
  )
  const deal = useDeck(pool)
  const make = useCallback(() => {
    const item = deal()
    let tiles = shuffle(item.parts.map((text, i) => ({ text, i })))
    // Never already in order.
    if (tiles.every((tile, i) => tile.i === i)) tiles = [...tiles.slice(1), tiles[0]!]
    return { ...item, tiles }
  }, [deal])
  const [card, setCard] = useState(make)
  const [chosen, setChosen] = useState<number[]>([])
  const [right, setRight] = useState<boolean | null>(null)
  const scoreRef = useRef(0)
  const [score, setScore] = useState(0)
  const left = useCountdown(SENTENCE_SECONDS, () => onFinish(scoreRef.current))

  function next() {
    setCard(make())
    setChosen([])
    setRight(null)
  }

  function tap(index: number) {
    if (right !== null || left === 0 || chosen.includes(index)) return
    const nextChosen = [...chosen, index]
    setChosen(nextChosen)
    if (nextChosen.length < card.tiles.length) return
    // Same words in the same order counts, even if two tiles were the same word swapped.
    const built = nextChosen.map((i) => card.tiles[i]!.text).join(' ')
    const ok = built === card.parts.join(' ')
    sound(ok ? 'correct' : 'wrong')
    if (ok) {
      scoreRef.current += 1
      setScore(scoreRef.current)
    }
    setRight(ok)
    window.setTimeout(next, ok ? 700 : 2000)
  }

  if (pool.length === 0) return <Card className="py-10 text-center text-muted">{t('games.notEnough')}</Card>

  return (
    <div className="flex flex-col gap-4">
      <TimerBar left={left} total={SENTENCE_SECONDS} score={score} />
      <Card glow className="flex flex-col gap-5">
        <p className="text-center text-sm text-muted">
          {t('games.sentence.with', { word: card.word.word })} · <span lang="uk">{card.word.translation}</span>
        </p>
        <p
          lang="en"
          className={cx('relative min-h-16 rounded-control border border-dashed border-line px-10 py-3 text-center font-display text-xl leading-relaxed font-semibold', right === true && 'is-right border-solid', right === false && 'is-wrong border-solid')}
        >
          {right === false ? card.parts.join(' ') : chosen.map((i) => card.tiles[i]!.text).join(' ') || <span className="text-subtle">…</span>}
          <Verdict right={right} />
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          {card.tiles.map((tile, i) => (
            <button
              key={`${tile.text}-${i}`}
              type="button"
              lang="en"
              disabled={chosen.includes(i) || right !== null}
              onClick={() => tap(i)}
              className={cx(
                'lift rounded-control border px-3.5 py-2 font-semibold',
                chosen.includes(i) ? 'border-line bg-surface opacity-30' : 'border-line bg-elevated hover:border-accent/60',
              )}
            >
              {tile.text}
            </button>
          ))}
        </div>
        <button type="button" className="btn btn-ghost h-9 self-center px-3 text-sm" onClick={() => setChosen([])} disabled={chosen.length === 0 || right !== null}>
          <RotateCcw className="size-4" />
          {t('games.sentence.reset')}
        </button>
      </Card>
    </div>
  )
}
