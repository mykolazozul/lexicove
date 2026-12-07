import { useEffect, useId, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion } from 'motion/react'
import { Bell, CheckCheck, MessageCircle, X } from './icons'
import { PersonAvatar } from './community/People'
import { cx } from '../lib/cx'
import { ago, isUrgent, noteView, useNotes, type Note } from '../lib/notes'
import { useProfile } from '../stores/profile'
import { Emoji } from './Emoji'
import { EmojiText } from './Emoji'

/**
 * The bell in the header: how many notes are unread, and the list of them in a panel that slides
 * in from the right edge (like a desktop's notification centre). Opening a note marks it read and
 * goes where it leads; a note from someone can also open the chat with them.
 */
export function NotificationBell() {
  const { t } = useTranslation()
  const { unread, items, load } = useNotes()
  // Urgent notes are counted; light ones only show a dot.
  const urgent = items.filter((n) => !n.read && isUrgent(n)).length
  const [open, setOpen] = useState(false)

  useEffect(() => {
    void load()
  }, [load])

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true)
          void load()
        }}
        aria-label={unread ? t('notes.titleUnread', { count: unread }) : t('notes.title')}
        title={t('notes.title')}
        className="relative grid size-9 place-items-center rounded-full text-fg/85 transition-colors duration-300 hover:bg-surface hover:text-fg sm:size-10"
      >
        <Bell className="size-5" />
        {urgent > 0 ? (
          <span className="bg-gradient-accent absolute top-0.5 right-0.5 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[0.625rem] leading-none font-bold text-on-accent shadow-[0_0_10px_var(--accent)] ring-2 ring-bg tabular-nums">
            {urgent > 9 ? '9+' : urgent}
          </span>
        ) : (
          unread > 0 && <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-accent shadow-[0_0_8px_var(--accent)] ring-2 ring-bg" aria-hidden="true" />
        )}
      </button>
      <NotificationPanel open={open} onClose={() => setOpen(false)} />
    </>
  )
}

function NotificationPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, i18n } = useTranslation()
  const titleId = useId()
  const { items, unread, loaded, markRead } = useNotes()
  const [filter, setFilter] = useState<'all' | 'unread'>('all')
  const shown = filter === 'unread' ? items.filter((n) => !n.read) : items

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[90]">
          <motion.div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 420, damping: 40 }}
            className="pt-safe absolute top-0 right-0 flex h-full w-full max-w-sm flex-col overflow-hidden border-l border-accent/25 bg-[radial-gradient(120%_60%_at_100%_0%,color-mix(in_oklab,var(--accent)_22%,transparent),transparent_60%),radial-gradient(90%_50%_at_0%_100%,color-mix(in_oklab,var(--accent-2)_14%,transparent),transparent_60%)] bg-elevated/95 shadow-[-24px_0_60px_-20px_color-mix(in_oklab,var(--accent)_45%,transparent)] backdrop-blur-2xl"
          >
            <header className="flex items-center gap-2 border-b border-line/60 px-4 py-3">
              <h2 id={titleId} className="flex-1 font-display text-lg font-semibold">
                {t('notes.title')}
              </h2>
              <button type="button" className="btn btn-ghost h-8 px-2 text-xs" disabled={unread === 0} onClick={() => void markRead()}>
                <CheckCheck className="size-4" />
                {t('notes.readAll')}
              </button>
              <button type="button" onClick={onClose} aria-label={t('common.close')} className="grid size-8 place-items-center rounded-full text-muted hover:bg-surface hover:text-fg">
                <X className="size-4" />
              </button>
            </header>
            <div role="tablist" className="flex gap-1 px-4 pt-3">
              {(['all', 'unread'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={filter === value}
                  onClick={() => setFilter(value)}
                  className={cx('rounded-full px-3 py-1 text-xs font-semibold transition-colors', filter === value ? 'bg-accent/15 text-fg' : 'text-muted hover:text-fg')}
                >
                  {value === 'all' ? t('notes.all') : t('notes.unread', { count: unread })}
                </button>
              ))}
            </div>
            <ul className="flex-1 overflow-y-auto px-2 py-2">
              {loaded && shown.length === 0 && (
                <li className="flex flex-col items-center gap-2 px-6 py-16 text-center text-sm text-muted">
                  <span className="text-4xl" aria-hidden="true">
                    <Emoji e="🔕" />
                  </span>
                  {filter === 'unread' ? t('notes.noneUnread') : t('notes.none')}
                </li>
              )}
              {shown.map((note) => (
                <NoteRow key={note.id} note={note} lang={i18n.language} onClose={onClose} />
              ))}
            </ul>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

function NoteRow({ note, lang, onClose }: { note: Note; lang: string; onClose: () => void }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const me = useProfile((s) => s.profile?.id ?? null)
  const markRead = useNotes((s) => s.markRead)
  const view = noteView(note, t, me)

  function go(to: string) {
    void markRead([note.id])
    onClose()
    void navigate(to)
  }

  return (
    <li className="relative">
      <button
        type="button"
        onClick={() => go(view.to)}
        className={cx('flex w-full items-start gap-3 rounded-card px-3 py-3 text-left transition-colors hover:bg-surface', !note.read && 'bg-accent/[0.06]')}
      >
        <span className="relative shrink-0">
          {note.user ? (
            <PersonAvatar user={note.user} size={40} />
          ) : (
            <span className="grid size-10 place-items-center rounded-full bg-gradient-to-br from-accent/30 to-accent/5 text-xl ring-1 ring-accent/30" aria-hidden="true">
              <Emoji e={view.icon} />
            </span>
          )}
          {note.user && (
            <span className="absolute -right-1 -bottom-1 grid size-5 place-items-center rounded-full bg-elevated text-xs ring-1 ring-line" aria-hidden="true">
              <Emoji e={view.icon} />
            </span>
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className={cx('block text-sm leading-snug', note.read ? 'text-muted' : 'font-medium text-fg')}><EmojiText text={view.text} /></span>
          <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-subtle">
            {ago(note.created_at, lang)}
            {view.badge && (
              <span className={cx('rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold', view.badge.live ? 'bg-success/15 text-success' : 'bg-line/60 text-muted')}>{view.badge.text}</span>
            )}
          </span>
        </span>
        {!note.read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-accent shadow-[0_0_8px_var(--accent)]" aria-label={t('notes.unreadMark')} />}
      </button>
      {view.chat && (
        <button
          type="button"
          onClick={() => go(view.chat!)}
          title={t('notes.chat')}
          aria-label={t('notes.chat')}
          className="absolute right-3 bottom-2.5 grid size-7 place-items-center rounded-full text-muted hover:bg-accent/15 hover:text-accent"
        >
          <MessageCircle className="size-4" />
        </button>
      )}
    </li>
  )
}
