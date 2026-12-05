-- Links to a book, a place in it, or a quote from it (/s/<token>), made by the book's owner to
-- send to friends. Anyone with the link sees what was shared (title, author, the quote); a
-- signed-in friend can add a cloud book to their own shelf (supabase/functions/reader-share).

create table public.reader_shares (
  token text primary key default translate(encode(extensions.gen_random_bytes(9), 'base64'), '+/', '-_'),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  doc_id uuid not null references public.reader_docs (id) on delete cascade,
  quote text not null default '' check (char_length(quote) <= 1200),
  chapter integer not null default 0 check (chapter >= 0),
  block integer not null default 0 check (block >= 0),
  created_at timestamptz not null default now()
);
create index reader_shares_doc on public.reader_shares (doc_id);

alter table public.reader_shares enable row level security;
create policy "own shares" on public.reader_shares for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.reader_docs d where d.id = doc_id and d.user_id = (select auth.uid()))
  );
grant select, insert, delete on public.reader_shares to authenticated;
revoke all on public.reader_shares from anon;

/** Makes a link (a URL-safe token) to the owner's book, place or quote. */
create function public.reader_share_create(p_doc uuid, p_quote text, p_chapter integer, p_block integer)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  made text;
begin
  if uid is null or not exists (select 1 from public.reader_docs where id = p_doc and user_id = uid) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if (select count(*) from public.reader_shares where user_id = uid and created_at > now() - interval '1 day') >= 200 then
    raise exception 'too_many' using errcode = 'P0001';
  end if;
  made := translate(encode(extensions.gen_random_bytes(9), 'base64'), '+/', '-_');
  insert into public.reader_shares (token, user_id, doc_id, quote, chapter, block)
  values (made, uid, p_doc, left(coalesce(p_quote, ''), 1200), greatest(0, coalesce(p_chapter, 0)), greatest(0, coalesce(p_block, 0)));
  return made;
end;
$$;
revoke execute on function public.reader_share_create(uuid, text, integer, integer) from public, anon;
grant execute on function public.reader_share_create(uuid, text, integer, integer) to authenticated;

/** What a link shows: to anyone, the book's title, author and the quote; to the owner, the book. */
create function public.reader_share_get(p_token text)
returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'title', d.title,
    'author', d.author,
    'kind', d.kind,
    'quote', s.quote,
    'chapter', s.chapter,
    'block', s.block,
    'from', coalesce(p.display_name, p.username, ''),
    'cloud', d.place = 'cloud' and d.file_path is not null,
    'mine', d.user_id = auth.uid(),
    'doc', case when d.user_id = auth.uid() then d.id end
  )
  from public.reader_shares s
  join public.reader_docs d on d.id = s.doc_id
  left join public.profiles p on p.id = s.user_id
  where s.token = p_token;
$$;
revoke execute on function public.reader_share_get(text) from public;
grant execute on function public.reader_share_get(text) to anon, authenticated;
