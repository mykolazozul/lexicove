import { useEffect, useMemo, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useTranslation } from 'react-i18next'
import { ArrowDown, ArrowUp, Check, CloudOff, Layers, Loader2, Plus, RefreshCw, Search, Trash2, X } from '../icons'
import { confirmDialog } from '../Confirm'
import { Segmented } from '../ui'
import { normalize } from '../../lib/dictionary'
import { requestSync, syncNow, useFocusSync } from '../../lib/focusSync'
import { RULE_COLUMNS, WORD_COLUMNS, useFocus } from '../../stores/focus'
import { useLibrary, type Rule, type Word } from '../../stores/library'
import { toast } from '../../stores/toast'
import { Linked } from '../Linked'

type Kind = 'words' | 'rules'
type Item = Word | Rule
const PAGE = 150

/**
 * The words (or rules) as a table to work in: click a cell to change it, Enter to keep it, Esc to
 * leave it. New rows, deleting, sorting, search and the choice of columns. Changes go to the
 * linked Notion table by themselves (src/lib/focusSync.ts).
 */
export function TablePanel() {
  const { t } = useTranslation()
  // Only what the table shows: the whole store would re-render every row on any change (a sync flag, a toast).
  const { words, rules, sources, syncing, saveWord, saveRule, deleteWord, deleteRule } = useLibrary(
    useShallow((s) => ({ words: s.words, rules: s.rules, sources: s.sources, syncing: s.syncing, saveWord: s.saveWord, saveRule: s.saveRule, deleteWord: s.deleteWord, deleteRule: s.deleteRule })),
  )
  const { wordColumns, ruleColumns, setColumns } = useFocus()
  const sync = useFocusSync()
  const [kind, setKind] = useState<Kind>('words')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<{ by: string; up: boolean }>({ by: 'added_on', up: false })
  const [limit, setLimit] = useState(PAGE)
  const [picking, setPicking] = useState(false)
  const [adding, setAdding] = useState(false)

  const columns: string[] = kind === 'words' ? wordColumns : ruleColumns
  const all: readonly string[] = kind === 'words' ? WORD_COLUMNS : RULE_COLUMNS
  const items: Item[] = kind === 'words' ? words : rules
  const linked = sources.some((s) => s.kind === kind)

  const rows = useMemo(() => {
    const q = normalize(query)
    const found = q ? items.filter((item) => Object.values(item).some((v) => typeof v === 'string' && normalize(v).includes(q))) : [...items]
    const by = sort.by as keyof Item
    found.sort((a, b) => {
      const x = String(a[by] ?? a.created_at)
      const y = String(b[by] ?? b.created_at)
      return (sort.up ? 1 : -1) * x.localeCompare(y, undefined, { sensitivity: 'base', numeric: true })
    })
    return found
  }, [items, query, sort])

  useEffect(() => setLimit(PAGE), [kind, query])

  async function update(item: Item, field: string, value: string) {
    try {
      if ('word' in item) {
        const { word, translation, pronunciation, examples, explanation, category } = item
        await saveWord({ word, translation, pronunciation, examples, explanation, category, [field]: value }, item)
      } else {
        const { rule, topic, explanation, examples } = item
        await saveRule({ rule, topic, explanation, examples, [field]: value }, item)
      }
      requestSync()
    } catch {
      toast(t('errors.generic'), 'error')
    }
  }

  async function remove(item: Item) {
    const name = 'word' in item ? item.word : item.rule
    const ok = await confirmDialog({ title: t('focus.table.deleteTitle', { name }), text: t(linked ? 'focus.table.deleteNotion' : 'focus.table.deleteText'), confirm: t('focus.table.delete'), tone: 'danger' })
    if (!ok) return
    try {
      if ('word' in item) await deleteWord(item)
      else await deleteRule(item)
      requestSync()
    } catch {
      toast(t('errors.generic'), 'error')
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-line/60 p-3">
        <Segmented
          label={t('focus.table.kind')}
          value={kind}
          onChange={setKind}
          options={[
            { value: 'words', label: `${t('focus.table.words')} · ${words.length}` },
            { value: 'rules', label: `${t('focus.table.rules')} · ${rules.length}` },
          ]}
        />
        <label className="relative min-w-32 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-subtle" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('focus.table.search')} className="input h-9 w-full pl-8 text-base sm:text-sm" />
        </label>
        <button type="button" className="btn btn-ghost size-9 p-0" onClick={() => setPicking((v) => !v)} aria-label={t('focus.table.columns')} title={t('focus.table.columns')}>
          <Layers className="size-4" />
        </button>
        <button type="button" className="btn btn-primary h-9 px-3 text-sm" onClick={() => setAdding(true)}>
          <Plus className="size-4" />
          {t('focus.table.add')}
        </button>
      </div>

      {picking && (
        <div className="flex flex-wrap gap-1.5 border-b border-line/60 px-3 py-2">
          {all.map((column) => {
            const on = columns.includes(column)
            return (
              <button
                key={column}
                type="button"
                onClick={() => {
                  const next = on ? columns.filter((c) => c !== column) : all.filter((c) => c === column || columns.includes(c))
                  if (next.length) setColumns(kind, next)
                }}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs transition-colors ${on ? 'border-accent/50 bg-accent/15 text-fg' : 'border-line text-muted hover:text-fg'}`}
              >
                {on && <Check className="size-3" />}
                {t(`words.fields.${column === 'added_on' ? 'added' : column}`)}
              </button>
            )
          })}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full border-separate border-spacing-0 text-sm">
          <thead className="sticky top-0 z-10 bg-bg/85 backdrop-blur-xl">
            <tr>
              {columns.map((column) => (
                <th key={column} className="border-b border-line/60 px-3 py-2 text-left text-[11px] font-semibold tracking-wide text-subtle uppercase">
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 hover:text-fg"
                    onClick={() => setSort((s) => ({ by: column, up: s.by === column ? !s.up : true }))}
                  >
                    {t(`words.fields.${column === 'added_on' ? 'added' : column}`)}
                    {sort.by === column && (sort.up ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
                  </button>
                </th>
              ))}
              <th className="w-16 border-b border-line/60" />
            </tr>
          </thead>
          <tbody>
            {adding && <NewRow kind={kind} columns={columns} onDone={() => setAdding(false)} />}
            {rows.slice(0, limit).map((item) => (
              <tr key={item.id} className="group">
                {columns.map((column) => (
                  <Cell key={column} item={item} field={column} onSave={(value) => update(item, column, value)} />
                ))}
                <td className="border-b border-line/40 px-2 text-right whitespace-nowrap">
                  {item.needs_push && <span className="mr-1 inline-block size-1.5 rounded-full bg-coin align-middle" title={t('focus.table.pending')} />}
                  <button type="button" onClick={() => void remove(item)} aria-label={t('focus.table.delete')} className="rounded-md p-1 text-subtle opacity-0 transition-opacity group-hover:opacity-100 hover:text-danger focus-visible:opacity-100">
                    <Trash2 className="size-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="p-6 text-center text-sm text-muted">{query ? t('focus.table.nothing') : t('focus.table.empty')}</p>}
        {rows.length > limit && (
          <button type="button" className="btn btn-ghost mx-auto my-3 flex h-9 text-sm" onClick={() => setLimit((n) => n + PAGE)}>
            {t('focus.table.more', { count: rows.length - limit })}
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 border-t border-line/60 px-3 py-2 text-xs text-subtle">
        {linked ? (
          <>
            {syncing ? <Loader2 className="size-3.5 animate-spin text-accent" /> : sync.error ? <CloudOff className="size-3.5 text-danger" /> : <Check className="size-3.5 text-success" />}
            <span className="truncate">{syncing ? t('focus.table.syncing') : sync.error ? t('focus.table.syncFailed') : t('focus.table.synced')}</span>
            <button type="button" onClick={() => void syncNow()} disabled={syncing} className="ml-auto inline-flex items-center gap-1 rounded-md px-2 py-1 hover:bg-surface hover:text-fg">
              <RefreshCw className="size-3.5" />
              {t('focus.table.syncNow')}
            </button>
          </>
        ) : (
          <span>{t('focus.table.notLinked')}</span>
        )}
      </div>
    </div>
  )
}

function Cell({ item, field, onSave }: { item: Item; field: string; onSave: (value: string) => Promise<void> }) {
  const value = String((item as Record<string, unknown>)[field] ?? '')
  const [draft, setDraft] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const box = useRef<HTMLTextAreaElement>(null)
  const readOnly = field === 'added_on'
  const english = field === 'word' || field === 'rule' || field === 'examples'

  useEffect(() => {
    if (draft !== null) box.current?.focus()
  }, [draft !== null]) // eslint-disable-line react-hooks/exhaustive-deps

  async function done(keep: boolean) {
    if (draft === null) return
    const next = draft.trim()
    setDraft(null)
    if (!keep || next === value) return
    setSaving(true)
    await onSave(next)
    setSaving(false)
  }

  return (
    <td
      className={`max-w-64 border-b border-line/40 px-3 py-2 align-top ${readOnly ? 'text-subtle' : 'cursor-text hover:bg-surface/60'} ${field === 'word' || field === 'rule' ? 'font-semibold' : 'text-muted'}`}
      onClick={() => !readOnly && draft === null && setDraft(value)}
    >
      {draft !== null ? (
        <textarea
          ref={box}
          value={draft}
          lang={english ? 'en' : undefined}
          rows={Math.min(6, Math.max(1, draft.split('\n').length))}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => void done(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              void done(true)
            }
            if (e.key === 'Escape') {
              e.stopPropagation()
              void done(false)
            }
          }}
          className="w-full resize-none rounded-md bg-bg/80 px-1.5 py-0.5 text-fg outline-none ring-2 ring-accent"
        />
      ) : (
        <span lang={english ? 'en' : undefined} className={`line-clamp-3 break-words whitespace-pre-line ${saving ? 'opacity-50' : ''}`}>
          {value ? <Linked text={value} /> : ' '}
        </span>
      )}
    </td>
  )
}

/** A row being added: type its first cell, Enter to keep it. */
function NewRow({ kind, columns, onDone }: { kind: Kind; columns: string[]; onDone: () => void }) {
  const { t } = useTranslation()
  const { saveWord, saveRule } = useLibrary()
  const [values, setValues] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  async function save() {
    const main = kind === 'words' ? 'word' : 'rule'
    if (!values[main]?.trim()) return onDone()
    setBusy(true)
    try {
      const get = (k: string) => values[k]?.trim() ?? ''
      if (kind === 'words')
        await saveWord({ word: get('word'), translation: get('translation'), pronunciation: get('pronunciation'), examples: get('examples'), explanation: get('explanation'), category: get('category') })
      else await saveRule({ rule: get('rule'), topic: get('topic'), explanation: get('explanation'), examples: get('examples') })
      requestSync()
      onDone()
    } catch {
      toast(t('errors.generic'), 'error')
      setBusy(false)
    }
  }

  return (
    <tr className="bg-accent/5">
      {columns.map((column, i) => (
        <td key={column} className="border-b border-accent/30 px-2 py-1.5">
          {column === 'added_on' ? null : (
            <input
              autoFocus={i === 0}
              value={values[column] ?? ''}
              onChange={(e) => setValues((v) => ({ ...v, [column]: e.target.value }))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void save()
                if (e.key === 'Escape') onDone()
              }}
              placeholder={t(`words.fields.${column}`)}
              className="input h-8 w-full text-sm"
            />
          )}
        </td>
      ))}
      <td className="border-b border-accent/30 px-2 whitespace-nowrap">
        <button type="button" onClick={() => void save()} disabled={busy} aria-label={t('focus.entry.save')} className="rounded-md p-1 text-accent hover:bg-surface">
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
        </button>
        <button type="button" onClick={onDone} aria-label={t('common.cancel')} className="rounded-md p-1 text-subtle hover:bg-surface hover:text-fg">
          <X className="size-4" />
        </button>
      </td>
    </tr>
  )
}
