import { useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { useEquipped } from '../../stores/economy'
import { cx } from '../../lib/cx'

/** How long a throw takes, from the hand to rest (ms). */
export const DICE_MS = 1150

const PIPS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[26, 26], [50, 50], [74, 74]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]],
  6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
}

/** Where each face sits on the cube, and how the cube turns to show it to the player (rotateX, rotateY). */
const FACES: Record<number, { place: string; turn: ['x' | 'y', number]; show: [number, number] }> = {
  1: { place: 'rotateY(0deg)', turn: ['y', 0], show: [0, 0] },
  6: { place: 'rotateY(180deg)', turn: ['y', 180], show: [0, 180] },
  2: { place: 'rotateY(90deg)', turn: ['y', 90], show: [0, -90] },
  5: { place: 'rotateY(-90deg)', turn: ['y', -90], show: [0, 90] },
  3: { place: 'rotateX(90deg)', turn: ['x', 90], show: [-90, 0] },
  4: { place: 'rotateX(-90deg)', turn: ['x', -90], show: [90, 0] },
}

type V = [number, number, number]
const rad = (d: number) => (d * Math.PI) / 180
// CSS rotations (y points down, z at the viewer).
const turnX = (d: number, [x, y, z]: V): V => [x, y * Math.cos(rad(d)) - z * Math.sin(rad(d)), y * Math.sin(rad(d)) + z * Math.cos(rad(d))]
const turnY = (d: number, [x, y, z]: V): V => [x * Math.cos(rad(d)) + z * Math.sin(rad(d)), y, -x * Math.sin(rad(d)) + z * Math.cos(rad(d))]
// The light comes from above, a little to the left and in front.
const LIGHT: V = (() => {
  // Mostly from the front, so the face with the number is the brightest one.
  const v: V = [-0.25, -0.42, 0.87]
  const l = Math.hypot(...v)
  return [v[0] / l, v[1] / l, v[2] / l]
})()

/** How the die rests: turned just enough to read as a cube, its number face to the player. */
const REST = { x: -9, y: 13 }

/**
 * How much light a face catches once the die rests showing `value`: 0 in shadow to 1 full on.
 * The die is turned to show the value, then the whole thing by REST.
 */
function lightOn(n: number, value: number): number {
  const [axis, d] = FACES[n]!.turn
  const [sx, sy] = FACES[value]!.show
  let v: V = [0, 0, 1]
  v = axis === 'x' ? turnX(d, v) : turnY(d, v)
  v = turnX(sx, turnY(sy, v))
  v = turnX(REST.x, turnY(REST.y, v))
  return Math.max(0, v[0] * LIGHT[0] + v[1] * LIGHT[1] + v[2] * LIGHT[2])
}

export type DiceSkin = 'ivory' | 'wood' | 'marble' | 'neon' | 'obsidian' | 'gold'

/** Each set of dice: the face, its edge, the pips (the one in its own colour), and a glow for neon. */
/** `body` is the solid colour inside, seen at the rounded edges. */
export const DICE_SKINS: Record<DiceSkin, { face: string; body: string; edge: string; pip: string; one: string; glow?: boolean; shine: number }> = {
  ivory: { face: 'linear-gradient(140deg, #ffffff, #f1eef9 60%, #e4e0f2)', body: '#d9d4ea', edge: '#d6d0ea', pip: '#2a2540', one: '#d8453a', shine: 0.35 },
  wood: {
    face: 'repeating-linear-gradient(100deg, rgb(90 50 20 / 0) 0 5px, rgb(90 50 20 / 0.16) 5px 6px, rgb(90 50 20 / 0) 6px 11px), radial-gradient(ellipse at 30% 40%, rgb(255 230 180 / 0.35), transparent 60%), linear-gradient(140deg, #dcab6e, #b97a3f 60%, #8f5a2b)',
    body: '#a86d36',
    edge: '#7a4b22',
    pip: '#3b2412',
    one: '#7a1f12',
    shine: 0.15,
  },
  marble: {
    face: 'linear-gradient(118deg, transparent 38%, rgb(110 110 135 / 0.28) 40%, transparent 43%), linear-gradient(32deg, transparent 58%, rgb(110 110 135 / 0.2) 60%, transparent 62%), linear-gradient(160deg, transparent 20%, rgb(160 140 110 / 0.18) 22%, transparent 25%), linear-gradient(150deg, #ffffff, #e6e6ee 65%, #d2d2dc)',
    body: '#cfcfd9',
    edge: '#c9c9d4',
    pip: '#1f2a44',
    one: '#b8860b',
    shine: 0.45,
  },
  neon: { face: 'radial-gradient(circle at 30% 25%, #2a1a5e, #120b2a 70%)', body: '#0d0820', edge: '#22d3ee', pip: '#22d3ee', one: '#f472b6', glow: true, shine: 0.12 },
  obsidian: { face: 'linear-gradient(140deg, #3a3a44, #121216 55%, #000)', body: '#08080a', edge: '#4a4a55', pip: '#f5c451', one: '#ef4444', shine: 0.25 },
  gold: { face: 'linear-gradient(135deg, #fff3b0, #f6c343 35%, #d69e2e 60%, #fbe08a 80%, #b7791f)', body: '#c0861c', edge: '#a06a10', pip: '#5a3d00', one: '#9b1c1c', shine: 0.5 },
}

/** The dice skin the signed-in person has on (the plain ivory set otherwise). */
export function useDiceSkin(): DiceSkin {
  const { dice } = useEquipped()
  const style = dice?.data.style as DiceSkin | undefined
  return style && style in DICE_SKINS ? style : 'ivory'
}

/**
 * One face of a die: its colour, lit by how it faces the light, with a soft bevel round its rim,
 * and its pips sunk into it (the single one in its own colour).
 */
function Face({ n, place, light, skin }: { n: number; place: string; light: number; skin: DiceSkin }) {
  const s = DICE_SKINS[skin]
  const dark = Math.max(0, 0.9 - light) * 0.55
  const bright = Math.max(0, light - 0.8) * 1.4
  const id = `die-${skin}`
  return (
    <div
      className="absolute inset-0 overflow-hidden rounded-[18%]"
      style={{
        transform: `${place} translateZ(50cqw)`,
        background: s.face,
        // The bevel: light along the rim, a little shade just inside it.
        boxShadow: `inset 0 0 0 1.5px rgb(255 255 255 / ${s.shine}), inset 0 0 0 2.5px ${s.edge}55, inset 0 0 12cqw rgb(0 0 0 / 0.14)${s.glow ? `, inset 0 0 6cqw ${s.edge}88` : ''}`,
        backfaceVisibility: 'hidden',
      }}
    >
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" aria-hidden="true">
        <defs>
          {/* A pip is a little cup: dark at its upper rim, lighter at the bottom where the light gets in. */}
          <radialGradient id={`${id}-cup`} cx="0.6" cy="0.68" r="0.75">
            <stop offset="0" stopColor="#fff" stopOpacity={s.glow ? 0.55 : 0.3} />
            <stop offset="0.55" stopColor="#fff" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity="0.35" />
          </radialGradient>
        </defs>
        {PIPS[n]!.map(([x, y], i) => {
          const color = n === 1 ? s.one : s.pip
          const r = n === 1 ? 11 : 8
          return (
            <g key={i}>
              {s.glow && <circle cx={x} cy={y} r={r + 5} fill={color} opacity="0.3" />}
              {/* The lit lower edge of the hole in the face. */}
              <circle cx={x + 0.8} cy={y + 1.1} r={r + 0.9} fill="#fff" opacity={s.glow ? 0 : s.shine * 0.9} />
              <circle cx={x} cy={y} r={r} fill={color} />
              <circle cx={x} cy={y} r={r} fill={`url(#${id}-cup)`} />
            </g>
          )
        })}
      </svg>
      {/* Light and shade from where the face looks. */}
      <div className="absolute inset-0" style={{ background: `linear-gradient(150deg, rgb(255 255 255 / ${bright}), rgb(0 0 0 / ${dark}))` }} />
    </div>
  )
}

/**
 * The solid inside of the die, a little smaller than its faces: it fills their rounded corners,
 * so the cube reads as one block with rounded edges rather than six cards.
 */
function Core({ skin }: { skin: DiceSkin }) {
  const body = DICE_SKINS[skin].body
  return (
    <>
      {['rotateY(0deg)', 'rotateY(180deg)', 'rotateY(90deg)', 'rotateY(-90deg)', 'rotateX(90deg)', 'rotateX(-90deg)'].map((place) => (
        <div key={place} className="absolute inset-[3%] rounded-[8%]" style={{ transform: `${place} translateZ(46cqw)`, background: body }} />
      ))}
    </>
  )
}

/**
 * A die, a real cube: thrown in from the side, it tumbles through the air, bounces twice and
 * settles showing `value`, its shadow growing and shrinking under it. At rest it sits a little
 * turned, so two of its sides show. Sized by `className` (a square).
 */
export function Die3D({ value, rolling, delay = 0, skin = 'ivory', className, dim = false }: { value: number; rolling: boolean; delay?: number; skin?: DiceSkin; className?: string; dim?: boolean }) {
  const reduce = useReducedMotion()
  const [rx, ry] = FACES[value]!.show
  // Whole turns on the way, so it ends on the right face, thrown from a random side.
  const spin = useMemo(() => ({ x: 360 * (2 + Math.floor(Math.random() * 2)), y: 360 * (1 + Math.floor(Math.random() * 2)), side: Math.random() < 0.5 ? -1 : 1 }), [])
  const throwing = rolling && !reduce
  const T = DICE_MS / 1000 - 0.1
  const times = [0, 0.2, 0.42, 0.56, 0.72, 0.86, 1]
  return (
    <div className={cx('relative [perspective:420px] [container-type:size] transition-opacity', dim && 'opacity-35', className)} role="img" aria-label={String(value)}>
      {/* The shadow on the table: small while the die is high, full as it lands. */}
      <motion.span
        className="absolute -bottom-[14%] left-1/2 h-[18%] w-[86%] -translate-x-1/2 rounded-[50%] bg-black/40 blur-[3px]"
        initial={throwing ? { scale: 0.3, opacity: 0, x: `${spin.side * 90}%` } : false}
        animate={{ scale: throwing ? [0.3, 0.45, 1, 0.7, 1, 0.9, 1] : 1, opacity: throwing ? [0, 0.4, 0.9, 0.6, 0.9, 0.8, 0.9] : 0.9, x: '0%' }}
        transition={{ duration: T, delay, times, ease: 'easeOut', x: { duration: T * 0.42, delay, ease: 'easeOut' } }}
      />
      {/* The flight: in from the side on an arc, then two bounces. */}
      <motion.div
        className="absolute inset-0"
        initial={throwing ? { x: `${spin.side * 170}%`, y: '-90%' } : false}
        animate={throwing ? { x: [`${spin.side * 170}%`, `${spin.side * 60}%`, '0%', '0%', '0%', '0%', '0%'], y: ['-90%', '-140%', '0%', '-38%', '0%', '-10%', '0%'] } : { x: '0%', y: '0%' }}
        transition={{ duration: T, delay, times, ease: 'easeOut' }}
      >
        {/* The resting turn, the same for every die, around the cube turned to show its number. */}
        <div className="absolute inset-0 [transform-style:preserve-3d]" style={{ transform: `rotateX(${REST.x}deg) rotateY(${REST.y}deg)` }}>
          <motion.div
            className="absolute inset-0 [transform-style:preserve-3d]"
            initial={throwing ? { rotateX: rx - spin.x, rotateY: ry - spin.y, rotateZ: spin.side * -90 } : false}
            animate={{ rotateX: rx, rotateY: ry, rotateZ: 0 }}
            transition={{ duration: throwing ? T * 0.9 : 0, delay, ease: [0.16, 0.9, 0.3, 1] }}
          >
            <Core skin={skin} />
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <Face key={n} n={n} place={FACES[n]!.place} skin={skin} light={lightOn(n, value)} />
            ))}
          </motion.div>
        </div>
      </motion.div>
    </div>
  )
}

/**
 * A pair of dice in a skin on a bit of green cloth, for the shop. `rollable` shows a button that
 * throws them (new numbers each time).
 */
export function DicePreview({ skin, rollable = false, label }: { skin: DiceSkin; rollable?: boolean; label?: string }) {
  const [throwN, setThrowN] = useState(0)
  const pair = useMemo(() => (throwN === 0 ? [5, 3] : [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)]), [throwN])
  return (
    <div className="flex flex-col items-center gap-3">
      <div className={cx('flex items-center justify-center gap-4 rounded-2xl px-6 py-4 shadow-[inset_0_0_24px_rgb(0_0_0/0.45)]', rollable ? 'min-h-32 w-full' : '')} style={{ background: 'radial-gradient(120% 90% at 50% 40%, #2f8a5b, #1b5e3c 60%, #0f3d27)' }}>
        {pair.map((v, i) => (
          <Die3D key={`${throwN}-${i}`} value={v} rolling={throwN > 0} delay={i * 0.08} skin={skin} className={rollable ? 'size-16' : 'size-11'} />
        ))}
      </div>
      {rollable && (
        <button type="button" className="btn btn-secondary h-9 px-4 text-sm" onClick={() => setThrowN((n) => n + 1)}>
          🎲 {label}
        </button>
      )}
    </div>
  )
}
