import { useTranslation } from 'react-i18next'
import { BadgeCheck, CheckCircle, Crown, Volume2 } from './icons'
import type { ReactNode } from 'react'
import { cx } from '../lib/cx'
import { play, type Pack } from '../lib/sounds'
import type { Equipped, ShopItem } from '../stores/economy'
import type { Theme } from '../stores/settings'
import { Avatar } from './ui'
import { AVATAR_ART } from './avatars/Art'

/** A drawn avatar from the shop (src/components/avatars/Art.tsx), still: no idle animation. */
function ArtAvatar({ art, size }: { art: string; size: number }) {
  const Art = AVATAR_ART[art]
  if (!Art) return null
  return (
    <span className="block shrink-0 overflow-hidden rounded-full" style={{ width: size, height: size }} aria-hidden="true">
      <Art />
    </span>
  )
}

/** An emoji avatar from the shop on its own gradient, with the item's idle animation. */
function EmojiAvatar({ item, size }: { item: ShopItem; size: number }) {
  const { emoji, from = '#8b5cf6', to = '#22d3ee', motion } = item.data
  return (
    <span
      className="grid shrink-0 place-items-center overflow-hidden rounded-full"
      style={{ width: size, height: size, background: `linear-gradient(135deg, ${from}, ${to})` }}
      aria-hidden="true"
    >
      <span className={cx('inline-block leading-none', motion && `avatar-${motion}`)} style={{ fontSize: size * 0.56 }}>
        {emoji}
      </span>
    </span>
  )
}

/** The profile picture with whatever avatar and frame the person has equipped. */
export function UserAvatar({
  name,
  url,
  size = 40,
  avatar,
  frame,
  level,
}: {
  name: string
  url?: string | null
  size?: number
  avatar?: ShopItem
  frame?: ShopItem
  /** Shown as a small round badge at the bottom right (avatars of 28px and up). */
  level?: number
}) {
  const body = avatarBody({ name, url, size, avatar, frame })
  if (level === undefined || size < 28) return body
  const badge = Math.max(16, Math.round(size * 0.4))
  return (
    <span className="relative inline-block shrink-0" style={{ width: size, height: size }}>
      {body}
      <span
        className={cx('level-badge absolute grid place-items-center rounded-full font-display font-bold text-white tabular-nums ring-2 ring-[var(--bg)]', levelTone(level))}
        style={{ width: badge, height: badge, right: -badge * 0.18, bottom: -badge * 0.14, fontSize: Math.max(9, badge * 0.52) }}
        aria-label={`Level ${level}`}
      >
        {level}
      </span>
    </span>
  )
}

/** The badge warms up with the level: violet, blue, gold, then a glowing fire. */
export function levelTone(level: number): string {
  if (level >= 30) return 'bg-gradient-to-br from-fire to-coin shadow-[0_0_10px_var(--fire)]'
  if (level >= 15) return 'bg-gradient-to-br from-coin to-fire/80 shadow-[0_0_8px_color-mix(in_oklab,var(--coin)_60%,transparent)]'
  if (level >= 6) return 'bg-gradient-to-br from-accent-2 to-accent'
  return 'bg-gradient-to-br from-accent to-accent/70'
}

function avatarBody({ name, url, size, avatar, frame }: { name: string; url?: string | null; size: number; avatar?: ShopItem; frame?: ShopItem }) {
  const ring = frame?.data.style ? Math.max(2, Math.round(size * 0.055)) : 0
  const inner = size - ring * 2
  const picture = avatar?.data.art && AVATAR_ART[avatar.data.art] ? (
    <ArtAvatar art={avatar.data.art} size={inner} />
  ) : avatar?.data.emoji ? (
    <EmojiAvatar item={avatar} size={inner} />
  ) : (
    <Avatar name={name} url={url} size={inner} />
  )
  if (!ring) return picture
  return (
    <span className={cx('frame shrink-0', `frame-${frame!.data.style}`)} style={{ width: size, height: size, padding: ring }}>
      {picture}
    </span>
  )
}

export function Banner({ banner, className, children }: { banner?: ShopItem; className?: string; children?: ReactNode }) {
  return <div className={cx(`banner-${banner?.data.style ?? 'default'}`, className)}>{children}</div>
}

/** A name in the equipped colour; "gradient" is an animated rainbow. */
export function DisplayName({ name, color, className }: { name: string; color?: ShopItem; className?: string }) {
  const value = color?.data.color
  if (value === 'gradient') return <span className={cx('name-gradient', className)}>{name}</span>
  return (
    <span className={className} style={value ? { color: value } : undefined}>
      {name}
    </span>
  )
}

/** The blue check on accounts the owner verified. */
/** What a verified person may show instead of the blue check (profiles.verified_badge). */
export const VERIFIED_BADGES = ['check', 'check-gold', 'check-green', 'check-pink', 'seal', 'star', 'crown', 'gem', 'fire', 'sparkles'] as const
export type VerifiedBadgeKind = (typeof VERIFIED_BADGES)[number]

const CHECK_COLORS: Partial<Record<VerifiedBadgeKind, string>> = {
  check: '#1d9bf0',
  'check-gold': '#f5b301',
  'check-green': '#22c55e',
  'check-pink': '#ec4899',
}
const BADGE_EMOJI: Partial<Record<VerifiedBadgeKind, string>> = { star: '⭐', crown: '👑', gem: '💎', fire: '🔥', sparkles: '✨' }

export function VerifiedBadge({ className, badge }: { className?: string; badge?: string | null }) {
  const { t } = useTranslation()
  const kind = (VERIFIED_BADGES as readonly string[]).includes(badge ?? '') ? (badge as VerifiedBadgeKind) : 'check'
  const emoji = BADGE_EMOJI[kind]
  return (
    <span className={cx('inline-flex shrink-0 items-center', className)} title={t('profile.verified')} role="img" aria-label={t('profile.verified')}>
      {emoji ? (
        <span className="text-[1em] leading-none" aria-hidden="true">
          {emoji}
        </span>
      ) : kind === 'seal' ? (
        <CheckCircle weight="fill" className="size-[1.15em] text-accent" />
      ) : (
        <BadgeCheck weight="fill" className="size-[1.15em]" style={{ color: CHECK_COLORS[kind] }} />
      )}
    </span>
  )
}

export function TitleBadge({ title }: { title?: ShopItem }) {
  const { t } = useTranslation()
  if (!title) return null
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold', `rarity-${title.rarity}`)}
      style={{ borderColor: 'color-mix(in oklab, var(--rarity) 40%, transparent)', color: 'var(--rarity)', background: 'color-mix(in oklab, var(--rarity) 12%, transparent)' }}
    >
      <Crown className="size-3" strokeWidth={2.4} />
      {t(`shop.items.${title.id}`)}
    </span>
  )
}

/** A tiny mock screen drawn with the given theme's own colours. */
/**
 * A small picture of the app in a theme: sidebar, top bar with stats, a lesson card with its ring
 * and button, and two tiles. Everything takes the theme's own colours.
 */
export function ThemePreview({ theme, className }: { theme: Theme; className?: string }) {
  return (
    <div data-theme={theme} className={cx('relative isolate flex overflow-hidden bg-bg text-fg', className)} aria-hidden="true">
      <div className="flex w-[22%] shrink-0 flex-col gap-1.5 border-r border-line bg-surface p-1.5">
        <div className="size-3 rounded-[4px] bg-accent" />
        <div className="mt-1 h-1.5 w-full rounded-full bg-accent/40" />
        <div className="h-1.5 w-4/5 rounded-full bg-muted/40" />
        <div className="h-1.5 w-3/5 rounded-full bg-muted/40" />
        <div className="h-1.5 w-4/5 rounded-full bg-muted/40" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-1.5">
        <div className="flex items-center gap-1">
          <div className="h-1.5 w-1/3 rounded-full bg-fg/80" />
          <div className="ml-auto flex h-2.5 w-5 items-center gap-0.5 rounded-full border border-line bg-surface px-0.5">
            <div className="size-1.5 rounded-full bg-fire" />
            <div className="h-0.5 flex-1 rounded-full bg-muted/60" />
          </div>
          <div className="flex h-2.5 w-5 items-center gap-0.5 rounded-full border border-line bg-surface px-0.5">
            <div className="size-1.5 rounded-full bg-coin" />
            <div className="h-0.5 flex-1 rounded-full bg-muted/60" />
          </div>
          <div className="size-2.5 rounded-full bg-accent" />
        </div>
        <div className="glass flex flex-1 items-center gap-1.5 rounded-[calc(var(--radius-md)*0.6)] p-1.5">
          <div className="grid size-7 shrink-0 place-items-center rounded-full" style={{ background: 'conic-gradient(var(--accent) 0 65%, color-mix(in oklab, var(--line) 80%, transparent) 0)' }}>
            <div className="size-5 rounded-full bg-elevated" />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="h-1.5 w-3/4 rounded-full bg-fg/80" />
            <div className="h-1 w-full rounded-full bg-muted/50" />
            <div className="mt-0.5 h-2.5 w-1/2 rounded-full bg-accent" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <div className="glass h-4 rounded-[calc(var(--radius-md)*0.5)] p-1"><div className="h-1 w-2/3 rounded-full bg-success" /></div>
          <div className="glass h-4 rounded-[calc(var(--radius-md)*0.5)] p-1"><div className="h-1 w-1/2 rounded-full bg-xp" /></div>
        </div>
      </div>
    </div>
  )
}

const BOOST_ICONS: Record<string, string> = { streak_freeze: '🧊', double_xp: '⚡' }

/** What a shop item looks like on its own, as drawn on the item's card. */
export function ItemPreview({ item, name, url, equipped }: { item: ShopItem; name: string; url?: string | null; equipped: Equipped }) {
  const { t } = useTranslation()
  switch (item.kind) {
    case 'avatar':
      return <UserAvatar name={name} size={76} avatar={item} frame={equipped.frame} />
    case 'frame':
      return <UserAvatar name={name} url={url} size={76} avatar={equipped.avatar} frame={item} />
    case 'banner':
      return <Banner banner={item} className="absolute inset-0" />
    case 'theme':
      return <ThemePreview theme={item.data.theme as Theme} className="absolute inset-0" />
    case 'title':
      return <TitleBadge title={item} />
    case 'card_back':
      return (
        <div className={cx('glass grid h-20 w-32 place-items-center rounded-control font-display font-semibold', `card-back-${item.data.style}`)}>
          Hello
        </div>
      )
    case 'sound':
      return (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation()
            const pack = item.data.pack as Pack
            play('correct', pack)
            setTimeout(() => play('level', pack), 450)
          }}
          className="bg-gradient-accent pointer-events-auto relative grid size-16 place-items-center rounded-full text-on-accent shadow-[var(--shadow-accent)] transition-transform hover:scale-105"
          aria-label={t('shop.listen')}
        >
          <Volume2 className="size-7" />
        </button>
      )
    case 'name_color':
      return <DisplayName name={name} color={item} className="font-display text-2xl font-semibold" />
    case 'boost':
      return <span className="text-5xl drop-shadow-[0_6px_18px_rgb(0_0_0/0.35)]">{BOOST_ICONS[item.id] ?? '✨'}</span>
  }
}
