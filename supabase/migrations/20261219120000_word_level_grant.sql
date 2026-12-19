-- The words table grants columns one by one: the new level column needs its own insert and
-- update rights (without them saving a word with a level, and filling levels in, were refused).
grant insert (level), update (level) on public.words to authenticated;
