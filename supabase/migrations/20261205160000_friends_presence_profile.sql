-- Friends see each other online within a minute: the app pings every 45 seconds while it is in
-- front, says goodbye when it is closed or hidden, and "online" means a ping in the last 2 minutes
-- with no goodbye after it. A friend's profile now shows their achievements, game records and
-- duel results; strangers still see only the card.

alter table public.profiles add column if not exists left_at timestamptz;

create or replace function public.touch_presence()
returns void
language sql security definer set search_path = '' as $function$
  update public.profiles
  set last_seen_at = now()
  where id = (select auth.uid())
    and (last_seen_at is null or last_seen_at < now() - interval '30 seconds' or (left_at is not null and left_at >= last_seen_at));
$function$;

create or replace function public.presence_leave()
returns void
language sql security definer set search_path = '' as $function$
  update public.profiles set left_at = now() where id = (select auth.uid());
$function$;

revoke all on function public.presence_leave() from public, anon;
grant execute on function public.presence_leave() to authenticated;

create or replace function private.is_online(p public.profiles)
returns boolean
language sql stable set search_path = '' as $function$
  select coalesce(p.last_seen_at > now() - interval '2 minutes', false)
    and (p.left_at is null or p.left_at < p.last_seen_at);
$function$;

create or replace function public.my_friends()
returns jsonb
language sql stable security definer set search_path = '' as $function$
  with mine as (
    select f.*, case when f.requester = (select auth.uid()) then f.addressee else f.requester end as other
    from public.friendships f
    where (select auth.uid()) in (f.requester, f.addressee)
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', m.id,
    'status', case when m.status = 'accepted' then 'friend' when m.requester = (select auth.uid()) then 'outgoing' else 'incoming' end,
    'user', private.public_card(m.other),
    'online', m.status = 'accepted' and private.is_online(p),
    'last_seen_at', case when m.status = 'accepted' then greatest(p.last_seen_at, p.left_at) end,
    'streak', case when m.status = 'accepted' and s.last_active_day >= (now() at time zone p.time_zone)::date - 1 then s.current_streak else 0 end,
    'week_xp', coalesce(lm.xp, 0)
  ) order by (m.status = 'accepted') desc, (m.status = 'accepted' and private.is_online(p)) desc,
     greatest(p.last_seen_at, p.left_at) desc nulls last, m.created_at), '[]')
  from mine m
  join public.profiles p on p.id = m.other
  left join public.user_stats s on s.user_id = m.other
  left join public.league_members lm on lm.user_id = m.other and lm.week_start = private.league_week();
$function$;

create or replace function public.public_profile(p_user uuid)
returns jsonb
language sql stable security definer set search_path = '' as $function$
  with rel as (
    select (
      select case when f.status = 'accepted' then 'friend' when f.requester = (select auth.uid()) then 'outgoing' else 'incoming' end
      from public.friendships f
      where least(f.requester, f.addressee) = least((select auth.uid()), p_user)
        and greatest(f.requester, f.addressee) = greatest((select auth.uid()), p_user)
    ) as friendship
  )
  select jsonb_build_object(
    'user', private.public_card(p.id),
    'created_at', p.created_at,
    'best_streak', coalesce(s.best_streak, 0),
    'streak', case when s.last_active_day >= (now() at time zone p.time_zone)::date - 1 then s.current_streak else 0 end,
    'answers', coalesce(s.answers_total, 0),
    'achievements', (select count(*) from public.user_achievements a where a.user_id = p.id),
    'league_tier', coalesce(s.league_tier, 0),
    'friendship', rel.friendship,
    'me', p.id = (select auth.uid()),
    'online', case when rel.friendship = 'friend' or p.id = (select auth.uid()) then private.is_online(p) end,
    'last_seen_at', case when rel.friendship = 'friend' then greatest(p.last_seen_at, p.left_at) end,
    -- What only friends (and you) see.
    'unlocked', case when rel.friendship = 'friend' or p.id = (select auth.uid()) then (
      select coalesce(jsonb_agg(jsonb_build_object('id', a.achievement_id, 'at', a.unlocked_at) order by a.unlocked_at desc), '[]')
      from public.user_achievements a where a.user_id = p.id
    ) end,
    'games', case when rel.friendship = 'friend' or p.id = (select auth.uid()) then (
      select coalesce(jsonb_object_agg(g.game, g.score), '{}') from public.game_bests g where g.user_id = p.id
    ) end,
    'duels', case when rel.friendship = 'friend' or p.id = (select auth.uid()) then (
      select jsonb_build_object('rating', coalesce(d.rating, 100), 'best', coalesce(d.best_rating, 100), 'wins', coalesce(d.wins, 0), 'losses', coalesce(d.losses, 0))
      from (select 1) one left join public.duel_stats d on d.user_id = p.id
    ) end
  )
  from public.profiles p
  cross join rel
  left join public.user_stats s on s.user_id = p.id
  where p.id = p_user and (select auth.uid()) is not null;
$function$;
