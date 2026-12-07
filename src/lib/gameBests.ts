// Best scores kept with the account (supabase/migrations/20261205100000_game_bests.sql), so a
// record set on the phone shows on the computer too. The games' own store (src/lib/games.ts)
// stays the place the screens read from; this keeps it and the account in step.

import { bestKey, fromBestKey, gameMeta, useGames, type GameId } from './games'
import { supabase } from './supabase'

let started = false
let syncing = false

/** The signed-in account's id, or null for a guest. */
async function account(): Promise<string | null> {
  if (!supabase) return null
  const { data } = await supabase.auth.getSession()
  return data.session && !data.session.user.is_anonymous ? data.session.user.id : null
}

const signedIn = async () => (await account()) !== null

function better(key: string, a: number, b: number): boolean {
  return gameMeta(fromBestKey(key).game)?.better === 'lower' ? a < b : a > b
}

async function push(key: string, score: number) {
  if (!supabase || !(await signedIn())) return
  const { game, variant } = fromBestKey(key)
  if (!gameMeta(game)) return
  await supabase.rpc('game_best_save', { p_game: game, p_score: score, p_lower: gameMeta(game)?.better === 'lower', p_variant: variant })
}

/** Brings the account's bests here and sends this device's better ones there. */
export async function syncBests(): Promise<void> {
  const uid = await account()
  if (!supabase || syncing || !uid) return
  syncing = true
  try {
    const { data, error } = await supabase.from('game_bests').select('game, variant, score')
    if (error) return
    const remote = new Map((data ?? []).map((row) => [bestKey(row.game as GameId, (row.variant as string | null) ?? ''), Number(row.score)]))
    // Bests another account set on this device stay theirs: they're neither shown here nor sent
    // to this account (where they'd tell its friends of records it never set). Bests played
    // signed out do come along, the first time.
    const state = useGames.getState()
    const local = state.owner && state.owner !== uid ? {} : state.best
    useGames.setState({ owner: uid })
    const merged = { ...local }
    for (const [key, score] of remote) {
      const mine = local[key]
      if (mine === undefined || better(key, score, mine)) merged[key] = score
    }
    useGames.setState({ best: merged })
    for (const [key, score] of Object.entries(local) as Array<[string, number]>) {
      const theirs = remote.get(key)
      if (theirs === undefined || better(key, score, theirs)) void push(key, score)
    }
  } finally {
    syncing = false
  }
}

let pinsSyncing = false

/** Pinned games follow the account: the account's list wins; a first list from this device goes up. */
export async function syncPins(): Promise<void> {
  const uid = await account()
  if (!supabase || !uid) return
  const { data, error } = await supabase.from('game_pins').select('games').maybeSingle()
  if (error) return
  const remote = (data?.games as string[] | undefined)?.filter((id) => gameMeta(id as GameId)) as GameId[] | undefined
  const local = useGames.getState().pinned
  if (remote) {
    if (remote.join() !== local.join()) {
      pinsSyncing = true
      useGames.setState({ pinned: remote })
      pinsSyncing = false
    }
  } else if (local.length) void supabase.rpc('game_pins_save', { p_games: local })
}

/** From now on a new best goes to the account as soon as it is set. */
export function keepBestsSynced(): void {
  if (started) return
  started = true
  useGames.subscribe((state, previous) => {
    if (state.pinned !== previous.pinned && !pinsSyncing && supabase) {
      void signedIn().then(async (yes) => {
        if (yes) await supabase?.rpc('game_pins_save', { p_games: state.pinned })
      })
    }
    if (syncing || state.best === previous.best) return
    for (const [key, score] of Object.entries(state.best) as Array<[string, number]>) {
      if (previous.best[key] !== score) void push(key, score)
    }
  })
  void syncBests()
  void syncPins()
  // Another device may have pinned something meanwhile.
  const again = () => {
    if (document.visibilityState === 'visible') void syncPins()
  }
  document.addEventListener('visibilitychange', again)
  window.addEventListener('focus', again)
}

export type GameReward = { xp: number; coins: number; best: boolean; first: boolean; all: boolean; tired: boolean }

/** What a finished game earned (worked out on the server), or null when it couldn't be asked. */
export async function gameReward(game: GameId, score: number, correct: number, ranked = true, variant = ''): Promise<GameReward | null> {
  if (!supabase || !(await signedIn())) return null
  const { data, error } = await supabase.rpc('game_reward', { p_game: game, p_score: score, p_correct: correct, p_ranked: ranked, p_variant: variant })
  return error ? null : (data as GameReward)
}
