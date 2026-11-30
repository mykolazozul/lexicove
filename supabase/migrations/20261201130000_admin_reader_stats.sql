-- The reader and the AI translation, for the admin panel's overview: what is read, where it is
-- kept, how many words come from books, and how much Gemini is used (and on whose key).
create function public.admin_reader_stats() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  result jsonb;
begin
  perform private.require_role('admin');
  select jsonb_build_object(
    'docs', (select count(*) from public.reader_docs),
    'readers', (select count(distinct user_id) from public.reader_docs),
    'by_kind', coalesce((select jsonb_object_agg(kind, n) from (select kind, count(*) n from public.reader_docs group by kind) k), '{}'::jsonb),
    'by_place', coalesce((select jsonb_object_agg(place, n) from (select place, count(*) n from public.reader_docs group by place) p), '{}'::jsonb),
    'words_from_books', coalesce((select sum(words_added) from public.reader_docs), 0),
    'opened_7d', (select count(*) from public.reader_docs where opened_at > now() - interval '7 days'),
    'lookups_today', coalesce((select sum(count) from public.lookup_usage where day = current_date), 0),
    'lookups_7d', coalesce((select sum(count) from public.lookup_usage where day > current_date - 7), 0),
    'ai_users_7d', (select count(distinct user_id) from public.lookup_usage where day > current_date - 7),
    'lookups_by_day', coalesce((
      select jsonb_agg(jsonb_build_object('day', d::date, 'count', coalesce(u.n, 0)) order by d)
      from generate_series(current_date - 29, current_date, interval '1 day') d
      left join (select day, sum(count) n from public.lookup_usage group by day) u on u.day = d::date
    ), '[]'::jsonb),
    'own_keys', (select count(*) from public.ai_settings where key_secret_id is not null),
    'owner_key', (select count(*) from public.ai_settings where owner_key),
    'cached', (select count(*) from public.lookup_cache)
  ) into result;
  return result;
end;
$$;
revoke execute on function public.admin_reader_stats() from public, anon;
grant execute on function public.admin_reader_stats() to authenticated;
