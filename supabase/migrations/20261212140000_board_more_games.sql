-- More board games with friends: noughts and crosses, backgammon and sea battle.
-- Noughts and crosses and backgammon go through board_move like the others. Sea battle can't:
-- each fleet must stay hidden from the other player. So a fleet is kept in board_secrets, which
-- only its owner can read, and every shot goes through sea_fire, which looks at the other fleet
-- on the server and writes only the result into the shared state.

-- The games and their rule sets.
create or replace function private.board_variant_ok(p_game text, p_variant text)
returns boolean language sql immutable set search_path = '' as $$
  select (p_game = 'chess' and p_variant in ('classic', 'koth', 'threeCheck', 'antichess', 'pawns', 'odds'))
    or (p_game = 'checkers' and p_variant in ('ukrainian', 'english', 'international', 'giveaway'))
    or (p_game = 'dominoes' and p_variant in ('draw', 'block', 'fives'))
    or (p_game = 'tictactoe' and p_variant in ('ttt3', 'ttt4', 'gomoku10', 'gomoku15', 'gomoku19', 'ultimate'))
    or (p_game = 'backgammon' and p_variant in ('short', 'long'))
    or (p_game = 'battleship' and p_variant in ('fleet', 'fleetSmall', 'fleetBonus'));
$$;

alter table public.board_matches drop constraint if exists board_matches_game_check;
alter table public.board_matches add constraint board_matches_game_check check (game in ('chess', 'checkers', 'dominoes', 'tictactoe', 'backgammon', 'battleship'));

create or replace function public.board_create(p_game text, p_variant text, p_slots text[], p_state jsonb, p_next integer)
returns uuid language plpgsql security definer set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
  match_id uuid;
  i integer;
  people text[];
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if not private.board_variant_ok(p_game, p_variant) then raise exception 'bad_game'; end if;
  if coalesce(array_length(p_slots, 1), 0) not between 2 and 4 then raise exception 'bad_players'; end if;
  if p_next is null or p_next < 0 or p_next >= array_length(p_slots, 1) then raise exception 'bad_players'; end if;
  if jsonb_typeof(p_state) <> 'object' or length(p_state::text) > 200000 then raise exception 'bad_state'; end if;
  -- A sea battle starts with no fleet in the shared state: each comes in through sea_place.
  if p_game = 'battleship' and (p_state #> '{g,fleets}') is distinct from '[null, null]'::jsonb then raise exception 'bad_state'; end if;
  select array_agg(s) into people from unnest(p_slots) s where s <> 'bot';
  if not (uid::text = any (people)) then raise exception 'bad_players'; end if;
  if (select count(distinct s) from unnest(people) s) <> array_length(people, 1) or array_length(people, 1) < 2 then raise exception 'bad_players'; end if;
  if p_game = 'battleship' and array_length(people, 1) <> array_length(p_slots, 1) then raise exception 'bad_players'; end if;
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

-- Sea battle never moves through board_move (it would carry the fleets).
create or replace function public.board_move(p_match uuid, p_version integer, p_state jsonb, p_next integer, p_over boolean, p_left_ms integer)
returns integer language plpgsql security definer set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
  m public.board_matches;
  seat text;
begin
  select * into m from public.board_matches where id = p_match for update;
  if m.id is null or m.status <> 'playing' then raise exception 'match_gone'; end if;
  if m.game = 'battleship' then raise exception 'bad_state'; end if;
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

create table if not exists public.board_secrets (
  match uuid not null references public.board_matches (id) on delete cascade,
  slot integer not null,
  fleet jsonb not null,
  primary key (match, slot)
);
alter table public.board_secrets enable row level security;
drop policy if exists "own fleet only" on public.board_secrets;
create policy "own fleet only" on public.board_secrets for select to authenticated
  using (exists (select 1 from public.board_players p where p.match = board_secrets.match and p.slot = board_secrets.slot and p.user_id = (select auth.uid())));

-- The squares around a set of squares (corners too) on a size×size sea.
create or replace function private.sea_around(p_cells integer[], p_size integer)
returns integer[] language sql immutable set search_path = '' as $$
  select coalesce(array_agg(distinct n), '{}') from (
    select (c / p_size + dr) * p_size + (c % p_size + dc) as n, c / p_size + dr as r, c % p_size + dc as k
    from unnest(p_cells) c, generate_series(-1, 1) dr, generate_series(-1, 1) dc
  ) x where r between 0 and p_size - 1 and k between 0 and p_size - 1 and not (n = any (p_cells));
$$;

-- Whether a fleet is the rule set's: right ship sizes, straight, on the sea, no ships touching.
create or replace function private.sea_valid(p_variant text, p_fleet jsonb)
returns boolean language plpgsql immutable set search_path = '' as $function$
declare
  size integer := case when p_variant = 'fleetSmall' then 8 else 10 end;
  want integer[] := case when p_variant = 'fleetSmall' then array[1, 1, 1, 2, 2, 3] else array[1, 1, 1, 1, 2, 2, 2, 3, 3, 4] end;
  lengths integer[] := '{}';
  ship jsonb;
  cells integer[];
  taken integer[] := '{}';
  i integer;
  across boolean;
begin
  if jsonb_typeof(p_fleet) <> 'array' or jsonb_array_length(p_fleet) <> array_length(want, 1) then return false; end if;
  for ship in select * from jsonb_array_elements(p_fleet) loop
    if jsonb_typeof(ship) <> 'array' or jsonb_array_length(ship) < 1 or jsonb_array_length(ship) > 4 then return false; end if;
    if exists (select 1 from jsonb_array_elements(ship) e where jsonb_typeof(e) <> 'number') then return false; end if;
    select array_agg(e::integer order by e::integer) into cells from jsonb_array_elements_text(ship) e;
    if cells[1] < 0 or cells[array_length(cells, 1)] >= size * size then return false; end if;
    across := array_length(cells, 1) = 1 or cells[2] - cells[1] = 1;
    for i in 2 .. coalesce(array_length(cells, 1), 1) loop
      if across and (cells[i] - cells[i - 1] <> 1 or cells[i] / size <> cells[1] / size) then return false; end if;
      if not across and cells[i] - cells[i - 1] <> size then return false; end if;
    end loop;
    if cells && taken or private.sea_around(cells, size) && taken then return false; end if;
    taken := taken || cells;
    lengths := lengths || array_length(cells, 1);
  end loop;
  return (select array_agg(l order by l) from unnest(lengths) l) = want;
end;
$function$;

create or replace function public.sea_place(p_match uuid, p_fleet jsonb)
returns void language plpgsql security definer set search_path = '' as $function$
declare
  m public.board_matches;
  my_slot integer;
  my_side integer;
  g jsonb;
begin
  select * into m from public.board_matches where id = p_match for update;
  if m.id is null or m.status <> 'playing' or m.game <> 'battleship' then raise exception 'match_gone'; end if;
  select slot into my_slot from public.board_players where match = p_match and user_id = (select auth.uid()) and state = 'joined';
  if my_slot is null then raise exception 'not_your_turn'; end if;
  my_side := case when (m.state #> '{sides,0}') @> to_jsonb(my_slot) then 0 else 1 end;
  g := m.state -> 'g';
  if g ->> 'phase' <> 'place' or (g #>> array['placed', my_side::text])::boolean then raise exception 'bad_state'; end if;
  if not private.sea_valid(m.variant, p_fleet) then raise exception 'bad_state'; end if;
  insert into public.board_secrets (match, slot, fleet) values (p_match, my_slot, p_fleet);
  g := jsonb_set(g, array['placed', my_side::text], 'true');
  if (g #>> '{placed,0}')::boolean and (g #>> '{placed,1}')::boolean then g := jsonb_set(g, '{phase}', '"fire"'); end if;
  update public.board_matches set state = jsonb_set(state, '{g}', g), version = version + 1, updated_at = now(),
    next = ((state #>> array['sides', (g ->> 'turn'), '0'])::integer)
  where id = p_match;
end;
$function$;

-- A shot, a radar sweep or the double shot. The result goes into the shared state.
create or replace function public.sea_fire(p_match uuid, p_kind text, p_cell integer)
returns text language plpgsql security definer set search_path = '' as $function$
declare
  m public.board_matches;
  my_slot integer;
  my_side integer;
  enemy integer;
  g jsonb;
  s jsonb;
  size integer;
  fleet jsonb;
  all_cells integer[];
  ship jsonb;
  ship_cells integer[];
  result text := 'm';
  c integer;
  area integer[];
  extra integer;
  over boolean := false;
begin
  select * into m from public.board_matches where id = p_match for update;
  if m.id is null or m.status <> 'playing' or m.game <> 'battleship' then raise exception 'match_gone'; end if;
  select slot into my_slot from public.board_players where match = p_match and user_id = (select auth.uid()) and state = 'joined';
  if my_slot is null then raise exception 'not_your_turn'; end if;
  my_side := case when (m.state #> '{sides,0}') @> to_jsonb(my_slot) then 0 else 1 end;
  s := m.state;
  g := s -> 'g';
  size := (g ->> 'size')::integer;
  enemy := 1 - my_side;
  if g ->> 'phase' <> 'fire' or g ->> 'winner' is not null or (g ->> 'turn')::integer <> my_side then raise exception 'not_your_turn'; end if;
  select b.fleet into fleet from public.board_secrets b
  where b.match = p_match and b.slot = (s #>> array['sides', enemy::text, '0'])::integer;
  if fleet is null then raise exception 'bad_state'; end if;
  select array_agg(e::integer) into all_cells from jsonb_array_elements(fleet) sh, jsonb_array_elements_text(sh) e;
  extra := coalesce((g ->> 'extra')::integer, 0);

  if p_kind = 'double' then
    if (g #>> array['bonus', my_side::text, 'double'])::integer < 1 or extra > 0 then raise exception 'bad_state'; end if;
    g := jsonb_set(g, array['bonus', my_side::text, 'double'], to_jsonb((g #>> array['bonus', my_side::text, 'double'])::integer - 1));
    g := jsonb_set(g, '{extra}', '1');
    result := 'double';
  elsif p_kind = 'radar' then
    if p_cell is null or p_cell < 0 or p_cell >= size * size then raise exception 'bad_state'; end if;
    if (g #>> array['bonus', my_side::text, 'radar'])::integer < 1 then raise exception 'bad_state'; end if;
    area := array[p_cell] || private.sea_around(array[p_cell], size);
    g := jsonb_set(g, array['bonus', my_side::text, 'radar'], to_jsonb((g #>> array['bonus', my_side::text, 'radar'])::integer - 1));
    g := jsonb_set(g, array['scans', my_side::text], (g #> array['scans', my_side::text]) || jsonb_build_object('cell', p_cell, 'count', (select count(*) from unnest(all_cells) x where x = any (area))));
    g := jsonb_set(g, '{turn}', to_jsonb(enemy));
    g := jsonb_set(g, '{extra}', '0');
    g := jsonb_set(g, '{last}', jsonb_build_object('side', my_side, 'cell', p_cell, 'result', 'scan'));
    g := jsonb_set(g, '{moves}', to_jsonb((g ->> 'moves')::integer + 1));
    s := jsonb_set(s, '{turns}', to_jsonb((s ->> 'turns')::integer + 1));
    result := 'scan';
  elsif p_kind = 'fire' then
    if p_cell is null or p_cell < 0 or p_cell >= size * size then raise exception 'bad_state'; end if;
    if coalesce(g #>> array['shots', my_side::text, p_cell::text], '') <> '' then raise exception 'bad_state'; end if;
    select sh into ship from jsonb_array_elements(fleet) sh where sh @> to_jsonb(p_cell) limit 1;
    if ship is null then
      g := jsonb_set(g, array['shots', my_side::text, p_cell::text], '"m"');
    else
      g := jsonb_set(g, array['shots', my_side::text, p_cell::text], '"h"');
      result := 'h';
      select array_agg(e::integer) into ship_cells from jsonb_array_elements_text(ship) e;
      if not exists (select 1 from unnest(ship_cells) x where coalesce(g #>> array['shots', my_side::text, x::text], '') not in ('h', 's')) then
        result := 's';
        foreach c in array ship_cells loop
          g := jsonb_set(g, array['shots', my_side::text, c::text], '"s"');
        end loop;
        foreach c in array private.sea_around(ship_cells, size) loop
          if coalesce(g #>> array['shots', my_side::text, c::text], '') = '' then g := jsonb_set(g, array['shots', my_side::text, c::text], '"m"'); end if;
        end loop;
        g := jsonb_set(g, array['sunk', my_side::text], (g #> array['sunk', my_side::text]) || jsonb_build_array(ship));
      end if;
    end if;
    g := jsonb_set(g, '{last}', jsonb_build_object('side', my_side, 'cell', p_cell, 'result', result));
    g := jsonb_set(g, '{moves}', to_jsonb((g ->> 'moves')::integer + 1));
    if jsonb_array_length(g #> array['sunk', my_side::text]) = jsonb_array_length(fleet) then
      -- The whole fleet is down: both fleets are shown now.
      over := true;
      g := jsonb_set(g, '{winner}', to_jsonb(my_side));
      g := jsonb_set(g, '{extra}', '0');
      g := jsonb_set(g, '{fleets}', jsonb_build_array(
        (select b.fleet from public.board_secrets b where b.match = p_match and b.slot = (s #>> '{sides,0,0}')::integer),
        (select b.fleet from public.board_secrets b where b.match = p_match and b.slot = (s #>> '{sides,1,0}')::integer)));
      s := jsonb_set(s, '{end}', jsonb_build_object('winners', s #> array['sides', my_side::text], 'reason', 'fleetSunk'));
    elsif result = 'm' then
      if extra > 0 then g := jsonb_set(g, '{extra}', to_jsonb(extra - 1));
      else
        g := jsonb_set(g, '{turn}', to_jsonb(enemy));
        g := jsonb_set(g, '{extra}', '0');
        s := jsonb_set(s, '{turns}', to_jsonb((s ->> 'turns')::integer + 1));
      end if;
    end if;
  else
    raise exception 'bad_state';
  end if;

  s := jsonb_set(s, '{g}', g);
  update public.board_matches set state = s, version = version + 1, updated_at = now(),
    next = (s #>> array['sides', (g ->> 'turn'), '0'])::integer,
    status = case when over then 'done' else status end,
    result = case when over then 'over' else public.board_matches.result end,
    finished_at = case when over then now() else finished_at end
  where id = p_match;
  return result;
end;
$function$;

do $$
declare f text;
begin
  foreach f in array array['board_create(text, text, text[], jsonb, integer)', 'board_move(uuid, integer, jsonb, integer, boolean, integer)',
    'sea_place(uuid, jsonb)', 'sea_fire(uuid, text, integer)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
