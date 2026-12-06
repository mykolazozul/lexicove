-- The notification list (the bell in the header): every note kept, read or not. seen_at stays what
-- it was (the pop-up was shown); read_at is the list's own "read" mark. More things leave a note:
-- a friend request, a request accepted, an achievement opened.

alter table public.notes add column if not exists read_at timestamptz;
create index if not exists notes_unread_idx on public.notes (user_id) where read_at is null;

-- A friend request: a note for who it was sent to; accepted: a note for who sent it.
create or replace function private.friend_note()
returns trigger language plpgsql security definer set search_path = '' as $function$
begin
  if tg_op = 'INSERT' and new.status = 'pending' then
    insert into public.notes (user_id, kind, from_user) values (new.addressee, 'friend_request', new.requester);
  elsif tg_op = 'UPDATE' and old.status = 'pending' and new.status = 'accepted' then
    insert into public.notes (user_id, kind, from_user) values (new.requester, 'friend_accepted', new.addressee);
  end if;
  return new;
end;
$function$;
drop trigger if exists friendships_note on public.friendships;
create trigger friendships_note after insert or update of status on public.friendships
for each row execute function private.friend_note();

-- An achievement opened: a note for oneself (already seen: the app shows it on the spot).
create or replace function private.achievement_note()
returns trigger language plpgsql security definer set search_path = '' as $function$
begin
  insert into public.notes (user_id, kind, from_user, data, seen_at) values (new.user_id, 'achievement', null, jsonb_build_object('id', new.achievement_id), now());
  return new;
end;
$function$;
drop trigger if exists user_achievements_note on public.user_achievements;
create trigger user_achievements_note after insert on public.user_achievements
for each row execute function private.achievement_note();

-- My notes, newest first, with who they're from. Notes older than 60 days are let go.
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
        select n.id, n.kind, n.from_user as "from", p.display_name as name, p.username, n.data, n.created_at, n.read_at is not null as read
        from public.notes n left join public.profiles p on p.id = n.from_user
        where n.user_id = uid
        order by n.created_at desc
        limit least(greatest(coalesce(p_limit, 40), 1), 100)
      ) r
    )
  );
end;
$function$;
revoke all on function public.my_notes(integer) from public, anon;
grant execute on function public.my_notes(integer) to authenticated;

-- Marks notes read: the ones given, or all of them.
create or replace function public.notes_read(p_ids bigint[] default null)
returns void language sql security definer set search_path = '' as $function$
  update public.notes set read_at = now(), seen_at = coalesce(seen_at, now())
  where user_id = (select auth.uid()) and read_at is null and (p_ids is null or id = any (p_ids));
$function$;
revoke all on function public.notes_read(bigint[]) from public, anon;
grant execute on function public.notes_read(bigint[]) to authenticated;
