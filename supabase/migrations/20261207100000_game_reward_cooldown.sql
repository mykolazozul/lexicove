-- A game finished in 12 seconds (Memory, a quick Wordle) got no XP: plays less than 15 seconds
-- apart were taken for farming. A real round takes longer than 4 seconds, so that is the gap now.
do $$
declare def text;
begin
  def := pg_get_functiondef('public.game_reward(text, numeric, integer)'::regprocedure);
  def := replace(def, $q$last_play > now() - interval '15 seconds'$q$, $q$last_play > now() - interval '4 seconds'$q$);
  if position($q$interval '4 seconds'$q$ in def) = 0 then raise exception 'cooldown patch did not apply'; end if;
  execute def;
end $$;
