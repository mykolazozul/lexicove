-- Google issues keys in more than one shape ("AIza…" and the newer "AQ.Ab…" with dots).
create or replace function public.ai_store_key(p_user uuid, p_key text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  current_id uuid;
begin
  if p_key !~ '^[A-Za-z0-9._-]{30,300}$' then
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
