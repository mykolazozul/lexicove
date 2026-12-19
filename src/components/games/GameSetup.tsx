import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Folder, ListChecks, Search, X } from '../icons'
import { Modal } from '../Modal'
import { cx } from '../../lib/cx'
import { DECK_LEVELS, playable, useGames, type GameMeta, type GameWord } from '../../lib/games'
import type { GameOptions } from '../../pages/GamePage'
import { useLibrary } from '../../stores/library'
import { ScopeChips, useWordGroups } from '../words/ScopeChips'
import { useGroups, type WordGroup } from '../../stores/groups'
import { toast } from '../../stores/toast'
import { confirmDialog } from '../Confirm'
import { speechReady } from '../../lib/speech'

/** The time choices offered around a game's own length. */
export function timeChoices(base: number): number[] {
  return [...new Set([30, Math.round(base / 2 / 15) * 15, base, base * 2, 180].filter((s) => s >= 30 && s <= 180))].sort((a, b) => a - b)
}

function Chip({ on, onClick, children, disabled }: { on: boolean; onClick: () => void; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      disabled={disabled}
      className={cx(
        'min-h-9 disabled:cursor-not-allowed disabled:opacity-40 rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors',
        on ? 'border-accent bg-accent/12 text-fg ring-2 ring-accent/20' : 'border-line bg-surface text-muted hover:text-fg',
      )}
    >
      {children}
    </button>
  )
}

/**
 * What a game is played with, chosen before it starts: the words (one's own, a starter deck's
 * level, or words picked one by one from them), the time of a timed game, the crossword's size.
 * Rounds set up differently from the usual are practice: they pay XP but set no record.
 */
export function GameSetup({
  meta,
  guest,
  pool,
  options,
  onOptions,
  picked,
  onPicked,
}: {
  meta: GameMeta
  guest: boolean
  pool: GameWord[] | null
  options: GameOptions
  onOptions: (options: GameOptions) => void
  picked: Set<string> | null
  onPicked: (picked: Set<string> | null) => void
}) {
  const { t } = useTranslation()
  const { source, setSource, level, setLevel, mineLevel, setMineLevel } = useGames()
  // My words the game can use, for the level and group chips.
  const library = useLibrary((s) => s.words)
  const playableMine = useMemo(() => playable(meta, library), [library, meta])
  const [choosing, setChoosing] = useState(false)
  const words = source === 'mine' && !guest ? 'mine' : level

  function chooseWords(value: string) {
    onPicked(null)
    if (value === 'mine') setSource('mine')
    else {
      setSource('deck')
      setLevel(value as (typeof DECK_LEVELS)[number])
    }
  }

  return (
    <div className="flex w-full max-w-lg flex-col gap-4 text-left">
      {!meta.ownList && (
      <div>
        <p className="mb-2 text-xs font-semibold tracking-wide text-subtle uppercase">{t('games.setup.words')}</p>
        <div role="radiogroup" aria-label={t('games.setup.words')} className="flex flex-wrap gap-1.5">
          {!guest && (
            <Chip on={words === 'mine'} onClick={() => chooseWords('mine')}>
              {t('games.setup.mine')}
            </Chip>
          )}
          {DECK_LEVELS.map((value) => (
            <Chip key={value} on={words === value} onClick={() => chooseWords(value)}>
              {value === 'mix' ? t('games.setup.allLevels') : value.toUpperCase()}
            </Chip>
          ))}
          {words === 'mine' && (
            // My words by language level (from Notion, the reader or Gemini) or one of my groups.
            <ScopeChips label={t('games.setup.mineLevel')} allLabel={t('games.setup.mineAll')} value={mineLevel} onChange={(scope) => { onPicked(null); setMineLevel(scope) }} words={playableMine} min={meta.needs} className="mt-1 w-full" />
          )}
          <button
            type="button"
            onClick={() => setChoosing(true)}
            disabled={!pool?.length}
            className={cx('inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold', picked ? 'border-accent bg-accent/12 text-fg' : 'border-dashed border-line text-muted hover:text-fg')}
          >
            <ListChecks className="size-4" />
            {picked ? t('games.setup.pickedCount', { count: picked.size }) : t('games.setup.pick')}
          </button>
        </div>
      </div>
      )}

      {meta.modes && (
        <div>
          <p className="mb-2 text-xs font-semibold tracking-wide text-subtle uppercase">{t('games.setup.mode')}</p>
          <div role="radiogroup" aria-label={t('games.setup.mode')} className="flex flex-wrap gap-1.5">
            {meta.modes.map((mode) => (
              <Chip key={mode} on={(options.mode ?? meta.modes![0]) === mode} disabled={mode === 'listen' && !speechReady()} onClick={() => onOptions({ ...options, mode })}>
                {t(`games.setup.modes.${mode}`)}
              </Chip>
            ))}
          </div>
        </div>
      )}

      {meta.seconds && (
        <div>
          <p className="mb-2 text-xs font-semibold tracking-wide text-subtle uppercase">{t('games.setup.time')}</p>
          <div role="radiogroup" aria-label={t('games.setup.time')} className="flex flex-wrap gap-1.5">
            {timeChoices(meta.seconds).map((s) => (
              <Chip key={s} on={(options.seconds ?? meta.seconds) === s} onClick={() => onOptions({ ...options, seconds: s })}>
                {s >= 60 && s % 60 === 0 ? t('games.setup.minutes', { count: s / 60 }) : t('games.setup.seconds', { count: s })}
              </Chip>
            ))}
          </div>
        </div>
      )}

      {meta.levels && (
        <div>
          <p className="mb-2 text-xs font-semibold tracking-wide text-subtle uppercase">{t('games.setup.level')}</p>
          <div role="radiogroup" aria-label={t('games.setup.level')} className="flex flex-wrap gap-1.5">
            {(meta.allLevel ? (['easy', 'normal', 'hard', 'all'] as const) : (['easy', 'normal', 'hard'] as const)).map((value) => (
              <Chip key={value} on={(options.level ?? 'normal') === value} onClick={() => onOptions({ ...options, level: value })}>
                {t(`games.setup.levels.${value}`)}
              </Chip>
            ))}
          </div>
        </div>
      )}

      {meta.sizes && (
        <div>
          <p className="mb-2 text-xs font-semibold tracking-wide text-subtle uppercase">{t('games.setup.size')}</p>
          <div role="radiogroup" aria-label={t('games.setup.size')} className="flex flex-wrap gap-1.5">
            {(['small', 'normal', 'big'] as const).map((size) => (
              <Chip key={size} on={(options.size ?? 'normal') === size} onClick={() => onOptions({ ...options, size })}>
                {t(`games.setup.sizes.${size}`)}
              </Chip>
            ))}
          </div>
        </div>
      )}

      {pool && (
        <WordPicker
          open={choosing}
          pool={pool}
          needs={meta.needs}
          picked={picked}
          onClose={() => setChoosing(false)}
          onDone={(set) => {
            onPicked(set)
            setChoosing(false)
          }}
        />
      )}
    </div>
  )
}

/** Picking the words of a game one by one, from the ones the game can use. */
function WordPicker({
  open,
  pool,
  needs,
  picked,
  onClose,
  onDone,
}: {
  open: boolean
  pool: GameWord[]
  needs: number
  picked: Set<string> | null
  onClose: () => void
  onDone: (picked: Set<string> | null) => void
}) {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const [chosen, setChosen] = useState<Set<string>>(() => new Set(picked ?? []))
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = q ? pool.filter((w) => w.word.toLowerCase().includes(q) || w.translation.toLowerCase().includes(q)) : pool
    return list.slice(0, 300)
  }, [pool, query])

  // My groups: one tap loads a group's words; the words picked here can be kept as a new group.
  const groups = useWordGroups()
  const { create, remove } = useGroups()
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  async function saveGroup() {
    if (!name.trim() || chosen.size === 0) return
    setSaving(true)
    try {
      await create(name, [...chosen])
      setName('')
      toast(t('words.groups.saved'), 'ok', '📁')
    } catch (error) {
      toast(String(error).includes('too_many_groups') ? t('words.groups.tooMany') : t('errors.generic'), 'error')
    } finally {
      setSaving(false)
    }
  }
  async function dropGroup(group: WordGroup) {
    if (!(await confirmDialog({ title: t('words.groups.deleteTitle', { name: group.name }), text: t('words.groups.deleteText'), confirm: t('words.groups.delete'), tone: 'danger' }))) return
    await remove(group.id).catch(() => toast(t('errors.generic'), 'error'))
  }

  function toggle(id: string) {
    setChosen((set) => {
      const next = new Set(set)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('games.setup.pickTitle')}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={() => onDone(null)}>
            {t('games.setup.all')}
          </button>
          <button type="button" className="btn btn-primary" disabled={chosen.size < needs} onClick={() => onDone(new Set(chosen))}>
            <Check className="size-4" />
            {t('games.setup.use', { count: chosen.size })}
          </button>
        </>
      }
    >
      <p className="type-caption mb-3">{t('games.setup.pickHint', { count: needs })}</p>
      {groups.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-subtle">{t('words.groups.mine')}:</span>
          {groups.map((group) => (
            <span key={group.id} className="inline-flex items-center overflow-hidden rounded-full border border-line text-xs font-semibold">
              <button type="button" className="inline-flex items-center gap-1 px-2.5 py-1 text-muted hover:text-fg" onClick={() => setChosen(new Set(group.word_ids.filter((id) => pool.some((w) => w.id === id))))} title={t('words.groups.load')}>
                <Folder className="size-3.5" aria-hidden="true" />
                {group.name}
              </button>
              <button type="button" className="border-l border-line px-1.5 py-1 text-subtle hover:text-danger" onClick={() => void dropGroup(group)} aria-label={t('words.groups.deleteTitle', { name: group.name })}>
                <X className="size-3" />
              </button>
            </span>
          ))}
        </div>
      )}
      <label className="relative mb-3 block">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle" />
        <input className="input h-10 w-full pl-9" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('games.setup.search')} />
      </label>
      <ul className="flex max-h-[50vh] flex-col gap-1 overflow-y-auto">
        {shown.map((w) => {
          const on = chosen.has(w.id)
          return (
            <li key={w.id}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => toggle(w.id)}
                className={cx('flex w-full items-center gap-3 rounded-control border px-3 py-2 text-left', on ? 'border-accent bg-accent/10' : 'border-line hover:bg-surface')}
              >
                <span className={cx('grid size-5 shrink-0 place-items-center rounded border', on ? 'border-accent bg-accent text-on-accent' : 'border-line')} aria-hidden="true">
                  {on && <Check className="size-3.5" />}
                </span>
                <span className="min-w-0 flex-1 truncate">
                  <span className="font-semibold">{w.word}</span> <span className="text-muted">· {w.translation}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      {/* The picked words kept as a group of my own, shown beside the levels from then on. */}
      <form
        className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3"
        onSubmit={(event) => {
          event.preventDefault()
          void saveGroup()
        }}
      >
        <input className="input h-10 min-w-0 flex-1" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder={t('words.groups.namePlaceholder')} aria-label={t('words.groups.name')} />
        <button type="submit" className="btn btn-secondary h-10" disabled={saving || !name.trim() || chosen.size === 0}>
          <Folder className="size-4" />
          {t('words.groups.save', { count: chosen.size })}
        </button>
      </form>
    </Modal>
  )
}
