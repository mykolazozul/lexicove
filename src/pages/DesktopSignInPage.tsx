import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Loader2, Monitor } from '../components/icons'
import { LogoMark } from '../components/Logo'
import { forgetHandoff, handoff, isProvider, isState } from '../lib/desktopSignIn'
import { supabase } from '../lib/supabase'

/**
 * Opened by the desktop app in the user's own browser (src/lib/desktopSignIn.ts): "start" sends
 * them to the provider, "done" hands the session back to the app through lexicove://signin.
 */
export function DesktopSignInPage({ step }: { step: 'start' | 'done' }) {
  return step === 'start' ? <Start /> : <Done />
}

function Frame({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-bg px-4 py-10">
      <div className="flex w-full max-w-sm flex-col items-center gap-5 text-center">
        <LogoMark className="size-12" />
        {children}
      </div>
    </div>
  )
}

function Start() {
  const { t } = useTranslation()
  const [failed, setFailed] = useState(false)
  const [opened, setOpened] = useState(false)
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    const params = new URLSearchParams(window.location.search)
    const provider = params.get('provider')
    const state = params.get('state')
    if (provider === 'browser' && isState(state)) {
      // "Open in the app" from the website: the account signed in here, as a one-time code.
      void (async () => {
        const { data } = (await supabase?.auth.getSession()) ?? { data: { session: null } }
        if (!supabase || !data.session) return setFailed(true)
        const { data: code, error } = await supabase.functions.invoke<{ token_hash?: string }>('desktop-handoff')
        if (error || !code?.token_hash) return setFailed(true)
        window.location.href = `lexicove://signin#${new URLSearchParams({ state, token_hash: code.token_hash }).toString()}`
        setOpened(true)
      })()
      return
    }
    const client = handoff()
    if (!client || !isProvider(provider) || !isState(state)) {
      setFailed(true)
      return
    }
    const redirectTo = `${window.location.origin}/desktop/signin/done?state=${state}`
    // Off to the provider without a new history entry, so this tab can close itself at the end.
    void client.auth.signInWithOAuth({ provider, options: { redirectTo, skipBrowserRedirect: true } }).then(({ data, error }) => {
      if (error || !data.url) return setFailed(true)
      window.location.replace(data.url)
    })
  }, [])

  return (
    <Frame>
      {failed ? (
        <>
          <h1 className="text-xl font-semibold">{t('desktopSignIn.failedTitle')}</h1>
          <p className="text-sm text-muted">{t('desktopSignIn.failedText')}</p>
        </>
      ) : opened ? (
        <>
          <Check className="size-8 text-success" />
          <h1 className="text-xl font-semibold">{t('desktopSignIn.doneTitle')}</h1>
          <p className="text-sm text-muted">{t('desktopSignIn.closeTab')}</p>
        </>
      ) : (
        <>
          <Loader2 className="size-6 animate-spin text-accent" />
          <p className="text-sm text-muted">{t('desktopSignIn.redirecting')}</p>
        </>
      )}
    </Frame>
  )
}

function Done() {
  const { t } = useTranslation()
  const [link, setLink] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    const state = new URLSearchParams(window.location.search).get('state')
    const client = handoff()
    if (!client || !isState(state)) {
      setFailed(true)
      return
    }
    void (async () => {
      // The client takes the code from the address on its own; wait for that.
      const { data } = await client.auth.getSession()
      const session = data.session
      if (!session) {
        setFailed(true)
        return
      }
      const hash = new URLSearchParams({ state, access_token: session.access_token, refresh_token: session.refresh_token })
      const deepLink = `lexicove://signin#${hash.toString()}`
      // Forget it here, without signing out: a sign-out ends the session on the server too (even
      // "local" revokes its refresh token), and then the app got a session that no longer worked.
      forgetHandoff()
      window.history.replaceState(null, '', '/desktop/signin/done')
      setLink(deepLink)
      window.location.href = deepLink
      // Once the app has the link, the tab closes itself (browsers allow it only now and then;
      // otherwise it says it can be closed).
      setTimeout(() => window.close(), 1500)
    })()
  }, [])

  return (
    <Frame>
      {failed ? (
        <>
          <h1 className="text-xl font-semibold">{t('desktopSignIn.failedTitle')}</h1>
          <p className="text-sm text-muted">{t('desktopSignIn.failedText')}</p>
        </>
      ) : link ? (
        <>
          <Check className="size-8 text-success" />
          <h1 className="text-xl font-semibold">{t('desktopSignIn.doneTitle')}</h1>
          <p className="text-sm text-muted">{t('desktopSignIn.doneText')}</p>
          <a href={link} className="btn btn-primary">
            <Monitor className="size-4" />
            {t('desktopSignIn.open')}
          </a>
        </>
      ) : (
        <Loader2 className="size-6 animate-spin text-accent" />
      )}
    </Frame>
  )
}
