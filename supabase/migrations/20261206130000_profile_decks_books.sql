-- A friend's page also lists the decks they published (and which you took) and the books they've
-- shared by link, each opening its share page where it can go on your shelf.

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
    'decks', case when rel.friendship = 'friend' or p.id = (select auth.uid()) then (
      select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'title', d.title, 'level', d.level, 'words', d.word_count, 'likes', d.likes,
        'copied', exists (select 1 from public.community_deck_copies c where c.deck_id = d.id and c.user_id = (select auth.uid())))
        order by d.created_at desc), '[]')
      from public.community_decks d where d.owner_id = p.id and not d.hidden
    ) end,
    'books', case when rel.friendship = 'friend' or p.id = (select auth.uid()) then (
      select coalesce(jsonb_agg(b order by b->>'at' desc), '[]') from (
        select distinct on (sh.doc_id) jsonb_build_object('token', sh.token, 'title', r.title, 'author', r.author, 'kind', r.kind, 'cloud', r.file_path is not null, 'at', sh.created_at) as b
        from public.reader_shares sh join public.reader_docs r on r.id = sh.doc_id
        where sh.user_id = p.id
        order by sh.doc_id, sh.created_at desc
      ) x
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
