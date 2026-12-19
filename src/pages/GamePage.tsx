import { lazy, Suspense, useEffect, useMemo, useState, type ComponentType, useRef } from 'react'
import { motion } from 'motion/react'
import { Link, Navigate, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Loader2, Play, RotateCcw, Target, Trophy } from '../components/icons'
import { Confetti } from '../components/Confetti'
import { Card } from '../components/ui'
import { mineOfLevel, bestKey, favourWeak, rewardedAnswers, formatScore, gameMeta, gameVariant, variantLabel, loadDeckWords, playable, useGames, type GameId, type GameMeta, type GameWord } from '../lib/games'
import { clearMisses, takeMisses } from '../lib/gameMisses'
import { importFresh } from '../lib/reload'
import { useSpeechReady } from '../lib/speech'
import { cx } from '../lib/cx'
import { GameSetup } from '../components/games/GameSetup'
import { GameLeaderboard } from '../components/games/GameLeaderboard'
import { useViewer } from '../lib/viewer'
import { useLibrary } from '../stores/library'
import { useStudy } from '../stores/study'
import { useTargetLang } from '../lib/target'
import { useProfile } from '../stores/profile'
import { gameReward, type GameReward } from '../lib/gameBests'
import { PlayWithFriends } from '../components/games/PlayWithFriends'
import { FULLSCREEN_BOX, FullscreenButton, useFullscreen } from '../components/Fullscreen'
import { useWordGroups } from '../components/words/ScopeChips'
import { scopeVariant } from '../lib/wordScope'
import { Emoji } from '../components/Emoji'

/** Set before a game starts: its length for timed games, and the crossword's size. */
export type GameOptions = { seconds?: number; size?: 'small' | 'normal' | 'big'; level?: GameLevel; mode?: string }
/** How hard a round is: more cards, words or speed (the usual one is 'normal'). */
export type GameLevel = 'easy' | 'normal' | 'hard' | 'all'
/** A game's setting by difficulty: [easy, normal, hard]. */
export function byLevel<T>(options: GameOptions | undefined, values: [T, T, T]): T {
  return values[options?.level === 'easy' ? 0 : options?.level === 'hard' || options?.level === 'all' ? 2 : 1]
}
/** What a game tells about a round besides its score: right answers and hints taken (for the reward). */
export type GameReport = { right: number; hints?: number }
export type GameProps = { words: GameWord[]; onFinish: (score: number, report?: GameReport) => void; options?: GameOptions }

// Each game loads on its own, so opening one doesn't download all nine.
export const GAME_COMPONENTS: Record<GameId, ComponentType<GameProps>> = {
  pairs: lazy(importFresh(() => import('../components/games/QuizGames').then((m) => ({ default: m.MatchPairs })))),
  speed: lazy(importFresh(() => import('../components/games/QuizGames').then((m) => ({ default: m.SpeedRound })))),
  truefalse: lazy(importFresh(() => import('../components/games/QuizGames').then((m) => ({ default: m.TrueOrFalse })))),
  anagrams: lazy(importFresh(() => import('../components/games/LetterGames').then((m) => ({ default: m.Anagrams })))),
  balloons: lazy(importFresh(() => import('../components/games/LetterGames').then((m) => ({ default: m.Balloons })))),
  wordle: lazy(importFresh(() => import('../components/games/LetterGames').then((m) => ({ default: m.Wordle })))),
  rain: lazy(importFresh(() => import('../components/games/WordRain').then((m) => ({ default: m.WordRain })))),
  crossword: lazy(importFresh(() => import('../components/games/Crossword').then((m) => ({ default: m.Crossword })))),
  search: lazy(importFresh(() => import('../components/games/WordSearch').then((m) => ({ default: m.WordSearch })))),
  memory: lazy(importFresh(() => import('../components/games/NewGames').then((m) => ({ default: m.MemoryGame })))),
  listen: lazy(importFresh(() => import('../components/games/NewGames').then((m) => ({ default: m.ListenGame })))),
  context: lazy(importFresh(() => import('../components/games/NewGames').then((m) => ({ default: m.ContextGame })))),
  odd: lazy(importFresh(() => import('../components/games/OddOneOut').then((m) => ({ default: m.OddOneOut })))),
  gaps: lazy(importFresh(() => import('../components/games/MoreGames').then((m) => ({ default: m.GapsGame })))),
  translate: lazy(importFresh(() => import('../components/games/MoreGames').then((m) => ({ default: m.TranslateGame })))),
  sentence: lazy(importFresh(() => import('../components/games/MoreGames').then((m) => ({ default: m.SentenceGame })))),
  idioms: lazy(importFresh(() => import('../components/games/IdiomsGame').then((m) => ({ default: m.IdiomsGame })))),
  idiompairs: lazy(importFresh(() => import('../components/games/IdiomPairs').then((m) => ({ default: m.IdiomPairs })))),
  verbs: lazy(importFresh(() => import('../components/games/VerbsGame').then((m) => ({ default: m.VerbsGame })))),
  family: lazy(importFresh(() => import('../components/games/FamilyGame').then((m) => ({ default: m.FamilyGame })))),
}

export function GamePage() {
  const { id = '' } = useParams()
  const meta = gameMeta(id)
  // The old letter-guessing game became Balloons; old links still land on it.
  if (id === 'hangman') return <Navigate to="/games/balloons" replace />
  if (!meta) return <Navigate to="/games" replace />
  return <GameShell key={meta.id} meta={meta} />
}

/** The player's own words when there are enough for this game, otherwise a starter deck. */
function useGameWords(meta: GameMeta): { words: GameWord[] | null; fromDeck: boolean; all: GameWord[] | null } {
  const viewer = useViewer()
  const { loaded, load, words: library } = useLibrary()
  const { source, level, mineLevel } = useGames()
  const groups = useWordGroups()
  const target = useTargetLang()
  const [deck, setDeck] = useState<GameWord[] | null>(null)

  useEffect(() => {
    if (!viewer.isGuest && !loaded) void load()
  }, [viewer.isGuest, loaded, load])

  const progress = useStudy((s) => s.progress)
  const progressLoaded = useStudy((s) => s.progressLoaded)
  const loadProgress = useStudy((s) => s.loadProgress)
  useEffect(() => {
    if (!viewer.isGuest && !progressLoaded) void loadProgress()
  }, [viewer.isGuest, progressLoaded, loadProgress])

  // The player's own words, leaning on the ones they keep forgetting.
  const allMine = useMemo(() => (!viewer.isGuest && source === 'mine' ? playable(meta, mineOfLevel(library, mineLevel, groups)) : []), [viewer.isGuest, source, meta, library, mineLevel, groups])
  const mine = useMemo(() => favourWeak(allMine, progress, Math.max(30, meta.needs * 3)), [allMine, progress, meta.needs])
  const useMine = mine.length >= meta.needs
  const waitingForLibrary = !viewer.isGuest && source === 'mine' && !loaded

  useEffect(() => {
    if (useMine || waitingForLibrary) return
    loadDeckWords(level)
      .then((words) => setDeck(playable(meta, words)))
      .catch(() => setDeck([]))
  }, [useMine, waitingForLibrary, level, meta, target])

  // all: every word the game could use, for picking them by hand.
  if (useMine) return { words: mine, fromDeck: false, all: allMine }
  if (waitingForLibrary) return { words: null, fromDeck: false, all: null }
  return { words: deck, fromDeck: true, all: deck }
}

/** One game from its rules to the score. In focus mode it sits inside a panel (embedded). */
export function GameShell({ meta, embedded = false }: { meta: GameMeta; embedded?: boolean }) {
  const { t } = useTranslation()
  const { words, fromDeck, all } = useGameWords(meta)
  const record = useGames((s) => s.record)
  // The game on the whole screen (tablets and computers).
  const box = useRef<HTMLDivElement>(null)
  const full = useFullscreen(box)
  const [phase, setPhase] = useState<'intro' | 'play' | 'over'>('intro')
  const [round, setRound] = useState(0)
  const viewer = useViewer()
  const [result, setResult] = useState<{ score: number; newBest: boolean } | null>(null)
  const [reward, setReward] = useState<GameReward | null>(null)
  const Game = GAME_COMPONENTS[meta.id]
  // Words missed in the last game, and the pool of a replay of just those (padded up to what the game needs).
  const [misses, setMisses] = useState<GameWord[]>([])
  const [replay, setReplay] = useState<GameWord[] | null>(null)
  // Set up before the start: time, crossword size, hand-picked words.
  const [options, setOptions] = useState<GameOptions>({})
  const [picked, setPicked] = useState<Set<string> | null>(null)
  const chosenWords = useMemo(() => (picked && all ? all.filter((w) => picked.has(w.id)) : words), [picked, all, words])
  const playing = replay ?? chosenWords
  // The words a game started with stay its words: the list behind them changes as levels fill in,
  // Notion syncs or answers are saved, and a new list would restart the game mid-play.
  const [frozen, setFrozen] = useState<GameWord[] | null>(null)
  // Each setup (time, crossword size) keeps records of its own, compared only with the same
  // setup; words picked by hand or a replay of the missed ones are practice (they still pay XP).
  // Starter-deck words keep a table per language level (A1 against A1); my own words, the usual one.
  const deckLevel = useGames((s) => s.level)
  const mineLevel = useGames((s) => s.mineLevel)
  // My own words of one level keep a table of their own too ("my B1 words").
  const variant = gameVariant(meta, options, fromDeck ? deckLevel : scopeVariant(mineLevel))
  const best = useGames((s) => s.best[bestKey(meta.id, variant)])
  const ranked = !replay && !picked

  function start(only: GameWord[] | null = null) {
    setReplay(only)
    setFrozen(only ?? chosenWords)
    clearMisses()
    setResult(null)
    setRound((n) => n + 1)
    setPhase('play')
  }

  function finish(score: number, report?: GameReport) {
    setMisses(takeMisses())
    setResult({ score, newBest: ranked ? record(meta.id, score, variant) : false })
    setReward(null)
    setPhase('over')
    // XP and coins are worked out on the server: a right answer is worth 1 XP, the first game of
    // the day and a new best pay coins.
    if (!viewer.isGuest) {
      const correct = rewardedAnswers(meta, score, report)
      void gameReward(meta.id, score, correct, ranked, variant).then((r) => {
        setReward(r)
        if (r && (r.xp > 0 || r.coins > 0)) void useProfile.getState().refresh()
      })
    }
  }

  const enough = words !== null && words.length >= meta.needs
  // A listening game needs a voice: without one it would start and stay silent.
  const voiceReady = useSpeechReady()
  const silent = Boolean(meta.voice) && !voiceReady

  return (
    <div ref={box} className={cx('flex w-full flex-col gap-5', full.on && FULLSCREEN_BOX, full.on && '[&>*]:mx-auto [&>*]:w-full [&>*]:max-w-4xl')}>
      {!embedded && <div className="flex items-center gap-3">
        <Link to="/games" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
          <ArrowLeft className="size-4" />
          {t('games.all')}
        </Link>
        <span className="ml-auto text-sm font-semibold">
          <Emoji e={meta.emoji} /> {t(`games.items.${meta.id}.name`)}
        </span>
        <FullscreenButton on={full.on} onClick={full.toggle} />
      </div>}

      {phase === 'intro' && (
        <Card glow className="flex flex-col items-center gap-4 py-10 text-center">
          <span className="bg-gradient-accent grid size-20 place-items-center rounded-full text-on-accent shadow-[var(--shadow-accent)]" aria-hidden="true">
            <Emoji e={meta.emoji} plain className="size-10" />
          </span>
          <h2 className="font-display text-2xl font-semibold">{t(`games.items.${meta.id}.name`)}</h2>
          <p className="max-w-md text-muted">{t(`games.items.${meta.id}.rules`)}</p>
          <p className={cx('inline-flex h-5 items-center gap-1.5 text-sm font-semibold transition-opacity duration-300', best !== undefined ? 'text-coin opacity-100' : 'text-subtle opacity-70')}>
            <Trophy className="size-4" />
            {best !== undefined && best > 0 ? t('games.best', { score: formatScore(meta, best, t) }) : t('games.noBestYet')}
          </p>
          {words === null ? (
            <Loader2 className="size-6 animate-spin text-accent" />
          ) : silent ? (
            <p className="max-w-sm rounded-control border border-line bg-surface px-4 py-3 text-sm text-muted">{t('games.noVoice')}</p>
          ) : enough ? (
            <>
              <GameSetup meta={meta} guest={viewer.isGuest} pool={all} options={options} onOptions={setOptions} picked={picked} onPicked={setPicked} />
              <p className="min-h-8 max-w-md text-xs text-subtle">{viewer.isGuest ? t('games.setup.guestRecord') : !ranked ? t('games.setup.practice') : variant ? t('games.setup.ownRecord', { setup: variantLabel(variant, t) }) : t('games.setup.usualRecord')}</p>
              <div className="flex flex-wrap justify-center gap-2">
                <button type="button" className="btn btn-primary h-12 px-6" onClick={() => start()}>
                  <Play className="size-5" />
                  {t('games.start')}
                </button>
                {!viewer.isGuest && !embedded && (!meta.ownList || meta.id === 'verbs') && <PlayWithFriends meta={meta} words={words} />}
              </div>
              {!meta.ownList && <p className="text-xs text-subtle">{fromDeck ? t('games.fromDeck', { count: words.length }) : t('games.fromMine', { count: words.length })}</p>}
            </>
          ) : (
            <>
            {/* Still let them switch to a level or their own words that has enough. */}
            <GameSetup meta={meta} guest={viewer.isGuest} pool={all} options={options} onOptions={setOptions} picked={picked} onPicked={setPicked} />
            <p className="max-w-sm text-sm text-muted">{fromDeck ? t('games.notEnoughDeck', { level: deckLevel === 'mix' ? '' : deckLevel.toUpperCase() }) : t('games.notEnough')}</p>
            </>
          )}
        </Card>
      )}

      {phase === 'play' && (frozen ?? playing) && (
        <Suspense
          fallback={
            <div className="grid min-h-60 place-items-center">
              <Loader2 className="size-8 animate-spin text-accent" />
            </div>
          }
        >
          <div className="flex flex-col">
            <Game key={round} words={frozen ?? playing!} onFinish={finish} options={options} />
          </div>
        </Suspense>
      )}

      {phase === 'over' && result && (
        <Card glow className="flex flex-col items-center gap-4 py-10 text-center">
          {result.newBest && <Confetti />}
          <span className="text-5xl" aria-hidden="true">
            <Emoji e={result.newBest ? '🏆' : '🎯'} />
          </span>
          <h2 className="font-display text-3xl font-semibold">{formatScore(meta, result.score, t)}</h2>
          <p className="text-muted">
            {result.newBest ? t('games.newBest') : best !== undefined && best > 0 ? t('games.best', { score: formatScore(meta, best, t) }) : ''}
          </p>
          {/* Room is kept for the reward while the server works it out, so nothing jumps when it lands. */}
          {!viewer.isGuest && !reward && <div className="h-14" aria-hidden="true"><Loader2 className="mx-auto size-5 animate-spin text-subtle" /></div>}
          {reward && (reward.xp > 0 || reward.coins > 0) && (
            <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 18 }} className="flex min-h-14 flex-col items-center gap-1.5">
              <div className="flex items-center gap-2 font-display text-lg font-semibold tabular-nums">
                {reward.xp > 0 && <span className="rounded-full bg-accent px-3 py-1 text-white shadow-[0_6px_20px_-6px_var(--accent)]">+{reward.xp} XP</span>}
                {reward.coins > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-coin/15 px-3 py-1 text-coin">+{reward.coins} <Emoji e="🪙" /></span>}
              </div>
              <p className="text-xs text-subtle">
                {[reward.first && t('games.reward.first'), reward.best && reward.coins > 0 && t('games.reward.best'), reward.all && t('games.reward.all'), reward.tired && t('games.reward.tired')].filter(Boolean).join(' · ')}
              </p>
            </motion.div>
          )}
          {reward && reward.xp === 0 && reward.coins === 0 && <p className="text-xs text-subtle">{t('games.reward.none')}</p>}
          {misses.length > 0 && (
            <div className="flex max-w-md flex-col items-center gap-2">
              <p className="text-xs font-semibold tracking-wide text-subtle uppercase">{t('games.missedWords')}</p>
              <div className="flex flex-wrap justify-center gap-1.5">
                {misses.slice(0, 10).map((w) => (
                  <span key={w.id} className="rounded-full border border-line bg-surface px-3 py-1 text-sm">
                    <span className="font-semibold">{w.word}</span> <span className="text-muted">· {w.translation}</span>
                  </span>
                ))}
                {misses.length > 10 && <span className="px-2 py-1 text-sm text-muted">+{misses.length - 10}</span>}
              </div>
            </div>
          )}
          <div className="flex flex-wrap justify-center gap-2">
            {misses.length > 0 && words && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  const ids = new Set(misses.map((w) => w.id))
                  start([...misses, ...words.filter((w) => !ids.has(w.id))].slice(0, Math.max(misses.length, meta.needs)))
                }}
              >
                <Target className="size-4" />
                {t('games.replayMisses', { count: misses.length })}
              </button>
            )}
            <button type="button" className={misses.length > 0 ? 'btn btn-secondary' : 'btn btn-primary'} onClick={() => start()}>
              <RotateCcw className="size-4" />
              {t('games.again')}
            </button>
            {!embedded && (
              <Link to="/games" className="btn btn-secondary">
                {t('games.all')}
              </Link>
            )}
          </div>
        </Card>
      )}

      {/* Where everyone stands, under the rules before a round and under the result after it. */}
      {(phase === 'intro' || phase === 'over') && !viewer.isGuest && !embedded && <GameLeaderboard meta={meta} variant={variant} refresh={round + (reward ? 1000 : 0)} />}
    </div>
  )
}
