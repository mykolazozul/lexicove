import { CEFR } from './cefr'

/**
 * Which of my words to use: all of them, one language level ("B1"), or one of my groups
 * ("g:<id>"). Words without a level only count for "all".
 */
export type WordScope = string

export const groupScope = (id: string): WordScope => `g:${id}`
export const groupIdOf = (scope: WordScope): string | null => (scope.startsWith('g:') ? scope.slice(2) : null)
export const isLevelScope = (scope: WordScope) => (CEFR as readonly string[]).includes(scope)

export function inScope<T extends { id: string; level?: string }>(words: T[], scope: WordScope, groups: ReadonlyArray<{ id: string; word_ids: string[] }> = []): T[] {
  if (!scope || scope === 'all') return words
  const group = groupIdOf(scope)
  if (group) {
    const ids = new Set(groups.find((g) => g.id === group)?.word_ids ?? [])
    return words.filter((w) => ids.has(w.id))
  }
  return words.filter((w) => w.level === scope)
}

/** The part of a record table's key for a scope of my words ("myb1", "mygab12cd34ef56"); none for all. */
export function scopeVariant(scope: WordScope): string | undefined {
  if (!scope || scope === 'all') return undefined
  const group = groupIdOf(scope)
  return group ? `myg${group.replace(/-/g, '').slice(0, 12)}` : `my${scope.toLowerCase()}`
}
