-- Achievements for the games and for playing together, checked after each game and each room.

insert into public.achievements (id, metric, threshold, reward, icon, rarity, hidden, sort) values
  ('games_10', 'games_played', 10, 15, '🎮', 'common', false, 110),
  ('games_100', 'games_played', 100, 60, '🕹️', 'rare', false, 111),
  ('games_all', 'games_variety', 12, 40, '🧭', 'rare', false, 112),
  ('records_10', 'game_records', 10, 40, '🏆', 'rare', false, 113),
  ('room_win_1', 'room_wins', 1, 20, '🥇', 'common', false, 114),
  ('room_win_10', 'room_wins', 10, 80, '👑', 'epic', false, 115),
  ('room_full', 'room_players', 4, 25, '🎉', 'rare', false, 116),
  ('coop_win', 'coop_wins', 1, 30, '🤝', 'rare', false, 117)
on conflict (id) do nothing;

create or replace function private.game_check_achievements(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $function$
declare
  played integer;
  variety integer;
  records integer;
  wins integer;
  biggest integer;
  coop integer;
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

  if played >= 10 then perform private.duel_award(p_user, 'games_10'); end if;
  if played >= 100 then perform private.duel_award(p_user, 'games_100'); end if;
  if variety >= 12 then perform private.duel_award(p_user, 'games_all'); end if;
  if records >= 10 then perform private.duel_award(p_user, 'records_10'); end if;
  if wins >= 1 then perform private.duel_award(p_user, 'room_win_1'); end if;
  if wins >= 10 then perform private.duel_award(p_user, 'room_win_10'); end if;
  if biggest >= 4 then perform private.duel_award(p_user, 'room_full'); end if;
  if coop >= 1 then perform private.duel_award(p_user, 'coop_win'); end if;
end;
$function$;

-- Games pay for the new ones too, and check the achievements after each game.
do $$
declare def text;
begin
  def := pg_get_functiondef('public.game_reward(text, numeric, integer)'::regprocedure);
  def := replace(def, $q$if p_game not in ('pairs', 'speed', 'rain', 'balloons', 'wordle', 'crossword', 'search', 'anagrams', 'truefalse', 'memory', 'listen', 'context') then$q$, $q$if not (p_game = any (private.game_ids())) then$q$);
  def := replace(def, $q$  if xp_gain > 0 then perform private.league_add_xp(uid, xp_gain); end if;$q$, $q$  if xp_gain > 0 then perform private.league_add_xp(uid, xp_gain); end if;
  perform private.game_check_achievements(uid);$q$);
  def := replace(def, $q$= 12$q$, $q$>= 12$q$);
  execute def;
end $$;
