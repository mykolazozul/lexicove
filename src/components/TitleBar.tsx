import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { isTauri } from '../lib/platform'

/**
 * Desktop app: the window has no system frame (src-tauri/tauri.conf.json), so this is its title
 * bar, in Lexicove's own look: drag to move, double-click to maximize, and the three window
 * buttons. F11 switches full screen, where the bar hides. Older versions of the app still have
 * the system frame; they get no bar (the window says it is decorated).
 */
export function TitleBar() {
  const { t } = useTranslation()
  const [frameless, setFrameless] = useState(false)
  const [maximized, setMaximized] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)

  useEffect(() => {
    if (!isTauri) return
    let stop: (() => void) | undefined
    let gone = false
    void (async () => {
      const { getCurrentWindow } = await import('@tauri-apps/api/window')
      const win = getCurrentWindow()
      if (win.label !== 'main' || (await win.isDecorated().catch(() => true))) return
      const refresh = async () => {
        const [max, full] = await Promise.all([win.isMaximized(), win.isFullscreen()])
        setMaximized(max)
        setFullscreen(full)
      }
      await refresh().catch(() => {})
      const unlisten = await win.onResized(() => void refresh().catch(() => {}))
      if (gone) return unlisten()
      stop = unlisten
      setFrameless(true)
    })()
    return () => {
      gone = true
      stop?.()
    }
  }, [])

  // The page lays itself out under the bar (src/styles/index.css: html[data-frame]).
  useEffect(() => {
    const root = document.documentElement
    if (frameless) root.dataset.frame = fullscreen ? 'fullscreen' : 'custom'
    else delete root.dataset.frame
  }, [frameless, fullscreen])

  useEffect(() => {
    if (!frameless) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'F11' && !(event.key === 'Escape' && fullscreen)) return
      event.preventDefault()
      void window_().then((win) => win.setFullscreen(event.key === 'F11' ? !fullscreen : false))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [frameless, fullscreen])

  if (!frameless || fullscreen) return null

  return (
    <div data-tauri-drag-region className="titlebar fixed inset-x-0 top-0 z-[80] flex h-(--titlebar) select-none items-center border-b border-line/60 bg-bg/70 backdrop-blur-2xl">
      <div data-tauri-drag-region className="flex min-w-0 flex-1 items-center gap-2 pl-3 text-xs font-semibold tracking-wide text-muted">
        <img src="/logo.svg" alt="" width={16} height={16} className="pointer-events-none size-4 rounded-[5px]" />
        <span data-tauri-drag-region>Lexicove</span>
      </div>
      <div className="flex h-full">
        <WindowButton label={t('window.minimize')} onClick={() => void window_().then((win) => win.minimize())}>
          <path d="M1 5.5h9" />
        </WindowButton>
        <WindowButton label={t(maximized ? 'window.restore' : 'window.maximize')} onClick={() => void window_().then((win) => win.toggleMaximize())}>
          {maximized ? (
            <>
              <rect x="1" y="3" width="7" height="7" rx="1.5" />
              <path d="M3.5 3V2.5A1.5 1.5 0 0 1 5 1h3.5A1.5 1.5 0 0 1 10 2.5V6a1.5 1.5 0 0 1-1.5 1.5H8" />
            </>
          ) : (
            <rect x="1" y="1" width="9" height="9" rx="2" />
          )}
        </WindowButton>
        <WindowButton label={t('common.close')} danger onClick={() => void window_().then((win) => win.close())}>
          <path d="M1.5 1.5l8 8M9.5 1.5l-8 8" />
        </WindowButton>
      </div>
    </div>
  )
}

async function window_() {
  const { getCurrentWindow } = await import('@tauri-apps/api/window')
  return getCurrentWindow()
}

function WindowButton({ label, danger, onClick, children }: { label: string; danger?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`grid h-full w-12 place-items-center text-muted transition-colors duration-150 hover:text-fg ${danger ? 'hover:bg-danger hover:text-white' : 'hover:bg-surface'}`}
    >
      <svg viewBox="0 0 11 11" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" aria-hidden="true">
        {children}
      </svg>
    </button>
  )
}
