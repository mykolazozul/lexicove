import { useEffect, useId, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion } from 'motion/react'
import { X } from './icons'
import { cx } from '../lib/cx'

/** A dialog that slides up from the bottom on phones and sits centred on larger screens. */
export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  wide = false,
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  children: ReactNode
  footer?: ReactNode
  wide?: boolean
}) {
  const { t } = useTranslation()
  const titleId = useId()

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    // The page underneath doesn't scroll, but its scrollbar stays: hiding it (overflow: hidden)
    // made everything fixed on the screen, this dialog too, a scrollbar wider for a moment.
    // Scrolling still works inside the dialog's own scrolling part.
    const stop = (event: Event) => {
      const target = event.target as Element | null
      if (target?.closest?.('[data-modal-scroll]')) return
      event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('wheel', stop, { passive: false })
    window.addEventListener('touchmove', stop, { passive: false })
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('wheel', stop)
      window.removeEventListener('touchmove', stop)
    }
  }, [open, onClose])

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 grid grid-cols-1 items-end bg-black/60 sm:place-items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) onClose()
          }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className={cx(
              // min-w-0: a long unbroken name inside can't make the dialog wider than the screen.
              // Solid, with a visible edge on any page: a frosted panel is drawn see-through in the desktop
              // app's WebView.
              'pb-safe flex max-h-[92dvh] w-full min-w-0 flex-col rounded-t-card border border-[color-mix(in_oklab,var(--fg)_16%,transparent)] bg-elevated text-fg shadow-[0_24px_64px_-16px_rgb(0_0_0/0.55)] sm:rounded-card',
              wide ? 'sm:max-w-2xl' : 'sm:max-w-lg',
            )}
            initial={{ y: 48, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 48, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 38 }}
          >
            <header className="flex items-center justify-between gap-3 px-5 pt-5 sm:px-6">
              <h2 id={titleId} className="font-display text-lg font-semibold">
                {title}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label={t('common.close')}
                className="grid size-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-surface hover:text-fg"
              >
                <X className="size-5" />
              </button>
            </header>
            <div data-modal-scroll className="min-h-0 min-w-0 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6">{children}</div>
            {footer && (
              <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-5 py-4 sm:px-6">
                {footer}
              </footer>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

/** Label + control pair used in forms. */
export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-subtle">{hint}</span>}
    </label>
  )
}
