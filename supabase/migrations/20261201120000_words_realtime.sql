-- Live updates of a person's own words and rules on every open device (src/stores/library.ts).
-- Row-level security still decides who receives a row: only its owner.
alter publication supabase_realtime add table public.words, public.rules;
