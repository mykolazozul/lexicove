import { useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { motion } from 'motion/react'
import { Modal } from '../Modal'
import { cx } from '../../lib/cx'
import { CELLS, GROUPS, MIN_BID, actorOf, tradeable, worth, type Deal, type TownMove, type TownState } from '../../lib/board/town'
import { TownArt } from './TownArt'
import { TownCoin, TOWN_COLORS } from './TownView'

function Money({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-1 tabular-nums', className)}>
      <TownCoin />
      {value.toLocaleString()}
    </span>
  )
}

/** A plot as a small chip: its picture, its name, its quarter's colour. */
export function PlotChip({ cell, selected, onClick, small }: { cell: number; selected?: boolean; onClick?: () => void; small?: boolean }) {
  const { t } = useTranslation()
  const c = CELLS[cell]!
  const color = c.group !== undefined ? GROUPS[c.group]!.color : '#94a3b8'
  const body = (
    <>
      <span className={cx('grid shrink-0 place-items-center rounded-md bg-white', small ? 'size-6' : 'size-8')} style={{ boxShadow: `inset 0 -3px 0 ${color}` }}>
        <TownArt id={c.id} className={small ? 'size-5' : 'size-6'} />
      </span>
      <span className={cx('truncate font-medium', small ? 'text-xs' : 'text-sm')}>{t(`tabletop.town.cells.${c.id}`)}</span>
    </>
  )
  if (!onClick) return <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-line bg-surface py-0.5 pr-2.5 pl-0.5">{body}</span>
  return (
    <button type="button" aria-pressed={selected} onClick={onClick} className={cx('flex w-full items-center gap-2 rounded-control border p-1.5 pr-2.5 text-left transition-colors', selected ? 'border-accent bg-accent/12' : 'border-line bg-surface hover:border-accent/40')}>
      {body}
      <span className="ml-auto text-xs text-muted tabular-nums">{c.price}</span>
    </button>
  )
}

/** The auction in the middle of the board: the plot, the bid to beat, the buttons for whoever's call it is. */
export function AuctionPanel({ state, names, canMove, onMove }: { state: TownState; names: string[]; canMove: boolean; onMove: (m: TownMove) => void }) {
  const { t } = useTranslation()
  const a = state.auction!
  const me = actorOf(state)
  const c = CELLS[a.cell]!
  const raises = [MIN_BID, 50, 100].map((step) => a.bid + step)
  return (
    <motion.div initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="absolute inset-x-[4%] top-1/2 z-10 -translate-y-1/2 rounded-2xl border-2 border-white/70 bg-gradient-to-br from-[#f5f1ff] to-[#e4dcff] p-2 text-center text-[#2a2540] shadow-[0_18px_40px_rgb(0_0_0/0.45)] sm:p-4">
      <p className="text-[0.6rem] font-bold tracking-[0.18em] text-[#6d4fd8] uppercase sm:text-xs">{t('tabletop.town.auction')}</p>
      <div className="mt-1 flex items-center justify-center gap-2">
        <TownArt id={c.id} className="size-8 sm:size-14" />
        <div className="text-left">
          <p className="font-display text-xs leading-tight font-semibold sm:text-lg">{t(`tabletop.town.cells.${c.id}`)}</p>
          <p className="text-xs text-[#6b5f8f]">{t('tabletop.town.price')}: {c.price}</p>
        </div>
      </div>
      <p className="mt-1 text-xs sm:mt-2 sm:text-base">
        {a.leader >= 0 ? (
          <>
            {t('tabletop.town.topBid')}: <b><Money value={a.bid} /></b> · <span style={{ color: TOWN_COLORS[a.leader] }} className="font-semibold">{names[a.leader]}</span>
          </>
        ) : (
          t('tabletop.town.noBids')
        )}
      </p>
      <div className="mt-1.5 hidden flex-wrap justify-center gap-1 sm:flex">
        {a.bidders.map((b) => (
          <span key={b} className={cx('rounded-full px-2 py-0.5 text-[0.65rem] font-semibold sm:text-xs', b === me ? 'bg-[#6d4fd8] text-white' : 'bg-white/70 text-[#4b4270]')}>
            {names[b]}
          </span>
        ))}
      </div>
      {canMove ? (
        <div className="mt-1.5 flex flex-wrap justify-center gap-1 sm:mt-2.5 sm:gap-1.5">
          {raises.map((amount, i) => (
            <button key={i} type="button" disabled={amount > state.money[me]!} className="btn btn-primary h-8 px-2.5 text-xs sm:h-9 sm:px-3 sm:text-sm" onClick={() => onMove({ kind: 'bid', amount })}>
              <Money value={amount} />
            </button>
          ))}
          <button type="button" className="btn h-8 bg-[#2a2540]/10 px-2.5 text-xs text-[#2a2540] hover:bg-[#2a2540]/20 sm:h-9 sm:px-3 sm:text-sm" onClick={() => onMove({ kind: 'fold' })}>
            {t('tabletop.town.fold')}
          </button>
        </div>
      ) : (
        <p className="mt-2 text-xs text-[#6b5f8f]">{t('tabletop.town.thinksBid', { name: names[me] })}</p>
      )}
    </motion.div>
  )
}

function DealSide({ title, deal, color }: { title: string; deal: Deal; color: string }) {
  const { t } = useTranslation()
  return (
    <div className="min-w-0 flex-1 rounded-control bg-white/60 p-2">
      <p className="mb-1 truncate text-[0.65rem] font-bold tracking-wide uppercase" style={{ color }}>
        {title}
      </p>
      <div className="flex flex-col items-start gap-1">
        {deal.cells.map((c) => (
          <PlotChip key={c} cell={c} small />
        ))}
        {deal.money > 0 && <Money value={deal.money} className="text-sm font-semibold" />}
        {!deal.cells.length && !deal.money && <span className="text-xs text-[#6b5f8f]">{t('tabletop.town.nothing')}</span>}
      </div>
    </div>
  )
}

/** A trade waiting for an answer: what each side gives, and the answer buttons for the one asked. */
export function OfferPanel({ state, names, canMove, onMove }: { state: TownState; names: string[]; canMove: boolean; onMove: (m: TownMove) => void }) {
  const { t } = useTranslation()
  const o = state.offer!
  return (
    <motion.div initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="absolute inset-x-[3%] top-1/2 z-10 max-h-[96%] -translate-y-1/2 overflow-y-auto rounded-2xl border-2 border-white/70 bg-gradient-to-br from-[#fffaf0] to-[#ffe9c7] p-2 text-[#2a2540] shadow-[0_18px_40px_rgb(0_0_0/0.45)] sm:p-4">
      <p className="text-center text-[0.6rem] font-bold tracking-[0.18em] text-[#b0661a] uppercase sm:text-xs">{t('tabletop.town.trade')}</p>
      <p className="mt-1 text-center text-sm font-semibold">{t('tabletop.town.offers', { from: names[o.from], to: names[o.to] })}</p>
      <div className="mt-2 flex gap-2">
        <DealSide title={t('tabletop.town.gives', { name: names[o.from] })} deal={o.give} color={TOWN_COLORS[o.from]!} />
        <DealSide title={t('tabletop.town.gives', { name: names[o.to] })} deal={o.get} color={TOWN_COLORS[o.to]!} />
      </div>
      {canMove ? (
        <div className="mt-2.5 flex justify-center gap-2">
          <button type="button" className="btn btn-primary h-9 px-4 text-sm" onClick={() => onMove({ kind: 'accept' })}>
            {t('tabletop.town.accept')}
          </button>
          <button type="button" className="btn h-9 bg-[#2a2540]/10 px-4 text-sm text-[#2a2540] hover:bg-[#2a2540]/20" onClick={() => onMove({ kind: 'decline' })}>
            {t('tabletop.town.decline')}
          </button>
        </div>
      ) : (
        <p className="mt-2 text-center text-xs text-[#6b5f8f]">{t('tabletop.town.thinksTrade', { name: names[o.to] })}</p>
      )}
    </motion.div>
  )
}

/** Money for a trade: minus and plus in steps, never more than there is. */
function MoneyPicker({ value, max, onChange }: { value: number; max: number; onChange: (v: number) => void }) {
  const step = (d: number) => onChange(Math.max(0, Math.min(max, value + d)))
  return (
    <div className="flex items-center gap-1">
      {[-100, -10].map((d) => (
        <button key={d} type="button" disabled={value === 0} className="btn btn-secondary h-8 px-2 text-xs" onClick={() => step(d)}>
          {d}
        </button>
      ))}
      <span className="min-w-16 text-center font-semibold">
        <Money value={value} />
      </span>
      {[10, 100].map((d) => (
        <button key={d} type="button" disabled={value >= max} className="btn btn-secondary h-8 px-2 text-xs" onClick={() => step(d)}>
          +{d}
        </button>
      ))}
    </div>
  )
}

/** Putting a trade together: with whom, which plots and how much money each way. */
export function TradeComposer({ open, onClose, state, names, onMove }: { open: boolean; onClose: () => void; state: TownState; names: string[]; onMove: (m: TownMove) => void }) {
  const { t } = useTranslation()
  const me = state.turn
  const others = Array.from({ length: state.players }, (_, i) => i).filter((i) => i !== me && !state.out[i])
  const [to, setTo] = useState<number>(others[0] ?? -1)
  const [give, setGive] = useState<Deal>({ cells: [], money: 0 })
  const [get, setGet] = useState<Deal>({ cells: [], money: 0 })
  const partner = others.includes(to) ? to : (others[0] ?? -1)
  const mine = useMemo(() => tradeable(state, me), [state, me])
  const theirs = useMemo(() => (partner >= 0 ? tradeable(state, partner) : []), [state, partner])
  const toggle = (deal: Deal, set: (d: Deal) => void, cell: number) => set({ ...deal, cells: deal.cells.includes(cell) ? deal.cells.filter((c) => c !== cell) : [...deal.cells, cell] })
  const ready = partner >= 0 && (give.cells.length > 0 || get.cells.length > 0)
  const column = (title: ReactNode, cells: number[], deal: Deal, set: (d: Deal) => void, max: number) => (
    <section className="flex min-w-0 flex-1 flex-col gap-2">
      <h3 className="text-sm font-semibold">{title}</h3>
      {cells.length ? (
        <div className="flex max-h-52 flex-col gap-1.5 overflow-y-auto pr-1" data-modal-scroll>
          {cells.map((c) => (
            <PlotChip key={c} cell={c} selected={deal.cells.includes(c)} onClick={() => toggle(deal, set, c)} />
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted">{t('tabletop.town.noPlots')}</p>
      )}
      <MoneyPicker value={deal.money} max={max} onChange={(money) => set({ ...deal, money })} />
    </section>
  )
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('tabletop.town.tradeTitle')}
      footer={
        <button
          type="button"
          className="btn btn-primary w-full"
          disabled={!ready}
          onClick={() => {
            onMove({ kind: 'offer', to: partner, give, get })
            setGive({ cells: [], money: 0 })
            setGet({ cells: [], money: 0 })
            onClose()
          }}
        >
          {t('tabletop.town.propose')}
        </button>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('tabletop.town.with')}>
          {others.map((i) => (
            <button key={i} type="button" aria-pressed={partner === i} onClick={() => { setTo(i); setGet({ cells: [], money: 0 }) }} className={cx('inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm', partner === i ? 'border-accent bg-accent/12' : 'border-line bg-surface text-muted hover:text-fg')}>
              <span className="size-2.5 rounded-full" style={{ background: TOWN_COLORS[i] }} />
              {names[i]}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-4 sm:flex-row">
          {column(t('tabletop.town.youGive'), mine, give, setGive, state.money[me]!)}
          {partner >= 0 && column(t('tabletop.town.youGet', { name: names[partner] }), theirs, get, setGet, state.money[partner]!)}
        </div>
        <p className="text-xs text-muted">{t('tabletop.town.tradeHint')}</p>
      </div>
    </Modal>
  )
}

/** After the game: everyone's worth round by round, and a line on how each did. */
export function TownSummary({ state, names }: { state: TownState; names: string[] }) {
  const { t } = useTranslation()
  const history = state.history.length > 1 ? state.history : [...state.history, Array.from({ length: state.players }, (_, p) => worth(state, p))]
  const W = 300
  const H = 120
  const max = Math.max(1, ...history.flat())
  const x = (i: number) => (i / Math.max(1, history.length - 1)) * W
  const y = (v: number) => H - (v / max) * (H - 8) - 2
  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-32 w-full overflow-visible" role="img" aria-label={t('tabletop.town.chart')}>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1="0" x2={W} y1={H - f * (H - 8)} y2={H - f * (H - 8)} stroke="currentColor" strokeOpacity="0.08" />
        ))}
        {Array.from({ length: state.players }, (_, p) => (
          <motion.polyline
            key={p}
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 1.2, delay: 0.4 + p * 0.15 }}
            points={history.map((row, i) => `${x(i)},${y(row[p] ?? 0)}`).join(' ')}
            fill="none"
            stroke={TOWN_COLORS[p]}
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}
      </svg>
      <ul className="mt-2 grid gap-1 text-sm">
        {Array.from({ length: state.players }, (_, p) => p)
          .sort((a, b) => worth(state, b) - worth(state, a))
          .map((p) => (
            <li key={p} className="flex items-center gap-2">
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: TOWN_COLORS[p] }} />
              <span className="min-w-0 flex-1 truncate text-left">{names[p]}</span>
              <span className="text-xs text-muted">{t('tabletop.town.earned', { amount: state.earned?.[p] ?? 0 })}</span>
              <Money value={worth(state, p)} className="font-semibold" />
            </li>
          ))}
      </ul>
    </div>
  )
}
