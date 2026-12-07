import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { BellRing, Check, ChevronRight, Clock, Coins, Download, ExternalLink, Gift, Keyboard, Lock, LogIn, LogOut, Monitor, Moon, Power, RefreshCw, Shield, Sparkles, Swords, Target, Users, Vibrate, Volume2, type LucideIcon } from '../components/icons'
import { isAdmin } from '../lib/admin'
import { siGithub } from 'simple-icons'
import { DisplayNameCard, UsernameCard } from '../components/community/FriendsView'
import { AvatarPhotoCard } from '../components/profile/AvatarPhotoCard'
import { confirmDialog } from '../components/Confirm'
import { PasswordCard } from '../components/PasswordCard'
import { NotionPanel } from '../components/words/NotionPanel'
import { ThemePreview } from '../components/cosmetics'
import { Card, Reveal, SectionTitle, Segmented, Select, Switch } from '../components/ui'
import { canVibrate, useOwnedThemes } from '../lib/cosmetics'
import { cx } from '../lib/cx'
import { LOCALES, LOCALE_NAMES, serverLocale, TRANSLATE_TO, translationTarget } from '../lib/locale'
import {
  checkForUpdate,
  DESKTOP_DOWNLOAD_URL,
  DESKTOP_RELEASES_URL,
  installUpdate,
  onUpdate,
  setHotkey,
  setStartsWithSystem,
  startsWithSystem,
  updateStatus,
  type UpdateStatus,
} from '../lib/desktop'
import { APP_VERSION, isTauri, REPO_URL } from '../lib/platform'
import { isSubscribed, pushSupport, PushError, subscribe, unsubscribe } from '../lib/push'
import { clockTime } from '../lib/time'
import { QUIET_HOURS, parseQuietHours, type QuietHours } from '../lib/quietHours'
import { openInDesktopApp } from '../lib/desktopSignIn'
import { AiKeyCard } from '../components/AiKeyCard'
import { VoicePicker } from '../components/VoicePicker'
import { FocusKeyPicker } from '../components/focus/LookDrawer'
import { useViewer } from '../lib/viewer'
import { useAuth } from '../stores/auth'
import { useEconomy } from '../stores/economy'
import { useLibrary } from '../stores/library'
import { useProfile, type PushTopic } from '../stores/profile'
import { toast } from '../stores/toast'
import { DAILY_GOALS, DARK_THEMES, LIGHT_THEMES, SHOP_THEMES, UI_STYLES, useSettings, type ThemeChoice, type UiStyle } from '../stores/settings'
import { LANG_INFO, TARGET_LANGS } from '../lib/target'
import { LangFlag } from '../components/LangFlag'
import { Modal } from '../components/Modal'
import { supabase } from '../lib/supabase'

const THEME_GROUPS: Array<{ key: 'dark' | 'light'; themes: readonly ThemeChoice[] }> = [
  { key: 'dark', themes: DARK_THEMES },
  { key: 'light', themes: [...LIGHT_THEMES, 'auto'] },
]

export function SettingsPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const viewer = useViewer()
  const signOut = useAuth((s) => s.signOut)
  const friendAlerts = useSettings((s) => s.friendAlerts)
  const setFriendAlerts = useSettings((s) => s.setFriendAlerts)
  const { theme, setTheme, uiStyle, setUiStyle, analytics, setAnalytics, sounds, setSounds, target, setTarget, deckTr, setDeckTr, chestSounds, setChestSounds, vibration, setVibration, locale, setLocale, translateTo, setTranslateTo, setDailyGoal, timeFormat, setTimeFormat } =
    useSettings()
  const saveDailyGoal = useProfile((s) => s.setDailyGoal)
  const owned = useOwnedThemes()
  const items = useEconomy((s) => s.items)

  function chooseGoal(goal: number) {
    setDailyGoal(goal)
    if (!viewer.isGuest) void saveDailyGoal(goal)
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8">
      <SettingsNav guest={viewer.isGuest} />
      <Reveal delay={0.00}>
        <section id="account" className="scroll-mt-32 lg:scroll-mt-36">
          <SectionTitle>{t('settings.account')}</SectionTitle>
          {!viewer.isGuest && (
            <div className="mb-3 flex flex-col gap-3">
              <AvatarPhotoCard />
              <DisplayNameCard />
              <UsernameCard />
              {viewer.email && <PasswordCard />}
            </div>
          )}
          <Card className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-muted">
              {viewer.isGuest ? t('settings.guestMode') : t('settings.signedInAs', { name: viewer.email ?? viewer.name })}
            </p>
            {viewer.isGuest ? (
              <button type="button" className="btn btn-primary" onClick={() => navigate('/welcome')}>
                <LogIn className="size-4" />
                {t('common.signIn')}
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={async () => {
                  await signOut()
                  navigate('/welcome')
                }}
              >
                <LogOut className="size-4" />
                {t('common.signOut')}
              </button>
            )}
          </Card>
          {isAdmin(viewer.role) && (
            <Link to="/admin" className="glass ring-gradient mt-3 flex items-center gap-3 rounded-card p-4 transition-transform hover:-translate-y-0.5">
              <Shield className="size-5 text-accent" />
              <span className="flex-1 font-semibold">{t('nav.admin')}</span>
              <ChevronRight className="size-4 text-subtle" />
            </Link>
          )}
        </section>
      </Reveal>

      <Reveal delay={0.03}>
        <section id="learning" className="scroll-mt-32 lg:scroll-mt-36">
          <SectionTitle>{t('settings.study')}</SectionTitle>
          <Card className="flex flex-col gap-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="font-semibold">{t('settings.dailyGoal')}</div>
                <p className="mt-0.5 text-sm text-muted">{t('settings.dailyGoalHint')}</p>
              </div>
              <Segmented
                label={t('settings.dailyGoal')}
                value={String(viewer.dailyGoal)}
                onChange={(value) => chooseGoal(Number(value))}
                options={DAILY_GOALS.map((goal) => ({ value: String(goal), label: String(goal) }))}
              />
            </div>
          </Card>
          <h3 className="mt-5 mb-1 text-sm font-semibold text-muted">{t('settings.target.title')}</h3>
          <p className="type-caption mb-2.5">{t('settings.target.hint')}</p>
          <div role="radiogroup" aria-label={t('settings.target.title')} className="grid grid-cols-3 gap-2 sm:w-[30rem]">
            {TARGET_LANGS.map((code) => (
              <button
                key={code}
                type="button"
                role="radio"
                aria-checked={target === code}
                onClick={() => setTarget(code)}
                className={cx(
                  'lift flex flex-col items-center gap-1 rounded-control border px-2 py-3 text-sm font-semibold',
                  target === code ? 'border-accent bg-accent/12 ring-2 ring-accent/25' : 'border-line bg-surface text-muted hover:text-fg',
                )}
              >
                <LangFlag lang={code} className="h-6 w-9" />
                {LANG_INFO[code].name}
              </button>
            ))}
          </div>
          {target !== 'en' && (
            <>
              <h3 className="mt-4 mb-2.5 text-sm font-semibold text-muted">{t('settings.deckTr.title')}</h3>
              <Segmented
                label={t('settings.deckTr.title')}
                value={deckTr}
                onChange={setDeckTr}
                options={(['auto', 'uk', 'en', ...(target === 'de' ? (['es'] as const) : [])] as const).map((code) => ({ value: code, label: t(`settings.deckTr.${code}`) }))}
              />
            </>
          )}
          <h3 className="mt-5 mb-1 text-sm font-semibold text-muted">{t('settings.translateTo.title')}</h3>
          <Card className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="font-medium">{t('settings.translateTo.own')}</p>
                <p className="text-sm text-muted">
                  {translateTo === 'auto'
                    ? t('settings.translateTo.auto', { language: t(`settings.translateTo.names.${translationTarget(locale, 'auto')}`) })
                    : t('settings.translateTo.hint')}
                </p>
              </div>
              <Switch
                checked={translateTo !== 'auto'}
                onChange={(on) => setTranslateTo(on ? translationTarget(locale, 'auto') : 'auto')}
                label={t('settings.translateTo.own')}
              />
            </div>
            {translateTo !== 'auto' && (
              <Select
                label={t('settings.translateTo.title')}
                value={translateTo}
                onChange={setTranslateTo}
                options={TRANSLATE_TO.map((code) => ({ value: code, label: t(`settings.translateTo.names.${code}`) }))}
                className="w-full sm:w-80"
              />
            )}
          </Card>
          {!viewer.isGuest && (
            <Card className="mt-3">
              <AiKeyCard />
            </Card>
          )}
        </section>
      </Reveal>

      <Reveal delay={0.06}>
        <section id="sounds" className="scroll-mt-32 lg:scroll-mt-36">
          <SectionTitle>{t('settings.soundsAndAlerts')}</SectionTitle>
          <Card className="flex flex-col gap-5 [&>*:first-child]:border-t-0 [&>*:first-child]:pt-0">
            <div className="flex items-center gap-4 border-t border-line pt-5">
              <Volume2 className="size-5 shrink-0 text-muted" />
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{t('settings.sounds')}</div>
                <p className="mt-0.5 text-sm text-muted">{t('settings.soundsHint')}</p>
              </div>
              <Switch checked={sounds} onChange={setSounds} label={t('settings.sounds')} />
            </div>
            <div className="flex flex-col gap-3 border-t border-line pt-5">
              <div>
                <div className="font-semibold">{t('settings.voice.title')}</div>
                <p className="mt-0.5 text-sm text-muted">{t('settings.voice.hint')}</p>
              </div>
              <VoicePicker />
            </div>
            <div className="flex items-center gap-4 border-t border-line pt-5">
              <Gift className="size-5 shrink-0 text-muted" />
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{t('settings.chestSounds')}</div>
                <p className="mt-0.5 text-sm text-muted">{t('settings.chestSoundsHint')}</p>
              </div>
              <Switch checked={chestSounds} onChange={setChestSounds} label={t('settings.chestSounds')} />
            </div>
            {canVibrate && (
              <div className="flex items-center gap-4 border-t border-line pt-5">
                <Vibrate className="size-5 shrink-0 text-muted" />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{t('settings.vibration')}</div>
                  <p className="mt-0.5 text-sm text-muted">{t('settings.vibrationHint')}</p>
                </div>
                <Switch checked={vibration} onChange={setVibration} label={t('settings.vibration')} />
              </div>
            )}
            {!viewer.isGuest && (
              <div className="flex items-center gap-4 border-t border-line pt-5">
                <Users className="size-5 shrink-0 text-muted" />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{t('settings.friendAlerts')}</div>
                  <p className="mt-0.5 text-sm text-muted">{t('settings.friendAlertsHint')}</p>
                </div>
                <Switch checked={friendAlerts} onChange={setFriendAlerts} label={t('settings.friendAlerts')} />
              </div>
            )}
            {!viewer.isGuest && <ReminderSetting />}
          </Card>
        </section>
      </Reveal>

      {!viewer.isGuest && (
        <div id="notion" className="scroll-mt-32 lg:scroll-mt-36">
          <NotionSettings />
        </div>
      )}

      <Reveal delay={0.09}>
        <section id="interface" className="scroll-mt-32 lg:scroll-mt-36">
          <SectionTitle>{t('settings.appearance')}</SectionTitle>
          <div className="mb-7 grid gap-5 sm:grid-cols-2">
            <div>
            <h3 className="mb-2.5 text-sm font-semibold text-muted">{t('settings.language')}</h3>
            <Select
              label={t('settings.language')}
              value={locale}
              onChange={setLocale}
              options={LOCALES.map((code) => ({ value: code, label: LOCALE_NAMES[code] }))}
              className="w-full sm:w-80"
            />
              </div>
            <div>
            <h3 className="mb-2.5 text-sm font-semibold text-muted">{t('settings.timeFormat.title')}</h3>
            <Segmented
              label={t('settings.timeFormat.title')}
              value={timeFormat}
              onChange={setTimeFormat}
              options={[
                { value: 'auto', label: t('settings.timeFormat.auto') },
                { value: '24', label: t('settings.timeFormat.h24') },
                { value: '12', label: t('settings.timeFormat.h12') },
              ]}
            />
            <p className="mt-2 text-sm text-muted">{t('settings.timeFormat.example', { time: clockTime(19, 30, i18n.language) })}</p>
              </div>
          </div>
          <div className="mb-7">
            <h3 className="mb-2.5 text-sm font-semibold text-muted">{t('settings.ui.title')}</h3>
            <div role="radiogroup" aria-label={t('settings.ui.title')} className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {UI_STYLES.map((style) => (
                <UiStyleCard key={style} style={style} active={uiStyle === style} onSelect={() => setUiStyle(style)} />
              ))}
            </div>
          </div>
          {THEME_GROUPS.map((group) => (
            <div key={group.key} className="mb-5">
              <h3 className="mb-2.5 text-sm font-semibold text-muted">{t(`settings.themeGroups.${group.key}`)}</h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {group.themes.map((choice) => (
                  <ThemeCard
                    key={choice}
                    choice={choice}
                    active={theme === choice}
                    onSelect={() => setTheme(choice)}
                  />
                ))}
              </div>
            </div>
          ))}
          <div className="mb-5">
            <h3 className="mb-2.5 text-sm font-semibold text-muted">{t('settings.themeGroups.shop')}</h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {SHOP_THEMES.map((choice) => (
                <ThemeCard
                  key={choice}
                  choice={choice}
                  active={theme === choice}
                  locked={!owned.has(choice)}
                  price={items.find((item) => item.id === `theme_${choice}`)?.price}
                  onSelect={() => (owned.has(choice) ? setTheme(choice) : navigate('/shop'))}
                />
              ))}
            </div>
          </div>
          <p className="text-sm text-muted">{t('settings.themeHint')}</p>
        </section>
      </Reveal>

      <div id="desktop" className="scroll-mt-32 lg:scroll-mt-36">
        {isTauri ? <DesktopSettings signedIn={!viewer.isGuest} /> : <DesktopDownload signedIn={!viewer.isGuest} />}
      </div>

      <Reveal delay={0.12}>
        <section id="privacy" className="scroll-mt-32 lg:scroll-mt-36">
          <SectionTitle>{t('settings.privacy')}</SectionTitle>
          <Card className="flex items-center gap-4">
            <div className="min-w-0 flex-1">
              <div className="font-semibold">{t('settings.analytics')}</div>
              <p className="mt-0.5 text-sm text-muted">
                {t('settings.analyticsHint')}{' '}
                <Link to="/privacy" className="text-accent underline-offset-4 hover:underline">
                  {t('settings.privacyLink')}
                </Link>
              </p>
            </div>
            <Switch checked={analytics} onChange={setAnalytics} label={t('settings.analytics')} />
          </Card>
          {!viewer.isGuest && <DeleteAccountCard />}
        </section>
      </Reveal>

      <Reveal delay={0.15}>
        <section>
          <SectionTitle>{t('settings.about')}</SectionTitle>
          <Card className="flex flex-col gap-1">
            <p className="font-display font-semibold">Lexicove</p>
            <p className="text-sm text-muted">{t('settings.version', { version: APP_VERSION })}</p>
            <p className="text-sm text-muted">{t('settings.license')}</p>
            <p className="text-sm text-muted">
              {t('about.madeBy')}{' '}
              <a href="https://vertex-studio-three-phi.vercel.app" target="_blank" rel="noreferrer" className="font-semibold text-accent underline-offset-4 hover:underline">
                Vertex Studio
              </a>
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
            <a href={REPO_URL} target="_blank" rel="noreferrer" className="btn btn-secondary">
              <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden="true">
                <path d={siGithub.path} />
              </svg>
              {t('settings.source')}
              <ExternalLink className="size-3.5 text-muted" />
            </a>
            <Link to="/about" className="btn btn-secondary">
              <Sparkles className="size-4" />
              {t('about.fromSettings')}
            </Link>
            </div>
          </Card>
        </section>
      </Reveal>
    </div>
  )
}

/** Streak reminders over Web Push, at 19:00 local time on days with a streak at risk. */
function ReminderSetting() {
  const { t, i18n } = useTranslation()
  const support = pushSupport()
  const [on, setOn] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    void isSubscribed().then(setOn)
  }, [])

  async function toggle(next: boolean) {
    // The browser's own permission prompt can't be styled, so ours explains first.
    if (next && Notification.permission !== 'granted') {
      const ok = await confirmDialog({ title: t('settings.reminders.askTitle'), text: t('settings.reminders.askText', { time: clockTime(19, 0, i18n.language) }), confirm: t('settings.reminders.allow') })
      if (!ok) return
    }
    setBusy(true)
    try {
      if (next) await subscribe(serverLocale(useSettings.getState().locale))
      else await unsubscribe()
      setOn(next)
      if (next) toast(t('settings.reminders.on'), 'ok', '🔔')
    } catch (error) {
      toast(t(error instanceof PushError && error.message === 'denied' ? 'settings.reminders.denied' : 'settings.reminders.failed'), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="flex items-center gap-4 border-t border-line pt-5">
        <BellRing className="size-5 shrink-0 text-muted" />
        <div className="min-w-0 flex-1">
          <div className="font-semibold">{t('settings.reminders.title')}</div>
          <p className="mt-0.5 text-sm text-muted">
            {support === 'ok' ? t('settings.reminders.hint', { time: clockTime(19, 0, i18n.language) }) : t(`settings.reminders.${support}`)}
          </p>
        </div>
        {support === 'ok' && <Switch checked={on} onChange={(next) => !busy && void toggle(next)} label={t('settings.reminders.title')} />}
      </div>
      {on && (
        <>
          <PushTopicSetting
            topic="word_push"
            icon={Sparkles}
            title={t('settings.reminders.word')}
            hint={t('settings.reminders.wordHint', { time: clockTime(9, 0, i18n.language) })}
          />
          <PushTopicSetting topic="duel_push" icon={Swords} title={t('settings.reminders.duel')} hint={t('settings.reminders.duelHint')} />
        </>
      )}
    </>
  )
}

/** The Notion workspace and its tables; unlinking and disconnecting live only here. */
function NotionSettings() {
  const loaded = useLibrary((s) => s.loaded)
  const load = useLibrary((s) => s.load)
  useEffect(() => {
    if (!loaded) void load().catch(() => {})
  }, [loaded, load])
  return (
    <Reveal delay={0.18}>
      <section>
        <SectionTitle>Notion</SectionTitle>
        <NotionPanel manage onMessage={(text, tone) => toast(text, tone === 'error' ? 'error' : 'ok')} />
      </section>
    </Reveal>
  )
}

const CARD_INTERVALS = [0, 15, 30, 60] as const

/** Only in the desktop app (src-tauri): its version and update, word cards, start with the system, the hotkey. */
function DesktopSettings({ signedIn }: { signedIn: boolean }) {
  const { t } = useTranslation()
  const { cardEvery, setCardEvery, quiet, setQuiet, quietHours, setQuietHours } = useSettings()
  const [autostart, setAutostart] = useState<boolean | null>(null)

  useEffect(() => {
    void startsWithSystem()
      .then(setAutostart)
      .catch(() => setAutostart(false))
  }, [])

  async function toggleAutostart(on: boolean) {
    try {
      await setStartsWithSystem(on)
      setAutostart(on)
    } catch {
      toast(t('errors.generic'), 'error')
    }
  }

  return (
    <Reveal delay={0.21}>
      <section>
        <SectionTitle>{t('settings.desktop.title')}</SectionTitle>
        <Card className="flex flex-col gap-5">
          <DesktopUpdate />
          {signedIn && (
            <>
              <div className="flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-start gap-4">
                  <Monitor className="mt-0.5 size-5 shrink-0 text-muted" />
                  <div className="min-w-0">
                    <div className="font-semibold">{t('settings.desktop.cards')}</div>
                    <p className="mt-0.5 text-sm text-muted">{t('settings.desktop.cardsHint')}</p>
                  </div>
                </div>
                <Segmented
                  label={t('settings.desktop.cards')}
                  value={String(cardEvery)}
                  onChange={(value) => setCardEvery(Number(value))}
                  options={CARD_INTERVALS.map((minutes) => ({
                    value: String(minutes),
                    label: minutes === 0 ? t('settings.desktop.off') : t('settings.desktop.minutes', { count: minutes }),
                  }))}
                />
              </div>
              <div className="flex items-center gap-4 border-t border-line pt-5">
                <Moon className="size-5 shrink-0 text-muted" />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{t('settings.desktop.quiet')}</div>
                  <p className="mt-0.5 text-sm text-muted">{t('settings.desktop.quietHint')}</p>
                </div>
                <Switch checked={quiet} onChange={setQuiet} label={t('settings.desktop.quiet')} />
              </div>
              <div className="flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-start gap-4">
                  <Clock className="mt-0.5 size-5 shrink-0 text-muted" />
                  <div className="min-w-0">
                    <div className="font-semibold">{t('settings.desktop.quietHours')}</div>
                    <p className="mt-0.5 text-sm text-muted">{t('settings.desktop.quietHoursHint')}</p>
                  </div>
                </div>
                <Segmented
                  label={t('settings.desktop.quietHours')}
                  value={quietHours}
                  onChange={(value) => setQuietHours(value as QuietHours)}
                  options={QUIET_HOURS.map((value) => {
                    const span = parseQuietHours(value)
                    return { value, label: span ? `${span.from}–${span.to}` : t('settings.desktop.quietHoursOff') }
                  })}
                />
              </div>
            </>
          )}
          <div className="flex items-center gap-4 border-t border-line pt-5">
            <Power className="size-5 shrink-0 text-muted" />
            <div className="min-w-0 flex-1">
              <div className="font-semibold">{t('settings.desktop.autostart')}</div>
              <p className="mt-0.5 text-sm text-muted">{t('settings.desktop.autostartHint')}</p>
            </div>
            {autostart !== null && (
              <Switch checked={autostart} onChange={(on) => void toggleAutostart(on)} label={t('settings.desktop.autostart')} />
            )}
          </div>
          {signedIn && (
            <div className="flex items-center gap-4 border-t border-line pt-5">
              <Keyboard className="size-5 shrink-0 text-muted" />
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{t('settings.desktop.hotkey')}</div>
                <p className="mt-0.5 text-sm text-muted">{t('settings.desktop.hotkeyHint')}</p>
              </div>
              <HotkeyPicker />
            </div>
          )}
          <div className="flex flex-col gap-3 border-t border-line pt-5">
            <div className="flex items-start gap-4">
              <Target className="mt-0.5 size-5 shrink-0 text-muted" />
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{t('focus.look.key')}</div>
                <p className="mt-0.5 text-sm text-muted">{t('focus.look.keyHint')}</p>
              </div>
            </div>
            <div className="pl-9">
              <FocusKeyPicker />
            </div>
          </div>
        </Card>
      </section>
    </Reveal>
  )
}

/** Ctrl+Shift plus a letter or digit the user presses; the desktop app re-registers it at once. */
function HotkeyPicker() {
  const { t } = useTranslation()
  const hotkey = useSettings((s) => s.hotkey)
  const saveHotkey = useSettings((s) => s.setHotkey)
  const [listening, setListening] = useState(false)

  useEffect(() => {
    if (!listening) return
    function onKey(event: KeyboardEvent) {
      event.preventDefault()
      if (event.key === 'Escape') {
        setListening(false)
        return
      }
      const key = /^(Key|Digit)([A-Z0-9])$/.exec(event.code)?.[2]
      if (!key) return
      setListening(false)
      void setHotkey(key)
        .then(() => {
          saveHotkey(key)
          toast(t('settings.desktop.hotkeySaved', { keys: `Ctrl Shift ${key}` }))
        })
        .catch(() => toast(t('settings.desktop.hotkeyTaken', { keys: `Ctrl Shift ${key}` }), 'error'))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [listening, saveHotkey, t])

  return (
    <div className="flex shrink-0 flex-col items-end gap-1.5">
      <kbd className="rounded-md border border-line bg-surface px-2 py-1 text-xs font-semibold">
        {listening ? t('settings.desktop.hotkeyPress') : `Ctrl Shift ${hotkey}`}
      </kbd>
      <button type="button" className="btn btn-ghost h-8 px-2.5 text-xs" onClick={() => setListening((on) => !on)}>
        {listening ? t('common.cancel') : t('settings.desktop.hotkeyChange')}
      </button>
    </div>
  )
}

/** The installed version and its update: check, download progress, restart. */
function DesktopUpdate() {
  const { t } = useTranslation()
  const [status, setStatus] = useState<UpdateStatus | null>(null)

  useEffect(() => {
    void updateStatus()
      .then(setStatus)
      .catch(() => {})
    return onUpdate(setStatus)
  }, [])

  if (!status) return null
  const line =
    status.state === 'checking'
      ? t('settings.desktop.update.checking')
      : status.state === 'downloading'
        ? t('settings.desktop.update.downloading', { version: status.version, percent: status.percent ?? 0 })
        : status.state === 'ready'
          ? t('settings.desktop.update.ready', { version: status.version })
          : status.state === 'none'
            ? t('settings.desktop.update.none')
            : status.state === 'error'
              ? t('settings.desktop.update.error')
              : status.state === 'disabled'
                ? t('settings.desktop.update.disabled')
                : t('settings.desktop.update.auto')

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-4">
        <RefreshCw className="mt-0.5 size-5 shrink-0 text-muted" />
        <div className="min-w-0">
          <div className="font-semibold">{t('settings.desktop.update.title', { version: status.current })}</div>
          <p className="mt-0.5 text-sm text-muted" aria-live="polite">
            {line}
          </p>
          {status.notes && (status.state === 'ready' || status.state === 'downloading') && (
            <div className="mt-3 rounded-control border border-line bg-surface p-3">
              <div className="text-xs font-semibold tracking-wide text-subtle uppercase">{t('settings.desktop.update.whatsNew')}</div>
              <p className="mt-1 text-sm whitespace-pre-line">{status.notes}</p>
            </div>
          )}
        </div>
      </div>
      {status.state === 'ready' ? (
        <button
          type="button"
          className="btn btn-primary shrink-0"
          onClick={() => void installUpdate().catch(() => toast(t('settings.desktop.update.error'), 'error'))}
        >
          {t('settings.desktop.update.install')}
        </button>
      ) : status.state !== 'disabled' ? (
        <button
          type="button"
          className="btn btn-secondary shrink-0"
          disabled={status.state === 'checking' || status.state === 'downloading'}
          onClick={() => void checkForUpdate()}
        >
          {t('settings.desktop.update.check')}
        </button>
      ) : null}
    </div>
  )
}

/** On the website: the desktop app to download. One link always gets the newest installer. */
function DesktopDownload({ signedIn }: { signedIn: boolean }) {
  const { t } = useTranslation()
  return (
    <Reveal delay={0.24}>
      <section>
        <SectionTitle>{t('settings.desktop.title')}</SectionTitle>
        <Card className="flex flex-col gap-4">
          <div className="flex items-start gap-4">
            <Monitor className="mt-0.5 size-5 shrink-0 text-muted" />
            <div className="min-w-0">
              <div className="font-semibold">{t('settings.desktop.download.title')}</div>
              <p className="mt-0.5 text-sm text-muted">{t('settings.desktop.download.text')}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {signedIn && (
              <button type="button" className="btn btn-primary" onClick={() => openInDesktopApp('/settings')}>
                <Monitor className="size-4" />
                {t('settings.desktop.download.open')}
              </button>
            )}
            <a href={DESKTOP_DOWNLOAD_URL} className={cx('btn', signedIn ? 'btn-secondary' : 'btn-primary')} rel="noreferrer">
              <Download className="size-4" />
              {t('settings.desktop.download.windows')}
            </a>
            <a href={DESKTOP_RELEASES_URL} target="_blank" rel="noreferrer" className="btn btn-secondary">
              {t('settings.desktop.download.other')}
              <ExternalLink className="size-3.5 text-muted" />
            </a>
          </div>
          <p className="text-xs text-subtle">{t('settings.desktop.download.smartscreen')}</p>
        </Card>
      </section>
    </Reveal>
  )
}

/** One kind of notification, for everyone who has reminders on. */
function PushTopicSetting({ topic, icon: Icon, title, hint }: { topic: PushTopic; icon: LucideIcon; title: string; hint: string }) {
  const on = useProfile((s) => s.profile?.[topic] ?? true)
  const setPushTopic = useProfile((s) => s.setPushTopic)
  return (
    <div className="flex items-center gap-4 pl-9">
      <Icon className="size-5 shrink-0 text-muted" />
      <div className="min-w-0 flex-1">
        <div className="font-semibold">{title}</div>
        <p className="mt-0.5 text-sm text-muted">{hint}</p>
      </div>
      <Switch checked={on} onChange={(next) => void setPushTopic(topic, next)} label={title} />
    </div>
  )
}

/** One interface style, drawn as a small card and button in that style. */
function UiStyleCard({ style, active, onSelect }: { style: UiStyle; active: boolean; onSelect: () => void }) {
  const { t } = useTranslation()
  const size = style === 'compact' ? 'text-xs' : style === 'large' ? 'text-base' : 'text-sm'
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onSelect}
      className={cx(
        'flex flex-col overflow-hidden rounded-card border-2 text-left transition-transform hover:-translate-y-0.5',
        active ? 'border-accent' : 'border-line',
      )}
    >
      <div data-ui={style} className="pointer-events-none flex h-28 flex-col justify-center gap-2 bg-bg p-3" aria-hidden="true">
        <div className="glass rounded-card p-2.5">
          <div className={cx('font-display font-semibold', size)}>Aa</div>
          <div className="mt-1 h-1.5 w-3/4 rounded-full bg-muted/40" />
        </div>
        <span className={cx('btn btn-primary h-7 self-start px-3', size)}>{t('settings.ui.sample')}</span>
      </div>
      <div className="flex items-center gap-2 border-t border-line px-3 py-2.5">
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold">{t(`settings.ui.${style}.name`)}</div>
          <div className="text-xs text-muted">{t(`settings.ui.${style}.text`)}</div>
        </div>
        {active && <Check className="size-4 shrink-0 text-accent" />}
      </div>
    </button>
  )
}

function ThemeCard({
  choice,
  active,
  locked = false,
  price,
  onSelect,
}: {
  choice: ThemeChoice
  active: boolean
  /** A shop theme this account doesn't own yet: the card opens the shop instead. */
  locked?: boolean
  price?: number
  onSelect: () => void
}) {
  const { t } = useTranslation()
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={active}
      className={cx(
        'group relative overflow-hidden rounded-card border-2 text-left transition-transform hover:-translate-y-0.5',
        active ? 'border-accent' : 'border-line',
      )}
    >
      {choice === 'auto' ? (
        <div className="grid h-28 grid-cols-2">
          <ThemePreview theme="daylight" />
          <ThemePreview theme="midnight" />
        </div>
      ) : (
        <ThemePreview theme={choice} className="h-28" />
      )}
      {locked && (
        <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full bg-bg/80 px-2 py-1 text-xs font-semibold backdrop-blur">
          <Lock className="size-3" />
          {price !== undefined && (
            <>
              <Coins className="size-3 text-coin" />
              {price}
            </>
          )}
        </span>
      )}
      <div className="flex items-start justify-between gap-2 bg-surface p-3">
        <div>
          <div className="font-semibold">{t(`settings.themes.${choice}`)}</div>
          <div className="text-xs text-muted">{t(`settings.themeDescriptions.${choice}`)}</div>
        </div>
        {active && (
          <span className="bg-gradient-accent grid size-5 shrink-0 place-items-center rounded-full text-on-accent">
            <Check className="size-3" strokeWidth={3.5} />
          </span>
        )}
      </div>
    </button>
  )
}


/** Jump links to the sections of a long page; they scroll along at the top. */
function SettingsNav({ guest }: { guest: boolean }) {
  const { t } = useTranslation()
  const links = [
    ['account', t('settings.account')],
    ['learning', t('settings.study')],
    ['sounds', t('settings.soundsAndAlerts')],
    ...(guest ? [] : [['notion', 'Notion']]),
    ['interface', t('settings.appearance')],
    ['desktop', t('settings.desktop.title')],
    ['privacy', t('settings.privacy')],
  ] as const
  return (
    <nav aria-label={t('settings.jump')} className="sticky top-[calc(4rem+env(safe-area-inset-top))] z-10 -mx-1 flex gap-1.5 overflow-x-auto bg-bg/85 px-1 py-2 backdrop-blur [scrollbar-width:none] lg:top-20">
      {links.map(([id, label]) => (
        <a
          key={id}
          href={`#${id}`}
          onClick={(event) => {
            event.preventDefault()
            document.getElementById(id)?.scrollIntoView({ block: 'start' })
          }}
          className="shrink-0 rounded-full border border-line bg-surface px-3 py-1.5 text-sm font-medium text-muted transition-colors hover:text-fg"
        >
          {label}
        </a>
      ))}
    </nav>
  )
}

/**
 * Deleting the account: the words, progress, books and everything else go for good. Asks twice
 * (the second time the person types their username), then removes the cloud books and the
 * account on the server (delete_my_account) and signs out.
 */
function DeleteAccountCard() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const signOut = useAuth((st) => st.signOut)
  const word = useProfile((st) => st.profile?.username) ?? 'delete'

  async function remove() {
    if (!supabase) return
    setBusy(true)
    try {
      const { data: auth } = await supabase.auth.getUser()
      const uid = auth.user?.id
      if (uid) {
        // The files of cloud books first: the database can't remove them itself.
        const { data: files } = await supabase.storage.from('books').list(uid, { limit: 1000 })
        if (files?.length) await supabase.storage.from('books').remove(files.map((f: { name: string }) => `${uid}/${f.name}`))
      }
      const { error } = await supabase.rpc('delete_my_account')
      if (error) throw error
      await signOut().catch(() => {})
      localStorage.clear()
      toast(t('settings.deleteAccount.done'), 'ok')
      navigate('/welcome')
    } catch {
      toast(t('errors.generic'), 'error')
      setBusy(false)
    }
  }

  return (
    <Card className="mt-3 flex flex-col gap-3 border-danger/30 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <div className="font-semibold">{t('settings.deleteAccount.title')}</div>
        <p className="mt-0.5 text-sm text-muted">{t('settings.deleteAccount.hint')}</p>
      </div>
      <button type="button" className="btn btn-secondary shrink-0 text-danger" onClick={() => setOpen(true)}>
        {t('settings.deleteAccount.button')}
      </button>
      <Modal
        open={open}
        onClose={() => (busy ? undefined : setOpen(false))}
        title={t('settings.deleteAccount.title')}
        footer={
          <>
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setOpen(false)}>
              {t('common.cancel')}
            </button>
            <button type="button" className="btn btn-primary bg-danger" disabled={busy || typed.trim() !== word} onClick={() => void remove()}>
              {t('settings.deleteAccount.confirm')}
            </button>
          </>
        }
      >
        <p className="text-sm text-muted">{t('settings.deleteAccount.warning')}</p>
        <label className="mt-4 block text-sm font-medium">
          {t('settings.deleteAccount.type', { word })}
          <input className="input mt-1.5 h-10 w-full" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" spellCheck={false} />
        </label>
      </Modal>
    </Card>
  )
}
