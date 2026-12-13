-- My games: the ones going on (or waiting for friends), and the ones finished in the last three
-- days without a rematch yet, so the same people can play again from the games page.
create or replace function public.board_mine()
returns jsonb language sql stable security definer set search_path = '' as $function$
  select coalesce(jsonb_agg(x order by x->>'updated_at' desc), '[]') from (
    select jsonb_build_object('id', m.id, 'game', m.game, 'variant', m.variant, 'status', m.status, 'updated_at', m.updated_at,
      'my_turn', m.status = 'playing' and (m.slots[m.next + 1] = (select auth.uid())::text or (m.slots[m.next + 1] = 'bot' and m.host = (select auth.uid()))),
      'others', (select coalesce(jsonb_agg(private.public_card(o.user_id)), '[]') from public.board_players o where o.match = m.id and o.user_id <> (select auth.uid()))) as x
    from public.board_players p join public.board_matches m on m.id = p.match
    where p.user_id = (select auth.uid()) and p.state = 'joined'
      and (
        (m.status in ('lobby', 'playing') and m.updated_at > now() - interval '7 days')
        or (m.status = 'done' and m.rematch is null and m.finished_at > now() - interval '3 days'
            and exists (select 1 from public.board_players o where o.match = m.id and o.user_id <> (select auth.uid())))
      )
    order by m.updated_at desc limit 20
  ) t;
$function$;
