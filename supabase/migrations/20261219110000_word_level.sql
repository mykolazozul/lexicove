-- A word's language level (CEFR: A1…C2), from the person's Notion table, from Gemini when a word is
-- added in the reader, or filled in by Gemini for words that have none; '' while unknown.
alter table public.words add column if not exists level text not null default '';
alter table public.words drop constraint if exists words_level_check;
alter table public.words add constraint words_level_check check (level in ('', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'));

-- Levels Gemini found for my words, written in one go; a word from a Notion table is marked to
-- go back there with its level on the next sync.
create or replace function public.words_set_levels(p_levels jsonb)
returns integer language sql security invoker set search_path = '' as $$
  with given as (
    select (e ->> 'id')::uuid as id, upper(e ->> 'level') as level
    from jsonb_array_elements(case when jsonb_typeof(p_levels) = 'array' then p_levels else '[]'::jsonb end) e
    where upper(e ->> 'level') in ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')
    limit 500
  ),
  done as (
    update public.words w set level = g.level, needs_push = w.needs_push or w.source_id is not null
    from given g
    where w.id = g.id and w.user_id = (select auth.uid()) and w.level = ''
    returning 1
  )
  select count(*)::integer from done;
$$;
revoke all on function public.words_set_levels(jsonb) from public, anon;
grant execute on function public.words_set_levels(jsonb) to authenticated;
