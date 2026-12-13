-- Town's richest games: each finished game's worth for the people who played it, and a board of
-- the best among friends (or everyone). Written only through town_record, read through
-- town_leaderboard.
create table if not exists public.town_records (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  worth integer not null check (worth between 0 and 100000),
  won boolean not null,
  variant text not null check (variant in ('townClassic', 'townQuick')),
  players integer not null check (players between 2 and 4),
  rounds integer not null check (rounds between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists town_records_user on public.town_records (user_id, worth desc);
alter table public.town_records enable row level security;

create or replace function public.town_record(p_worth integer, p_won boolean, p_variant text, p_players integer, p_rounds integer)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  -- A game takes a while: more than a few dozen a day isn't playing.
  if (select count(*) from public.town_records where user_id = uid and created_at > now() - interval '1 day') >= 40 then
    raise exception 'too_many';
  end if;
  insert into public.town_records (user_id, worth, won, variant, players, rounds)
  values (uid, greatest(0, least(p_worth, 100000)), p_won, p_variant, p_players, greatest(1, least(p_rounds, 1000)));
end;
$$;
revoke all on function public.town_record(integer, boolean, text, integer, integer) from public, anon;
grant execute on function public.town_record(integer, boolean, text, integer, integer) to authenticated;

create or replace function public.town_leaderboard(p_scope text default 'friends')
returns jsonb language sql stable security definer set search_path = '' as $$
  with uid as (select (select auth.uid()) as id),
  pool as (
    select r.user_id, max(r.worth) as best, count(*) filter (where r.won) as wins, count(*) as games
    from public.town_records r
    join public.profiles p on p.id = r.user_id, uid
    where r.user_id = uid.id
      or (p_scope = 'all' and not coalesce(p.hidden_from_stats, false))
      or (p_scope <> 'all' and exists (
        select 1 from public.friendships f
        where f.status = 'accepted' and uid.id in (f.requester, f.addressee) and r.user_id in (f.requester, f.addressee)
      ))
    group by r.user_id
  ),
  ranked as (
    select *, rank() over (order by best desc) as place, row_number() over (order by best desc, wins desc) as n from pool
  )
  select jsonb_build_object(
    'rows', (select coalesce(jsonb_agg(jsonb_build_object('place', place, 'best', best, 'wins', wins, 'games', games, 'me', user_id = (select id from uid), 'user', private.public_card(user_id)) order by n), '[]') from ranked where n <= 20),
    'me', (select jsonb_build_object('place', place, 'best', best, 'wins', wins, 'games', games, 'of', (select count(*) from ranked)) from ranked where user_id = (select id from uid))
  );
$$;
revoke all on function public.town_leaderboard(text) from public, anon;
grant execute on function public.town_leaderboard(text) to authenticated;
