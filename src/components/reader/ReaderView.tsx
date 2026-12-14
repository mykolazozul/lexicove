import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { AnimatePresence } from 'motion/react'
import { ArrowLeft, ArrowRight, ExternalLink, ImagePlus, Loader2 } from '../icons'
import { PdfPage } from './PdfPage'
import { ReaderAloud } from './ReaderAloud'
import { toast } from '../../stores/toast'
import { WordSheet, type Tapped } from './WordSheet'
import { normalize } from '../../lib/dictionary'
import type { Book } from '../../lib/reader/parse'
import { baseForms, isCommon, looksLikeName, phraseAfter, neighbour, sentenceAt, wordAt } from '../../lib/reader/text'
import { cx } from '../../lib/cx'
import { speak } from '../../lib/speech'
import { useLibrary } from '../../stores/library'
import { useReader, useReaderLook, type ReaderDoc, type ReaderTheme } from '../../stores/reader'

/** The page colours of the reader, with the colours of the panels on them, so their text reads well. */
export const READER_THEMES: Record<ReaderTheme, CSSProperties> = {
  // Not pure black and white: dark graphite and soft grey are easier on the eyes for long reading.
  night: { '--bg': '#161618', '--elevated': '#1c1c1f', '--fg': '#e4e4e7', '--muted': '#a1a1aa', '--subtle': '#808089', '--line': 'rgb(255 255 255 / 0.09)', '--surface': 'rgb(255 255 255 / 0.05)', '--surface-hover': 'rgb(255 255 255 / 0.08)', background: '#121214', colorScheme: 'dark' } as CSSProperties,
  black: { '--bg': '#000000', '--fg': '#e7e7ea', '--muted': '#9a9aa6', '--subtle': '#6c6c78', '--line': 'rgb(255 255 255 / 0.1)', '--surface': 'rgb(255 255 255 / 0.05)', '--surface-hover': 'rgb(255 255 255 / 0.08)', '--elevated': '#141416', background: '#000', colorScheme: 'dark' } as CSSProperties,
  sepia: { '--bg': '#f3ead8', '--fg': '#3b2f22', '--muted': '#6e5c47', '--subtle': '#8f7a62', '--line': 'rgb(60 40 20 / 0.15)', '--surface': 'rgb(60 40 20 / 0.06)', '--surface-hover': 'rgb(60 40 20 / 0.1)', '--elevated': '#faf3e4', background: '#f3ead8', colorScheme: 'light' } as CSSProperties,
  paper: { '--bg': '#fbfbf8', '--fg': '#1d1d22', '--muted': '#55555f', '--subtle': '#7a7a86', '--line': 'rgb(0 0 0 / 0.12)', '--surface': 'rgb(0 0 0 / 0.04)', '--surface-hover': 'rgb(0 0 0 / 0.07)', '--elevated': '#ffffff', background: '#fbfbf8', colorScheme: 'light' } as CSSProperties,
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
  const { open, saveProgress, photo, file } = useReader()
  const look = useReaderLook()
  const words = useLibrary((s) => s.words)
  const [book, setBook] = useState<Book | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  // A shared link opens at its place (?at=chapter.paragraph), otherwise where the reading stopped.
  const [startAt] = useState(() => {
    const at = new URLSearchParams(window.location.search).get('at')?.match(/^(d+).(d+)$/)
    return at ? { chapter: Number(at[1]), block: Number(at[2]) } : null
  })
  const [chapter, setChapter] = useState(() => startAt?.chapter ?? doc.progress.chapter ?? 0)
  const [tapped, setTapped] = useState<Tapped | null>(null)
  const [spot, setSpot] = useState<{ block: number; start: number; end: number } | null>(null)
  const [showPhoto, setShowPhoto] = useState(false)
  const [image, setImage] = useState<string | null>(null)
  const [original, setOriginal] = useState(false)
  const [pdfFile, setPdfFile] = useState<Blob | null | undefined>(undefined)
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
    const block = startAt?.block ?? doc.progress.block ?? 0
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

  // A page shown as the original (a PDF page, a photo) has no paragraphs to watch: turning to it is the progress.
  useEffect(() => {
    if (!current || !chapters.length) return
    const id = requestAnimationFrame(() => {
      if (article.current?.querySelector('[data-block]')) return
      saveProgress(doc, { chapter, block: 0, share: Math.round(((chapter + 1) / chapters.length) * 1000) / 1000 })
    })
    return () => cancelAnimationFrame(id)
  }, [current, chapter]) // eslint-disable-line react-hooks/exhaustive-deps

  // Underline the words already in the table (CSS highlights: no extra elements in the text).
  const known = useMemo(() => {
    const set = new Set<string>()
    for (const w of words) if (!w.word.includes(' ')) set.add(normalize(w.word))
    return set
  }, [words])
  // In the text view and on a PDF's own page (its text layer, which draws a moment after the page).
  useEffect(() => {
    if (!supportsHighlights) return
    const highlights = (CSS as unknown as { highlights: Map<string, unknown> }).highlights
    highlights.delete('lexicove-known')
    if (!look.marks || !known.size) return
    const mark = () => {
      const root = original ? scroller.current?.querySelector('.textLayer') : article.current
      if (!root) return false
      const ranges: Range[] = []
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        for (const m of (node.textContent ?? '').matchAll(/[\p{L}'’-]+/gu)) {
          // Small words (in, to, the…) aren't underlined even when they are in the table.
          if (!isCommon(m[0]) && baseForms(m[0]).some((f) => known.has(f))) {
            const r = new Range()
            r.setStart(node, m.index!)
            r.setEnd(node, m.index! + m[0].length)
            ranges.push(r)
          }
        }
      }
      const Highlight = (window as unknown as { Highlight: new (...r: Range[]) => unknown }).Highlight
      highlights.set('lexicove-known', new Highlight(...ranges))
      return ranges.length > 0 || !original
    }
    mark()
    // The PDF's text layer comes in after the page is drawn: mark again when it changes.
    let frame = 0
    const observer = new MutationObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => void mark())
    })
    if (scroller.current) observer.observe(scroller.current, { childList: true, subtree: true })
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      highlights.delete('lexicove-known')
    }
  }, [current, known, look.marks, original, pdfFile])

  // The photo of this page, for photographed documents.
  useEffect(() => {
    if (!showPhoto || doc.kind !== 'photos') return
    let url: string | null = null
    void photo(doc, chapter + 1).then((blob) => {
      if (!blob) {
        // Kept only on the device it was taken on (or not kept at all): say so, stay on the text.
        setImage(null)
        setShowPhoto(false)
        return toast(t(doc.place === 'cloud' ? 'reader.openFailed' : 'reader.photoElsewhere'), 'error')
      }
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
    const words = text.split(/\s+/).length
    setTapped({
      word: text,
      sentence: words > 6 ? '' : sentenceAt(all, start, end).slice(0, 600),
      page,
      // German writes every noun with a capital, so a capital says nothing about names there.
      proper: words === 1 && doc.lang !== 'de' && looksLikeName(all, start, text),
      passage: words > 6,
      phrase: words === 1 ? phraseAfter(all, end, text) : undefined,
      at: { chapter, block: Number(block.dataset.block) },
    })
    setSpot({ block: Number(block.dataset.block), start, end })
    // On a phone the sheet covers the lower half: the tapped line goes up above it.
    if (window.innerWidth < 1024) {
      const root = scroller.current
      const range = document.createRange()
      const node = block.firstChild
      const top = node && node.nodeType === Node.TEXT_NODE && end <= (node.textContent ?? '').length ? (range.setStart(node, start), range.setEnd(node, end), range.getBoundingClientRect().top) : block.getBoundingClientRect().top
      if (root && top > window.innerHeight * 0.38) requestAnimationFrame(() => root.scrollBy({ top: top - window.innerHeight * 0.2, behavior: 'smooth' }))
    }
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

  // The words marked "I know it", for the word card.
  const loadKnown = useReader((s) => s.loadKnown)
  useEffect(() => {
    void loadKnown().catch(() => {})
  }, [loadKnown])

  /** The next or previous word worth a look in the same sentence, as a function to call. */
  function stepTo(step: 1 | -1): (() => void) | null {
    if (!spot) return null
    const block = article.current?.querySelector<HTMLElement>(`[data-block="${spot.block}"]`)
    const next = block ? neighbour(block.textContent ?? '', spot, step) : null
    return block && next ? () => pick(block, next.start, next.end, next.word) : null
  }

  /**
   * A selected phrase ("deal with", "look forward to") or a whole passage, when the mouse or the
   * finger lets go: the card moves to it at once. True when there was a selection.
   */
  function fromSelection(): boolean {
    const selection = window.getSelection()
    const chosen = selection?.toString().replace(/\s+/g, ' ').trim() ?? ''
    if (!chosen || !selection?.rangeCount) return false
    const range = selection.getRangeAt(0)
    const block = (range.startContainer.parentElement ?? null)?.closest<HTMLElement>('[data-block]')
    if (!block || !article.current?.contains(block)) return false
    const clean = chosen.replace(/^[^\p{L}]+|[^\p{L}.!?]+$/gu, '').slice(0, 1200)
    if (!clean || clean.split(' ').length > 60) return true
    const start = placeIn(block, { node: range.startContainer, offset: range.startOffset })
    pick(block, start, start + chosen.length, clean)
    return true
  }

  // Phones: a selection made by a long press ends without a pointer-up on the text, so it is
  // watched itself and taken once it has stood still a moment.
  const lastSelection = useRef('')
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const onChange = () => {
      clearTimeout(timer)
      const text = window.getSelection()?.toString().trim() ?? ''
      if (!text) lastSelection.current = ''
      else if (text !== lastSelection.current)
        timer = setTimeout(() => {
          lastSelection.current = window.getSelection()?.toString().trim() ?? ''
          fromSelection()
        }, 700)
    }
    document.addEventListener('selectionchange', onChange)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('selectionchange', onChange)
    }
  })

  function onTap(event: React.MouseEvent) {
    // A drag that selected text was handled when it ended (onPointerUp).
    if (window.getSelection()?.toString().trim()) return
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

  /** A word, phrase or passage picked on the printed PDF page, with the line around it. */
  function pickFromPdf(text: string, context: string) {
    const count = text.split(/\s+/).length
    const at = Math.max(0, context.indexOf(text))
    setSpot(null)
    setTapped({
      word: text,
      sentence: count > 6 ? '' : sentenceAt(context, at, at + text.length).slice(0, 600),
      page: current?.title,
      proper: count === 1 && doc.lang !== 'de' && looksLikeName(context, at, text),
      passage: count > 6,
      phrase: count === 1 ? phraseAfter(context, at + text.length, text) : undefined,
      at: { chapter, block: 0 },
    })
  }

  // The file itself, for the printed pages of a PDF (undefined while it is being found).
  useEffect(() => {
    if (!original || doc.kind !== 'pdf' || pdfFile) return
    void file(doc).then(setPdfFile)
  }, [original, doc]) // eslint-disable-line react-hooks/exhaustive-deps

  /** Opens the document's own file in a new tab (or saves it, for kinds a browser can't show). */
  async function openOriginal() {
    const blob = await file(doc)
    if (!blob) return toast(t('reader.elsewhere'), 'error')
    const type = doc.kind === 'txt' ? 'text/plain;charset=utf-8' : doc.kind === 'html' ? 'text/plain;charset=utf-8' : blob.type
    const url = URL.createObjectURL(type && type !== blob.type ? new Blob([blob], { type }) : blob)
    const link = document.createElement('a')
    link.href = url
    link.target = '_blank'
    link.rel = 'noopener'
    if (!['txt', 'html', 'pdf'].includes(doc.kind)) link.download = doc.file_path?.split('/').pop() ?? `${doc.title}.${doc.kind}`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  // Keys, while no field is being typed in: ← → turn the chapter (or page), Esc closes the word
  // card, S says the word aloud.
  useEffect(() => {
    if (embedded) return
    const onKey = (event: KeyboardEvent) => {
      const target = event.target instanceof Element ? event.target : null
      if (event.ctrlKey || event.metaKey || event.altKey || target?.closest('input, textarea, select, [contenteditable="true"], [aria-modal="true"]')) return
      if (event.key === 'ArrowRight' && chapter < chapters.length - 1) go(chapter + 1)
      else if (event.key === 'ArrowLeft' && chapter > 0) go(chapter - 1)
      else if (event.key === 'Escape' && tapped) close()
      else if ((event.key === 's' || event.key === 'S' || event.key === 'і' || event.key === 'І') && tapped) speak(tapped.word)
      else return
      event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const text: CSSProperties = {
    fontSize: look.size,
    lineHeight: look.leading,
    maxWidth: look.width,
    fontFamily: look.serif ? "Literata, 'Iowan Old Style', Georgia, 'Times New Roman', serif" : undefined,
  }

  return (
    <div className="relative flex h-full min-h-0 flex-col text-fg" style={READER_THEMES[look.theme]}>
      {/* With the word open, the text moves out of its way: up from the sheet on a phone, left of the panel on a wide screen. */}
      <div ref={scroller} className={cx('min-h-0 flex-1 overflow-y-auto', tapped && 'pb-[60vh] lg:pr-[440px] lg:pb-0')}>
        {failed ? (
          <div className="grid h-full place-items-center p-8 text-center">
            <p className="max-w-sm text-sm text-muted">{t(failed === 'elsewhere' ? 'reader.elsewhere' : 'reader.openFailed')}</p>
          </div>
        ) : !book ? (
          <div className="grid h-full place-items-center">
            <Loader2 className="size-7 animate-spin text-accent" />
          </div>
        ) : (
          <div className={`flex min-h-full flex-col ${embedded ? 'px-4 py-5' : 'px-5 py-8 sm:px-8'} ${tapped ? 'max-lg:pb-[70vh]' : ''}`}>
            {!embedded && (
              <div className="mx-auto mb-4 flex w-full justify-end gap-2" style={{ maxWidth: look.width }}>
                {doc.kind === 'photos' && doc.id === 'demo' ? null : doc.kind === 'photos' ? (
                  <button type="button" onClick={() => setShowPhoto((v) => !v)} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-fg/80 hover:text-fg">
                    <ImagePlus className="size-3.5" />
                    {t(showPhoto ? 'reader.showText' : 'reader.showPhoto')}
                  </button>
                ) : doc.kind === 'pdf' ? (
                  <div role="group" aria-label={t('reader.viewAs')} className="inline-flex rounded-full border border-line bg-surface p-0.5 text-xs font-semibold">
                    {(['text', 'original'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        aria-pressed={(mode === 'original') === original}
                        onClick={() => {
                          setOriginal(mode === 'original')
                          close()
                        }}
                        className={`rounded-full px-3 py-1 ${(mode === 'original') === original ? 'bg-accent text-white' : 'text-fg/75 hover:text-fg'}`}
                      >
                        {t(mode === 'text' ? 'reader.asText' : 'reader.asOriginal')}
                      </button>
                    ))}
                  </div>
                ) : doc.kind === 'subtitles' ? (
                  // Subtitles have no file of their own: the video they come from, on YouTube.
                  doc.source_url && (
                    <a href={doc.source_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-fg/80 hover:text-fg">
                      <ExternalLink className="size-3.5" />
                      {t('reader.subs.video')}
                    </a>
                  )
                ) : (
                  <button type="button" onClick={() => void openOriginal()} title={t('reader.openOriginalHint')} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-fg/80 hover:text-fg">
                    <ExternalLink className="size-3.5" />
                    {t('reader.openOriginal')}
                  </button>
                )}
              </div>
            )}
            {original && doc.kind === 'pdf' && current ? (
              pdfFile ? (
                <div className="mb-10">
                  <PdfPage file={pdfFile} page={Number(current.title) || chapter + 1} width={Math.max(look.width, 720)} onPick={pickFromPdf} onMiss={close} />
                </div>
              ) : (
                <p className="mx-auto mb-10 text-center text-sm text-muted">{t(pdfFile === null ? 'reader.elsewhere' : 'common.loading')}</p>
              )
            ) : showPhoto && image ? (
              <img src={image} alt="" className="mx-auto rounded-2xl" style={{ maxWidth: look.width, width: '100%' }} />
            ) : (
              <article ref={article} lang="en" onClick={onTap} data-reader-text onPointerUp={() => setTimeout(() => fromSelection(), 0)} className="reader-text mx-auto mb-10 w-full cursor-text text-fg select-text" style={text}>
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
              <nav className="mx-auto mt-auto flex w-full items-center justify-between gap-3 border-t border-line pt-5 text-sm" style={{ maxWidth: look.width }}>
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
      {book && !embedded && (
        <ReaderAloud
          chapters={chapters}
          chapter={Math.min(chapter, Math.max(0, chapters.length - 1))}
          lang={doc.lang}
          go={go}
          scroller={scroller}
          article={article}
          original={original && doc.kind === 'pdf'}
          hidden={Boolean(tapped) || (showPhoto && Boolean(image))}
        />
      )}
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
              // A phrase from the same sentence keeps the sentence (its translation depends on it).
              setTapped({ word, sentence: word.includes(' ') && tapped.sentence.toLowerCase().includes(word.toLowerCase()) ? tapped.sentence : '', page: tapped.page })
            }}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
