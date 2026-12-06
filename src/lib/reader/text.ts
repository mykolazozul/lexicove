// Plain text helpers of the reader: where a tapped word starts and ends, the sentence around it,
// the dictionary forms to try for it, and cleaning up text read from a photo.

const LETTER = /[\p{L}\p{M}'’-]/u

/** The word around a position in a text (letters, apostrophes and inner hyphens). */
export function wordAt(text: string, offset: number): { word: string; start: number; end: number } | null {
  let start = Math.min(offset, text.length)
  let end = start
  if (!LETTER.test(text[start] ?? '') && LETTER.test(text[start - 1] ?? '')) start--
  if (!LETTER.test(text[start] ?? '')) return null
  while (start > 0 && LETTER.test(text[start - 1]!)) start--
  end = start
  while (end < text.length && LETTER.test(text[end]!)) end++
  // Quotes and dashes at the edges are punctuation, not part of the word.
  while (start < end && /['’-]/.test(text[start]!)) start++
  while (end > start && /['’-]/.test(text[end - 1]!)) end--
  const word = text.slice(start, end)
  return /\p{L}/u.test(word) ? { word, start, end } : null
}

/** The sentence that holds the text between start and end. */
export function sentenceAt(text: string, start: number, end = start): string {
  const before = text.slice(0, start)
  const after = text.slice(end)
  // A sentence ends at . ! ? (or … ) followed by a space and a capital, a quote or the end.
  const opening = Math.max(...[...before.matchAll(/[.!?…]["”’)]?\s+(?=["“‘(]?\p{Lu})/gu)].map((m) => (m.index ?? 0) + m[0].length), 0)
  const closing = after.search(/[.!?…]["”’)]?(\s|$)/u)
  const stop = closing < 0 ? text.length : end + closing + after.slice(closing).match(/^[.!?…]["”’)]?/u)![0].length
  return text.slice(opening, stop).replace(/\s+/g, ' ').trim()
}

const IRREGULAR: Record<string, string> = {
  was: 'be', were: 'be', been: 'be', is: 'be', are: 'be', am: 'be',
  had: 'have', has: 'have', did: 'do', does: 'do', done: 'do', went: 'go', gone: 'go',
  made: 'make', took: 'take', taken: 'take', came: 'come', saw: 'see', seen: 'see',
  knew: 'know', known: 'know', got: 'get', gotten: 'get', gave: 'give', given: 'give',
  found: 'find', thought: 'think', told: 'tell', became: 'become', left: 'leave', felt: 'feel',
  brought: 'bring', began: 'begin', begun: 'begin', kept: 'keep', held: 'hold', wrote: 'write',
  written: 'write', stood: 'stand', heard: 'hear', meant: 'mean', met: 'meet', ran: 'run',
  paid: 'pay', sat: 'sit', spoke: 'speak', spoken: 'speak', lay: 'lie', led: 'lead', read: 'read',
  grew: 'grow', grown: 'grow', lost: 'lose', fell: 'fall', fallen: 'fall', sent: 'send',
  built: 'build', understood: 'understand', drew: 'draw', drawn: 'draw', broke: 'break',
  broken: 'break', spent: 'spend', rose: 'rise', risen: 'rise', drove: 'drive', driven: 'drive',
  bought: 'buy', wore: 'wear', worn: 'wear', chose: 'choose', chosen: 'choose', sought: 'seek',
  taught: 'teach', caught: 'catch', fought: 'fight', threw: 'throw', thrown: 'throw', flew: 'fly',
  children: 'child', men: 'man', women: 'woman', people: 'person', feet: 'foot', teeth: 'tooth',
  mice: 'mouse', better: 'good', best: 'good', worse: 'bad', worst: 'bad',
}

/**
 * Dictionary forms to try for a word as it appears in a text, most likely first:
 * "encounters" → encounters, encounter; "passed" → passed, pass, passe; "happiest" → happy…
 */
export function baseForms(word: string): string[] {
  const w = word.toLowerCase().replace(/’/g, "'").replace(/'s$/, '')
  const out = [w]
  const add = (form: string) => form.length > 1 && !out.includes(form) && out.push(form)
  if (IRREGULAR[w]) add(IRREGULAR[w])
  if (w.endsWith('ies') && w.length > 4) add(w.slice(0, -3) + 'y')
  if (w.endsWith('ves') && w.length > 4) add(w.slice(0, -3) + 'f')
  if (/(ses|xes|zes|ches|shes)$/.test(w)) add(w.slice(0, -2))
  if (w.endsWith('s') && !w.endsWith('ss') && w.length > 3) add(w.slice(0, -1))
  if (w.endsWith('ied') && w.length > 4) add(w.slice(0, -3) + 'y')
  if (w.endsWith('ed') && w.length > 4) {
    const stem = w.slice(0, -2)
    if (/(.)\1$/.test(stem) && !/(ll|ss|ff|zz)$/.test(stem)) add(stem.slice(0, -1))
    add(stem)
    add(stem + 'e')
  }
  if (w.endsWith('ing') && w.length > 5) {
    const stem = w.slice(0, -3)
    if (/(.)\1$/.test(stem) && !/(ll|ss|ff|zz)$/.test(stem)) add(stem.slice(0, -1))
    add(stem)
    add(stem + 'e')
  }
  if (w.endsWith('ier') && w.length > 4) add(w.slice(0, -3) + 'y')
  if (w.endsWith('iest') && w.length > 5) add(w.slice(0, -4) + 'y')
  if (w.endsWith('est') && w.length > 5) add(w.slice(0, -3))
  if (w.endsWith('er') && w.length > 4) add(w.slice(0, -2))
  if (w.endsWith('ly') && w.length > 4) add(w.slice(0, -2))
  return out
}

/**
 * Text read from a photo of a page, made readable: words broken by a hyphen at the end of a
 * line are joined, lines become paragraphs, and a running title with the page number at the top
 * or bottom ("The Creative Gene 9") goes away.
 */
export function cleanOcr(raw: string): string[] {
  let lines = raw.replace(/\r/g, '').split('\n')
  const header = (line: string) => {
    const t = line.trim()
    return t.length > 0 && t.length <= 60 && (/^\d{1,4}(\s+\S.*)?$/.test(t) || /^\S.*\s\d{1,4}$/.test(t)) && !/[.!?,;:]\s*\d{1,4}$/.test(t)
  }
  while (lines.length && !lines[0]!.trim()) lines.shift()
  while (lines.length && !lines.at(-1)!.trim()) lines.pop()
  if (lines.length > 3 && header(lines[0]!)) lines = lines.slice(1)
  if (lines.length > 3 && header(lines.at(-1)!)) lines = lines.slice(0, -1)

  const paragraphs: string[] = []
  let current = ''
  for (const line of lines) {
    const t = line.trim()
    if (!t) {
      if (current) paragraphs.push(current)
      current = ''
      continue
    }
    if (!current) current = t
    else if (/[\p{L}]-$/u.test(current) && /^\p{Ll}/u.test(t)) current = current.slice(0, -1) + t
    else current += ' ' + t
  }
  if (current) paragraphs.push(current)
  return paragraphs.map((p) => p.replace(/\s+/g, ' ').replace(/\s([,.;:!?])/g, '$1').trim()).filter(Boolean)
}

/** Words everyone knows at this point; the card's arrows skip them. */
const COMMON = new Set(
  ('a an the and or but if so as at by for from in into of off on onto out over to up with without about above after again against all am any are be been before being below between both did do does doing down during each few further had has have having he her here hers herself him himself his how i is it its itself just me more most my myself no nor not now once only other our ours ourselves own same she should some such than that their theirs them themselves then there these they this those through too under until very was we were what when where which while who whom why will would you your yours yourself yourselves can could may might must shall one two like also even still yet can\'t don\'t isn\'t i\'m it\'s that\'s there\'s')
    .split(' '),
)

export type Spot = { word: string; start: number; end: number }

/** Every word of the sentence that holds start–end, with where it is in the text. */
export function sentenceWords(text: string, start: number, end = start): Spot[] {
  const sentence = sentenceAt(text, start, end)
  const from = Math.max(0, text.lastIndexOf(sentence.slice(0, 20), start + 1))
  const until = from + sentence.length + 5
  const spots: Spot[] = []
  for (const m of text.slice(from, until).matchAll(/[\p{L}][\p{L}\p{M}'’-]*/gu)) {
    const at = wordAt(text, from + m.index!)
    if (at && (!spots.length || spots.at(-1)!.start !== at.start)) spots.push(at)
  }
  return spots
}

/** The next (or previous) word worth looking up in the same sentence, or null. */
export function neighbour(text: string, current: { start: number; end: number }, step: 1 | -1, known: (word: string) => boolean): Spot | null {
  const spots = sentenceWords(text, current.start, current.end)
  const here = spots.findIndex((s) => s.start === current.start)
  for (let i = (here < 0 ? (step > 0 ? -1 : spots.length) : here) + step; i >= 0 && i < spots.length; i += step) {
    const spot = spots[i]!
    const lower = spot.word.toLowerCase()
    if (lower.length < 3 || COMMON.has(lower) || /^\p{Lu}/u.test(spot.word) && i > 0 || known(lower)) continue
    return spot
  }
  return null
}

/** A small word (in, to, the…): not underlined, skipped by the card's arrows. */
export function isCommon(word: string): boolean {
  return COMMON.has(word.toLowerCase().replace(/’/g, "'"))
}

/**
 * Probably a name ("Spencer" in "Dr Spencer Johnson"): a capital letter not at the start of its
 * sentence, and not a word in capitals throughout ("KENNETH" is set in capitals, not a name test).
 */
export function looksLikeName(text: string, start: number, word: string): boolean {
  if (!/^\p{Lu}\p{Ll}/u.test(word)) return false
  const before = text.slice(0, start).replace(/["“‘(\s]+$/u, '')
  if (!before) return false
  if (/[.!?…:]$/.test(before)) return false
  // A heading in title case ("An Amazing Way to Deal with Change") capitalises ordinary words.
  const from = Math.max(before.search(/[^.!?…\n]*$/), 0)
  const rest = text.slice(start)
  const end = rest.search(/[.!?…\n]/)
  const to = end === -1 ? text.length : start + end
  const long = text.slice(from, to).match(/\p{L}{4,}/gu) ?? []
  const capital = long.filter((w) => /^\p{Lu}/u.test(w)).length
  if (capital >= 3 && capital / long.length >= 0.6) return false
  return true
}

const PARTICLES = new Set(['with', 'up', 'out', 'off', 'on', 'in', 'over', 'through', 'back', 'down', 'away', 'about', 'for', 'into', 'after', 'across', 'along', 'around', 'apart', 'forward', 'ahead', 'by', 'from', 'of', 'to'])

/**
 * "deal" followed by "with", "look" by "forward": the phrase the word is likely part of, for the
 * card to offer ("deal with?"), or undefined.
 */
export function phraseAfter(text: string, end: number, word: string): string | undefined {
  if (word.includes(' ')) return undefined
  const next = text.slice(end).match(/^[\s]+([A-Za-z]+)/)?.[1]
  if (!next || !PARTICLES.has(next.toLowerCase())) return undefined
  return `${word.toLowerCase()} ${next.toLowerCase()}`
}

const VERB_BEFORE = new Set(['to', 'will', 'would', 'can', 'could', 'shall', 'should', 'must', 'may', 'might', "don't", "doesn't", "didn't", "won't", "can't", 'not', 'i', 'we', 'they', 'you'])
const NOUN_BEFORE = new Set(['a', 'an', 'the', 'my', 'your', 'his', 'her', 'its', 'our', 'their', 'this', 'that', 'these', 'those', 'some', 'any', 'no', 'every', 'each'])

/**
 * The part of speech a word likely has in its sentence, from the word before it ("to nourish" →
 * verb, "the change" → noun); undefined when that says nothing.
 */
export function partOfSpeech(sentence: string, word: string): 'verb' | 'noun' | undefined {
  const words: string[] = sentence.toLowerCase().replace(/’/g, "'").match(/[\p{L}']+/gu) ?? []
  const at = words.indexOf(word.toLowerCase().replace(/’/g, "'"))
  const before = at > 0 ? words[at - 1] : undefined
  if (!before) return undefined
  if (VERB_BEFORE.has(before)) return 'verb'
  if (NOUN_BEFORE.has(before)) return 'noun'
  return undefined
}
