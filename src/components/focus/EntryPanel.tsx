import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useTranslation } from 'react-i18next'
import { Check, Loader2, Sparkles, X } from '../icons'
import { Segmented } from '../ui'
import { lookUp, normalize, similar, translate } from '../../lib/dictionary'
import { youtubeMoment } from '../../lib/desktop'
import { countAdded, requestSync } from '../../lib/focusSync'
import { isTauri } from '../../lib/platform'
import { useFocus, type EntryPart } from '../../stores/focus'
import { useLibrary, type Rule, type Word } from '../../stores/library'
import { useSettings } from '../../stores/settings'
import { translationTarget } from '../../lib/locale'
import { toast } from '../../stores/toast'
import { Emoji } from '../Emoji'

type Kind = 'word' | 'rule'
const EMPTY = { word: '', translation: '', pronunciation: '', examples: '', explanation: '', category: '' }
const EMPTY_RULE = { rule: '', topic: '', explanation: '', examples: '' }

/**
 * The word being written, big in the middle. While typing it shows the words that look the same
 * (so nothing goes in twice); a click on one opens it here to edit. Hints and a translation come
 * from free dictionaries on request, and the moment of the YouTube video can go into the examples.
 */
export function EntryPanel() {
  const { t } = useTranslation()
  const locale = useSettings((s) => s.locale)
  const { words, rules, saveWord, saveRule, sources } = useLibrary(
    useShallow((s) => ({ words: s.words, rules: s.rules, saveWord: s.saveWord, saveRule: s.saveRule, sources: s.sources })),
  )
  const youtubeOn = useFocus((s) => s.panels.some((p) => p.kind === 'youtube' && p.on))
  const entryHidden = useFocus((s) => s.entryHidden)
  const show = (part: EntryPart) => !entryHidden.includes(part)
  const [kind, setKind] = useState<Kind>('word')
  const [values, setValues] = useState<Record<string, string>>(EMPTY)
  const [editing, setEditing] = useState<Word | Rule | null>(null)
  const [busy, setBusy] = useState<'save' | 'hint' | 'translate' | 'moment' | null>(null)
  const [force, setForce] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  const main = kind === 'word' ? 'word' : 'rule'
  const typed = values[main] ?? ''
  const matches = useMemo(() => {
    if (kind === 'word') return similar(words, typed)
    return similar(
      rules.map((rule) => ({ ...rule, word: rule.rule, translation: rule.topic })),
      typed,
    )
  }, [kind, words, rules, typed])
  const twin = !editing && matches.find((m) => normalize(m.word) === normalize(typed))
  const linked = sources.some((s) => s.kind === (kind === 'word' ? 'words' : 'rules'))

  useEffect(() => {
    input.current?.focus()
  }, [kind])

  function reset(next: Kind = kind) {
    setValues(next === 'word' ? EMPTY : EMPTY_RULE)
    setEditing(null)
    setForce(false)
    input.current?.focus()
  }

  function open(item: Word | Rule) {
    setEditing(item)
    setValues(
      'word' in item
        ? { word: item.word, translation: item.translation, pronunciation: item.pronunciation, examples: item.examples, explanation: item.explanation, category: item.category }
        : { rule: item.rule, topic: item.topic, explanation: item.explanation, examples: item.examples },
    )
  }

  const set = (field: string) => (value: string) => setValues((v) => ({ ...v, [field]: value }))

  async function save(event?: FormEvent) {
    event?.preventDefault()
    if (!typed.trim() || busy) return
    if (twin && !force) {
      setForce(true)
      return
    }
    setBusy('save')
    try {
      const clean = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.trim()]))
      if (kind === 'word') await saveWord(clean as typeof EMPTY, (editing as Word | null) ?? undefined)
      else await saveRule(clean as typeof EMPTY_RULE, (editing as Rule | null) ?? undefined)
      if (!editing) countAdded()
      requestSync()
      toast(editing ? t('focus.entry.updated') : t('focus.entry.added', { word: clean[main] }), 'ok', '✨')
      reset()
    } catch {
      toast(t('errors.generic'), 'error')
    } finally {
      setBusy(null)
    }
  }

  async function hint() {
    setBusy('hint')
    try {
      const found = await lookUp(values.word ?? '')
      if (!found) return toast(t('focus.entry.noHint'), 'error')
      setValues((v) => ({
        ...v,
        pronunciation: v.pronunciation || found.pronunciation,
        explanation: v.explanation || found.explanation,
        examples: v.examples || found.example,
      }))
    } catch {
      toast(t('focus.entry.noHint'), 'error')
    } finally {
      setBusy(null)
    }
  }

  async function translateIt() {
    setBusy('translate')
    try {
      const text = await translate(values.word ?? '', translationTarget(locale, useSettings.getState().translateTo))
      if (!text) return toast(t('focus.entry.noTranslation'), 'error')
      setValues((v) => ({ ...v, translation: v.translation ? `${v.translation}; ${text}` : text }))
    } catch {
      toast(t('focus.entry.noTranslation'), 'error')
    } finally {
      setBusy(null)
    }
  }

  async function moment() {
    setBusy('moment')
    try {
      const link = await youtubeMoment()
      if (!link) return toast(t('focus.entry.noVideo'), 'error')
      setValues((v) => ({ ...v, examples: v.examples ? `${v.examples}\n🎬 ${link}` : `🎬 ${link}` }))
    } finally {
      setBusy(null)
    }
  }

  const categories = useMemo(() => [...new Set(words.map((w) => w.category).filter(Boolean))].slice(0, 12), [words])

  return (
    <form
      onSubmit={save}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) void save()
        if (event.key === 'Escape' && (editing || typed)) reset()
      }}
      className={`flex h-full flex-col gap-3 overflow-y-auto p-4 ${show('translation') || show('examples') ? '' : 'justify-center'}`}
    >
      <div className={`flex flex-wrap items-center justify-between gap-2 ${!show('kind') && !editing ? 'hidden' : ''}`}>
        {show('kind') ? <Segmented
          label={t('focus.entry.kind')}
          value={kind}
          onChange={(next) => {
            setKind(next)
            reset(next)
          }}
          options={[
            { value: 'word', label: t('focus.entry.word') },
            { value: 'rule', label: t('focus.entry.rule') },
          ]}
        /> : <span />}
        {editing && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-3 py-1 text-xs font-semibold text-accent">
            {t('focus.entry.editing')}
            <button type="button" onClick={() => reset()} aria-label={t('common.cancel')} className="hover:text-fg">
              <X className="size-3.5" />
            </button>
          </span>
        )}
      </div>

      <input
        ref={input}
        lang="en"
        value={typed}
        onChange={(e) => {
          set(main)(e.target.value)
          setForce(false)
        }}
        placeholder={t(kind === 'word' ? 'focus.entry.placeholder' : 'focus.entry.rulePlaceholder')}
        maxLength={200}
        className="w-full bg-transparent text-center font-display text-[clamp(1.75rem,4vw,3rem)] font-semibold tracking-tight outline-none placeholder:text-subtle/60"
      />

      {matches.length > 0 && !editing && (
        <div className="flex flex-wrap justify-center gap-1.5">
          {twin && <span className="w-full text-center text-xs font-semibold text-coin">{t('focus.entry.exists')}</span>}
          {matches.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => open(kind === 'word' ? (m as Word) : rules.find((r) => r.id === m.id)!)}
              className={`max-w-full truncate rounded-full border px-3 py-1 text-xs transition-colors hover:border-accent hover:text-fg ${
                normalize(m.word) === normalize(typed) ? 'border-coin/60 bg-coin/10 text-fg' : 'border-line text-muted'
              }`}
            >
              <span lang="en" className="font-semibold">{m.word}</span>
              {m.translation && <span className="text-subtle"> · {m.translation}</span>}
            </button>
          ))}
        </div>
      )}

      {kind === 'word' ? (
        <div className="grid gap-2 sm:grid-cols-2">
          {show('translation') && <Field label={t('words.fields.translation')} value={values.translation ?? ''} onChange={set('translation')} />}
          {show('pronunciation') && <Field label={t('words.fields.pronunciation')} value={values.pronunciation ?? ''} onChange={set('pronunciation')} />}
          {show('examples') && <Field label={t('words.fields.examples')} value={values.examples ?? ''} onChange={set('examples')} long />}
          {show('explanation') && <Field label={t('words.fields.explanation')} value={values.explanation ?? ''} onChange={set('explanation')} long />}
          <div className={`sm:col-span-2 ${show('category') ? '' : 'hidden'}`}>
            <Field label={t('words.fields.category')} value={values.category ?? ''} onChange={set('category')} />
            {categories.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {categories.map((c) => (
                  <button key={c} type="button" onClick={() => set('category')(c)} className="rounded-full bg-surface px-2 py-0.5 text-[11px] text-muted hover:text-fg">
                    {c}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          <Field label={t('words.fields.topic')} value={values.topic ?? ''} onChange={set('topic')} />
          <Field label={t('words.fields.examples')} value={values.examples ?? ''} onChange={set('examples')} long />
          <div className="sm:col-span-2">
            <Field label={t('words.fields.explanation')} value={values.explanation ?? ''} onChange={set('explanation')} long />
          </div>
        </div>
      )}

      <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
        {kind === 'word' && show('tools') && (
          <>
            <button type="button" className="btn btn-ghost h-9 px-3 text-sm" disabled={!typed.trim() || busy !== null} onClick={() => void hint()}>
              {busy === 'hint' ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
              {t('focus.entry.hint')}
            </button>
            <button type="button" className="btn btn-ghost h-9 px-3 text-sm" disabled={!typed.trim() || busy !== null} onClick={() => void translateIt()}>
              {busy === 'translate' ? <Loader2 className="size-4 animate-spin" /> : <Emoji e="🌐" />}
              {t('focus.entry.translate')}
            </button>
          </>
        )}
        {isTauri && youtubeOn && show('tools') && (
          <button type="button" className="btn btn-ghost h-9 px-3 text-sm" disabled={busy !== null} onClick={() => void moment()}>
            {busy === 'moment' ? <Loader2 className="size-4 animate-spin" /> : <Emoji e="🎬" />}
            {t('focus.entry.moment')}
          </button>
        )}
        <button type="submit" className={`btn ml-auto h-10 px-5 ${twin && force ? 'border border-coin/50 bg-coin/15 text-coin' : 'btn-primary'}`} disabled={!typed.trim() || busy !== null}>
          {busy === 'save' ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
          {editing ? t('focus.entry.update') : twin && force ? t('focus.entry.addAnyway') : t('focus.entry.save')}
        </button>
      </div>
      <p className={`text-center text-[11px] text-subtle ${show('footer') ? '' : 'hidden'}`}>{linked ? t('focus.entry.toNotion') : t('focus.entry.local')} · Ctrl+Enter</p>
    </form>
  )
}

function Field({ label, value, onChange, long }: { label: string; value: string; onChange: (value: string) => void; long?: boolean }) {
  const shared = 'input w-full text-sm'
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-medium tracking-wide text-subtle uppercase">{label}</span>
      {long ? (
        <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={2} maxLength={2000} className={`${shared} min-h-16 resize-y py-2`} />
      ) : (
        <input value={value} onChange={(e) => onChange(e.target.value)} maxLength={500} className={`${shared} h-9`} />
      )}
    </label>
  )
}
