// Reading photographed pages: Tesseract (tesseract.js) runs on the device, with its engine and
// the English model served from our own /ocr (vite.config.ts), so nothing leaves the device and
// nothing costs money. The engine starts for a batch of photos and stops right after, so it
// doesn't stay in memory.

import { cleanOcr } from './text'

export type OcrProgress = { page: number; pages: number; share: number }

type Box = { x0: number; x1: number }
type OcrWord = { text: string; confidence: number; bbox?: Box }
type OcrLine = { words: OcrWord[]; bbox?: Box }
type OcrParagraph = { lines: OcrLine[] }
export type OcrBlock = { paragraphs: OcrParagraph[] }

/** A heading in the list of a page's paragraphs (the reader shows it as one). */
export const HEADING = '## '

/** Real words of one or two capitals, kept whatever the confidence rule says. */
const SHORT_WORDS = new Set(['I', 'A', 'O', 'OK', 'TV', 'US', 'UK', 'EU', 'UN', 'AI', 'PC', 'ID', 'DJ', 'MP', 'PM', 'AM', 'IT', 'NY', 'LA', 'DC'])

const WORDISH = /^["“‘(]?[\p{L}][\p{L}'’-]*[.,;:!?)”"’—-]*$/u
const SMALL = /^(of|the|and|a|an|in|on|at|to|for|is|are|with|from|by|or|as)$/

function median(values: number[]): number {
  if (!values.length) return 0
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]!
}

/** Short, no sentence punctuation at the end, most words capitalised: a title, not prose. */
function looksLikeTitle(words: string[]): boolean {
  if (!words.length || words.length > 9) return false
  const text = words.join(' ')
  if (/[.,;:!?]["”’)]?$/.test(text) || /-$/.test(text)) return false
  const big = words.filter((w) => /^["“‘(]?(\p{Lu}|\d)/u.test(w)).length
  const small = words.filter((w) => SMALL.test(w.toLowerCase()) && !/^\p{Lu}/u.test(w)).length
  return big >= 1 && big + small === words.length && big / words.length >= 0.5
}

/**
 * Paragraphs from Tesseract's layout, without the noise around a page:
 * - what it is unsure of and doesn't look like a word (a thumb, a fold, the next page's edge)
 *   goes, and a line that is mostly unsure goes whole;
 * - a short line of capitalised words (a chapter title) stands on its own as a heading;
 * - a short line ending a sentence closes its paragraph, an indented line starts one;
 * - words broken at the end of a line join up, and the running title with the page number at
 *   the top or bottom goes away.
 */
export function paragraphsOf(blocks: OcrBlock[]): string[] {
  const keep = (w: OcrWord, inside: boolean) => {
    const letters = w.text.replace(/[^\p{L}]/gu, '')
    // Short capitals that aren't words ("EJ") and lone digits inside a paragraph are noise
    // unless Tesseract is quite sure of them.
    if (/^\p{Lu}{1,2}$/u.test(w.text) && !SHORT_WORDS.has(w.text) && w.confidence < 90) return false
    if (inside && /^\d{1,2}$/.test(w.text) && w.confidence < 90) return false
    return w.confidence >= 70 || (w.confidence >= 40 && WORDISH.test(w.text) && letters.length >= 3) || (w.confidence >= 55 && /^\d+[.,]?$/.test(w.text))
  }

  // Where a line really is: its kept words only (the line's own box takes in the noise at the
  // page's edge, which makes every line look as long as the others).
  const span = (line: OcrLine, inside: boolean): Box | undefined => {
    const boxes = line.words.filter((w) => keep(w, inside) && w.bbox).map((w) => w.bbox!)
    if (boxes.length) return { x0: Math.min(...boxes.map((b) => b.x0)), x1: Math.max(...boxes.map((b) => b.x1)) }
    return line.bbox
  }
  const spans = blocks.flatMap((b) => b.paragraphs.flatMap((p) => p.lines.filter((l) => l.words.length >= 5).map((l) => span(l, p.lines.length > 1)))).filter((b): b is Box => Boolean(b))
  const width = median(spans.map((b) => b.x1 - b.x0))
  const left = median(spans.map((b) => b.x0))

  const out: Array<{ heading: boolean; lines: string[] }> = []
  let current: string[] = []
  const close = () => {
    if (current.length) out.push({ heading: false, lines: current })
    current = []
  }

  for (const block of blocks) {
    for (const paragraph of block.paragraphs) {
      close()
      const inside = paragraph.lines.length > 1
      for (const line of paragraph.lines) {
        const sure = line.words.reduce((sum, w) => sum + w.confidence, 0) / Math.max(1, line.words.length)
        const words = line.words.filter((w) => keep(w, inside)).map((w) => w.text)
        // A line of almost nothing but noise is dropped whole.
        if (!words.length || words.length < Math.ceil(line.words.length * 0.4) || (sure < 62 && line.words.length <= 6)) continue
        const text = words.join(' ')
        const box = span(line, inside)
        const lineWidth = box && width ? (box.x1 - box.x0) / width : 1
        const indented = box && width ? box.x0 - left > width * 0.025 : false
        if (lineWidth < 0.75 && looksLikeTitle(words)) {
          close()
          out.push({ heading: true, lines: [text] })
          continue
        }
        const previous = current.at(-1)
        if (indented && previous && /[.!?:"”’)]$/.test(previous)) close()
        current.push(text)
        // The short last line of a paragraph: the next line starts a new one.
        if (lineWidth < 0.8 && /[.!?:"”’)]$/.test(text)) close()
      }
    }
  }
  close()

  const result = out.flatMap((p) => (p.heading ? [HEADING + p.lines[0]] : cleanOcr(p.lines.join('\n'))))
  // At the bottom any short title line is the running title; at the top only one with a page
  // number is (a title alone up there is the chapter's own).
  return result.filter((p, i, all) => {
    if (all.length < 2) return true
    const text = p.replace(HEADING, '')
    if (i === all.length - 1) return !runningTitle(text)
    if (i === 0) return !(runningTitle(text) && /\d/.test(text))
    return true
  })
}

/** A running title or page number: short, no sentence punctuation, every word capitalised. */
function runningTitle(text: string): boolean {
  if (text.length >= 60) return false
  if (/(^\d{1,4}\b|\b\d{1,4}$)/.test(text)) return true
  const words = text.split(' ')
  return words.length <= 6 && !/[.!?,;:]/.test(text) && words.every((w) => /^(\p{Lu}|\d)/u.test(w) || SMALL.test(w))
}

/**
 * A photo as Tesseract reads it best: grey, and big enough. A small picture (a screenshot, a
 * photo sent through a messenger) has letters a few pixels high, which it can't read, so it is
 * drawn up to about 2000 pixels first.
 */
async function forOcr(photo: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(photo)
  const long = Math.max(bitmap.width, bitmap.height)
  const scale = long < 1800 ? Math.min(4, 2000 / long) : 1
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.filter = 'grayscale(1) contrast(1.15)'
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob ?? photo), 'image/png'))
}

/** The paragraphs of each photo, in order. */
export async function readPhotos(photos: Blob[], onProgress?: (progress: OcrProgress) => void): Promise<Array<{ paragraphs: string[]; confidence: number }>> {
  const { createWorker } = await import('tesseract.js')
  let page = 0
  const worker = await createWorker('eng', 1, {
    workerPath: '/ocr/worker.min.js',
    corePath: '/ocr/',
    langPath: '/ocr/',
    workerBlobURL: false,
    logger: (m: { status: string; progress: number }) => {
      if (m.status === 'recognizing text') onProgress?.({ page: page + 1, pages: photos.length, share: m.progress })
    },
  })
  try {
    const results: Array<{ paragraphs: string[]; confidence: number }> = []
    for (const photo of photos) {
      const { data } = await worker.recognize(await forOcr(photo), {}, { blocks: true, text: true })
      const blocks = (data.blocks ?? []) as unknown as OcrBlock[]
      const paragraphs = blocks.length ? paragraphsOf(blocks) : cleanOcr(data.text)
      results.push({ paragraphs, confidence: Math.round(data.confidence) })
      page++
    }
    return results
  } finally {
    await worker.terminate()
  }
}
