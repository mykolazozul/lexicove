-- "Report a problem": anyone with a session (guests included) sends a short note, the page it
-- came from and, if they agree, a small screenshot. Admins read and close them in the admin panel.
--
-- The table has no policies: writing goes through send_feedback (checks and a rate limit), reading
-- and changing through admin_* functions that check the role.

create table public.feedback (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users (id) on delete set null,
  kind text not null check (kind in ('bug', 'idea', 'other')),
  message text not null check (char_length(message) between 3 and 2000),
  url text not null check (char_length(url) <= 500),
  screenshot text check (
    screenshot is null
    or (screenshot ~ '^data:image/(jpeg|webp);base64,[A-Za-z0-9+/=]+$' and char_length(screenshot) <= 700000)
  ),
  meta jsonb not null default '{}'::jsonb check (pg_column_size(meta) <= 2000),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references auth.users (id) on delete set null
);

create index feedback_open_idx on public.feedback (created_at desc) where resolved_at is null;
create index feedback_user_idx on public.feedback (user_id, created_at desc);
create index feedback_resolved_by_idx on public.feedback (resolved_by);

alter table public.feedback enable row level security;

create function public.send_feedback(p_kind text, p_message text, p_url text, p_screenshot text default null, p_meta jsonb default '{}'::jsonb)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  recent integer;
  daily integer;
  new_id bigint;
begin
  if me is null then
    raise exception 'signin' using errcode = '42501';
  end if;
  -- At most 5 an hour and 20 a day for one session.
  select count(*) filter (where created_at > now() - interval '1 hour'), count(*)
  into recent, daily
  from public.feedback where user_id = me and created_at > now() - interval '1 day';
  if recent >= 5 or daily >= 20 then
    raise exception 'too_many' using errcode = 'P0001';
  end if;
  insert into public.feedback (user_id, kind, message, url, screenshot, meta)
  values (me, p_kind, btrim(p_message), left(p_url, 500), p_screenshot, coalesce(p_meta, '{}'::jsonb))
  returning id into new_id;
  return new_id;
end;
$$;

-- The list, without the pictures (they are fetched one at a time).
create function public.admin_feedback(p_open_only boolean default true, p_limit integer default 100)
returns table (
  id bigint,
  kind text,
  message text,
  url text,
  has_screenshot boolean,
  meta jsonb,
  created_at timestamptz,
  resolved_at timestamptz,
  author text,
  author_name text,
  is_guest boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_role('admin');
  return query
    select f.id, f.kind, f.message, f.url, f.screenshot is not null, f.meta, f.created_at, f.resolved_at,
      u.email::text, p.display_name::text, coalesce(u.is_anonymous, true)
    from public.feedback f
    left join auth.users u on u.id = f.user_id
    left join public.profiles p on p.id = f.user_id
    where not p_open_only or f.resolved_at is null
    order by f.created_at desc
    limit least(greatest(p_limit, 1), 500);
end;
$$;

create function public.admin_feedback_screenshot(p_id bigint)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  shot text;
begin
  perform private.require_role('admin');
  select screenshot into shot from public.feedback where id = p_id;
  return shot;
end;
$$;

-- Closing a report drops its picture: it was only needed to understand the problem.
create function public.admin_resolve_feedback(p_id bigint, p_resolved boolean default true)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_role('admin');
  if p_resolved then
    update public.feedback set resolved_at = now(), resolved_by = (select auth.uid()), screenshot = null
    where id = p_id and resolved_at is null;
  else
    update public.feedback set resolved_at = null, resolved_by = null where id = p_id;
  end if;
end;
$$;

create function public.admin_delete_feedback(p_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_role('admin');
  delete from public.feedback where id = p_id;
end;
$$;

revoke all on function public.send_feedback(text, text, text, text, jsonb) from public, anon;
revoke all on function public.admin_feedback(boolean, integer) from public, anon;
revoke all on function public.admin_feedback_screenshot(bigint) from public, anon;
revoke all on function public.admin_resolve_feedback(bigint, boolean) from public, anon;
revoke all on function public.admin_delete_feedback(bigint) from public, anon;
grant execute on function public.send_feedback(text, text, text, text, jsonb) to authenticated;
grant execute on function public.admin_feedback(boolean, integer) to authenticated;
grant execute on function public.admin_feedback_screenshot(bigint) to authenticated;
grant execute on function public.admin_resolve_feedback(bigint, boolean) to authenticated;
grant execute on function public.admin_delete_feedback(bigint) to authenticated;
