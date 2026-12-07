import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Clock, FileUp, History, Play, Type, X } from '../icons'
import { clock, cueAt, parseCaptions, thumbOf, type Cue, type VideoItem } from '../../lib/videos'
import { wordAt } from '../../lib/reader/text'
import { Emoji } from '../Emoji'

/**
 * The subtitles of the video under the player: the line being said is lit and kept in view, a tap
 * on a word opens its card (with the line as the sentence), a tap on the time goes to that moment.
 * Subtitles come from the person: an .srt/.vtt file or pasted text (YouTube gives its own only to
 * the video's owner).
 */
export function CaptionsPane({
  captions,
  time,
  onSave,
  onSeek,
  onWord,
}: {
  captions: string | null
  time: number
  onSave: (text: string | null) => void
  onSeek: (at: number) => void
  onWord: (word: string, sentence: string, at: number) => void
}) {
  const { t } = useTranslation()
  const cues = useMemo(() => (captions ? parseCaptions(captions) : []), [captions])
  const now = cueAt(cues, time)
  const list = useRef<HTMLOListElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const [pasting, setPasting] = useState(false)
  const [draft, setDraft] = useState('')

  // The line being said stays in view.
  useEffect(() => {
    if (now < 0) return
    list.current?.querySelector(`[data-cue="${now}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [now])

  function pick(event: React.MouseEvent, cue: Cue) {
    const selection = window.getSelection()?.toString().replace(/\s+/g, ' ').trim()
    if (selection && selection.split(' ').length <= 60) {
      onWord(selection.replace(/^[^\p{L}]+|[^\p{L}.!?]+$/gu, ''), cue.text, cue.start)
      return
    }
    const d = document as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null; caretRangeFromPoint?: (x: number, y: number) => Range | null }
    const p = d.caretPositionFromPoint?.(event.clientX, event.clientY)
    const r = p ? null : d.caretRangeFromPoint?.(event.clientX, event.clientY)
    const node = p?.offsetNode ?? r?.startContainer
    const offset = p?.offset ?? r?.startOffset ?? 0
    if (!node || node.nodeType !== Node.TEXT_NODE) return
    const at = wordAt(node.textContent ?? '', offset)
    if (at) onWord(at.word, cue.text, cue.start)
  }

  if (!cues.length) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-4 text-center">
        {pasting ? (
          <div className="flex w-full max-w-md flex-col gap-2">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={t('focus.captions.pastePlaceholder')}
              className="input min-h-28 w-full resize-y text-sm"
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <button type="button" className="btn btn-ghost h-9 text-sm" onClick={() => setPasting(false)}>
                {t('common.cancel')}
              </button>
              <button type="button" className="btn btn-primary h-9 text-sm" disabled={!draft.trim()} onClick={() => onSave(draft)}>
                {t('focus.captions.use')}
              </button>
            </div>
          </div>
        ) : (
          <>
            <p className="max-w-sm text-sm text-muted">{t('focus.captions.empty')}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <button type="button" className="btn btn-secondary h-9 text-sm" onClick={() => file.current?.click()}>
                <FileUp className="size-4" />
                {t('focus.captions.file')}
              </button>
              <button type="button" className="btn btn-ghost h-9 text-sm" onClick={() => setPasting(true)}>
                <Type className="size-4" />
                {t('focus.captions.paste')}
              </button>
            </div>
            <input
              ref={file}
              type="file"
              accept=".srt,.vtt,.txt,text/vtt,text/plain"
              hidden
              onChange={async (e) => {
                const chosen = e.target.files?.[0]
                e.target.value = ''
                if (chosen) onSave((await chosen.text()).slice(0, 300000))
              }}
            />
          </>
        )}
      </div>
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-line/60 px-3 py-1.5 text-xs text-subtle">
        <span>{t('focus.captions.hint')}</span>
        <button type="button" onClick={() => onSave(null)} className="rounded-full px-2 py-0.5 hover:bg-surface hover:text-fg">
          {t('focus.captions.remove')}
        </button>
      </div>
      <ol ref={list} lang="en" className="min-h-0 flex-1 overflow-y-auto px-2 py-1.5">
        {cues.map((cue, index) => (
          <li
            key={index}
            data-cue={index}
            className={`flex gap-2 rounded-lg px-2 py-1 transition-colors duration-300 ${index === now ? 'bg-accent/15' : ''}`}
          >
            {!Number.isNaN(cue.start) && (
              <button type="button" onClick={() => onSeek(cue.start)} className="mt-0.5 shrink-0 text-[11px] font-medium text-subtle tabular-nums hover:text-accent">
                {clock(cue.start)}
              </button>
            )}
            <p onClick={(event) => pick(event, cue)} className={`cursor-text text-sm leading-relaxed select-text ${index === now ? 'text-fg' : 'text-fg/75'}`}>
              {cue.text}
            </p>
          </li>
        ))}
      </ol>
    </div>
  )
}

/** Before a video is chosen: what was being watched (to go on from where it stopped) and what is put aside. */
export function VideoHome({
  history,
  later,
  hint,
  onPlay,
  onForget,
}: {
  history: VideoItem[]
  later: VideoItem[]
  hint: string
  onPlay: (item: VideoItem) => void
  onForget: (item: VideoItem) => void
}) {
  const { t } = useTranslation()
  if (!history.length && !later.length) {
    return (
      <div className="grid h-full place-items-center p-6 text-center">
        <div className="flex max-w-xs flex-col items-center gap-2">
          <span className="text-4xl" aria-hidden="true">
            <Emoji e="▶️" />
          </span>
          <p className="text-sm text-muted">{hint}</p>
        </div>
      </div>
    )
  }
  const shelf = (title: string, icon: React.ReactNode, items: VideoItem[]) =>
    items.length > 0 && (
      <section className="mb-3">
        <h3 className="mb-1.5 flex items-center gap-1.5 px-1 text-xs font-semibold text-muted">
          {icon}
          {title}
        </h3>
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2">
          {items.map((item) => (
            <li key={`${item.kind}-${item.video_id}`} className="group relative">
              <button type="button" onClick={() => onPlay(item)} className="w-full text-left">
                <span className="relative block aspect-video overflow-hidden rounded-lg bg-surface">
                  <img src={thumbOf(item.video_id)} alt="" loading="lazy" className="size-full object-cover" />
                  <span className="absolute inset-0 grid place-items-center bg-black/0 transition-colors group-hover:bg-black/30">
                    <Play className="size-6 text-white opacity-0 drop-shadow transition-opacity group-hover:opacity-100" />
                  </span>
                  {item.kind === 'history' && item.position > 0 && (
                    <span className="absolute right-1 bottom-1 rounded bg-black/75 px-1 text-[10px] font-semibold text-white tabular-nums">{clock(item.position)}</span>
                  )}
                </span>
                <span className="mt-1 line-clamp-2 block text-xs leading-snug font-medium">{item.title || item.video_id}</span>
              </button>
              <button
                type="button"
                onClick={() => onForget(item)}
                aria-label={t('focus.videos.forget')}
                className="absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-black/60 text-white opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100"
              >
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      </section>
    )
  return (
    <div className="absolute inset-0 overflow-y-auto p-2">
      {shelf(t('focus.videos.later'), <Clock className="size-3.5" />, later)}
      {shelf(t('focus.videos.history'), <History className="size-3.5" />, history)}
    </div>
  )
}
