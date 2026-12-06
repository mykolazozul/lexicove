-- The notification list says where an invite to a game stands now: still open, joined, declined,
-- the time to join has run out (ten minutes), the game started without me, finished, cancelled.
-- And a game's records by setup: mine and the best of my friends', for every setup either has.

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
          n.data, n.created_at, n.read_at is not null as read,
          case when n.kind = 'room_invite' then (
            select case
              when g.id is null then 'gone'
              when p.state = 'declined' then 'declined'
              when p.state = 'left' then 'left'
              when g.status = 'cancelled' then 'cancelled'
              when g.status = 'done' then 'finished'
              when g.status = 'playing' then case when p.state = 'joined' then 'playing' else 'started' end
              when g.created_at < now() - interval '10 minutes' then 'expired'
              when p.state = 'joined' then 'joined'
              else 'open'
            end
            from (select 1) one
            left join public.game_rooms g on g.id = (n.data->>'room')::uuid
            left join public.game_room_players p on p.room = g.id and p.user_id = uid
          ) end as status
        from public.notes n
        where n.user_id = uid
        order by n.created_at desc
        limit least(greatest(coalesce(p_limit, 40), 1), 100)
      ) r
    )
  );
end;
$function$;

create or replace function public.game_records(p_game text)
returns jsonb language plpgsql stable security definer set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
  lower_better boolean;
begin
  if uid is null then return null; end if;
  if not (p_game = any (private.game_ids())) then raise exception 'bad_game'; end if;
  lower_better := private.game_lower(p_game);
  return (
    with friends as (
      select case when f.requester = uid then f.addressee else f.requester end as id
      from public.friendships f where f.status = 'accepted' and uid in (f.requester, f.addressee)
    ),
    setups as (
      select distinct b.variant from public.game_bests b
      where b.game = p_game and (b.user_id = uid or b.user_id in (select id from friends))
    )
    select coalesce(jsonb_agg(jsonb_build_object(
      'variant', s.variant,
      'mine', (select b.score from public.game_bests b where b.user_id = uid and b.game = p_game and b.variant = s.variant),
      'friend', (
        select jsonb_build_object('score', b.score, 'user', private.public_card(b.user_id))
        from public.game_bests b
        where b.game = p_game and b.variant = s.variant and b.user_id in (select id from friends)
        order by case when lower_better then b.score end asc, case when not lower_better then b.score end desc, b.updated_at
        limit 1
      )
    ) order by s.variant), '[]')
    from setups s
  );
end;
$function$;
revoke all on function public.game_records(text) from public, anon;
grant execute on function public.game_records(text) to authenticated;
