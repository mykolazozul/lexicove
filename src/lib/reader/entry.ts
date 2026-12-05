// How a word met in a book becomes a row of the table: one clean sentence from the book with
// where it came from, translations without repeats, the note in the reader's language first.

/** The one sentence of a passage that holds the word, at most `max` characters, cut on a word. */
export function clipSentence(passage: string, word: string, max = 220): string {
  const text = passage.replace(/\s+/g, ' ').trim()
  if (!text) return ''
  // A sentence ends where a stop is followed by a new sentence (a capital, a quote, a digit):
  // "Who Moved My Cheese? is a story" stays one sentence.
  const sentences = text.split(/(?<=[.!?…]["'”’)]*)\s+(?=["“‘(]?[\p{Lu}\d])/u).map((s) => s.trim()).filter(Boolean)
  const needle = word.toLowerCase()
  const hit = sentences.find((s) => s.toLowerCase().includes(needle)) ?? sentences[0] ?? text
  if (hit.length <= max) return hit
  // Too long still: a window around the word, cut on spaces, with ellipses where it was cut.
  const at = Math.max(0, hit.toLowerCase().indexOf(needle))
  let start = Math.max(0, at - Math.floor((max - word.length) / 2))
  let end = Math.min(hit.length, start + max)
  start = Math.max(0, end - max)
  if (start > 0) start = hit.indexOf(' ', start) + 1 || start
  if (end < hit.length) end = hit.lastIndexOf(' ', end) > at ? hit.lastIndexOf(' ', end) : end
  return `${start > 0 ? '…' : ''}${hit.slice(start, end).trim()}${end < hit.length ? '…' : ''}`
}

/** The book's line for the examples: the sentence, its translation if there is one, then the source in brackets. */
export function bookExample(sentence: string, source: string, translation?: string | null): string {
  return `${sentence}${translation ? ` — ${translation}` : ''} (${source})`
}

/** Variants of a translation without repeats ("у захваті" and "в захваті" are one), at most `max`. */
export function joinTranslations(variants: Array<string | null | undefined>, max = 3): string {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of variants) {
    const value = (raw ?? '').trim()
    if (!value) continue
    const key = value.toLowerCase().replace(/^(у|в|ві|уві)\s+/u, '').replace(/[^\p{L}\p{N}]+/gu, '')
    if (!key || seen.has(key)) continue
    seen.add(key)
    out.push(value)
    if (out.length >= max) break
  }
  // Variants with their own commas or question marks are kept apart by semicolons.
  return out.join(out.some((v) => /[,?!]/.test(v)) ? '; ' : ', ')
}

/** The explanation: the note in the reader's language first, then the English definition. */
export function joinExplanation(meaning: string | null | undefined, note: string | null | undefined): string {
  return [note?.trim(), meaning?.trim()].filter(Boolean).join('\n')
}

/** One way of writing sounds: dictionaries' narrow /ɹ/ becomes the usual /r/, with slashes around. */
export function tidyPronunciation(value: string | null | undefined): string {
  const core = (value ?? '').trim().replace(/^[/[]+|[/\]]+$/g, '').replace(/ɹ/g, 'r').replace(/ɝ/g, 'ɜːr').trim()
  return core ? `/${core}/` : ''
}
