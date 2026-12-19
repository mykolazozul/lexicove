import { useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { CEFR } from '../../lib/cefr'
import { cx } from '../../lib/cx'
import { groupScope, inScope, type WordScope } from '../../lib/wordScope'
import { useGroups } from '../../stores/groups'
import { Folder } from '../icons'

/** My groups, loaded once for whoever shows them. */
export function useWordGroups() {
  const { groups, loaded, load } = useGroups()
  useEffect(() => {
    if (!loaded) void load()
  }, [loaded, load])
  return groups
}

/**
 * Which of my words: all, one language level (with how many words it has) or one of my groups.
 * Levels or groups with fewer words than `min` can't be chosen.
 */
export function ScopeChips<T extends { id: string; level?: string }>({
  label,
  value,
  onChange,
  words,
  min = 1,
  allLabel,
  className,
}: {
  label: string
  value: WordScope
  onChange: (scope: WordScope) => void
  words: T[]
  min?: number
  allLabel?: string
  className?: string
}) {
  const { t } = useTranslation()
  const groups = useWordGroups()
  const perLevel = useMemo(() => {
    const counts = new Map<string, number>()
    for (const w of words) if (w.level) counts.set(w.level, (counts.get(w.level) ?? 0) + 1)
    return counts
  }, [words])
  const chip = (on: boolean) =>
    cx('inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors disabled:opacity-40', on ? 'border-accent bg-accent/12 text-fg' : 'border-line text-muted hover:text-fg')
  const levels = CEFR.filter((level) => perLevel.has(level))
  if (!levels.length && !groups.length) return null
  return (
    <div role="radiogroup" aria-label={label} className={cx('flex flex-wrap items-center gap-1.5', className)}>
      <span className="text-xs text-subtle">{label}:</span>
      <button type="button" role="radio" aria-checked={value === 'all'} onClick={() => onChange('all')} className={chip(value === 'all')}>
        {allLabel ?? t('words.scope.all')}
      </button>
      {levels.map((level) => {
        const count = perLevel.get(level) ?? 0
        return (
          <button key={level} type="button" role="radio" aria-checked={value === level} disabled={count < min} onClick={() => onChange(level)} className={chip(value === level)}>
            {level} <span className="opacity-60">{count}</span>
          </button>
        )
      })}
      {groups.map((group) => {
        const scope = groupScope(group.id)
        const count = inScope(words, scope, groups).length
        return (
          <button key={group.id} type="button" role="radio" aria-checked={value === scope} disabled={count < min} onClick={() => onChange(scope)} className={chip(value === scope)} title={t('words.scope.group')}>
            <Folder className="size-3.5" aria-hidden="true" />
            {group.name} <span className="opacity-60">{count}</span>
          </button>
        )
      })}
    </div>
  )
}
