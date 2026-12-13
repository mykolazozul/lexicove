import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { CARDS, CELLS, GROUPS, RENT_TIMES, SALARY, START_MONEY, QUICK_ROUNDS } from '../../lib/board/town'
import { TownArt } from './TownArt'
import { TownCoin } from './TownView'

const SECTIONS = ['goal', 'turn', 'buy', 'rent', 'build', 'transport', 'trade', 'partner', 'pledge', 'end'] as const

/** The full guide to Town, with pictures: what to do, every square, every card. */
export function TownGuide({ quick }: { quick: boolean }) {
  const { t } = useTranslation()
  const vars = { money: START_MONEY, salary: SALARY, rounds: QUICK_ROUNDS }
  const pic: Partial<Record<(typeof SECTIONS)[number], string>> = { goal: 'treasury', turn: 'start', buy: 'bakery1', rent: 'hills2', build: 'oldtown1', transport: 'station', trade: 'pass', partner: 'market3', pledge: 'tax', end: 'bonus' }
  const block = (id: (typeof SECTIONS)[number], extra?: ReactNode) => (
    <section key={id} className="flex gap-3">
      <span className="grid size-12 shrink-0 place-items-center rounded-control bg-[#fbf8f1]">
        <TownArt id={pic[id]!} className="size-9" />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="font-semibold">{t(`tabletop.town.guide.${id}.title`)}</h3>
        <p className="mt-0.5 text-sm text-muted">{t(`tabletop.town.guide.${id}.text`, vars)}</p>
        {extra}
      </div>
    </section>
  )
  return (
    <div className="flex flex-col gap-5 text-sm">
      {quick && <p className="rounded-control bg-accent/10 px-3 py-2 text-sm">{t('tabletop.variants.townQuick.rules')}</p>}
      {block('goal')}
      {block('turn')}
      {block('buy')}
      {block(
        'rent',
        <ul className="mt-2 grid grid-cols-2 gap-1 text-xs sm:grid-cols-3">
          {[0, 1, 2, 3, 4].map((l) => (
            <li key={l} className="flex justify-between rounded-md bg-surface px-2 py-1">
              <span>{t(`tabletop.town.levels.${l}`)}</span>
              <span className="font-semibold">×{l === 0 ? 1 : RENT_TIMES[l]}</span>
            </li>
          ))}
          <li className="flex justify-between rounded-md bg-surface px-2 py-1">
            <span>{t('tabletop.town.wholeQuarter')}</span>
            <span className="font-semibold">×2</span>
          </li>
        </ul>,
      )}
      {block(
        'build',
        <div className="mt-2 flex flex-wrap gap-1.5">
          {GROUPS.map((g) => (
            <span key={g.id} className="inline-flex items-center gap-1.5 rounded-full border border-line px-2 py-0.5 text-xs">
              <span className="size-2.5 rounded-full" style={{ background: g.color }} />
              {t(`tabletop.town.groups.${g.id}`)} · <TownCoin className="size-3" />
              {g.build}
            </span>
          ))}
        </div>,
      )}
      {block('transport')}
      {block('trade')}
      {block('partner')}
      {block('pledge')}

      <section>
        <h3 className="mb-2 font-semibold">{t('tabletop.town.guide.special')}</h3>
        <ul className="grid gap-2 sm:grid-cols-2">
          {['start', 'rest', 'treasury', 'jam', 'tax', 'toll', 'post', 'fair'].map((id) => {
            const cell = CELLS.find((c) => c.id === id)!
            return (
              <li key={id} className="flex items-center gap-2.5 rounded-control border border-line p-2">
                <span className="grid size-10 shrink-0 place-items-center rounded-md bg-[#fbf8f1]">
                  <TownArt id={id} className="size-8" />
                </span>
                <span className="min-w-0">
                  <span className="block font-medium">{t(`tabletop.town.cells.${id}`)}</span>
                  <span className="block text-xs text-muted">{id === 'toll' ? t('tabletop.town.guide.toll', { amount: cell.tax }) : t(`tabletop.town.about.${cell.kind}`)}</span>
                </span>
              </li>
            )
          })}
        </ul>
      </section>

      <section>
        <h3 className="mb-2 font-semibold">{t('tabletop.town.guide.cards')}</h3>
        <ul className="grid gap-2 sm:grid-cols-2">
          {CARDS.map((c) => (
            <li key={c.id} className="flex items-center gap-2.5 rounded-control bg-gradient-to-br from-[#fff8e7] to-[#ffe2b8] p-2 text-[#3b2a14]">
              <TownArt id={c.id} className="size-9 shrink-0" />
              <span className="text-xs leading-snug">{t(`tabletop.town.cards.${c.id}`)}</span>
            </li>
          ))}
        </ul>
      </section>

      {block('end')}
    </div>
  )
}
