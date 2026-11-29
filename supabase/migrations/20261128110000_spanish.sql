-- Spanish joins Ukrainian and English as an interface language, so push reminders can be sent in
-- it too. (Auth emails go out in English for Spanish accounts; see supabase/templates.)

alter table public.push_subscriptions drop constraint if exists push_subscriptions_locale_check;
alter table public.push_subscriptions add constraint push_subscriptions_locale_check check (locale in ('uk', 'en', 'es'));
alter table public.profiles drop constraint if exists profiles_locale_check;
alter table public.profiles add constraint profiles_locale_check check (locale in ('uk', 'en', 'es'));

-- The same as before, except that Spanish is kept instead of turning into Ukrainian.
create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text, p_locale text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'sign_in_first';
  end if;
  delete from public.push_subscriptions where endpoint = p_endpoint;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, locale)
  values (uid, p_endpoint, p_p256dh, p_auth, case when p_locale in ('en', 'es') then p_locale else 'uk' end);
  -- Ten devices are plenty; the oldest go first.
  delete from public.push_subscriptions
  where id in (select id from public.push_subscriptions where user_id = uid order by created_at desc offset 10);
end;
$$;
