-- Board games' tables: each person's wins, losses and draws per game, against the bots (by their
-- level) and against friends online, to compare with friends or everyone. Written only through
-- board_result_bot (a game on the device, rate-limited) and board_result_match (an online game the
-- server itself saw end, counted once per person); read through board_leaderboard.
create table if not exists public.board_results (
  user_id uuid not null references auth.users (id) on delete cascade,
  game text not null check (game in ('chess', 'checkers', 'dominoes', 'tictactoe', 'backgammon', 'battleship', 'town', 'chameleon', 'billiards')),
  rival text not null check (rival in ('easy', 'normal', 'hard', 'people')),
  wins integer not null default 0,
  losses integer not null default 0,
  draws integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, game, rival)
);
alter table public.board_results enable row level security;
revoke all on public.board_results from anon, authenticated;

create table if not exists public.board_results_seen (
  user_id uuid not null references auth.users (id) on delete cascade,
  match uuid not null,
  primary key (user_id, match)
);
alter table public.board_results_seen enable row level security;
revoke all on public.board_results_seen from anon, authenticated;

create or replace function private.board_result_add(p_user uuid, p_game text, p_rival text, p_outcome text)
returns void language sql security definer set search_path = '' as $$
  insert into public.board_results (user_id, game, rival, wins, losses, draws)
  values (p_user, p_game, p_rival, (p_outcome = 'win')::int, (p_outcome = 'loss')::int, (p_outcome = 'draw')::int)
  on conflict (user_id, game, rival) do update set
    wins = public.board_results.wins + excluded.wins,
    losses = public.board_results.losses + excluded.losses,
    draws = public.board_results.draws + excluded.draws,
    updated_at = now();
$$;
revoke all on function private.board_result_add(uuid, text, text, text) from public, anon, authenticated;

-- A game against the bots on this device; at most one every 15 seconds.
create or replace function public.board_result_bot(p_game text, p_level text, p_outcome text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  last timestamptz;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if p_level not in ('easy', 'normal', 'hard') or p_outcome not in ('win', 'loss', 'draw') then raise exception 'bad_input'; end if;
  perform pg_advisory_xact_lock(hashtext('board_result:' || uid::text));
  select max(updated_at) into last from public.board_results where user_id = uid and rival <> 'people';
  if last is not null and last > now() - interval '15 seconds' then return; end if;
  perform private.board_result_add(uid, p_game, p_level, p_outcome);
end;
$$;
revoke all on function public.board_result_bot(text, text, text) from public, anon;
grant execute on function public.board_result_bot(text, text, text) to authenticated;

-- An online game, from what the server holds: counted once for each person in it.
create or replace function public.board_result_match(p_match uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  m public.board_matches;
  my_slots integer[];
  winners integer[];
  outcome text;
begin
  select * into m from public.board_matches where id = p_match;
  if m.id is null or m.status <> 'done' then return; end if;
  select array_agg(slot) into my_slots from public.board_players where match = p_match and user_id = uid and state = 'joined';
  if my_slots is null then return; end if;
  -- Only a game with another person in it counts here (games with bots only are counted on the device).
  if not exists (select 1 from public.board_players where match = p_match and user_id <> uid and state = 'joined') then return; end if;
  insert into public.board_results_seen (user_id, match) values (uid, p_match) on conflict do nothing;
  if not found then return; end if;
  if m.result in ('resigned', 'timeout', 'left') and m.loser_slot is not null then
    outcome := case when m.loser_slot = any (my_slots) then 'loss' else 'win' end;
  else
    select coalesce(array_agg(value::integer), '{}') into winners from jsonb_array_elements_text(coalesce(m.state -> 'end' -> 'winners', '[]'::jsonb));
    outcome := case when cardinality(winners) = 0 then 'draw' when winners && my_slots then 'win' else 'loss' end;
  end if;
  perform private.board_result_add(uid, m.game, 'people', outcome);
end;
$$;
revoke all on function public.board_result_match(uuid) from public, anon;
grant execute on function public.board_result_match(uuid) to authenticated;

-- A game's table: me and my friends (or everyone), wins against people and bots, most first.
create or replace function public.board_leaderboard(p_game text, p_scope text default 'friends')
returns jsonb language sql stable security definer set search_path = '' as $$
  with uid as (select (select auth.uid()) as id),
  pool as (
    select r.user_id,
      sum(r.wins) filter (where r.rival = 'people') as people_wins,
      sum(r.wins + r.losses + r.draws) filter (where r.rival = 'people') as people_games,
      sum(r.wins) filter (where r.rival <> 'people') as bot_wins,
      sum(r.wins) filter (where r.rival = 'hard') as hard_wins,
      sum(r.wins + r.losses + r.draws) filter (where r.rival <> 'people') as bot_games
    from public.board_results r
    join public.profiles p on p.id = r.user_id, uid
    where r.game = p_game and (
      r.user_id = uid.id
      or (p_scope = 'all' and not coalesce(p.hidden_from_stats, false))
      or (p_scope <> 'all' and exists (
        select 1 from public.friendships f
        where f.status = 'accepted' and uid.id in (f.requester, f.addressee) and r.user_id in (f.requester, f.addressee)
      )))
    group by r.user_id
  ),
  scored as (
    select *, coalesce(people_wins, 0) * 3 + coalesce(bot_wins, 0) + coalesce(hard_wins, 0) as points from pool
  ),
  ranked as (
    select *, rank() over (order by points desc) as place, row_number() over (order by points desc, people_wins desc nulls last) as n from scored
  )
  select jsonb_build_object(
    'rows', (select coalesce(jsonb_agg(jsonb_build_object('place', place, 'points', points,
      'people', jsonb_build_object('wins', coalesce(people_wins, 0), 'games', coalesce(people_games, 0)),
      'bots', jsonb_build_object('wins', coalesce(bot_wins, 0), 'games', coalesce(bot_games, 0)),
      'me', user_id = (select id from uid), 'user', private.public_card(user_id)) order by n), '[]') from ranked where n <= 20),
    'me', (select jsonb_build_object('place', place, 'of', (select count(*) from ranked)) from ranked where user_id = (select id from uid))
  );
$$;
revoke all on function public.board_leaderboard(text, text) from public, anon;
grant execute on function public.board_leaderboard(text, text) to authenticated;
