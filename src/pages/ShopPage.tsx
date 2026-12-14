import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { DicePreview, type DiceSkin } from '../components/board/Dice3D'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Check, ChevronRight, Coins, Eye, HelpCircle, Lock, Sparkles } from '../components/icons'
import { Banner, DisplayName, ItemPreview, TitleBadge, UserAvatar } from '../components/cosmetics'
import { BadgeButton } from '../components/BadgePicker'
import { ShopChests } from '../components/chests/ShopChests'
import { Modal } from '../components/Modal'
import { Card, Reveal } from '../components/ui'
import { useSound } from '../lib/cosmetics'
import { cx } from '../lib/cx'
import { useViewer } from '../lib/viewer'
import { EconomyError, useEconomy, useEquipped, type Equipped, type ItemKind, type ShopItem } from '../stores/economy'
import { useProfile, type Slot } from '../stores/profile'
import { useSettings, type Theme } from '../stores/settings'
import { toast } from '../stores/toast'
import { CoinIcon } from '../components/CoinIcon'
import { supabase } from '../lib/supabase'
import { formatNumber } from '../components/charts'

/** Today's offer for this person: the item and its discount (the server charges the same). */
type Offer = { item: string; pct: number }
const OfferContext = createContext<Offer | null>(null)

/** An item's price today: with the offer's discount when it's the offer. */
function useOfferPrice(item: ShopItem | null): { price: number; was?: number; pct?: number } {
  const offer = useContext(OfferContext)
  if (!item) return { price: 0 }
  if (offer?.item !== item.id) return { price: item.price }
  return { price: Math.round((item.price * (100 - offer.pct)) / 100), was: item.price, pct: offer.pct }
}

// Avatars left the shop (supabase/migrations/20261128100000_shop_refresh.sql).
const KINDS: ItemKind[] = ['frame', 'banner', 'theme', 'title', 'name_color', 'card_back', 'dice', 'sound', 'boost']
type Filter = 'all' | 'owned' | ItemKind
const RARITY_ORDER = ['common', 'rare', 'epic', 'legendary']

const SLOT_OF: Partial<Record<ItemKind, keyof Equipped>> = {
  avatar: 'avatar',
  frame: 'frame',
  banner: 'banner',
  title: 'title',
  card_back: 'cardBack',
  dice: 'dice',
  sound: 'sound',
  name_color: 'nameColor',
}

/** What the main button on an item does right now. */
type Action =
  | { type: 'guest' }
  | { type: 'locked'; achievement: string }
  | { type: 'claim' }
  | { type: 'buy'; affordable: boolean }
  | { type: 'equip' }
  | { type: 'unequip' }
  | { type: 'apply' }
  | { type: 'active' }

export function ShopPage() {
  const { t } = useTranslation()
  const viewer = useViewer()
  const navigate = useNavigate()
  const sound = useSound()
  const equipped = useEquipped()
  const profileEquipped = useProfile((s) => s.profile?.equipped)
  const { items, inventory, unlocked, catalogLoaded, buy, equip, startBoost } = useEconomy()
  const theme = useSettings((s) => s.theme)
  const setTheme = useSettings((s) => s.setTheme)

  const [filter, setFilter] = useState<Filter>('all')
  const [busy, setBusy] = useState<string | null>(null)
  const [trying, setTrying] = useState<ShopItem | null>(null)
  const [offer, setOffer] = useState<Offer | null>(null)
  useEffect(() => {
    if (viewer.isGuest || !supabase) return
    void supabase.rpc('shop_offer').then(({ data }) => {
      if (data && typeof data === 'object') setOffer(data as Offer)
    })
  }, [viewer.isGuest])

  // In every section: common first, then rare, epic, legendary (cheaper first within each).
  const sorted = useMemo(() => [...items].sort((a, b) => RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity) || a.price - b.price || a.sort - b.sort), [items])
  const visible = useMemo(
    () =>
      sorted.filter((item) =>
        filter === 'all' ? true : filter === 'owned' ? (inventory.get(item.id) ?? 0) > 0 : item.kind === filter,
      ),
    [sorted, inventory, filter],
  )

  function actionFor(item: ShopItem): Action {
    if (viewer.isGuest) return { type: 'guest' }
    if (!item.consumable && inventory.has(item.id)) {
      if (item.kind === 'theme') return theme === item.data.theme ? { type: 'active' } : { type: 'apply' }
      return profileEquipped?.[item.kind as Slot] === item.id ? { type: 'unequip' } : { type: 'equip' }
    }
    if (item.requires_achievement && !unlocked.has(item.requires_achievement)) {
      return { type: 'locked', achievement: item.requires_achievement }
    }
    if (item.price === 0) return { type: 'claim' }
    const price = offer?.item === item.id ? Math.round((item.price * (100 - offer.pct)) / 100) : item.price
    return { type: 'buy', affordable: viewer.coins >= price }
  }

  async function run(item: ShopItem, action: Action) {
    if (action.type === 'guest') return navigate('/welcome?mode=signup')
    if (action.type === 'locked' || action.type === 'active') return
    const name = t(`shop.items.${item.id}`)
    setBusy(item.id)
    try {
      if (action.type === 'buy' || action.type === 'claim') {
        await buy(item.id)
        sound('coin')
        // A new look goes on straight away; boosts wait in the inventory.
        if (item.kind === 'theme') setTheme(item.data.theme as Theme)
        else if (SLOT_OF[item.kind]) await equip(item.kind as Slot, item.id)
        toast(t(item.consumable ? 'shop.bought' : 'shop.boughtAndOn', { name }), 'reward', '🛍️')
      } else if (action.type === 'apply') {
        setTheme(item.data.theme as Theme)
      } else if (action.type === 'equip') {
        await equip(item.kind as Slot, item.id)
      } else if (action.type === 'unequip') {
        await equip(item.kind as Slot, null)
      }
    } catch (error) {
      const code = error instanceof EconomyError ? error.code : 'unknown'
      toast(t(`shop.errors.${code}`, { defaultValue: t('shop.errors.unknown') }), 'error')
    } finally {
      setBusy(null)
    }
  }

  async function boost() {
    setBusy('double_xp')
    try {
      await startBoost()
      sound('level')
      toast(t('shop.boostStarted'), 'reward', '⚡')
    } catch {
      toast(t('shop.errors.no_boost_left'), 'error')
    } finally {
      setBusy(null)
    }
  }

  const filters: Filter[] = ['all', ...(viewer.isGuest ? [] : (['owned'] as const)), ...KINDS]

  // The kinds in the shop's order, each with its items.
  const shelves = useMemo(() => {
    const order = [...new Set(items.map((item) => item.kind))].sort((a, b) => (KINDS.indexOf(a) + 100) % 100 - (KINDS.indexOf(b) + 100) % 100)
    return order.map((kind) => [kind, sorted.filter((item) => item.kind === kind)] as const)
  }, [items, sorted])

  // Today's offer: one rare-or-better thing not yet owned, the same all day.
  // Today's offer: the server picks it for each person (rare or better, not yet theirs) with a
  // discount of their own; guests see one picked by the day, without a discount.
  const featured = useMemo(() => {
    if (offer) return items.find((item) => item.id === offer.item) ?? null
    if (!viewer.isGuest) return null
    const pool = items.filter((item) => !item.consumable && item.price > 0 && !item.requires_achievement && item.rarity !== 'common')
    return pool.length ? pool[Math.floor(Date.now() / 86_400_000) % pool.length]! : null
  }, [items, offer, viewer.isGuest])

  const card = (item: ShopItem) => (
    <ItemCard
      item={item}
      action={actionFor(item)}
      quantity={item.consumable ? (inventory.get(item.id) ?? 0) : undefined}
      busy={busy === item.id}
      equipped={equipped}
      onTry={() => setTrying(item)}
      onAction={(action) => void run(item, action)}
      onBoost={item.id === 'double_xp' && (inventory.get(item.id) ?? 0) > 0 ? () => void boost() : undefined}
    />
  )

  return (
    <OfferContext.Provider value={offer}>
    <div className="flex flex-col gap-6">
      <Reveal>
        {/* The shop's front: a warm glow of coins and the accent, the name and the purse. */}
        <section
          className="relative z-10 rounded-card border border-line p-5 sm:p-7"
          style={{
            background:
              'radial-gradient(120% 90% at 100% 0%, color-mix(in oklab, var(--coin) 22%, transparent), transparent 55%), radial-gradient(90% 90% at 0% 100%, color-mix(in oklab, var(--accent) 24%, transparent), transparent 60%), var(--surface)',
          }}
        >
          {/* The big coin is clipped to the card; the help popover below is not. */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-card">
            <div className="absolute -top-6 -right-4 rotate-12 opacity-20 sm:right-8">
              <CoinIcon amount={9999} className="size-20 text-coin" />
            </div>
          </div>
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="type-overline text-coin">{t('shop.kicker')}</p>
              <h2 className="mt-1 font-display text-3xl font-semibold tracking-tight sm:text-4xl">{t('shop.title')}</h2>
              <p className="mt-2 max-w-lg text-sm text-muted sm:text-base">{t('shop.subtitle')}</p>
            </div>
            <div className="relative flex items-center gap-3 self-start rounded-full border border-coin/30 bg-bg/60 py-2 pr-2 pl-3 backdrop-blur sm:self-auto">
              <CoinIcon amount={viewer.coins} className="size-7 text-coin" />
              <div className="leading-tight">
                <div className="font-display text-xl font-semibold tabular-nums">{formatNumber(viewer.coins)}</div>
                <div className="text-[0.7rem] whitespace-nowrap text-muted">{t('shop.balance')}</div>
              </div>
              <EarnHelp />
            </div>
          </div>
        </section>
      </Reveal>

      {featured && (
        <Reveal delay={0.03}>
          <Featured item={featured} action={actionFor(featured)} busy={busy === featured.id} equipped={equipped} onTry={() => setTrying(featured)} onAction={(action) => void run(featured, action)} />
        </Reveal>
      )}

      {!viewer.isGuest && (
        <Reveal delay={0.04}>
          <ShopChests />
        </Reveal>
      )}

      {/* Not in a Reveal: its own box would be as tall as the bar, leaving it nowhere to stick. */}
      <div className="sticky top-16 z-20 -mx-4 flex gap-2 overflow-x-auto border-b border-line/50 bg-bg/80 px-4 py-2 backdrop-blur-xl sm:mx-0 sm:rounded-full sm:border sm:px-2 [scrollbar-width:none]" role="tablist">
        {filters.map((value) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={filter === value}
            onClick={() => setFilter(value)}
            className={cx(
              'shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors',
              filter === value ? 'bg-fg text-bg' : 'text-muted hover:bg-surface hover:text-fg',
            )}
          >
            {t(`shop.kinds.${value}`)}
          </button>
        ))}
      </div>

      {!catalogLoaded ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="h-60 animate-pulse rounded-card bg-surface" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <Card className="py-12 text-center text-muted">{t('shop.empty')}</Card>
      ) : (
        <Reveal delay={0.08}>
          <div id="shop-list" className="scroll-mt-32" />
          {/* One fade for the whole list: animating every card separately made the shop slow to open.
              Everything at once comes in shelves, one per kind (a row to swipe on a phone). */}
          {filter === 'all' ? (
            <div className="flex flex-col gap-8">
              {shelves.map(([kind, list]) => (
                <section key={kind} className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-display text-xl font-semibold">
                      {t(`shop.kinds.${kind}`)} <span className="text-sm font-normal text-subtle tabular-nums">{list.length}</span>
                    </h3>
                    <button
                      type="button"
                      className="group inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface py-1.5 pr-2 pl-3.5 text-sm font-semibold transition-colors hover:border-accent/60 hover:bg-accent/10"
                      onClick={() => {
                        setFilter(kind)
                        // To where the list starts (under the filters), not the top of the page.
                        requestAnimationFrame(() => document.getElementById('shop-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
                      }}
                    >
                      {t('shop.seeAll')}
                      <span className="grid size-6 place-items-center rounded-full bg-accent text-on-accent transition-transform group-hover:translate-x-0.5">
                        <ChevronRight className="size-3.5" strokeWidth={2.6} />
                      </span>
                    </button>
                  </div>
                  <ul className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:snap-none sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-4">
                    {list.slice(0, 8).map((item) => (
                      <li key={item.id} className="w-[44%] shrink-0 snap-start sm:w-auto">
                        {card(item)}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {visible.map((item) => (
              <li key={item.id}>
                <ItemCard
                  item={item}
                  action={actionFor(item)}
                  quantity={item.consumable ? (inventory.get(item.id) ?? 0) : undefined}
                  busy={busy === item.id}
                  equipped={equipped}
                  onTry={() => setTrying(item)}
                  onAction={(action) => void run(item, action)}
                  onBoost={item.id === 'double_xp' && (inventory.get(item.id) ?? 0) > 0 ? () => void boost() : undefined}
                />
              </li>
            ))}
          </ul>
          )}
        </Reveal>
      )}

      <TryOn
        item={trying}
        equipped={equipped}
        action={trying ? actionFor(trying) : null}
        busy={busy === trying?.id}
        onClose={() => setTrying(null)}
        onAction={(action) => trying && void run(trying, action)}
      />
    </div>
    </OfferContext.Provider>
  )
}

function ItemCard({
  item,
  action,
  quantity,
  busy,
  equipped,
  onTry,
  onAction,
  onBoost,
}: {
  item: ShopItem
  action: Action
  quantity?: number
  busy: boolean
  equipped: Equipped
  onTry: () => void
  onAction: (action: Action) => void
  onBoost?: () => void
}) {
  const { t } = useTranslation()
  const viewer = useViewer()
  const owned = ['equip', 'unequip', 'apply', 'active'].includes(action.type)
  const offerPrice = useOfferPrice(item)

  return (
    <Card
      padding="p-0"
      className={cx('group flex h-full flex-col overflow-hidden transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-0.5', `rarity-${item.rarity}`)}
      style={item.rarity === 'epic' || item.rarity === 'legendary' ? { borderColor: 'color-mix(in oklab, var(--rarity) 45%, transparent)', boxShadow: '0 0 24px -8px var(--rarity)' } : undefined}
    >
      {/* The whole preview opens the try-on; the preview itself lets clicks through, except the sound button. */}
      <div
        className="relative grid h-32 place-items-center overflow-hidden sm:h-40"
        style={{
          background:
            'radial-gradient(circle at 50% 120%, color-mix(in oklab, var(--rarity) 38%, transparent), transparent 70%), radial-gradient(color-mix(in oklab, var(--rarity) 18%, transparent) 1px, transparent 1px) 0 0 / 14px 14px',
        }}
      >
        <button
          type="button"
          onClick={onTry}
          aria-label={t('shop.tryOn', { name: t(`shop.items.${item.id}`) })}
          className="absolute inset-0 cursor-zoom-in"
        />
        <div className="pointer-events-none contents [&>*:first-child]:transition-transform [&>*:first-child]:duration-300 group-hover:[&>*:first-child]:scale-105">
          <ItemPreview item={item} name={viewer.name} url={viewer.avatarUrl} equipped={equipped} />
          <span
            className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.65rem] font-bold tracking-wide uppercase backdrop-blur"
            style={{ color: 'var(--rarity)', background: 'color-mix(in oklab, var(--bg) 75%, transparent)' }}
          >
            <span className="size-1.5 rounded-full" style={{ background: 'var(--rarity)' }} />
            {t(`shop.rarity.${item.rarity}`)}
          </span>
          {owned && (
            <span className="absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-success text-bg">
              <Check className="size-3.5" strokeWidth={3.5} />
            </span>
          )}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-3.5 sm:p-4">
        <div className="min-w-0">
          <div className="line-clamp-2 leading-snug font-semibold">{t(`shop.items.${item.id}`)}</div>
          <div className="truncate text-xs text-muted">
            {quantity !== undefined ? t('shop.inStock', { count: quantity }) : t(`shop.kinds.${item.kind}`)}
          </div>
        </div>
        <div className="mt-auto flex flex-col gap-2">
          <ActionButton action={action} {...offerPrice} busy={busy} onClick={() => onAction(action)} />
          {onBoost && (
            <button type="button" className="btn btn-secondary h-9 text-sm" disabled={busy} onClick={onBoost}>
              <Sparkles className="size-4 text-xp" />
              {t('shop.useBoost')}
            </button>
          )}
        </div>
      </div>
    </Card>
  )
}

function ActionButton({ action, price, was, busy, onClick }: { action: Action; price: number; was?: number; pct?: number; busy: boolean; onClick: () => void }) {
  const { t } = useTranslation()
  const achievement = action.type === 'locked' ? t(`achievements.items.${action.achievement}.title`) : ''

  const base = 'btn h-9 w-full px-3 text-sm'
  switch (action.type) {
    case 'guest':
      // The price is shown to guests too; the button leads to signing up.
      return (
        <button type="button" className={cx(base, 'btn-secondary')} onClick={onClick} title={t('shop.signIn')}>
          {price > 0 && (
            <>
              <Coins className="size-4 text-coin" strokeWidth={2.4} />
              <span className="tabular-nums">{formatNumber(price)}</span>
              <span className="text-subtle">·</span>
            </>
          )}
          {t('guestGate.signIn')}
        </button>
      )
    case 'locked':
      return (
        <span className="btn min-h-9 w-full cursor-default border border-dashed border-line px-3 py-1.5 text-sm text-subtle" title={t('shop.lockedHint', { achievement })}>
          <Lock className="size-3.5 shrink-0" />
          <span className="line-clamp-2 leading-tight whitespace-normal">{achievement}</span>
        </span>
      )
    case 'claim':
      return <button type="button" className={cx(base, 'btn-primary')} disabled={busy} onClick={onClick}>{t('shop.claim')}</button>
    case 'buy':
      return (
        <button type="button" className={cx(base, 'btn-primary')} disabled={busy || !action.affordable} onClick={onClick} title={action.affordable ? undefined : t('shop.errors.not_enough_coins')}>
          <Coins className="size-4" strokeWidth={2.4} />
          {was !== undefined && <span className="text-xs tabular-nums line-through opacity-70">{formatNumber(was)}</span>}
          <span className="tabular-nums">{formatNumber(price)}</span>
        </button>
      )
    case 'equip':
      return <button type="button" className={cx(base, 'btn-secondary')} disabled={busy} onClick={onClick}>{t('shop.equip')}</button>
    case 'unequip':
      return <button type="button" className={cx(base, 'btn-ghost border border-success/40 text-success')} disabled={busy} onClick={onClick}><Check className="size-4" />{t('shop.equipped')}</button>
    case 'apply':
      return <button type="button" className={cx(base, 'btn-secondary')} disabled={busy} onClick={onClick}>{t('shop.apply')}</button>
    case 'active':
      return <span className={cx(base, 'cursor-default border border-success/40 text-success')}><Check className="size-4" />{t('shop.active')}</span>
  }
}

/** A profile card with the item put on, before buying it. */
function TryOn({
  item,
  equipped,
  action,
  busy,
  onClose,
  onAction,
}: {
  item: ShopItem | null
  equipped: Equipped
  action: Action | null
  busy: boolean
  onClose: () => void
  onAction: (action: Action) => void
}) {
  const { t } = useTranslation()
  const viewer = useViewer()
  const navigate = useNavigate()
  const look: Equipped = { ...equipped }
  const tryPrice = useOfferPrice(item)
  const slot = item ? SLOT_OF[item.kind] : undefined
  if (item && slot) look[slot] = item

  return (
    <Modal
      open={item !== null}
      onClose={onClose}
      title={item ? t(`shop.items.${item.id}`) : ''}
      footer={
        item && action ? (
          <>
            <button type="button" className="btn btn-ghost" onClick={onClose}>{t('common.close')}</button>
            <div className="w-44"><ActionButton action={action} {...tryPrice} busy={busy} onClick={() => onAction(action)} /></div>
          </>
        ) : null
      }
    >
      {item && (
        <div className="flex flex-col gap-4">
          {/* Dice show on a table, not on the profile card. */}
          {item.kind !== 'dice' && (
          <div data-theme={item.kind === 'theme' ? item.data.theme : undefined} className="overflow-hidden rounded-card bg-bg">
            <div className="glass overflow-hidden rounded-card">
              <Banner banner={look.banner} className="h-32 sm:h-36" />
              {/* The avatar sits on the banner's lower edge; the name and title below, on the card. */}
              <div className="relative z-10 -mt-12 flex flex-col gap-2 px-4 pb-4">
                <span className="w-fit rounded-full bg-elevated p-1 shadow-[0_8px_24px_rgb(0_0_0/0.45)]">
                  <UserAvatar name={viewer.name} url={viewer.avatarUrl} size={84} avatar={look.avatar} frame={look.frame} />
                </span>
                <div className="min-w-0">
                  <span className="flex min-w-0 items-center gap-1">
                    <DisplayName name={viewer.name} color={look.nameColor} className="truncate font-display text-lg font-semibold" />
                    {viewer.verified && <BadgeButton current={viewer.badge} />}
                  </span>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
                    <TitleBadge title={look.title} />
                    <span>{t('common.level', { level: viewer.level })}</span>
                  </div>
                </div>
              </div>
              {(item.kind === 'card_back' || item.kind === 'theme') && (
                <div className={cx('mx-4 mb-4 grid h-28 place-items-center rounded-control border border-line', item.kind === 'card_back' && `card-back-${item.data.style}`)}>
                  <div className="text-center">
                    <div className="font-display text-2xl font-semibold">serendipity</div>
                    <div className="text-sm text-muted">{t('shop.sampleTranslation')}</div>
                  </div>
                </div>
              )}
            </div>
          </div>
          )}
          {item.kind === 'dice' && <DicePreview skin={(item.data.style as DiceSkin) ?? 'ivory'} rollable label={t('shop.throwDice')} />}
          {(item.kind === 'sound' || item.kind === 'boost') && (
            <div className="grid place-items-center py-2">
              <ItemPreview item={item} name={viewer.name} url={viewer.avatarUrl} equipped={equipped} />
            </div>
          )}
          {item.kind === 'name_color' && (
            // The name where others see it: in the chat and in a leaderboard.
            <div className="flex flex-col gap-2 rounded-card border border-line bg-surface p-3">
              <div className="flex items-start gap-2.5">
                <UserAvatar name={viewer.name} url={viewer.avatarUrl} size={32} avatar={look.avatar} frame={look.frame} />
                <div className="min-w-0">
                  <DisplayName name={viewer.name} color={look.nameColor} className="text-sm font-semibold" />
                  <p className="text-sm text-muted">{t('shop.previewMessage')}</p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 rounded-control bg-accent/8 px-2.5 py-2">
                <span className="w-5 text-center font-display text-sm font-semibold text-coin">1</span>
                <UserAvatar name={viewer.name} url={viewer.avatarUrl} size={24} avatar={look.avatar} frame={look.frame} />
                <DisplayName name={viewer.name} color={look.nameColor} className="min-w-0 flex-1 truncate text-sm font-semibold" />
                <span className="text-sm font-semibold tabular-nums">1 240 XP</span>
              </div>
            </div>
          )}
          {slot && slot !== 'cardBack' && slot !== 'sound' && slot !== 'dice' && (
            <button type="button" className="btn btn-secondary self-start" onClick={() => navigate(`/profile?preview=${item.id}`)}>
              <Eye className="size-4" />
              {t('shop.previewOnProfile')}
            </button>
          )}
          <p className="text-sm text-muted">{t(`shop.describe.${item.kind}`)}</p>
        </div>
      )}
    </Modal>
  )
}

/** How Coins are earned: behind a "?" on the balance, shown on hover or a tap. */
function EarnHelp() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (event: MouseEvent | TouchEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false)
    window.addEventListener('mousedown', close)
    window.addEventListener('touchstart', close)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', close)
      window.removeEventListener('touchstart', close)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])
  return (
    <div ref={box} className="ml-2 sm:relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={t('shop.howToEarn')}
        title={t('shop.howToEarn')}
        className="grid size-8 place-items-center rounded-full border border-coin/40 text-coin transition-colors hover:bg-coin/15"
      >
        <HelpCircle className="size-4.5" />
      </button>
      {open && (
        <div role="tooltip" className="absolute top-full left-0 z-30 mt-2 w-72 max-w-[calc(100vw-2.5rem)] sm:right-0 sm:left-auto rounded-card border border-line bg-elevated p-3 shadow-[var(--shadow-card)]">
          <p className="mb-2 text-sm font-semibold">{t('shop.howToEarn')}</p>
          <ul className="flex flex-col gap-1.5 text-sm text-muted">
            {(t('shop.earn', { returnObjects: true }) as string[]).map((line) => (
              <li key={line} className="flex gap-2">
                <Coins className="mt-0.5 size-3.5 shrink-0 text-coin" />
                {line}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

/** Today's offer: one item shown large, with its rarity's glow, to try on or buy. */
function Featured({ item, action, busy, equipped, onTry, onAction }: { item: ShopItem; action: Action; busy: boolean; equipped: Equipped; onTry: () => void; onAction: (action: Action) => void }) {
  const { t } = useTranslation()
  const viewer = useViewer()
  const featuredPrice = useOfferPrice(item)
  const onSale = featuredPrice.pct !== undefined && action.type === 'buy'
  return (
    <section
      className={cx('relative flex items-center gap-4 overflow-hidden rounded-card border p-4 sm:gap-6 sm:p-5', `rarity-${item.rarity}`)}
      style={{
        borderColor: 'color-mix(in oklab, var(--rarity) 45%, transparent)',
        background: 'radial-gradient(80% 120% at 0% 50%, color-mix(in oklab, var(--rarity) 28%, transparent), transparent 70%), var(--surface)',
      }}
    >
      <button type="button" onClick={onTry} aria-label={t('shop.tryOn', { name: t(`shop.items.${item.id}`) })} className="relative size-24 shrink-0 cursor-zoom-in sm:size-32">
        <span className="pointer-events-none grid size-full place-items-center overflow-hidden rounded-control bg-bg/50">
        <span className="scale-90 sm:scale-110">
          {item.kind === 'name_color' ? (
            // A name in the colour, small enough to fit the square whatever its length.
            <DisplayName name={viewer.name} color={item} className="block max-w-[5.5rem] text-center font-display text-base leading-tight font-semibold break-all sm:max-w-[6.5rem]" />
          ) : (
            <ItemPreview item={item} name={viewer.name} url={viewer.avatarUrl} equipped={equipped} />
          )}
        </span>
        </span>
        {onSale && (
          <span className="absolute -top-1 -left-1 rotate-[-10deg] rounded-full bg-danger px-2 py-0.5 text-sm font-bold text-white shadow-lg tabular-nums">−{featuredPrice.pct}%</span>
        )}
      </button>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide uppercase" style={{ color: 'var(--rarity)' }}>
          <Sparkles className="size-3.5" />
          {t('shop.featured')} · {t(`shop.rarity.${item.rarity}`)}
        </p>
        <h3 className="font-display text-xl leading-tight font-semibold sm:text-2xl">{t(`shop.items.${item.id}`)}</h3>
        <p className="text-xs text-muted">{t(`shop.kinds.${item.kind}`)}</p>
        <div className="flex flex-wrap gap-2">
          <div className="w-36">
            <ActionButton action={action} {...featuredPrice} busy={busy} onClick={() => onAction(action)} />
          </div>
          <button type="button" className="btn btn-ghost h-9 px-3 text-sm" onClick={onTry}>
            <Eye className="size-4" />
            {t('shop.try')}
          </button>
        </div>
      </div>
    </section>
  )
}
