-- Profile photos: the Google one, one's own upload (GIF too), and the last five kept to go back to.
-- avatar_url is set only through set_avatar, which accepts our own storage or the account's Google
-- photo, so nobody can point their avatar at an outside address.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 3145728, array['image/webp', 'image/jpeg', 'image/png', 'image/gif'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatars own upload" on storage.objects;
create policy "avatars own upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text and not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false));
drop policy if exists "avatars own delete" on storage.objects;
create policy "avatars own delete" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

alter table public.profiles add column if not exists avatar_history text[] not null default '{}';

revoke update (avatar_url) on public.profiles from authenticated;

create or replace function public.set_avatar(p_url text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  url text := nullif(trim(p_url), '');
  previous text;
  history text[];
  own_prefix text := 'https://eahfdgqyjeyensmskvcg.supabase.co/storage/v1/object/public/avatars/' || me::text || '/';
begin
  if me is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then raise exception 'not signed in'; end if;
  if url = 'google' then
    select coalesce(u.raw_user_meta_data ->> 'avatar_url', u.raw_user_meta_data ->> 'picture') into url from auth.users u where u.id = me;
    if url is null or url !~ '^https://lh[0-9]\.googleusercontent\.com/[A-Za-z0-9/_=.-]+$' then raise exception 'no_google_photo'; end if;
  elsif url is not null then
    if left(url, length(own_prefix)) <> own_prefix or url !~ '^[A-Za-z0-9:/._-]+$' or length(url) > 300 then raise exception 'bad_avatar'; end if;
  end if;
  select avatar_url, avatar_history into previous, history from public.profiles where id = me;
  -- The one being replaced goes to the front of the history; at most five, no repeats.
  history := array(
    select h from unnest(array[previous] || coalesce(history, '{}')) with ordinality as t(h, n)
    where h is not null and h is distinct from url
    group by h order by min(n) limit 5
  );
  update public.profiles set avatar_url = url, avatar_history = history where id = me;
  return url;
end;
$$;

revoke all on function public.set_avatar(text) from public, anon;
grant execute on function public.set_avatar(text) to authenticated;

-- One's own photos can be listed and removed (removing reads them first).
drop policy if exists "avatars own select" on storage.objects;
create policy "avatars own select" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
