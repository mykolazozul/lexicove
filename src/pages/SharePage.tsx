import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router'
import { motion } from 'motion/react'
import { ArrowRight, BookOpen, Loader2, Plus } from '../components/icons'
import { Logo } from '../components/Logo'
import { Card } from '../components/ui'
import { addSharedBook, getShare, type SharedBook } from '../lib/reader/share'
import { useAuth } from '../stores/auth'
import { useReader } from '../stores/reader'
import { toast } from '../stores/toast'
import { Emoji } from '../components/Emoji'

const EASE = [0.22, 1, 0.36, 1] as const

/**
 * A link someone sent from their reader (/s/<token>): the quote or the place in a book, with its
 * title and author. The owner opens the book right there; a signed-in friend can put a cloud book
 * on their own shelf, opened at the same place; anyone else is invited to Lexicove.
 */
export function SharePage() {
  const { t } = useTranslation()
  const { token = '' } = useParams()
  const navigate = useNavigate()
  const ready = useAuth((s) => s.ready)
  const signedIn = useAuth((s) => Boolean(s.session && !s.session.user.is_anonymous))
  const loadDocs = useReader((s) => s.load)
  const [shared, setShared] = useState<SharedBook | null | undefined>(undefined)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!ready) return
    void getShare(token).then((s) => setShared(s ?? null))
  }, [token, ready, signedIn])

  async function addToShelf() {
    setBusy(true)
    const result = await addSharedBook(token)
    setBusy(false)
    if (result.doc) {
      await loadDocs().catch(() => {})
      toast(t('share.added'), 'ok', '📚')
      navigate(`/reader/${result.doc}`)
    } else toast(t(`share.errors.${result.error ?? 'failed'}`, t('errors.generic')), 'error')
  }

  return (
    <div className="flex min-h-dvh flex-col bg-bg px-4 py-6 text-fg sm:px-6">
      <header className="mx-auto flex w-full max-w-2xl items-center justify-between">
        <Link to="/" aria-label="Lexicove">
          <Logo />
        </Link>
      </header>
      <main className="mx-auto flex w-full min-w-0 max-w-2xl flex-1 flex-col justify-center py-10">
        {shared === undefined ? (
          <div className="grid place-items-center">
            <Loader2 className="size-7 animate-spin text-accent" />
          </div>
        ) : shared === null ? (
          <Card className="text-center">
            <p className="text-muted">{t('share.gone')}</p>
            <Link to="/" className="btn btn-primary mt-5">
              {t('share.openApp')}
            </Link>
          </Card>
        ) : (
          <motion.div className="w-full min-w-0" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE }}>
            <p className="mb-3 text-sm text-muted">{shared.from ? t('share.fromName', { name: shared.from }) : t('share.from')}</p>
            <Card glow padding="p-6 sm:p-8">
              {shared.quote ? (
                <blockquote lang="en" className="font-serif text-xl leading-relaxed break-words text-pretty sm:text-2xl">
                  «{shared.quote}»
                </blockquote>
              ) : (
                <p className="text-muted">{shared.chapter > 0 ? t('share.place', { chapter: shared.chapter + 1 }) : t('share.book')}</p>
              )}
              <div className="mt-6 flex items-center gap-3 border-t border-line pt-5">
                <span className="grid size-11 shrink-0 place-items-center rounded-control bg-accent/15 text-xl" aria-hidden="true">
                  <Emoji e={shared.kind === 'pdf' ? '📄' : shared.kind === 'photos' ? '📷' : '📘'} />
                </span>
                <div className="min-w-0">
                  <div className="truncate font-semibold">{shared.title}</div>
                  {shared.author && <div className="truncate text-sm text-muted">{shared.author}</div>}
                </div>
              </div>
            </Card>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              {shared.mine && shared.doc ? (
                <Link to={`/reader/${shared.doc}?at=${shared.chapter}.${shared.block}`} className="btn btn-primary h-12 flex-1">
                  <BookOpen className="size-4" />
                  {t('share.open')}
                </Link>
              ) : signedIn ? (
                shared.cloud ? (
                  <button type="button" className="btn btn-primary h-12 flex-1" disabled={busy} onClick={() => void addToShelf()}>
                    {busy ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
                    {t('share.addToShelf')}
                  </button>
                ) : (
                  <p className="flex-1 text-sm text-muted">{t('share.deviceOnly')}</p>
                )
              ) : (
                <Link to="/welcome" className="btn btn-primary h-12 flex-1">
                  {t('share.join')}
                  <ArrowRight className="size-4" />
                </Link>
              )}
              <Link to="/about" className="btn btn-secondary h-12">
                {t('share.whatIs')}
              </Link>
            </div>
          </motion.div>
        )}
      </main>
    </div>
  )
}
