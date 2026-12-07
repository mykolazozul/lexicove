-- The Irregular verbs game pays and keeps records like the others.
create or replace function private.game_ids()
returns text[] language sql immutable set search_path = '' as $$
  select array['pairs', 'speed', 'rain', 'balloons', 'wordle', 'crossword', 'search', 'anagrams', 'truefalse', 'memory', 'listen', 'context', 'gaps', 'translate', 'sentence', 'odd', 'family', 'verbs'];
$$;
