// Getting Lexicove as an app: the desktop app on computers, the installable website (PWA) on
// phones. Used by the banner in src/components/AppBanner.tsx.

import { isTauri } from './platform'

/** Chrome's install prompt (Android and desktop Chrome/Edge); not in TypeScript's DOM types. */
type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

let deferred: InstallPrompt | null = null
const listeners = new Set<() => void>()

// The browser offers this once, early; keep it for when the user taps "Install".
if (typeof window !== 'undefined' && !isTauri) {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    deferred = event as InstallPrompt
    listeners.forEach((listener) => listener())
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    listeners.forEach((listener) => listener())
  })
}

export function canPromptInstall(): boolean {
  return deferred !== null
}

export function onInstallChange(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Shows the browser's own install dialog. True if the user installed. */
export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false
  const prompt = deferred
  deferred = null
  await prompt.prompt()
  const { outcome } = await prompt.userChoice
  listeners.forEach((listener) => listener())
  return outcome === 'accepted'
}

export type Device = 'desktop' | 'android' | 'ios' | 'other-phone'

export function device(): Device {
  const ua = navigator.userAgent
  // iPads ask for the desktop site, so they say "Macintosh"; touch gives them away.
  if (/iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios'
  if (/Android/.test(ua)) return 'android'
  if (/Mobi|Tablet|Silk|KFAPWI/.test(ua)) return 'other-phone'
  return 'desktop'
}

/** Opened from the home screen (the installed website), not in a browser tab. */
export function isStandalone(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

/** Android Chrome can tell whether this website is already installed. */
export async function isInstalledOnPhone(): Promise<boolean> {
  const nav = navigator as Navigator & { getInstalledRelatedApps?: () => Promise<Array<{ platform: string }>> }
  if (!nav.getInstalledRelatedApps) return false
  try {
    return (await nav.getInstalledRelatedApps()).some((app) => app.platform === 'webapp')
  } catch {
    return false
  }
}
