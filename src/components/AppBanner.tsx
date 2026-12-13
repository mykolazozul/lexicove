import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Download, Monitor, ShareIos, Smartphone, SquarePlus, X } from './icons'
import { DESKTOP_DOWNLOAD_URL, DESKTOP_RELEASES_URL } from '../lib/desktop'
import { openInDesktopApp } from '../lib/desktopSignIn'
import { canPromptInstall, device, isInstalledOnPhone, isStandalone, onInstallChange, promptInstall, type Device } from '../lib/install'
import { isTauri } from '../lib/platform'
import { useAuth } from '../stores/auth'

const DISMISS_KEY = 'lexicove-app-banner'
const DISMISS_FOR_MS = 30 * 24 * 60 * 60_000

/** The installer for this computer: the Windows one directly; macOS and Linux pick theirs on the releases page. */
function downloadUrl(): string {
  const agent = `${navigator.userAgent} ${(navigator as { userAgentData?: { platform?: string } }).userAgentData?.platform ?? ''}`.toLowerCase()
  return agent.includes('windows') ? DESKTOP_DOWNLOAD_URL : DESKTOP_RELEASES_URL
}

function dismissed(): boolean {
  try {
    return Date.now() - Number(localStorage.getItem(DISMISS_KEY) ?? 0) < DISMISS_FOR_MS
  } catch {
    return false
  }
}

/**
 * On the website, a note that Lexicove is also an app: on a computer, "Open in the app" (the
 * desktop app signs in by itself, src/lib/desktopSignIn.ts) or download it; on a phone, install
 * it to the home screen. Closed, it stays away for a month.
 */
export function AppBanner() {
  const { t } = useTranslation()
  const { pathname, search } = useLocation()
  const signedIn = useAuth((s) => Boolean(s.session))
  const [hidden, setHidden] = useState(() => isTauri || isStandalone() || dismissed())
  const [kind] = useState<Device>(() => device())
  const [canInstall, setCanInstall] = useState(canPromptInstall)
  const [installed, setInstalled] = useState(false)
  const [opening, setOpening] = useState(false)
  const [iosSteps, setIosSteps] = useState(false)

  useEffect(() => onInstallChange(() => setCanInstall(canPromptInstall())), [])
  useEffect(() => {
    if (kind === 'android') void isInstalledOnPhone().then(setInstalled)
  }, [kind])

  // Only on the home page: not a banner over every section.
  if (hidden || pathname !== '/') return null
  const close = () => {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()))
    } catch {
      // Private mode: it just shows again next time.
    }
    setHidden(true)
  }

  let icon = <Monitor className="size-5" />
  let title: string
  let text: string
  let actions: React.ReactNode = null

  if (kind === 'desktop') {
    title = t('appBanner.desktop.title')
    text = opening ? t('appBanner.desktop.opening') : t(signedIn ? 'appBanner.desktop.text' : 'appBanner.desktop.textGuest')
    actions = (
      <>
        {signedIn && (
          <button
            type="button"
            className="btn btn-primary h-9 px-4 text-sm"
            onClick={() => {
              setOpening(true)
              openInDesktopApp(pathname + search)
            }}
          >
            <Monitor className="size-4" />
            {t('appBanner.desktop.open')}
          </button>
        )}
        <a href={downloadUrl()} rel="noreferrer" className={`btn h-9 px-4 text-sm ${signedIn ? 'btn-secondary' : 'btn-primary'}`}>
          <Download className="size-4" />
          {t('appBanner.desktop.download')}
        </a>
      </>
    )
  } else {
    icon = <Smartphone className="size-5" />
    if (kind === 'android' && installed) {
      title = t('appBanner.phone.installedTitle')
      text = t('appBanner.phone.installedText')
    } else if (canInstall) {
      title = t('appBanner.phone.title')
      text = t('appBanner.phone.text')
      actions = (
        <button type="button" className="btn btn-primary h-9 px-4 text-sm" onClick={() => void promptInstall().then((ok) => ok && setHidden(true))}>
          <Download className="size-4" />
          {t('appBanner.phone.install')}
        </button>
      )
    } else if (kind === 'ios') {
      title = t('appBanner.phone.title')
      text = t('appBanner.phone.textIos')
      actions = !iosSteps && (
        <button type="button" className="btn btn-primary h-9 px-4 text-sm" onClick={() => setIosSteps(true)}>
          {t('appBanner.phone.how')}
        </button>
      )
    } else {
      // Phones whose browser can't install a website (or did not offer it yet): nothing to show.
      return null
    }
  }

  return (
    <div className="glass mb-5 flex flex-col gap-3 rounded-card border border-line bg-surface/70 p-4 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <div className="grid size-10 shrink-0 place-items-center rounded-control bg-accent/15 text-accent">{icon}</div>
        <div className="min-w-0 flex-1">
          <div className="font-semibold">{title}</div>
          <p className="mt-0.5 text-sm text-muted">{text}</p>
          {iosSteps && (
            <ol className="mt-2 flex flex-col gap-1.5 text-sm">
              <li className="flex items-center gap-2">
                <span className="grid size-5 place-items-center rounded-full bg-accent/15 text-xs font-semibold text-accent">1</span>
                {t('appBanner.phone.step1')}
                <ShareIos className="size-4 text-accent" />
              </li>
              <li className="flex items-center gap-2">
                <span className="grid size-5 place-items-center rounded-full bg-accent/15 text-xs font-semibold text-accent">2</span>
                {t('appBanner.phone.step2')}
                <SquarePlus className="size-4 text-accent" />
              </li>
              <li className="flex items-center gap-2">
                <span className="grid size-5 place-items-center rounded-full bg-accent/15 text-xs font-semibold text-accent">3</span>
                {t('appBanner.phone.step3')}
              </li>
            </ol>
          )}
        </div>
        <button type="button" onClick={close} aria-label={t('common.close')} className="grid size-8 shrink-0 place-items-center rounded-control text-subtle hover:bg-surface hover:text-fg sm:hidden">
          <X className="size-4" />
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
        {actions}
        <button type="button" onClick={close} aria-label={t('common.close')} className="hidden size-9 place-items-center rounded-control text-subtle hover:bg-surface hover:text-fg sm:grid">
          <X className="size-4" />
        </button>
      </div>
    </div>
  )
}
