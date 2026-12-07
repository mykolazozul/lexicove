import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Check, RotateCcw as Shuffle, Trash2, Volume2 } from '../components/icons'
import { Card, Reveal } from '../components/ui'
import { articleOf, confusionsToStudy, useConfusions, type ConfusedWord, type Confusion } from '../lib/confusions'
import { cx } from '../lib/cx'
import { useSound } from '../lib/cosmetics'
import { speak } from '../lib/speech'
import { shuffle } from '../lib/study'
import { useTargetLang } from '../lib/target'
import { useLibrary } from '../stores/library'
import { LangFlag } from '../components/LangFlag'
import { Emoji } from '../components/Emoji'

type Round = { prompt: string; options: string[]; answer: string; key: string }

/** Six quick questions on mixed-up pairs: the translation shown, which of the two words is it? */
function pairRounds(pairs: Confusion[], count = 6): Round[] {
  const rounds: Round[] = []
  for (let i = 0; i < count && pairs.length; i++) {
    const pair = pairs[i % pairs.length]!
    const which = Math.random() < 0.5 ? pair.a : pair.b
    rounds.push({ prompt: which.translation, options: shuffle([pair.a.word, pair.b.word]), answer: which.word, key: pair.key })
  }
  return rounds
}

/**
 * Words a person keeps mixing up, side by side, and a short drill on just them. For German, a
 * drill on der/die/das too, from the nouns in their words.
 */
export function ConfusionsPage() {
  const { t } = useTranslation()
  const lang = useTargetLang()
  const allPairs = useConfusions((s) => s.pairs)
  const { ease, forget } = useConfusions()
  const { loaded, load, words } = useLibrary()
  const pairs = useMemo(() => confusionsToStudy(allPairs, lang), [allPairs, lang])
  const nouns = useMemo(() => (lang === 'de' ? words.filter((w) => articleOf(w.translation)) : []), [words, lang])
  const [drill, setDrill] = useState<{ kind: 'pairs' | 'articles'; rounds: Round[]; at: number; right: number; picked: string | null } | null>(null)
  const sound = useSound()

  useEffect(() => {
    if (!loaded) void load()
  }, [loaded, load])

  function start(kind: 'pairs' | 'articles', only?: Confusion) {
    const rounds =
      kind === 'pairs'
        ? pairRounds(only ? [only] : pairs.slice(0, 4))
        : shuffle(nouns)
            .slice(0, 10)
            .map((w) => ({ prompt: w.word, options: ['der', 'die', 'das'], answer: articleOf(w.translation)!, key: w.id }))
    setDrill({ kind, rounds, at: 0, right: 0, picked: null })
  }

  function choose(option: string) {
    if (!drill || drill.picked) return
    const round = drill.rounds[drill.at]!
    const ok = option === round.answer
    sound(ok ? 'correct' : 'wrong')
    if (ok && drill.kind === 'pairs') ease(round.key)
    setDrill({ ...drill, picked: option, right: drill.right + (ok ? 1 : 0) })
    setTimeout(() => setDrill((d) => (d ? { ...d, at: d.at + 1, picked: null } : d)), ok ? 600 : 1300)
  }

  const round = drill?.rounds[drill.at]

  return (
    <div className="flex w-full flex-col gap-5">
      <Link to="/learn" className="inline-flex items-center gap-1.5 self-start text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" />
        {t('nav.learn')}
      </Link>
      <Reveal>
        <h1 className="font-display text-3xl font-semibold">{t('confusions.title')}</h1>
        <p className="mt-1 max-w-xl text-muted">{t('confusions.intro')}</p>
      </Reveal>

      {drill && (
        <Card glow className="flex flex-col items-center gap-5 py-8 text-center">
          {round ? (
            <>
              <p className="text-sm text-muted">
                {t(drill.kind === 'pairs' ? 'confusions.askPair' : 'confusions.askArticle')} · {drill.at + 1}/{drill.rounds.length}
              </p>
              <p className="font-display text-3xl font-semibold break-words" lang={drill.kind === 'articles' ? 'de' : undefined}>
                {round.prompt}
              </p>
              <div className={cx('grid w-full max-w-md gap-2.5', round.options.length === 3 ? 'grid-cols-3' : 'grid-cols-2')}>
                {round.options.map((option) => (
                  <button
                    key={option}
                    type="button"
                    disabled={drill.picked !== null}
                    onClick={() => choose(option)}
                    className={cx(
                      'min-h-14 rounded-control border px-3 py-3 font-display text-lg font-semibold transition-colors',
                      drill.picked && option === round.answer ? 'is-right' : drill.picked === option ? 'is-wrong' : 'border-line bg-surface hover:border-accent/60',
                    )}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <span className="text-5xl" aria-hidden="true">
                <Emoji e={drill.right === drill.rounds.length ? '🏆' : '🎯'} />
              </span>
              <p className="font-display text-2xl font-semibold">{t('confusions.result', { right: drill.right, total: drill.rounds.length })}</p>
              <div className="flex gap-2">
                <button type="button" className="btn btn-primary" onClick={() => start(drill.kind)}>
                  <Shuffle className="size-4" />
                  {t('games.again')}
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setDrill(null)}>
                  <Check className="size-4" />
                  {t('confusions.done')}
                </button>
              </div>
            </>
          )}
        </Card>
      )}

      {!drill && lang === 'de' && nouns.length >= 6 && (
        <Card className="flex flex-wrap items-center gap-4">
          <LangFlag lang="de" className="h-7 w-10" />
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-lg font-semibold">{t('confusions.articles')}</h2>
            <p className="text-sm text-muted">{t('confusions.articlesHint', { count: nouns.length })}</p>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => start('articles')}>
            {t('confusions.practise')}
          </button>
        </Card>
      )}

      {!drill &&
        (pairs.length === 0 ? (
          <Card className="py-10 text-center text-muted">{t('confusions.none')}</Card>
        ) : (
          <>
            <button type="button" className="btn btn-primary self-start" onClick={() => start('pairs')}>
              <Shuffle className="size-4" />
              {t('confusions.practiseAll')}
            </button>
            <ul className="grid gap-3 lg:grid-cols-2">
              {pairs.map((pair) => (
                <li key={pair.key}>
                  <Card className="flex flex-col gap-3" padding="p-4">
                    <div className="grid grid-cols-2 gap-2">
                      <Side word={pair.a} />
                      <Side word={pair.b} />
                    </div>
                    <div className="flex items-center gap-2 text-xs text-subtle">
                      <span className="flex-1">{t('confusions.count', { count: pair.count })}</span>
                      <button type="button" className="btn btn-secondary h-8 px-3 text-xs" onClick={() => start('pairs', pair)}>
                        {t('confusions.practise')}
                      </button>
                      <button type="button" className="rounded-md p-1.5 hover:bg-surface hover:text-danger" onClick={() => forget(pair.key)} aria-label={t('confusions.forget')} title={t('confusions.forget')}>
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          </>
        ))}
    </div>
  )
}

function Side({ word }: { word: ConfusedWord }) {
  const example = (word.examples ?? '').split(/\n|(?<=[.!?])\s/)[0] ?? ''
  return (
    <div className="rounded-control border border-line bg-surface p-3">
      <div className="flex items-start gap-2">
        <span className="min-w-0 flex-1 font-display text-lg font-semibold break-words">{word.word}</span>
        <button type="button" className="shrink-0 text-subtle hover:text-fg" onClick={() => speak(word.word)} aria-label={word.word}>
          <Volume2 className="size-4" />
        </button>
      </div>
      <p className="text-sm text-muted">{word.translation}</p>
      {example && <p className="mt-1.5 text-xs text-subtle italic">{example}</p>}
    </div>
  )
}
