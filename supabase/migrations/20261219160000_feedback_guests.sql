-- Guests (no session) may report a problem too, under one shared limit: 10 an hour and 40 a day
-- for all guests together, and a smaller picture. Pictures older than 30 days are dropped, so the
-- table can't grow without end.

create or replace function public.send_feedback(p_kind text, p_message text, p_url text, p_screenshot text default null, p_meta jsonb default '{}'::jsonb)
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
    select count(*) filter (where created_at > now() - interval '1 hour'), count(*)
    into recent, daily
    from public.feedback where user_id is null and created_at > now() - interval '1 day';
    if recent >= 10 or daily >= 40 then
      raise exception 'too_many' using errcode = 'P0001';
    end if;
    if char_length(p_screenshot) > 300000 then
      p_screenshot := null;
    end if;
  else
    select count(*) filter (where created_at > now() - interval '1 hour'), count(*)
    into recent, daily
    from public.feedback where user_id = me and created_at > now() - interval '1 day';
    if recent >= 5 or daily >= 20 then
      raise exception 'too_many' using errcode = 'P0001';
    end if;
  end if;

  update public.feedback set screenshot = null
  where screenshot is not null and created_at < now() - interval '30 days';

  insert into public.feedback (user_id, kind, message, url, screenshot, meta)
  values (me, p_kind, btrim(p_message), left(p_url, 500), p_screenshot, coalesce(p_meta, '{}'::jsonb))
  returning id into new_id;
  return new_id;
end;
$$;

create index feedback_guest_idx on public.feedback (created_at desc) where user_id is null;

grant execute on function public.send_feedback(text, text, text, text, jsonb) to anon;
