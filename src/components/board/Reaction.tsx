import type { ReactNode } from 'react'
import { cx } from '../../lib/cx'

/**
 * The reactions players and watchers send during a game, drawn as glossy little stickers: a
 * shaded face or object, a highlight on top and a soft shadow, so they read well over any board.
 */
const FACE = (body: ReactNode) => (
  <>
    <circle cx="32" cy="33" r="26" fill="url(#rx-face)" />
    <circle cx="32" cy="33" r="26" fill="url(#rx-rim)" />
    <ellipse cx="24" cy="17" rx="11" ry="6" fill="#fff" opacity="0.45" />
    {body}
  </>
)
const EYES = (
  <>
    <ellipse cx="23" cy="29" rx="3.2" ry="4.4" fill="#5b3a12" />
    <ellipse cx="41" cy="29" rx="3.2" ry="4.4" fill="#5b3a12" />
    <circle cx="24" cy="27.5" r="1.1" fill="#fff" />
    <circle cx="42" cy="27.5" r="1.1" fill="#fff" />
  </>
)
const TEAR = (x: number) => <path d={`M${x} 34q-4 7 0 9q4-2 0-9Z`} fill="url(#rx-tear)" />

const ART: Record<string, ReactNode> = {
  '👍': (
    <>
      <path d="M14 30h10v26H14q-3 0-3-3V33q0-3 3-3Z" fill="url(#rx-blue)" />
      <path d="M24 31l9-16q2-5 6-3q3 2 2 7l-2 9h13q5 0 5 5q0 2-1.5 3.5q2 1.5 1 4q-1 2-2.5 2.5q1.5 2 0 4.5q-1 1.5-3 2q1 2-.5 4q-1.5 2-4.5 2H28q-4 0-4-3Z" fill="url(#rx-skin)" stroke="#c98b2e" strokeWidth="1.2" />
      <path d="M40 38h12M40 45h11M40 51h9" stroke="#c98b2e" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
      <ellipse cx="34" cy="20" rx="3" ry="5" fill="#fff" opacity="0.4" transform="rotate(30 34 20)" />
    </>
  ),
  '👏': (
    <>
      <path d="M10 14l4 5M18 9l1 6M7 23l6 1" stroke="#f2c14e" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M22 54q-10-8-8-20l6-12q2-3 4-1l1 6l9-12q2-3 4-1q2 2 0 5l2-2q2-2 4 0q2 2 0 4l1-1q2-1 3 1q1 2-1 4l-10 14q-3 7-15 15Z" fill="url(#rx-skin)" stroke="#c98b2e" strokeWidth="1.2" />
      <path d="M30 58q-6-6-3-16l9-14q2-3 4-1q1 2 0 4l4-5q2-2 4 0q2 2 0 4l2-1q2 0 2 2l-1 3q2 0 2 2q0 2-2 4l-8 10q-6 9-13 8Z" fill="url(#rx-skin2)" stroke="#c98b2e" strokeWidth="1.2" />
    </>
  ),
  '😂': FACE(
    <>
      <path d="M17 28q6-6 11 0M36 28q5-6 11 0" stroke="#5b3a12" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M18 37q14 4 28 0q-2 14-14 14q-12 0-14-14Z" fill="#5b2a12" />
      <path d="M22 39q10 3 20 0v3q-10 2-20 0Z" fill="#fff" />
      <path d="M8 30q-6 8-2 12q5 1 7-6Z" fill="url(#rx-tear)" />
      <path d="M56 30q6 8 2 12q-5 1-7-6Z" fill="url(#rx-tear)" />
    </>
  ),
  '😮': FACE(
    <>
      {EYES}
      <path d="M17 21q5-4 10-2M37 19q5-2 10 2" stroke="#5b3a12" strokeWidth="2" fill="none" strokeLinecap="round" />
      <ellipse cx="32" cy="45" rx="6" ry="7.5" fill="#5b2a12" />
      <ellipse cx="32" cy="48" rx="3.5" ry="2.5" fill="#c0504d" />
    </>
  ),
  '🔥': (
    <>
      <path d="M32 58q-18 0-18-17q0-11 9-20q0 8 5 10q-2-14 10-25q0 12 8 19q8 7 8 16q0 17-22 17Z" fill="url(#rx-fire)" />
      <path d="M32 58q-9 0-9-9q0-6 6-11q0 5 4 6q-1-7 5-12q0 6 4 10q3 3 3 7q0 9-13 9Z" fill="url(#rx-fire2)" />
      <ellipse cx="22" cy="36" rx="2.5" ry="6" fill="#fff" opacity="0.35" transform="rotate(20 22 36)" />
    </>
  ),
  '🤔': FACE(
    <>
      <ellipse cx="23" cy="29" rx="3" ry="4" fill="#5b3a12" />
      <ellipse cx="41" cy="27" rx="3" ry="4" fill="#5b3a12" />
      <path d="M16 21q5-3 10 0M36 17q6-3 11 1" stroke="#5b3a12" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d="M27 42q6-2 11 1" stroke="#5b3a12" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <path d="M18 60q-2-8 4-10l8-2q3 0 3 3q0 2-3 3l-3 1h7q3 0 3 3q0 2-3 2" fill="url(#rx-skin)" stroke="#c98b2e" strokeWidth="1.2" />
    </>
  ),
  '😢': FACE(
    <>
      <path d="M17 24q5-1 9-4M38 20q4 3 9 4" stroke="#5b3a12" strokeWidth="2" fill="none" strokeLinecap="round" />
      <ellipse cx="23" cy="31" rx="3" ry="4" fill="#5b3a12" />
      <ellipse cx="41" cy="31" rx="3" ry="4" fill="#5b3a12" />
      <path d="M24 47q8-7 16 0" stroke="#5b3a12" strokeWidth="2.8" fill="none" strokeLinecap="round" />
      {TEAR(42)}
    </>
  ),
  '😡': (
    <>
      <circle cx="32" cy="33" r="26" fill="url(#rx-angry)" />
      <ellipse cx="24" cy="17" rx="11" ry="6" fill="#fff" opacity="0.35" />
      <path d="M15 23l12 5M49 23l-12 5" stroke="#4a1208" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="23" cy="32" rx="3" ry="3.4" fill="#4a1208" />
      <ellipse cx="41" cy="32" rx="3" ry="3.4" fill="#4a1208" />
      <path d="M22 47q10-8 20 0" stroke="#4a1208" strokeWidth="3" fill="none" strokeLinecap="round" />
    </>
  ),
  '🎉': (
    <>
      <path d="M8 58l12-36l22 22Z" fill="url(#rx-cone)" />
      <path d="M12 46l6 6M15 37l12 12M18 29l15 15" stroke="#fff" strokeWidth="2.5" opacity="0.6" />
      <circle cx="44" cy="12" r="3" fill="#5ec8f2" />
      <circle cx="54" cy="24" r="2.5" fill="#f2655e" />
      <rect x="36" y="20" width="5" height="5" rx="1" fill="#5ed3a0" transform="rotate(25 38 22)" />
      <rect x="50" y="36" width="5" height="5" rx="1" fill="#a78bfa" transform="rotate(-20 52 38)" />
      <path d="M30 18q2-8 8-10M44 30q8-2 12 2M34 26q8-8 14-6" stroke="#f2c14e" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    </>
  ),
  '🤝': (
    <>
      <path d="M4 26l12-6l8 4l-10 22l-10-4Z" fill="url(#rx-blue)" />
      <path d="M60 26l-12-6l-8 4l10 22l10-4Z" fill="url(#rx-violet)" />
      <path d="M14 44l10-20q6-4 12-2l10 6l6 14l-10 10q-3 2-5 0l-12-6Z" fill="url(#rx-skin)" stroke="#c98b2e" strokeWidth="1.2" />
      <path d="M30 30l6-4q3-1 5 1M31 48l3 3M27 45l4 4M23 42l4 4" stroke="#c98b2e" strokeWidth="1.4" fill="none" strokeLinecap="round" />
    </>
  ),
  '😱': FACE(
    <>
      <circle cx="23" cy="28" r="5" fill="#fff" stroke="#5b3a12" strokeWidth="1.5" />
      <circle cx="41" cy="28" r="5" fill="#fff" stroke="#5b3a12" strokeWidth="1.5" />
      <circle cx="23" cy="28" r="2" fill="#5b3a12" />
      <circle cx="41" cy="28" r="2" fill="#5b3a12" />
      <ellipse cx="32" cy="45" rx="5" ry="8" fill="#5b2a12" />
      <path d="M6 44q-2-10 6-12q2 6 0 14ZM58 44q2-10-6-12q-2 6 0 14Z" fill="url(#rx-skin)" stroke="#c98b2e" strokeWidth="1.2" />
      <path d="M14 10q18-8 36 0v8q-18-6-36 0Z" fill="#8fb6ff" opacity="0.5" />
    </>
  ),
  '👋': (
    <>
      <path d="M8 20q2-8 8-10M50 54q6-2 8-8M54 58q6-2 7-8" stroke="#5ec8f2" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M22 56q-8-6-8-16l-2-12q0-3 3-3q2 0 3 3l2 8l-3-20q0-3 3-3q2 0 3 3l3 17l-1-22q0-3 3-3q3 0 3 3l2 21l1-18q0-3 3-3q3 0 3 3l-1 22l4-6q2-3 5-1q2 2 0 5l-8 14q-5 8-14 9q-5 0-8-1Z" fill="url(#rx-skin)" stroke="#c98b2e" strokeWidth="1.2" />
    </>
  ),
}

export function isGameReaction(e: string): boolean {
  return e in ART
}

export function Reaction({ e, className }: { e: string; className?: string }) {
  const art = ART[e]
  if (!art) return <span className={className}>{e}</span>
  return (
    <svg viewBox="0 0 64 64" className={cx('inline-block shrink-0 drop-shadow-[0_2px_3px_rgb(0_0_0/0.35)]', className)} aria-hidden="true">
      <defs>
        <radialGradient id="rx-face" cx="0.4" cy="0.32" r="0.75">
          <stop offset="0" stopColor="#fff3a8" />
          <stop offset="0.55" stopColor="#ffd23f" />
          <stop offset="1" stopColor="#f29e1f" />
        </radialGradient>
        <radialGradient id="rx-rim" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0.85" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#b86a0c" stopOpacity="0.45" />
        </radialGradient>
        <radialGradient id="rx-angry" cx="0.4" cy="0.32" r="0.75">
          <stop offset="0" stopColor="#ffb199" />
          <stop offset="0.55" stopColor="#f2655e" />
          <stop offset="1" stopColor="#b32a22" />
        </radialGradient>
        <linearGradient id="rx-skin" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffe08a" />
          <stop offset="1" stopColor="#f5b53d" />
        </linearGradient>
        <linearGradient id="rx-skin2" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffd56b" />
          <stop offset="1" stopColor="#eba22a" />
        </linearGradient>
        <linearGradient id="rx-tear" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#bfe6ff" />
          <stop offset="1" stopColor="#3d9be9" />
        </linearGradient>
        <linearGradient id="rx-blue" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7cc4ff" />
          <stop offset="1" stopColor="#2f7fd6" />
        </linearGradient>
        <linearGradient id="rx-violet" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c4b0ff" />
          <stop offset="1" stopColor="#7c5cd6" />
        </linearGradient>
        <linearGradient id="rx-fire" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffb347" />
          <stop offset="0.6" stopColor="#ff6a2b" />
          <stop offset="1" stopColor="#e0301e" />
        </linearGradient>
        <linearGradient id="rx-fire2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff6b0" />
          <stop offset="1" stopColor="#ffc53d" />
        </linearGradient>
        <linearGradient id="rx-cone" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#7c5cd6" />
          <stop offset="1" stopColor="#f2655e" />
        </linearGradient>
      </defs>
      {art}
    </svg>
  )
}
