-- The decks dialog asks with the translation language too (p_tr); the function only took the
-- learnt language, so the call failed and the decks couldn't be added. Same list either way.
create or replace function public.starter_decks(p_lang text, p_tr text)
returns jsonb language sql stable set search_path = '' as $$
  select public.starter_decks(p_lang);
$$;
grant execute on function public.starter_decks(text, text) to anon, authenticated;
