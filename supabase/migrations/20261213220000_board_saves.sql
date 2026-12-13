-- Games against bots (or friends on one device) kept in the account as well as on the device,
-- so a game started on the computer goes on on the phone. Each person sees only their own; the
-- device that saved last is noted, so the other one knows to step back.
create table if not exists public.board_saves (
  user_id uuid not null references auth.users (id) on delete cascade,
  game text not null check (game in ('chess', 'checkers', 'dominoes', 'tictactoe', 'backgammon', 'battleship', 'town')),
  state jsonb not null check (length(state::text) < 300000),
  device text not null check (length(device) <= 64),
  updated_at timestamptz not null default now(),
  primary key (user_id, game)
);
alter table public.board_saves enable row level security;
create policy "Own saves: read" on public.board_saves for select to authenticated using (user_id = (select auth.uid()));
create policy "Own saves: add" on public.board_saves for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Own saves: change" on public.board_saves for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own saves: remove" on public.board_saves for delete to authenticated using (user_id = (select auth.uid()));
alter publication supabase_realtime add table public.board_saves;
