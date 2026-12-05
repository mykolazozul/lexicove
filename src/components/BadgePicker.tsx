import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { VERIFIED_BADGES, VerifiedBadge } from './cosmetics'
import { Card } from './ui'
import { cx } from '../lib/cx'
import { supabase } from '../lib/supabase'
import { useProfile } from '../stores/profile'
import { toast } from '../stores/toast'

/** For verified people: what stands for their check next to the name, everywhere in the app. */
export function BadgePicker({ current, compact = false }: { current: string | null; compact?: boolean }) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  const chosen = current ?? 'check'

  async function pick(badge: string) {
    if (!supabase || badge === chosen) return
    setBusy(true)
    const { error } = await supabase.rpc('set_verified_badge', { p_badge: badge })
    setBusy(false)
    if (error) return toast(t('errors.generic'), 'error')
    await useProfile.getState().refresh()
    toast(t('profile.badge.saved'), 'ok')
  }

  const Wrap = compact ? 'div' : Card
  return (
    <Wrap {...(compact ? { className: 'flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5' } : { padding: 'p-4 sm:p-5' })}>
      <div className={compact ? 'sm:w-56 sm:shrink-0' : undefined}>
        <h3 className={compact ? 'text-sm font-semibold' : 'type-heading'}>{t('profile.badge.title')}</h3>
        <p className="type-caption mt-0.5">{t('profile.badge.text')}</p>
      </div>
      <div role="radiogroup" aria-label={t('profile.badge.title')} className={cx('grid grid-cols-5 gap-2 sm:grid-cols-10', compact ? 'flex-1' : 'mt-4')}>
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
                'lift grid aspect-square place-items-center rounded-control border', compact ? 'text-base' : 'text-xl',
                on ? 'border-accent bg-accent/12 ring-2 ring-accent/30' : 'border-line bg-surface hover:bg-surface-hover',
              )}
            >
              <VerifiedBadge badge={badge} />
            </button>
          )
        })}
      </div>
    </Wrap>
  )
}
