import { useTranslation } from 'react-i18next'
import { DicePreview, type DiceSkin } from './board/Dice3D'
import { BadgeCheck, CheckCircle, Crown, Volume2 } from './icons'
import type { ReactNode } from 'react'
import { cx } from '../lib/cx'
import { play, type Pack } from '../lib/sounds'
import type { Equipped, ShopItem } from '../stores/economy'
import type { Theme } from '../stores/settings'
import { Avatar } from './ui'
import { AVATAR_ART } from './avatars/Art'
import { BannerArt, hasBannerArt } from './BannerArt'
import { Emoji } from './Emoji'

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

/** Emoji avatars of animals we have drawn show the drawing (src/components/avatars/Art.tsx). */
const EMOJI_ART: Record<string, string> = { '🦊': 'fox', '🐱': 'cat', '🐼': 'panda', '🐧': 'penguin', '🦉': 'owl', '🐙': 'octopus', '🤖': 'robot', '🐲': 'dragon' }

/** An emoji avatar from the shop on its own gradient, with the item's idle animation. */
function EmojiAvatar({ item, size }: { item: ShopItem; size: number }) {
  const { emoji, from = '#8b5cf6', to = '#22d3ee', motion } = item.data
  return (
    <span
      className="grid shrink-0 place-items-center overflow-hidden rounded-full"
      style={{ width: size, height: size, background: `linear-gradient(135deg, ${from}, ${to})` }}
      aria-hidden="true"
    >
      <span className={cx('inline-block leading-none text-white', motion && `avatar-${motion}`)} style={{ fontSize: size * 0.56 }}>
        <Emoji e={emoji} plain />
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
  // A soft tinted tag at the top right, with a tiny "lv", so it reads as a level and not as a count
  // of unread messages (those are solid round badges).
  const height = Math.max(16, Math.round(size * 0.32))
  const tone = levelTone(level)
  return (
    <span className="relative inline-block shrink-0" style={{ width: size, height: size }}>
      {body}
      <span
        className="absolute inline-flex items-baseline gap-px rounded-[0.4rem] border font-display font-semibold leading-none tabular-nums backdrop-blur-sm"
        style={{
          height,
          top: -height * 0.22,
          right: -height * 0.4,
          padding: `0 ${Math.round(height * 0.28)}px`,
          alignItems: 'center',
          fontSize: Math.max(10, height * 0.62),
          color: tone,
          background: `color-mix(in oklab, ${tone} 16%, var(--elevated))`,
          borderColor: `color-mix(in oklab, ${tone} 45%, transparent)`,
        }}
        aria-label={`Level ${level}`}
        title={`Level ${level}`}
      >
        {size >= 44 && <span className="opacity-70" style={{ fontSize: '0.72em' }}>lv</span>}
        {level}
      </span>
    </span>
  )
}

/** The tag warms up with the level: violet, blue, gold, then fire. */
export function levelTone(level: number): string {
  if (level >= 30) return 'var(--fire)'
  if (level >= 15) return 'var(--coin)'
  if (level >= 6) return 'var(--accent-2)'
  return 'var(--accent)'
}

function avatarBody({ name, url, size, avatar, frame }: { name: string; url?: string | null; size: number; avatar?: ShopItem; frame?: ShopItem }) {
  const ring = frame?.data.style ? Math.max(2, Math.round(size * 0.055)) : 0
  const inner = size - ring * 2
  const art = avatar?.data.art ?? (avatar?.data.emoji ? EMOJI_ART[avatar.data.emoji] : undefined)
  const picture = art && AVATAR_ART[art] ? (
    <ArtAvatar art={art} size={inner} />
  ) : avatar?.data.emoji ? (
    <EmojiAvatar item={avatar} size={inner} />
  ) : (
    <Avatar name={name} url={url} size={inner} />
  )
  if (!ring) return picture
  return (
    <span className={cx('frame relative shrink-0', `frame-${frame!.data.style}`)} style={{ width: size, height: size, padding: ring }}>
      {picture}
      {size >= 36 && FRAME_FX[frame!.data.style as string] && <FrameFx kind={frame!.data.style as string} />}
    </span>
  )
}

/**
 * The legendary frames' sparkle: little stars circling the avatar on two rings, turning opposite
 * ways and twinkling. Drawn just outside the frame, over whatever is around it.
 */
const FRAME_FX: Record<string, { colors: string[]; inner: number; outer: number; speed: number }> = {
  galaxy: { colors: ['#ffffff', '#f9a8d4', '#c4b5fd', '#a5b4fc'], inner: 9, outer: 7, speed: 14 },
  rainbow: { colors: ['#f43f5e', '#f59e0b', '#eab308', '#22c55e', '#06b6d4', '#6366f1', '#d946ef'], inner: 7, outer: 7, speed: 10 },
}
const STAR = 'M0 -1 L0.22 -0.22 L1 0 L0.22 0.22 L0 1 L-0.22 0.22 L-1 0 L-0.22 -0.22Z'
function FrameFx({ kind }: { kind: string }) {
  const fx = FRAME_FX[kind]!
  const ring = (count: number, radius: number, big: boolean, offset: number) =>
    Array.from({ length: count }, (_, i) => {
      const a = ((i + offset) / count) * Math.PI * 2
      const r = radius + (i % 3) * 2.5
      const size = big ? 3.4 + (i % 2) * 1.8 : 1.6 + (i % 2)
      return (
        <path
          key={i}
          d={STAR}
          transform={`translate(${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}) scale(${size})`}
          fill={fx.colors[i % fx.colors.length]}
          className="frame-twinkle"
          style={{ animationDelay: `${(i * 0.37) % 2.4}s` }}
        />
      )
    })
  return (
    <svg viewBox="0 0 132 132" className="pointer-events-none absolute -inset-[16%] size-[132%] overflow-visible" aria-hidden="true">
      <g className="frame-orbit" style={{ animationDuration: `${fx.speed}s` }}>
        <g transform="translate(66 66)">{ring(fx.inner, 54, true, 0)}</g>
      </g>
      <g className="frame-orbit-back" style={{ animationDuration: `${fx.speed * 1.6}s` }}>
        <g transform="translate(66 66)">{ring(fx.outer, 61, false, 0.5)}</g>
      </g>
    </svg>
  )
}

export function Banner({ banner, className, children }: { banner?: ShopItem; className?: string; children?: ReactNode }) {
  const style = banner?.data.style as string | undefined
  // Drawn banners: the picture behind, whatever sits on it in front.
  if (hasBannerArt(style)) {
    return (
      <div className={cx(!/\b(absolute|fixed)\b/.test(className ?? '') && 'relative', 'overflow-hidden', `banner-${style}`, className)}>
        <BannerArt style={style!} />
        {children !== undefined && <div className="relative h-full">{children}</div>}
      </div>
    )
  }
  return <div className={cx(`banner-${style ?? 'default'}`, className)}>{children}</div>
}

/** A name in the equipped colour; "gradient" is an animated rainbow. */
export function DisplayName({ name, color, className }: { name: string; color?: ShopItem; className?: string }) {
  const value = color?.data.color
  const effect = color?.data.effect
  if (value === 'gradient') return <span className={cx('name-gradient', className)}>{name}</span>
  if (effect && /^[a-z-]+$/.test(effect)) {
    if (effect === 'wave') {
      return (
        <span className={cx('name-fx name-wave', className)} aria-label={name}>
          {Array.from(name).map((letter, index) => (
            <span key={index} aria-hidden="true" style={{ animationDelay: `${index * 0.08}s` }}>
              {letter}
            </span>
          ))}
        </span>
      )
    }
    return (
      <span className={cx('name-fx', `name-${effect}`, className)} data-text={name}>
        {name}
      </span>
    )
  }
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
        <Emoji e={emoji} className="text-[1em]" />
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
    case 'dice':
      return <DicePreview skin={(item.data.style as DiceSkin) ?? 'ivory'} />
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
      return <span className="text-5xl drop-shadow-[0_6px_18px_rgb(0_0_0/0.35)]"><Emoji e={BOOST_ICONS[item.id] ?? '✨'} /></span>
  }
}
