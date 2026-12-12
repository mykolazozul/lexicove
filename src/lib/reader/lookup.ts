// What the reader shows for a tapped word, in layers:
// - quick and free: the dictionary form, pronunciation, meaning and an example (dictionaryapi.dev)
//   and a translation (MyMemory), straight from the browser;
// - smart: Gemini, which reads the sentence and translates this very use, with examples and a
//   note (supabase/functions/lookup, cached, with a daily share per person);
// - real sentences with human translations from Tatoeba (through the same function).

import { lookUp, translate } from '../dictionary'
import type { TranslateTo } from '../locale'
import { supabase } from '../supabase'
import { baseForms, partOfSpeech } from './text'

export type Example = { en: string; tr: string }

export type Quick = { lemma: string; pronunciation: string; meaning: string; example: string; translation: string }

export type Smart = {
  lemma: string
  translation: string
  alternatives: string[]
  partOfSpeech: string
  level: string
  meaning: string
  note: string
  examples: Example[]
}

export type SmartAnswer = { state: 'ok'; result: Smart } | { state: 'off' | 'limited' | 'failed' }

/** The language of the text being read. */
export type SourceLang = 'en' | 'es' | 'de'

/**
 * English articles have no word of their own in Ukrainian, and machine translation turns "the"
 * into "цей" ("this"), which is wrong in nearly every sentence. They get what they really are.
 */
const ARTICLES: Record<string, Record<TranslateTo, string>> = {
  the: {
    uk: '— (означений артикль: окремо не перекладається)',
    es: 'el, la, los, las (artículo definido)',
    'es-419': 'el, la, los, las (artículo definido)',
  },
  a: {
    uk: '— (неозначений артикль: зазвичай не перекладається; інколи «один», «якийсь»)',
    es: 'un, una (artículo indefinido)',
    'es-419': 'un, una (artículo indefinido)',
  },
  an: {
    uk: '— (неозначений артикль перед голосним звуком: зазвичай не перекладається)',
    es: 'un, una (artículo indefinido, antes de vocal)',
    'es-419': 'un, una (artículo indefinido, antes de vocal)',
  },
}

/** What an English article really is in the reader's language, or null for any other word. */
export function articleGloss(word: string, target: TranslateTo | 'en', from: SourceLang = 'en'): string | null {
  if (from !== 'en' || target === 'en') return null
  return ARTICLES[word.trim().toLowerCase()]?.[target] ?? null
}

export async function quick(word: string, target: TranslateTo | 'en', sentence = '', from: SourceLang = 'en'): Promise<Quick> {
  // A passage: no dictionary entry, only its translation, a few sentences at a time.
  if (word.split(' ').length > 6) {
    const parts: string[] = []
    for (const piece of word.match(/[^.!?]+[.!?]*\s*/g) ?? [word]) {
      if (parts.length && (parts.at(-1)! + piece).length <= 450) parts[parts.length - 1] += piece
      else parts.push(piece.slice(0, 450))
    }
    const translated = await Promise.all(parts.map((part) => translate(part.trim(), target, from).catch(() => null)))
    return { lemma: word, pronunciation: '', meaning: '', example: '', translation: translated.filter(Boolean).join(' ') }
  }
  // The free dictionary is English only; Spanish and German words get their translation alone.
  if (from !== 'en') {
    const lemma = from === 'de' && /^\p{Lu}/u.test(word) ? word : word.toLowerCase()
    const translation = (await translate(lemma, target, from).catch(() => null)) ?? ''
    return { lemma, pronunciation: '', meaning: '', example: '', translation }
  }
  const article = articleGloss(word, target, from)
  if (article) return { lemma: word.trim().toLowerCase(), pronunciation: '', meaning: '', example: '', translation: article }
  const phrase = word.includes(' ')
  const forms = phrase ? [word.toLowerCase()] : baseForms(word).slice(0, 4)
  let found: Awaited<ReturnType<typeof lookUp>> = null
  let lemma = forms[0] ?? word
  for (const form of forms) {
    found = await lookUp(form, partOfSpeech(sentence, word)).catch(() => null)
    if (found) {
      lemma = form
      break
    }
  }
  const translation = (await translate(lemma, target).catch(() => null)) ?? ''
  return { lemma, pronunciation: found?.pronunciation ?? '', meaning: found?.explanation ?? '', example: found?.example ?? '', translation }
}

async function call<T>(body: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new Error('offline')
  const { data, error } = await supabase.functions.invoke<T>('lookup', { body })
  if (error || !data) throw error ?? new Error('lookup')
  return data
}

export async function smart(word: string, sentence: string, target: TranslateTo | 'en', from: SourceLang = 'en'): Promise<SmartAnswer> {
  const data = await call<{ available?: boolean; limited?: boolean; failed?: boolean; result?: Smart }>({ action: 'smart', word, sentence, target, from })
  if (!data.available) return { state: 'off' }
  if (data.limited) return { state: 'limited' }
  if (!data.result) return { state: 'failed' }
  return { state: 'ok', result: data.result }
}

export async function realExamples(word: string, target: TranslateTo | 'en', from: SourceLang = 'en'): Promise<Example[]> {
  const data = await call<{ examples?: Example[] }>({ action: 'examples', word, target, from })
  return data.examples ?? []
}

/** A whole sentence in the user's language (MyMemory, up to 450 characters). */
export async function translateSentence(sentence: string, target: TranslateTo | 'en', from: SourceLang = 'en'): Promise<string | null> {
  return translate(sentence.slice(0, 450), target, from)
}
