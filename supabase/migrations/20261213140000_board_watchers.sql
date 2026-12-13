-- Watching a friend's game: a player can invite friends to watch. Watchers see the board, the
-- players and the game chat live, and can send reactions; they can't move or write. A sea
-- battle's fleets stay hidden from them (board_secrets is readable by its owner only).

create table if not exists public.board_watchers (
  match uuid not null references public.board_matches (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  invited_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  opened_at timestamptz,
  primary key (match, user_id)
);
create index if not exists board_watchers_user_idx on public.board_watchers (user_id, created_at desc);
alter table public.board_watchers enable row level security;
drop policy if exists "watchers see their invites" on public.board_watchers;
create policy "watchers see their invites" on public.board_watchers for select to authenticated using (user_id = (select auth.uid()));

do $$ begin
  alter publication supabase_realtime add table public.board_watchers;
exception when duplicate_object then null; end $$;

-- Players and watchers may read a match (its row, its players, its chat); only players act.
create or replace function private.in_board(p_match uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.board_players where match = p_match and user_id = (select auth.uid()))
    or exists (select 1 from public.board_watchers where match = p_match and user_id = (select auth.uid()));
$$;

create or replace function public.board_invite_watchers(p_match uuid, p_friends uuid[])
returns integer language plpgsql security definer set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
  added integer := 0;
  friend uuid;
begin
  if not exists (select 1 from public.board_players p join public.board_matches m on m.id = p.match
    where p.match = p_match and p.user_id = uid and p.state = 'joined' and m.status in ('lobby', 'playing')) then
    raise exception 'match_gone';
  end if;
  if coalesce(array_length(p_friends, 1), 0) < 1 or array_length(p_friends, 1) > 10 then raise exception 'bad_players'; end if;
  if (select count(*) from public.board_watchers where match = p_match) + array_length(p_friends, 1) > 20 then raise exception 'too_fast'; end if;
  foreach friend in array p_friends loop
    continue when friend = uid or exists (select 1 from public.board_players where match = p_match and user_id = friend);
    if not exists (
      select 1 from public.friendships f
      where f.status = 'accepted' and least(f.requester, f.addressee) = least(uid, friend) and greatest(f.requester, f.addressee) = greatest(uid, friend)
    ) then
      raise exception 'not_friends';
    end if;
    insert into public.board_watchers (match, user_id, invited_by) values (p_match, friend, uid) on conflict do nothing;
    if found then added := added + 1; end if;
  end loop;
  return added;
end;
$function$;

-- Invites to watch that are still worth a look: the game isn't over and the page wasn't opened.
create or replace function public.board_watch_invites()
returns jsonb language sql stable security definer set search_path = '' as $function$
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'game', m.game, 'variant', m.variant, 'host', private.public_card(w.invited_by), 'created_at', w.created_at) order by w.created_at desc), '[]')
  from public.board_watchers w join public.board_matches m on m.id = w.match
  where w.user_id = (select auth.uid()) and w.opened_at is null and m.status in ('lobby', 'playing') and w.created_at > now() - interval '30 minutes';
$function$;

create or replace function public.board_watch_seen(p_match uuid)
returns void language sql security definer set search_path = '' as $$
  update public.board_watchers set opened_at = coalesce(opened_at, now()) where match = p_match and user_id = (select auth.uid());
$$;

-- The match for the page, now with its watchers and whether I am one of them.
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
      select coalesce(jsonb_agg(jsonb_build_object('user', private.public_card(p.user_id), 'slot', p.slot, 'state', p.state) order by p.slot), '[]')
      from public.board_players p where p.match = p_match
    )
  );
end;
$function$;

do $$
declare f text;
begin
  foreach f in array array['board_invite_watchers(uuid, uuid[])', 'board_watch_invites()', 'board_watch_seen(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
