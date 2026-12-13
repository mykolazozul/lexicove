import { useEffect } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Pin, Trophy } from '../components/icons'
import { Card, Reveal, Segmented, Select } from '../components/ui'
import { DECK_LEVELS, formatScore, GAMES, playable, useGames, type GameMeta } from '../lib/games'
import { cx } from '../lib/cx'
import { useTargetLang } from '../lib/target'
import { useViewer } from '../lib/viewer'
import { useLibrary } from '../stores/library'
import { Emoji } from '../components/Emoji'
import { BoardHub } from '../components/board/BoardHub'

/** Nine word games, on the player's own words or a starter deck. */
export function GamesPage() {
  const { t } = useTranslation()
  const viewer = useViewer()
  const { loaded, load, words } = useLibrary()
  const { source, setSource, level, setLevel, best, pinned, togglePin } = useGames()
  // Pinned games first, in the order they were pinned.
  // English-only games stay out of the list for Spanish or German.
  const english = useTargetLang() === 'en'
  const ordered = [...pinned.map((id) => GAMES.find((game) => game.id === id)).filter((game): game is GameMeta => Boolean(game)), ...GAMES.filter((game) => !pinned.includes(game.id))].filter((game) => english || !game.english)

  useEffect(() => {
    if (!viewer.isGuest && !loaded) void load()
  }, [viewer.isGuest, loaded, load])

  const usesDeck = viewer.isGuest || source === 'deck'
  // Word games, or the ordinary board games (chess, draughts, dominoes).
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'board' ? 'board' : 'words'
  const tabs = (
    <div className="flex justify-center sm:justify-start">
      <Segmented
        label={t('games.tabs.label')}
        value={tab}
        onChange={(value) => setParams(value === 'board' ? { tab: 'board' } : {}, { replace: true })}
        options={[
          { value: 'words', label: t('games.tabs.words') },
          { value: 'board', label: t('games.tabs.board') },
        ]}
      />
    </div>
  )

  if (tab === 'board')
    return (
      <div className="flex flex-col gap-6">
        {tabs}
        <BoardHub />
      </div>
    )

  return (
    <div className="flex flex-col gap-6">
      {tabs}
      <Reveal>
        <Card className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-xl font-semibold">{t('games.title')}</h2>
            <p className="mt-1 text-sm text-muted">{t('games.subtitle')}</p>
          </div>
          {/* On the right: the level (kept in place, only hidden, when not used) and then the
              words to play with, so the switch always sits at the right edge. */}
          <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:flex-nowrap sm:justify-end [&_[role=radio]]:whitespace-nowrap [&_button]:whitespace-nowrap">
            {/* Kept in place (only hidden) when not used, so nothing beside it moves. */}
            {(usesDeck || !viewer.isGuest) && (
              <Select
                label={t('games.level')}
                value={level}
                onChange={setLevel}
                disabled={!usesDeck}
                className={cx('w-full sm:w-64', !usesDeck && 'max-sm:hidden sm:invisible')}
                options={DECK_LEVELS.map((value) => ({ value, label: t(`duels.levels.${value}`) }))}
              />
            )}
            {!viewer.isGuest && (
              <Segmented
                label={t('games.source')}
                value={source}
                onChange={setSource}
                options={[
                  { value: 'mine', label: t('games.mine', { count: words.length }) },
                  { value: 'deck', label: t('games.deck') },
                ]}
              />
            )}
          </div>
        </Card>
      </Reveal>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {ordered.map((game, index) => (
          <Reveal key={game.id} delay={0.03 * index}>
            <GameCard
              game={game}
              best={best[game.id]}
              pinned={pinned.includes(game.id)}
              onPin={() => togglePin(game.id)}
              tooFew={!usesDeck && loaded && playable(game, words).length < game.needs}
            />
          </Reveal>
        ))}
      </div>
    </div>
  )
}

function GameCard({
  game,
  best,
  tooFew,
  pinned,
  onPin,
}: {
  game: GameMeta
  best: number | undefined
  tooFew: boolean
  pinned: boolean
  onPin: () => void
}) {
  const { t } = useTranslation()
  return (
    <div className="relative h-full">
    <button
      type="button"
      onClick={onPin}
      aria-pressed={pinned}
      aria-label={pinned ? t('games.unpin') : t('games.pin')}
      title={pinned ? t('games.unpin') : t('games.pin')}
      className={cx(
        'absolute top-3 right-3 z-10 grid size-9 place-items-center rounded-full transition-colors',
        pinned ? 'bg-accent/15 text-accent' : 'text-subtle hover:bg-surface hover:text-fg',
      )}
    >
      <Pin className="size-4" weight={pinned ? 'fill' : 'regular'} />
    </button>
    <Link to={`/games/${game.id}`} className="block h-full">
      <Card className="flex h-full flex-col gap-3 transition-transform hover:-translate-y-0.5">
        <div className="flex items-center gap-3 pr-10">
          <span className="bg-gradient-accent grid size-12 shrink-0 place-items-center rounded-control text-on-accent shadow-[var(--shadow-accent)]" aria-hidden="true">
            <Emoji e={game.emoji} plain className="size-7" />
          </span>
          <h3 className="font-display text-lg font-semibold">{t(`games.items.${game.id}.name`)}</h3>
        </div>
        <p className="flex-1 text-sm text-muted">{t(`games.items.${game.id}.short`)}</p>
        <div className="flex items-center justify-between gap-2 text-xs">
          {best !== undefined ? (
            <span className="inline-flex items-center gap-1 font-semibold text-coin">
              <Trophy className="size-3.5" />
              {formatScore(game, best, t)}
            </span>
          ) : (
            <span className="text-subtle">{t('games.noBest')}</span>
          )}
          {tooFew && <span className="text-subtle">{t('games.usesDeck')}</span>}
        </div>
      </Card>
    </Link>
    </div>
  )
}
