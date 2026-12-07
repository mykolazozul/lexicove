-- Games pinned on the Games page follow the account across devices (src/lib/gameBests.ts).
create table if not exists public.game_pins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  games text[] not null default '{}',
  updated_at timestamptz not null default now(),
  constraint game_pins_size check (cardinality(games) <= 40)
);

alter table public.game_pins enable row level security;

drop policy if exists "own pins read" on public.game_pins;
create policy "own pins read" on public.game_pins for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.game_pins_save(p_games text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'not signed in';
  end if;
  if cardinality(p_games) > 40 or exists (select 1 from unnest(p_games) g where g !~ '^[a-z0-9_-]{1,32}$') then
    raise exception 'bad games';
  end if;
  insert into public.game_pins (user_id, games, updated_at) values (me, p_games, now())
  on conflict (user_id) do update set games = excluded.games, updated_at = now();
end;
$$;

revoke all on function public.game_pins_save(text[]) from public, anon;
grant execute on function public.game_pins_save(text[]) to authenticated;
