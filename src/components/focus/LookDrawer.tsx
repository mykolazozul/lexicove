import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { RotateCcw, X } from '../icons'
import { Slider, Switch } from '../ui'
import { setFocusKey } from '../../lib/desktop'
import { isTauri } from '../../lib/platform'
import { BACKDROPS, DEFAULT_LOOK, useFocus, type Backdrop, type PageColor } from '../../stores/focus'
import { toast } from '../../stores/toast'

const SWATCHES = [293, 250, 210, 175, 145, 85, 45, 20, 340]

/** Ready page colours: black first. */
const PAGES: PageColor[] = [
  { hue: 0, light: 0, sat: 0 },
  { hue: 230, light: 7, sat: 12 },
  { hue: 225, light: 12, sat: 45 },
  { hue: 150, light: 9, sat: 35 },
  { hue: 345, light: 11, sat: 45 },
  { hue: 220, light: 22, sat: 8 },
  { hue: 40, light: 92, sat: 25 },
]

export function pageCss(page: PageColor): string {
  return `hsl(${page.hue} ${page.sat}% ${page.light}%)`
}

/** What each backdrop looks like (also used by FocusPage). */
export function backdropStyle(backdrop: Backdrop, hue: number, page: PageColor): string {
  switch (backdrop) {
    case 'color':
      return pageCss(page)
    case 'aurora':
      return `radial-gradient(60% 50% at 15% 10%, oklch(0.45 0.18 ${hue} / 0.55), transparent 70%), radial-gradient(50% 45% at 85% 20%, oklch(0.5 0.16 ${hue + 60} / 0.4), transparent 70%), radial-gradient(70% 60% at 50% 110%, oklch(0.4 0.15 ${hue - 40} / 0.45), transparent 70%), #07070c`
    case 'night':
      return `radial-gradient(1px 1px at 20% 30%, #fff8, transparent), radial-gradient(1px 1px at 70% 60%, #fff6, transparent), radial-gradient(1.5px 1.5px at 40% 80%, #fff7, transparent), radial-gradient(1px 1px at 85% 15%, #fff9, transparent), linear-gradient(180deg, #05060f, #0d1030)`
    case 'ocean':
      return 'linear-gradient(160deg, #031a2b 0%, #06324a 45%, #0b4f5c 100%)'
    case 'forest':
      return 'linear-gradient(160deg, #06140d 0%, #0f2a1a 50%, #1d3b22 100%)'
    case 'sunset':
      return 'linear-gradient(170deg, #1b0b26 0%, #4a1438 45%, #8a3b2f 100%)'
    case 'paper':
      return 'linear-gradient(180deg, #24201b, #1a1714)'
    case 'solid':
      return 'var(--bg)'
  }
}

/** Settings → Desktop app and the drawer: the function key that opens focus mode. */
export function FocusKeyPicker() {
  const { t } = useTranslation()
  const { key, setKey } = useFocus()
  const keys = ['', ...Array.from({ length: 12 }, (_, i) => `F${i + 1}`)]
  async function pick(next: string) {
    try {
      await setFocusKey(next)
      setKey(next)
    } catch {
      toast(t('focus.look.keyTaken', { key: next }), 'error')
    }
  }
  return (
    <div className="grid grid-cols-7 gap-1">
      {keys.map((k) => (
        <button
          key={k || 'off'}
          type="button"
          onClick={() => void pick(k)}
          className={`h-8 rounded-control text-xs font-semibold transition-colors ${key === k ? 'bg-accent text-white' : 'bg-surface text-muted hover:text-fg'}`}
        >
          {k || t('focus.look.keyOff')}
        </button>
      ))}
    </div>
  )
}

export function LookDrawer({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const { look, setLook } = useFocus()
  const [, rerender] = useState(0)

  return (
    <aside className="glass flex h-full w-full flex-col border-l border-line bg-bg/85 backdrop-blur-2xl">
      <div className="flex items-center justify-between border-b border-line/60 px-5 py-4">
        <h2 className="font-display text-lg font-semibold">{t('focus.look.title')}</h2>
        <button type="button" onClick={onClose} aria-label={t('common.close')} className="grid size-8 place-items-center rounded-control text-muted hover:bg-surface hover:text-fg">
          <X className="size-4" />
        </button>
      </div>
      <div className="flex flex-1 flex-col gap-6 overflow-y-auto p-5">
        <Group title={t('focus.look.color')}>
          <div className="flex flex-wrap gap-2">
            {SWATCHES.map((hue) => (
              <button
                key={hue}
                type="button"
                aria-label={`${hue}°`}
                onClick={() => setLook({ hue })}
                className={`size-8 rounded-full ring-offset-2 ring-offset-bg transition-transform hover:scale-110 ${look.hue === hue ? 'ring-2 ring-fg' : ''}`}
                style={{ background: `oklch(0.68 0.19 ${hue})` }}
              />
            ))}
          </div>
          <Slider
            label={t('focus.look.hue')}
            value={look.hue}
            min={0}
            max={360}
            onChange={(hue) => setLook({ hue })}
            track="linear-gradient(90deg, oklch(0.68 0.19 0), oklch(0.68 0.19 60), oklch(0.68 0.19 120), oklch(0.68 0.19 180), oklch(0.68 0.19 240), oklch(0.68 0.19 300), oklch(0.68 0.19 360))"
          />
        </Group>

        <Group title={t('focus.look.backdrop')}>
          <div className="grid grid-cols-4 gap-2">
            {BACKDROPS.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setLook({ backdrop: b })}
                className={`flex flex-col items-center gap-1 rounded-control p-1 text-[11px] transition-colors ${look.backdrop === b ? 'bg-accent/15 text-fg' : 'text-muted hover:text-fg'}`}
              >
                <span className={`h-10 w-full rounded-lg border ${look.backdrop === b ? 'border-accent' : 'border-line'}`} style={{ background: backdropStyle(b, look.hue, look.page) }} />
                {t(`focus.look.backdrops.${b}`)}
              </button>
            ))}
          </div>
        </Group>

        {look.backdrop === 'color' && (
          <Group title={t('focus.look.page')}>
            <div className="flex flex-wrap gap-2">
              {PAGES.map((page) => {
                const on = page.hue === look.page.hue && page.light === look.page.light && page.sat === look.page.sat
                return (
                  <button
                    key={pageCss(page)}
                    type="button"
                    aria-label={pageCss(page)}
                    onClick={() => setLook({ page })}
                    className={`size-8 rounded-full border border-line ring-offset-2 ring-offset-bg transition-transform hover:scale-110 ${on ? 'ring-2 ring-fg' : ''}`}
                    style={{ background: pageCss(page) }}
                  />
                )
              })}
            </div>
            <Row label={t('focus.look.pageHue')}>
              <Slider
                label={t('focus.look.pageHue')}
                value={look.page.hue}
                min={0}
                max={360}
                onChange={(hue) => setLook({ page: { ...look.page, hue, sat: Math.max(look.page.sat, 20) } })}
                track="linear-gradient(90deg, hsl(0 70% 45%), hsl(60 70% 45%), hsl(120 70% 45%), hsl(180 70% 45%), hsl(240 70% 45%), hsl(300 70% 45%), hsl(360 70% 45%))"
              />
            </Row>
            <Row label={t('focus.look.pageSat')}>
              <Slider label={t('focus.look.pageSat')} value={look.page.sat} min={0} max={100} step={5} onChange={(sat) => setLook({ page: { ...look.page, sat } })} format={(v) => `${v}%`} />
            </Row>
            <Row label={t('focus.look.pageLight')}>
              <Slider
                label={t('focus.look.pageLight')}
                value={look.page.light}
                min={0}
                max={100}
                onChange={(light) => setLook({ page: { ...look.page, light } })}
                format={(v) => `${v}%`}
                track={`linear-gradient(90deg, #000, hsl(${look.page.hue} ${look.page.sat}% 50%), #fff)`}
              />
            </Row>
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm">{t('focus.look.panelTint')}</span>
              <Switch checked={look.panelTint === 'page'} onChange={(on) => setLook({ panelTint: on ? 'page' : 'theme' })} label={t('focus.look.panelTint')} />
            </div>
          </Group>
        )}

        <Group title={t('focus.look.panels')}>
          <Row label={t('focus.look.opacity')}>
            <Slider label={t('focus.look.opacity')} value={look.opacity} min={0} max={100} step={5} onChange={(opacity) => setLook({ opacity })} format={(v) => `${v}%`} />
          </Row>
          <Row label={t('focus.look.radius')}>
            <Slider label={t('focus.look.radius')} value={look.radius} min={0} max={36} onChange={(radius) => setLook({ radius })} format={(v) => `${v}px`} />
          </Row>
          <Row label={t('focus.look.gap')}>
            <Slider label={t('focus.look.gap')} value={look.gap} min={0} max={32} step={2} onChange={(gap) => setLook({ gap })} format={(v) => `${v}px`} />
          </Row>
          <Row label={t('focus.look.scale')}>
            <Slider label={t('focus.look.scale')} value={look.scale} min={85} max={130} step={5} onChange={(scale) => setLook({ scale })} format={(v) => `${v}%`} />
          </Row>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm">{t('focus.look.titles')}</span>
            <Switch checked={look.titles} onChange={(titles) => setLook({ titles })} label={t('focus.look.titles')} />
          </div>
          {isTauri && (
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm">{t('focus.look.fullscreen')}</span>
              <Switch checked={look.fullscreen} onChange={(fullscreen) => setLook({ fullscreen })} label={t('focus.look.fullscreen')} />
            </div>
          )}
        </Group>

        <Group title={t('focus.look.key')}>
          <p className="-mt-1 text-xs text-muted">{t(isTauri ? 'focus.look.keyHint' : 'focus.look.keyHintWeb')}</p>
          <FocusKeyPicker />
        </Group>

        <button
          type="button"
          className="btn btn-ghost h-9 self-start px-3 text-sm"
          onClick={() => {
            setLook(DEFAULT_LOOK)
            rerender((n) => n + 1)
          }}
        >
          <RotateCcw className="size-4" />
          {t('focus.look.reset')}
        </button>
      </div>
    </aside>
  )
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-[11px] font-semibold tracking-wide text-subtle uppercase">{title}</h3>
      {children}
    </section>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm">{label}</span>
      {children}
    </div>
  )
}
