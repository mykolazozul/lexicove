// The words a player got wrong in the current game, so the result screen can offer a replay of
// just those. Games call missed() where they play their "wrong" sound; GameShell clears the list
// when a game starts and reads it when it ends.
import type { GameWord } from './games'

const misses = new Map<string, GameWord>()

export function clearMisses() {
  misses.clear()
}

export function missed(word: GameWord | undefined | null) {
  if (word) misses.set(word.id, word)
}

export function takeMisses(): GameWord[] {
  const list = [...misses.values()]
  misses.clear()
  return list
}
