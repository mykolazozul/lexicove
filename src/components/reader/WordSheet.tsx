import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { motion } from 'motion/react'
import { BookMarked, Check, Loader2, Plus, Sparkles, Volume2, X } from '../icons'
import { normalize } from '../../lib/dictionary'
import { countAdded, requestSync } from '../../lib/focusSync'
import { quick, realExamples, smart, translateSentence, type Example, type Quick, type SmartAnswer } from '../../lib/reader/lookup'
import { baseForms } from '../../lib/reader/text'
import { canSpeak, speak } from '../../lib/speech'
import { useLibrary, type Word } from '../../stores/library'
import { useReader, type ReaderDoc } from '../../stores/reader'
import { useSettings } from '../../stores/settings'
import { toast } from '../../stores/toast'

export type Tapped = { word: string; sentence: string; page?: string }

/** A word (or phrase) of the user's table that is this one in another form, if any. */
export function findTwin(words: readonly Word[], forms: string[]): Word | undefined {
  const wanted = new Set(forms.map(normalize))
  return words.find((w) => wanted.has(normalize(w.word)) || baseForms(w.word).some((f) => wanted.has(f)))
}

/**
 * What a tapped word means here: the free dictionary and translation at once, then the AI's
 * reading of this very sentence, real sentences from Tatoeba, and the book's own sentence first
 * of all. One button puts it in the table (and Notion); a word already there gets this sentence
 * as one more example instead of a second copy.
 */
export function WordSheet({ doc, tapped, onClose }: { doc: ReaderDoc; tapped: Tapped; onClose: () => void }) {
  const { t } = useTranslation()
  const locale = useSettings((s) => s.locale)
  const target = locale === 'es' ? 'es' : 'uk'
  const { words, saveWord } = useLibrary()
  const countWord = useReader((s) => s.countWord)
  const [fast, setFast] = useState<Quick | null>(null)
  const [ai, setAi] = useState<SmartAnswer | 'loading'>('loading')
  const [real, setReal] = useState<Example[] | null>(null)
  const [sentenceTr, setSentenceTr] = useState<string | null>(null)
  const [busy, setBusy] = useState<'add' | 'example' | 'sentence' | null>(null)
  const [done, setDone] = useState<'added' | 'example' | null>(null)
  const [asWritten, setAsWritten] = useState(false)

  useEffect(() => {
    let live = true
    setFast(null)
    setAi('loading')
    setReal(null)
    setSentenceTr(null)
    setDone(null)
    void quick(tapped.word, target).then((q) => live && setFast(q)).catch(() => live && setFast({ lemma: tapped.word.toLowerCase(), pronunciation: '', meaning: '', example: '', translation: '' }))
    void smart(tapped.word, tapped.sentence, target)
      .then((a) => live && setAi(a))
      .catch(() => live && setAi({ state: 'failed' }))
    void realExamples(tapped.word.includes(' ') ? tapped.word : baseForms(tapped.word)[1] ?? tapped.word, target)
      .then((e) => live && setReal(e))
      .catch(() => live && setReal([]))
    return () => {
      live = false
    }
  }, [tapped.word, tapped.sentence, target])

  const smartResult = ai !== 'loading' && ai.state === 'ok' ? ai.result : null
  const lemma = smartResult?.lemma || fast?.lemma || tapped.word.toLowerCase()
  const headword = asWritten ? tapped.word : lemma
  const twin = useMemo(() => findTwin(words, [tapped.word, lemma, ...baseForms(tapped.word)]), [words, tapped.word, lemma])
  const translation = smartResult?.translation || fast?.translation || ''
  const source = `📖 ${doc.title}${tapped.page ? `, ${t('reader.page', { page: tapped.page })}` : ''}`
  const bookLine = `${tapped.sentence} — ${source}`
  const alreadyThere = twin ? twin.examples.includes(tapped.sentence) : false

  async function add() {
    setBusy('add')
    try {
      const examples = [bookLine, ...(smartResult?.examples ?? []).slice(0, 2).map((e) => `${e.en} — ${e.tr}`)].join('\n')
      const explanation = [smartResult?.meaning || fast?.meaning, smartResult?.note].filter(Boolean).join('\n')
      await saveWord({
        word: headword,
        translation: [translation, ...(smartResult?.alternatives ?? [])].filter(Boolean).join(', ').slice(0, 300),
        pronunciation: fast?.pronunciation ?? '',
        examples: examples.slice(0, 2000),
        explanation: explanation.slice(0, 2000),
        category: doc.title.slice(0, 100),
      })
      countAdded()
      countWord(doc)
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
      const { word, translation: tr, pronunciation, explanation, category } = twin
      const examples = [twin.examples.trim(), bookLine].filter(Boolean).join('\n').slice(0, 2000)
      await saveWord({ word, translation: tr, pronunciation, examples, explanation, category }, twin)
      requestSync()
      setDone('example')
      toast(t('reader.exampleAdded'), 'ok', '📌')
    } catch {
      toast(t('errors.generic'), 'error')
    } finally {
      setBusy(null)
    }
  }

  async function sentence() {
    setBusy('sentence')
    setSentenceTr((await translateSentence(tapped.sentence, target).catch(() => null)) ?? t('reader.noTranslation'))
    setBusy(null)
  }

  return (
    <motion.aside
      initial={{ y: 40, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 40, opacity: 0, transition: { duration: 0.15 } }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="glass fixed inset-x-0 bottom-0 z-50 flex h-[78dvh] flex-col rounded-t-3xl border border-line bg-bg/95 shadow-2xl backdrop-blur-2xl lg:inset-x-auto lg:top-24 lg:right-6 lg:bottom-6 lg:h-auto lg:w-[400px] lg:rounded-3xl"
      role="dialog"
      aria-label={headword}
    >
      <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-line lg:hidden" />
      <header className="flex items-start gap-3 px-5 pt-4 pb-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 lang="en" className="font-display text-2xl font-semibold break-words">
              {headword}
            </h2>
            {canSpeak && (
              <button type="button" className="text-subtle hover:text-fg" onClick={() => speak(headword)} aria-label={t('home.wordOfDay.listen')}>
                <Volume2 className="size-5" />
              </button>
            )}
            {smartResult?.level && <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-bold text-accent">{smartResult.level}</span>}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-subtle">
            {fast?.pronunciation && <span>{fast.pronunciation}</span>}
            {smartResult?.partOfSpeech && <span>{smartResult.partOfSpeech}</span>}
            {normalize(lemma) !== normalize(tapped.word) && (
              <button type="button" onClick={() => setAsWritten((v) => !v)} className="rounded-full border border-line px-2 py-0.5 hover:text-fg">
                {asWritten ? t('reader.useBase', { word: lemma }) : t('reader.useWritten', { word: tapped.word })}
              </button>
            )}
          </div>
        </div>
        <button type="button" onClick={onClose} aria-label={t('common.close')} className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-surface hover:text-fg">
          <X className="size-5" />
        </button>
      </header>

      {/* Its own scroll, which doesn't pass on to the page under it (iPhone). */}
      <div className="min-h-0 flex-1 touch-pan-y space-y-4 overflow-y-auto overscroll-contain px-5 pb-4 [-webkit-overflow-scrolling:touch]">
        <section>
          {translation ? (
            <p className="text-lg font-semibold">{translation}</p>
          ) : (
            <p className="flex items-center gap-2 text-sm text-muted">
              <Loader2 className="size-4 animate-spin" />
              {t('reader.translating')}
            </p>
          )}
          {smartResult?.alternatives.length ? <p className="mt-0.5 text-sm text-muted">{smartResult.alternatives.join(', ')}</p> : null}
          <p className="mt-1 flex items-center gap-1.5 text-[11px] text-subtle">
            {ai === 'loading' ? (
              <>
                <Loader2 className="size-3 animate-spin" /> {t('reader.ai.loading')}
              </>
            ) : ai.state === 'ok' ? (
              <>
                <Sparkles className="size-3 text-accent" /> {t('reader.ai.ok')}
              </>
            ) : (
              t(`reader.ai.${ai.state}`)
            )}
          </p>
        </section>

        {(smartResult?.meaning || fast?.meaning) && (
          <section>
            <h3 className="mb-1 text-[11px] font-semibold tracking-wide text-subtle uppercase">{t('reader.meaning')}</h3>
            <p lang="en" className="text-sm">{smartResult?.meaning || fast?.meaning}</p>
            {smartResult?.note && <p className="mt-1.5 text-sm text-muted">{smartResult.note}</p>}
          </section>
        )}

        <section>
          <h3 className="mb-1.5 text-[11px] font-semibold tracking-wide text-subtle uppercase">{t('reader.inBook')}</h3>
          <blockquote lang="en" className="rounded-2xl border-l-2 border-accent bg-surface/60 px-3 py-2 text-sm">
            {highlight(tapped.sentence, tapped.word)}
            <div className="mt-1 text-[11px] text-subtle">{source}</div>
            {sentenceTr ? (
              <p className="mt-1.5 text-sm text-muted not-italic">{sentenceTr}</p>
            ) : (
              <button type="button" onClick={() => void sentence()} disabled={busy !== null} className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">
                {busy === 'sentence' && <Loader2 className="size-3 animate-spin" />}
                {t('reader.translateSentence')}
              </button>
            )}
          </blockquote>
        </section>

        {(smartResult?.examples.length || fast?.example || real?.length) ? (
          <section>
            <h3 className="mb-1.5 text-[11px] font-semibold tracking-wide text-subtle uppercase">{t('reader.examples')}</h3>
            <ul className="space-y-2 text-sm">
              {smartResult?.examples.map((e) => <ExampleLine key={e.en} example={e} word={tapped.word} />)}
              {!smartResult && fast?.example && <ExampleLine example={{ en: fast.example, tr: '' }} word={tapped.word} />}
              {real?.map((e) => <ExampleLine key={e.en} example={e} word={tapped.word} tag="Tatoeba" />)}
            </ul>
          </section>
        ) : null}
      </div>

      <footer className="border-t border-line/70 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {twin ? (
          <div className="flex flex-col gap-2">
            <p className="flex items-center gap-1.5 text-sm">
              <Check className="size-4 text-success" />
              <span>
                {t('reader.inTable')} <b lang="en">{twin.word}</b>
                {twin.translation && <span className="text-muted"> — {twin.translation}</span>}
              </span>
            </p>
            <button type="button" className="btn btn-secondary h-11" disabled={busy !== null || alreadyThere || done === 'example'} onClick={() => void addExample()}>
              {busy === 'example' ? <Loader2 className="size-4 animate-spin" /> : <BookMarked className="size-4" />}
              {alreadyThere || done === 'example' ? t('reader.exampleThere') : t('reader.addExample')}
            </button>
          </div>
        ) : (
          <button type="button" className="btn btn-primary h-11 w-full" disabled={busy !== null || done === 'added' || !translation} onClick={() => void add()}>
            {busy === 'add' ? <Loader2 className="size-4 animate-spin" /> : done === 'added' ? <Check className="size-4" /> : <Plus className="size-4" />}
            {done === 'added' ? t('reader.addedShort') : t('reader.add')}
          </button>
        )}
      </footer>
    </motion.aside>
  )
}

function ExampleLine({ example, word, tag }: { example: Example; word: string; tag?: string }) {
  return (
    <li className="rounded-xl bg-surface/40 px-3 py-2">
      <p lang="en">{highlight(example.en, word)}</p>
      {example.tr && <p className="mt-0.5 text-muted">{example.tr}</p>}
      {tag && <p className="mt-0.5 text-[10px] tracking-wide text-subtle uppercase">{tag}</p>}
    </li>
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
