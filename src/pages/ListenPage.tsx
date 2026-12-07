import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronLeft, ChevronRight, Delete, Headphones, Loader2, Plus, RotateCcw, Snail, Volume2 } from '../components/icons'
import { Confetti } from '../components/Confetti'
import { Card, ProgressBar } from '../components/ui'
import { cx } from '../lib/cx'
import { translate } from '../lib/dictionary'
import { bookExample } from '../lib/reader/entry'
import {
  checkDictation,
  countSentences,
  textFrom,
  gapSentence,
  listenable,
  pickSentences,
  plain,
  scopeText,
  sentencesOf,
  vocabularyOf,
  whichVersions,
  worthSaving,
  type ListenMode,
  type ListenScope,
  type Marked,
} from '../lib/reader/listening'
import { speak, useSpeechReady } from '../lib/speech'
import { readTarget } from '../lib/target'
import { useViewer } from '../lib/viewer'
import { useLibrary } from '../stores/library'
import { useReader, type ReaderDoc } from '../stores/reader'
import { toast } from '../stores/toast'
import type { Chapter } from '../lib/reader/parse'
import { Comprehension } from '../components/listen/Comprehension'
import { Emoji } from '../components/Emoji'
import { ReadAloud } from '../components/listen/ReadAloud'
import { LangFlag } from '../components/LangFlag'
import { LANG_INFO } from '../lib/target'

const COUNT = 8
const MODES: ListenMode[] = ['dictation', 'gaps', 'which', 'order']
const NORMAL = 0.95
const SLOW = 0.7

type Item =
  | { mode: 'dictation'; sentence: string }
  | { mode: 'gaps'; sentence: string; gaps: ReturnType<typeof gapSentence> }
  | { mode: 'which'; sentence: string; options: string[] }
  | { mode: 'order'; sentence: string; tiles: Array<{ text: string; i: number }>; parts: string[] }

/** The words of a sentence for the order exercise, shuffled (never already in order). */
function orderTiles(sentence: string): { tiles: Array<{ text: string; i: number }>; parts: string[] } {
  const parts = sentence.split(/\s+/).filter(Boolean)
  let tiles = parts.map((text, i) => ({ text, i })).sort(() => Math.random() - 0.5)
  if (tiles.every((tile, i) => tile.i === i)) tiles = [...tiles.slice(1), tiles[0]!]
  return { tiles, parts }
}

/**
 * Listening on a book (/listen/:id): the page being read, a paragraph, the chapter, the whole
 * book, or a passage selected in the reader — heard sentence by sentence in the book's own
 * language, as a dictation, gaps to fill, "which one was said" or words to put in order. Words
 * missed can be added to the reader's words with the sentence they were heard in.
 */
export function ListenPage() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const location = useLocation()
  const selected = (location.state as { text?: string } | null)?.text?.trim() || ''
  const viewer = useViewer()
  const voice = useSpeechReady()
  const { docs, loaded: docsLoaded, load: loadDocs, open, countWord } = useReader()
  const { saveWord } = useLibrary()
  const [chapters, setChapters] = useState<Chapter[] | null>(null)
  const [failed, setFailed] = useState(false)
  const doc: ReaderDoc | undefined = docs.find((d) => d.id === id)

  const [scope, setScope] = useState<ListenScope>(selected ? 'text' : 'page')
  const [mode, setMode] = useState<ListenMode>('dictation')
  const [rate, setRate] = useState(NORMAL)
  const [at, setAt] = useState<{ chapter: number; block: number } | null>(null)
  const [items, setItems] = useState<Item[] | null>(null)
  const [index, setIndex] = useState(0)
  const [scores, setScores] = useState<number[]>([])
  const [missed, setMissed] = useState<Array<{ word: string; sentence: string }>>([])
  const [chosen, setChosen] = useState<Record<string, boolean>>({})
  const [adding, setAdding] = useState(false)
  /** The missed words already added (they can't be added twice). */
  const [added, setAdded] = useState<string[]>([])

  useEffect(() => {
    if (!docsLoaded) void loadDocs().catch(() => setFailed(true))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!doc || chapters) return
    setAt({ chapter: doc.progress.chapter ?? 0, block: doc.progress.block ?? 0 })
    open(doc)
      .then((book) => setChapters(book.chapters))
      .catch(() => setFailed(true))
  }, [doc, chapters, open])

  const texts = useMemo(() => {
    if (scope === 'text') return [selected]
    if (!chapters || !at) return []
    return scopeText(chapters, scope, at)
  }, [scope, selected, chapters, at])
  const sentences = useMemo(() => pickSentences(texts, COUNT), [texts])
  /** All the sentences there are to hear in the chosen part (a few of them are picked). */
  const inScope = useMemo(() => countSentences(texts), [texts])
  /** The book from the reader's spot on, for reading it aloud. */
  const aloud = useMemo(() => (chapters && at && scope !== 'text' ? textFrom(chapters, at) : selected ? [{ text: selected, chapter: 0, block: 0 }] : []), [chapters, at, scope, selected])

  /** The paragraphs one can step through for the "paragraph" scope. */
  function stepParagraph(by: 1 | -1) {
    if (!chapters || !at) return
    const blocks = chapters[at.chapter]?.blocks ?? []
    // From the paragraph shown now (which may sit after the spot), to the next one with a sentence to hear.
    const shownAt = blocks.findIndex((b, i) => i >= at.block && b.kind === 'p' && sentencesOf(b.text).some(listenable))
    for (let i = (shownAt < 0 ? at.block : shownAt) + by; i >= 0 && i < blocks.length; i += by) {
      const block = blocks[i]!
      if (block.kind === 'p' && sentencesOf(block.text).some(listenable)) {
        setAt({ chapter: at.chapter, block: i })
        return
      }
    }
  }

  function start() {
    // Near-twins come from the whole book's words, not just the few sentences heard.
    const vocabulary = vocabularyOf(chapters ? [...scopeText(chapters, 'book', { chapter: 0, block: 0 }), ...texts] : texts)
    if (mode === 'which') {
      // Only sentences that have a fair near-twin; more are looked at to find enough of them.
      const which: Item[] = []
      for (const sentence of pickSentences(texts, COUNT * 4)) {
        const versions = whichVersions(sentence, vocabulary, Math.random)
        if (versions) which.push({ mode: 'which', sentence, options: versions.options })
        if (which.length === COUNT) break
      }
      if (which.length) return begin(which)
    }
    const list: Item[] = sentences.map((sentence) => {
      if (mode === 'gaps') return { mode, sentence, gaps: gapSentence(sentence, sentence.split(/\s+/).length > 10 ? 3 : 2) }
      if (mode === 'which') {
        const versions = whichVersions(sentence, vocabulary, Math.random)
        // No fair twin for this one: write it down instead.
        return versions ? { mode, sentence, options: versions.options } : { mode: 'dictation', sentence }
      }
      if (mode === 'order') return { mode, sentence, ...orderTiles(sentence) }
      return { mode: 'dictation', sentence }
    })
    begin(list)
  }

  function begin(list: Item[]) {
    setItems(list)
    setIndex(0)
    setScores([])
    setMissed([])
    setChosen({})
    setAdded([])
    if (list[0] && doc) speak(list[0].sentence, { rate, lang: doc.lang })
  }

  function onDone(score: number, missedWords: string[]) {
    const item = items?.[index]
    if (!item) return
    setScores((list) => [...list, score])
    if (missedWords.length) {
      const fresh = missedWords.filter(worthSaving).map((word) => ({ word, sentence: item.sentence }))
      setMissed((list) => [...list, ...fresh.filter((f) => !list.some((m) => plain(m.word) === plain(f.word)))])
    }
  }

  function next() {
    const following = items?.[index + 1]
    setIndex((n) => n + 1)
    if (following && doc) speak(following.sentence, { rate, lang: doc.lang })
  }

  async function addMissed() {
    if (!doc) return
    setAdding(true)
    try {
      const target = readTarget(doc.lang)
      const now: string[] = []
      for (const item of missed.filter((m) => chosen[m.word] && !added.includes(m.word))) {
        const lemma = doc.lang === 'de' ? item.word : item.word.toLowerCase()
        const tr = (await translate(lemma, target, doc.lang).catch(() => null)) ?? ''
        await saveWord({ lang: doc.lang, word: lemma, translation: tr, pronunciation: '', examples: bookExample(item.sentence, doc.title), explanation: '', category: doc.title.slice(0, 100) })
        countWord(doc)
        now.push(item.word)
      }
      setAdded((list) => [...list, ...now])
      setChosen({})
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
  if (!doc || (!chapters && scope !== 'text')) {
    return (
      <div className="grid min-h-60 place-items-center">
        <Loader2 className="size-8 animate-spin text-accent" />
      </div>
    )
  }

  // ---------- The result ----------
  if (items && index >= items.length) {
    const total = scores.reduce((a, b) => a + b, 0)
    const percent = Math.round((total / Math.max(1, items.length)) * 100)
    const chosenCount = missed.filter((m) => chosen[m.word] && !added.includes(m.word)).length
    const open = missed.filter((m) => !added.includes(m.word))
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
        {back}
        <Card glow className="flex flex-col items-center gap-4 py-8 text-center">
          {percent >= 90 && <Confetti />}
          <span className="text-5xl" aria-hidden="true">
            <Emoji e={percent >= 90 ? '🏆' : percent >= 60 ? '🎧' : '👂'} />
          </span>
          <h1 className="font-display text-3xl font-semibold">{t('listen.result', { percent })}</h1>
          <p className="text-sm text-muted">{t(`listen.verdict.${percent >= 90 ? 'great' : percent >= 60 ? 'good' : 'more'}`)}</p>
          {missed.length > 0 && !viewer.isGuest && (
            <div className="flex w-full max-w-md flex-col gap-3 text-left">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <p className="flex-1 text-sm font-semibold">{t('listen.missedWords')}</p>
                {open.length > 1 && (
                  <span className="flex gap-2 text-xs font-semibold">
                    <button type="button" className="text-accent hover:underline" onClick={() => setChosen(Object.fromEntries(open.map((m) => [m.word, true])))}>
                      {t('listen.pickAll')}
                    </button>
                    <button type="button" className="text-muted hover:text-fg" onClick={() => setChosen({})}>
                      {t('listen.pickNone')}
                    </button>
                  </span>
                )}
              </div>
              <p className="-mt-2 text-xs text-subtle">{t('listen.pickHint')}</p>
              <ul className="flex flex-wrap gap-1.5">
                {missed.map((m) => {
                  const done = added.includes(m.word)
                  const on = Boolean(chosen[m.word]) && !done
                  return (
                    <li key={m.word}>
                      <button
                        type="button"
                        aria-pressed={on}
                        disabled={done || adding}
                        onClick={() => setChosen((c) => ({ ...c, [m.word]: !c[m.word] }))}
                        className={cx(
                          'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition-colors',
                          done ? 'border-success/40 bg-success/10 text-success' : on ? 'border-accent bg-accent/15 text-fg' : 'border-line bg-surface text-muted hover:border-accent/50 hover:text-fg',
                        )}
                      >
                        {done ? <Check className="size-3.5" /> : on ? <Check className="size-3.5" /> : <Plus className="size-3.5" />}
                        <span lang={doc.lang}>{m.word}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
              {open.length > 0 && (
                <button type="button" className="btn btn-primary self-start" disabled={adding || chosenCount === 0} onClick={() => void addMissed()}>
                  {adding ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
                  {t('quest.add', { count: chosenCount })}
                </button>
              )}
              {added.length > 0 && <p className="text-xs text-success">{t('listen.addedCount', { count: added.length })}</p>}
            </div>
          )}
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" className="btn btn-secondary" onClick={() => setItems(null)}>
              <RotateCcw className="size-4" />
              {t('listen.again')}
            </button>
            <Link to={`/reader/${id}`} className="btn btn-primary">
              <BookOpen className="size-4" />
              {t('quest.read')}
            </Link>
          </div>
        </Card>
        {/* Did the meaning come through, beyond the words? Gemini's three questions. */}
        {!viewer.isGuest && <Comprehension sentences={items.map((i) => i.sentence)} lang={doc.lang} />}
      </div>
    )
  }

  // ---------- An exercise ----------
  if (items) {
    const item = items[index]!
    const play = (speed = rate) => speak(item.sentence, { rate: speed, lang: doc.lang })
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
        {back}
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/12 px-3 py-1 text-xs font-semibold text-accent">
            <Headphones className="size-3.5" />
            {t(`listen.modes.${item.mode}.name`)}
          </span>
          <ProgressBar value={index} max={items.length} className="h-1.5 flex-1" />
          <span className="text-xs text-subtle tabular-nums">
            {index + 1}/{items.length}
          </span>
        </div>
        <Card glow className="flex flex-col gap-5">
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => play()}
              aria-label={t('listen.play')}
              className="grid size-16 place-items-center rounded-full bg-accent text-on-accent shadow-[var(--shadow-accent)] transition-transform hover:scale-105 active:scale-95"
            >
              <Volume2 className="size-7" />
            </button>
            <SlowMenu onPlay={play} />
          </div>
          <p className="text-center text-sm text-muted">{t(`listen.modes.${item.mode}.task`)}</p>
          {item.mode === 'dictation' && <Dictation key={index} item={item} lang={doc.lang} onDone={onDone} onNext={next} />}
          {item.mode === 'gaps' && <Gaps key={index} item={item} lang={doc.lang} onDone={onDone} onNext={next} />}
          {item.mode === 'which' && <Which key={index} item={item} lang={doc.lang} onDone={onDone} onNext={next} />}
          {item.mode === 'order' && <Order key={index} item={item} lang={doc.lang} onDone={onDone} onNext={next} />}
        </Card>
      </div>
    )
  }

  // ---------- Setting it up ----------
  const scopes: ListenScope[] = [...(selected ? (['text'] as const) : []), 'page', 'paragraph', 'chapter', 'book']
  // What will be heard: the picked sentences themselves, so each choice shows its own.
  const preview = sentences.join(' ')
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      {back}
      <div>
        <h1 className="flex items-center gap-2 font-display text-2xl font-semibold">
          <Headphones className="size-6 text-accent" />
          {t('listen.title')}
        </h1>
        <p className="mt-1 text-sm text-muted">{t('listen.subtitle')}</p>
      </div>
      {!voice && <p className="rounded-control border border-coin/50 bg-coin/15 px-3 py-2 text-sm">{t('listen.noVoice')}</p>}
      {voice && aloud.length > 0 && (
        <Card glow className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <h2 className="flex-1 font-display text-lg font-semibold">{t('listen.aloud.title')}</h2>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-xs font-semibold text-muted">
              <LangFlag lang={doc.lang} className="h-3.5 w-5" />
              {LANG_INFO[doc.lang].name}
            </span>
          </div>
          <p className="-mt-1 text-sm text-muted">{t('listen.aloud.text')}</p>
          <ReadAloud paragraphs={aloud} lang={doc.lang} />
        </Card>
      )}
      <Card className="flex flex-col gap-5">
        <div>
          <p className="mb-2 text-xs font-semibold tracking-wide text-subtle uppercase">{t('listen.what')}</p>
          <div role="radiogroup" aria-label={t('listen.what')} className="flex flex-wrap gap-1.5">
            {scopes.map((value) => (
              <Chip key={value} on={scope === value} onClick={() => setScope(value)}>
                {t(`listen.scopes.${value}`)}
              </Chip>
            ))}
          </div>
          <div className="mt-3 flex items-start gap-2">
            {scope === 'paragraph' && (
              <button type="button" className="btn btn-ghost size-9 shrink-0 p-0" onClick={() => stepParagraph(-1)} aria-label={t('listen.prevParagraph')}>
                <ChevronLeft className="size-4" />
              </button>
            )}
            <p lang={doc.lang} className="line-clamp-4 min-w-0 flex-1 rounded-control bg-surface px-3 py-2 text-sm text-muted italic">
              {preview || t('listen.nothing')}
            </p>
            {scope === 'paragraph' && (
              <button type="button" className="btn btn-ghost size-9 shrink-0 p-0" onClick={() => stepParagraph(1)} aria-label={t('listen.nextParagraph')}>
                <ChevronRight className="size-4" />
              </button>
            )}
          </div>
          <p className="mt-1.5 text-xs text-subtle">{inScope > sentences.length ? t('listen.picked', { count: sentences.length, total: inScope }) : t('listen.sentences', { count: sentences.length })}</p>
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold tracking-wide text-subtle uppercase">{t('listen.how')}</p>
          <div role="radiogroup" aria-label={t('listen.how')} className="grid gap-2 sm:grid-cols-2">
            {MODES.map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={mode === value}
                onClick={() => setMode(value)}
                className={cx('rounded-control border px-3 py-2.5 text-left transition-colors', mode === value ? 'border-accent bg-accent/10 ring-2 ring-accent/20' : 'border-line bg-surface hover:border-accent/50')}
              >
                <span className="block text-sm font-semibold">{t(`listen.modes.${value}.name`)}</span>
                <span className="block text-xs text-muted">{t(`listen.modes.${value}.short`)}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold tracking-wide text-subtle uppercase">{t('listen.speed')}</p>
          <div role="radiogroup" aria-label={t('listen.speed')} className="flex flex-wrap gap-1.5">
            <Chip on={rate === SLOW} onClick={() => setRate(SLOW)}>
              {t('listen.slower')}
            </Chip>
            <Chip on={rate === NORMAL} onClick={() => setRate(NORMAL)}>
              {t('listen.normal')}
            </Chip>
          </div>
        </div>

        <button type="button" className="btn btn-primary h-12" disabled={sentences.length === 0 || !voice} onClick={start}>
          <Headphones className="size-5" />
          {t('listen.start')}
        </button>
      </Card>
    </div>
  )
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={cx('min-h-9 rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors', on ? 'border-accent bg-accent/12 text-fg ring-2 ring-accent/20' : 'border-line bg-surface text-muted hover:text-fg')}
    >
      {children}
    </button>
  )
}

type StepProps<M extends Item['mode']> = {
  item: Extract<Item, { mode: M }>
  lang: string
  /** The sentence's score (0 to 1) and the words missed in it. */
  onDone: (score: number, missed: string[]) => void
  onNext: () => void
}

function NextButton({ onNext }: { onNext: () => void }) {
  const { t } = useTranslation()
  return (
    <button type="button" className="btn btn-primary self-end" onClick={onNext} autoFocus>
      {t('quest.next')}
      <ArrowRight className="size-4" />
    </button>
  )
}

/** The words of a checked dictation: right ones plain, wrong ones crossed with what was meant. */
function MarkedLine({ words, lang }: { words: Marked[]; lang: string }) {
  const { t } = useTranslation()
  return (
    <p lang={lang} className="text-center text-lg leading-relaxed">
      {words.map((w, i) => (
        <span key={i} className="mx-0.5 inline-block">
          {w.status === 'ok' ? (
            <span className="text-success">{w.word}</span>
          ) : w.status === 'accent' ? (
            <span className="text-coin" title={t('listen.accent')}>
              {w.word}
            </span>
          ) : w.status === 'wrong' ? (
            <span>
              <s className="text-danger/80">{w.typed}</s> <span className="font-semibold text-danger">{w.word}</span>
            </span>
          ) : (
            <span className="rounded bg-danger/15 px-1 font-semibold text-danger" title={t('listen.missing')}>
              {w.word}
            </span>
          )}
        </span>
      ))}
    </p>
  )
}

function Dictation({ item, lang, onDone, onNext }: StepProps<'dictation'>) {
  const { t } = useTranslation()
  const [typed, setTyped] = useState('')
  const [result, setResult] = useState<ReturnType<typeof checkDictation> | null>(null)
  function check() {
    if (result || !typed.trim()) return
    const checked = checkDictation(item.sentence, typed)
    setResult(checked)
    onDone(checked.right / Math.max(1, checked.words.length), checked.words.filter((w) => w.status === 'wrong' || w.status === 'missing').map((w) => w.word))
  }
  return (
    <>
      <textarea
        lang={lang}
        className="input min-h-24 w-full resize-y text-lg"
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            check()
          }
        }}
        readOnly={Boolean(result)}
        placeholder={t('listen.typeHere')}
        autoFocus
        autoCapitalize="off"
        autoComplete="off"
        spellCheck={false}
      />
      {result ? (
        <>
          <MarkedLine words={result.words} lang={lang} />
          {result.extra.length > 0 && <p className="text-center text-xs text-subtle">{t('listen.extra', { words: result.extra.join(', ') })}</p>}
          <p className="text-center text-sm font-semibold">{t('listen.wordsRight', { right: result.right, total: result.words.length })}</p>
          <NextButton onNext={onNext} />
        </>
      ) : (
        <button type="button" className="btn btn-primary self-end" disabled={!typed.trim()} onClick={check}>
          <Check className="size-4" />
          {t('games.check')}
        </button>
      )}
    </>
  )
}

function Gaps({ item, lang, onDone, onNext }: StepProps<'gaps'>) {
  const { t } = useTranslation()
  const [values, setValues] = useState<string[]>(() => item.gaps.answers.map(() => ''))
  const [checked, setChecked] = useState(false)
  const first = useRef<HTMLInputElement>(null)
  useEffect(() => first.current?.focus(), [])
  const ok = (i: number) => plain(values[i] ?? '') === plain(item.gaps.answers[i]!)
  function check() {
    if (checked) return
    setChecked(true)
    const right = item.gaps.answers.filter((_, i) => ok(i)).length
    onDone(right / item.gaps.answers.length, item.gaps.answers.filter((_, i) => !ok(i)))
  }
  return (
    <>
      <p lang={lang} className="text-center text-xl leading-loose">
        {item.gaps.parts.map((part, i) =>
          part.gap ? (
            <input
              key={i}
              ref={part.index === 0 ? first : undefined}
              aria-label={t('listen.gap', { n: part.index + 1 })}
              value={checked && !ok(part.index) ? part.text : values[part.index]}
              readOnly={checked}
              onChange={(e) => setValues((list) => list.map((v, j) => (j === part.index ? e.target.value : v)))}
              onKeyDown={(e) => e.key === 'Enter' && check()}
              autoCapitalize="off"
              autoComplete="off"
              spellCheck={false}
              size={Math.max(4, part.text.length)}
              className={cx(
                'mx-1 inline-block rounded-md border-b-2 bg-surface px-1.5 text-center font-semibold outline-none focus:border-accent',
                checked ? (ok(part.index) ? 'border-success text-success' : 'border-danger text-danger') : 'border-line',
              )}
            />
          ) : (
            <span key={i}>{part.text}</span>
          ),
        )}
      </p>
      {checked && item.gaps.answers.some((_, i) => !ok(i)) && (
        <p className="text-center text-xs text-subtle">
          {t('listen.youWrote', { words: values.filter((v, i) => !ok(i) && v.trim()).join(', ') || '—' })}
        </p>
      )}
      {checked ? (
        <NextButton onNext={onNext} />
      ) : (
        <button type="button" className="btn btn-primary self-end" onClick={check}>
          <Check className="size-4" />
          {t('games.check')}
        </button>
      )}
    </>
  )
}

function Which({ item, lang, onDone, onNext }: StepProps<'which'>) {
  const [picked, setPicked] = useState<string | null>(null)
  // The word that tells them apart is marked: listen for it.
  const marks = useMemo(() => differing(item.options), [item.options])
  function pick(option: string) {
    if (picked) return
    setPicked(option)
    if (option === item.sentence) onDone(1, [])
    else {
      // The word that told them apart.
      const said = item.sentence.split(/\s+/)
      const other = option.split(/\s+/)
      onDone(0, said.filter((w, i) => w !== other[i]).map((w) => w.replace(/[^\p{L}'’-]/gu, '')))
    }
  }
  return (
    <>
      <div className="flex flex-col gap-2">
        {item.options.map((option, i) => (
          <button
            key={i}
            type="button"
            lang={lang}
            disabled={picked !== null}
            onClick={() => pick(option)}
            className={cx(
              'rounded-control border px-4 py-3 text-left text-base transition-colors',
              picked && option === item.sentence ? 'is-right' : picked === option ? 'is-wrong' : 'border-line bg-surface hover:border-accent/60',
            )}
          >
            {option.split(/\s+/).map((word, w) => (
              <Fragment key={w}>
                {w > 0 && ' '}
                {marks.has(w) ? <mark className="rounded bg-accent/20 px-0.5 font-semibold text-fg underline decoration-accent decoration-2 underline-offset-4">{word}</mark> : word}
              </Fragment>
            ))}
          </button>
        ))}
      </div>
      {picked && <NextButton onNext={onNext} />}
    </>
  )
}

function Order({ item, lang, onDone, onNext }: StepProps<'order'>) {
  const { t } = useTranslation()
  const [chosen, setChosen] = useState<number[]>([])
  const [right, setRight] = useState<boolean | null>(null)
  function tap(i: number) {
    if (right !== null || chosen.includes(i)) return
    const list = [...chosen, i]
    setChosen(list)
    if (list.length < item.tiles.length) return
    const ok = list.map((k) => item.tiles[k]!.text).join(' ') === item.parts.join(' ')
    setRight(ok)
    onDone(ok ? 1 : 0, [])
  }
  return (
    <>
      <p lang={lang} className={cx('min-h-14 rounded-control border border-dashed border-line px-4 py-3 text-center text-lg', right === true && 'is-right border-solid', right === false && 'is-wrong border-solid')}>
        {right === false ? item.sentence : chosen.map((k) => item.tiles[k]!.text).join(' ') || <span className="text-subtle">…</span>}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        {item.tiles.map((tile, i) => (
          <button
            key={i}
            type="button"
            lang={lang}
            disabled={chosen.includes(i) || right !== null}
            onClick={() => tap(i)}
            className={cx('rounded-control border px-3 py-1.5 font-semibold', chosen.includes(i) ? 'border-line bg-surface opacity-30' : 'border-line bg-elevated hover:border-accent/60')}
          >
            {tile.text}
          </button>
        ))}
      </div>
      {right === null ? (
        <button type="button" className="btn btn-ghost h-9 self-center px-3 text-sm" onClick={() => setChosen((list) => list.slice(0, -1))} disabled={chosen.length === 0}>
          <Delete className="size-4" />
          {t('games.sentence.undo')}
        </button>
      ) : (
        <NextButton onNext={onNext} />
      )}
    </>
  )
}

/** "Slowly", with the speed to pick: shown on hover with a mouse, on a tap on a phone. */
function SlowMenu({ onPlay }: { onPlay: (rate: number) => void }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const speeds = [0.8, 0.5, 0.3]
  return (
    <div className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="btn btn-ghost h-10 px-3 text-sm" title={t('listen.slowHint')}>
        <Snail className="size-4" />
        {t('listen.slow')}
      </button>
      {open && (
        <div role="menu" className="absolute top-full left-1/2 z-20 flex -translate-x-1/2 gap-1 rounded-full border border-line bg-elevated p-1 shadow-[var(--shadow-card)]">
          {speeds.map((speed) => (
            <button
              key={speed}
              type="button"
              role="menuitem"
              onClick={() => {
                onPlay(speed)
                setOpen(false)
              }}
              className="rounded-full px-3 py-1.5 text-sm font-semibold tabular-nums hover:bg-accent/15 hover:text-accent"
            >
              {speed}×
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** Where the versions differ: the word positions not the same in all of them. */
function differing(options: readonly string[]): Set<number> {
  const split = options.map((o) => o.split(/\s+/))
  const at = new Set<number>()
  const longest = Math.max(...split.map((w) => w.length))
  for (let i = 0; i < longest; i++) if (new Set(split.map((w) => w[i] ?? '')).size > 1) at.add(i)
  return at
}
