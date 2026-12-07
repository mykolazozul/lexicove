import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Check, X } from './icons'
import { cx } from '../lib/cx'
import { useToasts, type Toast } from '../stores/toast'
import { Emoji, EmojiText } from './Emoji'

/** Each kind of message has its colour: the icon's tile, its glow and the bar of time left. */
const TONES: Record<Toast['tone'], { tile: string; bar: string }> = {
  ok: { tile: 'from-success/35 to-success/5 ring-success/40', bar: 'bg-success' },
  reward: { tile: 'from-coin/40 via-accent/25 to-accent/5 ring-coin/50', bar: 'bg-gradient-accent' },
  error: { tile: 'from-danger/40 to-danger/5 ring-danger/50', bar: 'bg-danger' },
}

/**
 * Messages at the bottom right of the screen (above the tab bar on a phone), sliding in from the
 * edge like a desktop's notifications: an icon on a coloured tile, the text, a close button and a
 * thin bar running out with the time left. One that leads somewhere opens it when tapped.
 */
export function Toaster() {
  const { t } = useTranslation()
  const toasts = useToasts((s) => s.toasts)
  const dismiss = useToasts((s) => s.dismiss)
  const navigate = useNavigate()

  // On the page's top level, so the toasts show over open panels and dialogs too.
  return createPortal(
    <div
      className="pointer-events-none fixed right-3 bottom-24 left-3 z-[100] flex flex-col items-end gap-2.5 sm:left-auto sm:w-[22rem] lg:right-6 lg:bottom-6"
      aria-live="polite"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const tone = TONES[toast.tone]
          return (
            <motion.div
              key={toast.id}
              layout
              role={toast.tone === 'error' ? 'alert' : 'status'}
              initial={{ opacity: 0, x: 32, scale: 0.98, filter: 'blur(4px)' }}
              animate={{ opacity: 1, x: 0, scale: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, x: 24, scale: 0.98, transition: { duration: 0.35, ease: [0.4, 0, 0.2, 1] } }}
              transition={{ type: 'spring', stiffness: 220, damping: 28, mass: 0.9 }}
              className={cx(
                'pointer-events-auto relative w-full overflow-hidden rounded-2xl border border-white/10 bg-elevated/90 shadow-[0_16px_40px_-20px_rgb(0_0_0/0.55),0_0_0_1px_rgb(255_255_255/0.03)_inset] backdrop-blur-2xl backdrop-saturate-150',
                toast.tone === 'reward' && 'ring-gradient',
              )}
            >
              <div className="flex items-center gap-3 py-3 pr-2 pl-3">
                <button
                  type="button"
                  onClick={() => {
                    dismiss(toast.id)
                    if (toast.to) void navigate(toast.to)
                  }}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <span className={cx('grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-xl ring-1', tone.tile)} aria-hidden="true">
                    {toast.icon ? <Emoji e={toast.icon} className="text-xl" /> : (toast.tone === 'error' ? <X className="size-5 text-danger" /> : <Check className="size-5 text-success" />)}
                  </span>
                  <span className={cx('min-w-0 flex-1 text-sm leading-snug font-medium', toast.tone === 'error' ? 'text-danger' : 'text-fg')}><EmojiText text={toast.text} /></span>
                  {toast.to && <ArrowRight className="size-4 shrink-0 text-accent" aria-hidden="true" />}
                </button>
                <button
                  type="button"
                  onClick={() => dismiss(toast.id)}
                  aria-label={t('common.close')}
                  className="grid size-7 shrink-0 place-items-center self-start rounded-full text-subtle transition-colors hover:bg-surface hover:text-fg"
                >
                  <X className="size-3.5" />
                </button>
              </div>
              {/* The time left, running out. */}
              <motion.span
                className={cx('absolute bottom-0 left-0 h-0.5 opacity-70', tone.bar)}
                initial={{ width: '100%' }}
                animate={{ width: '0%' }}
                transition={{ duration: toast.duration / 1000, ease: 'linear' }}
                aria-hidden="true"
              />
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>,
    document.body,
  )
}
