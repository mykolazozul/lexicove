import type { ComponentType } from 'react'

// Coins that grow with how many there are: one coin, two, three, a pile, a bag, a chest. Solid
// gold coins (the text's colour) with a dark rim between them, so each coin reads on its own
// even at the size of a line of text.

type Props = { className?: string; strokeWidth?: number | string; weight?: unknown; 'aria-hidden'?: boolean }

const RIM = 'rgb(0 0 0 / 0.55)'
const DETAIL = 'rgb(0 0 0 / 0.32)'

/** One coin seen face on: gold, a dark rim that parts it from the coins behind, an inner ring. */
function Coin({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill="currentColor" stroke={RIM} strokeWidth={1.3} />
      <circle cx={x} cy={y} r={r * 0.6} fill="none" stroke={DETAIL} strokeWidth={Math.max(0.9, r * 0.17)} />
    </g>
  )
}

function Svg({ className, children }: Props & { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      {children}
    </svg>
  )
}

const OneCoin = (p: Props) => (
  <Svg {...p}>
    <Coin x={12} y={12} r={8.6} />
  </Svg>
)

const TwoCoins = (p: Props) => (
  <Svg {...p}>
    <Coin x={8.6} y={14} r={7} />
    <Coin x={15.4} y={10} r={7} />
  </Svg>
)

const ThreeCoins = (p: Props) => (
  <Svg {...p}>
    <Coin x={6.8} y={15.6} r={5.8} />
    <Coin x={17.2} y={15.6} r={5.8} />
    <Coin x={12} y={8.4} r={5.8} />
  </Svg>
)

const Pile = (p: Props) => (
  <Svg {...p}>
    <Coin x={5} y={18.4} r={4.4} />
    <Coin x={12} y={18.4} r={4.4} />
    <Coin x={19} y={18.4} r={4.4} />
    <Coin x={8.5} y={12.2} r={4.4} />
    <Coin x={15.5} y={12.2} r={4.4} />
    <Coin x={12} y={6} r={4.4} />
  </Svg>
)

const Bag = (p: Props) => (
  <Svg {...p}>
    <path d="M8.6 6.2h6.8l-1.6 2.4c4 1.5 6.5 4.8 6.5 8.3a3 3 0 0 1-3 3H6.7a3 3 0 0 1-3-3c0-3.5 2.5-6.8 6.5-8.3Z" fill="currentColor" stroke={RIM} strokeWidth={1.2} strokeLinejoin="round" />
    <path d="M8.6 6.2 7.6 3.3h8.8l-1 2.9" fill="currentColor" stroke={RIM} strokeWidth={1.2} strokeLinejoin="round" />
    <path d="M10 8.6h4" stroke={DETAIL} strokeWidth={1.4} strokeLinecap="round" />
    <Coin x={17.6} y={18.2} r={4.6} />
  </Svg>
)

const Chest = (p: Props) => (
  <Svg {...p}>
    <path d="M2.8 11h18.4v7.6a1.8 1.8 0 0 1-1.8 1.8H4.6a1.8 1.8 0 0 1-1.8-1.8Z" fill="currentColor" stroke={RIM} strokeWidth={1.2} strokeLinejoin="round" />
    <path d="M2.8 11V9a4.6 4.6 0 0 1 4.6-4.6h9.2A4.6 4.6 0 0 1 21.2 9v2Z" fill="currentColor" stroke={RIM} strokeWidth={1.2} strokeLinejoin="round" />
    <path d="M7.6 4.6V20M16.4 4.6V20" stroke={DETAIL} strokeWidth={1.3} />
    <rect x="10.2" y="9.4" width="3.6" height="4.2" rx="0.9" fill={DETAIL} />
  </Svg>
)

/** The amounts at which the picture grows, largest first. */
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
