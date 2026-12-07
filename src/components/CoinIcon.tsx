import type { ComponentType } from 'react'

// Coins that grow with how many there are: one coin, two, a stack of three, a pile, a bag, a
// chest. Drawn in the line style of the app's icons, in the text's colour (the coin colour).

type Props = { className?: string; strokeWidth?: number | string; weight?: unknown; 'aria-hidden'?: boolean }

const TINT = { fill: 'currentColor', fillOpacity: 0.2 }

/** A stack of `n` coins seen from the side, its top at `top`. */
function Stack({ cx, top, n, rx = 6, ry = 2.2, h = 2.6 }: { cx: number; top: number; n: number; rx?: number; ry?: number; h?: number }) {
  const bottom = top + n * h
  return (
    <g>
      <path d={`M${cx - rx} ${top} V${bottom} A${rx} ${ry} 0 0 0 ${cx + rx} ${bottom} V${top}`} {...TINT} />
      <path d={`M${cx - rx} ${top} V${bottom} A${rx} ${ry} 0 0 0 ${cx + rx} ${bottom} V${top}`} fill="none" />
      {Array.from({ length: n - 1 }, (_, i) => (
        <path key={i} d={`M${cx - rx} ${top + (i + 1) * h} A${rx} ${ry} 0 0 0 ${cx + rx} ${top + (i + 1) * h}`} fill="none" />
      ))}
      <ellipse cx={cx} cy={top} rx={rx} ry={ry} {...TINT} />
      <ellipse cx={cx} cy={top} rx={rx} ry={ry} fill="none" />
    </g>
  )
}

function Svg({ className, strokeWidth, children }: Props & { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={Number(strokeWidth) > 2 ? 1.9 : 1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  )
}

const OneCoin = (p: Props) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="7.5" {...TINT} />
    <circle cx="12" cy="12" r="7.5" />
    <circle cx="12" cy="12" r="4.6" />
    <path d="M10.4 10.2a2.6 2.6 0 0 1 2-1" />
  </Svg>
)

const TwoCoins = (p: Props) => (
  <Svg {...p}>
    <Stack cx={12} top={9.4} n={2} />
  </Svg>
)

const ThreeCoins = (p: Props) => (
  <Svg {...p}>
    <Stack cx={12} top={8.1} n={3} />
  </Svg>
)

const Pile = (p: Props) => (
  <Svg {...p}>
    <Stack cx={7.6} top={7.2} n={4} rx={4.4} ry={1.8} h={2.5} />
    <Stack cx={16.6} top={12.2} n={2} rx={4.4} ry={1.8} h={2.5} />
  </Svg>
)

const Bag = (p: Props) => (
  <Svg {...p}>
    <path d="M9.2 7.4h5.6l-1.4 2.2c3.9 1.4 6.4 4.6 6.4 8a2.9 2.9 0 0 1-2.9 2.9H7.1a2.9 2.9 0 0 1-2.9-2.9c0-3.4 2.5-6.6 6.4-8Z" {...TINT} />
    <path d="M9.2 7.4h5.6l-1.4 2.2c3.9 1.4 6.4 4.6 6.4 8a2.9 2.9 0 0 1-2.9 2.9H7.1a2.9 2.9 0 0 1-2.9-2.9c0-3.4 2.5-6.6 6.4-8Z" />
    <path d="M9.2 7.4 8.3 4.6h7.4l-.9 2.8" />
    <path d="M10.6 9.6h2.8" />
    <circle cx="12" cy="15.6" r="2.3" />
  </Svg>
)

const Chest = (p: Props) => (
  <Svg {...p}>
    <path d="M3.5 11h17v7.5a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5Z" {...TINT} />
    <path d="M3.5 11h17v7.5a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5Z" />
    <path d="M3.5 11V9a4.5 4.5 0 0 1 4.5-4.5h8A4.5 4.5 0 0 1 20.5 9v2" />
    <path d="M8 4.6V11M16 4.6V11" />
    <rect x="10.4" y="9.6" width="3.2" height="3.8" rx="0.8" />
    <path d="M12 11.2v.8" />
  </Svg>
)

/** The amounts at which the picture grows, smallest first. */
const TIERS: Array<[number, ComponentType<Props>]> = [
  [20000, Chest],
  [5000, Bag],
  [1000, Pile],
  [200, ThreeCoins],
  [50, TwoCoins],
  [0, OneCoin],
]

/** The coins picture for an amount (a component, to pass where an icon is expected). */
export function coinIconFor(amount: number): ComponentType<Props> {
  return TIERS.find(([from]) => amount >= from)?.[1] ?? OneCoin
}

/** The coins picture for an amount. */
export function CoinIcon({ amount, className }: { amount: number; className?: string }) {
  const Icon = coinIconFor(amount)
  return <Icon className={className} />
}
