-- How far along the game, friends and duel achievements one is, for their progress bars on the
-- profile (the learning ones come from user_stats already). Counted the same way as when awarded.
create or replace function public.my_achievement_progress()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  out jsonb;
begin
  if uid is null then return null; end if;
  select jsonb_build_object(
    'games_played', count(*),
    'games_variety', count(distinct game),
    'game_records', count(*) filter (where best)
  ) into out from public.game_plays where user_id = uid;
  out := out || jsonb_build_object(
    'room_wins', (select count(*) from public.game_rooms where winner = uid and status = 'done'),
    'room_players', coalesce((
      select max(n) from (
        select count(*) filter (where x.state = 'joined' and x.finished_at is not null) as n
        from public.game_room_players me join public.game_room_players x on x.room = me.room
        join public.game_rooms r on r.id = me.room
        where me.user_id = uid and me.finished_at is not null and r.status = 'done'
        group by me.room
      ) t), 0),
    'coop_wins', (select count(*) from public.game_rooms r
      join public.game_room_players me on me.room = r.id and me.user_id = uid and me.finished_at is not null
      where r.status = 'done' and r.mode = 'coop' and r.coop_won),
    'verbs_best', coalesce((select max(score) from public.game_bests where user_id = uid and game = 'verbs'), 0),
    'family_best', coalesce((select max(score) from public.game_bests where user_id = uid and game = 'family'), 0),
    'duels', coalesce((select wins from public.duel_stats where user_id = uid), 0),
    'rating', coalesce((select best_rating from public.duel_stats where user_id = uid), 0)
  );
  return out;
end;
$$;
revoke all on function public.my_achievement_progress() from public, anon;
grant execute on function public.my_achievement_progress() to authenticated;
