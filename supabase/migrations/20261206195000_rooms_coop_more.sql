-- Rooms grow: up to six players, more friends can be called in from the lobby, and a room can be
-- co-op (everyone's score goes to one goal; reaching it pays each player 10 coins) instead of
-- versus. Three new games join the lists: gaps, translate, sentence.

alter table public.game_rooms add column if not exists mode text not null default 'versus' check (mode in ('versus', 'coop'));
alter table public.game_rooms add column if not exists coop_goal numeric;
alter table public.game_rooms add column if not exists coop_score numeric;
alter table public.game_rooms add column if not exists coop_won boolean;

create or replace function private.game_ids()
returns text[] language sql immutable set search_path = '' as $$
  select array['pairs', 'speed', 'rain', 'balloons', 'wordle', 'crossword', 'search', 'anagrams', 'truefalse', 'memory', 'listen', 'context', 'gaps', 'translate', 'sentence'];
$$;

-- What one player is expected to bring to a co-op goal: points, or for the timed games seconds.
create or replace function private.coop_share(p_game text)
returns numeric language sql immutable set search_path = '' as $$
  select case p_game
    when 'speed' then 12 when 'rain' then 10 when 'balloons' then 5 when 'wordle' then 1 when 'anagrams' then 6
    when 'truefalse' then 15 when 'listen' then 8 when 'context' then 6 when 'gaps' then 8 when 'translate' then 10
    when 'sentence' then 4 when 'pairs' then 60 when 'crossword' then 300 when 'search' then 240 when 'memory' then 90
    else 5 end;
$$;

drop function if exists public.game_room_create(text, jsonb, uuid[]);
create or replace function public.game_room_create(p_game text, p_words jsonb, p_friends uuid[], p_mode text default 'versus')
returns uuid language plpgsql security definer set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
  room_id uuid;
  friend uuid;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if not (p_game = any (private.game_ids())) then raise exception 'bad_game'; end if;
  if p_mode not in ('versus', 'coop') then raise exception 'bad_mode'; end if;
  if jsonb_typeof(p_words) <> 'array' or jsonb_array_length(p_words) < 1 or jsonb_array_length(p_words) > 80 or length(p_words::text) > 60000 then
    raise exception 'bad_words';
  end if;
  if coalesce(array_length(p_friends, 1), 0) < 1 or array_length(p_friends, 1) > 5 then raise exception 'bad_players'; end if;
  if (select count(*) from public.game_rooms where host = uid and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'too_fast';
  end if;
  foreach friend in array p_friends loop
    if not exists (
      select 1 from public.friendships f
      where f.status = 'accepted' and least(f.requester, f.addressee) = least(uid, friend) and greatest(f.requester, f.addressee) = greatest(uid, friend)
    ) then
      raise exception 'not_friends';
    end if;
  end loop;

  insert into public.game_rooms (host, game, words, mode) values (uid, p_game, p_words, p_mode) returning id into room_id;
  insert into public.game_room_players (room, user_id, state) values (room_id, uid, 'joined');
  insert into public.game_room_players (room, user_id, state)
  select room_id, f, 'invited' from (select distinct unnest(p_friends) as f) x where f <> uid;
  return room_id;
end;
$function$;

-- The host calls more friends in while the room is still in the lobby (six players at most).
create or replace function public.game_room_invite(p_room uuid, p_friends uuid[])
returns void language plpgsql security definer set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
  friend uuid;
begin
  if not exists (select 1 from public.game_rooms where id = p_room and host = uid and status = 'lobby') then
    raise exception 'forbidden';
  end if;
  if coalesce(array_length(p_friends, 1), 0) < 1 then return; end if;
  foreach friend in array p_friends loop
    if not exists (
      select 1 from public.friendships f
      where f.status = 'accepted' and least(f.requester, f.addressee) = least(uid, friend) and greatest(f.requester, f.addressee) = greatest(uid, friend)
    ) then
      raise exception 'not_friends';
    end if;
  end loop;
  -- Someone who declined or left can be asked again.
  insert into public.game_room_players (room, user_id, state)
  select p_room, f, 'invited' from (select distinct unnest(p_friends) as f) x where f <> uid
  on conflict (room, user_id) do update set state = 'invited', created_at = now()
    where public.game_room_players.state in ('declined', 'left');
  if (select count(*) from public.game_room_players where room = p_room and state in ('joined', 'invited')) > 6 then
    raise exception 'bad_players';
  end if;
end;
$function$;

create or replace function private.game_room_settle(p_room uuid)
returns void language plpgsql security definer set search_path = '' as $function$
declare
  r public.game_rooms;
  waiting integer;
  done_count integer;
  best uuid;
  team numeric;
  goal numeric;
  won boolean;
  p record;
begin
  select * into r from public.game_rooms where id = p_room for update;
  if r.id is null or r.status <> 'playing' then return; end if;
  select count(*) filter (where finished_at is null), count(*) filter (where finished_at is not null)
    into waiting, done_count
    from public.game_room_players where room = p_room and state = 'joined';
  if waiting > 0 and r.started_at > now() - interval '15 minutes' then return; end if;

  if r.mode = 'coop' then
    -- Points add up to the goal; in the timed games the team's average time has to beat it.
    goal := private.coop_share(r.game) * case when private.game_lower(r.game) then 1 else greatest(done_count, 1) end;
    if private.game_lower(r.game) then
      select avg(score) into team from public.game_room_players where room = p_room and state = 'joined' and score is not null;
      won := done_count >= 2 and team is not null and team <= goal;
    else
      select coalesce(sum(score), 0) into team from public.game_room_players where room = p_room and state = 'joined' and score is not null;
      won := done_count >= 2 and team >= goal;
    end if;
    update public.game_rooms set status = 'done', finished_at = now(), coop_goal = goal, coop_score = team, coop_won = won where id = p_room;
    if won then
      for p in select user_id from public.game_room_players where room = p_room and state = 'joined' and finished_at is not null loop
        update public.profiles set coins = coins + 10 where id = p.user_id;
        insert into public.coin_ledger (user_id, amount, reason) values (p.user_id, 10, 'room_coop:' || r.game);
      end loop;
    end if;
  else
    select user_id into best from public.game_room_players
    where room = p_room and state = 'joined' and score is not null
    order by case when private.game_lower(r.game) then score end asc nulls last,
             case when not private.game_lower(r.game) then score end desc nulls last,
             finished_at asc
    limit 1;
    update public.game_rooms set status = 'done', finished_at = now(), winner = case when done_count >= 2 then best end where id = p_room;
    if done_count >= 2 and best is not null then
      update public.profiles set coins = coins + 10 where id = best;
      insert into public.coin_ledger (user_id, amount, reason) values (best, 10, 'room_win:' || r.game);
    end if;
  end if;

  for p in select user_id from public.game_room_players where room = p_room and finished_at is not null loop
    perform private.game_check_achievements(p.user_id);
  end loop;
end;
$function$;

create or replace function public.game_room_state(p_room uuid)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare
  r public.game_rooms;
begin
  if not private.in_room(p_room) then return null; end if;
  perform private.game_room_settle(p_room);
  select * into r from public.game_rooms where id = p_room;
  return jsonb_build_object(
    'id', r.id, 'host', r.host, 'game', r.game, 'words', r.words, 'status', r.status, 'winner', r.winner,
    'mode', r.mode, 'coop_goal', coalesce(r.coop_goal, private.coop_share(r.game)), 'coop_score', r.coop_score, 'coop_won', r.coop_won,
    'created_at', r.created_at, 'started_at', r.started_at, 'me', (select auth.uid()),
    'players', (
      select coalesce(jsonb_agg(jsonb_build_object('user', private.public_card(p.user_id), 'state', p.state, 'score', p.score, 'finished_at', p.finished_at) order by p.created_at, p.user_id), '[]')
      from public.game_room_players p where p.room = p_room
    )
  );
end;
$function$;

do $$
declare f text;
begin
  foreach f in array array['game_room_create(text, jsonb, uuid[], text)', 'game_room_invite(uuid, uuid[])'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
