// Streak reminders, the word of the day and duel challenges over Web Push.
//
// "public_key" is public: the app needs the VAPID public key to subscribe. On the first call the
// key pair is created here and stored in Vault, so the private key never leaves the server.
// "remind" runs every hour from pg_cron and must carry the cron token that lives in Vault. Each
// run sends the streak reminders due at 19:00 and the words of the day due at 09:00, local time.
// "duel_invite" comes from a database trigger (with the same token) when a friend is challenged.
// "note" comes from the trigger on notes: an invite to play together, a friend beating your record,
// being verified.

import { createClient } from 'npm:@supabase/supabase-js@2'
import { createVapidKeys, sendPush, type Vapid } from './webpush.ts'

const ALLOWED_ORIGINS = ['https://lexicove.vercel.app', 'http://localhost:5173']
const SUBJECT = 'https://lexicove.vercel.app'
const MAX_BODY_BYTES = 4 * 1024
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
})

type Config = { public_key: string | null; private_jwk: string | null; cron_token: string | null }
type Subscription = { id: string; endpoint: string; p256dh: string; auth: string; locale: 'uk' | 'en' | 'es' }
type StreakTarget = Subscription & { streak: number }
type WordTarget = Subscription & { word: string; translation: string }
type InviteTarget = Subscription & { duel_id: string; name: string; stake: number; level: string; rematch: boolean }
type NoteTarget = Subscription & { kind: string; name: string; data: { room?: string; game?: string; score?: number } | null }
type Message = { title: string; body: string; url: string; tag: string }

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

  try {
    if (req.method !== 'POST') throw new HttpError(405, 'method_not_allowed')
    const text = await req.text()
    if (text.length > MAX_BODY_BYTES) throw new HttpError(413, 'too_large')
    const body = JSON.parse(text || '{}') as { action?: unknown; duel?: unknown; note?: unknown }

    if (body.action === 'public_key') {
      const config = await ensureKeys()
      return new Response(JSON.stringify({ public_key: config.public_key }), { status: 200, headers })
    }
    if (body.action === 'remind' || body.action === 'duel_invite' || body.action === 'note') {
      const config = await ensureKeys()
      if (!config.cron_token || !sameSecret(req.headers.get('x-cron-token') ?? '', config.cron_token)) {
        throw new HttpError(401, 'unauthorized')
      }
      if (body.action === 'remind') return new Response(JSON.stringify(await remind(config)), { status: 200, headers })
      if (body.action === 'note') {
        if (typeof body.note !== 'number' || !Number.isSafeInteger(body.note)) throw new HttpError(400, 'bad_note')
        return new Response(JSON.stringify(await sendNote(config, body.note)), { status: 200, headers })
      }
      if (typeof body.duel !== 'string' || !UUID.test(body.duel)) throw new HttpError(400, 'bad_duel')
      return new Response(JSON.stringify(await inviteToDuel(config, body.duel)), { status: 200, headers })
    }
    throw new HttpError(400, 'unknown_action')
  } catch (error) {
    if (!(error instanceof HttpError)) console.error(error)
    const status = error instanceof HttpError ? error.status : 500
    return new Response(JSON.stringify({ error: error instanceof HttpError ? error.code : 'internal_error' }), { status, headers })
  }
})

async function readConfig(): Promise<Config> {
  const { data, error } = await admin.rpc('push_config')
  if (error) throw error
  return data as Config
}

async function ensureKeys(): Promise<Config> {
  const config = await readConfig()
  if (config.public_key && config.private_jwk) return config
  const keys = await createVapidKeys()
  const { error } = await admin.rpc('push_save_vapid', { p_public: keys.publicKey, p_private_jwk: JSON.stringify(keys.privateJwk) })
  if (error) throw error
  // Another run may have saved its pair first; whichever is stored is the one to use.
  return readConfig()
}

/** Compares secrets in constant time. */
function sameSecret(given: string, expected: string): boolean {
  const a = new TextEncoder().encode(given)
  const b = new TextEncoder().encode(expected)
  let diff = a.length ^ b.length
  for (let i = 0; i < b.length; i++) diff |= (a[i] ?? 0) ^ b[i]!
  return diff === 0
}

function daysUk(n: number): string {
  const last = n % 10
  const lastTwo = n % 100
  if (last === 1 && lastTwo !== 11) return `${n} день`
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return `${n} дні`
  return `${n} днів`
}

function streakMessage(target: StreakTarget): Message {
  if (target.locale === 'es') {
    return {
      title: `🔥 Tu racha de ${target.streak} ${target.streak === 1 ? 'día' : 'días'} está en peligro`,
      body: 'Unos minutos hoy y la llama sigue encendida.',
      url: '/learn',
      tag: 'streak',
    }
  }
  return target.locale === 'en'
    ? {
        title: `🔥 Your ${target.streak}-day streak is at risk`,
        body: 'A few minutes today keeps the flame going.',
        url: '/learn',
        tag: 'streak',
      }
    : {
        title: `🔥 Серія ${daysUk(target.streak)} під загрозою`,
        body: 'Кілька хвилин сьогодні, і вогник горітиме далі.',
        url: '/learn',
        tag: 'streak',
      }
}

function wordMessage(target: WordTarget): Message {
  const translation = target.translation.length > 90 ? `${target.translation.slice(0, 89)}…` : target.translation
  if (target.locale === 'es') return { title: `📖 Palabra del día: ${target.word}`, body: `${translation}. Toca para practicarla.`, url: '/', tag: 'word' }
  return target.locale === 'en'
    ? { title: `📖 Word of the day: ${target.word}`, body: `${translation}. Tap to practise it.`, url: '/', tag: 'word' }
    : { title: `📖 Слово дня: ${target.word}`, body: `${translation}. Натисни, щоб повторити.`, url: '/', tag: 'word' }
}

const LEVELS: Record<'uk' | 'en' | 'es', Record<string, string>> = {
  es: { mix: 'mixto', a1: 'A1', a2: 'A2', b1: 'B1', b2: 'B2' },
  uk: { mix: 'змішаний', a1: 'A1', a2: 'A2', b1: 'B1', b2: 'B2' },
  en: { mix: 'mixed', a1: 'A1', a2: 'A2', b1: 'B1', b2: 'B2' },
}

function inviteMessage(target: InviteTarget): Message {
  const name = target.name.length > 40 ? `${target.name.slice(0, 39)}…` : target.name
  const level = LEVELS[target.locale][target.level] ?? target.level
  const url = `/duel/${target.duel_id}`
  const tag = `duel-${target.duel_id}`
  if (target.locale === 'es') {
    return {
      title: target.rematch ? `⚔️ ${name} quiere la revancha` : `⚔️ ${name} te reta a un duelo`,
      body: `Nivel: ${level}${target.stake > 0 ? `, apuesta ${target.stake} monedas` : ''}. El reto dura 2 minutos.`,
      url,
      tag,
    }
  }
  return target.locale === 'en'
    ? {
        title: target.rematch ? `⚔️ ${name} wants a rematch` : `⚔️ ${name} challenges you to a duel`,
        body: `Level: ${level}${target.stake > 0 ? `, stake ${target.stake} coins` : ''}. The challenge lasts 2 minutes.`,
        url,
        tag,
      }
    : {
        title: target.rematch ? `⚔️ ${name} хоче реванш` : `⚔️ ${name} викликає тебе на дуель`,
        body: `Рівень: ${level}${target.stake > 0 ? `, ставка ${target.stake} монет` : ''}. Виклик діє 2 хвилини.`,
        url,
        tag,
      }
}

async function remind(config: Config) {
  const vapid = vapidOf(config)
  const streak = await deliver<StreakTarget>('push_targets', 'push_mark', streakMessage, vapid)
  const words = await deliver<WordTarget>('push_word_targets', 'push_mark_words', wordMessage, vapid)
  return { streak, words }
}

/** Tells a friend about a challenge right away; it expires in two minutes, and so does the push. */
async function inviteToDuel(config: Config, duel: string) {
  const { data, error } = await admin.rpc('push_duel_invite_targets', { p_duel: duel })
  if (error) throw error
  const targets = (data ?? []) as InviteTarget[]
  const { sent, gone } = await sendAll(targets, inviteMessage, vapidOf(config), 120)
  // Only dead addresses are recorded: an invite isn't the day's reminder.
  if (gone.length) {
    const { error: markError } = await admin.rpc('push_mark', { p_sent: [], p_gone: gone })
    if (markError) throw markError
  }
  return { invite: { targets: targets.length, sent: sent.length, gone: gone.length } }
}

// The same names the app shows (src/locales/*.json games.items.*.name).
const GAME_NAMES: Record<'uk' | 'en' | 'es', Record<string, string>> = {
  uk: {
    pairs: "Збери пари",
    speed: "Швидкісний раунд",
    rain: "Словесний дощ",
    memory: "Памʼять",
    listen: "Слухай і обирай",
    context: "Контекст",
    balloons: "Кульки",
    wordle: "Wordle",
    crossword: "Кросворд",
    search: "Пошук слів",
    anagrams: "Анаграми",
    truefalse: "Правда чи ні",
    gaps: "Пропущені літери",
    translate: "Переклад на швидкість",
    sentence: "Склади речення"
  },
  en: {
    pairs: "Match the pairs",
    speed: "Speed round",
    rain: "Word rain",
    memory: "Memory",
    listen: "Listen and pick",
    context: "Context",
    balloons: "Balloons",
    wordle: "Wordle",
    crossword: "Crossword",
    search: "Word search",
    anagrams: "Anagrams",
    truefalse: "True or false",
    gaps: "Missing letters",
    translate: "Speed translation",
    sentence: "Build the sentence"
  },
  es: {
    pairs: "Empareja",
    speed: "Ronda rápida",
    rain: "Lluvia de palabras",
    memory: "Memoria",
    listen: "Escucha y elige",
    context: "Contexto",
    balloons: "Globos",
    wordle: "Wordle",
    crossword: "Crucigrama",
    search: "Sopa de letras",
    anagrams: "Anagramas",
    truefalse: "Verdadero o falso",
    gaps: "Letras que faltan",
    translate: "Traducción rápida",
    sentence: "Arma la frase"
  }
}

function noteMessage(target: NoteTarget): Message {
  const name = target.name.length > 40 ? `${target.name.slice(0, 39)}…` : target.name
  const game = GAME_NAMES[target.locale][target.data?.game ?? ''] ?? target.data?.game ?? ''
  const es = target.locale === 'es'
  const en = target.locale === 'en'
  if (target.kind === 'room_invite') {
    return {
      title: es ? `🎮 ${name} te invita a jugar` : en ? `🎮 ${name} wants to play` : `🎮 ${name} кличе грати`,
      body: es ? `${game}. La invitación dura 10 minutos.` : en ? `${game}. The invite lasts 10 minutes.` : `${game}. Запрошення діє 10 хвилин.`,
      url: `/play/${target.data?.room ?? ''}`,
      tag: `room-${target.data?.room ?? ''}`,
    }
  }
  if (target.kind === 'record_beaten') {
    return {
      title: es ? `🏆 ${name} superó tu récord` : en ? `🏆 ${name} beat your record` : `🏆 ${name} побив(-ла) твій рекорд`,
      body: es ? `${game}: ${target.data?.score ?? ''}. ¿Revancha?` : en ? `${game}: ${target.data?.score ?? ''}. Win it back?` : `${game}: ${target.data?.score ?? ''}. Відіграєшся?`,
      url: `/games/${target.data?.game ?? ''}`,
      tag: `record-${target.data?.game ?? ''}`,
    }
  }
  return {
    title: es ? '✅ Te han verificado' : en ? "✅ You're verified" : '✅ Тебе верифіковано',
    body: es ? 'Elige tu insignia en tu perfil.' : en ? 'Pick your badge on your profile.' : 'Обери свій значок у профілі.',
    url: '/profile',
    tag: 'verified',
  }
}

/** A note's push, right away; an invite expires in ten minutes, and so does its push. */
async function sendNote(config: Config, note: number) {
  const { data, error } = await admin.rpc('push_note_targets', { p_note: note })
  if (error) throw error
  const targets = (data ?? []) as NoteTarget[]
  const { sent, gone } = await sendAll(targets, noteMessage, vapidOf(config), 600)
  if (gone.length) {
    const { error: markError } = await admin.rpc('push_mark', { p_sent: [], p_gone: gone })
    if (markError) throw markError
  }
  return { note: { targets: targets.length, sent: sent.length, gone: gone.length } }
}

function vapidOf(config: Config): Vapid {
  return { publicKey: config.public_key!, privateJwk: JSON.parse(config.private_jwk!), subject: SUBJECT }
}

/** Sends one kind of message to everyone due, then records who got it and which addresses died. */
async function deliver<T extends Subscription>(
  targetsRpc: string,
  markRpc: string,
  message: (target: T) => Message,
  vapid: Vapid,
) {
  const { data, error } = await admin.rpc(targetsRpc)
  if (error) throw error
  const targets = (data ?? []) as T[]
  const { sent, gone } = await sendAll(targets, message, vapid)

  if (sent.length || gone.length) {
    const { error: markError } = await admin.rpc(markRpc, { p_sent: sent, p_gone: gone })
    if (markError) throw markError
  }
  return { targets: targets.length, sent: sent.length, gone: gone.length }
}

async function sendAll<T extends Subscription>(targets: T[], message: (target: T) => Message, vapid: Vapid, ttlSeconds?: number) {
  const sent: string[] = []
  const gone: string[] = []
  // A few at a time keeps the function well inside its time limit.
  for (let i = 0; i < targets.length; i += 20) {
    await Promise.all(
      targets.slice(i, i + 20).map(async (target) => {
        try {
          const status = await sendPush(target, message(target), vapid, ttlSeconds)
          if (status >= 200 && status < 300) sent.push(target.id)
          // Expired or unsubscribed: the browser won't take messages on this address again.
          else if (status === 404 || status === 410) gone.push(target.id)
          else console.warn('push failed', status)
        } catch (err) {
          console.warn('push error', err instanceof Error ? err.message : err)
        }
      }),
    )
  }
  return { sent, gone }
}
