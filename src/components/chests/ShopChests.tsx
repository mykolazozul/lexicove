import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { animate, motion, useMotionValue, useReducedMotion } from 'motion/react'
import { Loader2, Sparkles } from '../icons'
import { Confetti } from '../Confetti'
import { ItemPreview } from '../cosmetics'
import { Modal } from '../Modal'
import { Card, SectionTitle } from '../ui'
import { ChestArt, CoinBurst, CountUp, type ChestTier } from './Chest'
import { CoinIcon } from '../CoinIcon'
import { cx } from '../../lib/cx'
import { useChestSound } from '../../lib/chestSounds'
import { useSound } from '../../lib/cosmetics'
import { supabase } from '../../lib/supabase'
import { useViewer } from '../../lib/viewer'
import { useEconomy, useEquipped, type ShopItem } from '../../stores/economy'
import { useProfile } from '../../stores/profile'
import { toast } from '../../stores/toast'
import { Emoji } from '../Emoji'
import { formatNumber } from '../charts'

export type ChestKind = { id: string; tier: ChestTier; price: number }
export type Prize = { prize: 'coins' | 'item' | 'freeze' | 'boost'; coins: number; rarity: string | null; item: ShopItem | null }
type Tile = { key: string; kind: 'coins' | 'item' | 'freeze' | 'boost'; coins?: number; item?: ShopItem; rarity: string }

/** What each chest can hold, for the list under it and for the reel's other tiles. */
const POOL: Record<ChestTier, { coins: [number, number]; rarities: string[]; extras: Array<'freeze' | 'boost'> }> = {
  wood: { coins: [80, 320], rarities: ['common', 'rare'], extras: ['freeze'] },
  silver: { coins: [250, 950], rarities: ['common', 'rare', 'epic'], extras: ['freeze', 'boost'] },
  gold: { coins: [700, 2600], rarities: ['rare', 'epic', 'legendary'], extras: [] },
  legend: { coins: [0, 0], rarities: ['epic', 'legendary'], extras: [] },
}

const TILE = 112 // px, tile width plus its gap
const WIN_AT = 34

function rarityOfCoins(coins: number, price: number) {
  return coins >= price ? 'epic' : coins >= price * 0.6 ? 'rare' : 'common'
}

/** The chests in the shop: four finishes, each with what it may hold and an Open button. */
export function ShopChests() {
  const { t } = useTranslation()
  const viewer = useViewer()
  const [chests, setChests] = useState<ChestKind[] | null>(null)
  const [opening, setOpening] = useState<ChestKind | null>(null)

  useEffect(() => {
    if (!supabase) return
    void supabase
      .from('chest_kinds')
      .select('id, tier, price')
      .order('sort')
      .then(({ data }) => setChests((data ?? []) as ChestKind[]))
  }, [])

  if (!chests || chests.length === 0) return null

  return (
    <section>
      <SectionTitle>{t('chests.title')}</SectionTitle>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {chests.map((chest) => {
          const pool = POOL[chest.tier]
          const short = viewer.coins < chest.price
          return (
            <Card key={chest.id} padding="p-4 sm:p-5" className={cx('lift flex flex-col items-center text-center', chest.tier === 'legend' && 'ring-gradient')}>
              <div className="w-28 sm:w-32">
                <ChestArt tier={chest.tier} />
              </div>
              <h3 className="type-heading mt-3">{t(`chests.tiers.${chest.tier}`)}</h3>
              <ul className="mt-2 flex flex-col gap-0.5 text-xs text-muted">
                {pool.coins[1] > 0 && (
                  <li className="inline-flex items-center justify-center gap-1">
                    <CoinIcon amount={pool.coins[1]} className="size-3.5 text-coin" /> {pool.coins[0]}–{pool.coins[1]}
                  </li>
                )}
                <li>{pool.rarities.map((r) => t(`shop.rarity.${r}`)).join(' · ')}</li>
                {pool.extras.length > 0 && <li>{pool.extras.map((e) => <Emoji key={e} e={e === 'freeze' ? '🧊' : '⚡'} />)} {t('chests.boosts')}</li>}
              </ul>
              <button
                type="button"
                className="btn btn-primary mt-4 w-full"
                disabled={viewer.isGuest || short}
                onClick={() => setOpening(chest)}
                title={short ? t('chests.short') : undefined}
              >
                <CoinIcon amount={chest.price} className="size-4.5 text-coin" />
                {formatNumber(chest.price)}
              </button>
            </Card>
          )
        })}
      </div>
      <p className="type-caption mt-3">{t('chests.note')}</p>
      {opening && <ChestOpening chest={opening} onClose={() => setOpening(null)} />}
    </section>
  )
}

/** Opening a chest: it shakes, the lid flies, a reel of prizes runs and slows onto what fell out. */
/** Opening a chest; `open` claims it on the server (the shop's purchase by default). */
export function ChestOpening({ chest, onClose, open }: { chest: ChestKind; onClose: () => void; open?: () => Promise<{ data: unknown; error: { message: string } | null }> }) {
  const { t } = useTranslation()
  const viewer = useViewer()
  const equipped = useEquipped()
  const sound = useSound()
  const chestSound = useChestSound()
  const reduce = useReducedMotion()
  const items = useEconomy((s) => s.items)
  const loadMine = useEconomy((s) => s.loadMine)
  const [phase, setPhase] = useState<'shake' | 'reel' | 'done'>('shake')
  const [prize, setPrize] = useState<Prize | null>(null)
  const [run, setRun] = useState(0)
  const x = useMotionValue(0)
  const pool = POOL[chest.tier]

  // The reel: random tiles from what this chest may hold, the prize at WIN_AT.
  const tiles = useMemo<Tile[]>(() => {
    if (!prize) return []
    const cosmetics = items.filter((i) => i.price > 0 && i.kind !== 'boost' && pool.rarities.includes(i.rarity))
    const random = (i: number): Tile => {
      const roll = Math.random()
      if (roll < 0.45 && pool.coins[1] > 0) {
        const coins = Math.round(pool.coins[0] + Math.random() * (pool.coins[1] - pool.coins[0]))
        return { key: `c${i}`, kind: 'coins', coins, rarity: rarityOfCoins(coins, chest.price) }
      }
      if (roll < 0.55 && pool.extras.length) {
        const e = pool.extras[Math.floor(Math.random() * pool.extras.length)]!
        return { key: `e${i}`, kind: e, rarity: 'rare' }
      }
      const item = cosmetics[Math.floor(Math.random() * cosmetics.length)]
      return item ? { key: `i${i}`, kind: 'item', item, rarity: item.rarity } : { key: `c${i}`, kind: 'coins', coins: pool.coins[1] || 500, rarity: 'common' }
    }
    const list = Array.from({ length: WIN_AT + 6 }, (_, i) => random(i))
    list[WIN_AT] =
      prize.prize === 'item' && prize.item
        ? { key: 'win', kind: 'item', item: prize.item, rarity: prize.item.rarity }
        : prize.prize === 'coins'
          ? { key: 'win', kind: 'coins', coins: prize.coins, rarity: rarityOfCoins(prize.coins, chest.price) }
          : { key: 'win', kind: prize.prize, rarity: 'rare' }
    return list
  }, [prize]) // eslint-disable-line react-hooks/exhaustive-deps

  const prizeRef = useRef<Prize | null>(null)
  prizeRef.current = prize
  const asked = useRef(false)
  useEffect(() => {
    if (asked.current) return
    asked.current = true
    chestSound('shake')
    void (async () => {
      const started = Date.now()
      const { data, error } = open ? await open() : supabase ? await supabase.rpc('open_shop_chest', { p_chest: chest.id }) : { data: null, error: new Error('offline') }
      if (error || !data) {
        toast(t(String(error?.message ?? '').includes('not enough') ? 'shop.errors.not_enough_coins' : 'shop.errors.unknown', { defaultValue: t('errors.generic') }), 'error')
        onClose()
        return
      }
      // Let the shake play out before the lid comes off.
      await new Promise((r) => setTimeout(r, Math.max(0, 800 - (Date.now() - started))))
      chestSound('unlock')
      setPrize(data as Prize)
      setPhase('reel')
      void useProfile.getState().refresh()
      void loadMine()
    })()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Spin the reel onto the prize, slowing like a wheel.
  useEffect(() => {
    if (phase !== 'reel' || tiles.length === 0) return
    const box = document.getElementById('chest-reel')
    const width = box?.clientWidth ?? 360
    const target = -(WIN_AT * TILE - width / 2 + TILE / 2) + (Math.random() - 0.5) * (TILE * 0.5)
    if (reduce) {
      x.set(target)
      setPhase('done')
      return
    }
    let passed = 0
    const controls = animate(x, target, {
      duration: 4.6,
      ease: [0.12, 0.85, 0.18, 1],
      // A tick each time a tile passes the marker, like a wheel's pawl.
      onUpdate: (at) => {
        const tile = Math.floor(-at / TILE)
        if (tile > passed) {
          passed = tile
          chestSound('tick')
        }
      },
      onComplete: () => {
        setPhase('done')
        setRun((n) => n + 1)
        const p = prizeRef.current
        if (p?.prize === 'coins') chestSound('coins')
        chestSound(p && (p.rarity === 'epic' || p.rarity === 'legendary') ? 'epic' : 'win')
        sound('coin')
      },
    })
    return () => controls.stop()
  }, [phase, tiles]) // eslint-disable-line react-hooks/exhaustive-deps

  const win = tiles[WIN_AT]
  const big = prize && (prize.rarity === 'epic' || prize.rarity === 'legendary' || (prize.prize === 'coins' && prize.coins >= chest.price))

  return (
    <Modal open onClose={phase === 'done' ? onClose : () => {}} title={t(`chests.tiers.${chest.tier}`)} wide>
      <div className="relative flex flex-col items-center gap-5 py-2">
        {phase === 'done' && big && <Confetti pieces={70} />}
        {phase === 'shake' && (
          <div className="flex flex-col items-center gap-3 py-6">
            <div className="w-40">
              <ChestArt tier={chest.tier} shaking />
            </div>
            <p className="flex items-center gap-2 text-sm text-muted">
              <Loader2 className="size-4 animate-spin" />
              {t('chests.opening')}
            </p>
          </div>
        )}

        {phase !== 'shake' && (
          <>
            <div className="w-28">
              <ChestArt tier={chest.tier} open />
            </div>
            {/* The reel, with a marker in the middle. */}
            <div id="chest-reel" className="relative w-full overflow-hidden rounded-card border border-line bg-surface py-3">
              <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-[var(--elevated)] to-transparent" />
              <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-[var(--elevated)] to-transparent" />
              <div className="pointer-events-none absolute inset-y-1 left-1/2 z-20 w-0.5 -translate-x-1/2 rounded-full bg-accent shadow-[0_0_12px_var(--accent)]" />
              <motion.div className="flex gap-2 px-1" style={{ x }}>
                {tiles.map((tile, i) => (
                  <div
                    key={tile.key + i}
                    className={cx(
                      'grid h-28 w-26 shrink-0 place-items-center rounded-control border bg-elevated p-2 transition-transform',
                      `rarity-${tile.rarity}`,
                      phase === 'done' && i === WIN_AT && 'scale-105',
                    )}
                    style={{
                      width: TILE - 8,
                      borderColor: 'color-mix(in oklab, var(--rarity) 55%, transparent)',
                      boxShadow: phase === 'done' && i === WIN_AT ? '0 0 0 2px var(--rarity), 0 0 28px -4px var(--rarity)' : 'inset 0 -3px 0 0 color-mix(in oklab, var(--rarity) 70%, transparent)',
                    }}
                  >
                    <TileFace tile={tile} />
                  </div>
                ))}
              </motion.div>
            </div>
          </>
        )}

        {phase === 'done' && prize && win && (
          <motion.div
            className={cx('relative flex flex-col items-center gap-2 text-center', `rarity-${win.rarity}`)}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          >
            <CoinBurst run={prize.prize === 'coins' ? run : 0} count={20} />
            <p className="type-overline" style={{ color: 'var(--rarity)' }}>
              <Sparkles className="mr-1 inline size-3.5" />
              {t(`shop.rarity.${win.rarity}`)}
            </p>
            {prize.prize === 'coins' ? (
              <div className="flex items-center gap-2 font-display text-4xl font-semibold text-coin">
                +<CountUp to={prize.coins} />
                <CoinIcon amount={prize.coins} className="size-9" />
              </div>
            ) : prize.prize === 'item' && prize.item ? (
              <>
                <div className="scale-110">
                  <ItemPreview item={prize.item} name={viewer.name} url={viewer.avatarUrl} equipped={equipped} />
                </div>
                <p className="type-heading">{t(`shop.items.${prize.item.id}`)}</p>
                <p className="type-caption">{t('chests.inInventory')}</p>
              </>
            ) : (
              <p className="type-heading">{prize.prize === 'freeze' ? <><Emoji e="🧊" /> {t('shop.items.streak_freeze')}</> : <><Emoji e="⚡" /> {t('shop.items.double_xp')}</>}</p>
            )}
            <div className="mt-3 flex gap-2">
              <button type="button" className="btn btn-primary" onClick={onClose}>
                {t('chests.done')}
              </button>
            </div>
          </motion.div>
        )}
      </div>
    </Modal>
  )
}

function TileFace({ tile }: { tile: Tile }) {
  const viewer = useViewer()
  const equipped = useEquipped()
  if (tile.kind === 'coins')
    return (
      <span className="flex flex-col items-center gap-1 font-display font-semibold text-coin tabular-nums">
        <CoinIcon amount={tile.coins ?? 0} className="size-8" />
        {(tile.coins !== undefined ? formatNumber(tile.coins) : null)}
      </span>
    )
  if (tile.kind === 'freeze') return <span className="text-4xl"><Emoji e="🧊" /></span>
  if (tile.kind === 'boost') return <span className="text-4xl"><Emoji e="⚡" /></span>
  return (
    <span className="pointer-events-none grid size-full origin-center scale-[0.62] place-items-center">
      <ItemPreview item={tile.item!} name={viewer.name} url={viewer.avatarUrl} equipped={equipped} />
    </span>
  )
}
