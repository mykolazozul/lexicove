-- Puzzle for two (or more): one crossword shared live by the room. Each player sees only some of
-- the clues, so it can only be solved together: a word I fill in gives my friend the letters that
-- cross their words. The grid's answers are stored once when the game starts; letters typed by
-- anyone go to game_room_cells, and the server ends the game the moment every square is right.

alter table public.game_rooms drop constraint if exists game_rooms_mode_check;
alter table public.game_rooms add constraint game_rooms_mode_check check (mode in ('versus', 'coop', 'race', 'duo'));
alter table public.game_rooms add column if not exists puzzle jsonb;

do $$
declare def text;
begin
  def := pg_get_functiondef('public.game_room_create(text, jsonb, uuid[], text)'::regprocedure);
  def := replace(def, $q$if p_mode not in ('versus', 'coop', 'race') then$q$, $q$if p_mode not in ('versus', 'coop', 'race', 'duo') then$q$);
  execute def;
end $$;

create table if not exists public.game_room_cells (
  room uuid not null references public.game_rooms (id) on delete cascade,
  cell text not null check (cell ~ '^[0-9]{1,2},[0-9]{1,2}$'),
  letter text not null check (letter ~ '^[A-Z]$'),
  by_user uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (room, cell)
);
alter table public.game_room_cells enable row level security;
drop policy if exists "members see the grid" on public.game_room_cells;
create policy "members see the grid" on public.game_room_cells for select to authenticated using (private.in_room(room));
do $$ begin
  alter publication supabase_realtime add table public.game_room_cells;
exception when duplicate_object then null; end $$;

-- The answers, sent once by whoever opens the started game first: {"cells": {"r,c": "A", ...}}.
create or replace function public.duo_layout(p_room uuid, p_cells jsonb)
returns void language plpgsql security definer set search_path = '' as $function$
declare
  n integer;
begin
  if not exists (select 1 from public.game_room_players where room = p_room and user_id = (select auth.uid()) and state = 'joined') then
    raise exception 'forbidden';
  end if;
  if jsonb_typeof(p_cells) <> 'object' then raise exception 'bad_words'; end if;
  select count(*) into n from jsonb_each_text(p_cells) e where e.key ~ '^[0-9]{1,2},[0-9]{1,2}$' and e.value ~ '^[A-Z]$';
  if n < 6 or n > 200 or n <> (select count(*) from jsonb_object_keys(p_cells)) then raise exception 'bad_words'; end if;
  update public.game_rooms set puzzle = jsonb_build_object('cells', p_cells)
  where id = p_room and mode = 'duo' and status = 'playing' and puzzle is null;
end;
$function$;

create or replace function public.duo_type(p_room uuid, p_cell text, p_letter text)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
  rm public.game_rooms;
  letter text := upper(btrim(coalesce(p_letter, '')));
  solved boolean;
  p record;
  took integer;
begin
  if not exists (select 1 from public.game_room_players where room = p_room and user_id = uid and state = 'joined') then
    raise exception 'forbidden';
  end if;
  select * into rm from public.game_rooms where id = p_room for update;
  if rm.mode <> 'duo' or rm.status <> 'playing' then raise exception 'room_gone'; end if;
  if rm.puzzle is not null and not (rm.puzzle -> 'cells' ? p_cell) then raise exception 'bad_words'; end if;

  if letter = '' then
    delete from public.game_room_cells where room = p_room and cell = p_cell;
  elsif letter ~ '^[A-Z]$' then
    insert into public.game_room_cells (room, cell, letter, by_user, updated_at) values (p_room, p_cell, letter, uid, now())
    on conflict (room, cell) do update set letter = excluded.letter, by_user = excluded.by_user, updated_at = now();
  else
    raise exception 'bad_words';
  end if;

  if rm.puzzle is null then return jsonb_build_object('solved', false); end if;
  select not exists (
    select 1 from jsonb_each_text(rm.puzzle -> 'cells') e
    left join public.game_room_cells c on c.room = p_room and c.cell = e.key
    where c.letter is distinct from e.value
  ) into solved;

  if solved then
    took := greatest(1, extract(epoch from now() - rm.started_at)::integer);
    update public.game_room_players set score = took, finished_at = now() where room = p_room and state = 'joined';
    update public.game_rooms set status = 'done', finished_at = now(), coop_won = true, coop_score = took where id = p_room;
    for p in select user_id from public.game_room_players where room = p_room and state = 'joined' loop
      update public.profiles set coins = coins + 10 where id = p.user_id;
      insert into public.coin_ledger (user_id, amount, reason) values (p.user_id, 10, 'room_duo:crossword');
      perform private.game_check_achievements(p.user_id);
    end loop;
  end if;
  return jsonb_build_object('solved', solved);
end;
$function$;

-- A shared puzzle isn't settled by scores: it ends when solved (above) or after twenty minutes.
do $$
declare def text;
begin
  def := pg_get_functiondef('private.game_room_settle(uuid)'::regprocedure);
  def := replace(def,
    $q$if r.id is null or r.status <> 'playing' then return; end if;$q$,
    $q$if r.id is null or r.status <> 'playing' then return; end if;
  if r.mode = 'duo' then
    if r.started_at < now() - interval '20 minutes' then
      update public.game_rooms set status = 'done', finished_at = now(), coop_won = false where id = p_room;
    end if;
    return;
  end if;$q$);
  if position('r.mode = ''duo''' in def) = 0 then raise exception 'settle patch did not apply'; end if;
  execute def;
end $$;

do $$
declare f text;
begin
  foreach f in array array['duo_layout(uuid, jsonb)', 'duo_type(uuid, text, text)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
