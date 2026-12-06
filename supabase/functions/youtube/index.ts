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
    const body = JSON.parse(text || '{}') as { q?: unknown; music?: unknown; action?: unknown; id?: unknown; lang?: unknown }

    // A video's title and channel, from YouTube's public oEmbed (no key needed).
    if (body.action === 'info') {
      const id = typeof body.id === 'string' && /^[A-Za-z0-9_-]{6,20}$/.test(body.id) ? body.id : ''
      if (!id) return reply(400, { error: 'bad_id' })
      const info = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`)
      if (!info.ok) return reply(200, {})
      const data = (await info.json()) as { title?: string; author_name?: string }
      return reply(200, { title: (data.title ?? '').slice(0, 300), channel: (data.author_name ?? '').slice(0, 200) })
    }

    // A video's subtitles as text (WebVTT), for reading them in the reader: from the caption
    // tracks the watch page lists. Only the text comes back; the video itself is never fetched.
    // Signed-in people only, and cached for a week.
    if (body.action === 'captions') {
      if (who.user.is_anonymous) return reply(401, { error: 'unauthorized' })
      const id = typeof body.id === 'string' && /^[A-Za-z0-9_-]{6,20}$/.test(body.id) ? body.id : ''
      const want = typeof body.lang === 'string' && /^[a-z]{2}$/.test(body.lang) ? body.lang : 'en'
      if (!id) return reply(400, { error: 'bad_id' })
      const cacheKey = await sha256(`captions|${id}|${want}`)
      const { data: cached } = await admin.from('lookup_cache').select('result, created_at').eq('key', cacheKey).maybeSingle()
      if (cached && Date.now() - new Date(cached.created_at).getTime() < 7 * 24 * 3600_000) return reply(200, cached.result)
      const result = await captions(id, want)
      if (result.vtt) await admin.from('lookup_cache').upsert({ key: cacheKey, result, created_at: new Date().toISOString() })
      return reply(200, result)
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

type Track = { baseUrl?: string; languageCode?: string; kind?: string; name?: { simpleText?: string } }

/**
 * The subtitles of a video in a language: a track made by people when there is one, otherwise the
 * automatic one, otherwise any track (the reader says which language it got). Empty when the
 * video has none or YouTube doesn't answer.
 */
async function captions(id: string, want: string): Promise<{ vtt?: string; lang?: string; auto?: boolean; title?: string; channel?: string; reason?: string }> {
  let tracks: Track[] = []
  let title = ''
  let channel = ''
  // First the player's own API as the Android app asks it (servers usually get an answer there),
  // then the watch page.
  for (const client of [
    { clientName: 'ANDROID', clientVersion: '19.09.37', androidSdkVersion: 30, hl: 'en' },
    { clientName: 'IOS', clientVersion: '19.09.3', deviceModel: 'iPhone14,3', hl: 'en' },
  ]) {
    const player = await fetch('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'user-agent': 'com.google.android.youtube/19.09.37 (Linux; U; Android 11) gzip' },
      body: JSON.stringify({ context: { client }, videoId: id }),
    }).catch(() => null)
    if (!player?.ok) continue
    const data = (await player.json().catch(() => null)) as {
      captions?: { playerCaptionsTracklistRenderer?: { captionTracks?: Track[] } }
      videoDetails?: { title?: string; author?: string }
    } | null
    tracks = data?.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? []
    title = data?.videoDetails?.title ?? ''
    channel = data?.videoDetails?.author ?? ''
    if (tracks.length) break
  }
  if (!tracks.length) {
    const page = await fetch(`https://www.youtube.com/watch?v=${id}&hl=en`, {
      headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', 'accept-language': 'en-US,en;q=0.9' },
    })
    if (!page.ok) return { reason: 'unavailable' }
    const html = await page.text()
    const start = html.indexOf('"captionTracks":')
    if (start === -1) return { reason: 'none' }
    const open = html.indexOf('[', start)
    let depth = 0
    let end = open
    for (; end < html.length; end++) {
      if (html[end] === '[') depth++
      else if (html[end] === ']' && --depth === 0) break
    }
    try {
      tracks = JSON.parse(html.slice(open, end + 1)) as Track[]
    } catch {
      return { reason: 'none' }
    }
    title = html.match(/<meta name="title" content="([^"]*)"/)?.[1] ?? ''
    channel = html.match(/"ownerChannelName":"([^"]*)"/)?.[1] ?? ''
  }
  const of = (lang: string) => tracks.filter((t) => (t.languageCode ?? '').toLowerCase().startsWith(lang))
  const pick = of(want).find((t) => t.kind !== 'asr') ?? of(want)[0] ?? tracks.find((t) => t.kind !== 'asr') ?? tracks[0]
  if (!pick?.baseUrl) return { reason: 'none' }
  const url = pick.baseUrl.replace(/\\u0026/g, '&')
  const response = await fetch(`${url}&fmt=vtt`)
  if (!response.ok) return { reason: 'unavailable' }
  const vtt = (await response.text()).slice(0, 400_000)
  if (!vtt.includes('-->')) return { reason: 'none' }
  return { vtt, lang: (pick.languageCode ?? want).slice(0, 2), auto: pick.kind === 'asr', title: decode(title).slice(0, 300), channel: decode(channel).slice(0, 200) }
}
