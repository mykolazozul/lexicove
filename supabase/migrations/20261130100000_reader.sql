-- The reader (src/pages/ReaderPage.tsx): books and photographed pages, read with a tap to
-- translate. Signed-in users only. Each book is kept where its owner chose: on the device
-- (only this table's row is here, for the progress) or in the cloud (the file in the private
-- "books" bucket, up to a quota per user).

create table public.reader_docs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 300),
  author text not null default '' check (char_length(author) <= 300),
  kind text not null check (kind in ('epub', 'mobi', 'fb2', 'pdf', 'txt', 'html', 'docx', 'photos')),
  place text not null check (place in ('device', 'cloud')),
  -- The file's name in the bucket ("<user>/<id>.<ext>"), for cloud books.
  file_path text check (file_path is null or file_path like (user_id::text || '/%')),
  size_bytes bigint not null default 0 check (size_bytes >= 0),
  -- Photographed pages: the text read from them (the photos themselves stay where the book is).
  pages jsonb check (pages is null or (jsonb_typeof(pages) = 'array' and octet_length(pages::text) <= 2000000)),
  -- Where the reading stopped: { chapter, block, share }.
  progress jsonb not null default '{}'::jsonb check (octet_length(progress::text) <= 2000),
  words_added integer not null default 0 check (words_added >= 0),
  created_at timestamptz not null default now(),
  opened_at timestamptz not null default now()
);

create index reader_docs_user on public.reader_docs (user_id, opened_at desc);

alter table public.reader_docs enable row level security;

create policy "own docs: read" on public.reader_docs for select to authenticated using (user_id = (select auth.uid()));
create policy "own docs: add" on public.reader_docs for insert to authenticated
  with check (user_id = (select auth.uid()) and not coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false));
create policy "own docs: change" on public.reader_docs for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own docs: delete" on public.reader_docs for delete to authenticated using (user_id = (select auth.uid()));

-- At most 200 books or photo sets per person.
create function private.reader_docs_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.reader_docs where user_id = new.user_id) >= 200 then
    raise exception 'too_many_docs' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger reader_docs_limit before insert on public.reader_docs for each row execute function private.reader_docs_limit();

-- ---------- Cloud books ----------

-- Private: only the owner reads their files, through signed requests of their own session.
insert into storage.buckets (id, name, public, file_size_limit)
values ('books', 'books', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = 52428800;

/** Bytes a person keeps in Storage (books and chat pictures). */
create function private.storage_used(p_user uuid) returns bigint
language sql stable security definer set search_path = '' as $$
  select coalesce(sum((o.metadata ->> 'size')::bigint), 0)::bigint from storage.objects o where o.owner = p_user;
$$;

/** 150 MB of books per person in the cloud; the free plan has 1 GB for everyone. */
create function private.books_room_left() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(sum((o.metadata ->> 'size')::bigint), 0) < 157286400
  from storage.objects o where o.bucket_id = 'books' and o.owner = auth.uid();
$$;

-- Storage policies run as the signed-in user, who must be able to call the quota check.
grant usage on schema private to authenticated;
grant execute on function private.books_room_left() to authenticated;

create policy "books: own read" on storage.objects for select to authenticated
  using (bucket_id = 'books' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "books: own upload" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'books'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and not coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false)
    and private.books_room_left()
  );
create policy "books: own delete" on storage.objects for delete to authenticated
  using (bucket_id = 'books' and (storage.foldername(name))[1] = (select auth.uid())::text);

/** The reader shows how much of the cloud room is used. */
create function public.reader_cloud_usage() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'used', coalesce(sum((o.metadata ->> 'size')::bigint), 0),
    'limit', 157286400
  )
  from storage.objects o where o.bucket_id = 'books' and o.owner = auth.uid();
$$;
revoke execute on function public.reader_cloud_usage() from public, anon;
grant execute on function public.reader_cloud_usage() to authenticated;

-- ---------- Word look-ups (supabase/functions/lookup) ----------

-- Answers of the AI for a word in a sentence, shared by everyone: the same question costs
-- nothing the second time. Only the function reads and writes it.
create table public.lookup_cache (
  key text primary key check (char_length(key) = 64),
  result jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.lookup_cache enable row level security;
revoke all on public.lookup_cache from anon, authenticated;

-- AI look-ups per person per day, so the free quota lasts for everyone.
create table public.lookup_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default current_date,
  count integer not null default 0,
  primary key (user_id, day)
);
alter table public.lookup_usage enable row level security;
revoke all on public.lookup_usage from anon, authenticated;

/** Counts one AI look-up; false once the person has used today's share. */
create function public.lookup_take(p_user uuid, p_limit integer) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  used integer;
begin
  insert into public.lookup_usage as u (user_id, day, count) values (p_user, current_date, 1)
  on conflict (user_id, day) do update set count = u.count + 1
  returning count into used;
  return used <= p_limit;
end;
$$;
revoke execute on function public.lookup_take(uuid, integer) from public, anon, authenticated;
grant execute on function public.lookup_take(uuid, integer) to service_role;

-- ---------- Admin: memory used by each person ----------

create function public.admin_storage()
returns table (
  user_id uuid,
  email text,
  name text,
  storage_bytes bigint,
  books_bytes bigint,
  files bigint,
  database_bytes bigint,
  words bigint,
  docs bigint
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_role('admin');
  return query
    select
      u.id,
      u.email::text,
      coalesce(p.display_name, p.username, '')::text,
      coalesce(st.bytes, 0)::bigint,
      coalesce(st.books, 0)::bigint,
      coalesce(st.files, 0)::bigint,
      (
        coalesce((select sum(pg_column_size(w.*)) from public.words w where w.user_id = u.id), 0)
        + coalesce((select sum(pg_column_size(r.*)) from public.rules r where r.user_id = u.id), 0)
        + coalesce((select sum(pg_column_size(wp.*)) from public.word_progress wp where wp.user_id = u.id), 0)
        + coalesce((select sum(pg_column_size(m.*)) from public.chat_messages m where m.user_id = u.id), 0)
        + coalesce((select sum(pg_column_size(d.*)) from public.reader_docs d where d.user_id = u.id), 0)
        + coalesce((select sum(pg_column_size(p2.*)) from public.profiles p2 where p2.id = u.id), 0)
      )::bigint,
      (select count(*) from public.words w where w.user_id = u.id),
      (select count(*) from public.reader_docs d where d.user_id = u.id)
    from auth.users u
    left join public.profiles p on p.id = u.id
    left join lateral (
      select
        sum((o.metadata ->> 'size')::bigint) as bytes,
        sum(case when o.bucket_id = 'books' then (o.metadata ->> 'size')::bigint else 0 end) as books,
        count(*) as files
      from storage.objects o
      where o.owner = u.id
    ) st on true
    where not coalesce(u.is_anonymous, false)
    order by 4 desc, 7 desc, u.created_at;
end;
$$;
revoke execute on function public.admin_storage() from public, anon;
grant execute on function public.admin_storage() to authenticated;

-- Helpers stay helpers: nobody calls them directly.
revoke execute on function private.storage_used(uuid) from public, anon, authenticated;
revoke execute on function private.reader_docs_limit() from public, anon, authenticated;
revoke execute on function private.books_room_left() from public, anon;
