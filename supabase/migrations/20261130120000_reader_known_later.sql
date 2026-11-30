-- The reader's word card (src/components/reader/WordSheet.tsx): words a person already knows
-- (not offered again as new) and, per book, words put aside for later.

create table public.reader_known (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  word text not null check (char_length(word) between 1 and 80),
  created_at timestamptz not null default now(),
  primary key (user_id, word)
);

alter table public.reader_known enable row level security;

create policy "own known words: read" on public.reader_known for select to authenticated using (user_id = (select auth.uid()));
create policy "own known words: add" on public.reader_known for insert to authenticated
  with check (user_id = (select auth.uid()) and not coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false));
create policy "own known words: delete" on public.reader_known for delete to authenticated using (user_id = (select auth.uid()));

-- At most 20 000 known words per person.
create function private.reader_known_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.reader_known where user_id = new.user_id) >= 20000 then
    raise exception 'too_many_known' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function private.reader_known_limit() from public, anon, authenticated;
create trigger reader_known_limit before insert on public.reader_known for each row execute function private.reader_known_limit();

-- Words put aside while reading a book: [{ word, sentence, page, at }].
alter table public.reader_docs
  add column later jsonb not null default '[]'::jsonb
  check (jsonb_typeof(later) = 'array' and jsonb_array_length(later) <= 500 and octet_length(later::text) <= 300000);
