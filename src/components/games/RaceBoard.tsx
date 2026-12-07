import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Loader2, Zap } from '../icons'
import { Card } from '../ui'
import { PersonAvatar } from '../community/People'
import { useSound } from '../../lib/cosmetics'
import { cx } from '../../lib/cx'
import { RACE_SECONDS, rooms, seeded, type RaceRow, type Room } from '../../lib/rooms'

/** The word of question q and four translations to pick from, the same on every screen. */
export function raceQuestion(room: Pick<Room, 'id' | 'words'>, q: number): { word: string; options: string[] } {
  const words = room.words
  const word = words[q % words.length]!
  const random = seeded(`${room.id}:${q}`)
  const others = [...new Set(words.map((w) => w.translation).filter((tr) => tr !== word.translation))]
  for (let i = others.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[others[i], others[j]] = [others[j]!, others[i]!]
  }
  const options = [word.translation, ...others.slice(0, 3)]
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[options[i], options[j]] = [options[j]!, options[i]!]
  }
  return { word: word.word, options }
}

/**
 * A race: everyone sees the same word at the same moment; the first right answer takes the point
 * and the next word comes. A wrong pick locks you out of that word. Ten words.
 */
export function RaceBoard({ room }: { room: Room }) {
  const { t } = useTranslation()
  const sound = useSound()
  const [rows, setRows] = useState<RaceRow[]>([])
  // Time is the server's: each read says what its clock showed, and the gap to this device's clock
  // (half the round trip taken off) is kept, so a phone a few seconds off still counts in step.
  const offset = useRef(0)
  const serverNow = () => Date.now() + offset.current
  const [now, setNow] = useState(serverNow)
  // My pick, and the verdict as soon as the server gives it (right / wrong), before the others' screens catch up.
  const [picked, setPicked] = useState<{ q: number; option: string; right?: boolean } | null>(null)
  const loading = useRef(false)
  const again = useRef(false)
  const nudge = useRef<() => void>(() => {})

  const load = useCallback(async () => {
    // A change that arrives while a read is under way is read again right after it, not lost.
    if (loading.current) {
      again.current = true
      return
    }
    loading.current = true
    try {
      do {
        again.current = false
        const sent = Date.now()
        const state = await rooms.raceState(room.id)
        if (!state) continue
        const back = Date.now()
        offset.current = Date.parse(state.now) - (sent + back) / 2
        setRows(state.rows)
      } while (again.current)
    } catch {
      // The next change or tick tries again.
    } finally {
      loading.current = false
    }
  }, [room.id])

  useEffect(() => {
    void load()
    const watch = rooms.watchRace(room.id, () => void load())
    nudge.current = watch.nudge
    const tick = setInterval(() => setNow(Date.now() + offset.current), 100)
    const safety = setInterval(() => document.visibilityState === 'visible' && void load(), 3000)
    return () => {
      watch.stop()
      clearInterval(tick)
      clearInterval(safety)
    }
  }, [room.id, load])

  const current = rows.at(-1)
  const total = Math.min(10, room.words.length)
  const question = useMemo(() => (current ? raceQuestion(room, current.q) : null), [room, current?.q]) // eslint-disable-line react-hooks/exhaustive-deps
  const opensIn = current ? Date.parse(current.opens_at) - now : 0
  const open = current && !current.closed_at && opensIn <= 0
  const secondsLeft = current ? Math.max(0, Math.ceil(RACE_SECONDS - (now - Date.parse(current.opens_at)) / 1000)) : RACE_SECONDS
  const lockedOut = Boolean(current && (current.wrong.includes(room.me) || (picked?.q === current.q && !current.closed_at)))

  // A question nobody answers in time: anyone may move the race on.
  const skipped = useRef(-1)
  useEffect(() => {
    if (!current || current.closed_at || secondsLeft > 0 || skipped.current === current.q) return
    skipped.current = current.q
    void rooms
      .raceSkip(room.id, current.q)
      .then(() => {
        nudge.current()
        return load()
      })
      .catch(() => {})
  }, [current, secondsLeft, room.id, load])

  // A sound when a question closes: mine or someone else's.
  const heard = useRef(-1)
  useEffect(() => {
    if (!current?.closed_at || heard.current === current.q) return
    heard.current = current.q
    if (current.winner === room.me) sound('coin')
  }, [current, room.me, sound])

  async function choose(option: string) {
    if (!current || !open || lockedOut) return
    setPicked({ q: current.q, option })
    try {
      const result = await rooms.raceAnswer(room.id, current.q, option)
      if (result.right === null) setPicked(null) // too early or already over: no harm done
      else {
        setPicked({ q: current.q, option, right: result.right })
        sound(result.right ? 'correct' : 'wrong')
        nudge.current()
      }
    } catch {
      setPicked(null)
    }
    void load()
  }

  const players = room.players.filter((p) => p.state === 'joined')
  const wins = (id: string) => rows.filter((r) => r.winner === id).length
  const truth = current ? room.words[current.q % room.words.length]!.translation : ''
  const winner = current?.winner ? players.find((p) => p.user.id === current.winner) : null
  const previous = rows.length > 1 ? rows.at(-2)! : null
  const previousQuestion = previous ? raceQuestion(room, previous.q) : null
  const previousTruth = previous ? room.words[previous.q % room.words.length]!.translation : ''
  const previousWinner = previous?.winner ? players.find((p) => p.user.id === previous.winner) : null

  if (!current || !question) {
    return (
      <Card className="grid min-h-48 place-items-center">
        <Loader2 className="size-8 animate-spin text-accent" />
      </Card>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2" aria-live="polite">
        {players.map((p) => (
          <span key={p.user.id} className={cx('inline-flex items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-sm', p.user.id === room.me ? 'border-accent/50 bg-accent/10' : 'border-line bg-surface')}>
            <PersonAvatar user={p.user} size={24} />
            <span className="max-w-28 truncate font-semibold">{p.user.display_name}</span>
            <span className="font-display font-semibold tabular-nums">{wins(p.user.id)}</span>
          </span>
        ))}
      </div>

      <Card glow className="flex flex-col gap-5">
        <div className="flex items-center justify-between text-sm text-muted">
          <span className="font-semibold">{t('rooms.race.question', { n: current.q + 1, total })}</span>
          {open && (
            <span className={cx('inline-flex items-center gap-1 font-semibold tabular-nums', secondsLeft <= 3 && 'text-danger')}>
              <Zap className="size-4" />
              {secondsLeft}
            </span>
          )}
        </div>

        {opensIn > 0 && previous && previousQuestion ? (
          // Between two words: the last one stays up with its right answer and who was first, so a
          // player who missed it sees why; the next word's countdown runs in the corner.
          <>
            <p lang="en" className="text-center font-display text-3xl font-semibold break-words sm:text-4xl">
              {previousQuestion.word}
            </p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {previousQuestion.options.map((option) => {
                const right = option === previousTruth
                const mine = picked?.q === previous.q && picked.option === option
                return (
                  <div
                    key={option}
                    lang="uk"
                    className={cx('min-h-14 rounded-control border px-4 py-3 font-semibold break-words', right ? 'is-right' : mine ? 'is-wrong' : 'border-line bg-surface opacity-50')}
                  >
                    {option}
                  </div>
                )
              })}
            </div>
            <p className="flex min-h-5 items-center justify-center gap-3 text-center text-sm font-semibold" aria-live="polite">
              {previousWinner ? (
                previousWinner.user.id === room.me ? (
                  <span className="text-success">{t('rooms.race.you')}</span>
                ) : (
                  <span className="text-muted">{t('rooms.race.first', { name: previousWinner.user.display_name })}</span>
                )
              ) : (
                <span className="text-muted">{t('rooms.race.nobody')}</span>
              )}
              <span key={Math.ceil(opensIn / 1000)} className="react-pop rounded-full bg-accent/15 px-2.5 py-0.5 text-accent tabular-nums">
                {t('rooms.race.nextIn', { count: Math.ceil(opensIn / 1000) })}
              </span>
            </p>
          </>
        ) : opensIn > 0 ? (
          <div className="grid min-h-40 place-items-center">
            <span key={Math.ceil(opensIn / 1000)} className="react-pop font-display text-6xl font-semibold text-accent tabular-nums">
              {Math.ceil(opensIn / 1000)}
            </span>
          </div>
        ) : (
          <>
            <p lang="en" className="text-center font-display text-3xl font-semibold break-words sm:text-4xl">
              {question.word}
            </p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {question.options.map((option) => {
                const closed = Boolean(current.closed_at)
                const mine = picked?.q === current.q && picked.option === option
                const verdict = mine ? picked.right : undefined
                return (
                  <button
                    key={option}
                    type="button"
                    lang="uk"
                    disabled={closed || lockedOut}
                    onClick={() => void choose(option)}
                    className={cx(
                      'min-h-14 rounded-control border px-4 py-3 text-left font-semibold break-words transition-colors',
                      (closed || verdict === true) && option === truth ? 'is-right' : mine && (verdict === false || closed || current.wrong.includes(room.me)) ? 'is-wrong' : mine ? 'border-accent bg-accent/10' : 'border-line bg-surface hover:border-accent/60',
                      lockedOut && !closed && !mine && 'opacity-50',
                    )}
                  >
                    {option}
                  </button>
                )
              })}
            </div>
            <p className="min-h-5 text-center text-sm font-semibold" aria-live="polite">
              {current.closed_at
                ? winner
                  ? winner.user.id === room.me
                    ? <span className="text-success">{t('rooms.race.you')}</span>
                    : <span className="text-muted">{t('rooms.race.first', { name: winner.user.display_name })}</span>
                  : <span className="text-muted">{t('rooms.race.nobody')}</span>
                : lockedOut
                  ? <span className="text-muted">{t('rooms.race.locked')}</span>
                  : null}
            </p>
          </>
        )}
      </Card>
    </div>
  )
}
