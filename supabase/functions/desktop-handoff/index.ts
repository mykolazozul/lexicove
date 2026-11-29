// "Open in the app" from the website (src/lib/desktopSignIn.ts, src/pages/DesktopSignInPage.tsx):
// someone already signed in on the website gets a one-time sign-in code for their own account,
// which the browser passes to the desktop app through lexicove://signin. The app turns it into a
// session of its own (verifyOtp), so the website's session is never shared or copied.
//
// Only the signed-in user's own account, only on request of the site itself, and the code works
// once and for a few minutes (the e-mail OTP lifetime of the project). No e-mail is sent.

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
    if (req.method !== 'POST') return reply(405, { error: 'method_not_allowed' })
    if (!ALLOWED_ORIGINS.includes(origin)) return reply(403, { error: 'forbidden' })

    const jwt = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
    if (!jwt) return reply(401, { error: 'unauthorized' })
    const { data: who, error: whoError } = await admin.auth.getUser(jwt)
    const email = who.user?.email
    if (whoError || !who.user || who.user.is_anonymous) return reply(401, { error: 'unauthorized' })
    if (!email) return reply(400, { error: 'no_email' })

    const { data, error } = await admin.auth.admin.generateLink({ type: 'magiclink', email })
    const token_hash = data?.properties?.hashed_token
    if (error || !token_hash) {
      console.error(error)
      return reply(500, { error: 'internal_error' })
    }
    return reply(200, { token_hash })
  } catch (error) {
    console.error(error)
    return reply(500, { error: 'internal_error' })
  }
})
