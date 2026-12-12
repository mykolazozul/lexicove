import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, BookOpen, Check, GraduationCap, Loader2, Plus, X } from '../components/icons'
import { SpeakButtons } from '../components/learn/parts'
import { Card } from '../components/ui'
import { cx } from '../lib/cx'
import { bookVocab, tidy, type VocabItem } from '../lib/reader/bookVocab'
import { bookExample } from '../lib/reader/entry'
import { quick, type Quick } from '../lib/reader/lookup'
import { baseForms } from '../lib/reader/text'
import { readTarget } from '../lib/target'
import { useViewer } from '../lib/viewer'
import { useLibrary } from '../stores/library'
import { useReader, type ReaderDoc } from '../stores/reader'
import { toast } from '../stores/toast'
import type { Chapter } from '../lib/reader/parse'

const SIZE = 25


/** The word inside its sentence, picked out. */
function highlight(sentence: string, word: string) {
  const at = sentence.toLowerCase().indexOf(word.toLowerCase().slice(0, Math.max(3, word.length - 2)))
  if (at < 0) return sentence
  const end = sentence.slice(at).search(/[^\p{L}'’]/u)
  const stop = end < 0 ? sentence.length : at + end
  return (
    <>
      {sentence.slice(0, at)}
      <mark className="rounded bg-accent/15 px-0.5 text-fg">{sentence.slice(at, stop)}</mark>
      {sentence.slice(stop)}
    </>
  )
}

/**
 * The book's words before reading (/vocab/:id): the 25 words that come most often in the chapters
 * ahead and that the reader doesn't know yet. Each can be marked as known (it won't come up again,
 * in the book's underlines either) or added to the words with its sentence from the book, and
 * then learnt straight away.
 */
export function BookVocabPage() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const viewer = useViewer()
  const { docs, loaded: docsLoaded, load: loadDocs, open, known, loadKnown, markKnown, countWord } = useReader()
  const { loaded, load, words, saveWord } = useLibrary()
  const [chapters, setChapters] = useState<Chapter[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [whole, setWhole] = useState(false)
  const [basic, setBasic] = useState(false)
  const [skipped, setSkipped] = useState<Set<string>>(new Set())
  const [dropped, setDropped] = useState<Set<string>>(new Set())
  const [found, setFound] = useState<Record<string, Quick | null>>({})
  const [adding, setAdding] = useState(false)
  const [added, setAdded] = useState<number | null>(null)

  const doc: ReaderDoc | undefined = docs.find((d) => d.id === id)

  useEffect(() => {
    if (!docsLoaded) void loadDocs().catch(() => setFailed(true))
    if (!loaded && !viewer.isGuest) void load()
    void loadKnown().catch(() => {})
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!doc || chapters) return
    open(doc)
      .then((book) => setChapters(book.chapters))
      .catch(() => setFailed(true))
  }, [doc, chapters, open])

  // Fixed once the words are in: adding them must not make the list jump to the next 25.
  const [list, setList] = useState<VocabItem[] | null>(null)
  const knownSet = useMemo(() => {
    const set = new Set(known.map((w) => w.toLowerCase()))
    for (const w of words) if (!w.word.includes(' ')) for (const f of baseForms(w.word)) set.add(f)
    return set
  }, [known, words])
  useEffect(() => {
    if (!chapters || !doc || (!loaded && !viewer.isGuest) || added !== null) return
    setList(bookVocab(chapters, { from: whole ? 0 : doc.progress.chapter ?? 0, known: knownSet, lang: doc.lang, limit: SIZE, basic }))
  }, [chapters, doc?.id, loaded, whole, basic]) // eslint-disable-line react-hooks/exhaustive-deps

  // Translations, four at a time, as the list shows.
  useEffect(() => {
    if (!list || !doc) return
    let cancelled = false
    const target = readTarget(doc.lang)
    const queue = list.filter((item) => !(item.word in found))
    const worker = async () => {
      for (let item = queue.shift(); item && !cancelled; item = queue.shift()) {
        const result = await quick(item.word, target, item.sentence, doc.lang).catch(() => null)
        // A "translation" of only dashes or dots is no translation.
        if (result) result.translation = tidy(result.translation, result.lemma || item.word)
        if (!cancelled) setFound((f) => ({ ...f, [item.word]: result }))
      }
    }
    void Promise.all([worker(), worker(), worker(), worker()])
    return () => {
      cancelled = true
    }
  }, [list]) // eslint-disable-line react-hooks/exhaustive-deps

  const shown = (list ?? []).filter((item) => !dropped.has(item.word))
  const chosen = shown.filter((item) => !skipped.has(item.word))

  async function know(item: VocabItem) {
    setDropped((d) => new Set(d).add(item.word))
    if (!viewer.isGuest) await markKnown(item.word).catch(() => {})
  }

  async function addAll() {
    if (!doc) return
    setAdding(true)
    let count = 0
    try {
      for (const item of chosen) {
        const info = found[item.word]
        const word = info?.lemma || item.word
        await saveWord({
          lang: doc.lang,
          word,
          translation: info?.translation ?? '',
          pronunciation: info?.pronunciation ?? '',
          examples: bookExample(item.sentence, doc.title),
          explanation: info?.meaning ?? '',
          category: doc.title.slice(0, 100),
        })
        countWord(doc)
        count++
      }
      setAdded(count)
      toast(t('vocab.added', { count }), 'ok')
    } catch {
      toast(t('errors.generic'), 'error')
      if (count) setAdded(count)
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
  if (!list || !doc) {
    return (
      <div className="grid min-h-60 place-items-center">
        <Loader2 className="size-8 animate-spin text-accent" />
      </div>
    )
  }

  if (added !== null) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
        {back}
        <Card glow className="flex flex-col items-center gap-4 py-10 text-center">
          <span className="bg-gradient-accent grid size-14 place-items-center rounded-full text-on-accent">
            <Check className="size-7" />
          </span>
          <h1 className="font-display text-2xl font-semibold">{t('vocab.doneTitle', { count: added })}</h1>
          <p className="max-w-md text-sm text-muted">{t('vocab.doneText')}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Link to="/learn/cards" className="btn btn-primary">
              <GraduationCap className="size-4" />
              {t('vocab.learnNow')}
            </Link>
            <Link to={`/reader/${id}`} className="btn btn-secondary">
              <BookOpen className="size-4" />
              {t('vocab.toBook')}
            </Link>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 pb-24">
      {back}
      <Card className="flex flex-col gap-3">
        <h1 className="font-display text-2xl font-semibold">{t('vocab.title')}</h1>
        <p className="text-sm text-muted">{t('vocab.subtitle', { title: doc.title })}</p>
        <div className="flex flex-wrap gap-1.5">
          {(doc.progress.chapter ?? 0) > 0 &&
            [false, true].map((value) => (
              <button
                key={String(value)}
                type="button"
                aria-pressed={whole === value}
                onClick={() => setWhole(value)}
                className={cx('rounded-full border px-3 py-1 text-sm', whole === value ? 'border-accent bg-accent/12 text-fg' : 'border-line bg-surface text-muted hover:text-fg')}
              >
                {t(value ? 'vocab.wholeBook' : 'vocab.ahead')}
              </button>
            ))}
          {doc.lang === 'en' && (
            <button
              type="button"
              aria-pressed={basic}
              onClick={() => setBasic((v) => !v)}
              className={cx('inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm', basic ? 'border-accent bg-accent/12 text-fg' : 'border-line bg-surface text-muted hover:text-fg')}
              title={t('vocab.basicHint')}
            >
              {basic && <Check className="size-3.5" />}
              {t('vocab.basic')}
            </button>
          )}
        </div>
      </Card>

      {shown.length === 0 ? (
        <Card className="py-10 text-center text-muted">{t('vocab.empty')}</Card>
      ) : (
        <ul className="flex flex-col gap-2">
          {shown.map((item) => {
            const info = found[item.word]
            const on = !skipped.has(item.word)
            return (
              <li key={item.word}>
                <Card className={cx('flex flex-col gap-2 p-4 transition-opacity sm:flex-row sm:items-start sm:gap-4', !on && 'opacity-55')}>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                      <span lang={doc.lang} className="font-display text-lg font-semibold">{info?.lemma || item.word}</span>
                      {info?.pronunciation && <span className="type-phonetic text-sm">{info.pronunciation}</span>}
                      <span className="rounded-full bg-surface px-2 py-0.5 text-xs text-muted" title={t('vocab.timesHint')}>
                        {t('vocab.times', { count: item.count })}
                      </span>
                    </div>
                    <p className="mt-0.5 text-sm font-medium">
                      {info === undefined ? <Loader2 className="inline size-3.5 animate-spin text-subtle" /> : info?.translation || <span className="text-subtle">{t('reader.noTranslation')}</span>}
                    </p>
                    <p lang={doc.lang} className="mt-1.5 text-sm text-muted">{highlight(item.sentence, item.word)}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <SpeakButtons text={info?.lemma || item.word} />
                    {!viewer.isGuest && (
                      <button
                        type="button"
                        aria-pressed={on}
                        onClick={() => setSkipped((s) => { const next = new Set(s); if (on) next.add(item.word); else next.delete(item.word); return next })}
                        className={cx('inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm', on ? 'border-accent bg-accent/12 text-fg' : 'border-line bg-surface text-muted')}
                      >
                        {on ? <Check className="size-4" /> : <Plus className="size-4" />}
                        {t('vocab.learn')}
                      </button>
                    )}
                    <button type="button" onClick={() => void know(item)} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-sm text-muted hover:text-fg" title={t('vocab.knowHint')}>
                      <X className="size-4" />
                      {t('vocab.know')}
                    </button>
                  </div>
                </Card>
              </li>
            )
          })}
        </ul>
      )}

      {!viewer.isGuest && shown.length > 0 && (
        <div className="sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] z-10 flex justify-center lg:bottom-4">
          <button type="button" className="btn btn-primary shadow-[var(--shadow-accent)]" disabled={adding || chosen.length === 0} onClick={() => void addAll()}>
            {adding ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
            {t('vocab.addAll', { count: chosen.length })}
          </button>
        </div>
      )}
    </div>
  )
}
