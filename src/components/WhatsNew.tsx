import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Modal } from './Modal'
import { Sparkles } from './icons'
import { useSettings } from '../stores/settings'
import { markNewsSeen, unseenReleases, type Release } from '../lib/whatsNew'

/** Once after each update: what's new since the last visit, in a few short lines. */
export function WhatsNew() {
  const { t, i18n } = useTranslation()
  const [releases, setReleases] = useState<Release[]>([])
  useEffect(() => {
    try {
      // Returning: past the welcome tour (a first visit shows that instead).
      setReleases(unseenReleases(useSettings.getState().onboarded))
    } catch {
      // No storage (private mode): nothing to show.
    }
  }, [])
  const lang = i18n.language.startsWith('es') ? 'es' : i18n.language.startsWith('en') ? 'en' : 'uk'
  const close = () => {
    try {
      markNewsSeen()
    } catch {
      // Ignored.
    }
    setReleases([])
  }
  return (
    <Modal
      open={releases.length > 0}
      onClose={close}
      title={t('whatsNew.title')}
      footer={
        <button type="button" className="btn btn-primary" onClick={close}>
          {t('whatsNew.ok')}
        </button>
      }
    >
      <ul className="flex flex-col gap-2.5">
        {releases.flatMap((release) =>
          release.items[lang].map((item, i) => (
            <li key={`${release.id}-${i}`} className="flex gap-2.5 text-sm leading-snug">
              <Sparkles className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
              <span>{item}</span>
            </li>
          )),
        )}
      </ul>
    </Modal>
  )
}
