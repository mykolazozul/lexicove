// Word look-ups for the reader (src/lib/reader/lookup.ts), for signed-in users only.
//
// "smart": Gemini reads the word in its sentence and answers with the translation it has there,
// the base form, a short meaning, a usage note and examples. It runs on the person's own key
// (saved in Settings, kept in Vault) or, for the people an admin chose, on the owner's key
// (GEMINI_API_KEY in the project's secrets); without either the reader uses its free
// dictionaries. Answers are cached for everyone, and each person has a daily share.
//
// "key": saves a person's own key, once Google has accepted it.
//
// "examples": real sentences with human translations from Tatoeba (no key; it has no CORS, so
// it goes through here).
//
// "quiz": three questions on a passage heard in the listening practice — two to choose from and
// one to answer in one's own words; "grade": Gemini checks that answer against the passage.
// Same keys and daily share as "smart"; quizzes are cached for everyone.

import { createClient } from 'npm:@supabase/supabase-js@2'

const ALLOWED_ORIGINS = ['https://lexicove.vercel.app', 'http://localhost:5173']
/** Look-ups a day: many on one's own key, fewer on the owner's (it is shared). */
const DAILY_OWN = 1000
const DAILY_SHARED = 150
const LANGUAGES: Record<string, { name: string; tatoeba: string }> = {
  uk: { name: 'Ukrainian', tatoeba: 'ukr' },
  es: { name: 'Spanish (as spoken in Spain)', tatoeba: 'spa' },
  'es-419': { name: 'Latin American Spanish (as spoken in Peru)', tatoeba: 'spa' },
  en: { name: 'English', tatoeba: 'eng' },
}

// The language of the text being read (src/lib/target.ts): English, Spanish or German.
const SOURCES: Record<string, { name: string; tatoeba: string }> = {
  en: { name: 'English', tatoeba: 'eng' },
  es: { name: 'Spanish', tatoeba: 'spa' },
  de: { name: 'German', tatoeba: 'deu' },
}

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
})

type Smart = {
  lemma: string
  translation: string
  alternatives: string[]
  partOfSpeech: string
  level: string
  meaning: string
  note: string
  examples: Array<{ en: string; tr: string }>
}

class HttpError extends Error {
  constructor(public status: number, public code: string) {
    super(code)
  }
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin') ?? ''
  const headers = {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json',
    Vary: 'Origin',
  }
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers })

  try {
    if (req.method !== 'POST') throw new HttpError(405, 'method_not_allowed')
    if (!ALLOWED_ORIGINS.includes(origin)) throw new HttpError(403, 'forbidden')
    const jwt = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
    const { data: who } = jwt ? await admin.auth.getUser(jwt) : { data: { user: null } }
    if (!who.user || who.user.is_anonymous) throw new HttpError(401, 'unauthorized')

    const text = await req.text()
    if (text.length > 12000) throw new HttpError(413, 'too_large')
    const body = JSON.parse(text || '{}') as { action?: unknown; word?: unknown; sentence?: unknown; target?: unknown; from?: unknown; key?: unknown; passage?: unknown; question?: unknown; answer?: unknown; sample?: unknown }

    if (body.action === 'key') {
      const key = typeof body.key === 'string' ? body.key.trim() : ''
      if (!/^[A-Za-z0-9._-]{30,300}$/.test(key)) return reply(200, { ok: false, error: 'bad_key' })
      // One small call to Google: a key it refuses is not kept.
      const check = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1', { headers: { 'x-goog-api-key': key } })
      if (!check.ok) return reply(200, { ok: false, error: 'refused' })
      const { error } = await admin.rpc('ai_store_key', { p_user: who.user.id, p_key: key })
      if (error) throw error
      return reply(200, { ok: true })
    }

    if (body.action === 'quiz' || body.action === 'grade') {
      const passage = typeof body.passage === 'string' ? body.passage.trim().replace(/\s+/g, ' ').slice(0, 6000) : ''
      if (passage.length < 80) throw new HttpError(400, 'too_short')
      const quizFrom = typeof body.from === 'string' && body.from in SOURCES ? body.from : 'en'
      const quizTarget = typeof body.target === 'string' && body.target in LANGUAGES ? body.target : 'uk'
      const key = await keyFor(who.user.id)
      if (!key.key) return reply(200, { available: false })
      if (body.action === 'quiz') {
        const cacheKey = await sha256(`quiz1|${quizFrom}|${quizTarget}|${passage}`)
        const { data: cached } = await admin.from('lookup_cache').select('result').eq('key', cacheKey).maybeSingle()
        if (cached) return reply(200, { available: true, result: cached.result })
        if (!(await take(who.user.id, key.own))) return reply(200, { available: true, limited: true })
        const result = await quiz(key.key, passage, SOURCES[quizFrom]!.name, LANGUAGES[quizTarget]!.name)
        if (!result) return reply(200, { available: true, failed: true })
        await admin.from('lookup_cache').upsert({ key: cacheKey, result })
        return reply(200, { available: true, result })
      }
      const question = clip(body.question, 400)
      const answer = clip(body.answer, 600)
      if (!question || !answer) throw new HttpError(400, 'bad_answer')
      if (!(await take(who.user.id, key.own))) return reply(200, { available: true, limited: true })
      const result = await grade(key.key, passage, question, answer, clip(body.sample, 400), SOURCES[quizFrom]!.name, LANGUAGES[quizTarget]!.name)
      return reply(200, result ? { available: true, result } : { available: true, failed: true })
    }

    const word = typeof body.word === 'string' ? body.word.trim().replace(/\s+/g, ' ') : ''
    const sentence = typeof body.sentence === 'string' ? body.sentence.trim().replace(/\s+/g, ' ').slice(0, 600) : ''
    const from = typeof body.from === 'string' && body.from in SOURCES ? body.from : 'en'
    let target = typeof body.target === 'string' && body.target in LANGUAGES ? body.target : 'uk'
    // Nobody needs a text translated into its own language.
    if (LANGUAGES[target]!.tatoeba === SOURCES[from]!.tatoeba) target = 'uk'
    // A word, a phrase, or a whole passage picked in the reader (only translated).
    if (!word || word.length > 1200) throw new HttpError(400, 'bad_word')

    if (body.action === 'examples') return reply(200, { examples: word.length > 80 ? [] : await examples(word, target, from) })
    if (body.action !== 'smart') throw new HttpError(400, 'unknown_action')

    const { data: keys, error: keyError } = await admin.rpc('ai_key_for', { p_user: who.user.id })
    if (keyError) throw keyError
    const own = (keys as { key: string | null; owner_key: boolean } | null)?.key ?? null
    const shared = (keys as { owner_key?: boolean } | null)?.owner_key ? (Deno.env.get('GEMINI_API_KEY') ?? null) : null
    const key = own ?? shared
    if (!key) return reply(200, { available: false })

    // English keeps its old cache key; other source languages get their own.
    const cacheKey = await sha256(from === 'en' ? `v1|${word.toLowerCase()}|${sentence.toLowerCase()}|${target}` : `v2|${from}|${word.toLowerCase()}|${sentence.toLowerCase()}|${target}`)
    const { data: cached } = await admin.from('lookup_cache').select('result').eq('key', cacheKey).maybeSingle()
    if (cached) return reply(200, { available: true, result: cached.result })

    const { data: allowed, error: takeError } = await admin.rpc('lookup_take', { p_user: who.user.id, p_limit: own ? DAILY_OWN : DAILY_SHARED })
    if (takeError) throw takeError
    if (!allowed) return reply(200, { available: true, limited: true })

    const result = await gemini(key, word, sentence, LANGUAGES[target]!.name, SOURCES[from]!.name)
    if (!result) return reply(200, { available: true, failed: true })
    await admin.from('lookup_cache').upsert({ key: cacheKey, result })
    return reply(200, { available: true, result })
  } catch (error) {
    if (!(error instanceof HttpError)) console.error(error)
    const status = error instanceof HttpError ? error.status : 500
    return reply(status, { error: error instanceof HttpError ? error.code : 'internal_error' })
  }
})

/** The key to use: one's own, or the owner's for the people allowed it. */
async function keyFor(user: string): Promise<{ key: string | null; own: boolean }> {
  const { data: keys, error } = await admin.rpc('ai_key_for', { p_user: user })
  if (error) throw error
  const own = (keys as { key: string | null } | null)?.key ?? null
  const shared = (keys as { owner_key?: boolean } | null)?.owner_key ? (Deno.env.get('GEMINI_API_KEY') ?? null) : null
  return { key: own ?? shared, own: Boolean(own) }
}

/** One look-up from the day's share. */
async function take(user: string, own: boolean): Promise<boolean> {
  const { data, error } = await admin.rpc('lookup_take', { p_user: user, p_limit: own ? DAILY_OWN : DAILY_SHARED })
  if (error) throw error
  return Boolean(data)
}

/** Asks the models in turn (a busy or over-limit one makes way for the next) for JSON of a schema. */
async function askJson(key: string, prompt: string, schema: unknown): Promise<unknown | null> {
  const model = Deno.env.get('GEMINI_MODEL') || 'gemini-flash-latest'
  const models = [...new Set([model, 'gemini-flash-lite-latest', 'gemini-2.5-flash', 'gemini-2.5-flash-lite'])]
  for (const name of models) {
    const response = await ask(key, name, prompt, schema)
    if (response.ok) {
      const data = (await response.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> }
      try {
        return JSON.parse(data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '')
      } catch {
        return null
      }
    }
    console.error('gemini', name, response.status, (await response.text()).slice(0, 200))
    if (![404, 429, 500, 503].includes(response.status)) return null
  }
  return null
}

type Quiz = {
  choice: Array<{ question: string; options: string[]; answer: number; why: string }>
  open: { question: string; sample: string }
}

async function quiz(key: string, passage: string, source: string, language: string): Promise<Quiz | null> {
  const prompt = [
    `A learner whose language is ${language} has just listened to this ${source} passage: "${passage}".`,
    `Write three ${source} questions that check they understood it (the meaning, not single words), in simple ${source} that a learner can follow.`,
    `"choice": two questions, each with "options" — four short answers, exactly one right ("answer" is its index, 0 to 3) — and "why": one sentence in ${language} saying why, quoting the passage.`,
    `"open": one question to answer in one's own words in one or two sentences, with "sample": a good short answer in ${source}.`,
    'Ask only about what the passage says.',
  ].join(' ')
  const schema = {
    type: 'OBJECT',
    properties: {
      choice: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: { question: { type: 'STRING' }, options: { type: 'ARRAY', items: { type: 'STRING' } }, answer: { type: 'INTEGER' }, why: { type: 'STRING' } },
          required: ['question', 'options', 'answer', 'why'],
        },
      },
      open: { type: 'OBJECT', properties: { question: { type: 'STRING' }, sample: { type: 'STRING' } }, required: ['question', 'sample'] },
    },
    required: ['choice', 'open'],
  }
  const raw = (await askJson(key, prompt, schema)) as Partial<Quiz> | null
  if (!raw || !Array.isArray(raw.choice) || !raw.open) return null
  const choice = raw.choice
    .map((c) => ({
      question: clip(c?.question, 300),
      options: Array.isArray(c?.options) ? c.options.map((o) => clip(o, 200)).filter(Boolean).slice(0, 4) : [],
      answer: Number(c?.answer),
      why: clip(c?.why, 400),
    }))
    .filter((c) => c.question && c.options.length === 4 && Number.isInteger(c.answer) && c.answer >= 0 && c.answer < 4)
    .slice(0, 2)
  const open = { question: clip(raw.open.question, 300), sample: clip(raw.open.sample, 400) }
  return choice.length && open.question ? { choice, open } : null
}

type Grade = { score: number; feedback: string; better: string }

async function grade(key: string, passage: string, question: string, answer: string, sample: string, source: string, language: string): Promise<Grade | null> {
  const prompt = [
    `A learner whose language is ${language} listened to this ${source} passage: "${passage}".`,
    `Question: "${question}". A good answer would be like: "${sample}". The learner answered: "${answer}".`,
    'Judge whether the answer shows they understood, not grammar. "score": 2 if right, 1 if partly, 0 if wrong or off the point.',
    `"feedback": one or two kind sentences in ${language}: what was right, what was missed, and one language mistake if any.`,
    `"better": the learner's answer said correctly in natural ${source}, keeping their idea (or the right answer if theirs was wrong).`,
  ].join(' ')
  const schema = {
    type: 'OBJECT',
    properties: { score: { type: 'INTEGER' }, feedback: { type: 'STRING' }, better: { type: 'STRING' } },
    required: ['score', 'feedback', 'better'],
  }
  const raw = (await askJson(key, prompt, schema)) as Partial<Grade> | null
  if (!raw) return null
  const score = Math.max(0, Math.min(2, Math.round(Number(raw.score) || 0)))
  return { score, feedback: clip(raw.feedback, 600), better: clip(raw.better, 400) }
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

const clip = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '')

async function gemini(key: string, word: string, sentence: string, language: string, source = 'English'): Promise<Smart | null> {
  const model = Deno.env.get('GEMINI_MODEL') || 'gemini-flash-latest'
  const passage = word.split(' ').length > 6
  const prompt = passage
    ? [
        `Translate this ${source} passage into natural ${language}, keeping its meaning and tone: "${word}".`,
        'Answer in JSON. "translation": the translation. "lemma": an empty string. "meaning": one English sentence on what it says.',
        `"note": one or two sentences in ${language} on any idioms or hard phrases in it (empty if none). "examples": an empty list.`,
      ].join(' ')
    : [
        `You help a ${language} speaker read ${source}. Explain the ${source} word or phrase "${word}"`,
        sentence ? `exactly as it is used in this sentence: "${sentence}".` : 'in its most common sense.',
        `Answer in JSON. "translation": the best ${language} translation for this use, short, as a dictionary would give it.`,
        `"alternatives": up to 3 other ${language} translations. "lemma": the dictionary form of the ${source} word or phrase${source === 'German' ? ' (a noun with its article, e.g. "der Hund")' : source === 'Spanish' ? ' (a noun with its article, e.g. "el perro")' : ''}.`,
        '"partOfSpeech": in English, one word. "level": its CEFR level (A1–C2).',
        '"meaning": a short English definition of this sense. ',
        `"note": one or two sentences in ${language} on how and where it is used (register, typical collocations, traps).`,
        `"examples": 3 natural ${source} sentences with this sense, each with its ${language} translation ("en" holds the ${source} one, "tr" the translation).`,
      ].join(' ')
  // When a model is busy ("high demand", 503) or over its limit, the next one is tried.
  const models = [...new Set([model, 'gemini-flash-lite-latest', 'gemini-2.5-flash', 'gemini-2.5-flash-lite'])]
  let response: Response | null = null
  for (const name of models) {
    response = await ask(key, name, prompt)
    if (response.ok || ![404, 429, 500, 503].includes(response.status)) break
    console.error('gemini', name, response.status, (await response.text()).slice(0, 200))
  }
  if (!response || !response.ok) {
    if (response && !response.bodyUsed) console.error('gemini', response.status, (await response.text()).slice(0, 300))
    return null
  }
  return readSmart(response, word, passage)
}

function ask(key: string, model: string, prompt: string, schema: unknown = SMART_SCHEMA): Promise<Response> {
  return fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
        responseSchema: schema,
      },
    }),
  })
}

const SMART_SCHEMA = {
  type: 'OBJECT',
  properties: {
    lemma: { type: 'STRING' },
    translation: { type: 'STRING' },
    alternatives: { type: 'ARRAY', items: { type: 'STRING' } },
    partOfSpeech: { type: 'STRING' },
    level: { type: 'STRING' },
    meaning: { type: 'STRING' },
    note: { type: 'STRING' },
    examples: { type: 'ARRAY', items: { type: 'OBJECT', properties: { en: { type: 'STRING' }, tr: { type: 'STRING' } }, required: ['en', 'tr'] } },
  },
  required: ['lemma', 'translation', 'meaning', 'examples'],
}

async function readSmart(response: Response, word: string, passage: boolean): Promise<Smart | null> {
  const data = (await response.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> }
  const raw = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? ''
  try {
    const parsed = JSON.parse(raw) as Partial<Smart>
    const result: Smart = {
      lemma: passage ? word.slice(0, 80) : clip(parsed.lemma, 80) || word,
      translation: clip(parsed.translation, passage ? 3000 : 200),
      alternatives: Array.isArray(parsed.alternatives) ? parsed.alternatives.map((a) => clip(a, 80)).filter(Boolean).slice(0, 3) : [],
      partOfSpeech: clip(parsed.partOfSpeech, 30),
      level: clip(parsed.level, 4),
      meaning: clip(parsed.meaning, 400),
      note: clip(parsed.note, 600),
      examples: Array.isArray(parsed.examples)
        ? parsed.examples.map((e) => ({ en: clip(e?.en, 300), tr: clip(e?.tr, 300) })).filter((e) => e.en).slice(0, 4)
        : [],
    }
    return result.translation ? result : null
  } catch {
    return null
  }
}

type TatoebaResult = { text?: string; translations?: Array<Array<{ text?: string; lang?: string }>> }

async function examples(word: string, target: string, from = 'en'): Promise<Array<{ en: string; tr: string }>> {
  const lang = LANGUAGES[target]!.tatoeba
  const source = SOURCES[from]!.tatoeba
  const cacheKey = await sha256(from === 'en' ? `tatoeba|${word.toLowerCase()}|${target}` : `tatoeba|${from}|${word.toLowerCase()}|${target}`)
  const { data: cached } = await admin.from('lookup_cache').select('result').eq('key', cacheKey).maybeSingle()
  if (cached) return cached.result as Array<{ en: string; tr: string }>
  const query = word.includes(' ') ? `"${word}"` : `=${word}`
  const url = `https://tatoeba.org/en/api_v0/search?from=${source}&to=${lang}&query=${encodeURIComponent(query)}&trans_filter=limit&trans_to=${lang}&sort=relevance`
  const response = await fetch(url, { headers: { accept: 'application/json' } })
  if (!response.ok) return []
  const data = (await response.json()) as { results?: TatoebaResult[] }
  const found = (data.results ?? [])
    .map((r) => ({ en: clip(r.text, 300), tr: clip(r.translations?.flat().find((t) => t.lang === lang)?.text, 300) }))
    .filter((e) => e.en && e.tr)
    .slice(0, 5)
  await admin.from('lookup_cache').upsert({ key: cacheKey, result: found })
  return found
}
