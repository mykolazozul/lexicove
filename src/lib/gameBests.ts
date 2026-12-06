// Best scores kept with the account (supabase/migrations/20261205100000_game_bests.sql), so a
// record set on the phone shows on the computer too. The games' own store (src/lib/games.ts)
// stays the place the screens read from; this keeps it and the account in step.

import { gameMeta, useGames, type GameId } from './games'
import { supabase } from './supabase'

let started = false
let syncing = false

async function signedIn(): Promise<boolean> {
  if (!supabase) return false
  const { data } = await supabase.auth.getSession()
  return Boolean(data.session && !data.session.user.is_anonymous)
}

function better(game: GameId, a: number, b: number): boolean {
  return gameMeta(game)?.better === 'lower' ? a < b : a > b
}

async function push(game: GameId, score: number) {
  if (!supabase || !(await signedIn())) return
  await supabase.rpc('game_best_save', { p_game: game, p_score: score, p_lower: gameMeta(game)?.better === 'lower' })
}

/** Brings the account's bests here and sends this device's better ones there. */
export async function syncBests(): Promise<void> {
  if (!supabase || syncing || !(await signedIn())) return
  syncing = true
  try {
    const { data, error } = await supabase.from('game_bests').select('game, score')
    if (error) return
    const remote = new Map((data ?? []).map((row) => [row.game as GameId, Number(row.score)]))
    const local = useGames.getState().best
    const merged = { ...local }
    for (const [game, score] of remote) {
      const mine = local[game]
      if (mine === undefined || better(game, score, mine)) merged[game] = score
    }
    useGames.setState({ best: merged })
    for (const [game, score] of Object.entries(local) as Array<[GameId, number]>) {
      const theirs = remote.get(game)
      if (theirs === undefined || better(game, score, theirs)) void push(game, score)
    }
  } finally {
    syncing = false
  }
}

/** From now on a new best goes to the account as soon as it is set. */
export function keepBestsSynced(): void {
  if (started) return
  started = true
  useGames.subscribe((state, previous) => {
    if (syncing || state.best === previous.best) return
    for (const [game, score] of Object.entries(state.best) as Array<[GameId, number]>) {
      if (previous.best[game] !== score) void push(game, score)
    }
  })
  void syncBests()
}

export type GameReward = { xp: number; coins: number; best: boolean; first: boolean; all: boolean; tired: boolean }

/** What a finished game earned (worked out on the server), or null when it couldn't be asked. */
export async function gameReward(game: GameId, score: number, correct: number, ranked = true): Promise<GameReward | null> {
  if (!supabase || !(await signedIn())) return null
  const { data, error } = await supabase.rpc('game_reward', { p_game: game, p_score: score, p_correct: correct, p_ranked: ranked })
  return error ? null : (data as GameReward)
}
