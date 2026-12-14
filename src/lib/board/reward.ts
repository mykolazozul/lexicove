// Coins for beating a bot at a board game, worked out on the server (board_reward): 3/5/8 by the
// bot's level, a few a day. A guest earns none.
import { supabase } from '../supabase'
import type { BoardGame, Level } from './session'

export type BoardReward = { coins: number; reason: 'win' | 'limit' | 'soon' }

export async function boardReward(game: BoardGame, level: Level): Promise<BoardReward | null> {
  if (!supabase) return null
  const { data: auth } = await supabase.auth.getSession()
  if (!auth.session || auth.session.user.is_anonymous) return null
  const { data, error } = await supabase.rpc('board_reward', { p_game: game, p_level: level })
  return error ? null : (data as BoardReward)
}
