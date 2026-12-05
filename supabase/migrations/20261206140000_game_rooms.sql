-- Game rooms: any of the twelve games with up to three friends. The host picks the game and
-- the words; everyone who joins plays the same words at the same moment, and the scores fill a
-- live table. Best score wins (fewest seconds in the timed games); the winner gets 10 coins
-- when at least two people finished. Invites last ten minutes, a game at most fifteen.

create table if not exists public.game_rooms (
  id uuid primary key default gen_random_uuid(),
  host uuid not null references auth.users (id) on delete cascade,
  game text not null,
  words jsonb not null,
  status text not null default 'lobby' check (status in ('lobby', 'playing', 'done', 'cancelled')),
  winner uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);

create table if not exists public.game_room_players (
  room uuid not null references public.game_rooms (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  state text not null default 'invited' check (state in ('invited', 'joined', 'declined', 'left')),
  score numeric,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (room, user_id)
);
create index if not exists game_room_players_user_idx on public.game_room_players (user_id, created_at desc);

alter table public.game_rooms enable row level security;
alter table public.game_room_players enable row level security;

create or replace function private.in_room(p_room uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.game_room_players where room = p_room and user_id = (select auth.uid()));
$$;

drop policy if exists "members see rooms" on public.game_rooms;
create policy "members see rooms" on public.game_rooms for select to authenticated using (private.in_room(id));
drop policy if exists "members see players" on public.game_room_players;
create policy "members see players" on public.game_room_players for select to authenticated
  using (user_id = (select auth.uid()) or private.in_room(room));

do $$ begin
  alter publication supabase_realtime add table public.game_rooms;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.game_room_players;
exception when duplicate_object then null; end $$;

-- Ends a game when everyone who joined has a score, or when its time is up.
create or replace function private.game_room_settle(p_room uuid)
returns void language plpgsql security definer set search_path = '' as $function$
declare
  r public.game_rooms;
  waiting integer;
  done_count integer;
  best uuid;
begin
  select * into r from public.game_rooms where id = p_room for update;
  if r.id is null or r.status <> 'playing' then return; end if;
  select count(*) filter (where finished_at is null), count(*) filter (where finished_at is not null)
    into waiting, done_count
    from public.game_room_players where room = p_room and state = 'joined';
  if waiting > 0 and r.started_at > now() - interval '15 minutes' then return; end if;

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
end;
$function$;

create or replace function public.game_room_create(p_game text, p_words jsonb, p_friends uuid[])
returns uuid language plpgsql security definer set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
  room_id uuid;
  friend uuid;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if p_game not in ('pairs', 'speed', 'rain', 'balloons', 'wordle', 'crossword', 'search', 'anagrams', 'truefalse', 'memory', 'listen', 'context') then
    raise exception 'bad_game';
  end if;
  if jsonb_typeof(p_words) <> 'array' or jsonb_array_length(p_words) < 1 or jsonb_array_length(p_words) > 80 or length(p_words::text) > 60000 then
    raise exception 'bad_words';
  end if;
  if coalesce(array_length(p_friends, 1), 0) < 1 or array_length(p_friends, 1) > 3 then raise exception 'bad_players'; end if;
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

  insert into public.game_rooms (host, game, words) values (uid, p_game, p_words) returning id into room_id;
  insert into public.game_room_players (room, user_id, state) values (room_id, uid, 'joined');
  insert into public.game_room_players (room, user_id, state)
  select room_id, f, 'invited' from (select distinct unnest(p_friends) as f) x where f <> uid;
  return room_id;
end;
$function$;

create or replace function public.game_room_respond(p_room uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = '' as $function$
begin
  update public.game_room_players p set state = case when p_accept then 'joined' else 'declined' end
  from public.game_rooms r
  where p.room = p_room and p.user_id = (select auth.uid()) and p.state = 'invited'
    and r.id = p.room and r.status = 'lobby' and r.created_at > now() - interval '10 minutes';
  if not found then raise exception 'room_gone'; end if;
end;
$function$;

create or replace function public.game_room_start(p_room uuid)
returns void language plpgsql security definer set search_path = '' as $function$
begin
  if (select count(*) from public.game_room_players where room = p_room and state = 'joined') < 2 then
    raise exception 'need_players';
  end if;
  update public.game_rooms set status = 'playing', started_at = now()
  where id = p_room and host = (select auth.uid()) and status = 'lobby';
  if not found then raise exception 'forbidden'; end if;
  -- Whoever didn't answer in time stays out.
  update public.game_room_players set state = 'declined' where room = p_room and state = 'invited';
end;
$function$;

create or replace function public.game_room_finish(p_room uuid, p_score numeric)
returns void language plpgsql security definer set search_path = '' as $function$
begin
  if p_score is null or p_score < 0 or p_score > 100000 then raise exception 'bad_score'; end if;
  update public.game_room_players p set score = p_score, finished_at = now()
  from public.game_rooms r
  where p.room = p_room and p.user_id = (select auth.uid()) and p.state = 'joined' and p.finished_at is null
    and r.id = p.room and r.status = 'playing';
  perform private.game_room_settle(p_room);
end;
$function$;

create or replace function public.game_room_leave(p_room uuid)
returns void language plpgsql security definer set search_path = '' as $function$
declare
  r public.game_rooms;
begin
  select * into r from public.game_rooms where id = p_room;
  if r.id is null then return; end if;
  if r.status = 'lobby' and r.host = (select auth.uid()) then
    update public.game_rooms set status = 'cancelled', finished_at = now() where id = p_room;
    return;
  end if;
  update public.game_room_players set state = 'left'
  where room = p_room and user_id = (select auth.uid()) and state in ('joined', 'invited') and finished_at is null;
  perform private.game_room_settle(p_room);
end;
$function$;

-- Everything a room's page shows; also settles a game whose time ran out.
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
    'created_at', r.created_at, 'started_at', r.started_at, 'me', (select auth.uid()),
    'players', (
      select coalesce(jsonb_agg(jsonb_build_object('user', private.public_card(p.user_id), 'state', p.state, 'score', p.score, 'finished_at', p.finished_at) order by p.created_at, p.user_id), '[]')
      from public.game_room_players p where p.room = p_room
    )
  );
end;
$function$;

-- Rooms I'm invited to that are still open.
create or replace function public.game_room_invites()
returns jsonb language sql stable security definer set search_path = '' as $function$
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'game', r.game, 'host', private.public_card(r.host), 'created_at', r.created_at,
    'players', (select count(*) from public.game_room_players x where x.room = r.id and x.state in ('joined', 'invited'))) order by r.created_at desc), '[]')
  from public.game_room_players p join public.game_rooms r on r.id = p.room
  where p.user_id = (select auth.uid()) and p.state = 'invited' and r.status = 'lobby' and r.created_at > now() - interval '10 minutes';
$function$;

do $$
declare f text;
begin
  foreach f in array array['game_room_create(text, jsonb, uuid[])', 'game_room_respond(uuid, boolean)', 'game_room_start(uuid)',
    'game_room_finish(uuid, numeric)', 'game_room_leave(uuid)', 'game_room_state(uuid)', 'game_room_invites()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
