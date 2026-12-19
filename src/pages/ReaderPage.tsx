import { useEffect, useRef, useState } from 'react'
import { DEMO_DOC, DEMO_ID } from '../lib/reader/demo'
import { GuestNotice } from '../components/GuestNotice'
import { Link, useNavigate, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, BookOpen, BookText, Captions, Check, CloudOff, Download, Headphones, ImagePlus, Loader2, Monitor, Palette, PenLine, Plus, Share, Sparkles, Trash2, Upload, X } from '../components/icons'
import { createShare, saveToDevice } from '../lib/reader/share'
import { confirmDialog } from '../components/Confirm'
import { Field, Modal } from '../components/Modal'
import { ReaderView } from '../components/reader/ReaderView'
import { Card, Reveal, Segmented, Select, Slider, Switch } from '../components/ui'
import { cloudUsage } from '../lib/reader/files'
import { ACCEPT } from '../lib/reader/parse'
import { useViewer } from '../lib/viewer'
import { cx } from '../lib/cx'
import { LangFlag } from '../components/LangFlag'
import { subtitlePages, youTubeId } from '../lib/reader/subtitles'
import { supabase } from '../lib/supabase'
import { LANG_INFO, readTarget, TARGET_LANGS, targetLang, type TargetLang } from '../lib/target'
import { findBook, type FoundBook } from '../lib/reader/comprehension'
import { useLibrary } from '../stores/library'
import { shareLink } from '../components/ShareSheet'
import { useReader, useReaderLook, type Place, type ReaderDoc, type ReaderTheme } from '../stores/reader'
import { toast } from '../stores/toast'
import { Emoji } from '../components/Emoji'

const formatSize = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`)

/** Signed-in users only: the reader keeps books and words per account. */
/** Without an account: a short story to try the reader on, then the usual account card. */
function SignInFirst() {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col gap-4">
      <Card glow className="mx-auto flex w-full max-w-xl flex-col items-center gap-4 py-10 text-center">
        <span className="bg-gradient-accent grid size-16 place-items-center rounded-full text-on-accent" aria-hidden="true">
          <Emoji e="📖" plain className="size-8" />
        </span>
        <h1 className="font-display text-2xl font-semibold">{t('reader.demoTitle')}</h1>
        <p className="max-w-md text-muted">{t('reader.demoText')}</p>
        <Link to={`/reader/${DEMO_ID}`} className="btn btn-primary h-12 px-6">
          <BookOpen className="size-5" />
          {t('reader.demoOpen')}
        </Link>
      </Card>
      <GuestNotice title={t('reader.guestTitle')} text={t('reader.signIn')} />
    </div>
  )
}

/**
 * The reader's shelf: books (EPUB, MOBI/AZW3, FB2, PDF, DOCX, TXT, HTML) and photographed pages,
 * each kept on this device or in the cloud, as the user chooses.
 */
export function ReaderPage() {
  const { t } = useTranslation()
  const viewer = useViewer()
  const navigate = useNavigate()
  const { docs, loaded, load, here } = useReader()
  const [usage, setUsage] = useState<{ used: number; limit: number } | null>(null)
  const [adding, setAdding] = useState<{ files: File[]; photos: boolean } | null>(null)
  const [subtitles, setSubtitles] = useState(false)
  const bookInput = useRef<HTMLInputElement>(null)
  const cameraInput = useRef<HTMLInputElement>(null)
  const galleryInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (viewer.isGuest) return
    void load().catch(() => toast(t('errors.generic'), 'error'))
    void cloudUsage().then(setUsage).catch(() => {})
  }, [viewer.isGuest]) // eslint-disable-line react-hooks/exhaustive-deps

  if (viewer.isGuest) return <SignInFirst />

  const pickFiles = (photos: boolean) => (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.target.files ?? [])]
    event.target.value = ''
    if (files.length) setAdding((current) => (photos && current?.photos ? { files: [...current.files, ...files], photos } : { files, photos }))
  }

  return (
    <div className="flex w-full flex-col gap-6">
      <Reveal>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-semibold">{t('reader.title')}</h1>
            <p className="mt-1 max-w-xl text-muted">{t('reader.intro')}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" onClick={() => bookInput.current?.click()}>
              <Upload className="size-4" />
              {t('reader.addBook')}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => cameraInput.current?.click()}>
              <ImagePlus className="size-4" />
              {t('reader.takePhotos')}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => galleryInput.current?.click()}>
              <Plus className="size-4" />
              {t('reader.pickPhotos')}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setSubtitles(true)}>
              <Captions className="size-4" />
              {t('reader.subs.button')}
            </button>
          </div>
        </div>
      </Reveal>
      <input ref={bookInput} type="file" accept={ACCEPT} hidden onChange={pickFiles(false)} />
      <input ref={cameraInput} type="file" accept="image/*" capture="environment" hidden onChange={pickFiles(true)} />
      <input ref={galleryInput} type="file" accept="image/*" multiple hidden onChange={pickFiles(true)} />

      {usage && (
        <Reveal delay={0.03}>
          <div className="flex items-center gap-3 text-xs text-muted">
            <span className="shrink-0">{t('reader.cloud', { used: formatSize(usage.used), limit: formatSize(usage.limit) })}</span>
            <div className="h-1.5 max-w-60 flex-1 overflow-hidden rounded-full bg-line">
              <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, (usage.used / Math.max(1, usage.limit)) * 100)}%` }} />
            </div>
          </div>
        </Reveal>
      )}

      {!loaded ? (
        <div className="grid min-h-40 place-items-center">
          <Loader2 className="size-7 animate-spin text-accent" />
        </div>
      ) : docs.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 py-12 text-center">
          <BookText className="size-10 text-accent" />
          <p className="max-w-md text-muted">{t('reader.empty')}</p>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {docs.map((doc, i) => (
            <Reveal key={doc.id} delay={Math.min(i, 8) * 0.03}>
              <DocCard doc={doc} here={here[doc.id] ?? false} onOpen={() => void navigate(`/reader/${doc.id}`)} />
            </Reveal>
          ))}
        </div>
      )}

      <SubtitlesDialog
        open={subtitles}
        onClose={() => setSubtitles(false)}
        onDone={(doc) => {
          setSubtitles(false)
          void navigate(`/reader/${doc.id}`)
        }}
      />

      <AddDialog
        adding={adding}
        onMorePhotos={() => cameraInput.current?.click()}
        onClose={() => setAdding(null)}
        onDone={(doc) => {
          setAdding(null)
          void cloudUsage().then(setUsage).catch(() => {})
          void navigate(`/reader/${doc.id}`)
        }}
      />
    </div>
  )
}

function DocCard({ doc, here, onOpen }: { doc: ReaderDoc; here: boolean; onOpen: () => void }) {
  const { t } = useTranslation()
  const { remove, file } = useReader()
  const [renaming, setRenaming] = useState(false)
  const [busy, setBusy] = useState<'save' | 'share' | null>(null)

  /** The cloud book's file saved to this device (and kept here for reading offline). */
  async function download() {
    setBusy('save')
    try {
      const blob = await file(doc)
      if (!blob) return toast(t('reader.elsewhere'), 'error')
      saveToDevice(blob, doc.file_path?.split('/').pop()?.replace(/^[0-9a-f-]+/, doc.title.replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 80)) ?? `${doc.title}.${doc.kind}`)
      toast(t('reader.downloaded'), 'ok', '⬇️')
    } catch {
      toast(t('errors.generic'), 'error')
    } finally {
      setBusy(null)
    }
  }

  async function shareBook() {
    setBusy('share')
    try {
      const url = await createShare(doc.id, '', 0, 0)
      shareLink(url, t('reader.share.bookText', { title: doc.title }))
    } catch {
      toast(t('errors.generic'), 'error')
    } finally {
      setBusy(null)
    }
  }
  const elsewhere = doc.place === 'device' && !here && doc.kind !== 'photos' && doc.kind !== 'subtitles'
  const share = Math.round((doc.progress.share ?? 0) * 100)

  async function del() {
    const ok = await confirmDialog({ title: t('reader.deleteTitle', { title: doc.title }), text: t(doc.place === 'cloud' ? 'reader.deleteCloud' : 'reader.deleteDevice'), confirm: t('focus.table.delete'), tone: 'danger' })
    if (!ok) return
    await remove(doc).catch(() => toast(t('errors.generic'), 'error'))
  }

  return (
    <Card className="group flex h-full flex-col gap-3" padding="p-4">
      <button type="button" onClick={onOpen} disabled={elsewhere} className="flex flex-1 items-start gap-3 text-left disabled:cursor-not-allowed">
        <span className="grid size-12 shrink-0 place-items-center rounded-control bg-accent/15 text-2xl" aria-hidden="true">
          <Emoji e={doc.kind === 'photos' ? '📷' : doc.kind === 'subtitles' ? '🎬' : doc.kind === 'pdf' ? '📄' : '📘'} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 font-semibold">{doc.title}</span>
          {doc.author && <span className="mt-0.5 block truncate text-sm text-muted">{doc.author}</span>}
          <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-subtle">
            <span className="inline-flex items-center gap-1">
              {doc.place === 'cloud' ? <Download className="size-3.5" /> : <Monitor className="size-3.5" />}
              {t(doc.place === 'cloud' ? 'reader.inCloud' : 'reader.onDevice')}
            </span>
            <span>{doc.kind === 'subtitles' ? t('reader.subs.kind') : doc.kind.toUpperCase()}</span>
            {doc.lang !== 'en' && <LangFlag lang={doc.lang} className="h-3 w-[18px]" />}
            <span>{formatSize(doc.size_bytes)}</span>
            {doc.words_added > 0 && <span>{t('reader.wordsAdded', { count: doc.words_added })}</span>}
          </span>
        </span>
      </button>
      {!elsewhere && (
        <span className="flex flex-wrap gap-1.5">
          <Link to={`/quest/${doc.id}`} className="inline-flex items-center gap-1.5 rounded-full bg-accent/12 px-3 py-1.5 text-xs font-semibold text-accent hover:bg-accent/20" title={t('quest.hint')}>
            <Sparkles className="size-3.5" />
            {t('quest.button')}
          </Link>
          <Link to={`/vocab/${doc.id}`} className="inline-flex items-center gap-1.5 rounded-full bg-accent/12 px-3 py-1.5 text-xs font-semibold text-accent hover:bg-accent/20" title={t('vocab.hint')}>
            <BookText className="size-3.5" />
            {t('vocab.button')}
          </Link>
          <Link to={`/listen/${doc.id}`} className="inline-flex items-center gap-1.5 rounded-full bg-accent/12 px-3 py-1.5 text-xs font-semibold text-accent hover:bg-accent/20" title={t('listen.hint')}>
            <Headphones className="size-3.5" />
            {t('listen.button')}
          </Link>
        </span>
      )}
      <EditDocDialog doc={doc} open={renaming} onClose={() => setRenaming(false)} />
      {elsewhere && (
        <p className="flex items-center gap-1.5 text-xs text-muted">
          <CloudOff className="size-3.5" />
          {t('reader.elsewhereShort')}
        </p>
      )}
      <div className="flex items-center gap-2">
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-accent" style={{ width: `${share}%` }} />
        </div>
        <span className="w-9 text-right text-[11px] text-subtle tabular-nums">{share}%</span>
        {doc.place === 'cloud' && doc.kind !== 'photos' && doc.kind !== 'subtitles' && (
          <button type="button" onClick={() => void download()} disabled={busy !== null} aria-label={t('reader.download')} title={t('reader.download')} className="rounded-md p-1 text-subtle hover:bg-surface hover:text-fg">
            {busy === 'save' ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
          </button>
        )}
        <button type="button" onClick={() => void shareBook()} disabled={busy !== null} aria-label={t('reader.share.book')} title={t('reader.share.book')} className="rounded-md p-1 text-subtle hover:bg-surface hover:text-fg">
          {busy === 'share' ? <Loader2 className="size-4 animate-spin" /> : <Share className="size-4" />}
        </button>
        <button type="button" onClick={() => setRenaming(true)} aria-label={t('focus.menu.rename')} className="rounded-md p-1 text-subtle hover:bg-surface hover:text-fg">
          <PenLine className="size-4" />
        </button>
        <button type="button" onClick={() => void del()} aria-label={t('focus.table.delete')} className="rounded-md p-1 text-subtle hover:bg-surface hover:text-danger">
          <Trash2 className="size-4" />
        </button>
      </div>
    </Card>
  )
}

/** The title and the author of a book, as the user wants them shown. */
export function EditDocDialog({ doc, open, onClose }: { doc: ReaderDoc; open: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  const rename = useReader((s) => s.rename)
  const setLang = useReader((s) => s.setLang)
  const [lang, setLangChoice] = useState<TargetLang>(doc.lang)
  const [title, setTitle] = useState(doc.title)
  const [author, setAuthor] = useState(doc.author)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setTitle(doc.title)
    setAuthor(doc.author)
    setLangChoice(doc.lang)
  }, [open, doc.title, doc.author, doc.lang])

  async function save() {
    setBusy(true)
    try {
      await rename(doc, title, author)
      if (lang !== doc.lang) await setLang(doc, lang)
      onClose()
    } catch {
      toast(t('errors.generic'), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('reader.editTitle')}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="button" className="btn btn-primary" disabled={busy || !title.trim()} onClick={() => void save()}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
            {t('reader.saveEdit')}
          </button>
        </>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <Field label={t('reader.bookTitle')}>
          <input className="input h-10 w-full" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} autoFocus />
        </Field>
        <Field label={t('reader.bookAuthor')}>
          <input className="input h-10 w-full" value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={300} />
        </Field>
        <LangPicker value={lang} onChange={setLangChoice} />
      </form>
    </Modal>
  )
}

/** Where to keep what was picked, and for photos a title; then read it in. */
function AddDialog({ adding, onMorePhotos, onClose, onDone }: { adding: { files: File[]; photos: boolean } | null; onMorePhotos: () => void; onClose: () => void; onDone: (doc: ReaderDoc) => void }) {
  const { t } = useTranslation()
  const { addFile, addPhotos } = useReader()
  const [place, setPlace] = useState<Place>('device')
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<string | null>(null)
  const [thumbs, setThumbs] = useState<string[]>([])
  const [book, setBook] = useState<FoundBook | null>(null)
  const [looking, setLooking] = useState(false)

  /** Gemini looks at the first photo and names the book it comes from. */
  async function lookUpBook() {
    const photo = adding?.files[0]
    if (!photo || looking) return
    setLooking(true)
    setBook(null)
    try {
      const reply = await findBook(photo, readTarget(targetLang()))
      if (reply.state !== 'ok') return toast(t(`reader.book.${reply.state}`), 'error')
      setBook(reply.result)
      if (reply.result.found) setTitle([reply.result.title, reply.result.author].filter(Boolean).join(' — '))
    } catch {
      toast(t('reader.book.failed'), 'error')
    } finally {
      setLooking(false)
    }
  }

  useEffect(() => {
    if (!adding?.photos) return setThumbs([])
    const urls = adding.files.map((f) => URL.createObjectURL(f))
    setThumbs(urls)
    return () => urls.forEach((u) => URL.revokeObjectURL(u))
  }, [adding])

  useEffect(() => {
    if (!adding) {
      setBusy(false)
      setProgress(null)
      setTitle('')
      setBook(null)
    }
  }, [adding])

  async function go() {
    if (!adding) return
    setBusy(true)
    try {
      const doc = adding.photos
        ? await addPhotos(adding.files, title || t('reader.photosTitle', { date: new Date().toLocaleDateString() }), place, (p) =>
            setProgress(t('reader.reading', { page: p.page, pages: p.pages, share: Math.round(p.share * 100) })),
          )
        : await addFile(adding.files[0]!, place)
      onDone(doc)
    } catch (error) {
      const code = error instanceof Error ? error.message : ''
      toast(t(`reader.errors.${['unsupported', 'too_big', 'empty', 'quota', 'no_text', 'too_many_docs'].find((c) => code.includes(c)) ?? 'generic'}`), 'error')
      setBusy(false)
      setProgress(null)
    }
  }

  return (
    <Modal
      open={adding !== null}
      onClose={() => !busy && onClose()}
      title={adding?.photos ? t('reader.addPhotosTitle', { count: adding.files.length }) : t('reader.addBookTitle')}
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            {t('common.cancel')}
          </button>
          <button type="button" className="btn btn-primary" onClick={() => void go()} disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
            {adding?.photos ? t('reader.readPhotos') : t('reader.open')}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {adding && !adding.photos && (
          <p className="rounded-control bg-surface px-3 py-2 text-sm break-all">
            <Emoji e="📘" /> {adding.files[0]?.name} · {formatSize(adding.files[0]?.size ?? 0)}
          </p>
        )}
        {adding?.photos && (
          <>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {thumbs.map((url) => (
                <img key={url} src={url} alt="" className="h-28 w-20 shrink-0 rounded-lg border border-line object-cover" />
              ))}
              <button type="button" onClick={onMorePhotos} disabled={busy} className="grid h-28 w-20 shrink-0 place-items-center rounded-lg border border-dashed border-line text-muted hover:text-fg">
                <Plus className="size-5" />
              </button>
            </div>
            <Field label={t('reader.photosName')}>
              <input className="input h-10 w-full" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} placeholder={t('reader.photosPlaceholder')} />
            </Field>
            <div className="flex flex-col gap-2">
              <button type="button" className="btn btn-secondary self-start" onClick={() => void lookUpBook()} disabled={busy || looking}>
                {looking ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                {looking ? t('reader.book.looking') : t('reader.book.find')}
              </button>
              {book && (
                <div className="rounded-control border border-line bg-surface p-3 text-sm" aria-live="polite">
                  {book.found ? (
                    <p className="font-semibold">
                      {book.title}
                      {book.author && <span className="text-muted"> · {book.author}</span>}
                      {book.year && <span className="text-subtle"> · {book.year}</span>}
                      <span className={cx('ml-2 rounded-full px-2 py-0.5 text-xs font-semibold', book.confidence === 'high' ? 'bg-success/15 text-success' : book.confidence === 'medium' ? 'bg-coin/15 text-coin' : 'bg-line text-muted')}>
                        {t(`reader.book.confidence.${book.confidence}`)}
                      </span>
                    </p>
                  ) : (
                    <p className="font-semibold">{t('reader.book.notFound')}</p>
                  )}
                  {book.reason && <p className="mt-1 text-muted">{book.reason}</p>}
                  {book.others.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span className="text-xs text-subtle">{t('reader.book.maybe')}</span>
                      {book.others.map((other) => (
                        <button key={other} type="button" className="rounded-full border border-line px-2.5 py-1 text-xs font-semibold hover:border-accent/60" onClick={() => setTitle(other)}>
                          {other}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}
        <div>
          <span className="mb-1.5 block text-sm font-medium">{t('reader.where')}</span>
          <Segmented
            label={t('reader.where')}
            value={place}
            onChange={setPlace}
            options={[
              { value: 'device', label: t('reader.onDevice') },
              { value: 'cloud', label: t('reader.inCloud') },
            ]}
          />
          <p className="mt-1.5 text-xs text-subtle">{t(place === 'cloud' ? 'reader.cloudHint' : 'reader.deviceHint')}</p>
        </div>
        {progress && (
          <p className="flex items-center gap-2 text-sm text-muted">
            <Loader2 className="size-4 animate-spin text-accent" />
            {progress}
          </p>
        )}
      </div>
    </Modal>
  )
}

/** "3" for a page whose title is its number, "3. Who Moved My Cheese?" otherwise. */
function chapterLabel(n: number, title: string): string {
  const clean = title.trim()
  return (clean === String(n + 1) ? clean : `${n + 1}. ${clean}`).slice(0, 60)
}

/** One book on the whole screen: a bar on top (chapters, look, the words from it) and the text. */
export function ReadPage() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const viewer = useViewer()
  const { docs, loaded, load } = useReader()
  const { loaded: wordsLoaded, load: loadWords, words } = useLibrary()
  const [lookOpen, setLookOpen] = useState(false)
  const [wordsOpen, setWordsOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [nav, setNav] = useState<{ go: (n: number) => void; titles: string[]; chapter: number } | null>(null)
  const [list, setList] = useState<'added' | 'later'>('added')
  const [request, setRequest] = useState<{ word: string; sentence: string; page?: string; nonce: number } | undefined>()
  const dropLater = useReader((s) => s.dropLater)

  useEffect(() => {
    if (viewer.isGuest) return
    if (!loaded) void load().catch(() => {})
    if (!wordsLoaded) void loadWords()
  }, [viewer.isGuest]) // eslint-disable-line react-hooks/exhaustive-deps

  if (viewer.isGuest && id !== DEMO_ID) return <SignInFirst />
  const doc = id === DEMO_ID ? DEMO_DOC : docs.find((d) => d.id === id)
  const fromBook = doc ? words.filter((w) => w.examples.includes(`📖 ${doc.title}`)) : []

  return (
    <div className="fixed inset-x-0 top-(--titlebar) bottom-0 z-40 flex flex-col bg-bg">
      <header className="flex shrink-0 items-center gap-2 border-b border-line/70 px-3 py-2">
        <Link to="/reader" className="grid size-9 place-items-center rounded-full text-muted hover:bg-surface hover:text-fg" aria-label={t('reader.shelf')}>
          <ArrowLeft className="size-5" />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold">{doc?.title ?? '…'}</div>
          {doc?.author && <div className="truncate text-xs text-muted">{doc.author}</div>}
        </div>
        {doc && doc.id !== DEMO_ID && (
          <>
          <button
            type="button"
            onClick={async () => {
              try {
                const url = await createShare(doc.id, '', doc.progress.chapter ?? 0, doc.progress.block ?? 0)
                shareLink(url, t('reader.share.placeText', { title: doc.title }))
              } catch {
                toast(t('errors.generic'), 'error')
              }
            }}
            aria-label={t('reader.share.place')}
            title={t('reader.share.place')}
            className="grid size-9 shrink-0 place-items-center rounded-full text-fg/70 hover:bg-surface hover:text-fg"
          >
            <Share className="size-4" />
          </button>
          <button type="button" onClick={() => setEditing(true)} aria-label={t('reader.editTitle')} title={t('reader.editTitle')} className="grid size-9 shrink-0 place-items-center rounded-full text-fg/70 hover:bg-surface hover:text-fg">
            <PenLine className="size-4" />
          </button>
          </>
        )}
        {nav && nav.titles.length > 1 && (
          <Select
            label={t('reader.chapter')}
            value={nav.chapter}
            onChange={(n) => nav.go(n)}
            options={nav.titles.map((title, n) => ({ value: n, label: chapterLabel(n, title) }))}
            className="hidden w-auto! max-w-64 sm:flex"
          />
        )}
        {doc && !viewer.isGuest && doc.id !== DEMO_ID && (
          <Link to={`/quest/${doc.id}`} title={t('quest.hint')} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-accent/12 px-3 text-xs font-semibold text-accent hover:bg-accent/20">
            <Sparkles className="size-4" />
            <span className="hidden sm:inline">{t('quest.button')}</span>
          </Link>
        )}
        {doc && !viewer.isGuest && doc.id !== DEMO_ID && (
          <Link to={`/vocab/${doc.id}`} title={t('vocab.hint')} aria-label={t('vocab.button')} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-accent/12 px-3 text-xs font-semibold text-accent hover:bg-accent/20">
            <BookText className="size-4" />
            <span className="hidden xl:inline">{t('vocab.button')}</span>
          </Link>
        )}
        {doc && !viewer.isGuest && doc.id !== DEMO_ID && (
          <Link to={`/listen/${doc.id}`} title={t('listen.hint')} aria-label={t('listen.button')} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-accent/12 px-3 text-xs font-semibold text-accent hover:bg-accent/20">
            <Headphones className="size-4" />
            <span className="hidden sm:inline">{t('listen.button')}</span>
          </Link>
        )}
        <button type="button" onClick={() => { setWordsOpen((v) => !v); setLookOpen(false) }} title={t('reader.wordsHint')} className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-fg/80 hover:bg-surface hover:text-fg">
          <BookText className="size-4" />
          {fromBook.length}
          {doc && doc.later.length > 0 && <span className="text-accent">· {doc.later.length}</span>}
        </button>
        <button type="button" onClick={() => { setLookOpen((v) => !v); setWordsOpen(false) }} aria-label={t('focus.look.title')} title={t('focus.look.title')} className={`grid size-9 place-items-center rounded-full ${lookOpen ? 'bg-accent text-white' : 'text-fg/85 hover:bg-surface hover:text-fg'}`}>
          <Palette className="size-4.5" />
        </button>
      </header>
      <div className="relative min-h-0 flex-1">
        {/* The demo story lives in the app: it opens at once, without waiting for the shelf (a guest has none). */}
        {!loaded && id !== DEMO_ID ? (
          <div className="grid h-full place-items-center">
            <Loader2 className="size-7 animate-spin text-accent" />
          </div>
        ) : doc ? (
          <ReaderView
            doc={doc}
            request={request}
            chapterRef={(go, book, chapter) => {
              const titles = book?.chapters.map((c) => c.title) ?? []
              if (!nav || nav.chapter !== chapter || nav.titles.length !== titles.length) setNav({ go, titles, chapter })
            }}
          />
        ) : (
          <p className="p-8 text-center text-muted">{t('reader.notFound')}</p>
        )}
        <AnimatePresence>
          {lookOpen && <LookPanel onClose={() => setLookOpen(false)} />}
          {wordsOpen && doc && (
            <motion.aside
              key="words"
              initial={{ x: 30, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 30, opacity: 0 }}
              className="absolute top-3 right-3 bottom-3 z-[60] flex w-[min(340px,calc(100%-24px))] flex-col rounded-3xl border border-line bg-elevated text-fg shadow-2xl"
            >
              <div className="flex items-center justify-between gap-2 border-b border-line/60 px-3 py-2.5">
                <Segmented
                  label={t('reader.bookWords', { count: fromBook.length })}
                  value={list}
                  onChange={setList}
                  options={[
                    { value: 'added', label: `${t('reader.lists.added')} · ${fromBook.length}` },
                    { value: 'later', label: `${t('reader.lists.later')} · ${doc.later.length}` },
                  ]}
                />
                <button type="button" onClick={() => setWordsOpen(false)} aria-label={t('common.close')} className="rounded-md p-1 text-muted hover:text-fg">
                  <X className="size-4" />
                </button>
              </div>
              {list === 'later' ? (
                <ul className="min-h-0 flex-1 overflow-y-auto p-2">
                  {doc.later.length === 0 && <li className="p-4 text-center text-sm text-muted">{t('reader.laterEmpty')}</li>}
                  {doc.later.map((item) => (
                    <li key={item.word} className="group flex items-start gap-2 rounded-xl px-3 py-2 hover:bg-surface">
                      <button
                        type="button"
                        className="min-w-0 flex-1 text-left"
                        onClick={() => {
                          setWordsOpen(false)
                          setRequest({ word: item.word, sentence: item.sentence, page: item.page, nonce: Date.now() })
                        }}
                      >
                        <span lang="en" className="font-semibold">{item.word}</span>
                        <span lang="en" className="mt-0.5 line-clamp-2 block text-xs text-muted">{item.sentence}</span>
                      </button>
                      <button type="button" onClick={() => void dropLater(doc, item.word)} aria-label={t('focus.table.delete')} className="rounded-md p-1 text-subtle hover:text-danger">
                        <X className="size-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
              <ul className="min-h-0 flex-1 overflow-y-auto p-2">
                {fromBook.length === 0 && <li className="p-4 text-center text-sm text-muted">{t('reader.noBookWords')}</li>}
                {fromBook.map((w) => (
                  <li key={w.id} className="rounded-xl px-3 py-2 hover:bg-surface">
                    <span lang="en" className="font-semibold">{w.word}</span>
                    {w.translation && <span className="text-sm text-muted"> — {w.translation}</span>}
                  </li>
                ))}
              </ul>
              )}
              {list === 'added' && fromBook.length >= 4 && (
                <Link to="/games/memory" className="btn btn-primary m-3 h-10">
                  {t('reader.practice')}
                </Link>
              )}
            </motion.aside>
          )}
        </AnimatePresence>
      </div>
      {doc && <EditDocDialog doc={doc} open={editing} onClose={() => setEditing(false)} />}
    </div>
  )
}

/** Text size, font, spacing, width, page colour, and the marks on known words. */
export function LookPanel({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const look = useReaderLook()
  const themes: Array<{ value: ReaderTheme; label: string; swatch: string }> = [
    { value: 'night', label: t('reader.themes.night'), swatch: '#161618' },
    { value: 'black', label: t('reader.themes.black'), swatch: '#000' },
    { value: 'sepia', label: t('reader.themes.sepia'), swatch: '#f3ead8' },
    { value: 'paper', label: t('reader.themes.paper'), swatch: '#fbfbf8' },
  ]
  return (
    <motion.aside
      key="look"
      initial={{ y: -10, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: -10, opacity: 0 }}
      className="absolute top-3 right-3 z-[60] flex max-h-[calc(100%-24px)] w-[min(320px,calc(100%-24px))] flex-col gap-4 overflow-y-auto rounded-3xl border border-line bg-elevated p-4 text-fg shadow-2xl"
    >
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">{t('focus.look.title')}</h2>
        <button type="button" onClick={onClose} aria-label={t('common.close')} className="rounded-md p-1 text-muted hover:text-fg">
          <X className="size-4" />
        </button>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {themes.map((theme) => (
          <button key={theme.value} type="button" onClick={() => look.set({ theme: theme.value })} className={`flex flex-col items-center gap-1 text-[11px] font-medium ${look.theme === theme.value ? "text-fg" : "text-muted hover:text-fg"}`}>
            <span className={`h-9 w-full rounded-lg border ${look.theme === theme.value ? 'border-accent ring-2 ring-accent/40' : 'border-line'}`} style={{ background: theme.swatch }} />
            {theme.label}
          </button>
        ))}
      </div>
      <div>
        <span className="mb-1 block text-sm">{t('reader.size')}</span>
        <Slider label={t('reader.size')} value={look.size} min={14} max={30} onChange={(size) => look.set({ size })} format={(v) => `${v}px`} />
      </div>
      <div>
        <span className="mb-1 block text-sm">{t('reader.leading')}</span>
        <Slider label={t('reader.leading')} value={look.leading} min={1.3} max={2.2} step={0.1} onChange={(leading) => look.set({ leading: Math.round(leading * 10) / 10 })} format={(v) => v.toFixed(1)} />
      </div>
      <div>
        <span className="mb-1 block text-sm">{t('reader.width')}</span>
        <Slider label={t('reader.width')} value={look.width} min={480} max={1100} step={20} onChange={(width) => look.set({ width })} format={(v) => `${v}`} />
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm">{t('reader.serif')}</span>
        <Switch checked={look.serif} onChange={(serif) => look.set({ serif })} label={t('reader.serif')} />
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm">{t('reader.marks')}</span>
        <Switch checked={look.marks} onChange={(marks) => look.set({ marks })} label={t('reader.marks')} />
      </div>
    </motion.aside>
  )
}

/** The language a text is in: the look-up, the voice and the saved words follow it. */
function LangPicker({ value, onChange }: { value: TargetLang; onChange: (lang: TargetLang) => void }) {
  const { t } = useTranslation()
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium">{t('reader.textLang')}</p>
      <div role="radiogroup" aria-label={t('reader.textLang')} className="grid grid-cols-3 gap-2">
        {TARGET_LANGS.map((code) => (
          <button
            key={code}
            type="button"
            role="radio"
            aria-checked={value === code}
            onClick={() => onChange(code)}
            className={`flex items-center justify-center gap-2 rounded-control border px-2 py-2 text-sm font-semibold ${value === code ? 'border-accent bg-accent/12 ring-2 ring-accent/25' : 'border-line bg-surface text-muted hover:text-fg'}`}
          >
            <LangFlag lang={code} className="h-4 w-6" />
            {LANG_INFO[code].name}
          </button>
        ))}
      </div>
    </div>
  )
}

/**
 * A video's subtitles as a text to read: a YouTube link (for the title, and to try fetching the
 * subtitles), or subtitles pasted by hand (SRT, WebVTT, or YouTube's "Show transcript" copied).
 * Only text is kept, never the video.
 */
function SubtitlesDialog({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (doc: ReaderDoc) => void }) {
  const { t } = useTranslation()
  const addSubtitles = useReader((s) => s.addSubtitles)
  const [url, setUrl] = useState('')
  const [title, setTitle] = useState('')
  const [author, setAuthor] = useState('')
  const [text, setText] = useState('')
  const [lang, setLang] = useState<TargetLang>(targetLang())
  const [busy, setBusy] = useState<'fetch' | 'save' | null>(null)
  const [note, setNote] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setUrl('')
    setTitle('')
    setAuthor('')
    setText('')
    setLang(targetLang())
    setNote(null)
  }, [open])

  const id = youTubeId(url)
  const parts = text.trim() ? subtitlePages(text).length : 0

  /** The title from the link, and the subtitles when YouTube gives them. */
  async function fetchFromLink() {
    if (!id || !supabase) return
    setBusy('fetch')
    setNote(null)
    try {
      const [info, subs] = await Promise.all([
        supabase.functions.invoke<{ title?: string; channel?: string }>('youtube', { body: { action: 'info', id } }),
        supabase.functions.invoke<{ vtt?: string; title?: string; channel?: string; lang?: string }>('youtube', { body: { action: 'captions', id, lang } }),
      ])
      const name = subs.data?.title || info.data?.title || ''
      const channel = subs.data?.channel || info.data?.channel || ''
      if (name && !title) setTitle(name)
      if (channel && !author) setAuthor(channel)
      if (subs.data?.vtt) {
        setText(subs.data.vtt)
        if (subs.data.lang && (TARGET_LANGS as string[]).includes(subs.data.lang)) setLang(subs.data.lang as TargetLang)
        setNote(t('reader.subs.got'))
      } else setNote(t('reader.subs.paste'))
    } catch {
      setNote(t('reader.subs.paste'))
    } finally {
      setBusy(null)
    }
  }

  async function save() {
    setBusy('save')
    try {
      const doc = await addSubtitles({ title: title || t('reader.subs.untitled'), author, url: id ? `https://www.youtube.com/watch?v=${id}` : null, lang, text })
      onDone(doc)
    } catch {
      toast(t('reader.subs.empty'), 'error')
    } finally {
      setBusy(null)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('reader.subs.title')}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="button" className="btn btn-primary" disabled={busy !== null || parts === 0} onClick={() => void save()}>
            {busy === 'save' ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
            {t('reader.subs.read')}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="type-caption">{t('reader.subs.intro')}</p>
        <Field label={t('reader.subs.link')}>
          <div className="flex gap-2">
            <input className="input h-10 min-w-0 flex-1" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" inputMode="url" />
            <button type="button" className="btn btn-secondary h-10 shrink-0" disabled={!id || busy !== null} onClick={() => void fetchFromLink()}>
              {busy === 'fetch' ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
              {t('reader.subs.fetch')}
            </button>
          </div>
        </Field>
        {note && <p className="rounded-control bg-surface px-3 py-2 text-sm text-muted">{note}</p>}
        <Field label={t('reader.bookTitle')}>
          <input className="input h-10 w-full" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} />
        </Field>
        <LangPicker value={lang} onChange={setLang} />
        <Field label={t('reader.subs.text')}>
          <textarea className="input min-h-40 w-full py-2 font-mono text-sm" value={text} onChange={(e) => setText(e.target.value)} placeholder={t('reader.subs.textHint')} />
        </Field>
        {parts > 0 && <p className="text-xs text-subtle">{t('reader.subs.parts', { count: parts })}</p>}
      </div>
    </Modal>
  )
}
