-- A new note reaches its reader at once over the socket (each sees only their own: RLS).
alter publication supabase_realtime add table public.notes;
