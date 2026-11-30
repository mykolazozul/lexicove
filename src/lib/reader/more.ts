// "More" on the word card: synonyms, antonyms and the word's family, from Datamuse (free, no
// key, open to browsers). Only the word is sent, and only when the user opens "More".

export type MoreAboutWord = { synonyms: string[]; antonyms: string[]; family: string[] }

const NEGATIONS = ['un', 'in', 'im', 'il', 'ir', 'dis', 'non']
const ENDINGS = ['ability', 'ibility', 'ation', 'ition', 'ments', 'ment', 'ness', 'able', 'ible', 'tion', 'sion', 'ity', 'ive', 'ous', 'ing', 'ed', 'er', 'ly', 'al', 'es', 's', 'e']

type Datamuse = Array<{ word: string; score?: number }>

async function datamuse(query: string): Promise<string[]> {
  const response = await fetch(`https://api.datamuse.com/words?${query}`)
  if (!response.ok) return []
  return ((await response.json()) as Datamuse).map((w) => w.word)
}

/** The part of a word its family shares: "inconceivable" → "conceiv". */
export function stemOf(word: string): string {
  let stem = word.toLowerCase()
  const negation = NEGATIONS.find((p) => stem.startsWith(p) && stem.length - p.length >= 5)
  if (negation) stem = stem.slice(negation.length)
  for (const ending of ENDINGS) {
    if (stem.endsWith(ending) && stem.length - ending.length >= 4) {
      stem = stem.slice(0, -ending.length)
      break
    }
  }
  return stem
}

/** The same word without a prefix of negation, when that is a word: "inconceivable" → "conceivable". */
export function withoutNegation(word: string): string | null {
  const lower = word.toLowerCase()
  const negation = NEGATIONS.find((p) => lower.startsWith(p) && lower.length - p.length >= 4)
  return negation ? lower.slice(negation.length) : null
}

export async function moreAbout(word: string): Promise<MoreAboutWord> {
  const lower = word.trim().toLowerCase()
  if (!lower || lower.length > 60) return { synonyms: [], antonyms: [], family: [] }
  const phrase = lower.includes(' ')
  const q = encodeURIComponent(lower)
  const stem = stemOf(lower)
  const opposite = withoutNegation(lower)
  const [synonyms, antonyms, family, real] = await Promise.all([
    datamuse(`rel_syn=${q}&max=8`).catch(() => []),
    datamuse(`rel_ant=${q}&max=6`).catch(() => []),
    phrase || stem.length < 4 ? Promise.resolve([]) : datamuse(`sp=*${encodeURIComponent(stem)}*&max=20`).catch(() => []),
    opposite ? datamuse(`sp=${encodeURIComponent(opposite)}&max=1`).catch(() => []) : Promise.resolve([]),
  ])
  const ants = [...antonyms]
  if (opposite && real[0] === opposite && !ants.includes(opposite)) ants.unshift(opposite)
  return {
    synonyms: synonyms.filter((w) => w !== lower).slice(0, 8),
    antonyms: ants.filter((w) => w !== lower).slice(0, 6),
    // Close relatives only: not much longer than the word, no phrases.
    family: family.filter((w) => w !== lower && !w.includes(' ') && w.length <= lower.length + 5).slice(0, 10),
  }
}
