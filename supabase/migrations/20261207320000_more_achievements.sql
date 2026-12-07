-- Forty more achievements, and what share of the people here has each one (achievement_rates).
-- The game and duel ones are checked against the table now (any threshold works), like the rest.

insert into public.achievements (id, metric, threshold, reward, icon, rarity, hidden, sort) values
  ('correct_10', 'correct', 10, 10, '✅', 'common', false, 19),
  ('answers_500', 'answers', 500, 50, '⚡', 'common', false, 12),
  ('answers_10000', 'answers', 10000, 500, '🌠', 'legendary', false, 14),
  ('correct_10000', 'correct', 10000, 500, '💎', 'legendary', false, 23),
  ('learned_50', 'learned', 50, 50, '🌿', 'common', false, 30),
  ('learned_250', 'learned', 250, 150, '🌳', 'rare', false, 31),
  ('streak_14', 'streak', 14, 70, '🔥', 'rare', false, 41),
  ('streak_60', 'streak', 60, 250, '🏔️', 'epic', false, 42),
  ('goal_3', 'goal_days', 3, 15, '🎯', 'common', false, 50),
  ('goal_25', 'goal_days', 25, 100, '🗓️', 'rare', false, 51),
  ('goal_100', 'goal_days', 100, 400, '🏅', 'epic', false, 52),
  ('goal_365', 'goal_days', 365, 1500, '👑', 'legendary', false, 53),
  ('modes_3', 'modes', 3, 15, '🧭', 'common', false, 60),
  ('words_10', 'words', 10, 10, '✍️', 'common', false, 70),
  ('words_100', 'words', 100, 40, '📝', 'common', false, 70),
  ('words_1000', 'words', 1000, 200, '📚', 'epic', false, 71),
  ('words_2000', 'words', 2000, 500, '🏛️', 'legendary', false, 71),
  ('level_3', 'level', 3, 15, '🌱', 'common', false, 80),
  ('level_15', 'level', 15, 120, '🌟', 'rare', false, 81),
  ('level_20', 'level', 20, 160, '💫', 'epic', false, 82),
  ('level_35', 'level', 35, 300, '☄️', 'epic', false, 82),
  ('duel_win_3', 'duels', 3, 25, '⚔️', 'common', false, 100),
  ('duel_win_25', 'duels', 25, 120, '🗡️', 'rare', false, 101),
  ('duel_win_100', 'duels', 100, 500, '🛡️', 'legendary', false, 102),
  ('games_1', 'games_played', 1, 10, '🎮', 'common', false, 110),
  ('games_25', 'games_played', 25, 30, '🎮', 'common', false, 110),
  ('games_50', 'games_played', 50, 45, '🕹️', 'rare', false, 111),
  ('games_250', 'games_played', 250, 150, '🕹️', 'epic', false, 111),
  ('games_500', 'games_played', 500, 400, '👾', 'legendary', false, 111),
  ('games_6', 'games_variety', 6, 25, '🧩', 'common', false, 112),
  ('games_every', 'games_variety', 18, 120, '🌈', 'epic', false, 112),
  ('records_1', 'game_records', 1, 10, '🏆', 'common', false, 113),
  ('records_25', 'game_records', 25, 100, '🏆', 'epic', false, 113),
  ('records_50', 'game_records', 50, 300, '🏆', 'legendary', false, 113),
  ('room_win_3', 'room_wins', 3, 35, '🥇', 'rare', false, 114),
  ('room_win_25', 'room_wins', 25, 300, '👑', 'legendary', false, 115),
  ('coop_win_5', 'coop_wins', 5, 60, '🤝', 'rare', false, 117),
  ('coop_win_20', 'coop_wins', 20, 200, '🤝', 'epic', false, 117),
  ('verbs_master', 'verbs_best', 40, 150, '🔁', 'epic', false, 118),
  ('family_master', 'family_best', 25, 100, '🌳', 'rare', false, 119)
on conflict (id) do nothing;

-- Awards every achievement of the given metrics whose threshold a value reaches.
create or replace function private.award_by_metrics(p_user uuid, p_values jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  a public.achievements;
begin
  for a in
    select * from public.achievements x
    where p_values ? x.metric
      and (p_values ->> x.metric)::numeric >= x.threshold
      and not exists (select 1 from public.user_achievements u where u.user_id = p_user and u.achievement_id = x.id)
  loop
    perform private.duel_award(p_user, a.id);
  end loop;
end;
$$;

create or replace function private.game_check_achievements(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $function$
declare
  played integer;
  variety integer;
  records integer;
  wins integer;
  biggest integer;
  coop integer;
  verbs numeric;
  family numeric;
begin
  select count(*), count(distinct game), count(*) filter (where best) into played, variety, records
  from public.game_plays where user_id = p_user;
  select count(*) into wins from public.game_rooms where winner = p_user and status = 'done';
  select coalesce(max(n), 0) into biggest from (
    select count(*) filter (where x.state = 'joined' and x.finished_at is not null) as n
    from public.game_room_players me join public.game_room_players x on x.room = me.room
    join public.game_rooms r on r.id = me.room
    where me.user_id = p_user and me.finished_at is not null and r.status = 'done'
    group by me.room
  ) t;
  select count(*) into coop from public.game_rooms r
  join public.game_room_players me on me.room = r.id and me.user_id = p_user and me.finished_at is not null
  where r.status = 'done' and r.mode = 'coop' and r.coop_won;
  select coalesce(max(score), 0) into verbs from public.game_bests where user_id = p_user and game = 'verbs';
  select coalesce(max(score), 0) into family from public.game_bests where user_id = p_user and game = 'family';

  perform private.award_by_metrics(p_user, jsonb_build_object(
    'games_played', played, 'games_variety', variety, 'game_records', records, 'room_wins', wins,
    'room_players', biggest, 'coop_wins', coop, 'verbs_best', verbs, 'family_best', family));
end;
$function$;

create or replace function private.duel_check_achievements(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $function$
declare
  s public.duel_stats;
begin
  select * into s from public.duel_stats where user_id = p_user;
  if s.user_id is null then return; end if;
  perform private.award_by_metrics(p_user, jsonb_build_object('duels', s.wins, 'rating', s.best_rating));
end;
$function$;

-- What share of the people here has each achievement: everyone who has answered at least once,
-- staff hidden from the statistics left out. A whole percent, or one decimal under one percent.
create or replace function public.achievement_rates()
returns jsonb language sql stable security definer set search_path = '' as $$
  with people as (
    select p.id from public.profiles p
    where not coalesce(p.hidden_from_stats, false)
      and exists (select 1 from public.user_achievements u where u.user_id = p.id)
  ),
  total as (select greatest(count(*), 1)::numeric as n from people)
  select coalesce(jsonb_object_agg(a.id, round(100 * coalesce(c.n, 0) / total.n, case when coalesce(c.n, 0) * 100 < total.n then 1 else 0 end)), '{}')
  from public.achievements a
  cross join total
  left join (
    select u.achievement_id, count(*) as n from public.user_achievements u join people on people.id = u.user_id group by u.achievement_id
  ) c on c.achievement_id = a.id;
$$;
revoke all on function public.achievement_rates() from public, anon;
grant execute on function public.achievement_rates() to authenticated;

-- The new game and duel achievements for those who have already earned them.
do $$ declare u uuid; begin
  for u in select distinct user_id from public.game_plays loop perform private.game_check_achievements(u); end loop;
  for u in select user_id from public.duel_stats loop perform private.duel_check_achievements(u); end loop;
end $$;
