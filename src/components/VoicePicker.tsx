import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Play } from './icons'
import { cx } from '../lib/cx'
import { canSpeak, speak, voiceScore, voicesFor } from '../lib/speech'
import { LANG_INFO, useTargetLang } from '../lib/target'
import { useSettings } from '../stores/settings'

const SAMPLE: Record<string, string> = {
  en: 'I remember thinking how helpful the story would be from that moment on.',
  es: 'Recuerdo pensar lo útil que sería la historia desde ese momento.',
  de: 'Ich weiß noch, wie hilfreich die Geschichte von da an sein würde.',
}

/**
 * The voice the app reads aloud with, chosen from the ones this device has for the language being
 * learnt; the most natural come first and one is picked by default. Each can be heard first.
 */
export function VoicePicker() {
  const { t } = useTranslation()
  const lang = useTargetLang()
  const chosen = useSettings((s) => s.voices[lang])
  const setVoice = useSettings((s) => s.setVoice)
  const [voices, setVoices] = useState(() => voicesFor(lang))

  // Voices arrive a moment after the page loads.
  useEffect(() => {
    if (!canSpeak) return
    const update = () => setVoices(voicesFor(lang))
    update()
    window.speechSynthesis.addEventListener?.('voiceschanged', update)
    return () => window.speechSynthesis.removeEventListener?.('voiceschanged', update)
  }, [lang])

  if (!canSpeak || voices.length === 0) return <p className="text-sm text-muted">{t('settings.voice.none')}</p>

  const current = chosen && voices.some((v) => v.name === chosen) ? chosen : voices[0]!.name
  const tag = lang === 'en' ? 'en-us' : LANG_INFO[lang].speech.toLowerCase()

  return (
    <div className="flex flex-col gap-2">
      <ul role="radiogroup" aria-label={t('settings.voice.title')} className="flex max-h-72 flex-col gap-1 overflow-y-auto pr-1">
        {voices.slice(0, 12).map((v) => {
          const on = v.name === current
          const natural = voiceScore(v, tag) >= 45
          return (
            <li key={v.name} className={cx('flex items-center gap-2 rounded-control border px-3 py-2', on ? 'border-accent bg-accent/10' : 'border-line')}>
              <button type="button" role="radio" aria-checked={on} onClick={() => setVoice(lang, v.name)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                <span className={cx('grid size-5 shrink-0 place-items-center rounded-full border', on ? 'border-accent bg-accent text-on-accent' : 'border-line')} aria-hidden="true">
                  {on && <Check className="size-3" />}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{v.name.replace(/^Microsoft\s+/, '').replace(/\s*-\s*.*$/, '')}</span>
                <span className="shrink-0 text-xs text-subtle">{v.lang}</span>
                {natural && <span className="shrink-0 rounded-full bg-accent/15 px-2 py-0.5 text-[0.6875rem] font-semibold text-accent">{t('settings.voice.natural')}</span>}
              </button>
              <button
                type="button"
                onClick={() => {
                  setVoice(lang, v.name)
                  speak(SAMPLE[lang] ?? SAMPLE.en!, { lang })
                }}
                aria-label={t('settings.voice.listen')}
                title={t('settings.voice.listen')}
                className="grid size-8 shrink-0 place-items-center rounded-full text-accent hover:bg-accent/15"
              >
                <Play className="size-4" />
              </button>
            </li>
          )
        })}
      </ul>
      <p className="text-xs text-subtle">{t('settings.voice.tip')}</p>
    </div>
  )
}
