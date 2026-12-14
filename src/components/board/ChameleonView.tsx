import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react'
import { Modal } from '../Modal'
import { cx } from '../../lib/cx'
import { townSound } from '../../lib/board/look'
import { COLORS, cardOf, legalCards, type ChamEvent, type ChamMove, type ChamState, type Color } from '../../lib/board/chameleon'
import { CHAM_COLORS, ChamCard, ChameleonMark } from './ChameleonCards'

type Props = {
  /** A bot's line, shown by that bot's seat. */
  talk?: { player: number; node: (align: 'left' | 'center' | 'right') => ReactNode }
  state: ChamState
  /** Whose hand this screen shows. */
  seat: number
  names: string[]
  avatars: ReactNode[]
  mine: number[]
  canMove: boolean
  onMove: (move: ChamMove) => void
}

/** Where the other players sit around the table, seen from this seat. */
function places(players: number): Array<'top' | 'left' | 'right'> {
  if (players === 2) return ['top']
  if (players === 3) return ['left', 'right']
  return ['left', 'top', 'right']
}
const FROM: Record<'top' | 'left' | 'right' | 'me', { x: number; y: number }> = { top: { x: 0, y: -220 }, left: { x: -260, y: -40 }, right: { x: 260, y: -40 }, me: { x: 0, y: 240 } }

/** A small, steady tilt per card so the pile looks thrown, not stacked. */
const tilt = (id: number) => ((id * 37) % 25) - 12

const ORDER: Record<string, number> = { r: 0, y: 1, g: 2, b: 3, w: 4 }
/** A chameleon card just set the colour: it spreads across the cloth from the pile in soft rings. */
function ColorWave({ color }: { color: Color }) {
  const c = CHAM_COLORS[color]
  return (
    <div className="pointer-events-none absolute inset-0 z-[5] overflow-hidden">
      {/* The wave on the cloth, from the pile outwards. */}
      {[0, 1].map((k) => (
        <motion.span
          key={k}
          className="absolute top-1/2 left-1/2 aspect-square w-[30%] -translate-1/2 rounded-full"
          style={{ background: `radial-gradient(circle, ${c.main}00 35%, ${c.main}99 55%, ${c.main}00 72%)` }}
          initial={{ scale: 0.2, opacity: 0 }}
          animate={{ scale: [0.2, 5], opacity: [0, 0.9, 0] }}
          transition={{ duration: 1.2, delay: 0.15 + k * 0.2, ease: 'easeOut' }}
        />
      ))}
      <motion.span
        className="absolute inset-0"
        style={{ background: c.main, mixBlendMode: 'soft-light' }}
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 0.45, 0] }}
        transition={{ duration: 1.3, delay: 0.2 }}
      />
    </div>
  )
}

/** "+2" / "+4" popping over whoever just had to take cards, so a take card is seen working. */
function TookBadge({ count, className = '-top-3' }: { count: number; className?: string }) {
  return (
    <motion.span
      className={cx('pointer-events-none absolute left-1/2 z-10 -translate-x-1/2 rounded-full border-2 border-white bg-[#ef4444] px-2.5 py-0.5 font-display text-base font-black text-white shadow-[0_6px_16px_rgb(0_0_0/0.45)] sm:text-lg', className)}
      initial={{ opacity: 0, scale: 0.3, y: 10 }}
      animate={{ opacity: [0, 1, 1, 0], scale: [0.3, 1.25, 1, 0.9], y: [10, -6, -10, -22] }}
      transition={{ duration: 2.8, times: [0, 0.12, 0.82, 1] }}
    >
      +{count}
    </motion.span>
  )
}

/** A light "⊘ Skip" over whoever loses their turn to a card, rising and fading. */
function SkipBadge({ label, className = '-top-3' }: { label: string; className?: string }) {
  return (
    <motion.span
      className={cx('pointer-events-none absolute left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-1 rounded-full border border-white/70 bg-[#f5b301] px-2 py-0.5 text-[0.7rem] font-black whitespace-nowrap text-[#2a2540] shadow-[0_4px_12px_rgb(0_0_0/0.35)] sm:text-xs', className)}
      initial={{ opacity: 0, scale: 0.5 }}
      animate={{ opacity: [0, 1, 1, 0], scale: [0.5, 1.1, 1, 0.95], y: [6, 0, -4, -14] }}
      transition={{ duration: 2.4, delay: 0.25, times: [0, 0.15, 0.8, 1] }}
    >
      <svg viewBox="0 0 20 20" className="size-3.5" aria-hidden="true">
        <circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" strokeWidth="2.6" />
        <path d="M5.2 14.8 L14.8 5.2" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
      {label}
    </motion.span>
  )
}

const sortHand = (hand: number[]) => [...hand].sort((a, b) => ORDER[cardOf(a).color]! - ORDER[cardOf(b).color]! || cardOf(a).sign.localeCompare(cardOf(b).sign))

/**
 * The card table: the others' hands as fans of backs around it, the deck and the pile in the
 * middle with the colour in play glowing round it and arrows showing the direction, my hand along
 * the bottom. A card played flies to the pile; cards taken fly in from the deck.
 */
export function ChameleonView({ state, seat, names, avatars, mine, canMove, onMove, talk }: Props) {
  const { t } = useTranslation()
  const reduce = useReducedMotion()
  const [picking, setPicking] = useState<number | null>(null)
  const [targeting, setTargeting] = useState<{ card: number; color?: Color } | null>(null)
  const [callArmed, setCallArmed] = useState(false)
  const hand = useMemo(() => sortHand(state.hands[seat] ?? []), [state.hands, seat])
  const legal = new Set(canMove ? legalCards(state) : [])
  const others = Array.from({ length: state.players - 1 }, (_, k) => (seat + 1 + k) % state.players)
  const where = places(state.players)
  const top = state.discard.slice(-5)
  const color = CHAM_COLORS[state.color]
  const isMe = (p: number) => mine.length === 1 && mine[0] === p
  const who = (p: number) => (isMe(p) ? t('tabletop.cham.you') : names[p] ?? '')
  // Lines about me say "you take", not "you takes" (their own wording, in every language).
  const me = (p: number) => (isMe(p) ? '_me' : '')

  // Sounds, in time with what happens.
  useEffect(() => {
    if (state.events.some((e) => e.kind === 'play')) townSound('card')
    else if (state.events.some((e) => e.kind === 'draw')) townSound('step')
    if (state.events.some((e) => e.kind === 'win')) townSound('build')
  }, [state.moves]) // eslint-disable-line react-hooks/exhaustive-deps
  // "Last card" is said for one play only.
  useEffect(() => setCallArmed(false), [state.moves])

  const line = (e: ChamEvent): string | null => {
    switch (e.kind) {
      case 'take':
        return t(`tabletop.cham.log.take${me(e.player)}`, { name: who(e.player), count: e.count })
      case 'skip':
        return t(`tabletop.cham.log.skip${me(e.player)}`, { name: who(e.player) })
      case 'turn':
        return t('tabletop.cham.log.turn')
      case 'call':
        return t(`tabletop.cham.log.call${me(e.player)}`, { name: who(e.player) })
      case 'caught':
        return t(`tabletop.cham.log.caught${isMe(e.player) ? '_me' : isMe(e.by) ? '_by' : ''}`, { name: who(e.player), by: who(e.by) })
      case 'swap':
        return t(`tabletop.cham.log.swap${isMe(e.player) ? '_me' : isMe(e.with) ? '_with' : ''}`, { name: who(e.player), with: who(e.with) })
      case 'rotate':
        return t('tabletop.cham.log.rotate')
      case 'draw':
        return t(`tabletop.cham.log.draw${me(e.player)}`, { name: who(e.player), count: e.count })
      case 'shuffle':
        return t('tabletop.cham.log.shuffle')
      default:
        return null
    }
  }
  const lines = state.events.map(line).filter((x): x is string => Boolean(x))
  // Who had to take cards just now (a take card, or caught without "Last card!"), and how many.
  // Who loses their turn to a card just now.
  const skipped = new Set(state.events.flatMap((e) => (e.kind === 'skip' ? [e.player] : [])))
  const took = new Map<number, number>()
  for (const e of state.events) if (e.kind === 'take' || e.kind === 'caught') took.set(e.player, (took.get(e.player) ?? 0) + (e.kind === 'take' ? e.count : 2))
  // This move put down a chameleon: the colour was just chosen.
  const wild = state.events.some((e) => e.kind === 'play' && cardOf(e.card).color === 'w')
  const lastPlay = [...state.events].reverse().find((e) => e.kind === 'play') as Extract<ChamEvent, { kind: 'play' }> | undefined
  const playedFrom = lastPlay ? (lastPlay.player === seat ? 'me' : where[others.indexOf(lastPlay.player)] ?? 'top') : 'me'

  function play(card: number) {
    if (!legal.has(card)) return
    if (cardOf(card).color === 'w') return setPicking(card)
    if (state.variant === 'chamSevenZero' && cardOf(card).sign === '7' && state.players > 2) return setTargeting({ card })
    onMove({ kind: 'play', card, call: callArmed })
  }
  function chooseColor(c: Color) {
    const card = picking!
    setPicking(null)
    onMove({ kind: 'play', card, color: c, call: callArmed })
  }

  const canCatch = canMove && state.unsafe !== null && state.unsafe !== seat
  const showCall = canMove && hand.length === 2 && hand.some((id) => legal.has(id))

  return (
    <LayoutGroup>
      {/* A phone turned sideways: the table on the left as tall as the screen, my hand and the
          buttons on the right. */}
      <div className="flex flex-col gap-3 land:grid land:grid-cols-[auto_minmax(0,1fr)] land:grid-rows-[1fr_auto] land:items-center land:gap-x-3 land:gap-y-1">
        {/* The table. */}
        <div data-talk-bounds className="relative mx-auto aspect-[5/4] max-[380px]:aspect-square land:col-start-1 land:row-span-2 land:row-start-1 land:w-[calc((100dvh-4.5rem)*1.6)] land:max-w-[calc(100vw-19rem)] land:min-w-0 w-full max-w-[min(52rem,calc((100dvh-22rem)*1.25))] sm:aspect-[16/10] sm:max-w-[min(52rem,calc((100dvh-22rem)*1.6))] min-w-[min(100%,20rem)] overflow-hidden rounded-[2rem] border-4 border-[#3b2414] shadow-[inset_0_0_60px_rgb(0_0_0/0.55),0_20px_50px_-12px_rgb(0_0_0/0.6)]" style={{ background: 'radial-gradient(120% 90% at 50% 40%, #2f8a5b, #1b5e3c 55%, #0f3d27)' }}>
          {/* Felt grain. */}
          <div className="pointer-events-none absolute inset-0 opacity-30" style={{ background: 'radial-gradient(rgb(255 255 255 / 0.08) 1px, transparent 1px) 0 0 / 5px 5px' }} />

          {wild && !reduce && <ColorWave key={state.moves} color={state.color} />}

          {/* The others' hands. */}
          {others.map((p, k) => (
            <Opponent key={p} place={where[k]!} name={names[p] ?? ''} avatar={avatars[p]} count={state.hands[p]!.length} active={state.turn === p && state.winner === null} unsafe={state.unsafe === p} called={state.called[p]!} took={reduce ? 0 : took.get(p) ?? 0} tookKey={state.moves} skipped={!reduce && skipped.has(p)} talk={talk?.player === p ? talk.node(where[k] === 'top' ? 'center' : where[k]!) : null} />
          ))}

          {/* Direction of play: arrows going round. */}
          <motion.svg viewBox="0 0 200 200" className="pointer-events-none absolute top-1/2 left-1/2 size-[58%] -translate-x-1/2 -translate-y-1/2 opacity-25" animate={reduce ? undefined : { rotate: state.dir === 1 ? 360 : -360 }} transition={{ duration: 24, repeat: Infinity, ease: 'linear' }} aria-hidden="true">
            {[0, 120, 240].map((a) => (
              <g key={a} transform={`rotate(${a} 100 100)`}>
                <path d="M100 12 A88 88 0 0 1 170 46" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
                <path d={state.dir === 1 ? 'M162 36 L172 48 L156 50' : 'M108 6 L98 12 L110 20'} fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
              </g>
            ))}
          </motion.svg>

          {/* The deck and the pile. */}
          {/* Low on the table and not too big, so it never comes near the others' hands and names. */}
          <div className="absolute top-[66%] left-1/2 flex w-[38%] -translate-x-1/2 -translate-y-1/2 items-center gap-[6%] sm:w-[34%] land:top-[62%] land:w-[30%]">
            <button
              type="button"
              disabled={!canMove || state.drew}
              onClick={() => onMove({ kind: 'draw' })}
              className={cx('relative w-[40%] shrink-0 transition-transform enabled:hover:-translate-y-1', canMove && !state.drew && 'cursor-pointer')}
              aria-label={t('tabletop.cham.draw')}
            >
              {[2, 1, 0].map((k) => (
                <span key={k} className="absolute inset-0" style={{ transform: `translate(${k * 2}px, ${-k * 2}px)` }}>
                  <ChamCard back className="w-full" />
                </span>
              ))}
              <span className="invisible block">
                <ChamCard back className="w-full" />
              </span>
              {canMove && !state.drew && !legal.size && <span className="absolute -inset-1 animate-pulse rounded-xl ring-4 ring-white/70" />}
              {/* How many are left, on the deck's corner (below it, it ran into the line of what happened). */}
              <span className="absolute -top-2 -left-2 z-10 rounded-full border border-white/30 bg-black/65 px-1.5 py-px text-[0.65rem] font-bold text-white tabular-nums shadow">{state.deck.length}</span>
            </button>
            <div className="relative w-[40%] shrink-0">
              {/* The colour in play, glowing round the pile. */}
              <motion.span
                key={state.color}
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="absolute -inset-[22%] rounded-full"
                style={{ background: `radial-gradient(circle, ${color.main}aa 30%, transparent 70%)` }}
              />
              <span className="invisible block">
                <ChamCard back className="w-full" />
              </span>
              <AnimatePresence initial={false}>
                {top.map((id, k) => {
                  const newest = k === top.length - 1
                  const from = FROM[newest ? playedFrom : 'me']
                  return (
                    <motion.div
                      key={id}
                      layoutId={newest && playedFrom === 'me' ? `cham-${id}` : undefined}
                      className="absolute inset-0"
                      initial={newest && playedFrom !== 'me' && !reduce ? { x: from.x, y: from.y, rotate: tilt(id) + 160, scale: 0.6, rotateY: 180 } : false}
                      animate={{ x: 0, y: 0, rotate: tilt(id), scale: 1, rotateY: 0 }}
                      transition={{ type: 'spring', stiffness: 260, damping: 24 }}
                      style={{ zIndex: k }}
                    >
                      <ChamCard id={id} className="w-full" />
                    </motion.div>
                  )
                })}
              </AnimatePresence>
              {state.pending > 0 && (
                <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute -top-3 -right-3 z-10 grid size-10 place-items-center rounded-full border-2 border-white bg-[#ef4444] text-sm font-black text-white shadow-lg">
                  +{state.pending}
                </motion.span>
              )}
            </div>
          </div>

          {/* What just happened. */}
          <div className="pointer-events-none absolute inset-x-0 bottom-[5%] flex justify-center px-4">
            <AnimatePresence mode="wait">
              {lines.length > 0 && (
                <motion.p key={state.moves} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="max-w-full truncate rounded-full bg-black/45 px-3 py-1 text-center text-[0.68rem] font-semibold whitespace-nowrap text-white backdrop-blur sm:text-sm">
                  {lines.slice(-2).join(' · ')}
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Actions. */}
        <div className="flex min-h-10 flex-wrap items-center justify-center gap-2 land:col-start-2 land:row-start-2">
          {canMove && state.winner === null && (
            <>
              {!state.drew && (
                <button type="button" className="btn btn-secondary h-10 px-4 text-sm" onClick={() => onMove({ kind: 'draw' })}>
                  {state.pending > 0 ? t('tabletop.cham.takePile', { count: state.pending }) : t('tabletop.cham.draw')}
                </button>
              )}
              {state.drew && (
                <button type="button" className="btn btn-secondary h-10 px-4 text-sm" onClick={() => onMove({ kind: 'pass' })}>
                  {t('tabletop.cham.pass')}
                </button>
              )}
              {showCall && (
                <motion.button
                  type="button"
                  aria-pressed={callArmed}
                  animate={callArmed || reduce ? { scale: 1 } : { scale: [1, 1.08, 1] }}
                  transition={{ duration: 1.2, repeat: callArmed ? 0 : Infinity }}
                  className={cx('btn h-10 px-4 text-sm font-bold', callArmed ? 'bg-[#16a34a] text-white' : 'bg-[#f5b301] text-[#2a2540]')}
                  onClick={() => setCallArmed((v) => !v)}
                >
                  {callArmed ? t('tabletop.cham.called') : t('tabletop.cham.call')}
                </motion.button>
              )}
              {canCatch && (
                <motion.button initial={{ scale: 0.6 }} animate={{ scale: 1 }} type="button" className="btn h-10 bg-[#ef4444] px-4 text-sm font-bold text-white" onClick={() => onMove({ kind: 'catch' })}>
                  {t('tabletop.cham.catch', { name: names[state.unsafe!] })}
                </motion.button>
              )}
            </>
          )}
        </div>

        {/* My hand. */}
        <div className="relative mx-auto flex min-h-[clamp(6.5rem,22vw,9rem)] w-full max-w-[56rem] justify-center px-2 pb-2 land:col-start-2 land:row-start-1 land:min-h-0 land:self-end land:px-0">
          {!reduce && (took.get(seat) ?? 0) > 0 && <TookBadge key={state.moves} count={took.get(seat)!} />}
          {!reduce && skipped.has(seat) && <SkipBadge key={`s${state.moves}`} label={t('tabletop.cham.signs.skip')} className={(took.get(seat) ?? 0) > 0 ? 'top-6' : '-top-3'} />}
          <div className="flex items-end [--cw:clamp(3.6rem,14vw,5.6rem)] land:[--cw:3.5rem]">
            <AnimatePresence initial={false}>
              {hand.map((id, i) => {
                const can = legal.has(id)
                // Tighter overlap the more cards there are.
                const overlap = hand.length > 12 ? 0.68 : hand.length > 8 ? 0.58 : hand.length > 5 ? 0.45 : 0.25
                const angle = (i - (hand.length - 1) / 2) * Math.min(4, 40 / hand.length)
                return (
                  <motion.button
                    key={id}
                    layoutId={`cham-${id}`}
                    type="button"
                    onClick={() => play(id)}
                    disabled={!can}
                    initial={reduce ? false : { y: -260, opacity: 0, rotate: -20 }}
                    animate={{ y: can ? -10 : 0, opacity: 1, rotate: angle }}
                    exit={{ opacity: 0, scale: 0.6 }}
                    whileHover={can ? { y: -26 } : undefined}
                    transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                    className={cx('relative w-[var(--cw)] shrink-0 origin-bottom', can ? 'cursor-pointer' : 'cursor-default')}
                    style={{ marginLeft: i === 0 ? 0 : `calc(var(--cw) * -${overlap})`, zIndex: i }}
                    aria-label={`${t(`tabletop.cham.colors.${cardOf(id).color}`)} ${({ S: t('tabletop.cham.signs.skip'), T: t('tabletop.cham.signs.turn'), '+': '+2', W: t('tabletop.cham.signs.wild'), F: '+4' } as Record<string, string>)[cardOf(id).sign] ?? cardOf(id).sign}`}
                  >
                    <ChamCard id={id} className="w-full" dim={canMove && !can} glow={can} />
                  </motion.button>
                )
              })}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* A chameleon: which colour now. */}
      <Modal open={picking !== null} onClose={() => setPicking(null)} title={t('tabletop.cham.pickColor')}>
        <div className="grid grid-cols-2 gap-3">
          {COLORS.map((c) => (
            <motion.button
              key={c}
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={() => chooseColor(c)}
              className="flex h-24 flex-col items-center justify-center gap-1 rounded-card text-lg font-bold text-white shadow-lg"
              style={{ background: `linear-gradient(135deg, ${CHAM_COLORS[c].light}, ${CHAM_COLORS[c].main} 40%, ${CHAM_COLORS[c].dark})` }}
            >
              <ChameleonMark className="h-8 w-11" colors={[CHAM_COLORS[c].light, CHAM_COLORS[c].main, CHAM_COLORS[c].main, CHAM_COLORS[c].dark]} />
              {t(`tabletop.cham.colors.${c}`)}
            </motion.button>
          ))}
        </div>
      </Modal>

      {/* Seven: whose hand to swap with. */}
      <Modal open={targeting !== null} onClose={() => setTargeting(null)} title={t('tabletop.cham.swapWith')}>
        <div className="flex flex-col gap-2">
          {others.map((p) => (
            <button
              key={p}
              type="button"
              className="flex items-center justify-between rounded-control border border-line bg-surface p-3 text-left hover:border-accent/50"
              onClick={() => {
                const card = targeting!.card
                setTargeting(null)
                onMove({ kind: 'play', card, target: p, call: callArmed })
              }}
            >
              <span className="flex items-center gap-2 font-semibold">
                {avatars[p]}
                {names[p]}
              </span>
              <span className="text-sm text-muted">{t('tabletop.cham.cards', { count: state.hands[p]!.length })}</span>
            </button>
          ))}
        </div>
      </Modal>
    </LayoutGroup>
  )
}

/** Another player: their cards face down in a fan, their name, and how many they hold. */
function Opponent({ place, name, avatar, count, active, unsafe, called, took, tookKey, skipped, talk }: { place: 'top' | 'left' | 'right'; name: string; avatar: ReactNode; count: number; active: boolean; unsafe: boolean; called: boolean; took: number; tookKey: number; skipped: boolean; talk: ReactNode }) {
  const { t } = useTranslation()
  const shown = Math.min(count, 12)
  // A gentle fan (at most 24° each way): the end cards dip less, so they stay clear of the name.
  const step = shown > 1 ? Math.min(8, 48 / (shown - 1)) : 0
  // The side players sit at the table's sides, against the rail: the name along the rail, the
  // hand turned to face the middle.
  const pos = place === 'top' ? 'top-[2%] left-1/2 -translate-x-1/2' : place === 'left' ? 'top-[42%] left-[3%] -translate-y-1/2' : 'top-[42%] right-[3%] -translate-y-1/2'
  const side = place !== 'top'
  return (
    <div className={cx('absolute flex items-center gap-1.5', talk ? 'z-[6]' : 'z-[1]', side ? 'flex-row' : 'flex-col', pos)}>
      {/* What the bot says, by its seat (the bubble keeps itself on the screen). */}
      {talk}
      {/* Badges over the hand: at the sides kept on the table's side of the player, never past the rail. */}
      {took > 0 && <TookBadge key={tookKey} count={took} className={cx(place === 'top' ? (skipped ? 'top-full mt-1 -translate-x-[110%]!' : 'top-full mt-1') : 'top-[12%]', place === 'left' && 'left-0! translate-x-0!', place === 'right' && 'right-0 left-auto! translate-x-0!')} />}
      {skipped && <SkipBadge key={`s${tookKey}`} label={t('tabletop.cham.signs.skip')} className={cx(place === 'top' ? (took > 0 ? 'top-full mt-2 translate-x-[6%]!' : 'top-full mt-1') : took > 0 ? 'top-[48%]' : 'top-[22%]', place === 'left' && 'left-0! translate-x-0!', place === 'right' && 'right-0 left-auto! translate-x-0!')} />}
      {/* A side hand: its box takes the turned fan's size, and the fan inside is turned a quarter, the
          cards' tops toward the middle of the table. */}
      <div className={cx('relative', side && 'h-[clamp(4rem,13vw,6.5rem)] w-[clamp(2.2rem,7vw,3.6rem)]')}>
      <motion.div
        className={cx(side ? 'absolute top-1/2 left-1/2 h-[clamp(2.2rem,7vw,3.6rem)] w-[clamp(4rem,13vw,6.5rem)] -translate-1/2' : 'relative h-[clamp(2.6rem,9vw,4.4rem)] w-[clamp(5rem,18vw,8.5rem)]')}
        // Every hand faces the middle: the top one upside down, the side ones a quarter turned.
        style={{ rotate: place === 'left' ? 90 : place === 'right' ? -90 : 180 }}
        animate={{ y: active ? [0, -3, 0] : 0, opacity: skipped ? [1, 0.45, 0.45, 1] : 1 }}
        transition={{ y: { duration: 1.4, repeat: active ? Infinity : 0 }, opacity: { duration: 2.2, delay: 0.2, times: [0, 0.2, 0.75, 1] } }}
      >
        <AnimatePresence initial={false}>
          {Array.from({ length: shown }, (_, k) => (
            <motion.span
              key={k}
              className="absolute bottom-[30%] left-1/2 w-[34%]"
              style={{ transformOrigin: '50% 260%' }}
              initial={{ opacity: 0, y: -30, x: '-50%' }}
              animate={{ opacity: 1, y: 0, x: '-50%', rotate: (k - (shown - 1) / 2) * step }}
              exit={{ opacity: 0, y: 40, scale: 0.6 }}
              transition={{ type: 'spring', stiffness: 260, damping: 22 }}
            >
              <ChamCard back className="w-full" />
            </motion.span>
          ))}
        </AnimatePresence>
      </motion.div>
      </div>
      {/* The name, at the rail and read from outside the table: along it at the sides (down on the
          left, up on the right), upside down at the top. */}
      <span
        className={cx(
          'inline-flex items-center gap-1.5 rounded-full text-xs font-semibold backdrop-blur',
          side ? 'max-h-[9.5rem] px-1 pt-1 pb-2.5 leading-none [writing-mode:vertical-rl]' : 'max-w-[9.5rem] py-0.5 pr-2.5 pl-0.5',
          (place === 'left' || place === 'top') && 'order-first',
          (place === 'right' || place === 'top') && 'rotate-180',
          active ? 'bg-white text-[#1b5e3c]' : 'bg-black/40 text-white',
        )}
      >
        {avatar && <span className={cx('grid shrink-0 place-items-center [&>*]:size-5! [&_img]:size-5! [&_svg]:size-5!', place === 'right' && 'rotate-180')}>{avatar}</span>}
        {/* With the face showing who it is, "(bot)" isn't needed: the tag stays short. */}
        <span className="truncate">{avatar ? name.replace(/\s*\(.*\)\s*$/, '') : name}</span>
        <span className="tabular-nums opacity-80">{count}</span>
      </span>
      {(unsafe || called) && count === 1 && (
        <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className={cx('rounded-full px-2 py-0.5 text-[0.65rem] font-black whitespace-nowrap', side && 'absolute -bottom-6 left-1/2 -translate-x-1/2', called ? 'bg-[#f5b301] text-[#2a2540]' : 'bg-[#ef4444] text-white')}>
          {called ? t('tabletop.cham.lastCard') : t('tabletop.cham.forgot')}
        </motion.span>
      )}
    </div>
  )
}
