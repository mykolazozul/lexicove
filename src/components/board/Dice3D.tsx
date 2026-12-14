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
const FACES: Record<number, { place: string; show: [number, number] }> = {
  1: { place: 'rotateY(0deg)', show: [0, 0] },
  6: { place: 'rotateY(180deg)', show: [0, 180] },
  2: { place: 'rotateY(90deg)', show: [0, -90] },
  5: { place: 'rotateY(-90deg)', show: [0, 90] },
  3: { place: 'rotateX(90deg)', show: [-90, 0] },
  4: { place: 'rotateX(-90deg)', show: [90, 0] },
}

export type DiceSkin = 'ivory' | 'wood' | 'marble' | 'neon' | 'obsidian' | 'gold'

/** Each set of dice: the face, its edge, the pips (the one in its own colour), and a glow for neon. */
export const DICE_SKINS: Record<DiceSkin, { face: string; edge: string; pip: string; one: string; glow?: boolean; shine: number }> = {
  ivory: { face: 'linear-gradient(140deg, #ffffff, #ece8f8 70%, #dcd6ef)', edge: '#d6d0ea', pip: '#2a2540', one: '#d8453a', shine: 0.35 },
  wood: {
    face: 'repeating-linear-gradient(100deg, rgb(90 50 20 / 0) 0 5px, rgb(90 50 20 / 0.16) 5px 6px, rgb(90 50 20 / 0) 6px 11px), radial-gradient(ellipse at 30% 40%, rgb(255 230 180 / 0.35), transparent 60%), linear-gradient(140deg, #dcab6e, #b97a3f 60%, #8f5a2b)',
    edge: '#7a4b22',
    pip: '#3b2412',
    one: '#7a1f12',
    shine: 0.15,
  },
  marble: {
    face: 'linear-gradient(118deg, transparent 38%, rgb(110 110 135 / 0.28) 40%, transparent 43%), linear-gradient(32deg, transparent 58%, rgb(110 110 135 / 0.2) 60%, transparent 62%), linear-gradient(160deg, transparent 20%, rgb(160 140 110 / 0.18) 22%, transparent 25%), linear-gradient(150deg, #ffffff, #e6e6ee 65%, #d2d2dc)',
    edge: '#c9c9d4',
    pip: '#1f2a44',
    one: '#b8860b',
    shine: 0.45,
  },
  neon: { face: 'radial-gradient(circle at 30% 25%, #2a1a5e, #120b2a 70%)', edge: '#22d3ee', pip: '#22d3ee', one: '#f472b6', glow: true, shine: 0.12 },
  obsidian: { face: 'linear-gradient(140deg, #3a3a44, #121216 55%, #000)', edge: '#4a4a55', pip: '#f5c451', one: '#ef4444', shine: 0.25 },
  gold: { face: 'linear-gradient(135deg, #fff3b0, #f6c343 35%, #d69e2e 60%, #fbe08a 80%, #b7791f)', edge: '#a06a10', pip: '#5a3d00', one: '#9b1c1c', shine: 0.5 },
}

/** The dice skin the signed-in person has on (the plain ivory set otherwise). */
export function useDiceSkin(): DiceSkin {
  const { dice } = useEquipped()
  const style = dice?.data.style as DiceSkin | undefined
  return style && style in DICE_SKINS ? style : 'ivory'
}

/** One face of a die: its colour and shine, its pips (the single one in its own colour). */
function Face({ n, place, shade, skin }: { n: number; place: string; shade: number; skin: DiceSkin }) {
  const s = DICE_SKINS[skin]
  return (
    <div
      className="absolute inset-0 overflow-hidden rounded-[22%] border"
      style={{
        transform: `${place} translateZ(50cqw)`,
        background: s.face,
        borderColor: s.edge,
        boxShadow: `inset 0 0 0 1px rgb(255 255 255 / ${s.shine}), inset 0 -6px 10px rgb(0 0 0 / ${0.08 + shade})${s.glow ? `, 0 0 8px ${s.edge}` : ''}`,
        backfaceVisibility: 'hidden',
      }}
    >
      <svg viewBox="0 0 100 100" className="size-full" aria-hidden="true">
        {PIPS[n]!.map(([x, y], i) => {
          const color = n === 1 ? s.one : s.pip
          return (
            <g key={i}>
              {s.glow ? <circle cx={x} cy={y} r="13" fill={color} opacity="0.35" /> : <circle cx={x} cy={y + 1.2} r="9" fill="#fff" opacity={s.shine} />}
              <circle cx={x} cy={y} r="8.5" fill={color} />
              <circle cx={x - 2.5} cy={y - 2.8} r="2.4" fill="#fff" opacity={s.glow ? 0.6 : 0.35} />
            </g>
          )
        })}
      </svg>
      <div className="absolute inset-0" style={{ background: `rgb(20 10 40 / ${shade})` }} />
    </div>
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
  const tilt = { x: rx - 14, y: ry + 18 }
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
        <motion.div
          className="absolute inset-0 [transform-style:preserve-3d]"
          initial={throwing ? { rotateX: tilt.x - spin.x, rotateY: tilt.y - spin.y, rotateZ: spin.side * -90 } : false}
          animate={{ rotateX: tilt.x, rotateY: tilt.y, rotateZ: 0 }}
          transition={{ duration: throwing ? T * 0.9 : 0, delay, ease: [0.16, 0.9, 0.3, 1] }}
        >
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <Face key={n} n={n} place={FACES[n]!.place} skin={skin} shade={n === value ? 0 : n === 6 || n === 4 ? 0.22 : 0.1} />
          ))}
        </motion.div>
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
