import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, ArrowRight, BookOpen, Check, Loader2, Plus, RotateCcw, Sparkles } from '../components/icons'
import { Confetti } from '../components/Confetti'
import { ChoiceQuestion, type QuestionResult } from '../components/learn/questions'
import { Card, ProgressBar } from '../components/ui'
import { cx } from '../lib/cx'
import { translate } from '../lib/dictionary'
import { bookExample } from '../lib/reader/entry'
import { buildQuest, type QuestQuestion } from '../lib/reader/quest'
import { readTarget } from '../lib/target'
import { useViewer } from '../lib/viewer'
import { useLibrary } from '../stores/library'
import { useReader, type ReaderDoc } from '../stores/reader'
import { useStudy } from '../stores/study'
import { toast } from '../stores/toast'
import type { Chapter } from '../lib/reader/parse'
import { Emoji } from '../components/Emoji'

const QUEST_SIZE = 8

/** The chapter being read, and the ones after it when it is too short for a quest. */
function questBlocks(chapters: readonly Chapter[], from: number) {
  const blocks = []
  let used = 0
  for (let i = Math.max(0, from); i < chapters.length && used < 3; i++, used++) {
    blocks.push(...chapters[i]!.blocks)
    if (blocks.filter((b) => b.kind === 'p').reduce((n, b) => n + b.text.length, 0) > 2500) break
  }
  return blocks
}

/**
 * Book Quest (/quest/:id): eight questions on the chapter being read — the reader's own words
 * found in it (pick the translation; these count as reviews), and gaps in its sentences. The
 * reader's words missed go back to review at once; new words missed can be added with the
 * sentence they came from.
 */
export function QuestPage() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const viewer = useViewer()
  const { docs, loaded: docsLoaded, load: loadDocs, open, known, loadKnown, countWord } = useReader()
  const { loaded, load, words, saveWord } = useLibrary()
  const answer = useStudy((s) => s.answer)
  const [chapters, setChapters] = useState<Chapter[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [round, setRound] = useState(0)
  const [at, setAt] = useState(0)
  const [result, setResult] = useState<QuestionResult | null>(null)
  const [right, setRight] = useState(0)
  const [missedNew, setMissedNew] = useState<Array<{ word: string; sentence: string }>>([])
  const [missedMine, setMissedMine] = useState(0)
  const [chosen, setChosen] = useState<Record<string, boolean>>({})
  const [adding, setAdding] = useState(false)
  const [added, setAdded] = useState(false)
  const started = useRef(Date.now())

  const doc: ReaderDoc | undefined = docs.find((d) => d.id === id)

  useEffect(() => {
    if (!docsLoaded) void loadDocs().catch(() => setFailed(true))
    if (!loaded) void load()
    void loadKnown().catch(() => {})
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!doc || chapters) return
    open(doc)
      .then((book) => setChapters(book.chapters))
      .catch(() => setFailed(true))
  }, [doc, chapters, open])

  const chapterAt = doc?.progress.chapter ?? 0
  const questions = useMemo<QuestQuestion[]>(() => {
    if (!chapters || !doc || !loaded) return []
    return buildQuest(questBlocks(chapters, chapterAt), words, { bookTitle: doc.title, known: new Set(known), lang: doc.lang, count: QUEST_SIZE })
  }, [chapters, doc, loaded, words.length, known.length, chapterAt, round]) // eslint-disable-line react-hooks/exhaustive-deps

  const question = questions[at]
  const done = questions.length > 0 && at >= questions.length

  function onResult(value: QuestionResult) {
    if (!question) return
    setResult(value)
    if (value.correct) setRight((n) => n + 1)
    // The reader's own words are real reviews: a miss brings the word back for review now.
    const mine = question.kind === 'meaning' ? question.word : question.saved
    if (mine && !viewer.isGuest) {
      void answer({ wordId: mine.id, mode: question.kind === 'meaning' ? 'choice' : 'cloze', grade: value.grade, correct: value.correct, durationMs: Math.min(600000, Date.now() - started.current) }).catch(() => {})
      if (!value.correct) setMissedMine((n) => n + 1)
    } else if (!value.correct && question.kind === 'gap') {
      setMissedNew((list) => [...list, { word: question.answer, sentence: question.sentence }])
      setChosen((c) => ({ ...c, [question.answer]: true }))
    }
  }

  function next() {
    setResult(null)
    started.current = Date.now()
    setAt((n) => n + 1)
  }

  function again() {
    setAt(0)
    setRight(0)
    setResult(null)
    setMissedNew([])
    setMissedMine(0)
    setChosen({})
    setAdded(false)
    setRound((n) => n + 1)
  }

  /** The new words missed, into the reader's words, each with its sentence from the book. */
  async function addMissed() {
    if (!doc) return
    setAdding(true)
    try {
      const target = readTarget(doc.lang)
      for (const item of missedNew.filter((m) => chosen[m.word])) {
        const lemma = doc.lang === 'de' ? item.word : item.word.toLowerCase()
        const tr = (await translate(lemma, target, doc.lang).catch(() => null)) ?? ''
        await saveWord({ lang: doc.lang, word: lemma, translation: tr, pronunciation: '', examples: bookExample(item.sentence, doc.title), explanation: '', category: doc.title.slice(0, 100) })
        countWord(doc)
      }
      setAdded(true)
      toast(t('quest.added'), 'ok')
    } catch {
      toast(t('errors.generic'), 'error')
    } finally {
      setAdding(false)
    }
  }

  const back = (
    <Link to={`/reader/${id}`} className="inline-flex items-center gap-1.5 self-start text-sm text-muted hover:text-fg">
      <ArrowLeft className="size-4" />
      {doc?.title ?? t('reader.title')}
    </Link>
  )

  if (failed || (docsLoaded && !doc)) {
    return (
      <div className="flex flex-col gap-4">
        {back}
        <Card className="py-10 text-center text-muted">{t('reader.openFailed')}</Card>
      </div>
    )
  }
  if (!chapters || !loaded) {
    return (
      <div className="grid min-h-60 place-items-center">
        <Loader2 className="size-8 animate-spin text-accent" />
      </div>
    )
  }
  if (!questions.length) {
    return (
      <div className="flex flex-col gap-4">
        {back}
        <Card className="py-10 text-center text-muted">{t('quest.tooShort')}</Card>
      </div>
    )
  }

  if (done) {
    const chosenCount = missedNew.filter((m) => chosen[m.word]).length
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
        {back}
        <Card glow className="flex flex-col items-center gap-4 py-8 text-center">
          {right === questions.length && <Confetti />}
          <span className="text-5xl" aria-hidden="true">
            <Emoji e={right === questions.length ? '🏆' : '🗺️'} />
          </span>
          <h1 className="font-display text-3xl font-semibold">{t('quest.result', { right, total: questions.length })}</h1>
          {missedMine > 0 && <p className="max-w-md text-sm text-muted">{t('quest.toReview', { count: missedMine })}</p>}
          {missedNew.length > 0 && !viewer.isGuest && (
            <div className="flex w-full max-w-md flex-col gap-3 text-left">
              <p className="text-sm font-semibold">{t('quest.newMissed')}</p>
              <ul className="flex flex-wrap gap-1.5">
                {missedNew.map((m) => (
                  <li key={m.word}>
                    <button
                      type="button"
                      aria-pressed={Boolean(chosen[m.word])}
                      disabled={added}
                      onClick={() => setChosen((c) => ({ ...c, [m.word]: !c[m.word] }))}
                      className={cx('inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm', chosen[m.word] ? 'border-accent bg-accent/12' : 'border-line bg-surface text-muted')}
                    >
                      {chosen[m.word] && <Check className="size-3.5" />}
                      {m.word}
                    </button>
                  </li>
                ))}
              </ul>
              <button type="button" className="btn btn-primary self-start" disabled={adding || added || chosenCount === 0} onClick={() => void addMissed()}>
                {adding ? <Loader2 className="size-4 animate-spin" /> : added ? <Check className="size-4" /> : <Plus className="size-4" />}
                {added ? t('quest.addedShort') : t('quest.add', { count: chosenCount })}
              </button>
            </div>
          )}
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" className="btn btn-secondary" onClick={again}>
              <RotateCcw className="size-4" />
              {t('quest.again')}
            </button>
            <Link to={`/reader/${id}`} className="btn btn-primary">
              <BookOpen className="size-4" />
              {t('quest.read')}
            </Link>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      {back}
      <div className="flex items-center gap-3">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/12 px-3 py-1 text-xs font-semibold text-accent">
          <Sparkles className="size-3.5" />
          {t('quest.badge')}
        </span>
        <ProgressBar value={at} max={questions.length} className="h-1.5 flex-1" />
        <span className="text-xs text-subtle tabular-nums">
          {at + 1}/{questions.length}
        </span>
      </div>
      <Card glow className="flex flex-col gap-4">
        {question!.kind === 'meaning' ? (
          <ChoiceQuestion
            key={`${round}-${at}`}
            label={t('quest.meaning')}
            prompt={question!.word.word}
            extra={<Sentence text={question!.sentence} mark={question!.word.word} />}
            options={question!.options}
            answer={question!.answer}
            onResult={onResult}
          />
        ) : (
          <ChoiceQuestion
            key={`${round}-${at}`}
            label={t('quest.gap')}
            prompt={
              <span className="block text-left text-xl leading-relaxed font-normal sm:text-2xl">
                {question!.before}
                <span className={cx('mx-0.5 inline-block min-w-16 border-b-2 px-1 text-center font-semibold', result ? (result.correct ? 'border-success text-success' : 'border-danger text-danger') : 'border-accent')}>
                  {result ? question!.answer : ' '}
                </span>
                {question!.after}
              </span>
            }
            options={question!.options}
            answer={question!.answer}
            onResult={onResult}
          />
        )}
        {result && (
          <button type="button" className="btn btn-primary self-end" onClick={next} autoFocus>
            {t('quest.next')}
            <ArrowRight className="size-4" />
          </button>
        )}
      </Card>
    </div>
  )
}

/** The book's sentence, with the asked word picked out. */
function Sentence({ text, mark }: { text: string; mark: string }) {
  const at = text.toLowerCase().indexOf(mark.toLowerCase())
  if (at < 0) return <p className="max-w-lg text-sm text-muted italic">{text}</p>
  return (
    <p className="max-w-lg text-sm text-muted italic">
      {text.slice(0, at)}
      <mark className="rounded bg-accent/20 px-0.5 text-fg not-italic">{text.slice(at, at + mark.length)}</mark>
      {text.slice(at + mark.length)}
    </p>
  )
}
