import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion } from 'motion/react'
import { Eye, MessageCircle, Send, SmilePlus } from '../icons'
import { Modal } from '../Modal'
import { Reaction as Emoji } from './Reaction'
import { PersonAvatar } from '../community/People'
import { cx } from '../../lib/cx'
import type { PublicCard } from '../../lib/community'
import { GAME_REACTIONS, type BoardLine } from '../../lib/board/matches'

export type Flash = { key: number; from: string; emoji: string }

/**
 * Talking during an online game: reactions to flash at the other players (they float up over the
 * game for a moment) and a small chat, both behind two round buttons in the corner.
 */
export function GameSocial({
  me,
  people,
  lines,
  flashes,
  onReact,
  onSay,
  watching = false,
  onInvite,
}: {
  me: string
  people: PublicCard[]
  lines: BoardLine[]
  flashes: Flash[]
  onReact: (emoji: string) => void
  onSay: (text: string) => Promise<boolean>
  /** Watching someone's game: reactions yes, writing in the chat no. */
  watching?: boolean
  /** A player can invite friends to watch. */
  onInvite?: () => void
}) {
  const { t } = useTranslation()
  const [picking, setPicking] = useState(false)
  const [chatting, setChatting] = useState(false)
  const [text, setText] = useState('')
  const [seen, setSeen] = useState(lines.length)
  const [cooling, setCooling] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  const unread = chatting ? 0 : Math.max(0, lines.filter((l) => l.user_id !== me).length - seen)

  useEffect(() => {
    if (chatting) setSeen(lines.filter((l) => l.user_id !== me).length)
  }, [chatting, lines, me])
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight })
  }, [lines.length, chatting])

  const person = (id: string) => people.find((p) => p.id === id)

  function react(emoji: string) {
    if (cooling) return
    onReact(emoji)
    setPicking(false)
    // One reaction a second and a half: enough to say something, not enough to flood.
    setCooling(true)
    window.setTimeout(() => setCooling(false), 1500)
  }

  async function send(event: FormEvent) {
    event.preventDefault()
    const body = text.trim()
    if (!body) return
    if (await onSay(body)) setText('')
  }

  return (
    <>
      {/* Reactions float up over the game: mine from the bottom right, the others' from the top. */}
      <div className="pointer-events-none fixed inset-0 z-30 overflow-hidden" aria-live="polite">
        <AnimatePresence>
          {flashes.map((f) => {
            const mine = f.from === me
            const who = person(f.from)
            return (
              <motion.div
                key={f.key}
                initial={{ opacity: 0, y: mine ? 40 : -40, scale: 0.6 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: mine ? -60 : 60, scale: 0.8 }}
                transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                className={cx('absolute flex flex-col items-center gap-1', mine ? 'right-8 bottom-40 lg:bottom-28' : 'top-28 left-1/2 -translate-x-1/2')}
              >
                <span className="grid size-16 place-items-center rounded-full bg-elevated/90 text-4xl shadow-xl ring-1 ring-line backdrop-blur">
                  <Emoji e={f.emoji} className="size-10" />
                </span>
                {!mine && who && <span className="rounded-full bg-elevated/90 px-2 py-0.5 text-xs font-semibold shadow">{who.display_name}</span>}
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>

      <div className="fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 flex flex-col items-end gap-2 lg:right-6 lg:bottom-6">
        <AnimatePresence>
          {picking && (
            <motion.div initial={{ opacity: 0, y: 8, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.95 }} className="grid grid-cols-4 gap-1 rounded-card border border-line bg-elevated p-2 shadow-xl" role="group" aria-label={t('tabletop.social.reactions')}>
              {GAME_REACTIONS.map((emoji) => (
                <button key={emoji} type="button" disabled={cooling} onClick={() => react(emoji)} className="grid size-11 place-items-center rounded-full text-2xl transition-transform hover:scale-125 disabled:opacity-50" aria-label={emoji}>
                  <Emoji e={emoji} className="size-7" />
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
        <div className="flex gap-2">
          {onInvite && (
            <button type="button" onClick={onInvite} aria-label={t('tabletop.watch.invite')} title={t('tabletop.watch.invite')} className="grid size-12 place-items-center rounded-full border border-line bg-elevated/90 text-fg shadow-lg backdrop-blur hover:border-accent">
              <Eye className="size-6" />
            </button>
          )}
          <button type="button" onClick={() => setPicking((v) => !v)} aria-expanded={picking} aria-label={t('tabletop.social.reactions')} title={t('tabletop.social.reactions')} className={cx('grid size-12 place-items-center rounded-full border shadow-lg backdrop-blur transition-colors', picking ? 'border-accent bg-accent text-on-accent' : 'border-line bg-elevated/90 text-fg hover:border-accent')}>
            <SmilePlus className="size-6" />
          </button>
          <button type="button" onClick={() => setChatting(true)} aria-label={t('tabletop.social.chat')} title={t('tabletop.social.chat')} className="relative grid size-12 place-items-center rounded-full border border-line bg-elevated/90 text-fg shadow-lg backdrop-blur hover:border-accent">
            <MessageCircle className="size-6" />
            {unread > 0 && <span className="absolute -top-1 -right-1 grid min-w-5 place-items-center rounded-full bg-danger px-1 text-xs font-bold text-white">{unread}</span>}
          </button>
        </div>
      </div>

      <Modal open={chatting} onClose={() => setChatting(false)} title={t('tabletop.social.chat')}>
        <div className="flex flex-col gap-3">
          <div ref={list} className="flex max-h-[50dvh] min-h-40 flex-col gap-2 overflow-y-auto pr-1">
            {lines.length === 0 && <p className="py-8 text-center text-sm text-subtle">{t('tabletop.social.empty')}</p>}
            {lines.map((line) => {
              const mine = line.user_id === me
              const who = person(line.user_id)
              return (
                <div key={line.id} className={cx('flex items-end gap-2', mine && 'flex-row-reverse')}>
                  {!mine && who && <PersonAvatar user={who} size={28} />}
                  <p className={cx('max-w-[75%] rounded-2xl px-3 py-2 text-sm break-words', mine ? 'bg-accent text-on-accent' : 'bg-surface')}>{line.body}</p>
                </div>
              )
            })}
          </div>
          {watching ? (
            <p className="text-xs text-subtle">{t('tabletop.watch.readOnly')}</p>
          ) : (
          <>
          <div className="flex flex-wrap gap-1">
            {GAME_REACTIONS.slice(0, 6).map((emoji) => (
              <button key={emoji} type="button" onClick={() => setText((v) => (v + emoji).slice(0, 200))} className="grid size-9 place-items-center rounded-full hover:bg-surface" aria-label={emoji}>
                <Emoji e={emoji} className="size-6" />
              </button>
            ))}
          </div>
          <form onSubmit={(e) => void send(e)} className="flex gap-2">
            <input className="input flex-1" value={text} maxLength={200} onChange={(e) => setText(e.target.value)} placeholder={t('tabletop.social.placeholder')} aria-label={t('tabletop.social.placeholder')} />
            <button type="submit" className="btn btn-primary px-3" disabled={!text.trim()} aria-label={t('tabletop.social.send')}>
              <Send className="size-4" />
            </button>
          </form>
          <p className="text-xs text-subtle">{t('tabletop.social.rules')}</p>
          </>
          )}
        </div>
      </Modal>
    </>
  )
}
