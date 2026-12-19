import { useEffect, useId, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { cx } from '../lib/cx'
import { formatNumber, type Point } from './charts'
import { Card, IconChip, type ChipTone } from './ui'

/*
 * The glass dashboard pieces, shared by the admin and the stats page: a figure with its trend,
 * a number that counts up, a smooth line of days and a small line under a figure.
 */

export function Panel({ title, hint, children, className }: { title: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <Card className={className}>
      <h3 className="font-display font-semibold">{title}</h3>
      {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
      <div className="mt-5">{children}</div>
    </Card>
  )
}

export function Kpi({ icon, tone, label, value, suffix, delta, trend, change, changeUnit = '%', changeTitle }: { icon: ReactNode; tone: ChipTone; label: string; value: number | string; suffix?: string; delta?: string; changeUnit?: string; changeTitle?: string; /** The last days, drawn as a small line. */ trend?: number[]; /** Change against the week before, in %. */ change?: number | null }) {
  return (
    <Card padding="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <IconChip tone={tone}>{icon}</IconChip>
        {change !== undefined && change !== null && (
          <span title={changeTitle} className={cx('rounded-full px-2 py-0.5 text-xs font-bold tabular-nums', change >= 0 ? 'bg-success/15 text-success' : 'bg-danger/15 text-danger')}>
            {change >= 0 ? '▲' : '▼'} {changeUnit === '%' && change > 300 ? `×${formatNumber(Math.round(1 + change / 100))}` : `${Math.abs(change)}${changeUnit}`}
          </span>
        )}
      </div>
      <div className="mt-4 font-display text-2xl font-semibold tabular-nums">{typeof value === 'number' ? <CountUp value={value} suffix={suffix} /> : value}</div>
      <div className="mt-0.5 text-sm text-muted">{label}</div>
      {delta && <div className="mt-1 text-xs font-semibold text-success">{delta}</div>}
      {trend && trend.length > 1 && <Sparkline values={trend} />}
    </Card>
  )
}

/** A number that runs up from 0 when it first shows (as it is, for reduced motion). */
export function CountUp({ value, suffix = '' }: { value: number; suffix?: string }) {
  const [shown, setShown] = useState(() => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? value : 0))
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return setShown(value)
    let raf = 0
    const t0 = performance.now()
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / 900)
      setShown(Math.round(value * (1 - Math.pow(1 - k, 3))))
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value])
  return <>{formatNumber(shown)}{suffix}</>
}

/** A smooth line of days with a soft fill and the peak marked, as the big chart of a section. */
export function AreaChart({ points, caption, format = formatNumber, height = 180 }: { points: Point[]; caption: string; format?: (value: number) => string; height?: number }) {
  const [hover, setHover] = useState<number | null>(null)
  const gid = useId()
  if (points.length < 2) return null
  const w = 600
  const h = height
  const max = Math.max(1, ...points.map((p) => p.value))
  const xy = points.map((p, i) => [(i / (points.length - 1)) * w, h - 14 - (p.value / max) * (h - 34)] as const)
  // A soft curve through the days (Catmull-Rom as cubic Béziers).
  let d = `M${xy[0]![0]},${xy[0]![1]}`
  for (let i = 0; i < xy.length - 1; i++) {
    const [x0, y0] = xy[Math.max(0, i - 1)]!
    const [x1, y1] = xy[i]!
    const [x2, y2] = xy[i + 1]!
    const [x3, y3] = xy[Math.min(xy.length - 1, i + 2)]!
    // Control points kept inside the chart, so the curve never dips under zero or above the peak.
    const clampY = (y: number) => Math.min(h - 14, Math.max(20, y))
    d += ` C${x1 + (x2 - x0) / 6},${clampY(y1 + (y2 - y0) / 6)} ${x2 - (x3 - x1) / 6},${clampY(y2 - (y3 - y1) / 6)} ${x2},${y2}`
  }
  const peak = points.reduce((best, p, i) => (p.value > points[best]!.value ? i : best), 0)
  const at = hover ?? peak
  return (
    <figure className="relative">
      <svg viewBox={`0 0 ${w} ${h}`} className="h-44 w-full overflow-visible" role="img" aria-label={caption} onPointerLeave={() => setHover(null)} onPointerMove={(e) => { const box = e.currentTarget.getBoundingClientRect(); setHover(Math.round(((e.clientX - box.left) / box.width) * (points.length - 1))) }}>
        <defs>
          <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.45" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <motion.path d={`${d} L${w},${h} L0,${h} Z`} fill={`url(#${gid})`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }} />
        <motion.path d={d} fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" vectorEffect="non-scaling-stroke" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1, ease: 'easeOut' }} />
        <line x1={xy[at]![0]} x2={xy[at]![0]} y1={xy[at]![1]} y2={h} stroke="var(--accent)" strokeOpacity="0.35" strokeDasharray="3 3" />
        <circle cx={xy[at]![0]} cy={xy[at]![1]} r="4" fill="var(--accent)" stroke="white" strokeWidth="1.5" />
      </svg>
      <figcaption className="pointer-events-none absolute top-0 rounded-full bg-fg/90 px-2 py-0.5 text-xs font-semibold text-bg" style={{ left: `clamp(0px, calc(${(at / (points.length - 1)) * 100}% - 40px), calc(100% - 90px))` }}>
        {points[at]!.label}: {format(points[at]!.value)}
      </figcaption>
      <div className="mt-1 flex justify-between text-[0.7rem] text-subtle">
        <span>{points[0]!.label}</span>
        <span>{points[Math.floor(points.length / 2)]!.label}</span>
        <span>{points.at(-1)!.label}</span>
      </div>
    </figure>
  )
}

/** A small line of the last days under a figure, filled softly below. */
export function Sparkline({ values }: { values: number[] }) {
  const gid = useId()
  const max = Math.max(1, ...values)
  const w = 120
  const h = 30
  const step = w / (values.length - 1)
  const pts = values.map((v, i) => `${(i * step).toFixed(1)},${(h - (v / max) * (h - 3) - 1.5).toFixed(1)}`)
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="mt-3 h-8 w-full" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.35" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,${h} ${pts.join(' ')} ${w},${h}`} fill={`url(#${gid})`} />
      <polyline points={pts.join(' ')} fill="none" stroke="var(--accent)" strokeWidth="1.6" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

