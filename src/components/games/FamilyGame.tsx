import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowRight } from '../icons'
import { Card } from '../ui'
import { TimerBar, useCountdown } from './QuizGames'
import { useSound } from '../../lib/cosmetics'
import { cx } from '../../lib/cx'
import { speak, speechReady } from '../../lib/speech'
import { targetLang } from '../../lib/target'
import { familyQuestion, familyRounds, splitForm, type FamilyQuestion } from '../../lib/wordFamilies'
import type { GameProps } from '../../pages/GamePage'

const FAMILY_SECONDS = 60

/**
 * Word family: a root and what the new word should mean ("without it"); pick the prefix or suffix
 * that makes it — help + -less = helpless. Families of the player's own words come first. One
 * point a word; a wrong pick shows the word that was meant, and the game goes on.
 */
export function FamilyGame(props: GameProps) {
  const { t } = useTranslation()
  // The families are English ones.
  if (targetLang() !== 'en') return <Card className="py-10 text-center text-muted">{t('games.family.englishOnly')}</Card>
  return <FamilyRounds {...props} />
}

function FamilyRounds({ words, onFinish, options }: GameProps) {
  const { t } = useTranslation()
  const sound = useSound()
  const total = options?.seconds ?? FAMILY_SECONDS
  const rounds = useMemo(() => familyRounds(new Set(words.map((w) => w.word.trim().toLowerCase())), Math.random), [words])
  const [at, setAt] = useState(0)
  const question = useMemo<FamilyQuestion>(() => {
    const round = rounds[at % rounds.length]!
    return familyQuestion(round.family, round.form, Math.random)
  }, [rounds, at])
  const [picked, setPicked] = useState<string | null>(null)
  const scoreRef = useRef(0)
  const [score, setScore] = useState(0)
  const left = useCountdown(total, () => onFinish(scoreRef.current))

  function pick(affix: string) {
    if (picked || left === 0) return
    setPicked(affix)
    const right = affix === question.form.affix
    sound(right ? 'correct' : 'wrong')
    if (right) {
      scoreRef.current += 1
      setScore(scoreRef.current)
    }
    if (speechReady()) speak(question.form.word, { rate: 0.9, lang: 'en' })
    // A right answer moves on by itself; a wrong one waits to be read.
    if (right) window.setTimeout(next, 900)
  }

  function next() {
    setPicked(null)
    setAt((n) => n + 1)
  }

  const parts = splitForm(question.form)
  const right = picked === question.form.affix

  return (
    <div className="flex flex-col gap-4">
      <TimerBar left={left} total={total} score={score} />
      <Card glow className="flex flex-col items-center gap-5 text-center">
        <p className="text-sm text-muted">{t('games.family.make')}</p>
        <p lang="en" className="font-display text-4xl font-semibold">
          {question.root}
        </p>
        <p className="rounded-full bg-accent/12 px-4 py-1.5 text-base font-semibold text-fg">
          {t(`games.family.kinds.${question.form.kind}`)}
        </p>
        <div className="grid w-full max-w-md grid-cols-2 gap-2.5">
          {question.options.map((affix) => (
            <button
              key={affix}
              type="button"
              lang="en"
              disabled={picked !== null}
              onClick={() => pick(affix)}
              className={cx(
                'min-h-14 rounded-control border px-4 py-3 font-display text-xl font-semibold transition-colors',
                picked && affix === question.form.affix ? 'is-right' : picked === affix ? 'is-wrong' : 'border-line bg-surface hover:border-accent/60',
              )}
            >
              {affix}
            </button>
          ))}
        </div>
        <p className="min-h-9 font-display text-2xl" lang="en" aria-live="polite">
          {picked && (
            <>
              {parts.before}
              <span className={right ? 'text-success' : 'text-accent'}>{parts.piece}</span>
              {parts.after}
            </>
          )}
        </p>
        {picked && !right && (
          <button type="button" className="btn btn-primary" onClick={next} autoFocus>
            {t('quest.next')}
            <ArrowRight className="size-4" />
          </button>
        )}
      </Card>
    </div>
  )
}
