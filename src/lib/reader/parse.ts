// Every kind of book becomes the same simple shape for the reader: chapters of headings and
// paragraphs. Pictures and layout are left out; the text is what is read and tapped.
// Each library loads only when a book of its kind is opened.

export type Block = { kind: 'h' | 'p'; text: string }
export type Chapter = { title: string; blocks: Block[] }
export type Book = { title: string; author: string; chapters: Chapter[] }

export type DocKind = 'epub' | 'mobi' | 'fb2' | 'pdf' | 'txt' | 'html' | 'docx' | 'photos'

/** The kind of a file by its name, or null when the reader can't open it. */
export function kindOf(name: string): DocKind | null {
  const ext = name.toLowerCase().match(/\.([a-z0-9]+)(\.zip)?$/)?.[1] ?? ''
  if (ext === 'epub') return 'epub'
  if (['mobi', 'azw', 'azw3', 'kf8', 'prc'].includes(ext)) return 'mobi'
  if (['fb2', 'fbz'].includes(ext) || name.toLowerCase().endsWith('.fb2.zip')) return 'fb2'
  if (ext === 'pdf') return 'pdf'
  if (['txt', 'md', 'markdown', 'text'].includes(ext)) return 'txt'
  if (['html', 'htm', 'xhtml'].includes(ext)) return 'html'
  if (ext === 'docx') return 'docx'
  return null
}

export const ACCEPT = '.epub,.mobi,.azw,.azw3,.kf8,.prc,.fb2,.fbz,.pdf,.txt,.md,.html,.htm,.xhtml,.docx'

const tidy = (text: string) => text.replace(/\s+/g, ' ').trim()
const fileTitle = (name: string) => name.replace(/\.[^.]+(\.zip)?$/, '').replace(/[_]+/g, ' ').trim() || 'Book'

/** An element's text, with line breaks (<br>) as spaces, not glued words. */
function textIn(el: Element): string {
  const copy = el.cloneNode(true) as Element
  copy.querySelectorAll('br').forEach((br) => br.replaceWith(' '))
  return tidy(copy.textContent ?? '')
}

/** A title block by its class ("title", "chapter-head"…) even when it isn't an <h1>–<h6>. */
const TITLE_CLASS = /(^|[\s_-])(title|heading|head|chapter|chap|ct|tit)([\s_-]|\d|$)/i

/** Headings and paragraphs of an HTML document, in reading order. */
export function blocksOf(doc: Document | Element): Block[] {
  const root = 'body' in doc ? (doc.body ?? doc.documentElement) : doc
  if (!root) return []
  const blocks: Block[] = []
  const walk = (el: Element) => {
    const tag = el.tagName.toLowerCase()
    if (['script', 'style', 'nav', 'head', 'svg', 'math', 'figure', 'img', 'aside'].includes(tag)) return
    if (/^h[1-6]$/.test(tag) || tag === 'title') {
      const text = textIn(el)
      if (text && tag !== 'title') blocks.push({ kind: 'h', text })
      return
    }
    // A short block marked as a title holds one heading, however it is split inside.
    if (TITLE_CLASS.test(el.getAttribute('class') ?? '') && tag !== 'body' && tag !== 'section') {
      const text = textIn(el)
      if (text && text.length <= 160) {
        blocks.push({ kind: 'h', text })
        return
      }
    }
    // A block that holds only text (and inline tags) is one paragraph.
    const blockChildren = [...el.children].some((c) => /^(p|div|section|article|blockquote|ul|ol|li|h[1-6]|table|tr|td|dl|dd|dt|pre|body|main|header|footer|poem|stanza|epigraph|cite|subtitle|v|title)$/i.test(c.tagName))
    if (!blockChildren && /^(p|div|li|blockquote|dd|dt|td|pre|v|subtitle|text-author|section|body)$/i.test(tag)) {
      const text = textIn(el)
      if (text) blocks.push({ kind: tag === 'subtitle' ? 'h' : 'p', text })
      return
    }
    for (const child of el.children) walk(child)
  }
  walk(root)
  return joinTitles(blocks)
}

/** One title split over two headings ("Who" + "Moved My Cheese?") becomes one again. */
export function joinTitles(blocks: Block[]): Block[] {
  const out: Block[] = []
  for (const block of blocks) {
    const last = out.at(-1)
    if (last?.kind === 'h' && block.kind === 'h' && last.text.split(' ').length <= 3 && !/[.!?:;]$/.test(last.text) && block.text.length <= 120) {
      last.text = `${last.text} ${block.text}`
      continue
    }
    out.push({ ...block })
  }
  return out
}

/** Headings and paragraphs, a chapter per heading (or per ~40 000 characters without any). */
function chaptersOfBlocks(blocks: Block[], label: (n: number) => string): Chapter[] {
  const chapters: Chapter[] = []
  let current: Block[] = []
  let size = 0
  const close = () => {
    if (current.length) chapters.push({ title: current.find((b) => b.kind === 'h')?.text ?? label(chapters.length + 1), blocks: current })
    current = []
    size = 0
  }
  for (const block of blocks) {
    if ((block.kind === 'h' && size > 2000) || size > 40_000) close()
    current.push(block)
    size += block.text.length
  }
  close()
  return chapters
}

/** Many plain-text paragraphs, split into chapters of a manageable size. */
function chaptersOfParagraphs(paragraphs: string[], label: (n: number) => string): Chapter[] {
  const chapters: Chapter[] = []
  let blocks: Block[] = []
  let size = 0
  for (const text of paragraphs) {
    const heading = /^(chapter|part|book|prologue|epilogue|розділ|частина)\b/i.test(text) && text.length < 80
    if (heading && blocks.length) {
      chapters.push({ title: blocks.find((b) => b.kind === 'h')?.text ?? label(chapters.length + 1), blocks })
      blocks = []
      size = 0
    }
    blocks.push({ kind: heading ? 'h' : 'p', text })
    size += text.length
    if (size > 40_000) {
      chapters.push({ title: blocks.find((b) => b.kind === 'h')?.text ?? label(chapters.length + 1), blocks })
      blocks = []
      size = 0
    }
  }
  if (blocks.length) chapters.push({ title: blocks.find((b) => b.kind === 'h')?.text ?? label(chapters.length + 1), blocks })
  return chapters
}

export async function parseFile(file: File): Promise<Book> {
  const kind = kindOf(file.name)
  switch (kind) {
    case 'txt': {
      const text = await file.text()
      const paragraphs = text.replace(/\r/g, '').split(/\n\s*\n/).map(tidy).filter(Boolean)
      return { title: fileTitle(file.name), author: '', chapters: chaptersOfParagraphs(paragraphs, (n) => `${n}`) }
    }
    case 'html': {
      const doc = new DOMParser().parseFromString(await file.text(), 'text/html')
      const blocks = blocksOf(doc)
      return { title: tidy(doc.title) || fileTitle(file.name), author: '', chapters: chaptersOfBlocks(blocks, (n) => `${n}`) }
    }
    case 'docx': {
      const mammoth = await import('mammoth/mammoth.browser.js')
      const { value } = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() })
      const blocks = blocksOf(new DOMParser().parseFromString(value, 'text/html'))
      return { title: fileTitle(file.name), author: '', chapters: chaptersOfBlocks(blocks, (n) => `${n}`) }
    }
    case 'pdf':
      return parsePdf(file)
    case 'epub':
    case 'mobi':
    case 'fb2':
      return parseEbook(file)
    default:
      throw new Error('unsupported')
  }
}

type FoliateBook = {
  metadata?: { title?: unknown; author?: unknown }
  sections: Array<{ linear?: string; load: () => Promise<string>; createDocument?: () => Promise<Document> }>
  toc?: Array<{ label?: string; href?: string }>
}

const textOf = (value: unknown): string => {
  if (typeof value === 'string') return value
  if (Array.isArray(value)) return value.map(textOf).filter(Boolean).join(', ')
  if (value && typeof value === 'object') {
    const v = value as Record<string, unknown>
    return textOf(v.name ?? v.en ?? Object.values(v)[0])
  }
  return ''
}

/**
 * The book's author: the people marked as authors (role "aut") when roles are given, so an
 * editor or whoever made the file isn't shown as the author.
 */
export function authorOf(value: unknown): string {
  const people = Array.isArray(value) ? value : value ? [value] : []
  const roleOf = (p: unknown) => (p && typeof p === 'object' ? [(p as { role?: unknown }).role].flat().filter(Boolean).map(String).join(' ') : '')
  const authors = people.filter((p) => /\baut\b/i.test(roleOf(p)))
  const unmarked = people.filter((p) => !roleOf(p))
  return textOf(authors.length ? authors : unmarked.length ? unmarked : people)
}

/** EPUB, MOBI/AZW3 and FB2 through foliate-js; each section of the book becomes a chapter. */
async function parseEbook(file: File): Promise<Book> {
  const { makeBook } = (await import('foliate-js/view.js')) as unknown as { makeBook: (file: File) => Promise<FoliateBook> }
  const book = await makeBook(file)
  const chapters: Chapter[] = []
  for (const section of book.sections) {
    if (section.linear === 'no') continue
    let doc: Document | null = null
    try {
      if (section.createDocument) doc = await section.createDocument()
      else {
        const url = await section.load()
        doc = new DOMParser().parseFromString(await (await fetch(url)).text(), 'application/xhtml+xml')
        if (doc.querySelector('parsererror')) doc = new DOMParser().parseFromString(await (await fetch(url)).text(), 'text/html')
      }
    } catch {
      continue
    }
    const blocks = doc ? blocksOf(doc) : []
    if (!blocks.length) continue
    chapters.push({ title: blocks.find((b) => b.kind === 'h')?.text ?? `${chapters.length + 1}`, blocks })
  }
  return {
    title: tidy(textOf(book.metadata?.title)) || fileTitle(file.name),
    author: tidy(authorOf(book.metadata?.author)),
    chapters,
  }
}

/** PDF text page by page (a scanned PDF without text has to be read as photos). */
async function parsePdf(file: File): Promise<Book> {
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
  const meta = (await pdf.getMetadata().catch(() => null)) as { info?: { Title?: string; Author?: string } } | null
  const chapters: Chapter[] = []
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n)
    const content = await page.getTextContent()
    // Lines by their height on the page; a bigger gap between lines starts a new paragraph.
    const lines: Array<{ y: number; text: string; h: number }> = []
    for (const item of content.items as Array<{ str?: string; transform?: number[]; height?: number; hasEOL?: boolean }>) {
      if (typeof item.str !== 'string' || !item.transform) continue
      const y = Math.round(item.transform[5]!)
      const last = lines.at(-1)
      if (last && Math.abs(last.y - y) < 2) last.text += item.str
      else lines.push({ y, text: item.str, h: item.height ?? 10 })
    }
    const paragraphs: string[] = []
    let current = ''
    lines.forEach((line, i) => {
      const gap = i > 0 ? lines[i - 1]!.y - line.y : 0
      const t = line.text.trim()
      if (!t) return
      if (current && gap > line.h * 1.6) {
        paragraphs.push(current)
        current = ''
      }
      if (!current) current = t
      else if (/\p{L}-$/u.test(current) && /^\p{Ll}/u.test(t)) current = current.slice(0, -1) + t
      else current += ' ' + t
    })
    if (current) paragraphs.push(current)
    page.cleanup()
    if (paragraphs.length) chapters.push({ title: `${n}`, blocks: paragraphs.map((text) => ({ kind: 'p' as const, text: tidy(text) })) })
  }
  await pdf.cleanup()
  return { title: tidy(meta?.info?.Title ?? '') || fileTitle(file.name), author: tidy(meta?.info?.Author ?? ''), chapters }
}
