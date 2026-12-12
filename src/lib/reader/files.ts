// Where the reader keeps its files. On the device: in the browser's (or the app's) own storage,
// IndexedDB, never sent anywhere. In the cloud: the private "books" bucket of Supabase, in the
// person's own folder (supabase/migrations/20261130100000_reader.sql). Either way the parsed
// text is kept on the device too, so a book opens at once the next time.

import { createStore, del, get, keys, set } from 'idb-keyval'
import { supabase } from '../supabase'
import type { Book } from './parse'

const files = createStore('lexicove-reader', 'files')

const fileKey = (doc: string) => `file:${doc}`
// v3: titles kept whole, PDF headings by their type size, the real author (src/lib/reader/parse.ts);
// older copies are read again.
// v4: PDF lines put together by where their pieces stand (src/lib/reader/parse.ts, pdfLines).
const bookKey = (doc: string) => `book-v4:${doc}`
const imageKey = (doc: string, page: number) => `image:${doc}:${page}`

export async function keepFile(doc: string, file: Blob): Promise<void> {
  await set(fileKey(doc), file, files)
}

export async function localFile(doc: string): Promise<Blob | undefined> {
  return get<Blob>(fileKey(doc), files)
}

export async function keepBook(doc: string, book: Book): Promise<void> {
  await set(bookKey(doc), book, files)
}

export async function localBook(doc: string): Promise<Book | undefined> {
  return get<Book>(bookKey(doc), files)
}

export async function keepImage(doc: string, page: number, image: Blob): Promise<void> {
  await set(imageKey(doc, page), image, files)
}

export async function localImage(doc: string, page: number): Promise<Blob | undefined> {
  return get<Blob>(imageKey(doc, page), files)
}

/** Forgets everything of a document on this device. */
export async function forgetLocal(doc: string): Promise<void> {
  const all = await keys(files)
  await Promise.all(all.filter((k) => typeof k === 'string' && k.includes(`:${doc}`)).map((k) => del(k, files)))
}

/** Whether this device has the file (or the pages) of a document. */
export async function hasLocal(doc: string): Promise<boolean> {
  const all = await keys(files)
  return all.some((k) => typeof k === 'string' && (k === fileKey(doc) || k === bookKey(doc) || k.startsWith(`image:${doc}:`)))
}

function bucket() {
  if (!supabase) throw new Error('offline')
  return supabase.storage.from('books')
}

/** Uploads to the person's folder; throws "quota" when their cloud room is full. */
export async function upload(path: string, file: Blob): Promise<void> {
  const { error } = await bucket().upload(path, file, { upsert: true, contentType: file.type || 'application/octet-stream' })
  if (error) throw new Error(/row-level security|policy/i.test(error.message) ? 'quota' : error.message)
}

export async function download(path: string): Promise<Blob> {
  const { data, error } = await bucket().download(path)
  if (error || !data) throw new Error(error?.message ?? 'download')
  return data
}

/** Removes a document's files from the cloud: the book, or every photographed page. */
export async function removeCloud(user: string, doc: string): Promise<void> {
  const storage = bucket()
  const { data } = await storage.list(user, { search: doc, limit: 1000 })
  const own = (data ?? []).map((f) => `${user}/${f.name}`).filter((p) => p.includes(doc))
  if (own.length) await storage.remove(own)
}

export async function cloudUsage(): Promise<{ used: number; limit: number }> {
  if (!supabase) return { used: 0, limit: 0 }
  const { data, error } = await supabase.rpc('reader_cloud_usage')
  if (error) throw error
  return data as { used: number; limit: number }
}

/** A photo made smaller (at most 2000 px wide) and saved as JPEG: lighter to keep and to read. */
export async function shrinkPhoto(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('photo'))), 'image/jpeg', 0.85))
}
