-- Ordinary games pay too, decided on the server:
--   XP: one per right answer, up to 30 a game; after ten games a day, half. A game finished
--   less than 15 seconds after the last one pays nothing (no farming by quitting at once).
--   Coins: +10 for the first game of the day, +5 for a new personal best (up to five a day),
--   +36 once a week for having played all twelve games.
-- The best is checked and kept here as well, so a record can't be claimed twice.

create table if not exists public.game_plays (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  game text not null,
  score numeric not null,
  xp integer not null default 0,
  coins integer not null default 0,
  best boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists game_plays_user_idx on public.game_plays (user_id, created_at desc);
alter table public.game_plays enable row level security;
drop policy if exists "own plays" on public.game_plays;
create policy "own plays" on public.game_plays for select to authenticated using (user_id = (select auth.uid()));

create or replace function private.game_lower(p_game text)
returns boolean language sql immutable set search_path = '' as $$
  select p_game in ('pairs', 'crossword', 'search', 'memory');
$$;

create or replace function public.game_reward(p_game text, p_score numeric, p_correct integer)
returns jsonb
language plpgsql security definer set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
  zone text;
  today_start timestamptz;
  plays_today integer;
  last_play timestamptz;
  bests_today integer;
  previous numeric;
  is_best boolean := false;
  xp_gain integer;
  coin_gain integer := 0;
  first_today boolean;
  week_start timestamptz := date_trunc('week', now());
  all_games boolean := false;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if p_game not in ('pairs', 'speed', 'rain', 'balloons', 'wordle', 'crossword', 'search', 'anagrams', 'truefalse', 'memory', 'listen', 'context') then
    raise exception 'bad_game';
  end if;
  if p_score is null or p_score < 0 or p_score > 100000 then raise exception 'bad_score'; end if;

  perform pg_advisory_xact_lock(hashtext('game_reward:' || uid::text));
  select coalesce(time_zone, 'UTC') into zone from public.profiles where id = uid;
  today_start := (date_trunc('day', now() at time zone zone)) at time zone zone;

  select count(*), max(created_at), count(*) filter (where best)
    into plays_today, last_play, bests_today
    from public.game_plays where user_id = uid and created_at >= today_start;
  first_today := plays_today = 0;

  xp_gain := least(30, greatest(0, coalesce(p_correct, 0)));
  if plays_today >= 10 then xp_gain := xp_gain / 2; end if;
  if last_play is not null and last_play > now() - interval '15 seconds' then xp_gain := 0; end if;

  -- A new best: better than the account's, and something real (not a zero).
  select score into previous from public.game_bests where user_id = uid and game = p_game;
  if p_score > 0 and (previous is null or (case when private.game_lower(p_game) then p_score < previous else p_score > previous end)) then
    is_best := true;
    insert into public.game_bests (user_id, game, score, updated_at) values (uid, p_game, p_score, now())
    on conflict (user_id, game) do update set score = excluded.score, updated_at = now();
  end if;

  if first_today and xp_gain > 0 then coin_gain := coin_gain + 10; end if;
  if is_best and previous is not null and bests_today < 5 then coin_gain := coin_gain + 5; end if;

  insert into public.game_plays (user_id, game, score, xp, coins, best) values (uid, p_game, p_score, xp_gain, coin_gain, is_best);

  if (select count(distinct game) from public.game_plays where user_id = uid and created_at >= week_start) = 12
     and not exists (select 1 from public.coin_ledger where user_id = uid and reason = 'games_week:' || week_start::date) then
    all_games := true;
    coin_gain := coin_gain + 36;
    insert into public.coin_ledger (user_id, amount, reason) values (uid, 36, 'games_week:' || week_start::date);
  end if;

  if xp_gain > 0 or coin_gain > 0 then
    update public.profiles set xp = xp + xp_gain, coins = coins + coin_gain where id = uid;
  end if;
  if coin_gain - (case when all_games then 36 else 0 end) > 0 then
    insert into public.coin_ledger (user_id, amount, reason) values (uid, coin_gain - (case when all_games then 36 else 0 end), 'game:' || p_game);
  end if;
  if xp_gain > 0 then perform private.league_add_xp(uid, xp_gain); end if;

  return jsonb_build_object('xp', xp_gain, 'coins', coin_gain, 'best', is_best, 'first', first_today and xp_gain > 0, 'all', all_games, 'tired', plays_today >= 10);
end;
$function$;

revoke all on function public.game_reward(text, numeric, integer) from public, anon;
grant execute on function public.game_reward(text, numeric, integer) to authenticated;
