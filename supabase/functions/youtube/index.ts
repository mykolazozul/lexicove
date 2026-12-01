// YouTube search for focus mode in the browser (src/components/focus/MediaPanels.tsx): the site
// itself can't be shown inside a page there, so the panel searches here and plays the chosen video
// in the embedded player. Uses the YouTube Data API with YOUTUBE_API_KEY from the project's
// secrets (free: about 100 searches a day); results are cached for a day, so a search someone
// already made costs nothing. Without the key the panel offers to search on youtube.com instead.

import { createClient } from 'npm:@supabase/supabase-js@2'

const ALLOWED_ORIGINS = ['https://lexicove.vercel.app', 'http://localhost:5173']
const CACHE_HOURS = 24

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
})

type Video = { id: string; title: string; channel: string; thumb: string; published: string }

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
    // Anyone using the app (guests too) may search; the session keeps strangers out.
    const jwt = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
    const { data: who } = jwt ? await admin.auth.getUser(jwt) : { data: { user: null } }
    if (!who.user) return reply(401, { error: 'unauthorized' })

    const text = await req.text()
    if (text.length > 1000) return reply(413, { error: 'too_large' })
    const body = JSON.parse(text || '{}') as { q?: unknown; music?: unknown; action?: unknown; id?: unknown }

    // A video's title and channel, from YouTube's public oEmbed (no key needed).
    if (body.action === 'info') {
      const id = typeof body.id === 'string' && /^[A-Za-z0-9_-]{6,20}$/.test(body.id) ? body.id : ''
      if (!id) return reply(400, { error: 'bad_id' })
      const info = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`)
      if (!info.ok) return reply(200, {})
      const data = (await info.json()) as { title?: string; author_name?: string }
      return reply(200, { title: (data.title ?? '').slice(0, 300), channel: (data.author_name ?? '').slice(0, 200) })
    }

    const q = typeof body.q === 'string' ? body.q.trim().replace(/\s+/g, ' ').slice(0, 120) : ''
    if (!q) return reply(400, { error: 'empty' })
    const music = body.music === true

    const key = Deno.env.get('YOUTUBE_API_KEY')
    if (!key) return reply(200, { available: false })

    const cacheKey = await sha256(`yt|${music ? 'm' : 'v'}|${q.toLowerCase()}`)
    const { data: cached } = await admin.from('lookup_cache').select('result, created_at').eq('key', cacheKey).maybeSingle()
    if (cached && Date.now() - new Date(cached.created_at).getTime() < CACHE_HOURS * 3600_000) {
      return reply(200, { available: true, videos: cached.result })
    }

    const params = new URLSearchParams({
      part: 'snippet',
      type: 'video',
      maxResults: '12',
      q,
      safeSearch: 'moderate',
      videoEmbeddable: 'true',
      key,
    })
    if (music) params.set('videoCategoryId', '10')
    const response = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`)
    if (!response.ok) {
      console.error('youtube', response.status, (await response.text()).slice(0, 300))
      return reply(200, { available: true, failed: true })
    }
    const data = (await response.json()) as {
      items?: Array<{ id?: { videoId?: string }; snippet?: { title?: string; channelTitle?: string; publishedAt?: string; thumbnails?: { medium?: { url?: string } } } }>
    }
    const videos: Video[] = (data.items ?? [])
      .filter((item) => item.id?.videoId)
      .map((item) => ({
        id: item.id!.videoId!,
        title: decode(item.snippet?.title ?? ''),
        channel: decode(item.snippet?.channelTitle ?? ''),
        thumb: item.snippet?.thumbnails?.medium?.url ?? `https://i.ytimg.com/vi/${item.id!.videoId}/mqdefault.jpg`,
        published: item.snippet?.publishedAt ?? '',
      }))
    await admin.from('lookup_cache').upsert({ key: cacheKey, result: videos, created_at: new Date().toISOString() })
    return reply(200, { available: true, videos })
  } catch (error) {
    console.error(error)
    return reply(500, { error: 'internal_error' })
  }
})

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

/** YouTube sends titles with HTML entities ("Rock &amp; Roll"). */
function decode(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
}
