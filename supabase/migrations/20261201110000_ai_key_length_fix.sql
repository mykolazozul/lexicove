-- Postgres regular expressions allow at most 255 repetitions: {30,300} failed on every save.
create or replace function public.ai_store_key(p_user uuid, p_key text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  current_id uuid;
begin
  if length(p_key) not between 30 and 300 or p_key !~ '^[A-Za-z0-9._-]+$' then
    raise exception 'bad_key' using errcode = 'P0001';
  end if;
  select key_secret_id into current_id from public.ai_settings where user_id = p_user;
  if current_id is not null then
    perform vault.update_secret(current_id, p_key);
  else
    current_id := vault.create_secret(p_key, 'gemini_key:' || p_user::text);
  end if;
  insert into public.ai_settings (user_id, key_secret_id, key_hint, updated_at)
  values (p_user, current_id, right(p_key, 4), now())
  on conflict (user_id) do update set key_secret_id = excluded.key_secret_id, key_hint = excluded.key_hint, updated_at = now();
end;
$$;
revoke execute on function public.ai_store_key(uuid, text) from public, anon, authenticated;
grant execute on function public.ai_store_key(uuid, text) to service_role;
