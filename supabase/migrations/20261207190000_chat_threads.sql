-- The chats page as a messenger: every conversation (the public rooms and my private chats) with
-- its last message and how many came since I last looked, newest first.

create table if not exists public.chat_reads (
  user_id uuid not null references auth.users (id) on delete cascade,
  room text not null,
  read_at timestamptz not null default now(),
  primary key (user_id, room)
);
alter table public.chat_reads enable row level security;
drop policy if exists "own reads" on public.chat_reads;
create policy "own reads" on public.chat_reads for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.chat_threads()
returns jsonb language plpgsql stable security definer set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then return null; end if;
  return (
    with mine as (
      select r.id as room, r.sort, null::uuid as partner from public.chat_rooms r
      union all
      select distinct m.room, 1000, case when split_part(m.room, ':', 2)::uuid = uid then split_part(m.room, ':', 3)::uuid else split_part(m.room, ':', 2)::uuid end
      from public.chat_messages m
      where m.room like 'dm:%' and private.dm_member(m.room, uid)
    ),
    threads as (
      select t.room, t.sort, t.partner,
        (select jsonb_build_object('body', case when m.deleted_at is not null then '' else left(m.body, 140) end, 'image', m.image_url is not null,
            'deleted', m.deleted_at is not null, 'user', m.user_id, 'at', m.created_at)
         from public.chat_messages m
         where m.room = t.room and (not m.hidden or m.user_id = uid)
         order by m.id desc limit 1) as last,
        (select count(*) from public.chat_messages m
         where m.room = t.room and m.user_id <> uid and not m.hidden and m.deleted_at is null
           and m.created_at > coalesce((select cr.read_at from public.chat_reads cr where cr.user_id = uid and cr.room = t.room), now() - interval '7 days')) as unread
      from mine t
    )
    select coalesce(jsonb_agg(jsonb_build_object(
      'room', room, 'kind', case when partner is null then 'room' else 'dm' end,
      'partner', case when partner is null then null else private.public_card(partner) end,
      'last', last, 'unread', least(unread, 99)
    ) order by case when partner is null then 0 else 1 end, sort, (last->>'at') desc nulls last), '[]')
    from threads
  );
end;
$function$;
revoke all on function public.chat_threads() from public, anon;
grant execute on function public.chat_threads() to authenticated;

-- I've looked at a conversation: what came before now is read.
create or replace function public.chat_mark_read(p_room text)
returns void language plpgsql security definer set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null or p_room is null or length(p_room) > 120 then return; end if;
  if p_room like 'dm:%' and not private.dm_member(p_room, uid) then return; end if;
  if p_room not like 'dm:%' and not exists (select 1 from public.chat_rooms where id = p_room) then return; end if;
  insert into public.chat_reads (user_id, room, read_at) values (uid, p_room, now())
  on conflict (user_id, room) do update set read_at = now();
end;
$function$;
revoke all on function public.chat_mark_read(text) from public, anon;
grant execute on function public.chat_mark_read(text) to authenticated;
