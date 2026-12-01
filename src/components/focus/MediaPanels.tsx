import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, BookMarked, BookmarkPlus, ExternalLink, House, LayoutGrid, Type, Pause, Play, RotateCcw, RotateCw, Search, SkipBack, SkipForward, Volume2, VolumeX } from '../icons'
import { Segmented, Select, Slider } from '../ui'
import { youtubeClose, youtubeControl, youtubeGo, youtubeHide, youtubePlace, type VideoAction, type VideoPanel } from '../../lib/desktop'
import { requestSync, useFocusSync } from '../../lib/focusSync'
import { GAMES, gameMeta } from '../../lib/games'
import { chime, playNoise, stopNoise } from '../../lib/noise'
import { isTauri } from '../../lib/platform'
import { clockTime } from '../../lib/time'
import { GameShell } from '../../pages/GamePage'
import { useFocus } from '../../stores/focus'
import { useLibrary } from '../../stores/library'
import { toast } from '../../stores/toast'
import { supabase } from '../../lib/supabase'
import { AnimatePresence } from 'motion/react'
import { WordSheet } from '../reader/WordSheet'
import { CaptionsPane, VideoHome } from './VideoExtras'
import { forgetVideo, loadVideos, saveWatched, setLater, videoInfo, videoItem, type VideoItem } from '../../lib/videos'

/** One of the games, picked in the panel, on the user's words. */
export function GamePanel() {
  const { t } = useTranslation()
  const { game, setGame } = useFocus()
  const meta = gameMeta(game) ?? GAMES[0]!
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-2 border-b border-line/60 p-3">
        <Select
          label={t('focus.game.pick')}
          value={meta.id}
          onChange={setGame}
          options={GAMES.map((g) => ({ value: g.id, label: `${g.emoji} ${t(`games.items.${g.id}.name`)}` }))}
          className="min-w-48"
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        <GameShell key={meta.id} meta={meta} embedded />
      </div>
    </div>
  )
}

/** A video or playlist from a pasted link (or a bare video id). */
function parseLink(link: string): { video?: string; list?: string } | null {
  const text = link.trim()
  try {
    const url = new URL(text)
    const list = url.searchParams.get('list') ?? undefined
    if (url.hostname === 'youtu.be') return { video: url.pathname.slice(1, 12) || undefined, list }
    if (/(^|\.)youtube\.com$/.test(url.hostname)) {
      if (url.pathname === '/watch') return { video: url.searchParams.get('v') ?? undefined, list }
      if (url.pathname === '/playlist' && list) return { list }
      const m = url.pathname.match(/^\/(shorts|embed|live)\/([\w-]{6,})/)
      return m?.[2] ? { video: m[2], list } : null
    }
  } catch {
    // Not a link.
  }
  return /^[\w-]{11}$/.test(text) ? { video: text } : null
}

const SPEEDS = [0.75, 1, 1.25, 1.5]

/**
 * YouTube, for lessons ("youtube") or for music ("music"), each with its own player buttons.
 * In the desktop app it is the real site (sign-in, subscriptions, search), a webview of the app
 * laid over this panel (src-tauri/src/focus.rs); it hides while something is on top of it, and
 * music keeps playing. In a browser YouTube can't be shown in a page, so a pasted link plays in
 * the embedded player, driven through its own API.
 */
export function VideoPanel({ id, covered }: { id: VideoPanel; covered: boolean }) {
  const { t } = useTranslation()
  const music = id === 'music'
  const body = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const [link, setLink] = useState('')
  const [embed, setEmbed] = useState<{ video?: string; list?: string } | null>(null)
  // Nothing plays until a link is opened (YouTube itself starts the music it opens).
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(false)
  const [volume, setVolume] = useState(music ? 40 : 80)
  const [speed, setSpeed] = useState(1)
  // Search in the browser (supabase/functions/youtube): results to pick from, or why there are none.
  const [results, setResults] = useState<YouTubeVideo[] | null>(null)
  const [searching, setSearching] = useState(false)
  const [searchState, setSearchState] = useState<'ok' | 'nokey' | 'failed'>('ok')
  const [lastQuery, setLastQuery] = useState('')
  const [showResults, setShowResults] = useState(false)
  const time = useRef(0)
  const [now, setNow] = useState(0)
  const [meta, setMeta] = useState<{ id: string; title: string; channel: string } | null>(null)
  const [startAt, setStartAt] = useState(0)
  const [captions, setCaptions] = useState<string | null>(null)
  const [showCaps, setShowCaps] = useState(false)
  const [history, setHistory] = useState<VideoItem[]>([])
  const [later, setLaterList] = useState<VideoItem[]>([])
  const [word, setWord] = useState<{ word: string; sentence: string; at: number } | null>(null)
  const isLater = Boolean(meta && later.some((item) => item.video_id === meta.id))

  async function refreshShelves() {
    const [h, l] = await Promise.all([loadVideos('history').catch(() => []), loadVideos('later').catch(() => [])])
    setHistory(h)
    setLaterList(l)
  }
  useEffect(() => {
    if (!isTauri) void refreshShelves()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // The time on screen for the subtitles, and where the video stopped, kept every 15 s.
  useEffect(() => {
    if (isTauri || !meta) return
    const tick = setInterval(() => setNow(time.current), 400)
    const keep = setInterval(() => {
      if (time.current > 5) void saveWatched({ video_id: meta.id, position: time.current })
    }, 15000)
    return () => {
      clearInterval(tick)
      clearInterval(keep)
      if (time.current > 5) void saveWatched({ video_id: meta.id, position: time.current })
    }
  }, [meta])

  /** Plays a video and brings its subtitles; it goes to the history, from where it stopped. */
  async function open(id: string, title = '', channel = '', start = 0) {
    setEmbed({ video: id })
    setStartAt(Math.floor(start))
    time.current = start
    setShowResults(false)
    setPlaying(true)
    setWord(null)
    setMeta({ id, title, channel })
    const item = await videoItem(id).catch(() => null)
    setCaptions(item?.captions ?? null)
    let info = { title: title || item?.title || '', channel: channel || item?.channel || '' }
    if (!info.title) info = (await videoInfo(id).catch(() => null)) ?? info
    setMeta({ id, ...info })
    await saveWatched({ video_id: id, title: info.title, channel: info.channel }).catch(() => {})
    void refreshShelves()
  }

  // The embedded player reports its time once asked to ("listening"); ±10 s needs it.
  useEffect(() => {
    if (isTauri) return
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== 'https://www.youtube-nocookie.com' || typeof event.data !== 'string') return
      try {
        const data = JSON.parse(event.data) as { event?: string; info?: { currentTime?: number; playerState?: number } }
        if (typeof data.info?.currentTime === 'number') time.current = data.info.currentTime
        if (data.info?.playerState === 1) setPlaying(true)
        if (data.info?.playerState === 2) setPlaying(false)
      } catch {
        // Not the player's message.
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  useEffect(() => {
    if (!isTauri) return
    if (covered) {
      void youtubeHide(id)
      return
    }
    let last = ''
    const place = () => {
      const box = body.current?.getBoundingClientRect()
      if (!box || box.width < 10 || box.height < 10) return
      const key = [box.left, box.top, box.width, box.height].map(Math.round).join()
      if (key === last) return
      last = key
      void youtubePlace(id, { x: box.left, y: box.top, width: box.width, height: box.height }).catch(() => {})
    }
    place()
    // The panel moves with the layout and the window; follow it.
    const timer = setInterval(place, 250)
    return () => {
      clearInterval(timer)
      void youtubeHide(id)
    }
  }, [covered, id])

  // Closing the panel (not just hiding it) stops its sound and frees its memory.
  useEffect(() => () => void youtubeClose(id).catch(() => {}), [id])

  /** The embedded player's own API (www.youtube-nocookie.com with enablejsapi=1). */
  function command(func: string, args: unknown[] = []) {
    frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), 'https://www.youtube-nocookie.com')
  }

  function control(action: VideoAction, value?: number) {
    if (isTauri) return void youtubeControl(id, action, value).catch(() => {})
    if (action === 'toggle') command(playing ? 'pauseVideo' : 'playVideo')
    else if (action === 'mute') command(muted ? 'unMute' : 'mute')
    else if (action === 'volume') command('setVolume', [Math.round((value ?? 0.5) * 100)])
    else if (action === 'speed') command('setPlaybackRate', [value ?? 1])
    else if (action === 'next') command('nextVideo')
    else if (action === 'previous') command('previousVideo')
    else if (action === 'seek') command('seekTo', [Math.max(0, time.current + (value ?? 0)), true])
  }

  function go() {
    if (!link.trim()) return
    const parsed = parseLink(link)
    if (isTauri) {
      const to = parsed?.video ? `https://www.youtube.com/watch?v=${parsed.video}${parsed.list ? `&list=${parsed.list}` : ''}` : parsed?.list ? `https://www.youtube.com/playlist?list=${parsed.list}` : link
      void youtubeGo(id, to).catch(() => toast(t('focus.youtube.bad'), 'error'))
    } else {
      if (!parsed) {
        void search(link.trim())
        setLink('')
        return
      }
      if (parsed.video) {
        void open(parsed.video)
        setLink('')
        return
      }
      setEmbed(parsed)
      setMeta(null)
      setShowResults(false)
    }
    setPlaying(true)
    setLink('')
  }

  async function search(query: string) {
    if (!supabase) return
    setSearching(true)
    setShowResults(true)
    setLastQuery(query)
    try {
      const { data, error } = await supabase.functions.invoke<{ available?: boolean; failed?: boolean; videos?: YouTubeVideo[] }>('youtube', { body: { q: query, music } })
      if (error || !data) throw error ?? new Error('search')
      if (!data.available) setSearchState('nokey')
      else if (data.failed) setSearchState('failed')
      else setSearchState('ok')
      setResults(data.videos ?? [])
    } catch {
      setSearchState('failed')
      setResults([])
    } finally {
      setSearching(false)
    }
  }

  function play(video: YouTubeVideo) {
    void open(video.id, video.title, video.channel)
  }

  const src = embed
    ? `https://www.youtube-nocookie.com/embed/${embed.video ?? 'videoseries'}?enablejsapi=1&rel=0&autoplay=1${startAt > 0 ? `&start=${startAt}` : ''}&origin=${encodeURIComponent(window.location.origin)}${embed.list ? `&list=${embed.list}` : ''}`
    : null
  const button = 'grid size-8 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-surface hover:text-fg'

  return (
    <div className="flex h-full min-h-0 flex-col">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          go()
        }}
        className="flex items-center gap-1.5 border-b border-line/60 p-2"
      >
        {isTauri && (
          <>
            <button type="button" className={button} onClick={() => void youtubeGo(id, 'back')} aria-label={t('focus.youtube.back')}>
              <ArrowLeft className="size-4" />
            </button>
            <button type="button" className={button} onClick={() => void youtubeGo(id, 'home')} aria-label={t('focus.youtube.home')}>
              <House className="size-4" />
            </button>
          </>
        )}
        <div className="relative min-w-0 flex-1">
          {!isTauri && <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-subtle" />}
          <input
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder={t(isTauri ? (music ? 'focus.youtube.pasteMusic' : 'focus.youtube.paste') : music ? 'focus.youtube.searchMusic' : 'focus.youtube.search')}
            className={`input h-8 w-full text-sm ${isTauri ? '' : 'pl-8'}`}
          />
        </div>
        {!isTauri && results && !showResults && (
          <button type="button" className={button} onClick={() => setShowResults(true)} aria-label={t('focus.youtube.results')} title={t('focus.youtube.results')}>
            <LayoutGrid className="size-4" />
          </button>
        )}
      </form>

      <div ref={body} className="relative min-h-0 flex-1 overflow-hidden bg-black/40">
        {isTauri ? (
          covered && <p className="grid h-full place-items-center p-4 text-center text-sm text-muted">{t('focus.youtube.paused')}</p>
        ) : showResults ? (
          <SearchResults
            videos={results ?? []}
            searching={searching}
            state={searchState}
            query={lastQuery}
            music={music}
            onPick={play}
            onClose={src ? () => setShowResults(false) : undefined}
          />
        ) : src ? (
          <div className="flex h-full flex-col">
          <div className="relative min-h-0 flex-1">
          <iframe
            ref={frame}
            className="absolute inset-0 size-full"
            src={src}
            title={music ? t('focus.panels.music') : 'YouTube'}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
            onLoad={() => frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening' }), 'https://www.youtube-nocookie.com')}
          />
          </div>
          {showCaps && meta && (
            <div className="h-[42%] min-h-32 border-t border-line/60 bg-bg">
              <CaptionsPane
                captions={captions}
                time={now}
                onSave={(text) => {
                  setCaptions(text)
                  void saveWatched({ video_id: meta.id, captions: text })
                }}
                onSeek={(at) => {
                  command('seekTo', [at, true])
                  time.current = at
                }}
                onWord={(found, sentence, at) => {
                  command('pauseVideo')
                  setPlaying(false)
                  setWord({ word: found, sentence, at: Number.isNaN(at) ? time.current : at })
                }}
              />
            </div>
          )}
          </div>
        ) : (
          <VideoHome
            history={history}
            later={later}
            hint={t(music ? 'focus.youtube.webMusic' : 'focus.youtube.web')}
            onPlay={(item) => void open(item.video_id, item.title, item.channel, item.kind === 'history' ? item.position : 0)}
            onForget={(item) => void forgetVideo(item.video_id, item.kind).then(refreshShelves)}
          />
        )}
      </div>

      <AnimatePresence>
        {word && meta && (
          <WordSheet
            key={`${word.word}|${word.sentence}`}
            video={{ id: meta.id, title: meta.title || 'YouTube', at: word.at }}
            tapped={{ word: word.word, sentence: word.sentence, passage: word.word.split(' ').length > 6 }}
            onClose={() => setWord(null)}
            onStep={{ prev: null, next: null }}
            onLookup={(next) => setWord({ ...word, word: next, sentence: '' })}
          />
        )}
      </AnimatePresence>

      {/* The player's own buttons, so the video can be steered without reaching into it. */}
      <div className="flex items-center gap-1 border-t border-line/60 px-2 py-1.5">
        {music && (
          <button type="button" className={button} onClick={() => control('previous')} aria-label={t('focus.player.previous')}>
            <SkipBack className="size-4" />
          </button>
        )}
        {!music && (
          <button type="button" className={button} onClick={() => control('seek', -10)} aria-label={t('focus.player.back10')} title={t('focus.player.back10')}>
            <RotateCcw className="size-4" />
          </button>
        )}
        <button
          type="button"
          className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-white shadow-[var(--shadow-accent)] transition-transform hover:scale-105 active:scale-95"
          onClick={() => {
            control('toggle')
            setPlaying((p) => !p)
          }}
          aria-label={t(playing ? 'focus.timer.pause' : 'focus.timer.start')}
        >
          {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
        </button>
        {music ? (
          <button type="button" className={button} onClick={() => control('next')} aria-label={t('focus.player.next')}>
            <SkipForward className="size-4" />
          </button>
        ) : (
          <button type="button" className={button} onClick={() => control('seek', 10)} aria-label={t('focus.player.forward10')} title={t('focus.player.forward10')}>
            <RotateCw className="size-4" />
          </button>
        )}
        {!music && (
          <button
            type="button"
            className="h-8 shrink-0 rounded-full px-2.5 text-xs font-semibold text-muted tabular-nums hover:bg-surface hover:text-fg"
            onClick={() => {
              const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length] ?? 1
              setSpeed(next)
              control('speed', next)
            }}
            title={t('focus.player.speed')}
          >
            {speed}×
          </button>
        )}
        {!isTauri && meta && !music && (
          <button
            type="button"
            className={`${button} ${showCaps ? 'bg-accent/15 text-accent' : ''}`}
            onClick={() => setShowCaps((v) => !v)}
            aria-pressed={showCaps}
            aria-label={t('focus.captions.title')}
            title={t('focus.captions.title')}
          >
            <Type className="size-4" />
          </button>
        )}
        {!isTauri && meta && (
          <button
            type="button"
            className={`${button} ${isLater ? 'text-accent' : ''}`}
            onClick={() => void setLater({ video_id: meta.id, title: meta.title, channel: meta.channel }, !isLater).then(refreshShelves)}
            aria-pressed={isLater}
            aria-label={t('focus.videos.later')}
            title={t(isLater ? 'focus.videos.unlater' : 'focus.videos.toLater')}
          >
            <BookmarkPlus className="size-4" weight={isLater ? 'fill' : 'regular'} />
          </button>
        )}
        <button
          type="button"
          className={`${button} ml-auto`}
          onClick={() => {
            control('mute')
            setMuted((m) => !m)
          }}
          aria-label={t('focus.player.mute')}
        >
          {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
        </button>
        <div className="w-24 shrink-0">
          <Slider
            label={t('focus.player.volume')}
            value={volume}
            min={0}
            max={100}
            step={5}
            onChange={(v) => {
              setVolume(v)
              setMuted(false)
              control('volume', v / 100)
            }}
          />
        </div>
      </div>
    </div>
  )
}

type YouTubeVideo = { id: string; title: string; channel: string; thumb: string; published: string }

/** Search results to pick a video from; without a YouTube key, a way to search on youtube.com. */
function SearchResults({
  videos,
  searching,
  state,
  query,
  music,
  onPick,
  onClose,
}: {
  videos: YouTubeVideo[]
  searching: boolean
  state: 'ok' | 'nokey' | 'failed'
  query: string
  music: boolean
  onPick: (video: YouTubeVideo) => void
  onClose?: () => void
}) {
  const { t } = useTranslation()
  const outside = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`
  return (
    <div className="absolute inset-0 overflow-y-auto bg-bg/95 p-2">
      <div className="mb-2 flex items-center justify-between gap-2 px-1">
        <p className="truncate text-xs text-muted">{searching ? t('focus.youtube.searching') : t('focus.youtube.resultsFor', { query })}</p>
        {onClose && (
          <button type="button" onClick={onClose} className="rounded-full px-2.5 py-1 text-xs font-semibold text-muted hover:bg-surface hover:text-fg">
            {t('focus.youtube.backToVideo')}
          </button>
        )}
      </div>
      {searching ? (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-2">
          {Array.from({ length: 6 }, (_, i) => (
            <li key={i} className="aspect-video animate-pulse rounded-lg bg-surface" />
          ))}
        </ul>
      ) : state !== 'ok' || videos.length === 0 ? (
        <div className="grid place-items-center gap-3 p-6 text-center">
          <p className="max-w-xs text-sm text-muted">
            {state === 'nokey' ? t('focus.youtube.noKey') : state === 'failed' ? t('focus.youtube.searchFailed') : t('focus.youtube.nothing')}
          </p>
          <a href={outside} target="_blank" rel="noreferrer" className="btn btn-secondary h-9 text-sm">
            {t('focus.youtube.openSearch')}
            <ExternalLink className="size-3.5" />
          </a>
        </div>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-2">
          {videos.map((video) => (
            <li key={video.id}>
              <button type="button" onClick={() => onPick(video)} className="group w-full text-left">
                <span className="relative block aspect-video overflow-hidden rounded-lg bg-surface">
                  <img src={video.thumb} alt="" loading="lazy" className="size-full object-cover transition-transform duration-300 group-hover:scale-105" />
                  <span className="absolute inset-0 grid place-items-center bg-black/0 transition-colors group-hover:bg-black/30">
                    <Play className="size-7 text-white opacity-0 drop-shadow transition-opacity group-hover:opacity-100" />
                  </span>
                </span>
                <span className="mt-1 line-clamp-2 block text-xs leading-snug font-medium">{video.title}</span>
                <span className="block truncate text-[11px] text-subtle">{music ? '♪ ' : ''}{video.channel}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** The time, big, and the date under it. */
export function ClockPanel() {
  const { i18n } = useTranslation()
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])
  return (
    <div className="grid h-full place-items-center p-3 text-center [container-type:size]">
      <div>
        <div className="font-display font-semibold tracking-tight tabular-nums" style={{ fontSize: 'clamp(1.5rem, 32cqmin, 7rem)', lineHeight: 1 }}>
          {clockTime(now.getHours(), now.getMinutes(), i18n.language)}
        </div>
        <div className="mt-1 text-sm text-muted capitalize">{now.toLocaleDateString(i18n.language, { weekday: 'long', day: 'numeric', month: 'long' })}</div>
      </div>
    </div>
  )
}

/** Words of the user's own on the screen: a goal, a quote, a reminder. Click to change them. */
export function TextPanel() {
  const { t } = useTranslation()
  const { label, setLabel } = useFocus()
  const [editing, setEditing] = useState(false)
  return editing || !label ? (
    <textarea
      autoFocus={editing}
      value={label}
      onChange={(e) => setLabel(e.target.value)}
      onBlur={() => setEditing(false)}
      placeholder={t('focus.text.placeholder')}
      className="size-full resize-none bg-transparent p-4 text-center font-display text-2xl font-semibold outline-none placeholder:text-subtle/60"
    />
  ) : (
    <button type="button" onClick={() => setEditing(true)} className="grid size-full place-items-center p-4 text-center [container-type:size]" title={t('focus.text.edit')}>
      <span className="font-display font-semibold whitespace-pre-line" style={{ fontSize: 'clamp(1rem, 14cqmin, 4rem)', lineHeight: 1.15 }}>
        {label}
      </span>
    </button>
  )
}

/** Free notes; a selected piece (or the first line) can become a rule in the table. */
export function NotesPanel() {
  const { t } = useTranslation()
  const { notes, setNotes } = useFocus()
  const saveRule = useLibrary((s) => s.saveRule)
  const box = useRef<HTMLTextAreaElement>(null)

  async function toRule() {
    const el = box.current
    const picked = el && el.selectionEnd > el.selectionStart ? notes.slice(el.selectionStart, el.selectionEnd) : notes.split('\n').find((line) => line.trim()) ?? ''
    const lines = picked.trim().split('\n')
    const rule = lines[0]?.trim().slice(0, 200)
    if (!rule) return toast(t('focus.notes.empty'), 'error')
    try {
      await saveRule({ rule, topic: '', explanation: lines.slice(1).join('\n').trim().slice(0, 2000), examples: '' })
      requestSync()
      toast(t('focus.notes.saved'), 'ok', '📌')
    } catch {
      toast(t('errors.generic'), 'error')
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <textarea
        ref={box}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder={t('focus.notes.placeholder')}
        className="min-h-0 flex-1 resize-none bg-transparent p-4 text-sm leading-relaxed outline-none placeholder:text-subtle/70"
      />
      <div className="flex items-center gap-2 border-t border-line/60 px-3 py-2">
        <span className="text-xs text-subtle">{t('focus.notes.local')}</span>
        <button type="button" className="btn btn-ghost ml-auto h-8 px-3 text-xs" onClick={() => void toRule()}>
          <BookMarked className="size-3.5" />
          {t('focus.notes.toRule')}
        </button>
      </div>
    </div>
  )
}

/** Pomodoro: work, then a short rest; the words added this session; and background sound. */
export function TimerPanel() {
  const { t } = useTranslation()
  const { work, rest, setTimer, noise, setNoise } = useFocus()
  const added = useFocusSync((s) => s.added)
  const [mode, setMode] = useState<'work' | 'rest'>('work')
  const [left, setLeft] = useState(work * 60)
  const [running, setRunning] = useState(false)
  const [focused, setFocused] = useState(0)

  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => {
      setLeft((s) => {
        if (s > 1) return s - 1
        chime()
        const next = mode === 'work' ? 'rest' : 'work'
        setMode(next)
        return (next === 'work' ? work : rest) * 60
      })
      if (mode === 'work') setFocused((s) => s + 1)
    }, 1000)
    return () => clearInterval(timer)
  }, [running, mode, work, rest])

  useEffect(() => {
    if (noise === 'off') stopNoise()
    else playNoise(noise)
    return () => stopNoise()
  }, [noise])

  const total = (mode === 'work' ? work : rest) * 60
  const share = 1 - left / total
  const mm = String(Math.floor(left / 60)).padStart(2, '0')
  const ss = String(left % 60).padStart(2, '0')

  return (
    <div className="flex h-full flex-col items-center gap-3 overflow-y-auto p-4">
      <div className="relative grid size-36 shrink-0 place-items-center">
        <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
          <circle cx="50" cy="50" r="45" fill="none" stroke="var(--line)" strokeWidth="5" />
          <circle cx="50" cy="50" r="45" fill="none" stroke={mode === 'work' ? 'var(--accent)' : 'var(--success)'} strokeWidth="5" strokeLinecap="round" strokeDasharray={`${share * 283} 283`} />
        </svg>
        <div className="text-center">
          <div className="font-display text-3xl font-semibold tabular-nums">
            {mm}:{ss}
          </div>
          <div className="text-[11px] font-semibold tracking-wide text-subtle uppercase">{t(mode === 'work' ? 'focus.timer.work' : 'focus.timer.rest')}</div>
        </div>
      </div>
      <div className="flex gap-2">
        <button type="button" className="btn btn-primary h-9 px-4 text-sm" onClick={() => setRunning((r) => !r)}>
          {running ? <Pause className="size-4" /> : <Play className="size-4" />}
          {t(running ? 'focus.timer.pause' : 'focus.timer.start')}
        </button>
        <button
          type="button"
          className="btn btn-ghost size-9 p-0"
          aria-label={t('focus.timer.reset')}
          onClick={() => {
            setRunning(false)
            setMode('work')
            setLeft(work * 60)
          }}
        >
          <RotateCcw className="size-4" />
        </button>
      </div>
      <div className="grid w-full grid-cols-2 gap-2 text-center">
        <div className="rounded-control bg-surface/60 p-2">
          <div className="font-display text-xl font-semibold">{added}</div>
          <div className="text-[11px] text-subtle">{t('focus.timer.added')}</div>
        </div>
        <div className="rounded-control bg-surface/60 p-2">
          <div className="font-display text-xl font-semibold">{Math.floor(focused / 60)}</div>
          <div className="text-[11px] text-subtle">{t('focus.timer.minutes')}</div>
        </div>
      </div>
      <div className="flex w-full flex-col gap-2">
        <span className="text-[11px] font-semibold tracking-wide text-subtle uppercase">{t('focus.timer.length')}</span>
        <Segmented
          label={t('focus.timer.length')}
          value={`${work}/${rest}`}
          onChange={(value) => {
            const [w = 25, r = 5] = value.split('/').map(Number)
            setTimer(w, r)
            if (!running) setLeft((mode === 'work' ? w : r) * 60)
          }}
          options={['15/3', '25/5', '45/10', '60/15'].map((v) => ({ value: v, label: v.replace('/', ' · ') }))}
        />
        <span className="mt-1 text-[11px] font-semibold tracking-wide text-subtle uppercase">{t('focus.timer.sound')}</span>
        <Segmented
          label={t('focus.timer.sound')}
          value={noise}
          onChange={setNoise}
          options={(['off', 'brown', 'rain', 'white'] as const).map((v) => ({ value: v, label: t(`focus.timer.noise.${v}`) }))}
        />
      </div>
    </div>
  )
}
