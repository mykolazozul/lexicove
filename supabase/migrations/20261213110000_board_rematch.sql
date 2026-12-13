-- One rematch per finished game. Whoever asks first creates the new match and it is linked to
-- the old one; anyone else asking joins that same match instead of opening a lobby of their own.
-- The old match's row is locked while this runs, so two players pressing at the same moment
-- still end up in one match. Once everyone is in, it starts at once.

alter table public.board_matches add column if not exists rematch uuid references public.board_matches (id) on delete set null;

create or replace function public.board_rematch(p_match uuid, p_state jsonb, p_next integer)
returns uuid language plpgsql security definer set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
  old public.board_matches;
  new_id uuid;
  i integer;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  select * into old from public.board_matches where id = p_match for update;
  if old.id is null or old.status <> 'done' then raise exception 'match_gone'; end if;
  if not exists (select 1 from public.board_players where match = p_match and user_id = uid and state = 'joined') then raise exception 'match_gone'; end if;

  -- Someone asked first: join their match.
  if old.rematch is not null then
    new_id := old.rematch;
    update public.board_players set state = 'joined' where match = new_id and user_id = uid and state = 'invited';
    if not exists (select 1 from public.board_players where match = new_id and state <> 'joined') then
      update public.board_matches set status = 'playing', started_at = now(), updated_at = now() where id = new_id and status = 'lobby';
    end if;
    return new_id;
  end if;

  if jsonb_typeof(p_state) <> 'object' or length(p_state::text) > 200000 then raise exception 'bad_state'; end if;
  if old.game = 'battleship' and (p_state #> '{g,fleets}') is distinct from '[null, null]'::jsonb then raise exception 'bad_state'; end if;
  if p_next is null or p_next < 0 or p_next >= array_length(old.slots, 1) then raise exception 'bad_state'; end if;

  insert into public.board_matches (host, game, variant, slots, next, state)
  values (uid, old.game, old.variant, old.slots, p_next, p_state) returning id into new_id;
  for i in 1 .. array_length(old.slots, 1) loop
    continue when old.slots[i] = 'bot';
    insert into public.board_players (match, user_id, slot, state)
    values (new_id, old.slots[i]::uuid, i - 1, case when old.slots[i] = uid::text then 'joined' else 'invited' end);
  end loop;
  update public.board_matches set rematch = new_id, updated_at = now() where id = p_match;
  return new_id;
end;
$function$;

-- The match page also learns about a rematch, to offer it to whoever hasn't asked yet.
create or replace function public.board_state(p_match uuid)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare
  m public.board_matches;
begin
  if not private.in_board(p_match) then return null; end if;
  select * into m from public.board_matches where id = p_match;
  if m.status = 'lobby' and m.created_at < now() - interval '15 minutes' then
    update public.board_matches set status = 'cancelled', finished_at = now() where id = p_match returning * into m;
  end if;
  return jsonb_build_object(
    'id', m.id, 'host', m.host, 'game', m.game, 'variant', m.variant, 'slots', m.slots, 'next', m.next, 'state', m.state,
    'status', m.status, 'result', m.result, 'loser_slot', m.loser_slot, 'version', m.version, 'deadline', m.deadline,
    'created_at', m.created_at, 'now', now(), 'me', (select auth.uid()),
    'rematch', m.rematch,
    'rematch_by', (select r.host from public.board_matches r where r.id = m.rematch),
    'players', (
      select coalesce(jsonb_agg(jsonb_build_object('user', private.public_card(p.user_id), 'slot', p.slot, 'state', p.state) order by p.slot), '[]')
      from public.board_players p where p.match = p_match
    )
  );
end;
$function$;

revoke all on function public.board_rematch(uuid, jsonb, integer) from public, anon;
grant execute on function public.board_rematch(uuid, jsonb, integer) to authenticated;
