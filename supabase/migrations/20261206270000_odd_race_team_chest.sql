-- Three additions:
-- 1. "Odd one out" becomes a known game id (scores, rewards, rooms).
-- 2. Race rooms: friends see the same word at the same moment and the first right answer takes
--    the point. The server owns the questions' order and who was first.
-- 3. The team chest: you and your friends add up XP over a week; the week after, each of you
--    opens a chest whose tier depends on that total.

-- ---------- 1. Odd one out ----------

create or replace function private.game_ids()
returns text[] language sql immutable set search_path = '' as $$
  select array['pairs', 'speed', 'rain', 'balloons', 'wordle', 'crossword', 'search', 'anagrams', 'truefalse', 'memory', 'listen', 'context', 'gaps', 'translate', 'sentence', 'odd'];
$$;

create or replace function private.coop_share(p_game text)
returns numeric language sql immutable set search_path = '' as $$
  select case p_game
    when 'speed' then 12 when 'rain' then 10 when 'balloons' then 5 when 'wordle' then 1 when 'anagrams' then 6
    when 'truefalse' then 15 when 'listen' then 8 when 'context' then 6 when 'gaps' then 8 when 'translate' then 10
    when 'sentence' then 4 when 'odd' then 10 when 'pairs' then 60 when 'crossword' then 300 when 'search' then 240 when 'memory' then 90
    else 5 end;
$$;

-- ---------- 2. Race rooms ----------

alter table public.game_rooms drop constraint if exists game_rooms_mode_check;
alter table public.game_rooms add constraint game_rooms_mode_check check (mode in ('versus', 'coop', 'race'));

do $$
declare def text;
begin
  def := pg_get_functiondef('public.game_room_create(text, jsonb, uuid[], text)'::regprocedure);
  def := replace(def, $q$if p_mode not in ('versus', 'coop') then$q$, $q$if p_mode not in ('versus', 'coop', 'race') then$q$);
  execute def;
end $$;

-- One row per question of a race: when it opened, who answered it first, who got it wrong.
create table if not exists public.game_room_race (
  room uuid not null references public.game_rooms (id) on delete cascade,
  q integer not null check (q >= 0 and q < 50),
  opens_at timestamptz not null,
  closed_at timestamptz,
  winner uuid references auth.users (id) on delete set null,
  wrong uuid[] not null default '{}',
  primary key (room, q)
);
alter table public.game_room_race enable row level security;
drop policy if exists "members see the race" on public.game_room_race;
create policy "members see the race" on public.game_room_race for select to authenticated using (private.in_room(room));
do $$ begin
  alter publication supabase_realtime add table public.game_room_race;
exception when duplicate_object then null; end $$;

create or replace function private.race_length(p_room uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select least(10, jsonb_array_length(words)) from public.game_rooms where id = p_room;
$$;

-- The first question opens three seconds after the host starts a race.
create or replace function private.race_on_start()
returns trigger language plpgsql security definer set search_path = '' as $function$
begin
  if new.mode = 'race' and new.status = 'playing' and old.status = 'lobby' then
    insert into public.game_room_race (room, q, opens_at) values (new.id, 0, now() + interval '3 seconds')
    on conflict do nothing;
  end if;
  return new;
end;
$function$;
drop trigger if exists race_on_start on public.game_rooms;
create trigger race_on_start after update of status on public.game_rooms
  for each row execute function private.race_on_start();

-- Closes question q and opens the next one, or ends the race: points are the questions won.
create or replace function private.race_next(p_room uuid, p_q integer)
returns void language plpgsql security definer set search_path = '' as $function$
begin
  update public.game_room_race set closed_at = now() where room = p_room and q = p_q and closed_at is null;
  if p_q + 1 < private.race_length(p_room) then
    insert into public.game_room_race (room, q, opens_at) values (p_room, p_q + 1, now() + interval '1.5 seconds')
    on conflict do nothing;
  else
    update public.game_room_players p
    set score = (select count(*) from public.game_room_race r where r.room = p_room and r.winner = p.user_id),
        finished_at = now()
    where p.room = p_room and p.state = 'joined';
    perform private.game_room_settle(p_room);
  end if;
end;
$function$;

create or replace function public.game_race_answer(p_room uuid, p_q integer, p_answer text)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
  rm public.game_rooms;
  cur public.game_room_race;
  truth text;
  ok boolean;
  players integer;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if not exists (select 1 from public.game_room_players where room = p_room and user_id = uid and state = 'joined') then
    raise exception 'forbidden';
  end if;
  select * into rm from public.game_rooms where id = p_room;
  if rm.mode <> 'race' or rm.status <> 'playing' then raise exception 'room_gone'; end if;
  select * into cur from public.game_room_race where room = p_room and q = p_q for update;
  if cur.room is null or cur.closed_at is not null or cur.opens_at > now() or uid = any (cur.wrong) then
    return jsonb_build_object('right', null);
  end if;

  truth := rm.words -> (p_q % jsonb_array_length(rm.words)) ->> 'translation';
  ok := lower(btrim(coalesce(p_answer, ''))) = lower(btrim(coalesce(truth, '')));
  if ok then
    update public.game_room_race set winner = uid where room = p_room and q = p_q;
    perform private.race_next(p_room, p_q);
  else
    update public.game_room_race set wrong = array_append(wrong, uid) where room = p_room and q = p_q;
    select count(*) into players from public.game_room_players where room = p_room and state = 'joined';
    if coalesce(array_length(cur.wrong, 1), 0) + 1 >= players then
      perform private.race_next(p_room, p_q);
    end if;
  end if;
  return jsonb_build_object('right', ok);
end;
$function$;

-- Nobody got it in twelve seconds: anyone in the room may move the race on.
create or replace function public.game_race_skip(p_room uuid, p_q integer)
returns void language plpgsql security definer set search_path = '' as $function$
declare
  cur public.game_room_race;
begin
  if not private.in_room(p_room) then raise exception 'forbidden'; end if;
  select * into cur from public.game_room_race where room = p_room and q = p_q for update;
  if cur.room is null or cur.closed_at is not null or cur.opens_at > now() - interval '12 seconds' then return; end if;
  perform private.race_next(p_room, p_q);
end;
$function$;

create or replace function public.game_race_state(p_room uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when private.in_room(p_room) then (
    select coalesce(jsonb_agg(jsonb_build_object('q', q, 'opens_at', opens_at, 'closed_at', closed_at, 'winner', winner, 'wrong', wrong) order by q), '[]')
    from public.game_room_race where room = p_room
  ) end;
$$;

-- ---------- 3. The team chest ----------

-- What falls out of a chest of a tier, without the price: shared by the shop and the team chest.
-- Cosmetics and boosts go into the inventory here; the caller pays out the coins.
create or replace function private.chest_roll(p_user uuid, p_tier text)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare
  r double precision := random();
  prize text;
  rarity text;
  won integer := 0;
  item public.shop_items;
  fallback constant jsonb := '{"common": 400, "rare": 1000, "epic": 2500, "legendary": 6000}';
begin
  if p_tier = 'wood' then
    prize := case when r < 0.05 then 'freeze' when r < 0.13 then 'common' when r < 0.15 then 'rare' else 'coins' end;
    if prize = 'coins' then won := 80 + floor(random() * 241)::integer; end if;
  elsif p_tier = 'silver' then
    prize := case when r < 0.08 then 'boost' when r < 0.12 then 'freeze' when r < 0.28 then 'common' when r < 0.38 then 'rare' when r < 0.41 then 'epic' else 'coins' end;
    if prize = 'coins' then won := 250 + floor(random() * 701)::integer; end if;
  elsif p_tier = 'gold' then
    prize := case when r < 0.25 then 'rare' when r < 0.40 then 'epic' when r < 0.44 then 'legendary' else 'coins' end;
    if prize = 'coins' then won := 700 + floor(random() * 1901)::integer; end if;
  else
    prize := case when r < 0.65 then 'epic' else 'legendary' end;
  end if;

  if prize in ('common', 'rare', 'epic', 'legendary') then
    rarity := prize;
    item := private.chest_pick_item(p_user, rarity);
    if item.id is null then
      prize := 'coins';
      won := (fallback ->> rarity)::integer;
    else
      prize := 'item';
      insert into public.inventory (user_id, item_id, quantity) values (p_user, item.id, 1)
      on conflict (user_id, item_id) do nothing;
    end if;
  elsif prize = 'freeze' then
    insert into public.inventory (user_id, item_id, quantity) values (p_user, 'streak_freeze', 1)
    on conflict (user_id, item_id) do update set quantity = public.inventory.quantity + 1;
  elsif prize = 'boost' then
    insert into public.inventory (user_id, item_id, quantity) values (p_user, 'double_xp', 1)
    on conflict (user_id, item_id) do update set quantity = public.inventory.quantity + 1;
  end if;

  return jsonb_build_object(
    'prize', prize,
    'coins', won,
    'rarity', case when prize = 'item' then item.rarity when prize in ('freeze', 'boost') then 'rare' else null end,
    'item', case when prize = 'item' then jsonb_build_object('id', item.id, 'kind', item.kind, 'rarity', item.rarity, 'data', item.data) end
  );
end;
$function$;

-- The shop's chests now roll through chest_roll (same odds and ranges as before).
create or replace function public.open_shop_chest(p_chest text)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
  chest public.chest_kinds;
  balance integer;
  roll jsonb;
  won integer;
begin
  if uid is null then raise exception 'sign in first'; end if;
  select * into chest from public.chest_kinds where id = p_chest and active;
  if not found then raise exception 'no such item'; end if;
  select coins into balance from public.profiles where id = uid for update;
  if balance < chest.price then raise exception 'not enough coins'; end if;

  roll := private.chest_roll(uid, chest.tier);
  won := (roll ->> 'coins')::integer;
  update public.profiles set coins = coins - chest.price + won where id = uid;
  insert into public.coin_ledger (user_id, amount, reason) values (uid, -chest.price, 'chest:' || chest.id);
  if won > 0 then
    insert into public.coin_ledger (user_id, amount, reason) values (uid, won, 'chest_prize:' || chest.id);
  end if;
  return roll || jsonb_build_object('balance', balance - chest.price + won);
end;
$function$;

create table if not exists public.team_chest_claims (
  user_id uuid not null references auth.users (id) on delete cascade,
  week_start date not null,
  total integer not null,
  tier text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, week_start)
);
alter table public.team_chest_claims enable row level security;
drop policy if exists "own team chests" on public.team_chest_claims;
create policy "own team chests" on public.team_chest_claims for select to authenticated using (user_id = (select auth.uid()));

-- You and your friends, with the XP each of you earned in a week.
create or replace function private.team_xp(p_user uuid, p_week date)
returns table (user_id uuid, xp integer) language sql stable security definer set search_path = '' as $$
  with team as (
    select p_user as id
    union
    select case when f.requester = p_user then f.addressee else f.requester end
    from public.friendships f
    where f.status = 'accepted' and (f.requester = p_user or f.addressee = p_user)
  )
  select t.id, coalesce(m.xp, 0)::integer
  from team t left join public.league_members m on m.user_id = t.id and m.week_start = p_week;
$$;

create or replace function private.team_tier(p_total integer)
returns text language sql immutable set search_path = '' as $$
  select case when p_total >= 5000 then 'legend' when p_total >= 2000 then 'gold' when p_total >= 800 then 'silver' when p_total >= 200 then 'wood' end;
$$;

create or replace function public.team_chest_state()
returns jsonb language plpgsql stable security definer set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
  week date := private.league_week();
  last_total integer;
begin
  if uid is null then return null; end if;
  select coalesce(sum(xp), 0) into last_total from private.team_xp(uid, week - 7);
  return jsonb_build_object(
    'week', week,
    'total', (select coalesce(sum(xp), 0) from private.team_xp(uid, week)),
    'members', (
      select coalesce(jsonb_agg(jsonb_build_object('user', private.public_card(t.user_id), 'xp', t.xp) order by t.xp desc), '[]')
      from (select * from private.team_xp(uid, week) order by xp desc limit 8) t
    ),
    'friends', (select count(*) - 1 from private.team_xp(uid, week)),
    'last_total', last_total,
    'last_tier', private.team_tier(last_total),
    'claimed', exists (select 1 from public.team_chest_claims c where c.user_id = uid and c.week_start = week - 7)
  );
end;
$function$;

create or replace function public.team_chest_claim()
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
  last_week date := private.league_week() - 7;
  total integer;
  tier text;
  roll jsonb;
  won integer;
  balance integer;
begin
  if uid is null then raise exception 'sign in first'; end if;
  perform pg_advisory_xact_lock(hashtext('team_chest:' || uid::text));
  if exists (select 1 from public.team_chest_claims where user_id = uid and week_start = last_week) then
    raise exception 'already_claimed';
  end if;
  select coalesce(sum(xp), 0) into total from private.team_xp(uid, last_week);
  tier := private.team_tier(total);
  if tier is null then raise exception 'too_little'; end if;

  insert into public.team_chest_claims (user_id, week_start, total, tier) values (uid, last_week, total, tier);
  roll := private.chest_roll(uid, tier);
  won := (roll ->> 'coins')::integer;
  update public.profiles set coins = coins + won where id = uid returning coins into balance;
  if won > 0 then
    insert into public.coin_ledger (user_id, amount, reason) values (uid, won, 'team_chest:' || last_week);
  end if;
  return roll || jsonb_build_object('tier', tier, 'balance', balance);
end;
$function$;

do $$
declare f text;
begin
  foreach f in array array['game_race_answer(uuid, integer, text)', 'game_race_skip(uuid, integer)', 'game_race_state(uuid)', 'team_chest_state()', 'team_chest_claim()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
revoke all on function private.chest_roll(uuid, text) from public, anon, authenticated;
revoke all on function private.team_xp(uuid, date) from public, anon, authenticated;
