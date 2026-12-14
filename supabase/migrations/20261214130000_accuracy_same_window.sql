-- Accuracy over the same 30 local days as the statistics page (today and the 29 before): it used
-- to take in part of a 31st day, so the two pages could differ by a point.
CREATE OR REPLACE FUNCTION public.study_summary(p_time_zone text DEFAULT 'UTC'::text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  with
    tz as (
      select coalesce((select name from pg_catalog.pg_timezone_names where name = p_time_zone limit 1), 'UTC') as name
    ),
    logs as (
      select (r.reviewed_at at time zone (select name from tz)) as local_at, r.correct
      from public.review_log r
      where r.user_id = (select auth.uid())
        and r.reviewed_at > now() - interval '400 days'
    ),
    today as (select (now() at time zone (select name from tz))::date as day),
    active_days as (
      select local_at::date as d from logs
      union
      select f.day from public.streak_freezes f where f.user_id = (select auth.uid())
    )
  select jsonb_build_object(
    'today', (select count(*) from logs where local_at::date = (select day from today)),
    'today_correct', (select count(*) from logs where local_at::date = (select day from today) and correct),
    'days', (select coalesce(jsonb_agg(d order by d desc), '[]') from (select distinct d from active_days) t),
    'activity', (
      select coalesce(jsonb_agg(jsonb_build_object('day', d, 'count', n) order by d), '[]')
      from (
        select local_at::date as d, count(*) as n from logs
        where local_at > (select day from today) - 182
        group by 1
      ) t
    ),
    'accuracy_30d', jsonb_build_object(
      'correct', (select count(*) from logs where correct and local_at::date >= (select day from today) - 29),
      'total', (select count(*) from logs where local_at::date >= (select day from today) - 29)
    ),
    'learned', (select count(*) from public.word_progress p where p.user_id = (select auth.uid()) and p.state = 2),
    'due', (select count(*) from public.word_progress p where p.user_id = (select auth.uid()) and p.due <= now()),
    'started', (select count(*) from public.word_progress p where p.user_id = (select auth.uid()))
  );
$function$;
