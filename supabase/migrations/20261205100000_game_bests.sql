-- Best scores in games, per account, so every device shows the same ones (src/lib/games.ts).
create table public.game_bests (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  game text not null check (game ~ '^[a-z0-9_-]{2,30}$'),
  score numeric not null check (score >= 0 and score < 100000000),
  updated_at timestamptz not null default now(),
  primary key (user_id, game)
);
alter table public.game_bests enable row level security;
create policy "own bests" on public.game_bests for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.game_bests from anon;
grant select on public.game_bests to authenticated;

/** Keeps a score if it beats the account's best (lower is better for timed games). */
create function public.game_best_save(p_game text, p_score numeric, p_lower boolean)
returns numeric
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  kept numeric;
begin
  if uid is null then
    raise exception 'unauthorized' using errcode = '42501';
  end if;
  insert into public.game_bests as b (user_id, game, score) values (uid, p_game, p_score)
  on conflict (user_id, game) do update
    set score = case when p_lower then least(b.score, excluded.score) else greatest(b.score, excluded.score) end,
        updated_at = now()
  returning score into kept;
  return kept;
end;
$$;
revoke execute on function public.game_best_save(text, numeric, boolean) from public, anon;
grant execute on function public.game_best_save(text, numeric, boolean) to authenticated;
