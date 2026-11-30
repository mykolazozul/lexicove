import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, ExternalLink, KeyRound, Loader2, Sparkles, Trash2 } from './icons'
import { confirmDialog } from './Confirm'
import { supabase } from '../lib/supabase'
import { toast } from '../stores/toast'

type Status = { own: boolean; hint: string | null; owner_key: boolean }

/**
 * Settings → smart translation: a Gemini key of one's own (free from Google AI Studio). It goes
 * straight to the lookup function, which keeps it only if Google accepts it, in Vault; the
 * browser never gets it back, only its last four characters. An admin may also lend the owner's.
 */
export function AiKeyCard() {
  const { t } = useTranslation()
  const [status, setStatus] = useState<Status | null>(null)
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState<'save' | 'remove' | null>(null)

  const refresh = () =>
    supabase
      ?.rpc('ai_status')
      .then(({ data }) => data && setStatus(data as Status))
      .then(undefined, () => {})

  useEffect(() => {
    void refresh()
  }, [])

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!supabase || !key.trim()) return
    setBusy('save')
    try {
      const { data, error } = await supabase.functions.invoke<{ ok: boolean; error?: string }>('lookup', { body: { action: 'key', key: key.trim() } })
      if (error || !data) throw error ?? new Error('key')
      if (!data.ok) return toast(t(data.error === 'bad_key' ? 'settings.ai.badKey' : 'settings.ai.refused'), 'error')
      setKey('')
      toast(t('settings.ai.saved'), 'ok', '✨')
      await refresh()
    } catch {
      toast(t('errors.generic'), 'error')
    } finally {
      setBusy(null)
    }
  }

  async function remove() {
    if (!supabase) return
    if (!(await confirmDialog({ title: t('settings.ai.removeTitle'), text: t('settings.ai.removeText'), confirm: t('focus.table.delete'), tone: 'danger' }))) return
    setBusy('remove')
    try {
      const { error } = await supabase.rpc('ai_remove_key')
      if (error) throw error
      await refresh()
    } catch {
      toast(t('errors.generic'), 'error')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="flex flex-col gap-3 border-t border-line pt-5">
      <div className="flex items-start gap-4">
        <Sparkles className="mt-0.5 size-5 shrink-0 text-muted" />
        <div className="min-w-0 flex-1">
          <div className="font-semibold">{t('settings.ai.title')}</div>
          <p className="mt-0.5 text-sm text-muted">{t('settings.ai.hint')}</p>
          {status && (
            <p className="mt-2 flex flex-wrap items-center gap-1.5 text-sm">
              {status.own ? (
                <>
                  <Check className="size-4 text-success" />
                  {t('settings.ai.own', { hint: status.hint ?? '' })}
                </>
              ) : status.owner_key ? (
                <>
                  <Check className="size-4 text-success" />
                  {t('settings.ai.lent')}
                </>
              ) : (
                <span className="text-subtle">{t('settings.ai.none')}</span>
              )}
            </p>
          )}
        </div>
      </div>
      <form onSubmit={save} className="flex flex-col gap-2 pl-9 sm:flex-row">
        <label className="relative min-w-0 flex-1">
          <KeyRound className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle" />
          <input
            className="input h-10 w-full pl-9 text-sm"
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder={t(status?.own ? 'settings.ai.replace' : 'settings.ai.placeholder')}
            maxLength={300}
          />
        </label>
        <button type="submit" className="btn btn-primary h-10" disabled={busy !== null || key.trim().length < 30}>
          {busy === 'save' && <Loader2 className="size-4 animate-spin" />}
          {t('settings.ai.save')}
        </button>
        {status?.own && (
          <button type="button" className="btn btn-ghost h-10" onClick={() => void remove()} disabled={busy !== null}>
            {busy === 'remove' ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
            {t('focus.table.delete')}
          </button>
        )}
      </form>
      <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 pl-9 text-xs font-semibold text-accent hover:underline">
        {t('settings.ai.get')}
        <ExternalLink className="size-3" />
      </a>
    </div>
  )
}
