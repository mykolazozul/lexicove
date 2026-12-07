import { useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Check, Loader2, Sparkles } from '../icons'
import { Card } from '../ui'
import { cx } from '../../lib/cx'
import { gradeAnswer, makeQuiz, passageOf, type Graded, type Quiz } from '../../lib/reader/comprehension'
import { readTarget, type TargetLang } from '../../lib/target'
import { Emoji } from '../Emoji'

/**
 * After the listening: did the meaning come through? Gemini asks three questions on the passage —
 * two to choose from (with why, quoting the passage) and one to answer in one's own words, which it
 * then checks. Asked only when the reader wants it (each quiz is a look-up from the day's share).
 */
export function Comprehension({ sentences, lang }: { sentences: readonly string[]; lang: TargetLang }) {
  const { t } = useTranslation()
  const passage = passageOf(sentences)
  const target = readTarget(lang)
  const [quiz, setQuiz] = useState<Quiz | null>(null)
  const [state, setState] = useState<'idle' | 'loading' | 'off' | 'limited' | 'failed'>('idle')
  const [picked, setPicked] = useState<Record<number, number>>({})
  const [answer, setAnswer] = useState('')
  const [graded, setGraded] = useState<Graded | null>(null)
  const [grading, setGrading] = useState(false)
  const [gradeFailed, setGradeFailed] = useState(false)

  if (passage.length < 80) return null

  async function start() {
    setState('loading')
    const reply = await makeQuiz(passage, lang, target)
    if (reply.state === 'ok') {
      setQuiz(reply.result)
      setState('idle')
    } else setState(reply.state)
  }

  async function check() {
    if (!quiz || !answer.trim()) return
    setGrading(true)
    setGradeFailed(false)
    const reply = await gradeAnswer(passage, quiz.open.question, answer.trim(), quiz.open.sample, lang, target)
    setGrading(false)
    if (reply.state === 'ok') setGraded(reply.result)
    else setGradeFailed(true)
  }

  const right = quiz ? quiz.choice.filter((c, i) => picked[i] === c.answer).length + (graded ? graded.score / 2 : 0) : 0
  const done = quiz && Object.keys(picked).length === quiz.choice.length && graded

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <span className="bg-gradient-accent grid size-10 shrink-0 place-items-center rounded-xl text-on-accent shadow-[var(--shadow-accent)]">
          <Sparkles className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg font-semibold">{t('comprehension.title')}</h2>
          <p className="text-xs text-muted">{t('comprehension.subtitle')}</p>
        </div>
      </div>

      {!quiz && (
        <>
          {state === 'off' ? (
            <p className="rounded-control border border-line bg-surface px-3 py-2 text-sm text-muted">
              {t('comprehension.off')}{' '}
              <Link to="/settings" className="font-semibold text-accent hover:underline">
                {t('comprehension.addKey')}
              </Link>
            </p>
          ) : state === 'limited' ? (
            <p className="text-sm text-muted">{t('reader.ai.limited')}</p>
          ) : state === 'failed' ? (
            <p className="text-sm text-danger">{t('comprehension.failed')}</p>
          ) : null}
          {state !== 'off' && (
            <button type="button" className="btn btn-primary self-start" disabled={state === 'loading'} onClick={() => void start()}>
              {state === 'loading' ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
              {state === 'loading' ? t('comprehension.making') : t('comprehension.start')}
            </button>
          )}
        </>
      )}

      {quiz && (
        <ol className="flex flex-col gap-5">
          {quiz.choice.map((c, i) => {
            const mine = picked[i]
            const answered = mine !== undefined
            return (
              <li key={i} className="flex flex-col gap-2">
                <p className="font-semibold">
                  <span className="text-accent">{i + 1}.</span>{' '}
                  <span lang={lang}>{c.question}</span>
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {c.options.map((option, k) => (
                    <button
                      key={k}
                      type="button"
                      lang={lang}
                      disabled={answered}
                      onClick={() => setPicked((p) => ({ ...p, [i]: k }))}
                      className={cx(
                        'rounded-control border px-3 py-2.5 text-left text-sm transition-colors',
                        answered && k === c.answer ? 'is-right' : answered && k === mine ? 'is-wrong' : 'border-line bg-surface hover:border-accent/60',
                      )}
                    >
                      {option}
                    </button>
                  ))}
                </div>
                {answered && <p className="rounded-control bg-surface px-3 py-2 text-sm text-muted"><Emoji e="💡" /> {c.why}</p>}
              </li>
            )
          })}

          <li className="flex flex-col gap-2">
            <p className="font-semibold">
              <span className="text-accent">{quiz.choice.length + 1}.</span> <span lang={lang}>{quiz.open.question}</span>
            </p>
            <p className="text-xs text-subtle">{t('comprehension.ownWords')}</p>
            <textarea
              lang={lang}
              className="input min-h-20 w-full resize-y"
              value={answer}
              maxLength={600}
              readOnly={Boolean(graded)}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder={t('comprehension.placeholder')}
            />
            {graded ? (
              <div className={cx('flex flex-col gap-2 rounded-control border px-3 py-3 text-sm', graded.score === 2 ? 'border-success/40 bg-success/10' : graded.score === 1 ? 'border-coin/40 bg-coin/10' : 'border-danger/40 bg-danger/10')}>
                <p className="font-semibold"><Emoji e={graded.score === 2 ? '✅' : graded.score === 1 ? '🟡' : '❌'} /> {graded.score === 2 ? t('comprehension.right') : graded.score === 1 ? t('comprehension.partly') : t('comprehension.wrong')}</p>
                <p>{graded.feedback}</p>
                {graded.better && (
                  <p className="text-muted">
                    {t('comprehension.better')}: <span lang={lang} className="font-medium text-fg">{graded.better}</span>
                  </p>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <button type="button" className="btn btn-primary" disabled={grading || !answer.trim()} onClick={() => void check()}>
                  {grading ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                  {t('comprehension.check')}
                </button>
                {gradeFailed && <span className="text-sm text-danger">{t('comprehension.failed')}</span>}
              </div>
            )}
          </li>
        </ol>
      )}

      {done && (
        <p className="flex items-center gap-2 font-display text-lg font-semibold">
          <ArrowRight className="size-4 text-accent" />
          {t('comprehension.result', { right: right % 1 ? right.toFixed(1) : right, total: quiz.choice.length + 1 })}
        </p>
      )}
    </Card>
  )
}
