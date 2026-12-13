import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { supabase } from '../lib/supabase'
import { download, forgetLocal, hasLocal, keepBook, keepFile, keepImage, localBook, localFile, localImage, removeCloud, shrinkPhoto, upload } from '../lib/reader/files'
import { HEADING, readPhotos, type OcrProgress } from '../lib/reader/ocr'
import { DEMO_ID } from '../lib/reader/demo'
import { kindOf, parseFile, type Book, type DocKind } from '../lib/reader/parse'
import { subtitlePages } from '../lib/reader/subtitles'
import { targetLang, type TargetLang } from '../lib/target'

// The reader's books and photographed pages (src/pages/ReaderPage.tsx), for signed-in users.
// The list lives in reader_docs; the files where the user chose (src/lib/reader/files.ts).

export type Place = 'device' | 'cloud'

export type LaterWord = { word: string; sentence: string; page?: string; at: string }

export type ReaderDoc = {
  id: string
  user_id: string
  title: string
  author: string
  kind: DocKind | 'subtitles'
  /** The language the text is in: the look-up, the voice and saved words follow it. */
  lang: TargetLang
  /** For subtitles: the video they come from (only its address is kept). */
  source_url: string | null
  place: Place
  file_path: string | null
  size_bytes: number
  pages: Array<{ paragraphs: string[]; confidence: number }> | null
  progress: { chapter?: number; block?: number; share?: number }
  words_added: number
  /** Words put aside while reading, to decide on later. */
  later: LaterWord[]
  created_at: string
  opened_at: string
}

const COLUMNS = 'id, user_id, title, author, kind, lang, source_url, place, file_path, size_bytes, pages, progress, words_added, later, created_at, opened_at'

function db() {
  if (!supabase) throw new Error('offline')
  return supabase
}

async function me(): Promise<string> {
  const { data } = await db().auth.getUser()
  if (!data.user || data.user.is_anonymous) throw new Error('signin')
  return data.user.id
}

const extOf = (name: string) => name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? 'bin'

type ReaderState = {
  docs: ReaderDoc[]
  loaded: boolean
  /** Which documents have their file on this device. */
  here: Record<string, boolean>
  /** Words the person knows already (lower case): not offered as new. */
  known: string[]
  loadKnown: () => Promise<void>
  markKnown: (word: string) => Promise<void>
  forgetKnown: (word: string) => Promise<void>
  putLater: (doc: ReaderDoc, item: Omit<LaterWord, 'at'>) => Promise<void>
  dropLater: (doc: ReaderDoc, word: string) => Promise<void>
  load: () => Promise<void>
  addFile: (file: File, place: Place) => Promise<ReaderDoc>
  addPhotos: (photos: File[], title: string, place: Place, onProgress?: (p: OcrProgress) => void) => Promise<ReaderDoc>
  /** A video's subtitles as a text to read (no video is kept, only its link). */
  addSubtitles: (input: { title: string; author: string; url: string | null; lang: TargetLang; text: string }) => Promise<ReaderDoc>
  setLang: (doc: ReaderDoc, lang: TargetLang) => Promise<void>
  /** The text of a document: from this device, or downloaded from the cloud first. */
  open: (doc: ReaderDoc) => Promise<Book>
  photo: (doc: ReaderDoc, page: number) => Promise<Blob | null>
  /** The document's own file (from this device, or fetched from the cloud once). */
  file: (doc: ReaderDoc) => Promise<Blob | null>
  saveProgress: (doc: ReaderDoc, progress: ReaderDoc['progress']) => void
  countWord: (doc: ReaderDoc) => void
  rename: (doc: ReaderDoc, title: string, author?: string) => Promise<void>
  remove: (doc: ReaderDoc) => Promise<void>
}

const saveTimers = new Map<string, ReturnType<typeof setTimeout>>()

export const useReader = create<ReaderState>()((set, get) => ({
  docs: [],
  loaded: false,
  here: {},
  known: [],

  loadKnown: async () => {
    const { data, error } = await db().from('reader_known').select('word').limit(20000)
    if (error) throw error
    set({ known: (data ?? []).map((r) => r.word as string) })
  },

  markKnown: async (word) => {
    const clean = word.trim().toLowerCase().slice(0, 80)
    if (!clean || get().known.includes(clean)) return
    set({ known: [...get().known, clean] })
    const { error } = await db().from('reader_known').upsert({ word: clean })
    if (error) set({ known: get().known.filter((w) => w !== clean) })
  },

  forgetKnown: async (word) => {
    const clean = word.trim().toLowerCase()
    set({ known: get().known.filter((w) => w !== clean) })
    await db().from('reader_known').delete().eq('word', clean)
  },

  putLater: async (doc, item) => {
    const current = get().docs.find((d) => d.id === doc.id)?.later ?? []
    if (current.some((l) => l.word.toLowerCase() === item.word.toLowerCase())) return
    const later = [{ ...item, word: item.word.slice(0, 80), sentence: item.sentence.slice(0, 600), at: new Date().toISOString() }, ...current].slice(0, 500)
    set({ docs: get().docs.map((d) => (d.id === doc.id ? { ...d, later } : d)) })
    const { error } = await db().from('reader_docs').update({ later }).eq('id', doc.id)
    if (error) throw error
  },

  dropLater: async (doc, word) => {
    const later = (get().docs.find((d) => d.id === doc.id)?.later ?? []).filter((l) => l.word.toLowerCase() !== word.toLowerCase())
    set({ docs: get().docs.map((d) => (d.id === doc.id ? { ...d, later } : d)) })
    await db().from('reader_docs').update({ later }).eq('id', doc.id)
  },

  load: async () => {
    const { data, error } = await db().from('reader_docs').select(COLUMNS).order('opened_at', { ascending: false })
    if (error) throw error
    const docs = (data ?? []) as ReaderDoc[]
    const here = Object.fromEntries(await Promise.all(docs.map(async (d) => [d.id, await hasLocal(d.id)] as const)))
    set({ docs, loaded: true, here })
  },

  addFile: async (file, place) => {
    const kind = kindOf(file.name)
    if (!kind) throw new Error('unsupported')
    if (file.size > 50 * 1024 * 1024) throw new Error('too_big')
    const user = await me()
    // Read it first: a file that can't be opened shouldn't be kept at all.
    const book = await parseFile(file)
    if (!book.chapters.length) throw new Error('empty')
    const id = crypto.randomUUID()
    const path = place === 'cloud' ? `${user}/${id}.${extOf(file.name)}` : null
    if (path) await upload(path, file)
    const { data, error } = await db()
      .from('reader_docs')
      .insert({ id, title: book.title.slice(0, 300), author: book.author.slice(0, 300), kind, lang: targetLang(), place, file_path: path, size_bytes: file.size })
      .select(COLUMNS)
      .single()
    if (error) {
      if (path) await removeCloud(user, id).catch(() => {})
      throw error
    }
    await keepFile(id, file)
    await keepBook(id, book)
    const doc = data as ReaderDoc
    set({ docs: [doc, ...get().docs], here: { ...get().here, [id]: true } })
    return doc
  },

  addPhotos: async (photos, title, place, onProgress) => {
    const user = await me()
    const images = await Promise.all(photos.map((p) => shrinkPhoto(p)))
    const pages = await readPhotos(images, onProgress)
    if (!pages.some((p) => p.paragraphs.length)) throw new Error('no_text')
    const id = crypto.randomUUID()
    const size = images.reduce((sum, i) => sum + i.size, 0)
    if (place === 'cloud') {
      for (const [n, image] of images.entries()) await upload(`${user}/${id}-${n + 1}.jpg`, image)
    }
    const { data, error } = await db()
      .from('reader_docs')
      .insert({ id, title: title.trim().slice(0, 300) || 'Photos', kind: 'photos', lang: targetLang(), place, file_path: place === 'cloud' ? `${user}/${id}-1.jpg` : null, size_bytes: size, pages })
      .select(COLUMNS)
      .single()
    if (error) {
      if (place === 'cloud') await removeCloud(user, id).catch(() => {})
      throw error
    }
    await Promise.all(images.map((image, n) => keepImage(id, n + 1, image)))
    const doc = data as ReaderDoc
    set({ docs: [doc, ...get().docs], here: { ...get().here, [id]: true } })
    return doc
  },

  addSubtitles: async ({ title, author, url, lang, text }) => {
    await me()
    const pages = subtitlePages(text)
    if (!pages.length) throw new Error('no_text')
    const { data, error } = await db()
      .from('reader_docs')
      .insert({
        title: title.trim().slice(0, 300) || 'Subtitles',
        author: author.trim().slice(0, 300),
        kind: 'subtitles',
        lang,
        source_url: url,
        place: 'cloud',
        size_bytes: new Blob([JSON.stringify(pages)]).size,
        pages,
      })
      .select(COLUMNS)
      .single()
    if (error) throw error
    const doc = data as ReaderDoc
    set({ docs: [doc, ...get().docs], here: { ...get().here, [doc.id]: true } })
    return doc
  },

  setLang: async (doc, lang) => {
    const { error } = await db().from('reader_docs').update({ lang }).eq('id', doc.id)
    if (error) throw error
    set({ docs: get().docs.map((d) => (d.id === doc.id ? { ...d, lang } : d)) })
  },

  open: async (doc) => {
    // The demo story (src/lib/reader/demo.ts) lives only in the app: nothing to tell the server.
    if (doc.id !== DEMO_ID) void db().from('reader_docs').update({ opened_at: new Date().toISOString() }).eq('id', doc.id)
    if (doc.kind === 'photos' || doc.kind === 'subtitles') {
      return {
        title: doc.title,
        author: doc.author,
        chapters: (doc.pages ?? []).map((page, n) => ({
          title: `${n + 1}`,
          blocks: page.paragraphs.map((text) => (text.startsWith(HEADING) ? { kind: 'h' as const, text: text.slice(HEADING.length) } : { kind: 'p' as const, text })),
        })),
      }
    }
    const cached = await localBook(doc.id)
    if (cached) return cached
    let file = await localFile(doc.id)
    if (!file && doc.file_path) {
      file = await download(doc.file_path)
      await keepFile(doc.id, file)
    }
    if (!file) throw new Error('elsewhere')
    const name = doc.file_path?.split('/').pop() ?? `${doc.id}.${doc.kind}`
    const book = await parseFile(new File([file], name))
    await keepBook(doc.id, book)
    set({ here: { ...get().here, [doc.id]: true } })
    return book
  },

  file: async (doc) => {
    let file = await localFile(doc.id)
    if (!file && doc.file_path && doc.kind !== 'photos' && doc.kind !== 'subtitles') {
      file = await download(doc.file_path).catch(() => undefined)
      if (file) await keepFile(doc.id, file)
    }
    return file ?? null
  },

  photo: async (doc, page) => {
    const local = await localImage(doc.id, page)
    if (local) return local
    if (doc.place !== 'cloud') return null
    const image = await download(`${doc.user_id}/${doc.id}-${page}.jpg`).catch(() => null)
    if (image) await keepImage(doc.id, page, image)
    return image
  },

  saveProgress: (doc, progress) => {
    set({ docs: get().docs.map((d) => (d.id === doc.id ? { ...d, progress } : d)) })
    if (doc.id === DEMO_ID) return
    clearTimeout(saveTimers.get(doc.id))
    saveTimers.set(
      doc.id,
      setTimeout(() => void db().from('reader_docs').update({ progress }).eq('id', doc.id), 1500),
    )
  },

  countWord: (doc) => {
    const current = get().docs.find((d) => d.id === doc.id)
    const words_added = (current?.words_added ?? 0) + 1
    set({ docs: get().docs.map((d) => (d.id === doc.id ? { ...d, words_added } : d)) })
    void db().from('reader_docs').update({ words_added }).eq('id', doc.id)
  },

  rename: async (doc, title, author) => {
    const clean = title.trim().slice(0, 300)
    if (!clean) return
    const changes = author === undefined ? { title: clean } : { title: clean, author: author.trim().slice(0, 300) }
    const { error } = await db().from('reader_docs').update(changes).eq('id', doc.id)
    if (error) throw error
    set({ docs: get().docs.map((d) => (d.id === doc.id ? { ...d, ...changes } : d)) })
  },

  remove: async (doc) => {
    if (doc.place === 'cloud') await removeCloud(doc.user_id, doc.id)
    const { error } = await db().from('reader_docs').delete().eq('id', doc.id)
    if (error) throw error
    await forgetLocal(doc.id)
    set({ docs: get().docs.filter((d) => d.id !== doc.id) })
  },
}))

/** How the reader looks: text size, font, spacing, width and page colours. On this device. */
export type ReaderTheme = 'night' | 'black' | 'sepia' | 'paper'

type LookState = {
  size: number
  serif: boolean
  leading: number
  width: number
  theme: ReaderTheme
  /** Underline the words already in the table. */
  marks: boolean
  set: (look: Partial<Omit<LookState, 'set'>>) => void
}

export const useReaderLook = create<LookState>()(
  persist(
    (set) => ({ size: 19, serif: true, leading: 1.7, width: 680, theme: 'night', marks: true, set: (look) => set(look) }),
    { name: 'lexicove-reader-look' },
  ),
)
