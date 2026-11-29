// Reading photographed pages: Tesseract (tesseract.js) runs on the device, with its engine and
// the English model served from our own /ocr (vite.config.ts), so nothing leaves the device and
// nothing costs money. The engine starts for a batch of photos and stops right after, so it
// doesn't stay in memory.

import { cleanOcr } from './text'

export type OcrProgress = { page: number; pages: number; share: number }

type OcrWord = { text: string; confidence: number }
type OcrLine = { words: OcrWord[] }
type OcrParagraph = { lines: OcrLine[] }
export type OcrBlock = { paragraphs: OcrParagraph[] }

/** Real words of one or two capitals, kept whatever the confidence rule says. */
const SHORT_WORDS = new Set(['I', 'A', 'O', 'OK', 'TV', 'US', 'UK', 'EU', 'UN', 'AI', 'PC', 'ID', 'DJ', 'MP', 'PM', 'AM', 'IT', 'NY', 'LA', 'DC'])

const WORDISH = /^["“‘(]?[\p{L}][\p{L}'’-]*[.,;:!?)”"’—-]*$/u

/**
 * Paragraphs from Tesseract's layout, without the noise around a page: what it is unsure of and
 * doesn't look like a word (a thumb, a fold, the next page's edge) goes, lines join into
 * paragraphs, words broken at the end of a line join up, and a running title with the page
 * number at the top or bottom goes too.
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
  const lines: string[][] = []
  for (const block of blocks) {
    for (const paragraph of block.paragraphs) {
      const text: string[] = []
      const inside = paragraph.lines.length > 1
      for (const line of paragraph.lines) {
        const words = line.words.filter((w) => keep(w, inside)).map((w) => w.text)
        // A line of almost nothing but noise is dropped whole.
        if (words.length && words.length >= Math.ceil(line.words.length * 0.4)) text.push(words.join(' '))
      }
      if (text.length) lines.push(text)
    }
  }
  return lines.flatMap((paragraph) => cleanOcr(paragraph.join('\n')))
    .filter((p, i, all) => !((i === 0 || i === all.length - 1) && all.length > 1 && runningTitle(p)))
}

/** A running title or page number: short, no sentence punctuation, every word capitalised. */
function runningTitle(text: string): boolean {
  if (text.length >= 60) return false
  if (/(^\d{1,4}\b|\b\d{1,4}$)/.test(text)) return true
  const words = text.split(' ')
  return words.length <= 6 && !/[.!?,;:]/.test(text) && words.every((w) => /^(\p{Lu}|\d)/u.test(w) || /^(of|the|and|a|an|in|on|to|for)$/.test(w))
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
      const { data } = await worker.recognize(photo, {}, { blocks: true, text: true })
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
