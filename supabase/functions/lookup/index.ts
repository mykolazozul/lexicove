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
    if (text.length > 4000) throw new HttpError(413, 'too_large')
    const body = JSON.parse(text || '{}') as { action?: unknown; word?: unknown; sentence?: unknown; target?: unknown; from?: unknown; key?: unknown }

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

function ask(key: string, model: string, prompt: string): Promise<Response> {
  return fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
        responseSchema: {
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
        },
      },
    }),
  })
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
