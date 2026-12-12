import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cx } from '../lib/cx'

/** The speeds offered, as shown (1× is the voice's usual pace). */
export const SPEEDS = [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2] as const
/** The speech rate the voice is asked for at 1× (a touch under the engine's 1, which runs fast). */
export const USUAL_RATE = 0.95

export const rateOf = (speed: number) => speed * USUAL_RATE

/**
 * The reading speed: a button showing it, and on hover or a tap the whole list from 0.5× to 2×.
 * `up` opens the list above the button (for bars at the bottom of the screen).
 */
export function SpeedMenu({ speed, onChange, up = false, className }: { speed: number; onChange: (speed: number) => void; up?: boolean; className?: string }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const label = (s: number) => `${s.toLocaleString(undefined, { maximumFractionDigits: 2 })}×`

  useEffect(() => {
    if (!open) return
    const close = (event: MouseEvent | TouchEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false)
    window.addEventListener('mousedown', close)
    window.addEventListener('touchstart', close)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', close)
      window.removeEventListener('touchstart', close)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={box} className={cx('relative', className)} onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={t('listen.speed')}
        className="h-9 min-w-12 rounded-full px-2.5 text-sm font-semibold text-muted tabular-nums hover:bg-surface hover:text-fg"
      >
        {label(speed)}
      </button>
      {open && (
        <div className={cx('absolute right-0 z-40', up ? 'bottom-full pb-2' : 'top-full pt-2')}>
          <ul role="listbox" aria-label={t('listen.speed')} className="grid w-40 grid-cols-3 gap-1 rounded-card border border-line bg-elevated p-1.5 shadow-[var(--shadow-card)]">
            {SPEEDS.map((value) => (
              <li key={value}>
                <button
                  type="button"
                  role="option"
                  aria-selected={value === speed}
                  onClick={() => {
                    onChange(value)
                    setOpen(false)
                  }}
                  className={cx('h-8 w-full rounded-control text-xs font-semibold tabular-nums', value === speed ? 'bg-accent text-on-accent' : 'text-muted hover:bg-surface hover:text-fg')}
                >
                  {label(value)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
