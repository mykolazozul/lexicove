import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Check, Eye, Gamepad2, Loader2, RotateCcw, Sparkles, UserPlus, X } from '../components/icons'
import { Confetti } from '../components/Confetti'
import { SpeakButtons } from '../components/learn/parts'
import { ChoiceQuestion, type QuestionResult } from '../components/learn/questions'
import { Card, ProgressBar } from '../components/ui'
import { useSound } from '../lib/cosmetics'
import { loadDeckWords, type GameWord } from '../lib/games'
import { pickDistractors, shuffle } from '../lib/study'
import { useViewer } from '../lib/viewer'
import { cx } from '../lib/cx'
import { Emoji } from '../components/Emoji'
import { countGuestAnswer } from '../lib/guestProgress'

/** How many words a trial lesson shows. */
const TRIAL_WORDS = 5
/** What a guest has tried, kept on this device only (nothing goes to the server). */
const TRIAL_KEY = 'lexicove-trial'

/** A word's card, its question, or the question again at the end after a wrong answer. */
type Step = { word: GameWord; stage: 'card' | 'quiz'; options: string[]; again?: boolean }

function remembered(): string[] {
  try {
    return (JSON.parse(localStorage.getItem(TRIAL_KEY) ?? '{}') as { seen?: string[] }).seen ?? []
  } catch {
    return []
  }
}

/**
 * A lesson without an account (/learn/trial): five words from the A1 starter deck of the language
 * being learnt, each shown as a card and then asked as a choice of four. It runs on this device
 * only: no answers are sent anywhere and nothing is saved to any account; the words a guest has
 * seen are kept here so the next trial brings new ones. At the end it invites to sign up.
 */
export function TrialPage() {
  const { t } = useTranslation()
  const viewer = useViewer()
  const sound = useSound()
  const [deck, setDeck] = useState<GameWord[] | null>(null)
  const [round, setRound] = useState(0)
  const [at, setAt] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [result, setResult] = useState<QuestionResult | null>(null)
  const [right, setRight] = useState(0)

  useEffect(() => {
    loadDeckWords('a1')
      .then(setDeck)
      .catch(() => setDeck([]))
  }, [])

  // Five words not seen in an earlier trial (all of them again once the deck is used up).
  const planned = useMemo<Step[]>(() => {
    if (!deck?.length) return []
    const seen = new Set(remembered())
    const fresh = deck.filter((w) => !seen.has(w.word))
    const words = shuffle(fresh.length >= TRIAL_WORDS ? fresh : deck).slice(0, TRIAL_WORDS)
    return words.flatMap((word) => [
      { word, stage: 'card' as const, options: [] },
      { word, stage: 'quiz' as const, options: shuffle([word.translation, ...pickDistractors(word, deck, 3, (w) => w.translation)]) },
    ])
  }, [deck, round])
  // A word answered wrong comes back once more at the end of the lesson.
  const [extra, setExtra] = useState<Step[]>([])
  const [missed, setMissed] = useState<string[]>([])
  const steps = useMemo(() => [...planned, ...extra], [planned, extra])

  const step = steps[at]
  const done = steps.length > 0 && at >= steps.length

  useEffect(() => {
    if (!done) return
    const words = steps.filter((s) => s.stage === 'card').map((s) => s.word.word)
    try {
      localStorage.setItem(TRIAL_KEY, JSON.stringify({ seen: [...new Set([...remembered(), ...words])].slice(-200), at: Date.now() }))
    } catch {
      // A full or blocked storage only means the next trial may repeat words.
    }
  }, [done]) // eslint-disable-line react-hooks/exhaustive-deps

  function next() {
    setRevealed(false)
    setResult(null)
    setAt((n) => n + 1)
  }

  function again() {
    setAt(0)
    setRight(0)
    setExtra([])
    setMissed([])
    setRevealed(false)
    setResult(null)
    setRound((n) => n + 1)
  }

  if (deck === null) {
    return (
      <div className="grid min-h-60 place-items-center">
        <Loader2 className="size-8 animate-spin text-accent" />
      </div>
    )
  }
  if (!steps.length) return <Card className="py-10 text-center text-muted">{t('errors.generic')}</Card>

  if (done) {
    const learnt = steps.filter((s) => s.stage === 'card').map((s) => s.word)
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
        <Card glow className="flex flex-col items-center gap-4 py-8 text-center">
          {right === TRIAL_WORDS && <Confetti />}
          <span className="text-5xl" aria-hidden="true">
            <Emoji e={right >= TRIAL_WORDS - 1 ? '🏆' : '🌱'} />
          </span>
          <h1 className="font-display text-3xl font-semibold">{t('trial.result', { right, total: TRIAL_WORDS })}</h1>
          {missed.length > 0 && <p className="text-sm text-coin">{t('trial.toRepeat', { words: missed.join(', ') })}</p>}
          <ul className="flex flex-wrap justify-center gap-1.5">
            {learnt.map((w) => (
                <li key={w.id} className={cx('rounded-full border px-3 py-1 text-sm', missed.includes(w.word) ? 'border-coin/50 bg-coin/10' : 'border-line bg-surface')}>
                  <span className="font-semibold">{w.word}</span> <span className="text-muted">· {w.translation}</span>
                </li>
            ))}
          </ul>
          {viewer.isGuest ? (
            <>
              <p className="max-w-md text-muted">{t('trial.signUpText')}</p>
              <div className="flex flex-wrap justify-center gap-2">
                <Link to="/welcome?mode=signup" className="btn btn-primary h-12 px-6">
                  <UserPlus className="size-5" />
                  {t('trial.signUp')}
                </Link>
                <button type="button" className="btn btn-secondary h-12" onClick={again}>
                  <RotateCcw className="size-4" />
                  {t('trial.again')}
                </button>
              </div>
              <Link to="/games" className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent hover:underline">
                <Gamepad2 className="size-4" />
                {t('trial.games')}
              </Link>
            </>
          ) : (
            <div className="flex flex-wrap justify-center gap-2">
              <Link to="/learn" className="btn btn-primary">
                {t('trial.toLearn')}
                <ArrowRight className="size-4" />
              </Link>
              <button type="button" className="btn btn-secondary" onClick={again}>
                <RotateCcw className="size-4" />
                {t('trial.again')}
              </button>
            </div>
          )}
        </Card>
        {viewer.isGuest && <p className="text-center text-xs text-subtle">{t('trial.local')}</p>}
      </div>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <div className="flex items-center gap-3">
        {/* A way out of the trial at any step: back to lessons. */}
        <Link to="/learn" className="btn btn-ghost size-8 shrink-0 p-0" aria-label={t('trial.leave')} title={t('trial.leave')}>
          <X className="size-4" />
        </Link>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/12 px-3 py-1 text-xs font-semibold text-accent">
          <Sparkles className="size-3.5" />
          {t('trial.badge')}
        </span>
        <ProgressBar value={at} max={steps.length} className="h-1.5 flex-1" />
        <span className="text-xs text-subtle tabular-nums">
          {step!.again ? t('trial.againBadge') : `${Math.min(TRIAL_WORDS, Math.floor(at / 2) + 1)}/${TRIAL_WORDS}`}
        </span>
      </div>

      {step!.stage === 'card' ? (
        <Card glow className="flex flex-col items-center gap-4 py-8 text-center">
          <p className="text-sm text-muted">{t('trial.newWord')}</p>
          <p className="font-display text-4xl font-semibold break-words">{step!.word.word}</p>
          {step!.word.pronunciation && <p className="text-sm text-subtle">/{step!.word.pronunciation.replace(/^\/|\/$/g, '')}/</p>}
          <SpeakButtons text={step!.word.word} auto />
          {revealed ? (
            <div className="flex flex-col items-center gap-2">
              <p className="font-display text-2xl font-semibold text-accent">{step!.word.translation}</p>
              {step!.word.examples && <p className="max-w-md text-sm text-muted italic">{step!.word.examples.split('\n')[0]}</p>}
              <button type="button" className="btn btn-primary mt-2" onClick={next} autoFocus>
                {t('trial.gotIt')}
                <ArrowRight className="size-4" />
              </button>
            </div>
          ) : (
            <button type="button" className="btn btn-primary" onClick={() => setRevealed(true)} autoFocus>
              <Eye className="size-4" />
              {t('trial.show')}
            </button>
          )}
        </Card>
      ) : (
        <Card glow className="flex flex-col gap-4">
          <ChoiceQuestion
            key={`${round}-${at}`}
            label={step!.again ? t('trial.askAgain') : t('trial.ask')}
            prompt={step!.word.word}
            options={step!.options}
            answer={step!.word.translation}
            onResult={(value) => {
              setResult(value)
              sound(value.correct ? 'correct' : 'wrong')
              if (viewer.isGuest) countGuestAnswer()
              // First answers make the score; a miss is asked again at the end (once).
              if (!step!.again && value.correct) setRight((n) => n + 1)
              if (!step!.again && !value.correct) {
                setMissed((list) => [...list, step!.word.word])
                setExtra((list) => [...list, { ...step!, again: true, options: shuffle(step!.options) }])
              }
            }}
          />
          {result && (
            <button type="button" className="btn btn-primary self-end" onClick={next} autoFocus>
              {result.correct ? <Check className="size-4" /> : null}
              {t('trial.next')}
              <ArrowRight className="size-4" />
            </button>
          )}
        </Card>
      )}
    </div>
  )
}
