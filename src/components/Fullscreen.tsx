import { useCallback, useEffect, useState, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { Maximize, Minimize } from './icons'

/**
 * A game on the whole screen. The game's own box covers the page (over the menus), and where the
 * browser allows it the screen itself goes full too (not on an iPhone, where only video can).
 * Esc or the button comes back. Tablets and computers only: a phone's screen is the game already.
 */
export function useFullscreen(target: RefObject<HTMLElement | null>) {
  const [on, setOn] = useState(false)

  const leave = useCallback(() => {
    setOn(false)
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
  }, [])

  const enter = useCallback(() => {
    setOn(true)
    const el = document.documentElement
    if (el.requestFullscreen && !document.fullscreenElement) void el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {})
    target.current?.scrollTo?.({ top: 0 })
  }, [target])

  // Leaving the browser's full screen (Esc, a swipe) leaves ours too.
  useEffect(() => {
    if (!on) return
    const onChange = () => {
      if (!document.fullscreenElement) setOn(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.fullscreenElement) setOn(false)
    }
    document.addEventListener('fullscreenchange', onChange)
    window.addEventListener('keydown', onKey)
    // The page under it doesn't scroll while the game covers it.
    document.documentElement.classList.add('game-fullscreen')
    return () => {
      document.removeEventListener('fullscreenchange', onChange)
      window.removeEventListener('keydown', onKey)
      document.documentElement.classList.remove('game-fullscreen')
    }
  }, [on])

  // Leaving the game leaves the full screen.
  useEffect(() => () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
  }, [])

  return { on, toggle: on ? leave : enter }
}

export function FullscreenButton({ on, onClick, className }: { on: boolean; onClick: () => void; className?: string }) {
  const { t } = useTranslation()
  const label = on ? t('common.exitFullscreen') : t('common.fullscreen')
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} aria-pressed={on} className={className ?? 'hidden size-9 place-items-center rounded-full text-muted hover:bg-surface hover:text-fg md:grid'}>
      {on ? <Minimize className="size-5" /> : <Maximize className="size-5" />}
    </button>
  )
}

/** The classes a game's box takes while on the whole screen: over the app's bars (z-30), under dialogs (z-50). */
export const FULLSCREEN_BOX = 'fixed inset-0 z-40 max-w-none overflow-y-auto overscroll-contain bg-bg px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6'
