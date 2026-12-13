-- A game can be played without the two-minute rule (moves whenever): then nobody wins for the
-- other being away. The setting travels in the match state (leaveTimer: false).
create or replace function public.board_claim(p_match uuid)
returns boolean language plpgsql security definer set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
  gone integer;
begin
  if not exists (select 1 from public.board_players where match = p_match and user_id = uid and state = 'joined') then return false; end if;
  if (select (state ->> 'leaveTimer') = 'false' from public.board_matches where id = p_match) then return false; end if;
  update public.board_players set last_seen = now() where match = p_match and user_id = uid;
  select p.slot into gone from public.board_players p
  where p.match = p_match and p.user_id <> uid and p.state = 'joined' and p.last_seen < now() - interval '2 minutes'
  order by p.last_seen limit 1;
  if gone is null then return false; end if;
  update public.board_matches set status = 'done', result = 'left', loser_slot = gone, finished_at = now(), updated_at = now(), version = version + 1
  where id = p_match and status = 'playing';
  return found;
end;
$function$;
