// A friend adds a book shared with them (/s/<token>) to their own shelf: the book's file is private
// to its owner, so it is copied here, with the service role, into the friend's own folder
// (supabase/migrations/20261205150000_reader_share_copy.sql checks their room and makes the copy
// theirs). Signed-in accounts only.

import { createClient } from 'npm:@supabase/supabase-js@2'

const ALLOWED_ORIGINS = ['https://lexicove.vercel.app', 'http://localhost:5173']

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
})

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
    if (req.method !== 'POST' || !ALLOWED_ORIGINS.includes(origin)) return reply(403, { error: 'forbidden' })
    const jwt = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
    const { data: who } = jwt ? await admin.auth.getUser(jwt) : { data: { user: null } }
    if (!who.user || who.user.is_anonymous) return reply(401, { error: 'unauthorized' })

    const text = await req.text()
    if (text.length > 500) return reply(413, { error: 'too_large' })
    const body = JSON.parse(text || '{}') as { token?: unknown }
    const token = typeof body.token === 'string' && /^[A-Za-z0-9_-]{8,40}$/.test(body.token) ? body.token : ''
    if (!token) return reply(400, { error: 'bad_token' })

    const { data: plan, error } = await admin.rpc('reader_share_prepare', { p_token: token, p_user: who.user.id })
    if (error) {
      const code = ['not_found', 'not_in_cloud', 'own_book', 'too_many_docs', 'quota'].find((c) => error.message.includes(c)) ?? 'failed'
      return reply(200, { ok: false, error: code })
    }
    const { doc, from, to } = plan as { doc: string; from: string; to: string }
    const { error: copyError } = await admin.storage.from('books').copy(from, to)
    if (copyError) {
      // The shelf entry without its file would only confuse: take it back.
      await admin.from('reader_docs').delete().eq('id', doc)
      console.error('copy', copyError.message)
      return reply(200, { ok: false, error: 'failed' })
    }
    await admin.rpc('reader_share_own', { p_path: to, p_user: who.user.id })
    return reply(200, { ok: true, doc })
  } catch (error) {
    console.error(error)
    return reply(500, { error: 'internal_error' })
  }
})
