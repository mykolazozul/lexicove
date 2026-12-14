-- An online game nobody has moved in yet: a player leaving it is noted, it leaves their list of
-- games, and once every person in it has left it's cancelled (nobody wins or loses).
alter table public.board_matches add column if not exists left_early uuid[] not null default '{}';

create or replace function public.board_abandon(p_match uuid)
returns boolean
language plpgsql
security definer
set search_path to ''
as $function$
declare
  uid uuid := (select auth.uid());
  m public.board_matches;
begin
  select * into m from public.board_matches where id = p_match for update;
  if m.id is null or m.status <> 'playing' or coalesce((m.state ->> 'turns')::integer, 0) > 0 then return false; end if;
  if not exists (select 1 from public.board_players where match = p_match and user_id = uid and state = 'joined') then return false; end if;
  if not (uid = any (m.left_early)) then
    m.left_early := m.left_early || uid;
    update public.board_matches set left_early = m.left_early where id = p_match;
  end if;
  -- Everyone gone before the first move: the game is called off.
  if not exists (select 1 from public.board_players p where p.match = p_match and p.state = 'joined' and not (p.user_id = any (m.left_early))) then
    update public.board_matches set status = 'cancelled', finished_at = now(), updated_at = now(), version = version + 1 where id = p_match;
  end if;
  return true;
end;
$function$;

revoke all on function public.board_abandon(uuid) from public, anon;
grant execute on function public.board_abandon(uuid) to authenticated;

-- My games: one I left before anyone moved isn't listed (unless it has since begun).
create or replace function public.board_mine()
returns jsonb
language sql
stable security definer
set search_path to ''
as $function$
  select coalesce(jsonb_agg(x order by x->>'updated_at' desc), '[]') from (
    select jsonb_build_object('id', m.id, 'game', m.game, 'variant', m.variant, 'status', m.status, 'updated_at', m.updated_at,
      'my_turn', m.status = 'playing' and (m.slots[m.next + 1] = (select auth.uid())::text or (m.slots[m.next + 1] = 'bot' and m.host = (select auth.uid()))),
      'others', (select coalesce(jsonb_agg(private.public_card(o.user_id)), '[]') from public.board_players o where o.match = m.id and o.user_id <> (select auth.uid())),
      'bots', cardinality(array_positions(m.slots, 'bot')),
      'level', coalesce(m.state->>'level', 'normal')) as x
    from public.board_players p join public.board_matches m on m.id = p.match
    where p.user_id = (select auth.uid()) and p.state = 'joined'
      and not ((select auth.uid()) = any (m.left_early) and coalesce((m.state ->> 'turns')::integer, 0) = 0)
      and (
        (m.status in ('lobby', 'playing') and m.updated_at > now() - interval '7 days')
        or (m.status = 'done' and m.rematch is null and m.finished_at > now() - interval '3 days'
            and exists (select 1 from public.board_players o where o.match = m.id and o.user_id <> (select auth.uid())))
      )
    order by m.updated_at desc limit 20
  ) t;
$function$;
