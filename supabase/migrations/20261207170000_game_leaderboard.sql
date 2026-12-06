-- Leaderboards: the best scores of a game in one setup (time, crossword size), among friends or
-- among everyone (people hidden from stats stay out of "everyone", except to themselves). Top 20,
-- and where I stand when I'm further down. Also the setups this game has records in, to switch.

create or replace function public.game_leaderboard(p_game text, p_variant text default '', p_scope text default 'friends')
returns jsonb language plpgsql stable security definer set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
  setup text := coalesce(p_variant, '');
  lower_better boolean;
begin
  if uid is null then return null; end if;
  if not (p_game = any (private.game_ids())) then raise exception 'bad_game'; end if;
  lower_better := private.game_lower(p_game);
  return (
    with pool as (
      select b.user_id, b.score, b.updated_at
      from public.game_bests b
      join public.profiles p on p.id = b.user_id
      where b.game = p_game and b.variant = setup
        and (
          b.user_id = uid
          or (p_scope = 'all' and not coalesce(p.hidden_from_stats, false))
          or (p_scope <> 'all' and exists (
            select 1 from public.friendships f
            where f.status = 'accepted' and uid in (f.requester, f.addressee) and b.user_id in (f.requester, f.addressee)
          ))
        )
    ),
    ranked as (
      select user_id, score,
        rank() over (order by case when lower_better then score end asc, case when not lower_better then score end desc) as place,
        row_number() over (order by case when lower_better then score end asc, case when not lower_better then score end desc, updated_at) as n
      from pool
    )
    select jsonb_build_object(
      'rows', (select coalesce(jsonb_agg(jsonb_build_object('place', place, 'score', score, 'me', user_id = uid, 'user', private.public_card(user_id)) order by n), '[]') from ranked where n <= 20),
      'me', (select jsonb_build_object('place', place, 'score', score, 'of', (select count(*) from ranked)) from ranked where user_id = uid),
      'variants', (
        select coalesce(jsonb_agg(distinct b.variant), '[]') from public.game_bests b
        where b.game = p_game and (b.user_id = uid or exists (
          select 1 from public.friendships f where f.status = 'accepted' and uid in (f.requester, f.addressee) and b.user_id in (f.requester, f.addressee)
        ))
      )
    )
  );
end;
$function$;
revoke all on function public.game_leaderboard(text, text, text) from public, anon;
grant execute on function public.game_leaderboard(text, text, text) to authenticated;

-- The notification list shows who a note is from with their avatar.
create or replace function public.my_notes(p_limit integer default 40)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then return null; end if;
  delete from public.notes where user_id = uid and created_at < now() - interval '60 days';
  return jsonb_build_object(
    'unread', (select count(*) from public.notes where user_id = uid and read_at is null),
    'items', (
      select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at desc), '[]')
      from (
        select n.id, n.kind, case when n.from_user is null then null else private.public_card(n.from_user) end as "user",
          n.data, n.created_at, n.read_at is not null as read
        from public.notes n
        where n.user_id = uid
        order by n.created_at desc
        limit least(greatest(coalesce(p_limit, 40), 1), 100)
      ) r
    )
  );
end;
$function$;
