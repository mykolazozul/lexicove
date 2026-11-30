import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { BookOpen, Check, Clock, Flame, Layers, Plus, Sparkles, Volume2 } from '../icons'

const EASE = [0.22, 1, 0.36, 1] as const

type DemoCard = { word: string; ipa: string; level: string; pos: string; tr: string; alts: string[]; example: string; exampleTr: string }

/** Where the demo is: pointing, picking, the AI reading, the card, and the word added. */
type Step = 'point' | 'pick' | 'read' | 'card' | 'added'
const STEPS: Array<{ step: Step; ms: number }> = [
  { step: 'point', ms: 1000 },
  { step: 'pick', ms: 800 },
  { step: 'read', ms: 1300 },
  { step: 'card', ms: 2600 },
  { step: 'added', ms: 2000 },
]

/** A window of the app, drawn: a frame with a title bar around a mock screen. */
function Frame({ children, title }: { children: ReactNode; title: string }) {
  return (
    <div aria-hidden="true" className="overflow-hidden rounded-2xl border border-line bg-elevated shadow-2xl shadow-black/30">
      <div className="flex items-center gap-1.5 border-b border-line px-4 py-3">
        <span className="size-2.5 rounded-full bg-danger/70" />
        <span className="size-2.5 rounded-full bg-coin/70" />
        <span className="size-2.5 rounded-full bg-success/70" />
        <span className="ml-3 truncate text-xs font-medium text-subtle">{title}</span>
      </div>
      {children}
    </div>
  )
}

const underline = 'underline decoration-violet-400/70 decoration-dotted underline-offset-4'

/**
 * The reader, played out: a finger goes to a phrase in the book and picks it, the AI reads the
 * sentence, the card fills in (level, part of speech, other translations, an example), "Add" is
 * pressed and the word joins the table, underlined from then on. Then the next word.
 */
export function ReaderDemo() {
  const { t } = useTranslation()
  const reduce = useReducedMotion()
  const cards = t('about.mock.cards', { returnObjects: true }) as DemoCard[]
  const [turn, setTurn] = useState(0)
  const [stepIndex, setStepIndex] = useState(reduce ? 3 : 0)
  const box = useRef<HTMLDivElement>(null)
  const targets = useRef<Array<HTMLSpanElement | null>>([])
  const [spot, setSpot] = useState<{ x: number; y: number; w: number; h: number } | null>(null)
  const which = turn % 2
  const step = STEPS[stepIndex]!.step
  const card = Array.isArray(cards) ? (cards[which] ?? cards[0]) : undefined
  const added = turn + (step === 'added' ? 1 : 0)

  useEffect(() => {
    if (reduce) return
    const timer = setTimeout(() => {
      if (stepIndex === STEPS.length - 1) {
        setTurn((n) => n + 1)
        setStepIndex(0)
      } else setStepIndex((i) => i + 1)
    }, STEPS[stepIndex]!.ms)
    return () => clearTimeout(timer)
  }, [stepIndex, reduce])

  // Where the picked words are inside the window, for the finger and the highlight.
  useLayoutEffect(() => {
    const place = () => {
      const el = targets.current[which]
      const root = box.current
      if (!el || !root) return
      const a = el.getBoundingClientRect()
      const b = root.getBoundingClientRect()
      setSpot({ x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height })
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [which])

  const picked = step !== 'point'
  const showCard = step === 'read' || step === 'card' || step === 'added'
  // A word is in the table once it was added (the other one after its own turn).
  const known = (n: number) => !(which === n && picked && step !== 'added') && (turn > n || (turn === n && step === 'added'))

  return (
    <div className="relative">
      <Frame title={`Who Moved My Cheese? · ${t('about.mock.book')}`}>
        <div ref={box} className="relative h-[460px] overflow-hidden bg-[#161618] p-6 sm:p-8">
          <div className="mb-5 flex items-center gap-2 text-xs text-[#a1a1aa]">
            <span className="rounded-full bg-white/5 px-2.5 py-1 tabular-nums">2 / 32</span>
            <span className="h-1 flex-1 overflow-hidden rounded-full bg-white/5">
              <span className="block h-full w-[7%] rounded-full bg-accent/70" />
            </span>
            <motion.span
              key={added}
              className="inline-flex items-center gap-1 rounded-full bg-white/5 px-2.5 py-1 font-semibold text-[#e4e4e7] tabular-nums"
              initial={{ scale: reduce ? 1 : 1.3 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.5, ease: EASE }}
            >
              <BookOpen className="size-3.5" />
              {added}
            </motion.span>
          </div>

          <p lang="en" className="max-w-[34ch] font-serif text-lg leading-relaxed text-[#e4e4e7]">
            They had to{' '}
            <span ref={(el) => void (targets.current[0] = el)} className={known(0) ? underline : undefined}>
              deal with
            </span>{' '}
            change. Haw looked forward to it, and set off down the{' '}
            <span ref={(el) => void (targets.current[1] = el)} className={known(1) ? underline : undefined}>
              corridor
            </span>
            , ready for the maze.
          </p>
          <p lang="en" className="mt-4 max-w-[34ch] font-serif text-lg leading-relaxed text-[#e4e4e7]/45">
            <span className={underline}>Sniff</span> and Scurry had already gone.
          </p>
          <div className="mt-5 max-w-[34ch] space-y-2 opacity-60">
            <div className="h-2 w-full rounded bg-white/5" />
            <div className="h-2 w-11/12 rounded bg-white/5" />
            <div className="h-2 w-3/4 rounded bg-white/5" />
          </div>

          {/* The selection sweeping over the phrase. */}
          {spot && (
            <motion.span
              className="pointer-events-none absolute origin-left rounded bg-accent/40"
              style={{ left: spot.x, top: spot.y, width: spot.w, height: spot.h }}
              initial={false}
              animate={{ scaleX: picked ? 1 : 0, opacity: picked && step !== 'added' ? 1 : 0 }}
              transition={{ duration: picked ? 0.5 : 0.3, ease: EASE }}
            />
          )}

          {/* The finger: comes to the phrase, taps it, and goes. */}
          {spot && !reduce && (
            <motion.div
              className="pointer-events-none absolute top-0 left-0 z-10"
              initial={{ x: spot.x + 160, y: spot.y + 140, opacity: 0 }}
              animate={{
                x: spot.x + spot.w * 0.55,
                y: spot.y + spot.h * 0.75,
                opacity: step === 'point' || step === 'pick' ? 1 : 0,
                scale: step === 'pick' ? 0.85 : 1,
              }}
              transition={{ duration: 0.8, ease: EASE }}
            >
              <span className="absolute -top-3 -left-3 size-6 rounded-full bg-white/25" />
              {step === 'pick' && (
                <motion.span
                  className="absolute -top-5 -left-5 size-10 rounded-full border-2 border-white/60"
                  initial={{ scale: 0.4, opacity: 1 }}
                  animate={{ scale: 1.4, opacity: 0 }}
                  transition={{ duration: 0.7, ease: EASE }}
                />
              )}
              <span className="block size-3 -translate-x-1.5 -translate-y-1.5 rounded-full bg-white shadow-lg" />
            </motion.div>
          )}

          <AnimatePresence mode="wait">
            {showCard && card && (
              <motion.div
                key={`card-${which}-${turn}`}
                className="absolute right-4 bottom-4 left-4 rounded-2xl border border-white/10 bg-[#1c1c1f] p-4 shadow-2xl sm:left-auto sm:w-[310px]"
                initial={{ opacity: 0, y: reduce ? 0 : 28 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: reduce ? 0 : 16 }}
                transition={{ duration: 0.55, ease: EASE }}
              >
                <div className="flex items-center gap-2">
                  <span lang="en" className="font-display text-xl font-semibold text-[#e4e4e7]">
                    {card.word}
                  </span>
                  <Volume2 className="size-4 text-[#a1a1aa]" />
                  <span className="ml-auto rounded-full bg-accent/20 px-2 py-0.5 text-[11px] font-semibold text-violet-300">{card.level}</span>
                </div>
                <div className="mt-0.5 text-xs text-[#a1a1aa]">
                  {card.ipa} · {card.pos}
                </div>
                {step === 'read' ? (
                  <div className="mt-3 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs text-violet-300">
                      <Sparkles className="size-3.5 animate-pulse" />
                      {t('about.mock.reading')}
                    </div>
                    <div className="h-3 w-2/3 animate-pulse rounded bg-white/10" />
                    <div className="h-2.5 w-full animate-pulse rounded bg-white/5" />
                    <div className="h-2.5 w-5/6 animate-pulse rounded bg-white/5" />
                  </div>
                ) : (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4, ease: EASE }}>
                    <div className="mt-2 flex items-center gap-1.5 text-base font-semibold text-[#e4e4e7]">
                      {card.tr}
                      <Sparkles className="size-3.5 text-violet-300" />
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {card.alts.map((alt) => (
                        <span key={alt} className="rounded-full bg-white/5 px-2 py-0.5 text-[11px] text-[#c4c4cc]">
                          {alt}
                        </span>
                      ))}
                    </div>
                    <div className="mt-3 rounded-xl bg-white/5 p-2.5 text-xs leading-relaxed">
                      <div lang="en" className="text-[#e4e4e7]">
                        {card.example}
                      </div>
                      <div className="mt-0.5 text-[#a1a1aa]">{card.exampleTr}</div>
                    </div>
                    <div className="mt-3 flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs text-[#a1a1aa]">
                        <Clock className="size-3.5" />
                        {t('about.mock.later')}
                      </span>
                      <motion.span
                        className={`ml-auto inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-white transition-colors duration-300 ${step === 'added' ? 'bg-success' : 'bg-accent'}`}
                        animate={{ scale: step === 'added' ? [1, 0.92, 1] : 1 }}
                        transition={{ duration: 0.4, ease: EASE }}
                      >
                        {step === 'added' ? <Check className="size-3.5" /> : <Plus className="size-3.5" />}
                        {step === 'added' ? t('about.mock.addedShort') : t('about.mock.add')}
                      </motion.span>
                    </div>
                  </motion.div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* "Added to your table", for a moment. */}
          <AnimatePresence>
            {step === 'added' && (
              <motion.div
                key={`toast-${turn}`}
                className="absolute top-14 left-1/2 z-20 -translate-x-1/2"
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.4, ease: EASE }}
              >
                <span className="inline-flex items-center gap-1.5 rounded-full bg-success px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-white shadow-lg">
                  <Check className="size-3.5" />
                  {t('about.mock.added')}
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </Frame>

      {/* Little things around the window (wide screens). */}
      <Badge className="-top-4 -left-6" drift={-6} duration={4}>
        <Sparkles className="size-3.5 text-accent" />
        Gemini
      </Badge>
      <Badge className="-bottom-5 -left-8" drift={6} duration={5}>
        <Flame className="size-3.5 text-fire" />
        23 {t('about.mock.streak')}
      </Badge>
      <Badge className="top-1/3 -right-6" drift={-8} duration={4.5}>
        <Layers className="size-3.5 text-success" />
        {t('about.mock.synced')}
      </Badge>
    </div>
  )
}

function Badge({ children, className, drift, duration }: { children: ReactNode; className: string; drift: number; duration: number }) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      aria-hidden="true"
      className={`absolute hidden items-center gap-1.5 rounded-full border border-line bg-elevated px-3 py-1.5 text-xs font-semibold shadow-xl lg:inline-flex ${className}`}
      animate={reduce ? undefined : { y: [0, drift, 0] }}
      transition={{ duration, repeat: Infinity, ease: 'easeInOut' }}
    >
      {children}
    </motion.div>
  )
}
