-- The word of the day in the language being learnt: the page passes it (push messages keep the
-- English one through the two-argument word_pick).

create or replace function private.word_pick(p_user uuid, p_day date, p_lang text)
returns jsonb language sql stable set search_path = '' as $$
  select coalesce(
    (
      select jsonb_build_object(
        'source', 'mine', 'id', w.id, 'word', w.word, 'translation', w.translation,
        'pronunciation', w.pronunciation, 'example', w.examples, 'category', w.category, 'lang', w.lang
      )
      from public.words w
      left join public.word_progress wp on wp.user_id = w.user_id and wp.word_id = w.id
      where w.user_id = p_user and w.deleted_at is null and w.translation <> '' and w.lang = p_lang
      -- Words that aren't solid yet (stability under three weeks) come first.
      order by coalesce(wp.stability, 0) >= 21, md5(w.id::text || p_day::text)
      limit 1
    ),
    (
      select jsonb_build_object(
        'source', 'deck', 'id', null, 'word', d.word, 'translation', d.translation, 'translation_es', d.translation_es,
        'translation_en', d.translation_en, 'pronunciation', d.pronunciation, 'example', d.example, 'category', d.category, 'lang', d.lang
      )
      from public.deck_words d
      where d.lang = p_lang
      order by md5(d.id::text || p_day::text)
      limit 1
    )
  );
$$;

create or replace function private.word_pick(p_user uuid, p_day date)
returns jsonb language sql stable set search_path = '' as $$
  select private.word_pick(p_user, p_day, 'en');
$$;

drop function if exists public.word_of_the_day();
create or replace function public.word_of_the_day(p_lang text default 'en')
returns jsonb language plpgsql stable set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
  v_lang text := case when p_lang in ('en', 'es', 'de') then p_lang else 'en' end;
  today date;
begin
  if uid is null then
    -- Guests: a starter-deck word, by the UTC date.
    today := (now() at time zone 'UTC')::date;
    return (
      select jsonb_build_object(
        'source', 'deck', 'id', null, 'word', d.word, 'translation', d.translation, 'translation_es', d.translation_es,
        'translation_en', d.translation_en, 'pronunciation', d.pronunciation, 'example', d.example, 'category', d.category,
        'lang', d.lang, 'day', today
      )
      from public.deck_words d
      where d.lang = v_lang
      order by md5(d.id::text || today::text)
      limit 1
    );
  end if;
  today := (now() at time zone private.my_time_zone())::date;
  return private.word_pick(uid, today, v_lang) || jsonb_build_object('day', today);
end;
$function$;
grant execute on function public.word_of_the_day(text) to anon, authenticated;
