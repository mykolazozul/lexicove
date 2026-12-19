import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { motion } from 'motion/react'
import { ArrowLeft, ArrowRight, BookMarked, Check, ChevronDown, Clock, Headphones, Loader2, PenLine, Plus, Sparkles, Share, Trash2, Volume2, X } from '../icons'
import { confirmDialog } from '../Confirm'
import { Checkbox } from '../ui'
import { normalize, translate } from '../../lib/dictionary'
import { countAdded, requestSync } from '../../lib/focusSync'
import { momentLink } from '../../lib/videos'
import { createShare } from '../../lib/reader/share'
import { shareLink } from '../ShareSheet'
import { bookExample, clipSentence, joinExplanation, joinTranslations, tidyPronunciation } from '../../lib/reader/entry'
import { articleGloss, quick, realExamples, smart, translateSentence, type Example, type Quick, type SmartAnswer } from '../../lib/reader/lookup'
import { moreAbout, type MoreAboutWord } from '../../lib/reader/more'
import { baseForms } from '../../lib/reader/text'
import { canSpeak, speak } from '../../lib/speech'
import { useLibrary, type Word } from '../../stores/library'
import { useReader, type ReaderDoc } from '../../stores/reader'
import { useSettings } from '../../stores/settings'
import { translationTarget } from '../../lib/locale'
import { toast } from '../../stores/toast'
import { readTarget, type TargetLang } from '../../lib/target'
import { Emoji } from '../Emoji'
import { cefrOf } from '../../lib/wordLevels'
import { DEMO_ID } from '../../lib/reader/demo'

/**
 * What was tapped or selected: a word (proper when it looks like a name), a phrase, or a whole
 * passage (more than six words) that is only translated.
 */
/** `at`: where in the book (chapter and paragraph), for a link to it. */
export type Tapped = { word: string; sentence: string; page?: string; proper?: boolean; passage?: boolean; phrase?: string; at?: { chapter: number; block: number } }

/** A word (or phrase) of the user's table that is this one in another form, if any. */
export function findTwin(words: readonly Word[], forms: string[]): Word | undefined {
  const wanted = new Set(forms.map(normalize))
  return words.find((w) => wanted.has(normalize(w.word)) || baseForms(w.word).some((f) => wanted.has(f)))
}

const EASE = [0.22, 1, 0.36, 1] as const
const wide = () => window.matchMedia('(min-width: 1024px)').matches

/**
 * What a tapped word means here. On a phone it is a sheet from the bottom, as tall as it needs
 * (pull it up for the whole screen, down to close; swipe sideways for the next word); on a big
 * screen a panel on the side.
 *
 * It shows the translation (✨ when the AI read the sentence), the meaning, the book's own
 * sentence and examples; "More" opens synonyms, antonyms, the word's family and voices. The
 * translation, the category and the examples that go to the table can be changed before
 * adding; "I know it" and "Later" keep a word out of the table.
 */
export function WordSheet({
  doc,
  video,
  tapped,
  onClose,
  onStep,
  onLookup,
}: {
  /** The book the word is in, or none when it comes from a video (`video`). */
  doc?: ReaderDoc
  /** A video the word was heard in: its title, and the moment, kept in the example as a link. */
  video?: { id: string; title: string; at: number }
  tapped: Tapped
  onClose: () => void
  /** The next or previous word of the sentence worth a look, when there is one. */
  onStep: { prev: (() => void) | null; next: (() => void) | null }
  /** Look up another word (a synonym, one of the family). */
  onLookup: (word: string) => void
}) {
  const { t } = useTranslation()
  const locale = useSettings((s) => s.locale)
  const translateTo = useSettings((s) => s.translateTo)
  // The text's own language (a Spanish book, German subtitles); English for videos in focus mode.
  const lang: TargetLang = doc?.lang ?? 'en'
  const usual = translationTarget(locale, translateTo)
  const target = lang === 'en' ? usual : readTarget(lang)
  const { words, saveWord, deleteWord } = useLibrary()
  const { countWord, markKnown, putLater } = useReader()
  const [fast, setFast] = useState<Quick | null>(null)
  const [ai, setAi] = useState<SmartAnswer | 'loading'>('loading')
  const [real, setReal] = useState<Example[] | null>(null)
  const [sentenceTr, setSentenceTr] = useState<string | null>(null)
  const [busy, setBusy] = useState<'add' | 'example' | 'sentence' | 'later' | 'meaning' | null>(null)
  const [done, setDone] = useState<'added' | 'example' | 'later' | null>(null)
  // A name stays as written ("Spencer"), and its dictionary sense (a coat) only on request.
  const [asWritten, setAsWritten] = useState(Boolean(tapped.proper))
  const [showMeaning, setShowMeaning] = useState(!tapped.proper)
  const [translationEdit, setTranslationEdit] = useState<string | null>(null)
  const where = video?.title ?? doc?.title ?? ''
  const [category, setCategory] = useState(where.slice(0, 100))
  const [picked, setPicked] = useState<Record<string, boolean>>({})
  const [more, setMore] = useState<MoreAboutWord | 'loading' | null>(null)
  const [meaningTr, setMeaningTr] = useState<string | null>(null)
  const [full, setFull] = useState(false)
  const [natural, setNatural] = useState(0)
  const [drag, setDrag] = useState(0)
  const top = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const bottom = useRef<HTMLElement>(null)

  function lookUp() {
    let live = true
    setAi('loading')
    void smart(tapped.word, tapped.sentence, target, lang)
      .then((a) => live && setAi(a))
      .catch(() => live && setAi({ state: 'failed' }))
    return () => {
      live = false
    }
  }

  useEffect(() => {
    let live = true
    setFast(null)
    setReal(null)
    setSentenceTr(null)
    setDone(null)
    setTranslationEdit(null)
    setMore(null)
    setMeaningTr(null)
    setPicked({})
    void quick(tapped.word, target, tapped.sentence, lang)
      .then((q) => live && setFast(q))
      .catch(() => live && setFast({ lemma: tapped.word.toLowerCase(), pronunciation: '', meaning: '', example: '', translation: '' }))
    void realExamples(tapped.word.includes(' ') || lang !== 'en' ? tapped.word : (baseForms(tapped.word)[1] ?? tapped.word), target, lang)
      .then((e) => live && setReal(e))
      .catch(() => live && setReal([]))
    const stop = lookUp()
    return () => {
      live = false
      stop()
    }
  }, [tapped.word, tapped.sentence, target, lang]) // eslint-disable-line react-hooks/exhaustive-deps

  const smartResult = ai !== 'loading' && ai.state === 'ok' ? ai.result : null
  const lemma = smartResult?.lemma || fast?.lemma || tapped.word.toLowerCase()
  const headword = asWritten ? tapped.word : lemma
  const twin = useMemo(() => findTwin(words, [tapped.word, lemma, ...baseForms(tapped.word)]), [words, tapped.word, lemma])
  // An article keeps its real meaning, whatever the AI or the dictionary make of it.
  const found = articleGloss(tapped.word, target, lang) || smartResult?.translation || fast?.translation || ''
  const translation = translationEdit ?? found
  const meaning = smartResult?.meaning || fast?.meaning || ''
  const source = video
    ? `▶ ${video.title} · ${momentLink(video.id, video.at)}`
    : `📖 ${where}${tapped.page ? `, ${t('reader.page', { page: tapped.page })}` : ''}`
  // One clean sentence from the book (not the whole passage), its translation when it was asked
  // for, and the source in brackets, so it can't be taken for a translation (src/lib/reader/entry.ts).
  const bookSentence = clipSentence(tapped.sentence, tapped.word)
  const wholeSentence = bookSentence === tapped.sentence.replace(/\s+/g, ' ').trim()
  const bookLine = bookExample(bookSentence, source, wholeSentence ? sentenceTr : null)
  const alreadyThere = twin ? twin.examples.includes(bookSentence) : false

  // Examples that can go to the table: the book's sentence and the first AI one, unless changed.
  const examples: Array<{ key: string; en: string; tr: string; tag?: string }> = [
    ...(smartResult?.examples ?? []).map((e) => ({ key: `ai:${e.en}`, ...e })),
    ...(!smartResult && fast?.example ? [{ key: `dict:${fast.example}`, en: fast.example, tr: '' }] : []),
    ...(real ?? []).map((e) => ({ key: `tatoeba:${e.en}`, ...e, tag: 'Tatoeba' })),
  ]
  // A word opened from "More" has no sentence of the book.
  const inBook = Boolean(tapped.sentence)
  const isPicked = (key: string, index: number) => (key === 'book' ? inBook && (picked.book ?? true) : (picked[key] ?? index === 0))
  // The book's title first, then the table's own categories; ones that differ only in case or
  // punctuation ("Who Moved My Cheese" and "Who Moved My Cheese?") are shown once.
  const categories = useMemo(() => {
    const seen = new Set<string>()
    const key = (c: string) => c.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
    return [where.slice(0, 100), ...words.map((w) => w.category).filter(Boolean)]
      .filter((c) => !seen.has(key(c)) && Boolean(seen.add(key(c))))
      .slice(0, 6)
  }, [words, where])

  // How tall the sheet is on a phone: what it holds, at most 62 % of the screen (all of it when pulled up).
  useLayoutEffect(() => {
    const measure = () => setNatural((top.current?.offsetHeight ?? 0) + (inner.current?.offsetHeight ?? 0) + (bottom.current?.offsetHeight ?? 0) + 8)
    measure()
    const observer = new ResizeObserver(measure)
    if (inner.current) observer.observe(inner.current)
    return () => observer.disconnect()
  }, [])
  const height = wide() ? undefined : Math.round(full ? window.innerHeight * 0.92 : Math.min(natural || window.innerHeight * 0.5, window.innerHeight * 0.62))

  // Pull the handle: up for the whole screen, down to close (or back from the whole screen),
  // sideways for the next or previous word.
  function onHandle(event: ReactPointerEvent) {
    if (wide()) return
    const from = { x: event.clientX, y: event.clientY }
    const handle = event.currentTarget as HTMLElement
    handle.setPointerCapture(event.pointerId)
    const move = (e: PointerEvent) => setDrag(Math.max(-80, e.clientY - from.y))
    const up = (e: PointerEvent) => {
      handle.removeEventListener('pointermove', move)
      handle.removeEventListener('pointerup', up)
      handle.removeEventListener('pointercancel', up)
      const dy = e.clientY - from.y
      const dx = e.clientX - from.x
      setDrag(0)
      if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        if (dx < 0) onStep.next?.()
        else onStep.prev?.()
      } else if (dy < -40) setFull(true)
      else if (dy > 90) {
        if (full && dy < 260) setFull(false)
        else onClose()
      }
    }
    handle.addEventListener('pointermove', move)
    handle.addEventListener('pointerup', up)
    handle.addEventListener('pointercancel', up)
  }

  async function add() {
    // The demo story without an account: words are kept in an account.
    if (doc?.id === DEMO_ID) {
      toast(t('reader.demoSave'), 'ok')
      return
    }
    setBusy('add')
    try {
      const chosen = [
        ...(isPicked('book', -1) ? [bookLine] : []),
        ...examples.filter((e, i) => isPicked(e.key, i)).map((e) => (e.tr ? `${e.en} — ${e.tr}` : e.en)),
      ]
      // A name doesn't take the dictionary's sense of the word ("spencer", a kind of coat) unless
      // the reader chose to show it.
      const explanation = joinExplanation(tapped.proper && !showMeaning ? '' : meaning, smartResult?.note)
      // One section per book: a category the table already has that differs only in case or
      // punctuation ("Who Moved My Cheese" / "Who Moved My Cheese?") is used as it is written there.
      const sameKey = (c: string) => c.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
      const wanted = category.trim().slice(0, 100)
      const existing = words.find((w) => w.category && sameKey(w.category) === sameKey(wanted))?.category
      await saveWord({ lang, 
        word: headword,
        translation: (translationEdit ?? joinTranslations([found, ...(smartResult?.alternatives ?? [])])).trim().slice(0, 300),
        pronunciation: tidyPronunciation(fast?.pronunciation),
        examples: chosen.join('\n').slice(0, 2000),
        explanation: explanation.slice(0, 2000),
        category: existing ?? wanted,
        // Gemini's level for this word in its sentence, kept with it (and in Notion).
        level: cefrOf(smartResult?.level),
      })
      countAdded()
      if (doc) countWord(doc)
      requestSync()
      setDone('added')
      toast(t('reader.added', { word: headword }), 'ok', '✨')
    } catch {
      toast(t('errors.generic'), 'error')
    } finally {
      setBusy(null)
    }
  }

  async function addExample() {
    if (!twin) return
    setBusy('example')
    try {
      const { word, translation: tr, pronunciation, explanation, category: cat } = twin
      const all = [twin.examples.trim(), bookLine].filter(Boolean).join('\n').slice(0, 2000)
      await saveWord({ lang,  word, translation: tr, pronunciation, examples: all, explanation, category: cat }, twin)
      requestSync()
      setDone('example')
      toast(t('reader.exampleAdded'), 'ok', '📌')
    } catch {
      toast(t('errors.generic'), 'error')
    } finally {
      setBusy(null)
    }
  }

  async function known() {
    if (doc?.id === DEMO_ID) return void toast(t('reader.demoSave'), 'ok')
    await markKnown(lemma).catch(() => {})
    toast(t('reader.knownDone', { word: lemma }), 'ok', '👍')
    if (onStep.next) onStep.next()
    else onClose()
  }

  /** A link to this quote in the book, sent through the phone's share sheet or copied. */
  async function shareQuote(quote: string) {
    if (!doc || doc.id === DEMO_ID) return void toast(t('reader.demoSave'), 'ok')
    try {
      const url = await createShare(doc.id, quote, tapped.at?.chapter ?? 0, tapped.at?.block ?? 0)
      shareLink(url, `«${quote.slice(0, 200)}» — ${doc.title}`)
    } catch {
      toast(t('errors.generic'), 'error')
    }
  }

  async function later() {
    if (doc?.id === DEMO_ID) return void toast(t('reader.demoSave'), 'ok')
    setBusy('later')
    try {
      if (!doc) return
      await putLater(doc, { word: lemma, sentence: tapped.sentence, page: tapped.page })
      setDone('later')
      toast(t('reader.laterDone'), 'ok', '🕓')
    } catch {
      toast(t('errors.generic'), 'error')
    } finally {
      setBusy(null)
    }
  }

  async function sentence() {
    setBusy('sentence')
    setSentenceTr((await translateSentence(tapped.sentence, target, lang).catch(() => null)) ?? t('reader.noTranslation'))
    setBusy(null)
  }

  async function openMore() {
    if (more) return setMore(null)
    setMore('loading')
    setMore(await moreAbout(lemma).catch(() => ({ synonyms: [], antonyms: [], family: [] })))
  }

  async function translateMeaning() {
    setBusy('meaning')
    setMeaningTr((await translate(meaning, target).catch(() => null)) ?? t('reader.noTranslation'))
    setBusy(null)
  }

  const chip = 'rounded-full border border-line px-2.5 py-1 text-xs text-muted transition-colors hover:border-accent hover:text-fg'

  return (
    <motion.aside
      initial={{ y: 60, opacity: 0 }}
      animate={{ y: drag, opacity: 1 }}
      exit={{ y: 60, opacity: 0, transition: { duration: 0.15 } }}
      transition={drag ? { duration: 0 } : { duration: 0.3, ease: EASE }}
      style={height ? { height } : undefined}
      className="fixed inset-x-0 bottom-0 z-50 flex flex-col rounded-t-3xl border border-line bg-elevated shadow-2xl transition-[height] duration-300 lg:inset-x-auto lg:top-24 lg:right-6 lg:bottom-6 lg:w-[400px] lg:rounded-3xl"
      role="dialog"
      aria-label={headword}
    >
      <div ref={top} onPointerDown={onHandle} className="touch-none select-none lg:touch-auto">
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-line lg:hidden" />
        <header className="flex items-start gap-2 px-5 pt-3 pb-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 lang="en" className={tapped.passage ? 'line-clamp-6 font-display text-base leading-relaxed font-medium' : 'font-display text-2xl font-semibold break-words'}>
                {headword}
              </h2>
              {canSpeak && (
                <button type="button" onPointerDown={(e) => e.stopPropagation()} className="text-subtle hover:text-fg" onClick={() => speak(headword, { lang })} aria-label={t('home.wordOfDay.listen')}>
                  <Volume2 className="size-5" />
                </button>
              )}
              {smartResult?.level && <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-bold text-accent">{smartResult.level}</span>}
            </div>
            {tapped.phrase && (
              // The word may belong to a phrase ("deal with"): one tap looks the phrase up instead.
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => onLookup(tapped.phrase!)}
                className="mt-1 inline-flex items-center gap-1 rounded-full border border-accent/40 bg-accent/10 px-2.5 py-0.5 text-xs font-semibold text-accent hover:bg-accent/20"
              >
                {t('reader.phraseHint', { phrase: tapped.phrase })}
              </button>
            )}
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-subtle">
              {fast?.pronunciation && <span className="[font-family:var(--font-phonetic)]">{fast.pronunciation}</span>}
              {smartResult?.partOfSpeech && <span>{smartResult.partOfSpeech}</span>}
              {normalize(lemma) !== normalize(tapped.word) && (
                <button type="button" onPointerDown={(e) => e.stopPropagation()} onClick={() => setAsWritten((v) => !v)} className="rounded-full border border-line px-2 py-0.5 hover:text-fg">
                  {asWritten ? t('reader.useBase', { word: lemma }) : t('reader.useWritten', { word: tapped.word })}
                </button>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center" onPointerDown={(e) => e.stopPropagation()}>
            <button type="button" disabled={!onStep.prev} onClick={() => onStep.prev?.()} aria-label={t('reader.prevWord')} title={t('reader.prevWordHint')} className="grid size-9 place-items-center rounded-full text-fg/80 hover:bg-surface hover:text-fg disabled:text-subtle disabled:opacity-40">
              <ArrowLeft className="size-4" />
            </button>
            <button type="button" disabled={!onStep.next} onClick={() => onStep.next?.()} aria-label={t('reader.nextWord')} title={t('reader.nextWordHint')} className="grid size-9 place-items-center rounded-full text-fg/80 hover:bg-surface hover:text-fg disabled:text-subtle disabled:opacity-40">
              <ArrowRight className="size-4" />
            </button>
            <button type="button" onClick={onClose} aria-label={t('common.close')} className="grid size-9 place-items-center rounded-full text-muted hover:bg-surface hover:text-fg">
              <X className="size-5" />
            </button>
          </div>
        </header>
      </div>

      {/* Its own scroll, which doesn't pass on to the page under it (iPhone). */}
      <div className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch]">
        <div ref={inner} className="space-y-4 px-5 pb-4">
          <section>
            {tapped.passage && found ? (
              // A passage's translation is read, not saved: the whole of it, over as many lines as it needs.
              <p className="text-base leading-relaxed font-medium text-pretty">
                {found}
                {smartResult && <Sparkles className="ml-1.5 inline size-4 align-[-2px] text-accent" aria-label={t('reader.ai.ok')} />}
              </p>
            ) : found || translationEdit !== null ? (
              <label className="group flex items-center gap-2">
                <input
                  value={translation}
                  onChange={(e) => setTranslationEdit(e.target.value)}
                  aria-label={t('words.fields.translation')}
                  className="min-w-0 flex-1 rounded-lg bg-transparent text-lg font-semibold outline-none focus:bg-surface focus:px-2"
                  maxLength={300}
                />
                {smartResult && translationEdit === null && <Sparkles className="size-4 shrink-0 text-accent" aria-label={t('reader.ai.ok')} />}
                <PenLine className="size-3.5 shrink-0 text-subtle opacity-60 group-focus-within:opacity-0" />
              </label>
            ) : (
              <p className="flex items-center gap-2 text-sm text-muted">
                <Loader2 className="size-4 animate-spin" />
                {t('reader.translating')}
              </p>
            )}
            {smartResult?.alternatives.length ? <p className="mt-0.5 text-sm text-muted">{smartResult.alternatives.join(', ')}</p> : null}
            {ai !== 'loading' && ai.state === 'failed' && (
              <button type="button" onClick={() => lookUp()} className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">
                <Sparkles className="size-3" />
                {t('reader.ai.retry')}
              </button>
            )}
            {ai !== 'loading' && ai.state === 'limited' && <p className="mt-1 text-[11px] text-subtle">{t('reader.ai.limited')}</p>}
            {ai !== 'loading' && ai.state === 'off' && (
              <Link to="/settings" className="mt-1 inline-flex items-center gap-1 text-[11px] text-subtle hover:text-accent">
                <Sparkles className="size-3" />
                {t('reader.ai.addKey')}
              </Link>
            )}
          </section>

          {meaning && tapped.proper && !showMeaning && (
            <button type="button" onClick={() => setShowMeaning(true)} className="text-xs font-semibold text-accent hover:underline">
              {t('reader.showMeaning')}
            </button>
          )}
          {meaning && showMeaning && (
            <section>
              <h3 className="mb-1 text-[11px] font-semibold tracking-wide text-subtle uppercase">{t('reader.meaning')}</h3>
              <p lang="en" className="text-sm">{meaning}</p>
              {meaningTr ? (
                <p className="mt-1 text-sm text-muted">{meaningTr}</p>
              ) : (
                <button type="button" onClick={() => void translateMeaning()} disabled={busy !== null} className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">
                  {busy === 'meaning' && <Loader2 className="size-3 animate-spin" />}
                  {t('reader.translateMeaning')}
                </button>
              )}
              {smartResult?.note && <p className="mt-1.5 text-sm text-muted">{smartResult.note}</p>}
            </section>
          )}

          {inBook && (
          <section>
            <h3 className="mb-1.5 text-[11px] font-semibold tracking-wide text-subtle uppercase">{t('reader.inBook')}</h3>
            <div className="rounded-2xl border-l-2 border-accent bg-surface/60 px-3 py-2 text-sm">
              {twin ? (
                <p lang="en">{highlight(tapped.sentence, tapped.word)}</p>
              ) : (
                <Checkbox checked={isPicked('book', -1)} onChange={(on) => setPicked((p) => ({ ...p, book: on }))}>
                  <span lang="en">{highlight(tapped.sentence, tapped.word)}</span>
                </Checkbox>
              )}
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-subtle">
                <span>{source}</span>
                {canSpeak && (
                  <button type="button" onClick={() => speak(tapped.sentence, { rate: 0.9, lang })} className="inline-flex items-center gap-1 font-semibold text-accent hover:underline">
                    <Volume2 className="size-3" />
                    {t('reader.speakSentence')}
                  </button>
                )}
              </div>
              {sentenceTr ? (
                <p className="mt-1.5 text-sm text-muted">{sentenceTr}</p>
              ) : (
                <button type="button" onClick={() => void sentence()} disabled={busy !== null} className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">
                  {busy === 'sentence' && <Loader2 className="size-3 animate-spin" />}
                  {t('reader.translateSentence')}
                </button>
              )}
              {doc && (
                <button type="button" onClick={() => void shareQuote(tapped.sentence)} disabled={busy !== null} className="mt-1.5 ml-3 inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">
                  <Share className="size-3" />
                  {t('reader.share.quote')}
                </button>
              )}
            </div>
          </section>
          )}

          {examples.length > 0 && (
            <section>
              <h3 className="mb-1.5 text-[11px] font-semibold tracking-wide text-subtle uppercase">{twin ? t('reader.examples') : t('reader.examplesPick')}</h3>
              <ul className="space-y-2 text-sm">
                {examples.map((e, i) => (
                  <li key={e.key} className="rounded-xl bg-surface/40 px-3 py-2">
                    {twin ? (
                      <ExampleText example={e} word={tapped.word} />
                    ) : (
                      <Checkbox checked={isPicked(e.key, i)} onChange={(on) => setPicked((p) => ({ ...p, [e.key]: on }))}>
                        <ExampleText example={e} word={tapped.word} />
                      </Checkbox>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {!twin && !tapped.passage && (
            <section>
              <h3 className="mb-1.5 text-[11px] font-semibold tracking-wide text-subtle uppercase">{t('words.fields.category')}</h3>
              <div className="flex flex-wrap gap-1.5">
                {categories.map((c) => (
                  <button key={c} type="button" onClick={() => setCategory(c)} className={`rounded-full px-2.5 py-1 text-xs transition-colors ${category === c ? 'bg-accent text-white' : 'bg-surface text-muted hover:text-fg'}`}>
                    {c}
                  </button>
                ))}
                <input value={category} onChange={(e) => setCategory(e.target.value)} maxLength={100} aria-label={t('words.fields.category')} className="input h-8 min-w-24 flex-1 px-2 text-base sm:h-7 sm:text-xs" />
              </div>
            </section>
          )}

          {!tapped.passage && (
          <section>
            <button type="button" onClick={() => void openMore()} className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-xs font-semibold text-muted hover:text-fg">
              {more === 'loading' ? <Loader2 className="size-3.5 animate-spin" /> : <ChevronDown className={`size-3.5 transition-transform ${more ? 'rotate-180' : ''}`} />}
              {t('reader.more')}
            </button>
            {more && more !== 'loading' && (
              <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="mt-3 space-y-3">
                {canSpeak && (
                  <div className="flex flex-wrap gap-1.5">
                    {/* Two accents for English only; flag emoji show as letters on Windows, so none. */}
                    {lang === 'en' && (
                      <>
                        <button type="button" className={chip} onClick={() => speak(headword, { accent: 'us' })}>
                          {t('reader.voices.us')}
                        </button>
                        <button type="button" className={chip} onClick={() => speak(headword, { accent: 'gb' })}>
                          {t('reader.voices.gb')}
                        </button>
                      </>
                    )}
                    <button type="button" className={chip} onClick={() => speak(headword, { rate: 0.55, lang })}>
                      <Emoji e="🐢" /> {t('reader.voices.slow')}
                    </button>
                  </div>
                )}
                <WordChips title={t('reader.synonyms')} words={more.synonyms} onPick={onLookup} />
                <WordChips title={t('reader.antonyms')} words={more.antonyms} onPick={onLookup} />
                <WordChips title={t('reader.family')} words={more.family} onPick={onLookup} />
                {!more.synonyms.length && !more.antonyms.length && !more.family.length && <p className="text-xs text-subtle">{t('reader.nothingMore')}</p>}
              </motion.div>
            )}
          </section>
          )}
        </div>
      </div>

      <footer ref={bottom} className="border-t border-line/70 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:pb-5">
        {twin ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1.5 text-sm">
              <Check className="size-4 shrink-0 text-success" />
              <span className="min-w-0 flex-1">
                {t('reader.inTable')} <b lang="en">{twin.word}</b>
                {twin.translation && <span className="text-muted"> — {twin.translation}</span>}
              </span>
              <button
                type="button"
                title={t('reader.removeFromTable')}
                aria-label={t('reader.removeFromTable')}
                onClick={async () => {
                  if (!(await confirmDialog({ title: t('focus.table.deleteTitle', { name: twin.word }), text: t('focus.table.deleteText'), confirm: t('focus.table.delete'), tone: 'danger' }))) return
                  await deleteWord(twin)
                    .then(() => requestSync())
                    .catch(() => toast(t('errors.generic'), 'error'))
                }}
                className="grid size-8 shrink-0 place-items-center rounded-full text-subtle hover:bg-surface hover:text-danger"
              >
                <Trash2 className="size-4" />
              </button>
            </div>
            <button type="button" className="btn btn-secondary h-11" disabled={busy !== null || alreadyThere || done === 'example' || !inBook} onClick={() => void addExample()}>
              {busy === 'example' ? <Loader2 className="size-4 animate-spin" /> : <BookMarked className="size-4" />}
              {alreadyThere || done === 'example' ? t('reader.exampleThere') : t('reader.addExample')}
            </button>
          </div>
        ) : tapped.passage ? (
          doc && (
            <div className="grid grid-cols-2 gap-2">
              {/* A selected passage to practise listening on: the exercises take it as it is. */}
              <Link to={`/listen/${doc.id}`} state={{ text: tapped.word }} className="btn btn-primary h-11">
                <Headphones className="size-4" />
                {t('listen.share')}
              </Link>
              <button type="button" className="btn btn-secondary h-11" disabled={busy !== null} onClick={() => void shareQuote(tapped.word)}>
                <Share className="size-4" />
                {t('reader.share.quote')}
              </button>
            </div>
          )
        ) : (
          <div className="flex flex-col gap-2">
          {tapped.proper && (
            <p className="rounded-lg border border-coin/50 bg-coin/15 px-3 py-1.5 text-xs text-fg"><Emoji e="⚠" /> {t('reader.properWarning')}</p>
          )}
          <div className="flex gap-2">
            <button type="button" onClick={() => void known()} className="btn btn-ghost h-11 shrink-0 px-3 text-sm" title={t('reader.knownHint')}>
              <Emoji e="👍" /> {t('reader.known')}
            </button>
            {doc && <button type="button" onClick={() => void later()} disabled={busy !== null || done === 'later'} className="btn btn-ghost h-11 shrink-0 px-3 text-sm" title={t('reader.laterHint')}>
              {busy === 'later' ? <Loader2 className="size-4 animate-spin" /> : <Clock className="size-4" />}
              {t('reader.later')}
            </button>}
            <button type="button" className="btn btn-primary h-11 min-w-0 flex-1" disabled={busy !== null || done === 'added' || !translation.trim()} onClick={() => void add()}>
              {busy === 'add' ? <Loader2 className="size-4 animate-spin" /> : done === 'added' ? <Check className="size-4" /> : <Plus className="size-4" />}
              <span className="truncate">{done === 'added' ? t('reader.addedShort') : t('reader.addShort')}</span>
            </button>
          </div>
          </div>
        )}
      </footer>
    </motion.aside>
  )
}

function WordChips({ title, words, onPick }: { title: string; words: string[]; onPick: (word: string) => void }) {
  if (!words.length) return null
  return (
    <div>
      <h3 className="mb-1 text-[11px] font-semibold tracking-wide text-subtle uppercase">{title}</h3>
      <div className="flex flex-wrap gap-1.5">
        {words.map((w) => (
          <button key={w} type="button" lang="en" onClick={() => onPick(w)} className="rounded-full border border-line px-2.5 py-1 text-xs text-muted transition-colors hover:border-accent hover:text-fg">
            {w}
          </button>
        ))}
      </div>
    </div>
  )
}

function ExampleText({ example, word }: { example: { en: string; tr: string; tag?: string }; word: string }) {
  return (
    <>
      <p lang="en">{highlight(example.en, word)}</p>
      {example.tr && <p className="mt-0.5 text-muted">{example.tr}</p>}
      {example.tag && <p className="mt-0.5 text-[10px] tracking-wide text-subtle uppercase">{example.tag}</p>}
    </>
  )
}

/** The sentence with the word (in any of its forms) in bold. */
function highlight(sentence: string, word: string) {
  const stem = baseForms(word).at(-1) ?? word.toLowerCase()
  const at = sentence.toLowerCase().indexOf(word.toLowerCase())
  const index = at >= 0 ? at : sentence.toLowerCase().indexOf(stem)
  if (index < 0) return sentence
  let end = index + (at >= 0 ? word.length : stem.length)
  while (end < sentence.length && /\p{L}/u.test(sentence[end]!)) end++
  return (
    <>
      {sentence.slice(0, index)}
      <b className="text-accent">{sentence.slice(index, end)}</b>
      {sentence.slice(end)}
    </>
  )
}
