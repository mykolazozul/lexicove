import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { AnimatePresence } from 'motion/react'
import { ArrowLeft, ArrowRight, ImagePlus, Loader2 } from '../icons'
import { WordSheet, type Tapped } from './WordSheet'
import { normalize } from '../../lib/dictionary'
import type { Book } from '../../lib/reader/parse'
import { baseForms, neighbour, sentenceAt, wordAt } from '../../lib/reader/text'
import { useLibrary } from '../../stores/library'
import { useReader, useReaderLook, type ReaderDoc, type ReaderTheme } from '../../stores/reader'

/** The page colours of the reader (the app's own theme for "night"). */
export const READER_THEMES: Record<ReaderTheme, CSSProperties> = {
  night: {},
  black: { '--bg': '#000000', '--fg': '#e7e7ea', '--muted': '#9a9aa6', '--subtle': '#6c6c78', '--line': 'rgb(255 255 255 / 0.1)', '--surface': 'rgb(255 255 255 / 0.05)', background: '#000' } as CSSProperties,
  sepia: { '--bg': '#f3ead8', '--fg': '#3b2f22', '--muted': '#6e5c47', '--subtle': '#8f7a62', '--line': 'rgb(60 40 20 / 0.15)', '--surface': 'rgb(60 40 20 / 0.06)', background: '#f3ead8', colorScheme: 'light' } as CSSProperties,
  paper: { '--bg': '#fbfbf8', '--fg': '#1d1d22', '--muted': '#55555f', '--subtle': '#7a7a86', '--line': 'rgb(0 0 0 / 0.12)', '--surface': 'rgb(0 0 0 / 0.04)', background: '#fbfbf8', colorScheme: 'light' } as CSSProperties,
}

type Caret = { node: Node; offset: number }

function caretAt(x: number, y: number): Caret | null {
  const d = document as Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null
    caretRangeFromPoint?: (x: number, y: number) => Range | null
  }
  if (d.caretPositionFromPoint) {
    const p = d.caretPositionFromPoint(x, y)
    return p ? { node: p.offsetNode, offset: p.offset } : null
  }
  const r = d.caretRangeFromPoint?.(x, y)
  return r ? { node: r.startContainer, offset: r.startOffset } : null
}

/** A range over the text of a paragraph, from one place in it to another. */
function rangeIn(block: HTMLElement, start: number, end: number): Range | null {
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  let seen = 0
  let started = false
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const length = node.textContent?.length ?? 0
    if (!started && start <= seen + length) {
      range.setStart(node, start - seen)
      started = true
    }
    if (started && end <= seen + length) {
      range.setEnd(node, end - seen)
      return range
    }
    seen += length
  }
  return null
}

/** Where a point of the page is in the text of its paragraph. */
function placeIn(block: HTMLElement, caret: Caret): number {
  const range = document.createRange()
  range.setStart(block, 0)
  range.setEnd(caret.node, caret.offset)
  return range.toString().length
}

const supportsHighlights = typeof CSS !== 'undefined' && 'highlights' in CSS

/**
 * A book (or photographed pages) to read: a chapter at a time, in the user's own look. A tap on
 * a word, or a selected phrase, opens what it means (WordSheet). Words already in the table are
 * underlined. Where the reading stopped is kept for next time, on every device.
 */
export function ReaderView({
  doc,
  embedded = false,
  chapterRef,
  request,
}: {
  doc: ReaderDoc
  embedded?: boolean
  chapterRef?: (go: (n: number) => void, book: Book | null, chapter: number) => void
  /** A word to open in the card from outside (the "Later" list). */
  request?: Tapped & { nonce: number }
}) {
  const { t } = useTranslation()
  const { open, saveProgress, photo } = useReader()
  const look = useReaderLook()
  const words = useLibrary((s) => s.words)
  const [book, setBook] = useState<Book | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [chapter, setChapter] = useState(() => doc.progress.chapter ?? 0)
  const [tapped, setTapped] = useState<Tapped | null>(null)
  const [spot, setSpot] = useState<{ block: number; start: number; end: number } | null>(null)
  const [showPhoto, setShowPhoto] = useState(false)
  const [image, setImage] = useState<string | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const article = useRef<HTMLElement>(null)
  const restored = useRef(false)

  useEffect(() => {
    let live = true
    setBook(null)
    setFailed(null)
    open(doc)
      .then((b) => live && setBook(b))
      .catch((e: Error) => live && setFailed(e.message))
    return () => {
      live = false
    }
  }, [doc.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const chapters = book?.chapters ?? []
  const current = chapters[Math.min(chapter, Math.max(0, chapters.length - 1))]
  const go = (n: number) => {
    setChapter(Math.max(0, Math.min(chapters.length - 1, n)))
    setTapped(null)
    setSpot(null)
    scroller.current?.scrollTo({ top: 0 })
  }
  useEffect(() => chapterRef?.(go, book, chapter))

  // Back where the reading stopped, once.
  useEffect(() => {
    if (!book || restored.current) return
    restored.current = true
    const block = doc.progress.block ?? 0
    if (block > 0) requestAnimationFrame(() => article.current?.querySelector(`[data-block="${block}"]`)?.scrollIntoView({ block: 'start' }))
  }, [book]) // eslint-disable-line react-hooks/exhaustive-deps

  // Where the reader is: the first paragraph at the top of the view.
  useEffect(() => {
    const root = scroller.current
    if (!root || !current) return
    const observer = new IntersectionObserver(
      (entries) => {
        const top = entries.filter((e) => e.isIntersecting).map((e) => Number((e.target as HTMLElement).dataset.block))
        if (!top.length) return
        const block = Math.min(...top)
        const share = chapters.length ? (chapter + block / Math.max(1, current.blocks.length)) / chapters.length : 0
        saveProgress(doc, { chapter, block, share: Math.round(share * 1000) / 1000 })
      },
      { root, rootMargin: '0px 0px -70% 0px' },
    )
    article.current?.querySelectorAll('[data-block]').forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [current, chapter]) // eslint-disable-line react-hooks/exhaustive-deps

  // Underline the words already in the table (CSS highlights: no extra elements in the text).
  const known = useMemo(() => {
    const set = new Set<string>()
    for (const w of words) if (!w.word.includes(' ')) set.add(normalize(w.word))
    return set
  }, [words])
  useEffect(() => {
    if (!supportsHighlights) return
    const highlights = (CSS as unknown as { highlights: Map<string, unknown> }).highlights
    highlights.delete('lexicove-known')
    if (!look.marks || !article.current || !known.size) return
    const ranges: Range[] = []
    const walker = document.createTreeWalker(article.current, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      for (const m of (node.textContent ?? '').matchAll(/[\p{L}'’-]+/gu)) {
        if (baseForms(m[0]).some((f) => known.has(f))) {
          const r = new Range()
          r.setStart(node, m.index!)
          r.setEnd(node, m.index! + m[0].length)
          ranges.push(r)
        }
      }
    }
    const Highlight = (window as unknown as { Highlight: new (...r: Range[]) => unknown }).Highlight
    highlights.set('lexicove-known', new Highlight(...ranges))
    return () => void highlights.delete('lexicove-known')
  }, [current, known, look.marks])

  // The photo of this page, for photographed documents.
  useEffect(() => {
    if (!showPhoto || doc.kind !== 'photos') return
    let url: string | null = null
    void photo(doc, chapter + 1).then((blob) => {
      if (!blob) return setImage(null)
      url = URL.createObjectURL(blob)
      setImage(url)
    })
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [showPhoto, chapter, doc]) // eslint-disable-line react-hooks/exhaustive-deps

  function pick(block: HTMLElement, start: number, end: number, text: string) {
    const all = block.textContent ?? ''
    const page = doc.kind === 'photos' || doc.kind === 'pdf' ? current?.title : undefined
    setTapped({ word: text, sentence: sentenceAt(all, start, end).slice(0, 600), page })
    setSpot({ block: Number(block.dataset.block), start, end })
  }

  useEffect(() => {
    if (!request) return
    setSpot(null)
    setTapped({ word: request.word, sentence: request.sentence, page: request.page })
  }, [request?.nonce]) // eslint-disable-line react-hooks/exhaustive-deps

  // The word being looked at: marked in the text, and kept in sight above the sheet on a phone.
  useEffect(() => {
    if (!supportsHighlights) return
    const highlights = (CSS as unknown as { highlights: Map<string, unknown> }).highlights
    highlights.delete('lexicove-tapped')
    if (!spot || !tapped) return
    const block = article.current?.querySelector<HTMLElement>(`[data-block="${spot.block}"]`)
    const range = block ? rangeIn(block, spot.start, spot.end) : null
    if (!range) return
    const Highlight = (window as unknown as { Highlight: new (...r: Range[]) => unknown }).Highlight
    highlights.set('lexicove-tapped', new Highlight(range))
    const root = scroller.current
    if (root && !window.matchMedia('(min-width: 1024px)').matches) {
      const box = range.getBoundingClientRect()
      const view = root.getBoundingClientRect()
      // The sheet covers the lower part of the screen: keep the word in the top third.
      if (box.top - view.top > view.height * 0.26 || box.top < view.top) root.scrollBy({ top: box.top - view.top - view.height * 0.14, behavior: 'smooth' })
    }
    return () => void highlights.delete('lexicove-tapped')
  }, [spot, tapped])

  // The words already known (the table, "I know it"), skipped by the sheet's arrows.
  const knownWords = useReader((s) => s.known)
  const loadKnown = useReader((s) => s.loadKnown)
  useEffect(() => {
    void loadKnown().catch(() => {})
  }, [loadKnown])
  const isKnown = (word: string) => known.has(word) || knownWords.includes(word) || baseForms(word).some((f) => known.has(f) || knownWords.includes(f))

  /** The next or previous word worth a look in the same sentence, as a function to call. */
  function stepTo(step: 1 | -1): (() => void) | null {
    if (!spot) return null
    const block = article.current?.querySelector<HTMLElement>(`[data-block="${spot.block}"]`)
    const next = block ? neighbour(block.textContent ?? '', spot, step, isKnown) : null
    return block && next ? () => pick(block, next.start, next.end, next.word) : null
  }

  function onTap(event: React.MouseEvent) {
    const selection = window.getSelection()
    const chosen = selection?.toString().replace(/\s+/g, ' ').trim() ?? ''
    if (chosen && selection?.anchorNode) {
      // A selected phrase ("look forward to"): up to eight words.
      if (chosen.split(' ').length > 8 || chosen.length > 80) return
      const block = (selection.anchorNode.parentElement ?? null)?.closest<HTMLElement>('[data-block]')
      if (!block) return
      const start = placeIn(block, { node: selection.anchorNode, offset: selection.anchorOffset })
      pick(block, start, start + chosen.length, chosen.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, ''))
      return
    }
    const caret = caretAt(event.clientX, event.clientY)
    const block = caret?.node.parentElement?.closest<HTMLElement>('[data-block]')
    const at = caret && block ? wordAt(block.textContent ?? '', placeIn(block, caret)) : null
    if (block && at) pick(block, at.start, at.end, at.word)
    // A tap beside the words closes the sheet.
    else close()
  }

  function close() {
    setTapped(null)
    setSpot(null)
  }

  const text: CSSProperties = {
    fontSize: look.size,
    lineHeight: look.leading,
    maxWidth: look.width,
    fontFamily: look.serif ? "Literata, 'Iowan Old Style', Georgia, 'Times New Roman', serif" : undefined,
  }

  return (
    <div className="relative flex h-full min-h-0 flex-col" style={READER_THEMES[look.theme]}>
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto">
        {failed ? (
          <div className="grid h-full place-items-center p-8 text-center">
            <p className="max-w-sm text-sm text-muted">{t(failed === 'elsewhere' ? 'reader.elsewhere' : 'reader.openFailed')}</p>
          </div>
        ) : !book ? (
          <div className="grid h-full place-items-center">
            <Loader2 className="size-7 animate-spin text-accent" />
          </div>
        ) : (
          <div className={`${embedded ? 'px-4 py-5' : 'px-5 py-8 sm:px-8'} ${tapped ? 'max-lg:pb-[70vh]' : ''}`}>
            {doc.kind === 'photos' && (
              <div className="mx-auto mb-4 flex justify-end" style={{ maxWidth: look.width }}>
                <button type="button" onClick={() => setShowPhoto((v) => !v)} className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-xs font-semibold text-muted hover:text-fg">
                  <ImagePlus className="size-3.5" />
                  {t(showPhoto ? 'reader.showText' : 'reader.showPhoto')}
                </button>
              </div>
            )}
            {showPhoto && image ? (
              <img src={image} alt="" className="mx-auto rounded-2xl" style={{ maxWidth: look.width, width: '100%' }} />
            ) : (
              <article ref={article} lang="en" onClick={onTap} className="reader-text mx-auto cursor-text text-fg select-text" style={text}>
                {current?.blocks.map((block, i) =>
                  block.kind === 'h' ? (
                    <h2 key={i} data-block={i} className="mt-6 mb-3 font-display text-[1.25em] leading-snug font-semibold first:mt-0">
                      {block.text}
                    </h2>
                  ) : (
                    <p key={i} data-block={i} className="mb-[0.9em] text-pretty">
                      {block.text}
                    </p>
                  ),
                )}
              </article>
            )}
            {chapters.length > 1 && (
              <nav className="mx-auto mt-10 flex items-center justify-between gap-3 border-t border-line pt-5 text-sm" style={{ maxWidth: look.width }}>
                <button type="button" className="btn btn-ghost h-10 px-3" disabled={chapter === 0} onClick={() => go(chapter - 1)}>
                  <ArrowLeft className="size-4" />
                  {t('reader.prev')}
                </button>
                <span className="text-xs text-subtle tabular-nums">
                  {chapter + 1} / {chapters.length}
                </span>
                <button type="button" className="btn btn-ghost h-10 px-3" disabled={chapter >= chapters.length - 1} onClick={() => go(chapter + 1)}>
                  {t('reader.next')}
                  <ArrowRight className="size-4" />
                </button>
              </nav>
            )}
          </div>
        )}
      </div>
      <AnimatePresence>
        {tapped && (
          <WordSheet
            key={`${tapped.word}|${tapped.sentence}`}
            doc={doc}
            tapped={tapped}
            onClose={close}
            onStep={{ prev: stepTo(-1), next: stepTo(1) }}
            onLookup={(word) => {
              setSpot(null)
              setTapped({ word, sentence: '', page: tapped.page })
            }}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
