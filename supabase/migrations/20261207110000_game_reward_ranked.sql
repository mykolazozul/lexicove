-- Games can be set up before they start (a longer time, a small crossword, hand-picked words).
-- Such a round still pays XP, but a record set that way wouldn't be fair: p_ranked false leaves
-- the bests alone.
do $$
declare def text;
begin
  def := pg_get_functiondef('public.game_reward(text, numeric, integer)'::regprocedure);
  def := replace(def, 'public.game_reward(p_game text, p_score numeric, p_correct integer)', 'public.game_reward(p_game text, p_score numeric, p_correct integer, p_ranked boolean DEFAULT true)');
  def := replace(def, 'if p_score > 0 and (previous is null', 'if p_ranked and p_score > 0 and (previous is null');
  if position('p_ranked and p_score' in def) = 0 then raise exception 'ranked patch did not apply'; end if;
  drop function public.game_reward(text, numeric, integer);
  execute def;
  revoke all on function public.game_reward(text, numeric, integer, boolean) from public, anon;
  grant execute on function public.game_reward(text, numeric, integer, boolean) to authenticated;
end $$;
