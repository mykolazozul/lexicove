-- Faster presence: the app pings every 20 seconds and checks friends every 15, so "online"
-- means a ping in the last minute.

create or replace function public.touch_presence()
returns void
language sql security definer set search_path = '' as $function$
  update public.profiles
  set last_seen_at = now()
  where id = (select auth.uid())
    and (last_seen_at is null or last_seen_at < now() - interval '15 seconds' or (left_at is not null and left_at >= last_seen_at));
$function$;

create or replace function private.is_online(p public.profiles)
returns boolean
language sql stable set search_path = '' as $function$
  select coalesce(p.last_seen_at > now() - interval '60 seconds', false)
    and (p.left_at is null or p.left_at < p.last_seen_at);
$function$;
