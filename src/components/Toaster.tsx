import { AnimatePresence, motion } from 'motion/react'
import { useNavigate } from 'react-router'
import { ArrowRight } from './icons'
import { cx } from '../lib/cx'
import { useToasts } from '../stores/toast'

export function Toaster() {
  const toasts = useToasts((s) => s.toasts)
  const dismiss = useToasts((s) => s.dismiss)
  const navigate = useNavigate()

  return (
    <div className="pointer-events-none fixed inset-x-4 bottom-24 z-[100] mx-auto flex max-w-md flex-col gap-2 lg:bottom-8" aria-live="polite">
      <AnimatePresence initial={false}>
        {toasts.map((toast) => (
          <motion.button
            key={toast.id}
            type="button"
            layout
            onClick={() => {
              dismiss(toast.id)
              if (toast.to) void navigate(toast.to)
            }}
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 480, damping: 36 }}
            className={cx(
              'glass pointer-events-auto flex items-center gap-3 rounded-card bg-elevated px-4 py-3 text-left text-sm font-medium',
              toast.tone === 'error' && 'text-danger',
              toast.tone === 'reward' && 'ring-gradient',
            )}
          >
            {toast.icon && <span className="text-xl leading-none">{toast.icon}</span>}
            <span className="min-w-0 flex-1">{toast.text}</span>
            {toast.to && <ArrowRight className="size-4 shrink-0 text-accent" aria-hidden="true" />}
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  )
}
