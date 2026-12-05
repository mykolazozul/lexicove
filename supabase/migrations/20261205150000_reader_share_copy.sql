-- A friend adds a shared cloud book to their own shelf (supabase/functions/reader-share): the
-- function asks here for room and a new place, copies the file, then makes the copy theirs.

/** Checks the friend's room, puts the book on their shelf and says where its file must go. */
create function public.reader_share_prepare(p_token text, p_user uuid)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  s public.reader_shares;
  d public.reader_docs;
  new_id uuid := gen_random_uuid();
  to_path text;
  used bigint;
begin
  select * into s from public.reader_shares where token = p_token;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  select * into d from public.reader_docs where id = s.doc_id;
  if d.place <> 'cloud' or d.file_path is null then raise exception 'not_in_cloud' using errcode = 'P0001'; end if;
  if d.user_id = p_user then raise exception 'own_book' using errcode = 'P0001'; end if;
  if (select count(*) from public.reader_docs where user_id = p_user) >= 200 then
    raise exception 'too_many_docs' using errcode = 'P0001';
  end if;
  select coalesce(sum((o.metadata ->> 'size')::bigint), 0) into used
  from storage.objects o where o.bucket_id = 'books' and o.owner = p_user;
  if used + d.size_bytes > 157286400 then raise exception 'quota' using errcode = 'P0001'; end if;

  to_path := p_user::text || '/' || new_id::text || coalesce(substring(d.file_path from '(\.[A-Za-z0-9]+)$'), '');
  insert into public.reader_docs (id, user_id, title, author, kind, place, file_path, size_bytes, progress)
  values (new_id, p_user, d.title, d.author, d.kind, 'cloud', to_path, d.size_bytes,
          jsonb_build_object('chapter', s.chapter, 'block', s.block));
  return jsonb_build_object('doc', new_id, 'from', d.file_path, 'to', to_path);
end;
$$;

/** The copied file belongs to the friend (their quota counts it, their policies read it). */
create function public.reader_share_own(p_path text, p_user uuid)
returns void
language sql security definer set search_path = '' as $$
  update storage.objects set owner = p_user, owner_id = p_user::text where bucket_id = 'books' and name = p_path;
$$;

revoke execute on function public.reader_share_prepare(text, uuid) from public, anon, authenticated;
revoke execute on function public.reader_share_own(text, uuid) from public, anon, authenticated;
grant execute on function public.reader_share_prepare(text, uuid) to service_role;
grant execute on function public.reader_share_own(text, uuid) to service_role;
