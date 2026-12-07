// Where each of a person's linked Notion tables opens in Notion (src/components/words/NotionPanel.tsx):
// the page of the database a data source belongs to. Read-only, signed-in users only, their own
// tables only. Kept apart from the big notion function so it can change on its own.

import { createClient } from 'npm:@supabase/supabase-js@2'

const NOTION_API = 'https://api.notion.com/v1'
const NOTION_VERSION = '2025-09-03'
const ALLOWED_ORIGINS = ['https://lexicove.vercel.app', 'http://localhost:5173', 'http://tauri.localhost', 'tauri://localhost']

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

    const { data: tokens } = await admin.rpc('notion_read_tokens', { p_user: who.user.id })
    const access = ((Array.isArray(tokens) ? tokens[0] : tokens) as { access_token?: string } | null)?.access_token
    if (!access) return reply(200, { links: {} })

    const { data: sources, error } = await admin.from('notion_sources').select('id, data_source_id').eq('user_id', who.user.id).limit(10)
    if (error) throw error
    const links: Record<string, string> = {}
    for (const row of sources ?? []) {
      const res = await fetch(`${NOTION_API}/data_sources/${encodeURIComponent(String(row.data_source_id))}`, {
        headers: { Authorization: `Bearer ${access}`, 'Notion-Version': NOTION_VERSION },
      })
      if (!res.ok) continue
      const ds = (await res.json()) as { parent?: { database_id?: string }; database_parent?: { database_id?: string } }
      const database = ds.parent?.database_id ?? ds.database_parent?.database_id
      if (typeof database === 'string' && /^[0-9a-f-]{32,36}$/i.test(database)) links[row.id as string] = `https://www.notion.so/${database.replace(/-/g, '')}`
    }
    return reply(200, { links })
  } catch (error) {
    console.error(error)
    return reply(500, { error: 'internal_error' })
  }
})
