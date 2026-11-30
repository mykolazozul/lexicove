-- The admin overview in more detail: words per account in finer steps up to 5000+, more pages and
-- categories, and no Apple-style count (that look is always on now).
create or replace function public.admin_overview()
returns jsonb
language plpgsql stable security definer set search_path = '' as $function$
declare
  result jsonb;
begin
  perform private.require_role('admin');

  -- Days and hours are counted in Kyiv time, where the owner lives.
  with
    counted as (select * from private.counted_users()),
    events as (
      select e.*, (e.created_at at time zone 'Europe/Kyiv') as local_at
      from public.analytics_events e
      left join public.profiles p on p.id = e.user_id
      where e.created_at > now() - interval '30 days'
        and coalesce(p.hidden_from_stats, false) = false
    ),
    today as (select (now() at time zone 'Europe/Kyiv')::date as day),
    days as (
      select generate_series((select day from today) - 29, (select day from today), interval '1 day')::date as day
    ),
    word_counts as (
      select c.id, (select count(*) from public.words w where w.user_id = c.id and w.deleted_at is null) as n
      from counted c
    )
  select jsonb_build_object(
    'users_total', (select count(*) from counted),
    'users_7d', (select count(*) from counted where created_at > now() - interval '7 days'),
    'users_30d', (select count(*) from counted where created_at > now() - interval '30 days'),
    'testers', (select count(*) from public.profiles where hidden_from_stats),
    'dau', (select count(distinct user_id) from events where created_at > now() - interval '1 day'),
    'wau', (select count(distinct user_id) from events where created_at > now() - interval '7 days'),
    'mau', (select count(distinct user_id) from events),
    'guest_opens_7d', (
      select count(*) from events where user_id is null and name = 'app_open' and created_at > now() - interval '7 days'
    ),
    'events_30d', (select count(*) from events),
    'words_total', (select count(*) from public.words where deleted_at is null),
    'rules_total', (select count(*) from public.rules where deleted_at is null),
    'notion_connections', (select count(*) from public.notion_connections),
    'notion_sources', (select count(*) from public.notion_sources),
    'notion_errors', (select count(*) from public.notion_sources where last_error is not null),
    'signups_by_day', (
      select jsonb_agg(
        jsonb_build_object(
          'day', d.day,
          'count', (select count(*) from counted c where (c.created_at at time zone 'Europe/Kyiv')::date = d.day)
        )
        order by d.day
      )
      from days d
    ),
    'active_by_day', (
      select jsonb_agg(
        jsonb_build_object('day', d.day, 'count', (select count(distinct e.user_id) from events e where e.local_at::date = d.day))
        order by d.day
      )
      from days d
    ),
    -- When people use the app: weekday (1 = Monday) x hour, from app opens and page views.
    'heatmap', (
      select coalesce(jsonb_agg(jsonb_build_object('dow', dow, 'hour', hour, 'count', n)), '[]')
      from (
        select extract(isodow from local_at)::int as dow, extract(hour from local_at)::int as hour, count(*) n
        from events
        where name in ('app_open', 'page_view')
        group by 1, 2
      ) t
    ),
    -- How far accounts get: signed up -> added words -> connected Notion -> linked a table.
    'funnel', jsonb_build_object(
      'signed_up', (select count(*) from counted),
      'has_words', (select count(*) from word_counts where n > 0),
      'notion_connected', (select count(*) from public.notion_connections nc join counted c on c.id = nc.user_id),
      'notion_linked', (select count(distinct s.user_id) from public.notion_sources s join counted c on c.id = s.user_id)
    ),
    -- Of the people who joined 8-30 days ago, how many came back in the last 7 days.
    'retention_7d', (
      select jsonb_build_object(
        'cohort', count(*),
        'returned', count(*) filter (
          where exists (select 1 from events e where e.user_id = c.id and e.created_at > now() - interval '7 days')
        )
      )
      from counted c
      where c.created_at between now() - interval '30 days' and now() - interval '8 days'
    ),
    -- Words per account, in steps that still tell big tables apart.
    'words_histogram', jsonb_build_object(
      '0', (select count(*) from word_counts where n = 0),
      '1-49', (select count(*) from word_counts where n between 1 and 49),
      '50-199', (select count(*) from word_counts where n between 50 and 199),
      '200-499', (select count(*) from word_counts where n between 200 and 499),
      '500-999', (select count(*) from word_counts where n between 500 and 999),
      '1000-2499', (select count(*) from word_counts where n between 1000 and 2499),
      '2500-4999', (select count(*) from word_counts where n between 2500 and 4999),
      '5000+', (select count(*) from word_counts where n >= 5000)
    ),
    'top_categories', (
      select coalesce(jsonb_agg(jsonb_build_object('name', category, 'count', n) order by n desc), '[]')
      from (
        select w.category, count(*) n
        from public.words w
        join counted c on c.id = w.user_id
        where w.deleted_at is null and w.category <> ''
        group by 1
        order by 2 desc
        limit 12
      ) t
    ),
    'recent_signups', (
      select coalesce(jsonb_agg(jsonb_build_object('name', p.display_name, 'provider', c.provider, 'created_at', c.created_at) order by c.created_at desc), '[]')
      from (select * from counted order by created_at desc limit 8) c
      join public.profiles p on p.id = c.id
    ),
    'providers', (select coalesce(jsonb_object_agg(provider, n), '{}') from (select provider, count(*) n from counted group by 1) t),
    'platforms', (
      select coalesce(jsonb_object_agg(k, n), '{}')
      from (select coalesce(platform, 'web') k, count(*) n from events where name = 'app_open' group by 1) t
    ),
    'locales', (
      select coalesce(jsonb_object_agg(k, n), '{}')
      from (select coalesce(locale, '?') k, count(*) n from events where name = 'app_open' group by 1) t
    ),
    'themes', (
      select coalesce(jsonb_object_agg(k, n), '{}')
      from (select coalesce(theme, '?') k, count(*) n from events where name = 'app_open' group by 1) t
    ),
    'top_pages', (
      select coalesce(jsonb_agg(jsonb_build_object('path', path, 'count', n) order by n desc), '[]')
      from (select path, count(*) n from events where name = 'page_view' and path is not null group by 1 order by 2 desc limit 15) t
    ),
    'actions', (
      select coalesce(jsonb_object_agg(name, n), '{}')
      from (select name, count(*) n from events where name not in ('app_open', 'page_view') group by 1) t
    ),
    'db_bytes', pg_database_size(current_database()),
    'tables', (
      select jsonb_agg(jsonb_build_object('name', relname, 'rows', n_live_tup, 'bytes', pg_total_relation_size(relid)) order by pg_total_relation_size(relid) desc)
      from pg_stat_user_tables
      where schemaname = 'public'
    )
  ) into result;

  return result;
end;
$function$;
