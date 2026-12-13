import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Check, Volume2, X } from '../icons'
import { Card } from '../ui'
import { TimerBar, useCountdown } from './QuizGames'
import type { GameProps } from '../../pages/GamePage'
import { useSound } from '../../lib/cosmetics'
import { cx } from '../../lib/cx'
import { speak, speechReady } from '../../lib/speech'
import { targetLang } from '../../lib/target'
import { idiomsFor, idiomsFromRoom, meaningOf, seeded, statementOf, type IdiomSet } from '../../lib/idioms'

const SECONDS = 60

/**
 * Idioms and abbreviations, right or wrong: a phrase with a meaning, which may be its own or
 * another's. One point for each right call; a wrong one shows the real meaning and an example.
 */
export function IdiomsGame(props: GameProps) {
  const { t } = useTranslation()
  if (targetLang() !== 'en') return <Card className="py-10 text-center text-muted">{t('games.verbs.englishOnly')}</Card>
  return <Rounds {...props} />
}

function Rounds({ words, onFinish, options }: GameProps) {
  const { t, i18n } = useTranslation()
  const sound = useSound()
  const set: IdiomSet = (options?.mode as IdiomSet | undefined) ?? 'mix'
  const total = options?.seconds ?? SECONDS
  const lang = i18n.language
  // A duel with friends brings its own phrases, the same for everyone.
  const duel = useMemo(() => idiomsFromRoom(words), [words])
  const items = useMemo(() => duel ?? idiomsFor(set), [duel, set])
  const [at, setAt] = useState(0)
  const item = items[at % items.length]!
  const statement = useMemo(() => statementOf(item, items, lang, duel ? seeded(at + 1) : Math.random), [item, items, lang, duel, at])
  const scoreRef = useRef(0)
  const [score, setScore] = useState(0)
  const [verdict, setVerdict] = useState<{ right: boolean } | null>(null)
  const left = useCountdown(total, () => onFinish(scoreRef.current, { right: scoreRef.current }))

  function answer(says: boolean) {
    if (verdict || left === 0) return
    const right = says === statement.right
    sound(right ? 'correct' : 'wrong')
    if (right) {
      scoreRef.current += 1
      setScore(scoreRef.current)
    }
    setVerdict({ right })
    // A right call moves on by itself; a wrong one waits to be read.
    if (right) window.setTimeout(next, 800)
  }

  function next() {
    setVerdict(null)
    setAt((n) => n + 1)
  }

  return (
    <div className="flex flex-col gap-4">
      <TimerBar left={left} total={total} score={score} />
      <Card glow className="flex min-h-[22rem] flex-col items-center justify-center gap-5 text-center">
        <AnimatePresence mode="wait">
          <motion.div key={at} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.18 }} className="flex w-full flex-col items-center gap-4">
            <span className="rounded-full bg-surface px-3 py-1 text-xs font-semibold text-muted">{t(item.kind === 'idiom' ? 'games.idioms.idiom' : 'games.idioms.abbr')}</span>
            <div className="flex items-center gap-2">
              <h2 lang="en" className="font-display text-3xl font-semibold text-balance sm:text-4xl">{item.en}</h2>
              {speechReady() && (
                <button type="button" onClick={() => speak(item.en)} className="grid size-9 place-items-center rounded-full text-muted hover:bg-surface hover:text-fg" aria-label={t('learn.listen')}>
                  <Volume2 className="size-5" />
                </button>
              )}
            </div>
            <p className="text-sm text-muted">{t('games.idioms.means')}</p>
            <p className={cx('max-w-md rounded-control border px-4 py-3 text-lg font-medium transition-colors', verdict ? (verdict.right ? 'border-success bg-success/10' : 'border-danger bg-danger/10') : 'border-line bg-surface')}>{statement.shown}</p>

            {!verdict ? (
              <div className="grid w-full max-w-sm grid-cols-2 gap-3">
                <button type="button" className="btn btn-secondary h-12 border-success/40 text-success" onClick={() => answer(true)}>
                  <Check className="size-5" />
                  {t('games.idioms.right')}
                </button>
                <button type="button" className="btn btn-secondary h-12 border-danger/40 text-danger" onClick={() => answer(false)}>
                  <X className="size-5" />
                  {t('games.idioms.wrong')}
                </button>
              </div>
            ) : verdict.right ? (
              <p className="flex items-center gap-1.5 font-semibold text-success">
                <Check className="size-5" />
                {t('games.idioms.good')}
              </p>
            ) : (
              <div className="flex max-w-md flex-col items-center gap-2">
                <p className="font-semibold text-danger">{statement.right ? t('games.idioms.wasRight') : t('games.idioms.wasWrong')}</p>
                <p className="text-sm">
                  <span className="font-semibold" lang="en">{item.en}</span> — {meaningOf(item, lang)}
                </p>
                <p lang="en" className="text-sm text-muted italic">{item.example}</p>
                <button type="button" className="btn btn-primary mt-1" onClick={next}>
                  {t('games.idioms.next')}
                  <ArrowRight className="size-4" />
                </button>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </Card>
    </div>
  )
}
