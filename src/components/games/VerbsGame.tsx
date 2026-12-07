import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Check, Volume2, X } from '../icons'
import { Card } from '../ui'
import { TimerBar, useCountdown } from './QuizGames'
import type { GameProps } from '../../pages/GamePage'
import { useSound } from '../../lib/cosmetics'
import { cx } from '../../lib/cx'
import { speak, speechReady } from '../../lib/speech'
import { targetLang } from '../../lib/target'
import {
  accepts,
  choicesFor,
  sentenceFor,
  statementFor,
  VERB_COUNTS,
  verbsFor,
  verbsFromRoom,
  type Verb,
  type VerbForm,
  type VerbMode,
} from '../../lib/irregularVerbs'

const VERB_SECONDS = 90

/**
 * Irregular verbs, in five modes picked before the round: pick the right form of four, type both
 * forms, say whether "go – went – gone" is right, fill a gap in a sentence, or hear a form and
 * type the verb it comes from. One point for each right answer; a wrong one shows all three forms.
 */
export function VerbsGame(props: GameProps) {
  const { t } = useTranslation()
  if (targetLang() !== 'en') return <Card className="py-10 text-center text-muted">{t('games.verbs.englishOnly')}</Card>
  return <VerbRounds {...props} />
}

type Verdict = { right: boolean; verb: Verb } | null

function VerbRounds({ words, onFinish, options }: GameProps) {
  const { t, i18n } = useTranslation()
  const sound = useSound()
  const mode: VerbMode = (options?.mode as VerbMode | undefined) ?? 'choice'
  const total = options?.seconds ?? VERB_SECONDS
  // A duel with friends brings its own verbs, the same for everyone; otherwise the level's, shuffled.
  const verbs = useMemo(() => verbsFromRoom(words) ?? verbsFor(VERB_COUNTS[options?.level ?? 'normal'], Math.random), [words, options])
  const [at, setAt] = useState(0)
  const verb = verbs[at % verbs.length]!
  const scoreRef = useRef(0)
  const [score, setScore] = useState(0)
  const [verdict, setVerdict] = useState<Verdict>(null)
  const left = useCountdown(total, () => onFinish(scoreRef.current, { right: scoreRef.current }))
  // The verb's meaning in the reader's language (none for English readers).
  const lang = i18n.language.slice(0, 2)
  const meaning = lang === 'uk' ? verb.uk : lang === 'es' ? verb.es : ''

  function judge(right: boolean) {
    if (verdict || left === 0) return
    sound(right ? 'correct' : 'wrong')
    if (right) {
      scoreRef.current += 1
      setScore(scoreRef.current)
    }
    setVerdict({ right, verb })
    // A right answer moves on by itself; a wrong one waits to be read.
    if (right) window.setTimeout(next, 750)
  }

  function next() {
    setVerdict(null)
    setAt((n) => n + 1)
  }

  const round = { verb, meaning, verdict, judge }

  return (
    <div className="flex flex-col gap-4">
      <TimerBar left={left} total={total} score={score} />
      <Card glow className="flex min-h-[22rem] flex-col items-center justify-center gap-5 text-center">
        {mode === 'choice' && <ChoiceRound key={at} {...round} />}
        {mode === 'type' && <TypeRound key={at} {...round} />}
        {mode === 'truefalse' && <TrueFalseRound key={at} {...round} />}
        {mode === 'sentence' && <SentenceRound key={at} {...round} />}
        {mode === 'listen' && <ListenRound key={at} {...round} />}
        <div className="flex min-h-12 flex-col items-center gap-3" aria-live="polite">
          {verdict && <Forms verb={verdict.verb} right={verdict.right} />}
          {verdict && !verdict.right && (
            <button type="button" className="btn btn-primary" onClick={next} autoFocus>
              {t('quest.next')}
              <ArrowRight className="size-4" />
            </button>
          )}
        </div>
      </Card>
      <p className="text-center text-xs text-subtle">{t(`games.verbs.hints.${mode}`)}</p>
    </div>
  )
}

type RoundProps = { verb: Verb; meaning: string; verdict: Verdict; judge: (right: boolean) => void }

/** The three forms in a row: base – past – participle. */
function Forms({ verb, right }: { verb: Verb; right: boolean }) {
  return (
    <p lang="en" className={cx('flex flex-wrap items-center justify-center gap-x-2 font-display text-xl font-semibold', right ? 'text-success' : 'text-fg')}>
      <span>{verb.base}</span>
      <span className="text-subtle">–</span>
      <span>{verb.past.join(' / ')}</span>
      <span className="text-subtle">–</span>
      <span>{verb.participle.join(' / ')}</span>
    </p>
  )
}

function Prompt({ verb, meaning }: { verb: Verb; meaning: string }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <p lang="en" className="font-display text-4xl font-semibold">
        {verb.base}
      </p>
      {meaning && <p className="text-sm text-muted">{meaning}</p>}
    </div>
  )
}

function FormTag({ form }: { form: VerbForm }) {
  const { t } = useTranslation()
  return <p className="rounded-full bg-accent/12 px-4 py-1.5 text-sm font-semibold text-fg">{t(`games.verbs.forms.${form}`)}</p>
}

/** Pick the asked form out of four. */
function ChoiceRound({ verb, meaning, verdict, judge }: RoundProps) {
  const [form] = useState<VerbForm>(() => (Math.random() < 0.5 ? 'past' : 'participle'))
  const choices = useMemo(() => choicesFor(verb, form, Math.random), [verb, form])
  const [picked, setPicked] = useState<string | null>(null)
  return (
    <>
      <Prompt verb={verb} meaning={meaning} />
      <FormTag form={form} />
      <div className="grid w-full max-w-md grid-cols-2 gap-2.5">
        {choices.map((choice) => {
          const right = verb[form].includes(choice)
          return (
            <button
              key={choice}
              type="button"
              lang="en"
              disabled={verdict !== null}
              onClick={() => {
                setPicked(choice)
                judge(right)
              }}
              className={cx(
                'min-h-14 rounded-control border px-4 py-3 font-display text-xl font-semibold transition-colors',
                verdict && right ? 'is-right' : picked === choice ? 'is-wrong' : 'border-line bg-surface hover:border-accent/60',
              )}
            >
              {choice}
            </button>
          )
        })}
      </div>
    </>
  )
}

/** Type both forms. */
function TypeRound({ verb, meaning, verdict, judge }: RoundProps) {
  const { t } = useTranslation()
  const [past, setPast] = useState('')
  const [participle, setParticiple] = useState('')
  const second = useRef<HTMLInputElement>(null)
  function submit(event: FormEvent) {
    event.preventDefault()
    if (!past.trim() || !participle.trim()) {
      if (past.trim()) second.current?.focus()
      return
    }
    judge(accepts(verb.past, past) && accepts(verb.participle, participle))
  }
  const field = (value: string, ok: boolean) =>
    cx('input h-12 w-full text-center font-display text-lg', verdict && (ok ? 'border-success text-success' : 'border-danger text-danger'), !value && 'placeholder:text-subtle')
  return (
    <form onSubmit={submit} className="flex w-full max-w-md flex-col items-center gap-4">
      <Prompt verb={verb} meaning={meaning} />
      <div className="grid w-full grid-cols-2 gap-2.5">
        <label className="flex flex-col gap-1 text-left text-xs font-semibold text-subtle">
          {t('games.verbs.forms.past')}
          <TextField value={past} onChange={setPast} disabled={verdict !== null} className={field(past, accepts(verb.past, past))} autoFocus onEnter={() => second.current?.focus()} />
        </label>
        <label className="flex flex-col gap-1 text-left text-xs font-semibold text-subtle">
          {t('games.verbs.forms.participle')}
          <TextField ref={second} value={participle} onChange={setParticiple} disabled={verdict !== null} className={field(participle, accepts(verb.participle, participle))} />
        </label>
      </div>
      {!verdict && (
        <button type="submit" className="btn btn-primary" disabled={!past.trim() || !participle.trim()}>
          <Check className="size-4" />
          {t('games.verbs.check')}
        </button>
      )}
    </form>
  )
}

function TextField({
  value,
  onChange,
  disabled,
  className,
  autoFocus,
  onEnter,
  ref,
}: {
  value: string
  onChange: (value: string) => void
  disabled: boolean
  className: string
  autoFocus?: boolean
  onEnter?: () => void
  ref?: React.Ref<HTMLInputElement>
}) {
  return (
    <input
      ref={ref}
      lang="en"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && onEnter) {
          event.preventDefault()
          onEnter()
        }
      }}
      disabled={disabled}
      autoFocus={autoFocus}
      autoCapitalize="off"
      autoCorrect="off"
      autoComplete="off"
      spellCheck={false}
      className={className}
    />
  )
}

/** Are these three forms right? */
function TrueFalseRound({ verb, meaning, verdict, judge }: RoundProps) {
  const { t } = useTranslation()
  const [statement] = useState(() => statementFor(verb, Math.random))
  const [said, setSaid] = useState<boolean | null>(null)
  const answer = (value: boolean) => {
    setSaid(value)
    judge(value === statement.true)
  }
  return (
    <>
      {meaning && <p className="text-sm text-muted">{meaning}</p>}
      <p lang="en" className="flex flex-wrap items-center justify-center gap-x-3 font-display text-3xl font-semibold sm:text-4xl">
        <span>{verb.base}</span>
        <span className="text-subtle">–</span>
        <span>{statement.past}</span>
        <span className="text-subtle">–</span>
        <span>{statement.participle}</span>
      </p>
      <div className="grid w-full max-w-sm grid-cols-2 gap-2.5">
        {[true, false].map((value) => (
          <button
            key={String(value)}
            type="button"
            disabled={verdict !== null}
            onClick={() => answer(value)}
            className={cx(
              'inline-flex min-h-14 items-center justify-center gap-2 rounded-control border px-4 py-3 font-display text-lg font-semibold transition-colors',
              verdict && value === statement.true ? 'is-right' : said === value ? 'is-wrong' : 'border-line bg-surface hover:border-accent/60',
            )}
          >
            {value ? <Check className="size-5" /> : <X className="size-5" />}
            {value ? t('games.verbs.right') : t('games.verbs.wrong')}
          </button>
        ))}
      </div>
    </>
  )
}

/** Fill the gap in a sentence with the right form. */
function SentenceRound({ verb, meaning, verdict, judge }: RoundProps) {
  const { t } = useTranslation()
  const [sentence] = useState(() => sentenceFor(verb, Math.random))
  const [value, setValue] = useState('')
  const [before, after] = sentence.text.split('___') as [string, string]
  const ok = accepts(sentence.answers, value)
  return (
    <form
      className="flex w-full max-w-lg flex-col items-center gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (value.trim()) judge(ok)
      }}
    >
      {meaning && <p className="text-sm text-muted">{meaning}</p>}
      <p lang="en" className="font-display text-2xl leading-relaxed font-semibold sm:text-3xl">
        {before}
        <TextField
          value={value}
          onChange={setValue}
          disabled={verdict !== null}
          autoFocus
          className={cx('input mx-1 inline-block h-11 w-36 px-2 text-center align-middle font-display text-xl', verdict && (ok ? 'border-success text-success' : 'border-danger text-danger'))}
        />
        {after}
      </p>
      <FormTag form={sentence.form} />
      {!verdict && (
        <button type="submit" className="btn btn-primary" disabled={!value.trim()}>
          <Check className="size-4" />
          {t('games.verbs.check')}
        </button>
      )}
    </form>
  )
}

/** Hear a past form and type the verb it comes from. */
function ListenRound({ verb, verdict, judge }: RoundProps) {
  const { t } = useTranslation()
  const [heard] = useState(() => {
    const forms = [...verb.past, ...verb.participle].filter((form) => form !== verb.base)
    return forms[Math.floor(Math.random() * forms.length)] ?? verb.past[0]!
  })
  const [value, setValue] = useState('')
  const say = (rate = 0.9) => speak(heard, { rate, lang: 'en' })
  useEffect(() => {
    if (!speechReady()) return
    const timer = window.setTimeout(() => speak(heard, { rate: 0.9, lang: 'en' }), 150)
    return () => window.clearTimeout(timer)
  }, [heard])
  const ok = accepts([verb.base], value)
  return (
    <form
      className="flex w-full max-w-md flex-col items-center gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (value.trim()) judge(ok)
      }}
    >
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => say()} className="bg-gradient-accent grid size-16 place-items-center rounded-full text-on-accent shadow-[var(--shadow-accent)] transition-transform hover:scale-105" aria-label={t('games.verbs.again')}>
          <Volume2 className="size-7" />
        </button>
        <button type="button" onClick={() => say(0.5)} className="btn btn-ghost text-sm">
          0.5×
        </button>
      </div>
      {verdict && (
        <p lang="en" className="font-display text-2xl font-semibold text-accent">
          {heard}
        </p>
      )}
      <TextField
        value={value}
        onChange={setValue}
        disabled={verdict !== null}
        autoFocus
        className={cx('input h-12 w-full max-w-xs text-center font-display text-lg', verdict && (ok ? 'border-success text-success' : 'border-danger text-danger'))}
      />
      {!verdict && (
        <button type="submit" className="btn btn-primary" disabled={!value.trim()}>
          <Check className="size-4" />
          {t('games.verbs.check')}
        </button>
      )}
    </form>
  )
}
