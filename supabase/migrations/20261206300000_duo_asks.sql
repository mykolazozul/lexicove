-- Puzzle for two, part two: asking a friend. A clue I can't read belongs to someone in the room;
-- I can ask them to show it to me, or to give me the word's first letter. They answer yes or not
-- now. A first letter is written by the server from the stored answers (nobody types it).

create table if not exists public.game_room_asks (
  id bigint generated always as identity primary key,
  room uuid not null references public.game_rooms (id) on delete cascade,
  from_user uuid not null references auth.users (id) on delete cascade,
  to_user uuid not null references auth.users (id) on delete cascade,
  entry text not null check (entry ~ '^[0-9]{1,2}-(across|down)$'),
  cell text not null check (cell ~ '^[0-9]{1,2},[0-9]{1,2}$'),
  kind text not null check (kind in ('clue', 'letter')),
  status text not null default 'open' check (status in ('open', 'yes', 'no')),
  created_at timestamptz not null default now(),
  answered_at timestamptz
);
create index if not exists game_room_asks_room_idx on public.game_room_asks (room, created_at desc);
alter table public.game_room_asks enable row level security;
drop policy if exists "asks between the two" on public.game_room_asks;
create policy "asks between the two" on public.game_room_asks for select to authenticated
  using (from_user = (select auth.uid()) or to_user = (select auth.uid()));
do $$ begin
  alter publication supabase_realtime add table public.game_room_asks;
exception when duplicate_object then null; end $$;

create or replace function public.duo_ask(p_room uuid, p_to uuid, p_entry text, p_cell text, p_kind text)
returns bigint language plpgsql security definer set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
  new_id bigint;
begin
  if uid is null or uid = p_to then raise exception 'forbidden'; end if;
  if not exists (select 1 from public.game_rooms where id = p_room and mode = 'duo' and status = 'playing') then
    raise exception 'room_gone';
  end if;
  if (select count(*) from public.game_room_players where room = p_room and user_id in (uid, p_to) and state = 'joined') < 2 then
    raise exception 'forbidden';
  end if;
  if p_kind not in ('clue', 'letter') then raise exception 'bad_words'; end if;
  -- One open question at a time, and not a flood of them.
  if exists (select 1 from public.game_room_asks where room = p_room and from_user = uid and status = 'open') then
    raise exception 'too_fast';
  end if;
  if (select count(*) from public.game_room_asks where room = p_room and from_user = uid) >= 12 then
    raise exception 'too_fast';
  end if;
  insert into public.game_room_asks (room, from_user, to_user, entry, cell, kind)
  values (p_room, uid, p_to, p_entry, p_cell, p_kind) returning id into new_id;
  return new_id;
end;
$function$;

create or replace function public.duo_answer(p_ask bigint, p_yes boolean)
returns void language plpgsql security definer set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
  a public.game_room_asks;
  rm public.game_rooms;
  answer text;
begin
  select * into a from public.game_room_asks where id = p_ask and to_user = uid for update;
  if a.id is null or a.status <> 'open' then return; end if;
  update public.game_room_asks set status = case when p_yes then 'yes' else 'no' end, answered_at = now() where id = p_ask;
  if not p_yes or a.kind <> 'letter' then return; end if;

  select * into rm from public.game_rooms where id = a.room;
  if rm.status <> 'playing' or rm.puzzle is null then return; end if;
  answer := rm.puzzle -> 'cells' ->> a.cell;
  if answer is null then return; end if;
  -- The friend gives the letter: it's written as theirs, and may finish the grid.
  perform public.duo_type(a.room, a.cell, answer);
end;
$function$;

do $$
declare f text;
begin
  foreach f in array array['duo_ask(uuid, uuid, text, text, text)', 'duo_answer(bigint, boolean)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
