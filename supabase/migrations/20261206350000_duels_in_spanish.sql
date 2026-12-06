-- Duels in each player's language: a question keeps a Spanish copy of its prompt and options in
-- the same order, so two players with different interfaces answer the same question and the
-- right option stays at the same place. Spanish speakers (the account's interface language,
-- kept in user metadata by src/lib/accountLocale.ts) see the copy.

alter table public.duel_questions add column if not exists prompt_es text;
alter table public.duel_questions add column if not exists options_es text[];

create or replace function private.duel_make_questions(p_duel uuid, p_level text)
returns void language plpgsql security definer set search_path = '' as $function$
declare
  q record;
  i integer := 0;
  to_uk boolean;
  wrong record;
  opts text[];
  opts_es text[];
  pos integer;
  right_uk text;
  right_es text;
begin
  for q in
    select d.id, d.word, d.translation, coalesce(nullif(d.translation_es, ''), d.translation) as tr_es, d.deck
    from public.deck_words d
    where d.lang = 'en' and (p_level = 'mix' or d.deck = p_level)
    order by random()
    limit 10
  loop
    to_uk := random() < 0.5;
    right_uk := case when to_uk then q.translation else q.word end;
    right_es := case when to_uk then q.tr_es else q.word end;
    opts := '{}';
    opts_es := '{}';
    -- Three other words of the deck, distinct from the answer in both languages.
    for wrong in
      select y.uk, y.es from (
        select distinct on (case when to_uk then d.translation else d.word end)
          case when to_uk then d.translation else d.word end as uk,
          case when to_uk then coalesce(nullif(d.translation_es, ''), d.translation) else d.word end as es
        from public.deck_words d
        where d.id <> q.id and d.deck = q.deck and d.lang = 'en'
      ) y
      where y.uk <> right_uk and y.es <> right_es
      order by random()
      limit 3
    loop
      opts := opts || wrong.uk;
      opts_es := opts_es || wrong.es;
    end loop;
    pos := floor(random() * 4)::integer;
    insert into public.duel_questions (duel_id, idx, word_id, direction, prompt, options, answer, prompt_es, options_es)
    values (
      p_duel, i, q.id, case when to_uk then 'en_uk' else 'uk_en' end,
      case when to_uk then q.word else q.translation end,
      opts[1:pos] || right_uk || opts[pos + 1:3],
      pos,
      case when to_uk then q.word else q.tr_es end,
      opts_es[1:pos] || right_es || opts_es[pos + 1:3]
    );
    i := i + 1;
  end loop;
end;
$function$;

-- The caller's copy of each question: Spanish for a Spanish account, Ukrainian otherwise.
do $$
declare def text;
begin
  def := pg_get_functiondef('public.duel_state(uuid)'::regprocedure);
  def := replace(def,
    $q$'idx', q.idx, 'prompt', q.prompt, 'options', q.options, 'direction', q.direction,$q$,
    $q$'idx', q.idx,
      'prompt', case when spanish and q.prompt_es is not null then q.prompt_es else q.prompt end,
      'options', case when spanish and q.options_es is not null then q.options_es else q.options end,
      'direction', q.direction,$q$);
  def := replace(def, $q$  questions jsonb;
begin$q$, $q$  questions jsonb;
  spanish boolean := coalesce(
    (select coalesce(u.raw_user_meta_data ->> 'app_locale', p.locale) from auth.users u left join public.profiles p on p.id = u.id where u.id = (select auth.uid())) like 'es%',
    false);
begin$q$);
  if position('spanish and q.prompt_es' in def) = 0 or position('spanish boolean' in def) = 0 then
    raise exception 'duel_state patch did not apply';
  end if;
  execute def;
end $$;
