-- More than English: a word now belongs to a language (en, es, de). Everyone's existing words and
-- the starter decks are English; Spanish and German get starter decks of their own, translated
-- into Ukrainian. Duels, word of the day for guests and community decks stay English for now.

alter table public.words add column if not exists lang text not null default 'en';
alter table public.words drop constraint if exists words_lang_check;
alter table public.words add constraint words_lang_check check (lang in ('en', 'es', 'de'));
create index if not exists words_user_lang_idx on public.words (user_id, lang) where deleted_at is null;

alter table public.deck_words add column if not exists lang text not null default 'en';
alter table public.deck_words drop constraint if exists deck_words_lang_check;
alter table public.deck_words add constraint deck_words_lang_check check (lang in ('en', 'es', 'de'));
alter table public.deck_words drop constraint if exists deck_words_deck_word_key;
alter table public.deck_words drop constraint if exists deck_words_lang_deck_word_key;
alter table public.deck_words add constraint deck_words_lang_deck_word_key unique (lang, deck, word);

-- The decks of one language, with how many of each the caller already has.
drop function if exists public.starter_decks();
create or replace function public.starter_decks(p_lang text default 'en')
returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('deck', d.deck, 'count', d.total, 'added', d.added, 'sample', d.sample) order by d.deck), '[]')
  from (
    select
      dw.deck,
      count(*)::integer as total,
      count(*) filter (where exists (
        select 1 from public.words w
        where w.user_id = (select auth.uid()) and w.deleted_at is null and w.lang = dw.lang and lower(w.word) = lower(dw.word)
      ))::integer as added,
      (array_agg(dw.word order by dw.sort))[1:6] as sample
    from public.deck_words dw
    where dw.lang = p_lang
    group by dw.deck, dw.lang
  ) d;
$$;
grant execute on function public.starter_decks(text) to anon, authenticated;

-- Copies a deck of a language into the caller's words. Only English words go to Notion: the
-- linked Notion table is the English one.
drop function if exists public.add_starter_deck(text, boolean);
create or replace function public.add_starter_deck(p_deck text, p_to_notion boolean default false, p_lang text default 'en')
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
  select d.word, d.translation, d.pronunciation, d.example, d.category,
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
revoke all on function public.add_starter_deck(text, boolean, text) from public, anon;
grant execute on function public.add_starter_deck(text, boolean, text) to authenticated;

-- Duels and the guests' word of the day draw on English only.
do $$
declare def text;
begin
  def := pg_get_functiondef('private.duel_make_questions(uuid, text)'::regprocedure);
  def := replace(def, $q$where p_level = 'mix' or d.deck = p_level$q$, $q$where d.lang = 'en' and (p_level = 'mix' or d.deck = p_level)$q$);
  def := replace(def, $q$where d.id <> q.id and d.deck = q.deck$q$, $q$where d.id <> q.id and d.deck = q.deck and d.lang = 'en'$q$);
  if position('d.lang = ''en''' in def) = 0 then raise exception 'duel patch did not apply'; end if;
  execute def;

  def := pg_get_functiondef('public.word_of_the_day()'::regprocedure);
  def := replace(def, $q$from public.deck_words d
      order by$q$, $q$from public.deck_words d
      where d.lang = 'en'
      order by$q$);
  execute def;

  def := pg_get_functiondef('private.word_pick(uuid, date)'::regprocedure);
  def := replace(def, $q$from public.deck_words d
      order by$q$, $q$from public.deck_words d
      where d.lang = 'en'
      order by$q$);
  execute def;
end $$;

-- Shared crosswords may now hold Spanish and German letters.
alter table public.game_room_cells drop constraint if exists game_room_cells_letter_check;
alter table public.game_room_cells add constraint game_room_cells_letter_check check (letter ~ '^[A-ZÁÉÍÓÚÜÑÄÖ]$');
do $$
declare def text;
begin
  def := pg_get_functiondef('public.duo_layout(uuid, jsonb)'::regprocedure);
  def := replace(def, $q$e.value ~ '^[A-Z]$'$q$, $q$e.value ~ '^[A-ZÁÉÍÓÚÜÑÄÖ]$'$q$);
  execute def;
  def := pg_get_functiondef('public.duo_type(uuid, text, text)'::regprocedure);
  def := replace(def, $q$elsif letter ~ '^[A-Z]$' then$q$, $q$elsif letter ~ '^[A-ZÁÉÍÓÚÜÑÄÖ]$' then$q$);
  execute def;
end $$;
