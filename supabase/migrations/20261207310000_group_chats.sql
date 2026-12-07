-- Group chats: made by an admin or the owner, with a name, a logo (photo or GIF) and chosen people.
-- A group's room is 'grp:<id>'; only its members read and write it. The person who made it, and
-- admins, can rename it, change the logo and add or remove people; anyone can leave.

create table if not exists public.chat_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 48),
  logo_url text check (logo_url is null or char_length(logo_url) <= 300),
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.chat_group_members (
  group_id uuid not null references public.chat_groups (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index if not exists chat_group_members_user on public.chat_group_members (user_id);
alter table public.chat_groups enable row level security;
alter table public.chat_group_members enable row level security;

create or replace function private.group_member(p_room text, p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_room like 'grp:%' and p_user is not null
    and exists (select 1 from public.chat_group_members m where m.user_id = p_user and m.group_id::text = substr(p_room, 5));
$$;

drop policy if exists "members see their groups" on public.chat_groups;
create policy "members see their groups" on public.chat_groups for select to authenticated
  using (exists (select 1 from public.chat_group_members m where m.group_id = id and m.user_id = (select auth.uid())));
drop policy if exists "members see each other" on public.chat_group_members;
create policy "members see each other" on public.chat_group_members for select to authenticated
  using (private.group_member('grp:' || group_id::text, (select auth.uid())));

-- Messages of a group are for its members only.
drop policy if exists "Read chat messages" on public.chat_messages;
create policy "Read chat messages" on public.chat_messages for select to authenticated using (
  (
    (room not like 'dm:%' and room not like 'grp:%')
    or private.dm_member(room, (select auth.uid()))
    or private.group_member(room, (select auth.uid()))
  )
  and ((not hidden) or user_id = (select auth.uid()) or (select private.has_min_role('moderator'::public.app_role)))
);

-- A logo is a picture in the maker's own avatars folder.
create or replace function private.group_logo_ok(p_url text, p_user uuid)
returns boolean language sql immutable set search_path = '' as $$
  select p_url is null or (
    left(p_url, length('https://eahfdgqyjeyensmskvcg.supabase.co/storage/v1/object/public/avatars/' || p_user::text || '/'))
      = 'https://eahfdgqyjeyensmskvcg.supabase.co/storage/v1/object/public/avatars/' || p_user::text || '/'
    and p_url ~ '^[A-Za-z0-9:/._-]+$' and char_length(p_url) <= 300
  );
$$;

create or replace function private.group_manager(p_group uuid, p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.chat_groups g where g.id = p_group and g.created_by = p_user)
    or private.has_min_role('admin'::public.app_role);
$$;

create or replace function public.group_create(p_name text, p_logo text, p_members uuid[])
returns text language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  clean_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  gid uuid;
begin
  if uid is null or not private.has_min_role('admin'::public.app_role) then raise exception 'not_allowed'; end if;
  if char_length(clean_name) not between 2 and 48 then raise exception 'bad_name'; end if;
  if not private.group_logo_ok(nullif(p_logo, ''), uid) then raise exception 'bad_logo'; end if;
  if cardinality(coalesce(p_members, '{}')) > 200 then raise exception 'too_many'; end if;
  insert into public.chat_groups (name, logo_url, created_by) values (clean_name, nullif(p_logo, ''), uid) returning id into gid;
  insert into public.chat_group_members (group_id, user_id)
  select gid, p.id from public.profiles p where p.id = any (coalesce(p_members, '{}') || uid)
  on conflict do nothing;
  return 'grp:' || gid::text;
end;
$$;

create or replace function public.group_update(p_group uuid, p_name text, p_logo text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  clean_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
begin
  if uid is null or not private.group_manager(p_group, uid) then raise exception 'not_allowed'; end if;
  if char_length(clean_name) not between 2 and 48 then raise exception 'bad_name'; end if;
  -- An unchanged logo may sit in the maker's folder; a new one must be the editor's own.
  if p_logo is distinct from (select logo_url from public.chat_groups where id = p_group) and not private.group_logo_ok(nullif(p_logo, ''), uid) then
    raise exception 'bad_logo';
  end if;
  update public.chat_groups set name = clean_name, logo_url = nullif(p_logo, '') where id = p_group;
end;
$$;

create or replace function public.group_set_members(p_group uuid, p_add uuid[], p_remove uuid[])
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null or not private.group_manager(p_group, uid) then raise exception 'not_allowed'; end if;
  if cardinality(coalesce(p_add, '{}')) > 200 then raise exception 'too_many'; end if;
  insert into public.chat_group_members (group_id, user_id)
  select p_group, p.id from public.profiles p where p.id = any (coalesce(p_add, '{}'))
  on conflict do nothing;
  -- The maker stays in their group.
  delete from public.chat_group_members m
  where m.group_id = p_group and m.user_id = any (coalesce(p_remove, '{}'))
    and m.user_id <> (select created_by from public.chat_groups where id = p_group);
end;
$$;

create or replace function public.group_leave(p_group uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then return; end if;
  delete from public.chat_group_members where group_id = p_group and user_id = uid;
  -- A group nobody is left in goes away.
  delete from public.chat_groups g where g.id = p_group and not exists (select 1 from public.chat_group_members m where m.group_id = g.id);
end;
$$;

create or replace function public.group_info(p_group uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null or not private.group_member('grp:' || p_group::text, uid) then return null; end if;
  return (
    select jsonb_build_object(
      'id', g.id, 'name', g.name, 'logo', g.logo_url, 'created_by', g.created_by,
      'can_manage', private.group_manager(g.id, uid),
      'members', (select coalesce(jsonb_agg(private.public_card(m.user_id) order by m.added_at), '[]') from public.chat_group_members m where m.group_id = g.id)
    )
    from public.chat_groups g where g.id = p_group
  );
end;
$$;

revoke all on function public.group_create(text, text, uuid[]) from public, anon;
revoke all on function public.group_update(uuid, text, text) from public, anon;
revoke all on function public.group_set_members(uuid, uuid[], uuid[]) from public, anon;
revoke all on function public.group_leave(uuid) from public, anon;
revoke all on function public.group_info(uuid) from public, anon;
grant execute on function public.group_create(text, text, uuid[]) to authenticated;
grant execute on function public.group_update(uuid, text, text) to authenticated;
grant execute on function public.group_set_members(uuid, uuid[], uuid[]) to authenticated;
grant execute on function public.group_leave(uuid) to authenticated;
grant execute on function public.group_info(uuid) to authenticated;

-- Sending, reading and muting know about groups.
do $$
declare def text;
begin
  def := pg_get_functiondef('public.send_message(text, text, bigint, text)'::regprocedure);
  def := replace(def, E'  else\n    select * into room_row from public.chat_rooms where id = p_room;',
    E'  elsif p_room like ''grp:%'' then\n    if not private.group_member(p_room, uid) then\n      raise exception ''no_such_room'';\n    end if;\n  else\n    select * into room_row from public.chat_rooms where id = p_room;');
  if position('private.group_member(p_room, uid)' in def) = 0 then raise exception 'send_message patch did not apply'; end if;
  execute def;

  def := pg_get_functiondef('public.chat_mark_read(text)'::regprocedure);
  def := replace(def, E'  if p_room not like ''dm:%'' and not exists',
    E'  if p_room like ''grp:%'' and not private.group_member(p_room, uid) then return; end if;\n  if p_room not like ''dm:%'' and p_room not like ''grp:%'' and not exists');
  if position('group_member' in def) = 0 then raise exception 'chat_mark_read patch did not apply'; end if;
  execute def;

  def := pg_get_functiondef('public.chat_mute(text, timestamptz)'::regprocedure);
  def := replace(def, E'  if p_room not like ''dm:%'' and not exists',
    E'  if p_room like ''grp:%'' and not private.group_member(p_room, uid) then return; end if;\n  if p_room not like ''dm:%'' and p_room not like ''grp:%'' and not exists');
  if position('group_member' in def) = 0 then raise exception 'chat_mute patch did not apply'; end if;
  execute def;
end $$;

-- The chats list shows one's groups between the public rooms and private chats.
create or replace function public.chat_threads()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then return null; end if;
  return (
    with mine as (
      select r.id as room, r.sort, null::uuid as partner, null::uuid as grp from public.chat_rooms r
      union all
      select 'grp:' || gm.group_id::text, 500, null::uuid, gm.group_id from public.chat_group_members gm where gm.user_id = uid
      union all
      select distinct m.room, 1000, case when split_part(m.room, ':', 2)::uuid = uid then split_part(m.room, ':', 3)::uuid else split_part(m.room, ':', 2)::uuid end, null::uuid
      from public.chat_messages m
      where m.room like 'dm:%' and private.dm_member(m.room, uid)
    ),
    threads as (
      select t.room, t.sort, t.partner, t.grp,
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
      'room', room,
      'kind', case when grp is not null then 'group' when partner is null then 'room' else 'dm' end,
      'partner', case when partner is null then null else private.public_card(partner) end,
      'group', case when grp is null then null else (select jsonb_build_object('id', g.id, 'name', g.name, 'logo', g.logo_url) from public.chat_groups g where g.id = grp) end,
      'last', last, 'unread', least(unread, 99),
      'muted_until', (select cr.muted_until from public.chat_reads cr where cr.user_id = uid and cr.room = threads.room and cr.muted_until > now())
    ) order by case when grp is null and partner is null then 0 else 1 end, case when grp is null and partner is null then sort else 0 end, (last->>'at') desc nulls last), '[]')
    from threads
  );
end;
$$;

-- Group rooms in the messages' room format.
alter table public.chat_messages drop constraint chat_messages_room_check;
alter table public.chat_messages add constraint chat_messages_room_check check (room ~ '^[a-z0-9_]{2,24}$' or room ~ '^dm:[0-9a-f-]{36}:[0-9a-f-]{36}$' or room ~ '^grp:[0-9a-f-]{36}$');

-- Whoever manages a group can delete it, with its messages.
create or replace function public.group_delete(p_group uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null or not private.group_manager(p_group, uid) then raise exception 'not_allowed'; end if;
  delete from public.chat_messages where room = 'grp:' || p_group::text;
  delete from public.chat_reads where room = 'grp:' || p_group::text;
  delete from public.chat_groups where id = p_group;
end;
$$;
revoke all on function public.group_delete(uuid) from public, anon;
grant execute on function public.group_delete(uuid) to authenticated;
