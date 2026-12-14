import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'motion/react'

/** The purse in the top bar, where flying coins land (its link to the shop). */
export function purseTarget(): DOMRect | null {
  const el = [...document.querySelectorAll<HTMLElement>('a[href="/shop"][title]')].find((a) => a.offsetParent !== null)
  return el ? el.getBoundingClientRect() : null
}

/**
 * Coins won: they pour in from the bottom corner of the screen, arc up and drop into the purse
 * in the top bar one after another, each landing with a little flash. `onLanded` runs as the
 * last one lands (the purse's count then rolls up).
 */
export function CoinFlight({ count, run, onLanded }: { count: number; run: number; onLanded?: () => void }) {
  const [to, setTo] = useState<DOMRect | null>(null)
  useEffect(() => {
    if (!run) return
    setTo(purseTarget())
    const n = Math.min(14, Math.max(5, count))
    const id = window.setTimeout(() => onLanded?.(), 700 + n * 70)
    return () => window.clearTimeout(id)
  }, [run]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!run) return null
  const n = Math.min(14, Math.max(5, count))
  const W = window.innerWidth
  const H = window.innerHeight
  const end = to ? { x: to.left + 16, y: to.top + to.height / 2 } : { x: W - 60, y: 24 }
  return createPortal(
    <div key={run} className="pointer-events-none fixed inset-0 z-[70]" aria-hidden="true">
      {Array.from({ length: n }, (_, k) => {
        const start = { x: 20 + (k % 4) * 14, y: H - 30 - (k % 3) * 12 }
        const mid = { x: (start.x + end.x) / 2 - 40 + (k % 5) * 20, y: Math.min(start.y, end.y) + H * 0.25 - (k % 4) * 30 }
        return (
          <motion.span
            key={k}
            className="absolute top-0 left-0 grid size-6 place-items-center rounded-full border-2 border-[#b7791f] bg-[radial-gradient(circle_at_35%_30%,#fff3b0,#f6c343_55%,#d69e2e)] shadow-[0_2px_6px_rgb(0_0_0/0.4)]"
            initial={{ x: start.x, y: start.y, scale: 0.4, opacity: 0, rotate: 0 }}
            animate={{ x: [start.x, mid.x, end.x - 12], y: [start.y, mid.y, end.y - 12], scale: [0.4, 1.15, 0.7], opacity: [0, 1, 1, 0], rotate: [0, 200, 360] }}
            transition={{ duration: 0.85, delay: k * 0.07, ease: [0.45, 0, 0.55, 1], opacity: { duration: 0.9, delay: k * 0.07, times: [0, 0.1, 0.9, 1] } }}
          >
            <span className="size-3.5 rounded-full border border-[#b7791f]/70" />
          </motion.span>
        )
      })}
      {/* The purse flashes as the coins land. */}
      <motion.span
        className="absolute size-12 -translate-1/2 rounded-full bg-[radial-gradient(circle,rgb(250_204_21/0.75),transparent_70%)]"
        style={{ left: end.x, top: end.y }}
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: [0, 1.6, 1, 1.8], opacity: [0, 1, 0.6, 0] }}
        transition={{ duration: 0.6 + n * 0.07, delay: 0.75 }}
      />
    </div>,
    document.body,
  )
}
