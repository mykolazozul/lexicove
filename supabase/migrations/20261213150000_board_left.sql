-- A technical win when the other player leaves a game without resigning (closes it, loses the
-- connection). Every player's page says "still here" every 20 seconds (board_ping; a move counts
-- too). Two minutes without a word from the other side and the player
-- still there may claim the game (board_claim); the one who left loses (result 'left').

alter table public.board_players add column if not exists last_seen timestamptz not null default now();

alter table public.board_matches drop constraint if exists board_matches_result_check;
alter table public.board_matches add constraint board_matches_result_check check (result in ('over', 'resigned', 'timeout', 'left'));

create or replace function public.board_ping(p_match uuid)
returns void language sql security definer set search_path = '' as $$
  update public.board_players set last_seen = now()
  where match = p_match and user_id = (select auth.uid()) and state = 'joined' and last_seen < now() - interval '10 seconds';
$;

create or replace function public.board_claim(p_match uuid)
returns boolean language plpgsql security definer set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
  gone integer;
begin
  if not exists (select 1 from public.board_players where match = p_match and user_id = uid and state = 'joined') then return false; end if;
  update public.board_players set last_seen = now() where match = p_match and user_id = uid;
  -- The other player who has been silent longest, if silent two minutes or more.
  select p.slot into gone from public.board_players p
  where p.match = p_match and p.user_id <> uid and p.state = 'joined' and p.last_seen < now() - interval '2 minutes'
  order by p.last_seen limit 1;
  if gone is null then return false; end if;
  update public.board_matches set status = 'done', result = 'left', loser_slot = gone, finished_at = now(), updated_at = now(), version = version + 1
  where id = p_match and status = 'playing';
  return found;
end;
$function$;

-- The match for the page, with each player's last sign of life. (Looking doesn't count: it would
-- change a player row that every other screen reloads on.)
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
    'watching', not exists (select 1 from public.board_players where match = p_match and user_id = (select auth.uid())),
    'watchers', (select coalesce(jsonb_agg(private.public_card(w.user_id) order by w.created_at), '[]') from public.board_watchers w where w.match = p_match and w.opened_at is not null),
    'players', (
      select coalesce(jsonb_agg(jsonb_build_object('user', private.public_card(p.user_id), 'slot', p.slot, 'state', p.state, 'last_seen', p.last_seen) order by p.slot), '[]')
      from public.board_players p where p.match = p_match
    )
  );
end;
$function$;

-- A move is a sign of life too.
create or replace function private.board_touch() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.board_players set last_seen = now() where match = new.id and user_id = (select auth.uid());
  return new;
end;
$$;
drop trigger if exists board_touch on public.board_matches;
create trigger board_touch after update of version on public.board_matches for each row execute function private.board_touch();

do $$
declare f text;
begin
  foreach f in array array['board_ping(uuid)', 'board_claim(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
