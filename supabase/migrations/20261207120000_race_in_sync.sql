-- The speed duel in step on every screen: the state now carries the server's clock, so each
-- player counts time the same way whatever their device's clock says; and there are 2.5 seconds
-- between words, long enough to see who was first and the right answer before the next opens.

create or replace function public.game_race_state(p_room uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when private.in_room(p_room) then jsonb_build_object(
    'now', now(),
    'rows', (
      select coalesce(jsonb_agg(jsonb_build_object('q', q, 'opens_at', opens_at, 'closed_at', closed_at, 'winner', winner, 'wrong', wrong) order by q), '[]')
      from public.game_room_race where room = p_room
    )
  ) end;
$$;

do $$
declare def text;
begin
  def := pg_get_functiondef('private.race_next(uuid, integer)'::regprocedure);
  def := replace(def, $q$now() + interval '1.5 seconds'$q$, $q$now() + interval '2.5 seconds'$q$);
  if position($q$'2.5 seconds'$q$ in def) = 0 then raise exception 'gap patch did not apply'; end if;
  execute def;
end $$;
