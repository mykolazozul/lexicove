import { botById, botPersona } from '../../lib/board/bots'
import type { Level } from '../../lib/board/session'

/** A bot's face: a little drawn robot head in its colour, its own eyes and its own top. */
export function BotAvatar({ id, size = 32 }: { id: string; size?: number }) {
  const p = botById(id)
  if (!p) return null
  const c = p.color
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className="shrink-0 rounded-full" aria-hidden="true">
      <defs>
        <radialGradient id={`bot-bg-${p.id}`} cx="0.35" cy="0.3" r="0.9">
          <stop offset="0" stopColor={c} stopOpacity="0.55" />
          <stop offset="1" stopColor="#15151c" />
        </radialGradient>
        <linearGradient id={`bot-head-${p.id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#c9ccd8" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="32" fill={`url(#bot-bg-${p.id})`} />
      {/* What's on top of the head. */}
      {p.top === 'antenna' && (
        <>
          <line x1="32" y1="17" x2="32" y2="9" stroke="#c9ccd8" strokeWidth="2.5" />
          <circle cx="32" cy="8" r="3.5" fill={c} />
        </>
      )}
      {p.top === 'ears' && (
        <>
          <path d="M17 22l-3-9l9 5Z" fill={c} />
          <path d="M47 22l3-9l-9 5Z" fill={c} />
        </>
      )}
      {p.top === 'crest' && <path d="M24 18q8-12 16 0Z" fill={c} />}
      {p.top === 'bow' && <path d="M32 16l-8-5v10Zm0 0l8-5v10Z" fill={c} />}
      {p.top === 'bolt' && <path d="M34 5l-7 10h5l-3 7l8-10h-5Z" fill={c} />}
      {/* Ears, head and face. */}
      <rect x="10" y="29" width="5" height="12" rx="2" fill={c} />
      <rect x="49" y="29" width="5" height="12" rx="2" fill={c} />
      <rect x="14" y="17" width="36" height="32" rx="11" fill={`url(#bot-head-${p.id})`} />
      <rect x="18" y="22" width="28" height="18" rx="7" fill="#1d1f2b" />
      {p.eyes === 'round' && (
        <>
          <circle cx="26" cy="31" r="3.6" fill={c} />
          <circle cx="38" cy="31" r="3.6" fill={c} />
          <circle cx="27" cy="30" r="1.1" fill="#fff" />
          <circle cx="39" cy="30" r="1.1" fill="#fff" />
        </>
      )}
      {p.eyes === 'visor' && <rect x="21" y="28.5" width="22" height="5" rx="2.5" fill={c} />}
      {p.eyes === 'angry' && (
        <>
          <path d="M22 28l8 3v3h-7Z" fill={c} />
          <path d="M42 28l-8 3v3h7Z" fill={c} />
        </>
      )}
      {p.eyes === 'happy' && (
        <>
          <path d="M22.5 32q3.5-5 7 0" stroke={c} strokeWidth="2.6" fill="none" strokeLinecap="round" />
          <path d="M34.5 32q3.5-5 7 0" stroke={c} strokeWidth="2.6" fill="none" strokeLinecap="round" />
        </>
      )}
      <path d="M27 44h10" stroke="#9a9db0" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

/** The faces of a match's bots (how many, how strong), overlapping a little. */
export function BotFaces({ count, level, size = 16 }: { count: number; level: Level; size?: number }) {
  if (count <= 0) return null
  return (
    <span className="flex -space-x-1">
      {Array.from({ length: count }, (_, i) => (
        <BotAvatar key={i} id={botPersona(level, i, count).id} size={size} />
      ))}
    </span>
  )
}

/** The bots' names, "Nova (bot)", for a line of who is in the game. */
export function botNames(count: number, level: Level, t: (key: string, o: Record<string, string>) => string): string[] {
  return Array.from({ length: count }, (_, i) => t('tabletop.botPersona', { name: botPersona(level, i, count).name }))
}
