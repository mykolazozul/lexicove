-- A best score is checked before it is kept (and before friends hear about it): a real game, a
-- score in range, and "better" decided by the game itself, not by what the app sends.
create or replace function public.game_best_save(p_game text, p_score numeric, p_lower boolean)
returns numeric language plpgsql security definer set search_path = '' as $function$
declare
  uid uuid := auth.uid();
  lower_better boolean;
  kept numeric;
begin
  if uid is null then
    raise exception 'unauthorized' using errcode = '42501';
  end if;
  if not (p_game = any (private.game_ids())) then raise exception 'bad_game'; end if;
  lower_better := private.game_lower(p_game);
  -- Points from 0 to 100,000; a game timed in seconds takes at least one.
  if p_score is null or p_score < 0 or p_score > 100000 or (lower_better and p_score < 1) then raise exception 'bad_score'; end if;
  insert into public.game_bests as b (user_id, game, score) values (uid, p_game, p_score)
  on conflict (user_id, game) do update
    set score = case when lower_better then least(b.score, excluded.score) else greatest(b.score, excluded.score) end,
        updated_at = now()
  returning score into kept;
  return kept;
end;
$function$;
