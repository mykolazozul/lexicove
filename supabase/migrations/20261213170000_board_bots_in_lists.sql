-- The bots in a match (how many, and how strong), so the lists of games and the invites can
-- show their faces next to the people.
create or replace function public.board_mine()
returns jsonb language sql stable security definer set search_path = '' as $function$
  select coalesce(jsonb_agg(x order by x->>'updated_at' desc), '[]') from (
    select jsonb_build_object('id', m.id, 'game', m.game, 'variant', m.variant, 'status', m.status, 'updated_at', m.updated_at,
      'my_turn', m.status = 'playing' and (m.slots[m.next + 1] = (select auth.uid())::text or (m.slots[m.next + 1] = 'bot' and m.host = (select auth.uid()))),
      'others', (select coalesce(jsonb_agg(private.public_card(o.user_id)), '[]') from public.board_players o where o.match = m.id and o.user_id <> (select auth.uid())),
      'bots', cardinality(array_positions(m.slots, 'bot')),
      'level', coalesce(m.state->>'level', 'normal')) as x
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

create or replace function public.board_invites()
returns jsonb language sql stable security definer set search_path = '' as $function$
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'game', m.game, 'variant', m.variant, 'host', private.public_card(m.host), 'created_at', m.created_at,
    'bots', cardinality(array_positions(m.slots, 'bot')), 'level', coalesce(m.state->>'level', 'normal')) order by m.created_at desc), '[]')
  from public.board_players p join public.board_matches m on m.id = p.match
  where p.user_id = (select auth.uid()) and p.state = 'invited' and m.status = 'lobby' and m.created_at > now() - interval '15 minutes';
$function$;
