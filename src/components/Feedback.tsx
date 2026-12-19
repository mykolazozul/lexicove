import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Modal } from './Modal'
import { Checkbox, Segmented } from './ui'
import { Loader2, Megaphone } from './icons'
import { cx } from '../lib/cx'
import { pageMeta, sendFeedback, useFeedback, type FeedbackKind } from '../lib/feedback'
import { toast } from '../stores/toast'
import { useViewer } from '../lib/viewer'

/** "Report a problem": the dialog, opened from the sidebar or the More menu on any page. */
export function FeedbackDialog() {
  const { t, i18n } = useTranslation()
  const open = useFeedback((s) => s.open)
  const shot = useFeedback((s) => s.shot)
  const url = useFeedback((s) => s.url)
  const close = useFeedback((s) => s.close)
  const [kind, setKind] = useState<FeedbackKind>('bug')
  const [message, setMessage] = useState('')
  const [attach, setAttach] = useState(true)
  const [sending, setSending] = useState(false)
  const [zoom, setZoom] = useState(false)
  // Each new report starts small, with the picture attached.
  useEffect(() => {
    if (open) {
      setZoom(false)
      setAttach(true)
    }
  }, [open])

  const text = message.trim()
  const ready = text.length >= 3 && !sending

  const submit = async () => {
    if (!ready) return
    setSending(true)
    try {
      await sendFeedback({ kind, message: text, url, screenshot: attach ? shot : null, meta: pageMeta(i18n.language) })
      toast(t('feedback.thanks'), 'ok', '💌')
      setMessage('')
      setKind('bug')
      setAttach(true)
      close()
    } catch (error) {
      toast(t(error instanceof Error && error.message === 'too_many' ? 'feedback.tooMany' : 'feedback.failed'), 'error')
    } finally {
      setSending(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => !sending && close()}
      title={t('feedback.title')}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={close} disabled={sending}>
            {t('common.cancel')}
          </button>
          <button type="button" className="btn btn-primary" onClick={submit} disabled={!ready}>
            {sending && <Loader2 className="size-4 animate-spin" />}
            {t('feedback.send')}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="max-w-full overflow-x-auto">
          <Segmented
            label={t('feedback.kind')}
            value={kind}
            onChange={setKind}
            options={(['bug', 'idea', 'other'] as const).map((value) => ({ value, label: t(`feedback.kinds.${value}`) }))}
          />
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">{t(`feedback.prompt.${kind}`)}</span>
          <textarea
            className="input min-h-28 py-2"
            maxLength={2000}
            autoFocus
            placeholder={t(`feedback.placeholder.${kind}`)}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) void submit()
            }}
          />
        </label>
        {shot ? (
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={() => setZoom(!zoom)}
              aria-label={t('feedback.preview')}
              className={cx('shrink-0 overflow-hidden rounded-control border border-line bg-surface transition-[width]', zoom ? 'w-full' : 'w-24', !attach && 'opacity-40')}
            >
              <img src={shot} alt={t('feedback.preview')} className="block w-full" />
            </button>
            {!zoom && (
              <Checkbox checked={attach} onChange={setAttach} className="pt-1">
                <span className="font-medium">{t('feedback.attach')}</span>
                <span className="mt-0.5 block text-xs text-muted">{t('feedback.attachHint')}</span>
              </Checkbox>
            )}
          </div>
        ) : (
          <p className="text-xs text-subtle">{t('feedback.noShot')}</p>
        )}
        <p className="truncate text-xs text-subtle">
          {t('feedback.page')}: <span className="font-mono">{url}</span>
        </p>
      </div>
    </Modal>
  )
}

/** The button that opens it; `compact` is the sidebar row, otherwise a tile for the More menu. */
export function FeedbackButton({ variant, folded = false, onBefore }: { variant: 'sidebar' | 'tile'; folded?: boolean; onBefore?: () => void }) {
  const { t } = useTranslation()
  const viewer = useViewer()
  const busy = useFeedback((s) => s.busy)
  const start = useFeedback((s) => s.start)
  const Icon = busy ? Loader2 : Megaphone
  const go = () => {
    onBefore?.()
    void start(viewer.isGuest)
  }

  if (variant === 'tile') {
    return (
      <button
        type="button"
        onClick={go}
        className="flex h-20 w-full flex-col items-center justify-center gap-1.5 rounded-card border border-line bg-surface text-xs font-semibold text-muted transition-colors hover:text-fg"
      >
        <Icon className={cx('size-6', busy && 'animate-spin')} />
        {t('feedback.short')}
      </button>
    )
  }
  return (
    <button
      type="button"
      onClick={go}
      disabled={busy}
      title={folded ? t('feedback.title') : undefined}
      className="group relative flex items-center gap-3 rounded-control px-3 py-2.5 text-sm font-medium text-muted transition-colors hover:bg-surface hover:text-fg"
    >
      <Icon className={cx('relative size-5 shrink-0', busy && 'animate-spin')} strokeWidth={2} />
      <span className="sidebar-label relative truncate">{t('feedback.title')}</span>
    </button>
  )
}
