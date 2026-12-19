import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { cx } from '../lib/cx'
import { useTranslation } from 'react-i18next'
import {
  Activity,
  AlertTriangle,
  Bug,
  CircleCheck,
  ImagePlus,
  Lightbulb,
  RotateCcw,
  Trash2,
  BookOpen,
  BookText,
  Coins,
  ExternalLink,
  Flag,
  Gift,
  KeyRound,
  MessageCircle,
  Loader2,
  RefreshCw,
  Search,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
  VolumeX,
} from '../components/icons'
import { BarList, ColumnChart, formatNumber, Heatmap, Meter, type Point } from '../components/charts'
import { BrandIcon } from '../components/BrandIcon'
import { AreaChart, CountUp, Kpi, Panel } from '../components/glass'
import { ModerationView } from '../components/community/ModerationView'
import { relativeTime } from '../components/words/NotionPanel'
import { confirmDialog } from '../components/Confirm'
import { Badge, Card, Reveal, Segmented, Select, Switch } from '../components/ui'
import {
  admin,
  FREE_LIMITS,
  formatBytes,
  isAdmin,
  ROLE_RANK,
  type AdminSource,
  type AdminUser,
  type AuditEntry,
  type FeedbackItem,
} from '../lib/admin'
import { Link } from 'react-router'
import { TIERS } from '../lib/community'
import { LOCALE_NAMES, type Locale } from '../lib/locale'
import { REPO_URL } from '../lib/platform'
import { useViewer } from '../lib/viewer'
import type { Role } from '../stores/profile'

type Tab = 'overview' | 'economy' | 'moderation' | 'feedback' | 'users' | 'roles' | 'storage' | 'notion' | 'system' | 'audit'

const ROLES: Role[] = ['user', 'tester', 'moderator', 'admin', 'owner']

const LINKS = [
  { key: 'supabase', url: 'https://supabase.com/dashboard/project/eahfdgqyjeyensmskvcg' },
  { key: 'vercel', url: 'https://vercel.com/mikolazzzzzs-projects/lexicove' },
  { key: 'github', url: REPO_URL },
  { key: 'notion', url: 'https://www.notion.so/profile/integrations' },
] as const

export function AdminPage() {
  const { t, i18n } = useTranslation()
  const viewer = useViewer()
  const [tab, setTab] = useState<Tab>('overview')
  // Where a tab puts its Refresh button: to the right of the tabs, on the same line.
  const [actions, setActions] = useState<HTMLElement | null>(null)

  if (!isAdmin(viewer.role)) {
    return (
      <Card className="mx-auto mt-8 flex max-w-md flex-col items-center gap-3 py-10 text-center">
        <ShieldAlert className="size-10 text-subtle" strokeWidth={1.6} />
        <h2 className="font-display text-lg font-semibold">{t('admin.noAccess')}</h2>
        <p className="text-sm text-muted">{t('admin.noAccessText')}</p>
      </Card>
    )
  }

  const hour = new Date().getHours()
  const tabs = ['overview', 'economy', 'moderation', 'feedback', 'users', 'roles', 'storage', 'notion', 'system', 'audit'] as const
  return (
    <div className="admin-glass flex flex-col">
      <AdminActions.Provider value={actions}>
      <div className="flex min-w-0 flex-1 flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold">{t(hour < 12 ? 'admin.hello.morning' : hour < 18 ? 'admin.hello.day' : 'admin.hello.evening', { name: viewer.name })}</h1>
          <p className="text-sm text-muted">{new Date().toLocaleDateString(i18n.language, { weekday: 'long', day: 'numeric', month: 'long' })} · {t(`admin.tabs.${tab}`)}</p>
        </div>
        <div ref={setActions} className="ml-auto flex items-center" />
      </div>
      <Reveal className="min-w-0 max-w-full overflow-x-auto">
        <Segmented label={t('admin.title')} value={tab} onChange={setTab} options={tabs.map((value) => ({ value, label: t(`admin.tabs.${value}`) }))} />
      </Reveal>
      {/* Switching sections: the old panes fade, the new ones rise in one after another. */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab} className="admin-panes flex flex-col gap-4" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22 }}>
          {tab === 'overview' && <OverviewTab />}
          {tab === 'economy' && <EconomyTab />}
          {tab === 'moderation' && <ModerationView />}
          {tab === 'feedback' && <FeedbackTab />}
          {tab === 'users' && <UsersTab viewerRole={viewer.role} />}
          {tab === 'roles' && <RolesTab />}
          {tab === 'storage' && <StorageTab />}
          {tab === 'notion' && <NotionTab />}
          {tab === 'system' && <SystemTab />}
          {tab === 'audit' && <AuditTab />}
        </motion.div>
      </AnimatePresence>
      </div>
      </AdminActions.Provider>
    </div>
  )
}

// ---------- shared ----------

function useLoad<T>(loader: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [loadedAt, setLoadedAt] = useState<string | null>(null)

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setData(await loader())
      setLoadedAt(new Date().toISOString())
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setLoading(false)
    }
  }, [loader])

  useEffect(() => {
    void reload()
  }, [reload])

  return { data, error, loading, reload, loadedAt }
}

const AdminActions = createContext<HTMLElement | null>(null)

function TabHeader({ loading, loadedAt, onReload }: { loading: boolean; loadedAt: string | null; onReload: () => void }) {
  const { t, i18n } = useTranslation()
  const slot = useContext(AdminActions)
  const content = (
    <div className="flex items-center justify-end gap-3 text-xs text-subtle">
      {loadedAt && <span>{t('admin.updated', { time: relativeTime(loadedAt, i18n.language) })}</span>}
      <button type="button" className="btn btn-secondary h-9 px-3" onClick={onReload} disabled={loading}>
        <RefreshCw className={loading ? 'size-4 animate-spin' : 'size-4'} />
        {t('admin.refresh')}
      </button>
    </div>
  )
  return slot ? createPortal(content, slot) : content
}

function ErrorBox({ message }: { message: string }) {
  return (
    <p role="alert" className="flex gap-2 rounded-control border border-danger/30 bg-danger/10 p-3 text-sm text-danger">
      <AlertTriangle className="mt-0.5 size-4 shrink-0" />
      {message}
    </p>
  )
}

/** Today at a glance: a ring of today against the best day of the month, and the hours. */
function TodayPanel({ active, best, hours }: { active: number; best: number; hours: number[] }) {
  const { t } = useTranslation()
  const pct = best > 0 ? Math.min(100, Math.round((active / best) * 100)) : 0
  const r = 34
  const c = 2 * Math.PI * r
  const top = Math.max(1, ...hours)
  return (
    <Card>
      <div className="flex items-center justify-between">
        <h3 className="font-display font-semibold">{t('admin.today.title')}</h3>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-success/15 px-2 py-0.5 text-xs font-semibold text-success">
          <span className="size-1.5 animate-pulse rounded-full bg-success" />
          {t('admin.today.live')}
        </span>
      </div>
      <div className="mt-4 flex items-center gap-5">
        <svg viewBox="0 0 84 84" className="size-24 shrink-0 -rotate-90" aria-hidden="true">
          <circle cx="42" cy="42" r={r} fill="none" stroke="color-mix(in oklab, var(--fg) 10%, transparent)" strokeWidth="8" />
          <motion.circle cx="42" cy="42" r={r} fill="none" stroke="var(--accent)" strokeWidth="8" strokeLinecap="round" strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - pct / 100) }} transition={{ duration: 1, ease: 'easeOut' }} />
        </svg>
        <div>
          <div className="font-display text-3xl font-semibold tabular-nums"><CountUp value={active} /></div>
          <div className="text-sm text-muted">{t('admin.today.active', { pct })}</div>
        </div>
      </div>
      <p className="mt-4 text-xs text-subtle">{t('admin.today.hours')}</p>
      <div className="mt-2 flex h-14 items-end gap-[3px]" aria-hidden="true">
        {hours.map((n, i) => (
          <motion.span key={i} className="flex-1 rounded-sm bg-accent/70" initial={{ height: 0 }} animate={{ height: `${Math.max(6, (n / top) * 100)}%` }} transition={{ duration: 0.5, delay: i * 0.015 }} />
        ))}
      </div>
    </Card>
  )
}

/** The last 7 days against the 7 before, in % (null when the week before had nothing). */
function weekChange(rows: Array<{ count: number }>): number | null {
  const last = rows.slice(-7).reduce((a, r) => a + r.count, 0)
  const before = rows.slice(-14, -7).reduce((a, r) => a + r.count, 0)
  return before > 0 ? Math.round(((last - before) / before) * 100) : null
}

const toPoints = (record: Record<string, number>, rename?: (key: string) => string): Point[] =>
  Object.entries(record)
    .map(([key, value]) => ({ label: rename ? rename(key) : key, value }))
    .sort((a, b) => b.value - a.value)

// ---------- economy ----------

function EconomyTab() {
  const { t, i18n } = useTranslation()
  const { data, error, loading, reload, loadedAt } = useLoad(admin.economy)

  if (!data) {
    return (
      <>
        <TabHeader loading={loading} loadedAt={loadedAt} onReload={reload} />
        {error ? <ErrorBox message={error} /> : <LoadingCard />}
      </>
    )
  }

  const reason = (key: string) => t(`admin.economy.reasons.${key}`, { defaultValue: key })
  const earned: Point[] = [
    { label: reason('answers'), value: data.answer_coins_30d },
    ...data.earned_by_reason.map((row) => ({ label: reason(row.reason), value: row.amount })),
  ].sort((a, b) => b.value - a.value)
  const spent: Point[] = data.spent_daily.map((row) => {
    const date = new Date(`${row.day}T12:00:00`)
    return {
      label: date.toLocaleDateString(i18n.language, { day: 'numeric', month: 'short' }),
      hint: date.toLocaleDateString(i18n.language, { weekday: 'long', day: 'numeric', month: 'long' }),
      value: row.value,
    }
  })

  return (
    <div className="flex flex-col gap-4">
      <TabHeader loading={loading} loadedAt={loadedAt} onReload={reload} />
      {error && <ErrorBox message={error} />}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi
          icon={<Coins className="size-5" />}
          tone="coin"
          label={t('admin.economy.kpi.circulation')}
          value={data.circulation}
          delta={t('admin.economy.kpi.holders', { n: data.holders })}
        />
        <Kpi icon={<ShoppingBag className="size-5" />} tone="accent" label={t('admin.economy.kpi.spent')} value={data.spent_30d} />
        <Kpi icon={<Gift className="size-5" />} tone="fire" label={t('admin.economy.kpi.chests')} value={data.chests_30d} />
        <Kpi icon={<Trophy className="size-5" />} tone="success" label={t('admin.economy.kpi.league')} value={data.league_players} />
        <Kpi icon={<MessageCircle className="size-5" />} tone="accent-2" label={t('admin.economy.kpi.messages')} value={data.chat.messages_7d} />
        <Kpi icon={<Flag className="size-5" />} tone="fire" label={t('admin.economy.kpi.reports')} value={data.chat.open_reports} />
        <Kpi icon={<VolumeX className="size-5" />} tone="xp" label={t('admin.economy.kpi.sanctions')} value={data.chat.active_sanctions} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title={t('admin.economy.earned')} hint={t('admin.economy.earnedHint')}>
          <BarList items={earned} caption={t('admin.economy.earned')} />
        </Panel>
        <Panel title={t('admin.economy.spentDaily')} hint={t('admin.economy.spentDailyHint')}>
          <ColumnChart points={spent} caption={t('admin.economy.spentDaily')} />
        </Panel>
        <Panel title={t('admin.economy.topItems')} hint={t('admin.economy.topItemsHint')}>
          <BarList
            items={data.top_items.map((row) => ({ label: t(`shop.items.${row.item}`, { defaultValue: row.item }), value: row.owners }))}
            caption={t('admin.economy.topItems')}
          />
        </Panel>
        <Panel title={t('admin.economy.quests')} hint={t('admin.economy.questsHint')}>
          <BarList
            max={100}
            format={(value) => `${value}%`}
            items={data.quests.map((row) => ({
              label: `${t(`admin.economy.questKinds.${row.kind.replace(':', '_')}`, { defaultValue: row.kind })} · ${formatNumber(row.given)}`,
              value: row.given > 0 ? Math.round((row.claimed / row.given) * 100) : 0,
            }))}
            caption={t('admin.economy.quests')}
          />
        </Panel>
        <Panel title={t('admin.economy.leagues')} hint={t('admin.economy.leaguesHint')}>
          <BarList
            items={data.leagues.map((row) => ({ label: t(`league.tiers.${TIERS[row.tier] ?? 'bronze'}`), value: row.users }))}
            caption={t('admin.economy.leagues')}
          />
        </Panel>
        <Panel title={t('admin.economy.achievements')} hint={t('admin.economy.achievementsHint')}>
          <BarList
            items={data.achievements.slice(0, 10).map((row) => ({ label: t(`achievements.items.${row.id}.title`), value: row.unlocked }))}
            caption={t('admin.economy.achievements')}
          />
        </Panel>
      </div>
    </div>
  )
}

// ---------- overview ----------

function OverviewTab() {
  const { t, i18n } = useTranslation()
  const { data, error, loading, reload, loadedAt } = useLoad(admin.overview)
  const readerLoad = useLoad(admin.readerStats)
  const reader = readerLoad.data

  const dayLabels = useMemo(() => {
    // 2024-01-01 was a Monday.
    return Array.from({ length: 7 }, (_, i) =>
      new Date(2024, 0, 1 + i).toLocaleDateString(i18n.language, { weekday: 'short' }),
    )
  }, [i18n.language])

  const daily = (rows: Array<{ day: string; count: number }>): Point[] =>
    rows.map((row) => {
      const date = new Date(`${row.day}T12:00:00`)
      return {
        label: date.toLocaleDateString(i18n.language, { day: 'numeric', month: 'short' }),
        hint: date.toLocaleDateString(i18n.language, { weekday: 'long', day: 'numeric', month: 'long' }),
        value: row.count,
      }
    })

  if (!data) {
    return (
      <>
        <TabHeader loading={loading} loadedAt={loadedAt} onReload={reload} />
        {error ? <ErrorBox message={error} /> : <LoadingCard />}
      </>
    )
  }

  const funnel = data.funnel
  const retention = data.retention_7d.cohort > 0 ? Math.round((data.retention_7d.returned / data.retention_7d.cohort) * 100) : null
  const opens = Object.values(data.platforms).reduce((sum, n) => sum + n, 0)

  return (
    <div className="flex flex-col gap-4">
      <TabHeader
        loading={loading || readerLoad.loading}
        loadedAt={loadedAt}
        onReload={() => {
          void reload()
          void readerLoad.reload()
        }}
      />
      {error && <ErrorBox message={error} />}

      {/* The pulse first: who comes and how it changed against last week. */}
      <Group title={t('admin.groups.audience')} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi
          icon={<Users className="size-5" />}
          tone="accent"
          label={t('admin.kpi.users')}
          value={data.users_total}
          delta={data.users_7d > 0 ? t('admin.kpi.newThisWeek', { n: data.users_7d }) : undefined}
          trend={data.signups_by_day.slice(-14).map((r) => r.count)}
          change={weekChange(data.signups_by_day)}
        />
        <Kpi icon={<Activity className="size-5" />} tone="success" label={t('admin.kpi.dau')} value={data.dau} trend={data.active_by_day.slice(-14).map((r) => r.count)} change={weekChange(data.active_by_day)} />
        <Kpi icon={<Activity className="size-5" />} tone="accent-2" label={t('admin.kpi.wau')} value={data.wau} />
        <Kpi
          icon={<UserPlus className="size-5" />}
          tone="xp"
          label={t('admin.kpi.retention')}
          value={retention === null ? '—' : `${retention}%`}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3 [&>*]:min-w-0">
        <Panel title={t('admin.charts.active')} hint={t('admin.charts.last30')} className="xl:col-span-2">
          <AreaChart points={daily(data.active_by_day)} caption={t('admin.charts.active')} />
        </Panel>
        <TodayPanel
          active={data.dau}
          best={Math.max(0, ...data.active_by_day.map((r) => r.count))}
          hours={Array.from({ length: 24 }, (_, hour) => data.heatmap.filter((c) => c.dow === (new Date().getDay() + 6) % 7 && c.hour === hour).reduce((a, c) => a + c.count, 0))}
        />
      </div>
      <Panel title={t('admin.charts.signups')} hint={t('admin.charts.last30')}>
        <ColumnChart points={daily(data.signups_by_day)} caption={t('admin.charts.signups')} />
      </Panel>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 [&>*]:min-w-0">
        <Panel title={t('admin.charts.heatmap')} hint={t('admin.charts.heatmapHint')} className="lg:col-span-2">
          <Heatmap
            cells={data.heatmap}
            dayLabels={dayLabels}
            caption={t('admin.charts.heatmap')}
            lowLabel={t('admin.charts.less')}
            highLabel={t('admin.charts.more')}
          />
        </Panel>
        <Panel title={t('admin.recentSignups')}>
          {data.recent_signups.length === 0 ? (
            <p className="text-sm text-subtle">—</p>
          ) : (
            <ul className="divide-y divide-line">
              {data.recent_signups.map((signup) => (
                <li key={signup.created_at} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="truncate font-medium">{signup.name}</span>
                  <span className="flex shrink-0 items-center gap-2 text-muted">
                    <Badge>{t(`admin.providers.${signup.provider}`, signup.provider)}</Badge>
                    {relativeTime(signup.created_at, i18n.language)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Group title={t('admin.groups.reader')} />
      {reader ? (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Kpi icon={<BookText className="size-5" />} tone="accent" label={t('admin.reader.docs')} value={reader.docs} delta={t('admin.reader.readers', { n: reader.readers })} />
            <Kpi icon={<BookOpen className="size-5" />} tone="success" label={t('admin.reader.wordsFromBooks')} value={reader.words_from_books} />
            <Kpi icon={<Sparkles className="size-5" />} tone="xp" label={t('admin.reader.lookupsToday')} value={reader.lookups_today} delta={t('admin.reader.lookups7d', { n: reader.lookups_7d })} trend={reader.lookups_by_day.slice(-14).map((r) => r.count)} change={weekChange(reader.lookups_by_day)} />
            <Kpi icon={<KeyRound className="size-5" />} tone="coin" label={t('admin.reader.ownKeys')} value={reader.own_keys} delta={t('admin.reader.ownerKey', { n: reader.owner_key })} />
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 [&>*]:min-w-0">
            <Panel title={t('admin.reader.lookupsByDay')} hint={t('admin.reader.lookupsHint', { users: reader.ai_users_7d, cached: reader.cached })} className="lg:col-span-2">
              <ColumnChart points={daily(reader.lookups_by_day)} caption={t('admin.reader.lookupsByDay')} />
            </Panel>
            <Panel title={t('admin.reader.kinds')} hint={t('admin.reader.placesHint', { cloud: reader.by_place.cloud ?? 0, device: reader.by_place.device ?? 0 })}>
              <BarList caption={t('admin.reader.kinds')} total={reader.docs} items={toPoints(reader.by_kind, (k) => t(`admin.reader.kind.${k}`, k.toUpperCase()))} />
            </Panel>
          </div>
        </>
      ) : (
        <LoadingCard />
      )}

      <Group title={t('admin.groups.usage')} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi icon={<BookOpen className="size-5" />} tone="coin" label={t('admin.kpi.words')} value={data.words_total} />
        <Kpi icon={<BookOpen className="size-5" />} tone="fire" label={t('admin.kpi.rules')} value={data.rules_total} />
        <Kpi icon={<BrandIcon provider="notion" className="size-5" />} tone="accent" label={t('admin.kpi.notion')} value={data.notion_connections} />
        <Kpi icon={<Activity className="size-5" />} tone="accent-2" label={t('admin.kpi.mau')} value={data.mau} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title={t('admin.charts.funnel')} hint={t('admin.charts.funnelHint')}>
          <BarList
            caption={t('admin.charts.funnel')}
            total={funnel.signed_up}
            items={[
              { label: t('admin.funnel.signed_up'), value: funnel.signed_up },
              { label: t('admin.funnel.has_words'), value: funnel.has_words },
              { label: t('admin.funnel.notion_connected'), value: funnel.notion_connected },
              { label: t('admin.funnel.notion_linked'), value: funnel.notion_linked },
            ]}
          />
        </Panel>
        <Panel title={t('admin.charts.pages')}>
          <BarList
            caption={t('admin.charts.pages')}
            items={data.top_pages.map((page) => ({ label: t(`admin.pages.${page.path}`, page.path), value: page.count }))}
          />
        </Panel>
        <Panel title={t('admin.charts.categories')}>
          <BarList caption={t('admin.charts.categories')} items={data.top_categories.map((c) => ({ label: c.name, value: c.count }))} />
        </Panel>
        <div className="grid gap-4">
          <Panel title={t('admin.charts.wordsPerUser')} hint={t('admin.charts.wordsPerUserHint')}>
            <ColumnChart
              height={120}
              caption={t('admin.charts.wordsPerUser')}
              points={['0', '1-49', '50-199', '200-499', '500-999', '1000-2499', '2500-4999', '5000+']
                .filter((bucket) => bucket in data.words_histogram)
                .map((bucket) => ({ label: bucket, value: data.words_histogram[bucket] ?? 0 }))}
            />
          </Panel>
          <Panel title={t('admin.charts.actions')}>
            <BarList caption={t('admin.charts.actions')} items={toPoints(data.actions, (k) => t(`admin.actions.${k}`, k))} />
          </Panel>
        </div>
      </div>

      <Group title={t('admin.groups.devices')} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Panel title={t('admin.charts.platforms')} hint={t('admin.charts.opens', { count: opens })}>
          <BarList caption={t('admin.charts.platforms')} total={opens} items={toPoints(data.platforms, (k) => t(`admin.platforms.${k}`, k))} />
        </Panel>
        <Panel title={t('admin.charts.locales')}>
          <BarList caption={t('admin.charts.locales')} total={opens} items={toPoints(data.locales, (k) => LOCALE_NAMES[k as Locale] ?? k)} />
        </Panel>
        <Panel title={t('admin.charts.themes')}>
          <BarList caption={t('admin.charts.themes')} total={opens} items={toPoints(data.themes, (k) => t(`settings.themes.${k}`, k))} />
        </Panel>
        <Panel title={t('admin.charts.providers')}>
          <BarList caption={t('admin.charts.providers')} items={toPoints(data.providers, (k) => t(`admin.providers.${k}`, k))} />
        </Panel>
      </div>

      <p className="text-xs text-subtle">
        {t('admin.footnote', { testers: data.testers, guests: data.guest_opens_7d })}
      </p>
    </div>
  )
}

/** A heading over a group of panels in the overview. */
function Group({ title }: { title: string }) {
  return <h2 className="mt-4 text-xs font-semibold tracking-wider text-subtle uppercase first:mt-0">{title}</h2>
}

function LoadingCard() {
  const { t } = useTranslation()
  return (
    <Card className="flex items-center gap-3 text-muted">
      <Loader2 className="size-4 animate-spin" />
      {t('common.loading')}
    </Card>
  )
}

// ---------- users ----------

function UsersTab({ viewerRole }: { viewerRole: Role }) {
  const { t, i18n } = useTranslation()
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [users, setUsers] = useState<AdminUser[]>([])
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Smart translation: who has a Gemini key of their own, and who may use the owner's.
  const [ai, setAi] = useState<Record<string, { owner_key: boolean; own_key: boolean }>>({})

  useEffect(() => {
    void admin.aiAccess().then((rows) => setAi(Object.fromEntries(rows.map((r) => [r.user_id, r])))).catch(() => {})
  }, [])

  async function toggleOwnerKey(user: AdminUser, on: boolean) {
    setAi((current) => ({ ...current, [user.id]: { own_key: current[user.id]?.own_key ?? false, owner_key: on } }))
    try {
      await admin.setOwnerKey(user.id, on)
    } catch (err) {
      setAi((current) => ({ ...current, [user.id]: { own_key: current[user.id]?.own_key ?? false, owner_key: !on } }))
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  const loadPage = useCallback(
    async (offset: number) => {
      setLoading(true)
      setError(null)
      try {
        const page = await admin.users(query, offset)
        setUsers((current) => (offset === 0 ? page : [...current, ...page]))
        setDone(page.length < 50)
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err))
      } finally {
        setLoading(false)
      }
    },
    [query],
  )

  useEffect(() => {
    void loadPage(0)
  }, [loadPage])

  async function changeRole(user: AdminUser, role: Role) {
    if (!(await confirmDialog({ title: t('common.areYouSure'), text: t('admin.users.confirmRole', { name: user.display_name, role: t(`admin.roles.${role}`) }) }))) return
    try {
      await admin.setRole(user.id, role)
      setUsers((current) =>
        current.map((u) => (u.id === user.id ? { ...u, role, hidden_from_stats: role === 'tester' } : u)),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  // Only the owner touches admin and owner rights; the server enforces the same rule.
  const canEdit = (user: AdminUser) => viewerRole === 'owner' || ROLE_RANK[user.role] < ROLE_RANK.admin
  const allowedRoles = ROLES.filter((role) => viewerRole === 'owner' || ROLE_RANK[role] < ROLE_RANK.admin)

  return (
    <div className="flex flex-col gap-4">
      <form
        className="relative"
        onSubmit={(event) => {
          event.preventDefault()
          setQuery(search.trim())
        }}
      >
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle" />
        <input
          type="search"
          className="input pl-10"
          placeholder={t('admin.users.search')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </form>
      {error && <ErrorBox message={error} />}

      <Card padding="p-0" className="overflow-x-auto">
        <table className="w-full min-w-[880px] text-left text-sm">
          <thead className="text-xs text-subtle">
            <tr className="border-b border-line">
              <th className="px-4 py-3 font-medium">{t('admin.users.person')}</th>
              <th className="px-4 py-3 font-medium">{t('admin.users.role')}</th>
              <th className="px-4 py-3 text-right font-medium">{t('admin.users.words')}</th>
              <th className="px-4 py-3 font-medium">Notion</th>
              <th className="px-4 py-3 font-medium" title={t('admin.users.geminiHint')}>{t('admin.users.gemini')}</th>
              <th className="px-4 py-3 font-medium">{t('admin.users.joined')}</th>
              <th className="px-4 py-3 font-medium">{t('admin.users.lastSeen')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {users.map((user) => (
              <tr key={user.id}>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2 font-medium">
                    {user.display_name}
                    {user.hidden_from_stats && <Badge tone="coin">{t('admin.users.hidden')}</Badge>}
                  </div>
                  <div className="text-xs text-muted">
                    {user.email ?? '—'} · {t(`admin.providers.${user.provider}`, user.provider)}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <Select
                    label={t('admin.users.role')}
                    className="h-9 w-40 text-sm"
                    value={user.role}
                    disabled={!canEdit(user)}
                    onChange={(role) => void changeRole(user, role)}
                    options={(canEdit(user) ? allowedRoles : ROLES).map((role) => ({ value: role, label: t(`admin.roles.${role}`) }))}
                  />
                </td>
                <td className="px-4 py-3 text-right tabular-nums">{formatNumber(user.words)}</td>
                <td className="px-4 py-3">{user.notion_connected ? '✓' : '—'}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <Switch checked={ai[user.id]?.owner_key ?? false} onChange={(on) => void toggleOwnerKey(user, on)} label={t('admin.users.geminiHint')} />
                    {ai[user.id]?.own_key && <Badge tone="accent">{t('admin.users.ownKey')}</Badge>}
                  </div>
                </td>
                <td className="px-4 py-3 text-muted">{new Date(user.created_at).toLocaleDateString(i18n.language)}</td>
                <td className="px-4 py-3 text-muted">
                  {user.last_seen_at ? relativeTime(user.last_seen_at, i18n.language) : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {users.length === 0 && !loading && <p className="p-6 text-center text-sm text-subtle">{t('admin.users.none')}</p>}
      </Card>

      {!done && users.length > 0 && (
        <button type="button" className="btn btn-secondary self-center" disabled={loading} onClick={() => loadPage(users.length)}>
          {loading && <Loader2 className="size-4 animate-spin" />}
          {t('admin.users.more')}
        </button>
      )}
    </div>
  )
}

// ---------- notion ----------

function NotionTab() {
  const { t, i18n } = useTranslation()
  const { data, error, loading, reload, loadedAt } = useLoad(admin.sources)
  const failing = (data ?? []).filter((source) => source.last_error)

  return (
    <div className="flex flex-col gap-4">
      <TabHeader loading={loading} loadedAt={loadedAt} onReload={reload} />
      {error && <ErrorBox message={error} />}
      {data && (
        <p className="text-sm text-muted">
          {t('admin.notion.summary', { n: data.length, failing: failing.length })}
        </p>
      )}
      <Card padding="p-0" className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="text-xs text-subtle">
            <tr className="border-b border-line">
              <th className="px-4 py-3 font-medium">{t('admin.notion.table')}</th>
              <th className="px-4 py-3 font-medium">{t('admin.notion.owner')}</th>
              <th className="px-4 py-3 text-right font-medium">{t('admin.notion.rows')}</th>
              <th className="px-4 py-3 font-medium">{t('admin.notion.synced')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {(data ?? []).map((source: AdminSource, index) => (
              <tr key={`${source.email}-${source.title}-${index}`}>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2 font-medium">
                    {source.title || t('notion.untitled')}
                    <Badge tone={source.kind === 'words' ? 'accent' : 'coin'}>{t(`notion.kinds.${source.kind}`)}</Badge>
                  </div>
                  {source.last_error && (
                    <div className="mt-1 flex items-start gap-1.5 text-xs text-danger">
                      <AlertTriangle className="mt-px size-3.5 shrink-0" />
                      {source.last_error}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3 text-muted">{source.email ?? '—'}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatNumber(source.rows_count)}</td>
                <td className="px-4 py-3 text-muted">
                  {source.last_synced_at ? relativeTime(source.last_synced_at, i18n.language) : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {data?.length === 0 && <p className="p-6 text-center text-sm text-subtle">{t('admin.notion.none')}</p>}
      </Card>
    </div>
  )
}

// ---------- storage ----------

const bytes = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : n >= 1024 ? `${Math.round(n / 1024)} KB` : `${n} B`)

/** Memory each registered person uses: files (books, chat pictures) and their database rows. */
function StorageTab() {
  const { t } = useTranslation()
  const { data, error, loading, reload, loadedAt } = useLoad(admin.storage)
  const rows = data ?? []
  const files = rows.reduce((sum, r) => sum + r.storage_bytes, 0)
  const database = rows.reduce((sum, r) => sum + r.database_bytes, 0)
  const top = Math.max(1, ...rows.map((r) => r.storage_bytes + r.database_bytes))

  return (
    <div className="flex flex-col gap-4">
      <TabHeader loading={loading} loadedAt={loadedAt} onReload={reload} />
      {error && <ErrorBox message={error} />}
      {data && <p className="text-sm text-muted">{t('admin.storage.summary', { people: rows.length, files: bytes(files), database: bytes(database) })}</p>}
      <Card padding="p-0" className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="text-xs text-subtle">
            <tr className="border-b border-line">
              <th className="px-4 py-3 font-medium">{t('admin.storage.person')}</th>
              <th className="px-4 py-3 font-medium">{t('admin.storage.total')}</th>
              <th className="px-4 py-3 text-right font-medium">{t('admin.storage.files')}</th>
              <th className="px-4 py-3 text-right font-medium">{t('admin.storage.books')}</th>
              <th className="px-4 py-3 text-right font-medium">{t('admin.storage.database')}</th>
              <th className="px-4 py-3 text-right font-medium">{t('admin.storage.words')}</th>
              <th className="px-4 py-3 text-right font-medium">{t('admin.storage.docs')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row) => {
              const total = row.storage_bytes + row.database_bytes
              return (
                <tr key={row.user_id}>
                  <td className="px-4 py-3">
                    <div className="font-medium">{row.name || '—'}</div>
                    <div className="text-xs text-muted">{row.email ?? '—'}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-28 overflow-hidden rounded-full bg-line">
                        <div className="h-full rounded-full bg-accent" style={{ width: `${(total / top) * 100}%` }} />
                      </div>
                      <span className="tabular-nums">{bytes(total)}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right text-muted tabular-nums">
                    {bytes(row.storage_bytes)} · {formatNumber(row.files)}
                  </td>
                  <td className="px-4 py-3 text-right text-muted tabular-nums">{bytes(row.books_bytes)}</td>
                  <td className="px-4 py-3 text-right text-muted tabular-nums">{bytes(row.database_bytes)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatNumber(row.words)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatNumber(row.docs)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {data?.length === 0 && <p className="p-6 text-center text-sm text-subtle">{t('admin.storage.none')}</p>}
      </Card>
      <p className="text-xs text-subtle">{t('admin.storage.note')}</p>
    </div>
  )
}

// ---------- system ----------

function SystemTab() {
  const { t } = useTranslation()
  const { data, error, loading, reload, loadedAt } = useLoad(admin.overview)

  return (
    <div className="flex flex-col gap-4">
      <TabHeader loading={loading} loadedAt={loadedAt} onReload={reload} />
      {error && <ErrorBox message={error} />}
      {data && (
        <>
          <Panel title={t('admin.system.limits')} hint={t('admin.system.limitsHint')}>
            <div className="flex flex-col gap-5">
              <Meter label={t('admin.system.database')} value={data.db_bytes} limit={FREE_LIMITS.dbBytes} format={formatBytes} />
              <Meter
                label={t('admin.system.mau')}
                value={data.mau}
                limit={FREE_LIMITS.mau}
                format={formatNumber}
              />
            </div>
          </Panel>
          <Panel title={t('admin.system.tables')} hint={t('admin.system.events', { count: data.events_30d })}>
            <BarList
              caption={t('admin.system.tables')}
              format={formatBytes}
              items={(data.tables ?? []).map((table) => ({
                label: `${table.name} · ${formatNumber(table.rows)}`,
                value: table.bytes,
              }))}
            />
          </Panel>
        </>
      )}
      <Panel title={t('admin.system.links')}>
        <div className="grid gap-2 sm:grid-cols-2">
          {LINKS.map((link) => (
            <a key={link.key} href={link.url} target="_blank" rel="noreferrer" className="btn btn-secondary justify-between">
              {t(`admin.system.link.${link.key}`)}
              <ExternalLink className="size-4 text-muted" />
            </a>
          ))}
        </div>
      </Panel>
    </div>
  )
}

// ---------- audit ----------

function AuditTab() {
  const { t, i18n } = useTranslation()
  const { data, error, loading, reload, loadedAt } = useLoad(admin.audit)

  return (
    <div className="flex flex-col gap-4">
      <TabHeader loading={loading} loadedAt={loadedAt} onReload={reload} />
      {error && <ErrorBox message={error} />}
      <Card padding="p-0">
        {(data ?? []).length === 0 ? (
          <p className="p-6 text-center text-sm text-subtle">{t('admin.audit.none')}</p>
        ) : (
          <ul className="divide-y divide-line">
            {(data ?? []).map((entry: AuditEntry, index) => (
              <li key={`${entry.created_at}-${index}`} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-3 text-sm sm:px-5">
                <span className="font-medium">{entry.actor ?? t('admin.audit.system')}</span>
                <span className="text-muted">{t(`admin.audit.actions.${entry.action}`, entry.action)}</span>
                <span className="font-medium">{entry.target ?? '—'}</span>
                {'from' in entry.details && (
                  <span className="text-muted">
                    {t(`admin.roles.${String(entry.details.from)}`, String(entry.details.from))} →{' '}
                    {t(`admin.roles.${String(entry.details.to)}`, String(entry.details.to))}
                  </span>
                )}
                <span className="ml-auto text-xs text-subtle">{relativeTime(entry.created_at, i18n.language)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}

/** What each role can do, as the server checks it (private.require_role and the like). */
function RolesTab() {
  const { t } = useTranslation()
  const tones: Record<Role, string> = { user: 'border-line', tester: 'border-xp/40', moderator: 'border-success/40', admin: 'border-accent/40', owner: 'border-coin/50' }
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {ROLES.map((role) => (
        <Card key={role} className={cx('flex flex-col gap-2 border', tones[role])}>
          <h3 className="font-display text-lg font-semibold">{t(`admin.roles.${role}`)}</h3>
          <p className="text-sm text-muted">{t(`admin.rolesInfo.${role}.who`)}</p>
          <ul className="flex flex-col gap-1 text-sm">
            {(t(`admin.rolesInfo.${role}.can`, { returnObjects: true }) as string[]).map((line) => (
              <li key={line} className="flex gap-2">
                <span className="text-accent" aria-hidden="true">•</span>
                {line}
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  )
}

/** Short "Chrome · Android" from a browser's user agent. */
function browserName(agent: string) {
  const browser = /Edg\//.test(agent) ? 'Edge' : /OPR\//.test(agent) ? 'Opera' : /Firefox\//.test(agent) ? 'Firefox' : /Chrome\//.test(agent) ? 'Chrome' : /Safari\//.test(agent) ? 'Safari' : ''
  const os = /Android/.test(agent) ? 'Android' : /iPhone|iPad/.test(agent) ? 'iOS' : /Windows/.test(agent) ? 'Windows' : /Mac OS X/.test(agent) ? 'macOS' : /Linux/.test(agent) ? 'Linux' : ''
  return [browser, os].filter(Boolean).join(' · ')
}

const FEEDBACK_TONES = {
  bug: { Icon: Bug, chip: 'bg-danger/12 text-danger' },
  idea: { Icon: Lightbulb, chip: 'bg-coin/15 text-coin' },
  other: { Icon: MessageCircle, chip: 'bg-accent/12 text-accent' },
} as const

/** "Report a problem" notes from every page: open ones first, each with its page, screen and picture. */
function FeedbackTab() {
  const { t } = useTranslation()
  const [show, setShow] = useState<'open' | 'all'>('open')
  const loader = useCallback(() => admin.feedback(show === 'open'), [show])
  const { data, error, loading, reload, loadedAt } = useLoad(loader)
  const [items, setItems] = useState<FeedbackItem[]>([])
  useEffect(() => setItems(data ?? []), [data])

  const resolve = async (item: FeedbackItem, resolved: boolean) => {
    await admin.resolveFeedback(item.id, resolved)
    setItems((current) =>
      show === 'open' && resolved
        ? current.filter((x) => x.id !== item.id)
        : current.map((x) => (x.id === item.id ? { ...x, resolved_at: resolved ? new Date().toISOString() : null, has_screenshot: resolved ? false : x.has_screenshot } : x)),
    )
  }
  const remove = async (item: FeedbackItem) => {
    if (!(await confirmDialog({ title: t('admin.feedback.deleteTitle'), text: t('admin.feedback.deleteText'), confirm: t('admin.feedback.delete'), tone: 'danger' }))) return
    await admin.deleteFeedback(item.id)
    setItems((current) => current.filter((x) => x.id !== item.id))
  }

  return (
    <div className="flex flex-col gap-4">
      <TabHeader loading={loading} loadedAt={loadedAt} onReload={reload} />
      <div className="flex flex-wrap items-center gap-3">
        <Segmented
          label={t('admin.tabs.feedback')}
          value={show}
          onChange={setShow}
          options={[
            { value: 'open', label: t('admin.feedback.open') },
            { value: 'all', label: t('admin.feedback.all') },
          ]}
        />
        {data && <span className="text-sm text-muted">{t('admin.feedback.count', { count: items.length })}</span>}
      </div>
      {error && <ErrorBox message={error} />}
      {data && items.length === 0 ? (
        <Card className="flex flex-col items-center gap-2 py-10 text-center">
          <CircleCheck className="size-9 text-success" />
          <p className="text-sm text-muted">{t(show === 'open' ? 'admin.feedback.noneOpen' : 'admin.feedback.none')}</p>
        </Card>
      ) : (
        <ul className="grid gap-3 xl:grid-cols-2">
          {items.map((item) => (
            <FeedbackCard key={item.id} item={item} onResolve={(resolved) => resolve(item, resolved)} onDelete={() => remove(item)} />
          ))}
        </ul>
      )}
    </div>
  )
}

function FeedbackCard({ item, onResolve, onDelete }: { item: FeedbackItem; onResolve: (resolved: boolean) => Promise<void>; onDelete: () => Promise<void> }) {
  const { t, i18n } = useTranslation()
  const [shot, setShot] = useState<string | null>(null)
  const [loadingShot, setLoadingShot] = useState(false)
  const [busy, setBusy] = useState(false)
  const [big, setBig] = useState(false)
  const tone = FEEDBACK_TONES[item.kind]
  const meta = item.meta ?? {}
  const facts = [meta.viewport, meta.language, meta.theme && meta.theme !== 'default' ? meta.theme : null, meta.mode, meta.agent ? browserName(String(meta.agent)) : null].filter(Boolean) as Array<string | number>

  const loadShot = async () => {
    setLoadingShot(true)
    try {
      setShot(await admin.feedbackShot(item.id))
    } finally {
      setLoadingShot(false)
    }
  }
  const act = async (fn: () => Promise<void>) => {
    setBusy(true)
    try {
      await fn()
    } finally {
      setBusy(false)
    }
  }

  return (
    <li>
      <Card className={cx('flex h-full flex-col gap-3', item.resolved_at && 'opacity-70')}>
        <div className="flex flex-wrap items-center gap-2">
          <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold', tone.chip)}>
            <tone.Icon className="size-3.5" />
            {t(`feedback.kinds.${item.kind}`)}
          </span>
          {item.resolved_at && (
            <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-semibold text-success">
              <CircleCheck className="size-3.5" />
              {t('admin.feedback.resolved')}
            </span>
          )}
          <span className="ml-auto text-xs text-subtle">{relativeTime(item.created_at, i18n.language)}</span>
        </div>
        <p className="text-sm break-words whitespace-pre-wrap">{item.message}</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          <span className="font-medium text-fg">{item.is_guest ? t('admin.feedback.guest') : (item.author_name || item.author || '—')}</span>
          {!item.is_guest && item.author && item.author_name && <span className="truncate">{item.author}</span>}
          <Link to={item.url} className="inline-flex min-w-0 items-center gap-1 font-mono text-accent hover:underline">
            <ExternalLink className="size-3.5 shrink-0" />
            <span className="truncate">{item.url}</span>
          </Link>
        </div>
        {facts.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {facts.map((fact) => (
              <span key={String(fact)} className="rounded-full border border-line bg-surface px-2 py-0.5 text-[11px] text-muted">
                {fact}
              </span>
            ))}
          </div>
        )}
        {shot ? (
          <button type="button" onClick={() => setBig(!big)} className={cx('overflow-hidden rounded-control border border-line', big ? 'w-full' : 'w-40')} aria-label={t('feedback.preview')}>
            <img src={shot} alt={t('feedback.preview')} className="block w-full" />
          </button>
        ) : (
          item.has_screenshot && (
            <button type="button" className="btn btn-secondary h-9 self-start px-3 text-xs" onClick={loadShot} disabled={loadingShot}>
              {loadingShot ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}
              {t('admin.feedback.showShot')}
            </button>
          )
        )}
        <div className="mt-auto flex flex-wrap justify-end gap-2 pt-1">
          <button type="button" className="btn btn-secondary h-9 px-3 text-xs text-danger" onClick={() => act(onDelete)} disabled={busy}>
            <Trash2 className="size-4" />
            {t('admin.feedback.delete')}
          </button>
          {item.resolved_at ? (
            <button type="button" className="btn btn-secondary h-9 px-3 text-xs" onClick={() => act(() => onResolve(false))} disabled={busy}>
              <RotateCcw className="size-4" />
              {t('admin.feedback.reopen')}
            </button>
          ) : (
            <button type="button" className="btn btn-primary h-9 px-3 text-xs" onClick={() => act(() => onResolve(true))} disabled={busy}>
              <CircleCheck className="size-4" />
              {t('admin.feedback.resolve')}
            </button>
          )}
        </div>
      </Card>
    </li>
  )
}
