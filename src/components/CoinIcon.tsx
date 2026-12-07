import { useId, type ComponentType } from 'react'
import { CoinIcon as OneCoinIcon } from '@phosphor-icons/react/dist/csr/Coin'
import { CoinsIcon as TwoCoinsIcon } from '@phosphor-icons/react/dist/csr/Coins'

// Coins that grow with how many there are: one coin, two, three, a pile, a bag, a chest. All in
// the line style of the app's own coin icon (one and two coins are that very icon), in the text's
// colour, which is the coin yellow where they show. A coin behind another is cut where the front
// one covers it, so each coin reads on its own.

type Props = { className?: string; strokeWidth?: number | string; weight?: unknown; 'aria-hidden'?: boolean }

const LINE = 1.6

function Svg({ className, children }: Props & { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={LINE} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  )
}

type Spot = { x: number; y: number; r: number }

/** Coins seen face on, listed from the back to the front: each one hidden where later ones lie. */
function Coins({ coins }: { coins: Spot[] }) {
  const id = useId().replace(/:/g, '')
  return (
    <>
      <defs>
        {coins.map((_, i) => (
          <mask key={i} id={`${id}-${i}`} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
            <rect width="24" height="24" fill="white" />
            {coins.slice(i + 1).map((c, j) => (
              <circle key={j} cx={c.x} cy={c.y} r={c.r + LINE} fill="black" stroke="none" />
            ))}
          </mask>
        ))}
      </defs>
      {coins.map((c, i) => (
        <g key={i} mask={`url(#${id}-${i})`}>
          <circle cx={c.x} cy={c.y} r={c.r} />
          <circle cx={c.x} cy={c.y} r={c.r * 0.55} />
        </g>
      ))}
    </>
  )
}

const OneCoin = ({ className }: Props) => <OneCoinIcon className={className} />
const TwoCoins = ({ className }: Props) => <TwoCoinsIcon className={className} />

const ThreeCoins = (p: Props) => (
  <Svg {...p}>
    <Coins
      coins={[
        { x: 7, y: 15.5, r: 5.2 },
        { x: 17, y: 15.5, r: 5.2 },
        { x: 12, y: 8.5, r: 5.2 },
      ]}
    />
  </Svg>
)

const Pile = (p: Props) => (
  <Svg {...p}>
    <Coins
      coins={[
        { x: 5, y: 18.5, r: 3.9 },
        { x: 12, y: 18.5, r: 3.9 },
        { x: 19, y: 18.5, r: 3.9 },
        { x: 8.5, y: 12.2, r: 3.9 },
        { x: 15.5, y: 12.2, r: 3.9 },
        { x: 12, y: 5.9, r: 3.9 },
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
          <rect width="24" height="24" fill="white" />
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
