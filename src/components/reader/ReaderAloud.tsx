import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { Headphones, Pause, Play, SkipBack, SkipForward, X } from '../icons'
import { cx } from '../../lib/cx'
import type { Chapter } from '../../lib/reader/parse'
import { sentencesOf } from '../../lib/reader/listening'
import { speakLine } from '../../lib/speech'
import type { TargetLang } from '../../lib/target'

type Highlights = { highlights: Map<string, unknown> }
const supportsHighlights = typeof CSS !== 'undefined' && 'highlights' in CSS
const RATES = [0.8, 0.95, 1.15]
const NAMES = ['lexicove-reading', 'lexicove-reading-done', 'lexicove-reading-word'] as const

/**
 * A range over the text of an element that holds the given words, matched letter by letter with
 * the spaces left out (a PDF's text layer splits and spaces its lines its own way). `from` and
 * `to` are positions in `text` to cover instead of all of it.
 */
function rangeOf(root: Element, text: string, from = 0, to = text.length): Range | null {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const chars: Array<{ node: Node; offset: number }> = []
  let flat = ''
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const value = node.textContent ?? ''
    for (let i = 0; i < value.length; i++) {
      if (/\s/.test(value[i]!)) continue
      flat += value[i]!.toLowerCase()
      chars.push({ node, offset: i })
    }
  }
  const squeeze = (s: string) => s.replace(/\s+/g, '').toLowerCase()
  const whole = squeeze(text)
  const at = flat.indexOf(whole)
  if (at < 0 || !whole) return null
  const start = at + squeeze(text.slice(0, from)).length
  const end = at + Math.max(1, squeeze(text.slice(0, to)).length)
  const first = chars[start]
  const last = chars[Math.min(end, chars.length) - 1]
  if (!first || !last) return null
  const range = document.createRange()
  range.setStart(first.node, first.offset)
  range.setEnd(last.node, last.offset + 1)
  return range
}

function clearHighlights() {
  if (!supportsHighlights) return
  const { highlights } = CSS as unknown as Highlights
  for (const name of NAMES) highlights.delete(name)
}

/**
 * Reading the book aloud right in the reader, in its own language: from the paragraph at the top
 * of the view, a sentence after another, on into the next chapter or page. The sentence being read
 * is lit softly, the part already said a little more and the word being said the most, so the light
 * moves along with the voice. In a PDF's "Original" view it lights the page's own text.
 */
export function ReaderAloud({
  chapters,
  chapter,
  lang,
  go,
  scroller,
  article,
  original,
  hidden,
}: {
  chapters: readonly Chapter[]
  chapter: number
  lang: TargetLang
  go: (chapter: number) => void
  scroller: RefObject<HTMLDivElement | null>
  article: RefObject<HTMLElement | null>
  original: boolean
  hidden: boolean
}) {
  const { t } = useTranslation()
  const [on, setOn] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [line, setLine] = useState(0)
  const [word, setWord] = useState<number | null>(null)
  const [rate, setRate] = useState(RATES[1]!)
  const going = useRef(false)

  const lines = useMemo(
    () =>
      (chapters[chapter]?.blocks ?? []).flatMap((block, index) =>
        block.text.trim() ? sentencesOf(block.text).map((text) => ({ text, block: index })) : [],
      ),
    [chapters, chapter],
  )
  const current = lines[line]

  // A new chapter (the reading went on into it, or the reader turned the page) starts at its top.
  useEffect(() => {
    if (!going.current) setLine(0)
    going.current = false
  }, [chapter])

  // Reads the current line; at its end, the next one, or the next chapter.
  useEffect(() => {
    if (!playing) return
    if (!current) {
      if (lines.length === 0 && chapter < chapters.length - 1) {
        going.current = true
        setLine(0)
        go(chapter + 1)
      }
      return
    }
    setWord(null)
    return speakLine(current.text, {
      lang,
      rate,
      onWord: setWord,
      onEnd: () => {
        if (line + 1 < lines.length) setLine(line + 1)
        else if (chapter < chapters.length - 1) {
          going.current = true
          setLine(0)
          go(chapter + 1)
        } else setPlaying(false)
      },
    })
  }, [playing, current, line, rate, lang]) // eslint-disable-line react-hooks/exhaustive-deps

  // The light on the text: the sentence, the part already said, the word being said.
  useEffect(() => {
    clearHighlights()
    if (!on || !current || !supportsHighlights) return
    const root = original ? scroller.current?.querySelector('.textLayer') : article.current?.querySelector(`[data-block="${current.block}"]`)
    if (!root) return
    const whole = rangeOf(root, current.text)
    if (!whole) return
    const Highlight = (window as unknown as { Highlight: new (...r: Range[]) => unknown }).Highlight
    const { highlights } = CSS as unknown as Highlights
    highlights.set(NAMES[0], new Highlight(whole))
    if (word !== null) {
      const end = current.text.slice(word).search(/[\s,.;:!?…"”»)]/)
      const stop = end < 0 ? current.text.length : word + end
      const done = word > 0 ? rangeOf(root, current.text, 0, word) : null
      const said = rangeOf(root, current.text, word, stop)
      if (done) highlights.set(NAMES[1], new Highlight(done))
      if (said) highlights.set(NAMES[2], new Highlight(said))
    }
    // The line being read stays in view.
    const box = whole.getBoundingClientRect()
    const view = scroller.current?.getBoundingClientRect()
    if (view && (box.top < view.top + 40 || box.bottom > view.bottom - 120)) {
      scroller.current?.scrollBy({ top: box.top - view.top - view.height * 0.3, behavior: 'smooth' })
    }
  }, [on, current, word, original, chapter]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => clearHighlights(), [])

  /** Starts from the paragraph at the top of what's on screen. */
  function start() {
    const view = scroller.current?.getBoundingClientRect()
    let from = 0
    if (!original && view) {
      const top = [...(article.current?.querySelectorAll<HTMLElement>('[data-block]') ?? [])].find((el) => el.getBoundingClientRect().bottom > view.top + 8)
      const block = top ? Number(top.dataset.block) : 0
      from = Math.max(0, lines.findIndex((l) => l.block >= block))
    }
    setLine(from)
    setOn(true)
    setPlaying(true)
  }

  function stop() {
    setPlaying(false)
    setOn(false)
    window.speechSynthesis?.cancel()
    clearHighlights()
  }

  if (hidden) return null
  if (!on) {
    return (
      <button
        type="button"
        onClick={start}
        className="bg-gradient-accent absolute right-4 bottom-4 z-20 inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold text-on-accent shadow-[var(--shadow-accent)] transition-transform hover:scale-105"
      >
        <Headphones className="size-4" />
        {t('reader.aloud.start')}
      </button>
    )
  }
  const go1 = (by: number) => setLine((n) => Math.min(Math.max(0, lines.length - 1), Math.max(0, n + by)))
  return (
    <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-full border border-line bg-elevated/95 p-1.5 shadow-[var(--shadow-card)] backdrop-blur" role="group" aria-label={t('reader.aloud.title')}>
      <button type="button" className="grid size-9 place-items-center rounded-full text-muted hover:bg-surface hover:text-fg" onClick={() => go1(-1)} aria-label={t('listen.aloud.back')} title={t('listen.aloud.back')}>
        <SkipBack className="size-4" />
      </button>
      <button
        type="button"
        className={cx('bg-gradient-accent grid size-10 place-items-center rounded-full text-on-accent', playing && 'read-pulse')}
        onClick={() => setPlaying((p) => !p)}
        aria-label={playing ? t('listen.aloud.pause') : t('listen.aloud.play')}
      >
        {playing ? <Pause className="size-4.5" weight="fill" /> : <Play className="size-4.5 translate-x-px" weight="fill" />}
      </button>
      <button type="button" className="grid size-9 place-items-center rounded-full text-muted hover:bg-surface hover:text-fg" onClick={() => go1(1)} aria-label={t('listen.aloud.next')} title={t('listen.aloud.next')}>
        <SkipForward className="size-4" />
      </button>
      <button
        type="button"
        className="h-9 min-w-12 rounded-full px-2 text-sm font-semibold text-muted tabular-nums hover:bg-surface hover:text-fg"
        onClick={() => setRate((r) => RATES[(RATES.indexOf(r) + 1) % RATES.length]!)}
        title={t('listen.speed')}
      >
        {rate === RATES[1] ? '1×' : rate === RATES[0] ? '0.8×' : '1.2×'}
      </button>
      <button type="button" className="grid size-9 place-items-center rounded-full text-muted hover:bg-surface hover:text-fg" onClick={stop} aria-label={t('reader.aloud.stop')} title={t('reader.aloud.stop')}>
        <X className="size-4" />
      </button>
    </div>
  )
}
