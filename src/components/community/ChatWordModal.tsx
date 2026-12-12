import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Loader2, Plus } from '../icons'
import { Modal } from '../Modal'
import { cx } from '../../lib/cx'
import { bookExample, clipSentence } from '../../lib/reader/entry'
import { quick, type Quick } from '../../lib/reader/lookup'
import { baseForms } from '../../lib/reader/text'
import { readTarget, useTargetLang } from '../../lib/target'
import { useLibrary } from '../../stores/library'
import { toast } from '../../stores/toast'

const WORD = /\p{L}+(?:['’-]\p{L}+)*/gu

/**
 * A word (or a few words in a row) from a chat message into one's own words: tap a word, or the
 * first and the last of a phrase, see the translation, add it with the message as its example.
 */
export function ChatWordModal({ text, from, onClose }: { text: string; from: string; onClose: () => void }) {
  const { t } = useTranslation()
  const lang = useTargetLang()
  const { loaded, load, words, saveWord } = useLibrary()
  const tokens = useMemo(() => [...text.matchAll(WORD)].map((m) => ({ value: m[0], at: m.index! })), [text])
  const [range, setRange] = useState<[number, number] | null>(null)
  const [info, setInfo] = useState<Quick | null | undefined>(undefined)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (!loaded) void load()
  }, [loaded, load])

  const picked = range ? text.slice(tokens[range[0]]!.at, tokens[range[1]]!.at + tokens[range[1]]!.value.length) : ''
  const phrase = picked.includes(' ')

  useEffect(() => {
    setSaved(false)
    if (!picked) return setInfo(undefined)
    let cancelled = false
    setInfo(undefined)
    void quick(picked, readTarget(lang), clipSentence(text, picked), lang)
      .then((result) => !cancelled && setInfo(result))
      .catch(() => !cancelled && setInfo(null))
    return () => {
      cancelled = true
    }
  }, [picked]) // eslint-disable-line react-hooks/exhaustive-deps

  const word = (info?.lemma || picked).trim()
  const already = useMemo(() => {
    if (!word) return false
    const forms = new Set(phrase ? [word.toLowerCase()] : baseForms(word))
    return words.some((w) => forms.has(w.word.trim().toLowerCase()))
  }, [word, phrase, words])

  function tap(index: number) {
    // One tap picks a word; a second tap on another word makes the phrase between them; a third starts again.
    if (!range || range[0] !== range[1]) return setRange([index, index])
    if (index === range[0]) return setRange(null)
    setRange([Math.min(range[0], index), Math.max(range[0], index)])
  }

  async function add() {
    if (!word) return
    setSaving(true)
    try {
      await saveWord({
        lang,
        word: phrase ? picked.toLowerCase() : word,
        translation: info?.translation ?? '',
        pronunciation: info?.pronunciation ?? '',
        examples: bookExample(clipSentence(text, picked), t('chats.wordFrom', { name: from })),
        explanation: info?.meaning ?? '',
        category: '',
      })
      setSaved(true)
      toast(t('chats.wordAdded', { word }), 'ok')
    } catch {
      toast(t('errors.generic'), 'error')
    } finally {
      setSaving(false)
    }
  }

  const inRange = (i: number) => range !== null && i >= range[0] && i <= range[1]

  return (
    <Modal
      open
      onClose={onClose}
      title={t('chats.addWord')}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            {t('common.close')}
          </button>
          <button type="button" className="btn btn-primary" disabled={!picked || saving || saved || already || info === undefined} onClick={() => void add()}>
            {saving ? <Loader2 className="size-4 animate-spin" /> : saved ? <Check className="size-4" /> : <Plus className="size-4" />}
            {saved ? t('chats.wordSaved') : t('chats.addThis')}
          </button>
        </>
      }
    >
      <p className="text-sm text-muted">{t('chats.addWordHint')}</p>
      <div className="mt-3 flex flex-wrap gap-1.5 rounded-control border border-line bg-surface p-3">
        {tokens.length === 0 && <span className="text-sm text-subtle">{t('chats.noWords')}</span>}
        {tokens.map((token, index) => (
          <button
            key={`${token.at}`}
            type="button"
            aria-pressed={inRange(index)}
            onClick={() => tap(index)}
            className={cx('rounded-full border px-2.5 py-1 text-sm transition-colors', inRange(index) ? 'border-accent bg-accent/15 text-fg' : 'border-transparent bg-elevated text-fg/85 hover:border-line')}
          >
            {token.value}
          </button>
        ))}
      </div>
      {picked && (
        <div className="mt-4 flex flex-col gap-1 rounded-control bg-surface p-4" aria-live="polite">
          <p className="flex flex-wrap items-baseline gap-2">
            <span className="font-display text-lg font-semibold">{word}</span>
            {info?.pronunciation && <span className="type-phonetic text-sm">{info.pronunciation}</span>}
          </p>
          {info === undefined ? (
            <Loader2 className="size-4 animate-spin text-subtle" />
          ) : (
            <p className="text-sm font-medium">{info?.translation || <span className="text-subtle">{t('reader.noTranslation')}</span>}</p>
          )}
          {info?.meaning && <p className="text-xs text-muted">{info.meaning}</p>}
          {already && <p className="mt-1 text-xs text-success">{t('chats.wordThere')}</p>}
        </div>
      )}
    </Modal>
  )
}
