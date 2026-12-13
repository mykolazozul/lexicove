import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Loader2 } from '../icons'
import { addDeck, DECKS, fetchDecks, type DeckId, type DeckInfo } from '../../lib/decks'
import { useLibrary } from '../../stores/library'
import { Modal } from '../Modal'
import { Checkbox, IconChip, ProgressBar } from '../ui'
import { deckTranslation, targetLang } from '../../lib/target'
import { ABBR_LIST, IDIOM_LIST, type Idiom } from '../../lib/idioms'
import { Emoji } from '../Emoji'

/** Picks a starter deck and copies its words into the user's list. */
export function DecksDialog({
  open,
  onClose,
  onDone,
}: {
  open: boolean
  onClose: () => void
  /** How many words were added, and whether they still have to go to Notion. */
  onDone: (count: number, pushNeeded: boolean) => void
}) {
  const { t } = useTranslation()
  const { sources, load, words, loaded, importWords } = useLibrary()
  // The linked Notion table holds English words, so other languages stay in Lexicove.
  const hasNotion = targetLang() === 'en' && sources.some((source) => source.kind === 'words')
  const [decks, setDecks] = useState<DeckInfo[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<DeckId | 'idioms' | 'abbr' | null>(null)
  const [toNotion, setToNotion] = useState(false)

  useEffect(() => {
    if (!open) return
    setError(null)
    fetchDecks()
      .then(setDecks)
      .catch(() => setError(t('errors.generic')))
  }, [open, t])

  async function add(deck: DeckId) {
    setBusy(deck)
    setError(null)
    try {
      const pushNeeded = hasNotion && toNotion
      const count = await addDeck(deck, pushNeeded)
      await load()
      onDone(count, pushNeeded && count > 0)
      onClose()
    } catch {
      setError(t('errors.generic'))
    } finally {
      setBusy(null)
    }
  }

  // Idioms and abbreviations: their own section, read from src/lib/idioms.ts.
  const english = targetLang() === 'en'
  const mine = new Set(words.filter((w) => (w.lang ?? 'en') === 'en').map((w) => w.word.trim().toLowerCase()))
  const phrasebooks = [
    { id: 'idioms' as const, emoji: '🦉', tone: 'accent' as const, list: IDIOM_LIST },
    { id: 'abbr' as const, emoji: '🔤', tone: 'accent-2' as const, list: ABBR_LIST },
  ]

  useEffect(() => {
    if (open && !loaded) void load()
  }, [open, loaded, load])

  async function addPhrases(id: 'idioms' | 'abbr', list: Idiom[]) {
    setBusy(id)
    setError(null)
    try {
      const tr = deckTranslation()
      const fresh = list.filter((item) => !mine.has(item.en.toLowerCase()))
      const pushNeeded = hasNotion && toNotion
      const count = await importWords(
        fresh.map((item) => ({
          word: item.en,
          translation: tr === 'es' ? item.es : tr === 'en' ? item.meaning : item.uk,
          pronunciation: '',
          examples: item.example,
          explanation: item.meaning,
          category: id === 'idioms' ? 'Idioms' : 'Abbreviations',
        })),
        pushNeeded,
      )
      onDone(count, pushNeeded && count > 0)
      onClose()
    } catch {
      setError(t('errors.generic'))
    } finally {
      setBusy(null)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={t('words.decks.title')} wide>
      <p className="text-sm text-muted">{t('words.decks.text')}</p>

      {hasNotion && (
        <Checkbox className="mt-4" checked={toNotion} onChange={setToNotion}>
          <span className="font-medium">{t('words.decks.toNotion')}</span>
          <span className="block text-subtle">{t('words.decks.toNotionHint')}</span>
        </Checkbox>
      )}

      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {DECKS.filter(({ id }) => !decks || decks.some((deck) => deck.deck === id)).map(({ id, emoji, tone }) => {
          const info = decks?.find((deck) => deck.deck === id)
          const left = info ? info.count - info.added : 0
          return (
            <li key={id} className="flex flex-col rounded-card border border-line bg-surface p-4">
              <div className="flex items-center gap-3">
                <IconChip tone={tone} className="text-xl">
                  <Emoji e={emoji} />
                </IconChip>
                <div className="min-w-0">
                  <h3 className="font-display font-semibold">{t(`words.decks.levels.${id}.name`)}</h3>
                  <p className="text-xs text-subtle">
                    {info ? t('words.decks.progress', { added: info.added, count: info.count }) : '…'}
                  </p>
                </div>
              </div>
              {/* The topic notes describe the English decks. */}
              {targetLang() === 'en' && <p className="mt-3 text-sm text-muted">{t(`words.decks.levels.${id}.text`)}</p>}
              {info && (
                <>
                  <p className="mt-2 line-clamp-1 text-sm text-fg/80">{info.sample.join(' · ')} …</p>
                  <ProgressBar value={info.added} max={info.count} className="mt-3" />
                </>
              )}
              <button
                type="button"
                className="btn btn-secondary mt-4 w-full"
                disabled={!info || left === 0 || busy !== null}
                onClick={() => void add(id)}
              >
                {busy === id ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : info && left === 0 ? (
                  <Check className="size-4 text-success" />
                ) : null}
                {info && left === 0 ? t('words.decks.allAdded') : t('words.decks.add', { count: left || 40 })}
              </button>
            </li>
          )
        })}
      </ul>

      {english && (
        <>
          <h3 className="mt-6 font-display text-lg font-semibold">{t('words.decks.phrasesTitle')}</h3>
          <p className="text-sm text-muted">{t('words.decks.phrasesText')}</p>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {phrasebooks.map(({ id, emoji, tone, list }) => {
              const added = list.filter((item) => mine.has(item.en.toLowerCase())).length
              const left = list.length - added
              return (
                <li key={id} className="flex flex-col rounded-card border border-line bg-surface p-4">
                  <div className="flex items-center gap-3">
                    <IconChip tone={tone} className="text-xl">
                      <Emoji e={emoji} />
                    </IconChip>
                    <div className="min-w-0">
                      <h3 className="font-display font-semibold">{t(`words.decks.levels.${id}.name`)}</h3>
                      <p className="text-xs text-subtle">{t('words.decks.progress', { added, count: list.length })}</p>
                    </div>
                  </div>
                  <p className="mt-3 text-sm text-muted">{t(`words.decks.levels.${id}.text`)}</p>
                  <p className="mt-2 line-clamp-1 text-sm text-fg/80">{list.slice(0, 6).map((item) => item.en).join(' · ')} …</p>
                  <ProgressBar value={added} max={list.length} className="mt-3" />
                  <button type="button" className="btn btn-secondary mt-4 w-full" disabled={!loaded || left === 0 || busy !== null} onClick={() => void addPhrases(id, list)}>
                    {busy === id ? <Loader2 className="size-4 animate-spin" /> : left === 0 ? <Check className="size-4 text-success" /> : null}
                    {left === 0 ? t('words.decks.allAdded') : t('words.decks.add', { count: left })}
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-control border border-danger/30 bg-danger/10 p-3 text-sm text-danger">
          {error}
        </p>
      )}
    </Modal>
  )
}
