-- Board games with friends: chess, draughts and dominoes (src/pages/BoardMatchPage.tsx).
-- A match has seats ("slots"): friends' ids or 'bot'. The game itself runs in the players'
-- browsers; the server keeps the state, checks that whoever moves holds the seat whose turn it
-- is (a bot's moves come from the host), that nobody moves on an old state (version), and keeps
-- the clock's deadline so a player who runs out of time can be called. No coins ride on these
-- games, so there's nothing to win by cheating a friend.

create table if not exists public.board_matches (
  id uuid primary key default gen_random_uuid(),
  host uuid not null references auth.users (id) on delete cascade,
  game text not null check (game in ('chess', 'checkers', 'dominoes')),
  variant text not null,
  slots text[] not null,
  next integer not null default 0,
  state jsonb not null,
  status text not null default 'lobby' check (status in ('lobby', 'playing', 'done', 'cancelled')),
  result text check (result in ('over', 'resigned', 'timeout')),
  loser_slot integer,
  version integer not null default 0,
  deadline timestamptz,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  updated_at timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists board_matches_host_idx on public.board_matches (host, created_at desc);

create table if not exists public.board_players (
  match uuid not null references public.board_matches (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  slot integer not null,
  state text not null default 'invited' check (state in ('invited', 'joined', 'declined', 'left')),
  created_at timestamptz not null default now(),
  primary key (match, user_id)
);
create index if not exists board_players_user_idx on public.board_players (user_id, created_at desc);

alter table public.board_matches enable row level security;
alter table public.board_players enable row level security;

create or replace function private.in_board(p_match uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.board_players where match = p_match and user_id = (select auth.uid()));
$$;

drop policy if exists "players see matches" on public.board_matches;
create policy "players see matches" on public.board_matches for select to authenticated using (private.in_board(id));
drop policy if exists "players see players" on public.board_players;
create policy "players see players" on public.board_players for select to authenticated
  using (user_id = (select auth.uid()) or private.in_board(match));

do $$ begin
  alter publication supabase_realtime add table public.board_matches;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.board_players;
exception when duplicate_object then null; end $$;

create or replace function public.board_create(p_game text, p_variant text, p_slots text[], p_state jsonb, p_next integer)
returns uuid language plpgsql security definer set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
  match_id uuid;
  i integer;
  people text[];
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if not (
    (p_game = 'chess' and p_variant in ('classic', 'koth', 'threeCheck', 'antichess', 'pawns', 'odds'))
    or (p_game = 'checkers' and p_variant in ('ukrainian', 'english', 'international', 'giveaway'))
    or (p_game = 'dominoes' and p_variant in ('draw', 'block', 'fives'))
  ) then
    raise exception 'bad_game';
  end if;
  if coalesce(array_length(p_slots, 1), 0) not between 2 and 4 then raise exception 'bad_players'; end if;
  if p_next is null or p_next < 0 or p_next >= array_length(p_slots, 1) then raise exception 'bad_players'; end if;
  if jsonb_typeof(p_state) <> 'object' or length(p_state::text) > 200000 then raise exception 'bad_state'; end if;
  select array_agg(s) into people from unnest(p_slots) s where s <> 'bot';
  if not (uid::text = any (people)) then raise exception 'bad_players'; end if;
  if (select count(distinct s) from unnest(people) s) <> array_length(people, 1) or array_length(people, 1) < 2 then raise exception 'bad_players'; end if;
  if (select count(*) from public.board_matches where host = uid and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'too_fast';
  end if;
  for i in 1 .. array_length(p_slots, 1) loop
    continue when p_slots[i] = 'bot' or p_slots[i] = uid::text;
    if p_slots[i] !~ '^[0-9a-f-]{36}$' then raise exception 'bad_players'; end if;
    if not exists (
      select 1 from public.friendships f
      where f.status = 'accepted'
        and least(f.requester, f.addressee) = least(uid, p_slots[i]::uuid)
        and greatest(f.requester, f.addressee) = greatest(uid, p_slots[i]::uuid)
    ) then
      raise exception 'not_friends';
    end if;
  end loop;

  insert into public.board_matches (host, game, variant, slots, next, state) values (uid, p_game, p_variant, p_slots, p_next, p_state) returning id into match_id;
  for i in 1 .. array_length(p_slots, 1) loop
    continue when p_slots[i] = 'bot';
    insert into public.board_players (match, user_id, slot, state)
    values (match_id, p_slots[i]::uuid, i - 1, case when p_slots[i] = uid::text then 'joined' else 'invited' end);
  end loop;
  return match_id;
end;
$function$;

-- Joining starts the match once everyone is in; a "no" calls it off.
create or replace function public.board_respond(p_match uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = '' as $function$
begin
  update public.board_players p set state = case when p_accept then 'joined' else 'declined' end
  from public.board_matches m
  where p.match = p_match and p.user_id = (select auth.uid()) and p.state = 'invited'
    and m.id = p.match and m.status = 'lobby' and m.created_at > now() - interval '15 minutes';
  if not found then raise exception 'match_gone'; end if;
  if not p_accept then
    update public.board_matches set status = 'cancelled', finished_at = now(), updated_at = now() where id = p_match;
  elsif not exists (select 1 from public.board_players where match = p_match and state <> 'joined') then
    update public.board_matches set status = 'playing', started_at = now(), updated_at = now() where id = p_match and status = 'lobby';
  end if;
end;
$function$;

create or replace function public.board_move(p_match uuid, p_version integer, p_state jsonb, p_next integer, p_over boolean, p_left_ms integer)
returns integer language plpgsql security definer set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
  m public.board_matches;
  seat text;
begin
  select * into m from public.board_matches where id = p_match for update;
  if m.id is null or m.status <> 'playing' then raise exception 'match_gone'; end if;
  if m.version <> p_version then raise exception 'stale'; end if;
  seat := m.slots[m.next + 1];
  if not (seat = uid::text or (seat = 'bot' and m.host = uid)) then raise exception 'not_your_turn'; end if;
  if p_next is null or p_next < 0 or p_next >= array_length(m.slots, 1) then raise exception 'bad_state'; end if;
  if jsonb_typeof(p_state) <> 'object' or length(p_state::text) > 200000 then raise exception 'bad_state'; end if;
  update public.board_matches set
    state = p_state, next = p_next, version = version + 1, updated_at = now(),
    deadline = case when p_left_ms is null or p_over then null else now() + make_interval(secs => greatest(p_left_ms, 0) / 1000.0) end,
    status = case when p_over then 'done' else status end,
    result = case when p_over then 'over' else result end,
    finished_at = case when p_over then now() else finished_at end
  where id = p_match;
  return m.version + 1;
end;
$function$;

create or replace function public.board_resign(p_match uuid)
returns void language plpgsql security definer set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
  m public.board_matches;
  my_slot integer;
begin
  select * into m from public.board_matches where id = p_match for update;
  if m.id is null then return; end if;
  select slot into my_slot from public.board_players where match = p_match and user_id = uid and state = 'joined';
  if my_slot is null then return; end if;
  if m.status = 'lobby' then
    update public.board_matches set status = 'cancelled', finished_at = now(), updated_at = now() where id = p_match;
  elsif m.status = 'playing' then
    update public.board_matches set status = 'done', result = 'resigned', loser_slot = my_slot, finished_at = now(), updated_at = now(), version = version + 1 where id = p_match;
  end if;
  update public.board_players set state = 'left' where match = p_match and user_id = uid and m.status = 'lobby';
end;
$function$;

-- Anyone in the match may call it once the player to move has run out of time.
create or replace function public.board_flag(p_match uuid)
returns boolean language plpgsql security definer set search_path = '' as $function$
begin
  if not private.in_board(p_match) then return false; end if;
  update public.board_matches set status = 'done', result = 'timeout', loser_slot = next, finished_at = now(), updated_at = now(), version = version + 1
  where id = p_match and status = 'playing' and deadline is not null and deadline < now();
  return found;
end;
$function$;

create or replace function public.board_state(p_match uuid)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare
  m public.board_matches;
begin
  if not private.in_board(p_match) then return null; end if;
  select * into m from public.board_matches where id = p_match;
  -- An invite nobody answered in time is over.
  if m.status = 'lobby' and m.created_at < now() - interval '15 minutes' then
    update public.board_matches set status = 'cancelled', finished_at = now() where id = p_match returning * into m;
  end if;
  return jsonb_build_object(
    'id', m.id, 'host', m.host, 'game', m.game, 'variant', m.variant, 'slots', m.slots, 'next', m.next, 'state', m.state,
    'status', m.status, 'result', m.result, 'loser_slot', m.loser_slot, 'version', m.version, 'deadline', m.deadline,
    'created_at', m.created_at, 'now', now(), 'me', (select auth.uid()),
    'players', (
      select coalesce(jsonb_agg(jsonb_build_object('user', private.public_card(p.user_id), 'slot', p.slot, 'state', p.state) order by p.slot), '[]')
      from public.board_players p where p.match = p_match
    )
  );
end;
$function$;

create or replace function public.board_invites()
returns jsonb language sql stable security definer set search_path = '' as $function$
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'game', m.game, 'variant', m.variant, 'host', private.public_card(m.host), 'created_at', m.created_at) order by m.created_at desc), '[]')
  from public.board_players p join public.board_matches m on m.id = p.match
  where p.user_id = (select auth.uid()) and p.state = 'invited' and m.status = 'lobby' and m.created_at > now() - interval '15 minutes';
$function$;

-- My matches still going (or waiting for friends), newest first.
create or replace function public.board_mine()
returns jsonb language sql stable security definer set search_path = '' as $function$
  select coalesce(jsonb_agg(x order by x->>'updated_at' desc), '[]') from (
    select jsonb_build_object('id', m.id, 'game', m.game, 'variant', m.variant, 'status', m.status, 'updated_at', m.updated_at,
      'my_turn', m.status = 'playing' and (m.slots[m.next + 1] = (select auth.uid())::text or (m.slots[m.next + 1] = 'bot' and m.host = (select auth.uid()))),
      'others', (select coalesce(jsonb_agg(private.public_card(o.user_id)), '[]') from public.board_players o where o.match = m.id and o.user_id <> (select auth.uid()))) as x
    from public.board_players p join public.board_matches m on m.id = p.match
    where p.user_id = (select auth.uid()) and p.state = 'joined' and m.status in ('lobby', 'playing') and m.updated_at > now() - interval '7 days'
    order by m.updated_at desc limit 20
  ) t;
$function$;

do $$
declare f text;
begin
  foreach f in array array['board_create(text, text, text[], jsonb, integer)', 'board_respond(uuid, boolean)',
    'board_move(uuid, integer, jsonb, integer, boolean, integer)', 'board_resign(uuid)', 'board_flag(uuid)',
    'board_state(uuid)', 'board_invites()', 'board_mine()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
