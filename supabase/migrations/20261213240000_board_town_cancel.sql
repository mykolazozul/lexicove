-- Town: whoever put a trade to someone can take it back while it waits for an answer, even though
-- the answer (the move) is the other player's.
create or replace function public.board_move(p_match uuid, p_version integer, p_state jsonb, p_next integer, p_over boolean, p_left_ms integer)
returns integer language plpgsql security definer set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
  m public.board_matches;
  seat text;
  offerer text;
begin
  select * into m from public.board_matches where id = p_match for update;
  if m.id is null or m.status <> 'playing' then raise exception 'match_gone'; end if;
  if m.game = 'battleship' then raise exception 'bad_state'; end if;
  if m.version <> p_version then raise exception 'stale'; end if;
  seat := m.slots[m.next + 1];
  offerer := case when m.game = 'town' and (m.state #>> '{g,offer,from}') ~ '^[0-9]+$' then m.slots[(m.state #>> '{g,offer,from}')::integer + 1] end;
  if not (seat = uid::text or (seat = 'bot' and m.host = uid) or offerer = uid::text) then raise exception 'not_your_turn'; end if;
  if p_next is null or p_next < 0 or p_next >= array_length(m.slots, 1) then raise exception 'bad_state'; end if;
  if jsonb_typeof(p_state) <> 'object' or length(p_state::text) > 200000 then raise exception 'bad_state'; end if;
  update public.board_matches set
    state = p_state, next = p_next, version = version + 1, updated_at = now(),
    deadline = case when p_left_ms is null or p_over then null else now() + make_interval(secs => greatest(p_left_ms, 0) / 1000.0) end,
    status = case when p_over then 'done' else status end,
    result = case when p_over then 'over' else result end,
    finished_at = case when p_over then now() else finished_at end
  where id = p_match;
  return m.version + 1;
end;
$function$;
