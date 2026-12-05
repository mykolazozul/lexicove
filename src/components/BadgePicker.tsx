import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { VERIFIED_BADGES, VerifiedBadge } from './cosmetics'
import { Modal } from './Modal'
import { cx } from '../lib/cx'
import { supabase } from '../lib/supabase'
import { useProfile } from '../stores/profile'
import { toast } from '../stores/toast'

/** The badges to choose from; a tap saves the choice and closes. */
function BadgeChoices({ current, onPicked }: { current: string | null; onPicked: () => void }) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  const chosen = current ?? 'check'

  async function pick(badge: string) {
    if (!supabase) return
    if (badge === chosen) return onPicked()
    setBusy(true)
    const { error } = await supabase.rpc('set_verified_badge', { p_badge: badge })
    setBusy(false)
    if (error) return toast(t('errors.generic'), 'error')
    await useProfile.getState().refresh()
    toast(t('profile.badge.saved'), 'ok')
    onPicked()
  }

  return (
    <div role="radiogroup" aria-label={t('profile.badge.title')} className="grid grid-cols-5 gap-2">
      {VERIFIED_BADGES.map((badge) => {
        const on = badge === chosen
        return (
          <button
            key={badge}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={t(`profile.badge.kinds.${badge}`)}
            title={t(`profile.badge.kinds.${badge}`)}
            disabled={busy}
            onClick={() => void pick(badge)}
            className={cx(
              'lift grid aspect-square place-items-center rounded-control border text-2xl',
              on ? 'border-accent bg-accent/12 ring-2 ring-accent/30' : 'border-line bg-surface hover:bg-surface-hover',
            )}
          >
            <VerifiedBadge badge={badge} />
          </button>
        )
      })}
    </div>
  )
}

/**
 * The verified badge next to one's own name, as a button: a tap opens the badges to choose from
 * (what shows instead of the blue check in chat, on the profile and among friends).
 */
export function BadgeButton({ current, className }: { current: string | null; className?: string }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title={t('profile.badge.change')}
        aria-label={t('profile.badge.change')}
        className={cx('rounded-full p-0.5 transition-transform duration-(--dur-hover) hover:scale-110 focus-visible:scale-110', className)}
      >
        <VerifiedBadge badge={current} />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={t('profile.badge.title')}>
        <p className="type-caption mb-4">{t('profile.badge.text')}</p>
        <BadgeChoices current={current} onPicked={() => setOpen(false)} />
      </Modal>
    </>
  )
}
