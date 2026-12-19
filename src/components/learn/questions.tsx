import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion } from 'motion/react'
import { Eye, Lightbulb, Loader2, Mic, RotateCcw } from '../icons'
import { cx } from '../../lib/cx'
import { listen, SpeechError, type ListenPhase } from '../../lib/speech'
import { formatInterval, previewDue, Rating, type Grade, type ProgressRow } from '../../lib/srs'
import { checkTyped, gradeFor, similarity, type Builder, type StudyWord } from '../../lib/study'
import { Badge } from '../ui'
import { OptionButton, Prompt, SpeakButtons, type OptionState } from './parts'
import { Linked } from '../Linked'
import { EmojiText } from '../Emoji'
import { bookLineOf } from '../../lib/reader/bookVocab'

/** The word picked out in a sentence (its first form there: "wandered" for "wander"). */
function marked(sentence: string, word: string): ReactNode {
  const at = sentence.toLowerCase().indexOf(word.toLowerCase().slice(0, Math.max(3, word.length - 2)))
  if (at < 0) return sentence
  const end = sentence.slice(at).search(/[^\p{L}'’]/u)
  const stop = end < 0 ? sentence.length : at + end
  return (
    <>
      {sentence.slice(0, at)}
      <span className="font-semibold text-fg">{sentence.slice(at, stop)}</span>
      {sentence.slice(stop)}
    </>
  )
}

export type QuestionResult = { correct: boolean; grade: Grade; expected?: string; note?: string; /** The option picked, in a multiple-choice question. */ picked?: string }

/** Number keys and Space/Enter for the active question; ignored while typing in a field. */
function useKeys(handler: (key: string) => void, active = true) {
  const ref = useRef(handler)
  ref.current = handler
  useEffect(() => {
    if (!active) return
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      ref.current(event.key)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active])
}

// ---------- flashcards ----------

const GRADES: Array<{ grade: Grade; key: 'again' | 'hard' | 'good' | 'easy'; className: string }> = [
  { grade: Rating.Again, key: 'again', className: 'border-danger/40 hover:bg-danger/12 text-danger' },
  { grade: Rating.Hard, key: 'hard', className: 'border-coin/40 hover:bg-coin/12 text-coin' },
  { grade: Rating.Good, key: 'good', className: 'border-success/40 hover:bg-success/12 text-success' },
  { grade: Rating.Easy, key: 'easy', className: 'border-accent/40 hover:bg-accent/12 text-accent' },
]

export function Flashcard({
  word,
  isNew,
  reverse = false,
  progress,
  onRate,
  skin,
}: {
  word: StudyWord
  isNew: boolean
  /** The translation on the front: recall the word itself. */
  reverse?: boolean
  progress: ProgressRow | undefined
  onRate: (grade: Grade) => void
  /** A card back from the shop, worn by both faces. */
  skin?: string
}) {
  const { t, i18n } = useTranslation()
  const [flipped, setFlipped] = useState(false)
  // Once the turn is over the card lies flat again, so the answer's text is drawn sharp
  // (text turned 180° in 3D comes out soft in browsers).
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    if (flipped && window.matchMedia('(prefers-reduced-motion: reduce)').matches) setSettled(true)
  }, [flipped])
  // Turning edge-on, the near side grows in perspective: the card dips a little on the way so it
  // stays inside its own place.
  const scene = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!flipped || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    scene.current?.animate?.([{ scale: 1 }, { scale: 0.88 }, { scale: 1 }], { duration: 380, easing: 'ease-in-out' })
  }, [flipped])
  const now = useMemo(() => new Date(), [])
  const preview = useMemo(() => previewDue(progress, now), [progress, now])
  // The sentence the word was met in, in a book: shown on the front, as the memory to recall it by.
  const fromBook = useMemo(() => bookLineOf(word.examples ?? '', word.word), [word.examples, word.word])

  // One rating per card: a card on its way out keeps listening for a moment.
  const rated = useRef(false)
  useKeys((key) => {
    if (!flipped && (key === ' ' || key === 'Enter')) setFlipped(true)
    else if (flipped && !rated.current && ['1', '2', '3', '4'].includes(key)) {
      rated.current = true
      onRate(GRADES[Number(key) - 1]!.grade)
    }
  })

  // One card, two faces: the word on the front, the answer on the back, turned in
  // perspective (src/styles/index.css .flip-card). Space or Enter turns it, 1–4 rate it.
  return (
    <div className="flex flex-col gap-5">
      <div ref={scene} className="flip-scene">
        <div className="flip-card" data-flipped={flipped} data-settled={settled} onTransitionEnd={(event) => event.target === event.currentTarget && flipped && setSettled(true)}>
          <section
            className={cx('glass ring-gradient flip-face flip-front flex min-h-80 flex-col items-center justify-center gap-3 rounded-card px-6 py-12 text-center sm:px-10', skin)}
            aria-hidden={flipped}
          >
            {isNew && <Badge tone="accent">{t('learn.newWord')}</Badge>}
            {reverse ? (
              <h2 className="type-word">{word.translation}</h2>
            ) : (
              <>
                <h2 lang="en" className="type-word">{word.word}</h2>
                {word.pronunciation && <p className="type-phonetic">{word.pronunciation}</p>}
                <SpeakButtons text={word.word} auto />
              </>
            )}
            {fromBook && !reverse && (
              <figure className="mt-2 flex max-w-[52ch] flex-col gap-1">
                <blockquote lang="en" className="type-example text-muted">“{marked(fromBook.sentence, word.word)}”</blockquote>
                <figcaption className="text-xs text-subtle">{t('learn.fromBook', { title: fromBook.source })}</figcaption>
              </figure>
            )}
            <button type="button" className="btn btn-primary mt-4" onClick={() => setFlipped(true)} tabIndex={flipped ? -1 : 0}>
              <Eye className="size-4" />
              {t('learn.show')}
              <span className="kbd ml-1 border-white/25 bg-white/15 text-current">Space</span>
            </button>
          </section>
          <section
            className={cx('glass ring-gradient flip-face flip-back flex min-h-80 flex-col items-center justify-center gap-3 rounded-card bg-elevated px-6 py-10 text-center sm:px-10', skin)}
            aria-hidden={!flipped}
            aria-live="polite"
          >
            {reverse ? (
              <>
                <p className="type-overline">{word.translation}</p>
                <p lang="en" className="type-translation">{word.word}</p>
                {word.pronunciation && <p className="type-phonetic">{word.pronunciation}</p>}
                {flipped && <SpeakButtons text={word.word} auto />}
              </>
            ) : (
              <>
                <p className="type-overline" lang="en">
                  {word.word}
                  {word.pronunciation ? <span className="type-phonetic ml-2 normal-case tracking-normal">{word.pronunciation}</span> : null}
                </p>
                <p className="type-translation">{word.translation || '—'}</p>
              </>
            )}
            {word.category && <Badge><EmojiText text={word.category} /></Badge>}
            {word.examples && (
              <p lang="en" className="type-example mt-1 whitespace-pre-line">
                <Linked text={word.examples} />
              </p>
            )}
            {word.explanation && <p className="type-caption max-w-[52ch] whitespace-pre-line">{word.explanation}</p>}
          </section>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {flipped && (
          <motion.div
            key="grades"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="grid grid-cols-2 gap-2 sm:grid-cols-4"
          >
            {GRADES.map(({ grade, key, className }, index) => (
              <button
                key={key}
                type="button"
                onClick={() => onRate(grade)}
                className={cx('lift flex flex-col items-center gap-1 rounded-control border bg-surface px-3 py-3', className)}
              >
                <span className="font-semibold">{t(`learn.grades.${key}`)}</span>
                <span className="flex items-center gap-1.5 text-xs text-muted">
                  {formatInterval(now, preview[grade], i18n.language)}
                  <span className="kbd">{index + 1}</span>
                </span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ---------- multiple choice (choice, cloze, listening, sorting, rules) ----------

export function ChoiceQuestion({
  label,
  prompt,
  extra,
  options,
  answer,
  onResult,
}: {
  label: string
  prompt: ReactNode
  extra?: ReactNode
  options: string[]
  answer: string
  onResult: (result: QuestionResult) => void
}) {
  const [picked, setPicked] = useState<number | null>(null)
  // Two keys in the same frame: the state isn't updated yet, so only the first answer counts.
  const done = useRef(false)

  function choose(index: number) {
    if (picked !== null || done.current) return
    done.current = true
    setPicked(index)
    const correct = options[index] === answer
    onResult({ correct, grade: gradeFor({ correct }), expected: answer, picked: options[index] })
  }

  useKeys((key) => {
    const index = Number(key) - 1
    if (index >= 0 && index < options.length) choose(index)
  }, picked === null)

  const stateOf = (option: string, index: number): OptionState => {
    if (picked === null) return 'idle'
    if (option === answer) return 'correct'
    if (index === picked) return 'wrong'
    return 'dim'
  }

  return (
    <div className="flex flex-col gap-8">
      <Prompt label={label} extra={extra}>
        {prompt}
      </Prompt>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {options.map((option, index) => (
          <OptionButton key={option} index={index} state={stateOf(option, index)} onClick={() => choose(index)} disabled={picked !== null}>
            {option}
          </OptionButton>
        ))}
      </div>
    </div>
  )
}

// ---------- typing (typing, dictation) ----------

export function TypeQuestion({
  label,
  prompt,
  extra,
  target,
  onResult,
}: {
  label: string
  prompt: ReactNode
  extra?: ReactNode
  target: string
  onResult: (result: QuestionResult) => void
}) {
  const { t } = useTranslation()
  const [value, setValue] = useState('')
  const [hint, setHint] = useState(0)
  const [result, setResult] = useState<'exact' | 'close' | 'wrong' | null>(null)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => input.current?.focus(), [])

  const sent = useRef(false)

  function submit(event: FormEvent) {
    event.preventDefault()
    if (result || sent.current || !value.trim()) return
    sent.current = true
    const checked = checkTyped(value, target)
    setResult(checked)
    const correct = checked !== 'wrong'
    onResult({
      correct,
      grade: gradeFor({ correct, close: checked === 'close', hinted: hint > 0 }),
      expected: target,
      note: checked === 'close' ? 'close' : undefined,
    })
  }

  function revealLetter() {
    const next = Math.min(target.length, hint + 1)
    setHint(next)
    setValue(target.slice(0, next))
    input.current?.focus()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-8">
      <Prompt label={label} extra={extra}>
        {prompt}
      </Prompt>
      <div className="flex flex-col gap-3">
        <input
          ref={input}
          className={cx(
            'input h-14 text-center text-xl',
            result === 'exact' && 'border-success',
            result === 'close' && 'border-coin',
            result === 'wrong' && 'border-danger',
          )}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          readOnly={result !== null}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          lang="en"
          placeholder={t('learn.typeHere')}
          aria-label={t('learn.typeHere')}
        />
        {result === null && (
          <div className="flex justify-center gap-2">
            <button type="button" className="btn btn-ghost" onClick={revealLetter} disabled={hint >= target.length}>
              <Lightbulb className="size-4" />
              {t('learn.hint')}
            </button>
            <button type="submit" className="btn btn-primary" disabled={!value.trim()}>
              {t('learn.check')}
            </button>
          </div>
        )}
      </div>
    </form>
  )
}

// ---------- sentence builder ----------

/**
 * Put the words of an example sentence back in order. The prompt names the English word the
 * sentence is about and its translation (not a translation of the sentence, which the table
 * usually doesn't have).
 */
export function BuilderQuestion({
  builder,
  word,
  translation,
  onResult,
}: {
  builder: Builder
  word: string
  translation: string
  onResult: (result: QuestionResult) => void
}) {
  const { t } = useTranslation()
  const [chosen, setChosen] = useState<number[]>([])
  const [checked, setChecked] = useState<boolean | null>(null)

  const complete = chosen.length === builder.shuffled.length

  const sent = useRef(false)

  function check() {
    if (sent.current) return
    sent.current = true
    // Word for word, capitals included: "The" in the middle is not "the" at the start.
    const answer = chosen.map((i) => builder.shuffled[i]).join(' ')
    const correct = answer === builder.tokens.join(' ')
    setChecked(correct)
    onResult({ correct, grade: gradeFor({ correct }), expected: builder.sentence })
  }

  return (
    <div className="flex flex-col gap-8">
      <Prompt label={t('learn.prompts.builder')}>
        <span lang="en" className="text-2xl sm:text-3xl">{word}</span>
        {translation && translation !== word && <span className="mt-1 block text-base font-normal text-muted">{translation}</span>}
      </Prompt>
      <div
        className={cx(
          'flex min-h-16 flex-wrap justify-center gap-2 rounded-card border border-dashed p-3',
          checked === true ? 'border-success' : checked === false ? 'border-danger' : 'border-line',
        )}
      >
        {chosen.length === 0 && <span className="self-center text-sm text-subtle">{t('learn.builderHint')}</span>}
        {chosen.map((index) => (
          <button
            key={index}
            type="button"
            disabled={checked !== null}
            onClick={() => setChosen(chosen.filter((i) => i !== index))}
            className="rounded-control border border-accent/40 bg-accent/12 px-3 py-2 font-medium"
          >
            {builder.shuffled[index]}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {builder.shuffled.map((token, index) =>
          chosen.includes(index) ? (
            <span key={index} className="rounded-control border border-line px-3 py-2 opacity-0">
              {token}
            </span>
          ) : (
            <button
              key={index}
              type="button"
              disabled={checked !== null}
              onClick={() => setChosen([...chosen, index])}
              className="rounded-control border border-line bg-surface px-3 py-2 font-medium transition-transform hover:-translate-y-0.5"
            >
              {token}
            </button>
          ),
        )}
      </div>
      {checked === null && (
        <div className="flex justify-center gap-2">
          <button type="button" className="btn btn-ghost" onClick={() => setChosen([])} disabled={chosen.length === 0}>
            <RotateCcw className="size-4" />
            {t('learn.reset')}
          </button>
          <button type="button" className="btn btn-primary" onClick={check} disabled={!complete}>
            {t('learn.check')}
          </button>
        </div>
      )}
    </div>
  )
}

// ---------- pronunciation ----------

export function SpeakQuestion({
  word,
  onResult,
  onSkip,
}: {
  word: StudyWord
  onResult: (result: QuestionResult) => void
  onSkip: () => void
}) {
  const { t } = useTranslation()
  const [state, setState] = useState<'idle' | 'listening' | 'done' | 'no-speech' | 'not-allowed' | 'error'>('idle')
  const [heard, setHeard] = useState<{ text: string; score: number } | null>(null)
  // The desktop app's own recogniser: downloading its model once, then listening, then thinking.
  const [phase, setPhase] = useState<ListenPhase | null>(null)
  const stop = useRef<() => void>(() => {})

  useEffect(() => () => stop.current(), [])

  async function record() {
    setState('listening')
    setPhase(null)
    const session = listen(8000, setPhase)
    stop.current = session.stop
    try {
      const guesses = await session.result
      const best = guesses
        .map((text) => ({ text, score: similarity(text, word.word) }))
        .sort((a, b) => b.score - a.score)[0] ?? { text: '', score: 0 }
      setHeard(best)
      setState('done')
      const correct = best.score >= 0.65
      onResult({
        correct,
        grade: best.score >= 0.85 ? Rating.Good : correct ? Rating.Hard : Rating.Again,
        expected: word.word,
        note: `heard:${best.text}:${Math.round(best.score * 100)}`,
      })
    } catch (error) {
      setState(error instanceof SpeechError && (error.code === 'not-allowed' || error.code === 'no-speech') ? error.code : 'error')
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <Prompt label={t('learn.prompts.speaking')} extra={<SpeakButtons text={word.word} slow />}>
        {word.word}
        {word.translation && <div className="mt-2 text-lg font-normal text-muted">{word.translation}</div>}
      </Prompt>
      <div className="flex flex-col items-center gap-4">
        <button
          type="button"
          onClick={record}
          disabled={state === 'listening' || state === 'done'}
          aria-label={t('learn.record')}
          className={cx(
            'grid size-20 place-items-center rounded-full text-on-accent shadow-[var(--shadow-accent)] transition-transform',
            state === 'listening' ? 'bg-danger animate-pulse' : 'bg-gradient-accent hover:scale-105 active:scale-95',
          )}
        >
          {state === 'listening' ? <Loader2 className="size-8 animate-spin" /> : <Mic className="size-8" />}
        </button>
        <p className="text-sm text-muted">
          {state === 'idle' && t('learn.speak.tap')}
          {state === 'listening' &&
            (phase?.phase === 'loading'
              ? t('learn.speak.loadingModel', { percent: phase.percent })
              : phase?.phase === 'thinking'
                ? t('learn.speak.thinking')
                : t('learn.speak.listening'))}
          {state === 'no-speech' && t('learn.speak.noSpeech')}
          {state === 'not-allowed' && t('learn.speak.notAllowed')}
          {state === 'error' && t('learn.speak.error')}
          {state === 'done' && heard && t('learn.speak.heard', { text: heard.text || '…', score: Math.round(heard.score * 100) })}
        </p>
        {(state === 'not-allowed' || state === 'error') && (
          <button type="button" className="btn btn-ghost" onClick={onSkip}>
            {t('learn.skip')}
          </button>
        )}
      </div>
    </div>
  )
}
