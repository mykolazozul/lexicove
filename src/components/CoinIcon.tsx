import { useId, type ComponentType } from 'react'
import { CoinIcon as OneCoinIcon } from '@phosphor-icons/react/dist/csr/Coin'
import { CoinsIcon as TwoCoinsIcon } from '@phosphor-icons/react/dist/csr/Coins'

// Coins that grow with how many there are: one coin, two, a few stacks, a pile, a bag, a chest.
// All in the line style of the app's own coins icon (one and two coins are that very icon): stacks
// of coins seen a little from above, ribbed on the rim, in the text's colour (the coin yellow).
// A stack behind another is cut where the front one stands, so each one reads on its own.

type Props = { className?: string; strokeWidth?: number | string; weight?: unknown; 'aria-hidden'?: boolean }

const LINE = 1.5

function Svg({ className, children }: Props & { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={LINE} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  )
}

/** A stack of coins, its top at (x, top), `n` coins high. */
type Pile = { x: number; top: number; n: number }
const RX = 5.2
const RY = 1.85
const H = 2.2
/** Where the ribs sit on a coin's rim: a little in from each side. */
const RIB = 0.45
const RIB_Y = RY * Math.sqrt(1 - RIB * RIB)

/** The shape a stack covers, for hiding the stacks behind it. */
function Shape({ x, top, n }: Pile) {
  const bottom = top + n * H
  return (
    <g fill="black" stroke="black" strokeWidth={LINE * 2}>
      <ellipse cx={x} cy={top} rx={RX} ry={RY} />
      <rect x={x - RX} y={top} width={RX * 2} height={bottom - top} />
      <ellipse cx={x} cy={bottom} rx={RX} ry={RY} />
    </g>
  )
}

function Stack({ x, top, n }: Pile) {
  const bottom = top + n * H
  const arc = (y: number) => `M${x - RX} ${y} A${RX} ${RY} 0 0 0 ${x + RX} ${y}`
  return (
    <g>
      <ellipse cx={x} cy={top} rx={RX} ry={RY} />
      <path d={`M${x - RX} ${top} V${bottom} M${x + RX} ${top} V${bottom}`} />
      {Array.from({ length: n }, (_, i) => (
        <g key={i}>
          <path d={arc(top + (i + 1) * H)} />
          {[-1, 1].map((side) => (
            <path key={side} d={`M${x + side * RX * RIB} ${top + i * H + RIB_Y} V${top + (i + 1) * H + RIB_Y}`} />
          ))}
        </g>
      ))}
    </g>
  )
}

/** Stacks listed from the back to the front, each hidden where the ones after it stand. */
function Stacks({ piles }: { piles: Pile[] }) {
  const id = useId().replace(/:/g, '')
  return (
    <>
      <defs>
        {piles.map((_, i) => (
          <mask key={i} id={`${id}-${i}`} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
            <rect width="24" height="24" fill="white" stroke="none" />
            {piles.slice(i + 1).map((pile, j) => (
              <Shape key={j} {...pile} />
            ))}
          </mask>
        ))}
      </defs>
      {piles.map((pile, i) => (
        <g key={i} mask={`url(#${id}-${i})`}>
          <Stack {...pile} />
        </g>
      ))}
    </>
  )
}

const OneCoin = ({ className }: Props) => <OneCoinIcon className={className} />
const TwoCoins = ({ className }: Props) => <TwoCoinsIcon className={className} />

/** Five coins: a stack of three and two in front of it. */
const FewCoins = (p: Props) => (
  <Svg {...p}>
    <Stacks
      piles={[
        { x: 8.8, top: 5.6, n: 3 },
        { x: 15.2, top: 11.4, n: 2 },
      ]}
    />
  </Svg>
)

/** A pile: a tall stack at the back, two in front and a coin lying before them. */
const Pile = (p: Props) => (
  <Svg {...p}>
    <Stacks
      piles={[
        { x: 12, top: 3.6, n: 4 },
        { x: 6.6, top: 10.4, n: 2 },
        { x: 17.4, top: 9.6, n: 3 },
        { x: 12, top: 17, n: 1 },
      ]}
    />
  </Svg>
)

const Bag = (p: Props) => {
  const id = useId().replace(/:/g, '')
  return (
    <Svg {...p}>
      <defs>
        <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
          <rect width="24" height="24" fill="white" stroke="none" />
          <circle cx="17.4" cy="17.6" r={4.4 + LINE} fill="black" stroke="none" />
        </mask>
      </defs>
      <g mask={`url(#${id})`}>
        <path d="M8.8 6.6h6.4l-1.5 2.3c3.8 1.4 6.2 4.6 6.2 8a2.9 2.9 0 0 1-2.9 2.9H7a2.9 2.9 0 0 1-2.9-2.9c0-3.4 2.4-6.6 6.2-8Z" />
        <path d="M8.8 6.6 7.9 3.8h8.2l-.9 2.8" />
        <path d="M10.4 8.9h3.2" />
      </g>
      <circle cx="17.4" cy="17.6" r="4.4" />
      <circle cx="17.4" cy="17.6" r="2.4" />
    </Svg>
  )
}

const Chest = (p: Props) => (
  <Svg {...p}>
    <path d="M3 11h18v7.6a1.6 1.6 0 0 1-1.6 1.6H4.6A1.6 1.6 0 0 1 3 18.6Z" />
    <path d="M3 11V9.2a4.6 4.6 0 0 1 4.6-4.6h8.8A4.6 4.6 0 0 1 21 9.2V11" />
    <path d="M7.6 4.8V20.2M16.4 4.8V20.2" />
    <rect x="10.3" y="9.4" width="3.4" height="4.2" rx="0.9" />
  </Svg>
)

/** The amounts at which the picture grows, largest first. */
const TIERS: Array<[number, ComponentType<Props>]> = [
  [20000, Chest],
  [5000, Bag],
  [1000, Pile],
  [200, FewCoins],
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
