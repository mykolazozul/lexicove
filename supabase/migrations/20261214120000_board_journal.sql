-- A short-lived game journal for hunting bugs (a player moving twice, a move lost on the way):
-- each screen writes what it played, sent and received. Players may only add their own lines;
-- nobody reads them through the API (only the database owner does, to look into a bug).
create table if not exists public.board_journal (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  match text not null,
  game text not null,
  kind text not null check (char_length(kind) <= 40),
  data jsonb not null default '{}'::jsonb check (pg_column_size(data) <= 16384),
  client_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists board_journal_match_idx on public.board_journal (match, id);
create index if not exists board_journal_user_idx on public.board_journal (user_id);

alter table public.board_journal enable row level security;

drop policy if exists "add own journal lines" on public.board_journal;
create policy "add own journal lines" on public.board_journal
  for insert to authenticated
  with check (user_id = (select auth.uid()));

revoke all on public.board_journal from anon;
grant insert on public.board_journal to authenticated;
