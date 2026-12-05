-- words only grants listed columns to signed-in users, and the new lang column (20261206310000)
-- wasn't among them: every new word (which now says its language) failed with "permission
-- denied". Let people write the language of their own words.
grant insert (lang), update (lang) on public.words to authenticated;
