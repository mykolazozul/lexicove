// The desktop app's extras: the small word card above other windows and start with the system.
// Only ever called inside Tauri (src-tauri/src/lib.rs); the web app never loads these modules.

import { isTauri } from './platform'

async function invoke(command: string, args?: Record<string, unknown>) {
  const { invoke: call } = await import('@tauri-apps/api/core')
  return call(command, args)
}

/** Opens the card window at a desktop route: "/desktop/card" or "/desktop/add?word=…". */
export function showCard(path: string): Promise<unknown> {
  return isTauri ? invoke('show_card', { path }) : Promise.resolve()
}

export function hideCard(): Promise<unknown> {
  return isTauri ? invoke('hide_card') : Promise.resolve()
}

export async function startsWithSystem(): Promise<boolean> {
  if (!isTauri) return false
  const { isEnabled } = await import('@tauri-apps/plugin-autostart')
  return isEnabled()
}

export async function setStartsWithSystem(on: boolean): Promise<void> {
  if (!isTauri) return
  const autostart = await import('@tauri-apps/plugin-autostart')
  await (on ? autostart.enable() : autostart.disable())
}

/** The desktop app's own update (src-tauri/src/updates.rs); the site itself is always the newest. */
export type UpdateStatus = {
  state: 'idle' | 'checking' | 'none' | 'downloading' | 'ready' | 'error' | 'disabled'
  /** Installed version of the desktop app. */
  current: string
  /** The newer version, once one is found. */
  version: string | null
  percent: number | null
  error: string | null
  /** What the new version brings (the release notes), once one is found. */
  notes: string | null
}

export const DESKTOP_DOWNLOAD_URL = 'https://github.com/mykolazozul/lexicove/releases/latest/download/Lexicove-Setup.exe'
export const DESKTOP_RELEASES_URL = 'https://github.com/mykolazozul/lexicove/releases/latest'

export async function updateStatus(): Promise<UpdateStatus | null> {
  return isTauri ? ((await invoke('update_status')) as UpdateStatus) : null
}

export function checkForUpdate(): Promise<unknown> {
  return isTauri ? invoke('update_check') : Promise.resolve()
}

/** Installs the downloaded version; the app closes and opens again. */
export function installUpdate(): Promise<unknown> {
  return isTauri ? invoke('update_install') : Promise.resolve()
}

/** Calls back on every change; returns the unsubscribe function. */
export function onUpdate(callback: (status: UpdateStatus) => void): () => void {
  if (!isTauri) return () => {}
  let stop: (() => void) | null = null
  let stopped = false
  void import('@tauri-apps/api/event').then(({ listen }) =>
    listen<UpdateStatus>('lexicove-update', (event) => callback(event.payload)).then((unlisten) => {
      if (stopped) unlisten()
      else stop = unlisten
    }),
  )
  return () => {
    stopped = true
    stop?.()
  }
}

/** The key of the add-a-word hotkey, used with Ctrl+Shift (one letter or digit). */
export function setHotkey(key: string): Promise<unknown> {
  return isTauri ? invoke('set_hotkey', { key }) : Promise.resolve()
}

/** A full-screen game, video or presentation is in front: no word cards now. */
export async function userBusy(): Promise<boolean> {
  return isTauri ? Boolean(await invoke('user_busy')) : false
}

/** Starts a check and waits (a few seconds at most) for its answer; null outside the desktop app. */
export function checkForUpdateNow(waitMs = 3500): Promise<UpdateStatus | null> {
  if (!isTauri) return Promise.resolve(null)
  return new Promise((resolve) => {
    let last: UpdateStatus | null = null
    const finish = () => {
      stop()
      clearTimeout(timer)
      resolve(last)
    }
    const stop = onUpdate((status) => {
      last = status
      if (status.state !== 'checking' && status.state !== 'idle') finish()
    })
    const timer = setTimeout(finish, waitMs)
    void checkForUpdate().catch(finish)
  })
}

/** The card's page has drawn, so the desktop app may show its window (src-tauri/src/lib.rs). */
export function cardReady(): Promise<unknown> {
  return isTauri ? invoke('card_ready') : Promise.resolve()
}

// ---------- Focus mode (src-tauri/src/focus.rs) ----------

/** The function key that opens focus mode from anywhere ("F8"), or "" for none. */
export function setFocusKey(key: string): Promise<unknown> {
  return isTauri ? invoke('set_focus_key', { key }) : Promise.resolve()
}

/** Calls back whenever the focus key is pressed; returns the unsubscribe function. */
export function onFocusKey(callback: () => void): () => void {
  if (!isTauri) return () => {}
  let stop: (() => void) | null = null
  let stopped = false
  void import('@tauri-apps/api/event').then(({ listen }) =>
    listen('lexicove-focus', () => callback()).then((unlisten) => {
      if (stopped) unlisten()
      else stop = unlisten
    }),
  )
  return () => {
    stopped = true
    stop?.()
  }
}

export async function setFullscreen(on: boolean): Promise<void> {
  if (!isTauri) return
  const { getCurrentWindow } = await import('@tauri-apps/api/window')
  await getCurrentWindow().setFullscreen(on)
}

/** The two YouTube panels of focus mode: lessons and music. */
export type VideoPanel = 'youtube' | 'music'

/** A YouTube panel's place in the window, in CSS pixels. */
export function youtubePlace(id: VideoPanel, box: { x: number; y: number; width: number; height: number }): Promise<unknown> {
  return isTauri ? invoke('youtube_place', { id, ...box }) : Promise.resolve()
}

export function youtubeHide(id: VideoPanel): Promise<unknown> {
  return isTauri ? invoke('youtube_hide', { id }) : Promise.resolve()
}

/** Closes one panel's page, or all of them. */
export function youtubeClose(id?: VideoPanel): Promise<unknown> {
  return isTauri ? invoke('youtube_close', { id: id ?? null }) : Promise.resolve()
}

/** A YouTube link, or "back" / "home". */
export function youtubeGo(id: VideoPanel, to: string): Promise<unknown> {
  return isTauri ? invoke('youtube_go', { id, to }) : Promise.resolve()
}

export type VideoAction = 'toggle' | 'seek' | 'speed' | 'volume' | 'mute' | 'next' | 'previous'

/** The player buttons: play or pause, skip by seconds, speed, volume 0–1, mute, next or previous. */
export function youtubeControl(id: VideoPanel, action: VideoAction, value?: number): Promise<unknown> {
  return isTauri ? invoke('youtube_control', { id, action, value: value ?? null }) : Promise.resolve()
}

/** The video being watched in the lessons panel with its moment (…&t=95s), or null when none plays. */
export async function youtubeMoment(): Promise<string | null> {
  return isTauri ? ((await invoke('youtube_moment')) as string | null) : null
}
