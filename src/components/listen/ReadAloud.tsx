import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pause, Play, SkipBack, SkipForward } from '../icons'
import { cx } from '../../lib/cx'
import { sentencesOf } from '../../lib/reader/listening'
import { speakLine } from '../../lib/speech'
import type { TargetLang } from '../../lib/target'

const RATES = [0.8, 0.95, 1.15] as const

type Line = { text: string; paragraph: number; chapter: number; block: number }

/**
 * The book read aloud in its own language, from where the reader stopped: one tap to start, the
 * sentence being read lit up with a soft sweep (and the word, where the voice tells it), the text
 * scrolling along. Pause, a sentence back or on, and three speeds.
 */
export function ReadAloud({
  paragraphs,
  lang,
  onPlace,
}: {
  paragraphs: Array<{ text: string; chapter: number; block: number }>
  lang: TargetLang
  /** Where the reading has got to (the reader's spot moves along). */
  onPlace?: (at: { chapter: number; block: number }) => void
}) {
  const { t } = useTranslation()
  const lines = useMemo<Line[]>(
    () => paragraphs.flatMap((p, paragraph) => sentencesOf(p.text).map((text) => ({ text, paragraph, chapter: p.chapter, block: p.block }))),
    [paragraphs],
  )
  const [at, setAt] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [rate, setRate] = useState<number>(RATES[1])
  const [word, setWord] = useState<number | null>(null)
  const stop = useRef<(() => void) | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const line = lines[at]

  // Reads the line at `at` while playing; at its end goes on to the next.
  useEffect(() => {
    if (!playing || !line) return
    setWord(null)
    stop.current = speakLine(line.text, {
      lang,
      rate,
      onWord: setWord,
      onEnd: () => {
        if (at + 1 < lines.length) setAt(at + 1)
        else setPlaying(false)
      },
    })
    return () => stop.current?.()
  }, [playing, at, rate, line, lang, lines.length])

  // Stops the voice when leaving the page.
  useEffect(() => () => stop.current?.(), [])

  // The line being read stays in view, and the reader's spot follows it.
  useEffect(() => {
    box.current?.querySelector('[data-now]')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    if (line) onPlace?.({ chapter: line.chapter, block: line.block })
  }, [at]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!lines.length) return null
  // A window of the text around the line being read.
  const from = Math.max(0, (line?.paragraph ?? 0) - 1)
  const shown = paragraphs.slice(from, from + 4)
  const go = (by: number) => setAt((n) => Math.min(lines.length - 1, Math.max(0, n + by)))

  return (
    <div className="flex flex-col gap-3">
      <div ref={box} lang={lang} className="max-h-56 overflow-y-auto rounded-control bg-surface px-4 py-3 text-[0.95rem] leading-relaxed">
        {shown.map((_, i) => {
          const paragraph = from + i
          return (
            <p key={paragraph} className="mb-2 last:mb-0">
              {lines.map((l, index) => {
                if (l.paragraph !== paragraph) return null
                const now = index === at
                return (
                  <span key={index}>
                    <button
                      type="button"
                      data-now={now ? '' : undefined}
                      onClick={() => {
                        setAt(index)
                        setPlaying(true)
                      }}
                      className={cx('read-line rounded-[0.35em] px-0.5 text-left transition-colors', now ? 'read-now text-fg' : index < at ? 'text-muted' : 'text-fg/85 hover:text-fg')}
                      style={now && playing ? { animationDuration: `${Math.max(1.5, l.text.length * 0.065 / rate)}s` } : undefined}
                    >
                      {now && word !== null ? <Words text={l.text} at={word} /> : l.text}
                    </button>{' '}
                  </span>
                )
              })}
            </p>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-ghost size-10 p-0" onClick={() => go(-1)} aria-label={t('listen.aloud.back')} title={t('listen.aloud.back')}>
          <SkipBack className="size-4" />
        </button>
        <button
          type="button"
          className={cx('bg-gradient-accent grid size-12 place-items-center rounded-full text-on-accent shadow-[var(--shadow-accent)] transition-transform hover:scale-105', playing && 'read-pulse')}
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? t('listen.aloud.pause') : t('listen.aloud.play')}
        >
          {playing ? <Pause className="size-5" weight="fill" /> : <Play className="size-5 translate-x-px" weight="fill" />}
        </button>
        <button type="button" className="btn btn-ghost size-10 p-0" onClick={() => go(1)} aria-label={t('listen.aloud.next')} title={t('listen.aloud.next')}>
          <SkipForward className="size-4" />
        </button>
        <div role="radiogroup" aria-label={t('listen.speed')} className="ml-auto flex gap-1">
          {RATES.map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={rate === value}
              onClick={() => setRate(value)}
              className={cx('min-h-9 rounded-full border px-3 text-sm font-semibold tabular-nums', rate === value ? 'border-accent bg-accent/12 text-fg' : 'border-line text-muted hover:text-fg')}
            >
              {value === RATES[1] ? '1×' : `${value === RATES[0] ? '0.8' : '1.2'}×`}
            </button>
          ))}
        </div>
      </div>
      <p className="text-xs text-subtle">{t('listen.aloud.where', { at: at + 1, count: lines.length })}</p>
    </div>
  )
}

/** The line with the word being said marked. */
function Words({ text, at }: { text: string; at: number }) {
  const end = text.slice(at).search(/[\s,.;:!?…"”»)]/)
  const stop = end < 0 ? text.length : at + end
  return (
    <>
      {text.slice(0, at)}
      <span className="read-word">{text.slice(at, stop)}</span>
      {text.slice(stop)}
    </>
  )
}
