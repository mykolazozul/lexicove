-- Smart translation in the reader (supabase/functions/lookup) runs on Gemini keys:
-- - a person's own key, saved in Settings: kept in Vault, never sent back to any browser;
-- - the owner's key (the GEMINI_API_KEY secret of the functions), for the people an admin
--   chooses in the admin panel.

create table public.ai_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  key_secret_id uuid,
  -- The last characters of the key, to recognise it ("…x7Qd").
  key_hint text check (key_hint is null or char_length(key_hint) <= 8),
  owner_key boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.ai_settings enable row level security;
revoke all on public.ai_settings from anon, authenticated;

/** For Settings: whether I have a key of my own (and its last characters) and the owner's key. */
create function public.ai_status() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'own', coalesce(s.key_secret_id is not null, false),
    'hint', s.key_hint,
    'owner_key', coalesce(s.owner_key, false)
  )
  from (select 1) one
  left join public.ai_settings s on s.user_id = auth.uid();
$$;
revoke execute on function public.ai_status() from public, anon;
grant execute on function public.ai_status() to authenticated;

/** Called by the lookup function once the key has answered Google: keeps it in Vault. */
create function public.ai_store_key(p_user uuid, p_key text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  current_id uuid;
begin
  if p_key !~ '^[A-Za-z0-9_-]{30,60}$' then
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

/** Settings → remove my key. */
create function public.ai_remove_key() returns void
language plpgsql security definer set search_path = '' as $$
declare
  current_id uuid;
begin
  select key_secret_id into current_id from public.ai_settings where user_id = auth.uid();
  update public.ai_settings set key_secret_id = null, key_hint = null, updated_at = now() where user_id = auth.uid();
  if current_id is not null then
    delete from vault.secrets where id = current_id;
  end if;
end;
$$;
revoke execute on function public.ai_remove_key() from public, anon;
grant execute on function public.ai_remove_key() to authenticated;

/** For the lookup function only: the person's own key, and whether the owner's key is theirs to use. */
create function public.ai_key_for(p_user uuid) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'key', (select d.decrypted_secret from vault.decrypted_secrets d where d.id = s.key_secret_id),
    'owner_key', coalesce(s.owner_key, false)
  )
  from (select 1) one
  left join public.ai_settings s on s.user_id = p_user;
$$;
revoke execute on function public.ai_key_for(uuid) from public, anon, authenticated;
grant execute on function public.ai_key_for(uuid) to service_role;

/** Admin: give someone the owner's key, or take it back. */
create function public.admin_set_owner_key(p_user uuid, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role('admin');
  insert into public.ai_settings (user_id, owner_key, updated_at) values (p_user, p_on, now())
  on conflict (user_id) do update set owner_key = p_on, updated_at = now();
end;
$$;
revoke execute on function public.admin_set_owner_key(uuid, boolean) from public, anon;
grant execute on function public.admin_set_owner_key(uuid, boolean) to authenticated;

/** Admin: who may use the owner's key, and who has a key of their own. */
create function public.admin_ai_access() returns table (user_id uuid, owner_key boolean, own_key boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_role('admin');
  return query select s.user_id, s.owner_key, s.key_secret_id is not null from public.ai_settings s;
end;
$$;
revoke execute on function public.admin_ai_access() from public, anon;
grant execute on function public.admin_ai_access() to authenticated;
