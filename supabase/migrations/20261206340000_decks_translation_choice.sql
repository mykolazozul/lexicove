-- Adding a starter deck copies the translation in the reader's language: Spanish for a Spanish
-- interface (translation_es), Ukrainian otherwise. The deck word of the day carries both.

drop function if exists public.add_starter_deck(text, boolean, text);
create or replace function public.add_starter_deck(p_deck text, p_to_notion boolean default false, p_lang text default 'en', p_tr text default 'uk')
returns integer language plpgsql set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
  source uuid;
  added integer;
begin
  if uid is null then
    raise exception 'sign_in_first';
  end if;
  if p_lang not in ('en', 'es', 'de') then raise exception 'bad_lang'; end if;
  if p_to_notion and p_lang = 'en' then
    select id into source from public.notion_sources where user_id = uid and kind = 'words' order by created_at limit 1;
  end if;

  insert into public.words (word, translation, pronunciation, examples, category, added_on, source_id, needs_push, lang)
  select d.word,
    case when p_tr = 'es' and d.translation_es <> '' then d.translation_es else d.translation end,
    d.pronunciation, d.example, d.category,
    (now() at time zone private.my_time_zone())::date, source, source is not null, d.lang
  from public.deck_words d
  where d.deck = p_deck and d.lang = p_lang
    and not exists (
      select 1 from public.words w where w.user_id = uid and w.deleted_at is null and w.lang = d.lang and lower(w.word) = lower(d.word)
    )
  order by d.sort;
  get diagnostics added = row_count;
  return added;
end;
$function$;
revoke all on function public.add_starter_deck(text, boolean, text, text) from public, anon;
grant execute on function public.add_starter_deck(text, boolean, text, text) to authenticated;

do $$
declare def text;
begin
  def := pg_get_functiondef('public.word_of_the_day()'::regprocedure);
  def := replace(def, $q$'source', 'deck', 'id', null, 'word', d.word, 'translation', d.translation,$q$, $q$'source', 'deck', 'id', null, 'word', d.word, 'translation', d.translation, 'translation_es', d.translation_es,$q$);
  if position('translation_es' in def) = 0 then raise exception 'wotd patch did not apply'; end if;
  execute def;
  def := pg_get_functiondef('private.word_pick(uuid, date)'::regprocedure);
  def := replace(def, $q$'source', 'deck', 'id', null, 'word', d.word, 'translation', d.translation,$q$, $q$'source', 'deck', 'id', null, 'word', d.word, 'translation', d.translation, 'translation_es', d.translation_es,$q$);
  if position('translation_es' in def) = 0 then raise exception 'pick patch did not apply'; end if;
  execute def;
end $$;
