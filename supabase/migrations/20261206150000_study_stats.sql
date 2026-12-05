-- The Statistics page: a week, a month or a year of study in one call. Days for a week and a
-- month, months for a year; totals with the period before for comparison; answers by mode
-- (the skills); how mature the vocabulary is; games played.

create or replace function public.study_stats(p_days integer default 30)
returns jsonb
language sql stable set search_path = '' as $function$
  with
    tz as (select private.my_time_zone() as name),
    span as (select case when p_days >= 365 then 365 when p_days >= 30 then 30 else 7 end as days),
    today as (select (now() at time zone (select name from tz))::date as day),
    bounds as (
      select (select day from today) - (select days from span) + 1 as start_day,
             (select day from today) - 2 * (select days from span) + 1 as prev_start
    ),
    logs as (
      select (r.reviewed_at at time zone (select name from tz))::date as d, r.correct, r.mode, r.word_id,
             least(coalesce(r.duration_ms, 0), 120000) as ms
      from public.review_log r
      where r.user_id = (select auth.uid())
        and r.reviewed_at > now() - make_interval(days => 2 * (select days from span) + 2)
    ),
    cur as (select * from logs where d >= (select start_day from bounds)),
    prev as (select * from logs where d >= (select prev_start from bounds) and d < (select start_day from bounds)),
    buckets as (
      select case when (select days from span) = 365 then date_trunc('month', g)::date else g::date end as b
      from generate_series((select start_day from bounds), (select day from today), interval '1 day') g
      group by 1
    ),
    first_seen as (
      select word_id, min((reviewed_at at time zone (select name from tz))::date) as d
      from public.review_log
      where user_id = (select auth.uid()) and word_id is not null
      group by word_id
    )
  select jsonb_build_object(
    'days', (select days from span),
    'series', (
      select coalesce(jsonb_agg(jsonb_build_object('day', b.b, 'answers', coalesce(x.answers, 0), 'correct', coalesce(x.correct, 0), 'minutes', coalesce(x.minutes, 0)) order by b.b), '[]')
      from buckets b
      left join (
        select case when (select days from span) = 365 then date_trunc('month', d)::date else d end as b,
               count(*) as answers, count(*) filter (where correct) as correct, round(sum(ms) / 60000.0) as minutes
        from cur group by 1
      ) x on x.b = b.b
    ),
    'totals', jsonb_build_object(
      'answers', (select count(*) from cur),
      'correct', (select count(*) from cur where correct),
      'minutes', (select round(coalesce(sum(ms), 0) / 60000.0) from cur),
      'active_days', (select count(distinct d) from cur),
      'new_words', (select count(*) from first_seen where d >= (select start_day from bounds)),
      'games', (select count(*) from public.game_plays g where g.user_id = (select auth.uid()) and (g.created_at at time zone (select name from tz))::date >= (select start_day from bounds))
    ),
    'previous', jsonb_build_object(
      'answers', (select count(*) from prev),
      'correct', (select count(*) from prev where correct),
      'minutes', (select round(coalesce(sum(ms), 0) / 60000.0) from prev),
      'active_days', (select count(distinct d) from prev),
      'new_words', (select count(*) from first_seen where d >= (select prev_start from bounds) and d < (select start_day from bounds))
    ),
    'modes', (
      select coalesce(jsonb_agg(jsonb_build_object('mode', mode, 'total', total, 'correct', correct) order by total desc), '[]')
      from (select mode, count(*) as total, count(*) filter (where correct) as correct from cur group by mode) m
    ),
    -- Mature: remembered for three weeks or more. Young: learnt, still settling. Learning: new or relearning.
    'vocabulary', (
      select jsonb_build_object(
        'mature', count(*) filter (where p.state = 2 and p.stability >= 21),
        'young', count(*) filter (where p.state = 2 and p.stability < 21),
        'learning', count(*) filter (where p.state in (1, 3)),
        'total', count(*)
      )
      from public.word_progress p where p.user_id = (select auth.uid())
    )
  );
$function$;

revoke all on function public.study_stats(integer) from public, anon;
grant execute on function public.study_stats(integer) to authenticated;
