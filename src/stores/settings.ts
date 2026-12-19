import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { detectLocale, type Locale, type TranslateTo } from '../lib/locale'
import type { QuietHours } from '../lib/quietHours'

export const DARK_THEMES = ['midnight', 'ocean', 'forest', 'ember', 'dusk', 'graphite', 'plum', 'nord'] as const
export const LIGHT_THEMES = ['daylight', 'arcade', 'mono', 'sand'] as const

/** How the interface is drawn, on top of the theme's colours (src/styles/index.css, data-ui). */
export const UI_STYLES = ['classic', 'compact', 'large', 'playful', 'minimal'] as const
export type UiStyle = (typeof UI_STYLES)[number]
/** Sold in the shop; the item id is `theme_<name>`. */
export const SHOP_THEMES = ['sakura', 'terminal', 'neon', 'cosmos'] as const
export const THEMES = [...DARK_THEMES, ...LIGHT_THEMES, ...SHOP_THEMES, 'auto'] as const
export type ThemeChoice = (typeof THEMES)[number]
export type Theme = Exclude<ThemeChoice, 'auto'>
export type ShopTheme = (typeof SHOP_THEMES)[number]

export function isShopTheme(theme: ThemeChoice): theme is ShopTheme {
  return (SHOP_THEMES as readonly string[]).includes(theme)
}

export const DAILY_GOALS = [10, 20, 30, 50] as const

export type TimeFormat = 'auto' | '24' | '12'

type SettingsState = {
  theme: ThemeChoice
  uiStyle: UiStyle
  /** Apple-style interface layer (system font, continuous corners, capsule buttons). On by default. */
  appleStyle: boolean
  /** Send anonymous usage statistics (see src/lib/analytics.ts and the privacy policy). */
  analytics: boolean
  /** Short sounds for answers, coins and level-ups (src/lib/sounds.ts). */
  sounds: boolean
  /** The language being learnt (src/lib/target.ts): en, es or de. */
  target: 'en' | 'es' | 'de'
  /** Which way lessons ask: the word to its translation, back, or both by turns. */
  direction: 'mix' | 'forward' | 'back'
  /** Lessons on words of one language level only ('all': every word). */
  lessonLevel: 'all' | 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2'
  /** Which translation the Spanish and German starter decks come with (auto: the usual one). */
  deckTr: 'auto' | 'uk' | 'en' | 'es'
  /** Creaks, ticks and coin jingles when a chest opens (src/lib/chestSounds.ts). */
  chestSounds: boolean
  /** The device voice chosen for each language, by its name (src/lib/speech.ts); the best one otherwise. */
  voices: Partial<Record<string, string>>
  /** Toasts when a friend comes online or beats your record (src/lib/friendPulse.ts). */
  friendAlerts: boolean
  /** Desktop sidebar folded to icons (Ctrl+ or the button at its foot). */
  sidebarFolded: boolean
  /** A short buzz for right and wrong answers on phones that can (src/lib/cosmetics.ts). */
  vibration: boolean
  /** 19:00 or 7:00 PM; "auto" follows the device (src/lib/time.ts). */
  timeFormat: TimeFormat
  locale: Locale
  /** What English words are translated into; "auto" follows the interface (src/lib/locale.ts). */
  translateTo: TranslateTo | 'auto'
  /** Answers per day for guests; signed-in users keep theirs in the profile. */
  dailyGoal: number
  /** The first-visit tips were shown (or skipped) on this device. */
  onboarded: boolean
  /** Desktop app: minutes between word cards, 0 for none. */
  cardEvery: number
  /** Desktop app: no cards for now. */
  quiet: boolean
  /** Desktop app: hours of the day without cards (src/lib/quietHours.ts). */
  quietHours: QuietHours
  /** Desktop app: the key of the add-a-word hotkey, with Ctrl+Shift. */
  hotkey: string
  setTheme: (theme: ThemeChoice) => void
  setUiStyle: (uiStyle: UiStyle) => void
  setAppleStyle: (appleStyle: boolean) => void
  setAnalytics: (analytics: boolean) => void
  setSounds: (sounds: boolean) => void
  setTarget: (target: 'en' | 'es' | 'de') => void
  setDeckTr: (deckTr: 'auto' | 'uk' | 'en' | 'es') => void
  setDirection: (direction: 'mix' | 'forward' | 'back') => void
  setLessonLevel: (lessonLevel: 'all' | 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2') => void
  setChestSounds: (chestSounds: boolean) => void
  setVoice: (lang: string, name: string | null) => void
  setFriendAlerts: (friendAlerts: boolean) => void
  setSidebarFolded: (sidebarFolded: boolean) => void
  setVibration: (vibration: boolean) => void
  setTimeFormat: (timeFormat: TimeFormat) => void
  setLocale: (locale: Locale) => void
  setTranslateTo: (translateTo: TranslateTo | 'auto') => void
  setDailyGoal: (dailyGoal: number) => void
  setOnboarded: (onboarded: boolean) => void
  setCardEvery: (minutes: number) => void
  setQuiet: (quiet: boolean) => void
  setQuietHours: (quietHours: QuietHours) => void
  setHotkey: (hotkey: string) => void
}

// The storage key is also read by public/theme-init.js before React loads.
export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      theme: 'midnight',
      uiStyle: 'classic',
      appleStyle: true,
      // Off until the person turns it on (EU rules: no statistics without consent).
      analytics: false,
      sounds: true,
      target: 'en',
      deckTr: 'auto',
      direction: 'mix',
      lessonLevel: 'all',
      chestSounds: true,
      voices: {},
      friendAlerts: true,
      sidebarFolded: false,
      vibration: true,
      timeFormat: 'auto',
      locale: detectLocale(),
      translateTo: 'auto',
      dailyGoal: 20,
      onboarded: false,
      cardEvery: 30,
      quiet: false,
      quietHours: 'off',
      hotkey: 'E',
      setTheme: (theme) => set({ theme }),
      setUiStyle: (uiStyle) => set({ uiStyle }),
      setAppleStyle: (appleStyle) => set({ appleStyle }),
      setAnalytics: (analytics) => set({ analytics }),
      setSounds: (sounds) => set({ sounds }),
      setTarget: (target) => set({ target }),
      setDeckTr: (deckTr) => set({ deckTr }),
      setDirection: (direction) => set({ direction }),
      setLessonLevel: (lessonLevel) => set({ lessonLevel }),
      setChestSounds: (chestSounds) => set({ chestSounds }),
      setVoice: (lang, name) => set((state) => ({ voices: { ...state.voices, [lang]: name ?? undefined } })),
      setFriendAlerts: (friendAlerts) => set({ friendAlerts }),
      setSidebarFolded: (sidebarFolded) => set({ sidebarFolded }),
      setVibration: (vibration) => set({ vibration }),
      setTimeFormat: (timeFormat) => set({ timeFormat }),
      setLocale: (locale) => set({ locale }),
      setTranslateTo: (translateTo) => set({ translateTo }),
      setDailyGoal: (dailyGoal) => set({ dailyGoal }),
      setOnboarded: (onboarded) => set({ onboarded }),
      setCardEvery: (cardEvery) => set({ cardEvery }),
      setQuiet: (quiet) => set({ quiet }),
      setQuietHours: (quietHours) => set({ quietHours }),
      setHotkey: (hotkey) => set({ hotkey }),
    }),
    {
      name: 'lexicove-settings',
      partialize: ({ theme, uiStyle, appleStyle, analytics, sounds, target, deckTr, direction, lessonLevel, chestSounds, voices, vibration, timeFormat, locale, translateTo, dailyGoal, onboarded, cardEvery, quiet, quietHours, hotkey }) => ({
        theme,
        uiStyle,
        appleStyle,
        analytics,
        sounds,
        target,
        deckTr,
        // Which way lessons ask and the lesson's level stay as chosen.
        direction,
        lessonLevel,
        chestSounds,
        voices,
        vibration,
        timeFormat,
        locale,
        translateTo,
        dailyGoal,
        onboarded,
        cardEvery,
        quiet,
        quietHours,
        hotkey,
      }),
    },
  ),
)

export function resolveTheme(choice: ThemeChoice): Theme {
  if (choice !== 'auto') return choice
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'daylight' : 'midnight'
}
