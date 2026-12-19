-- My own groups of words ("Travel", "Exam"): made from words picked by hand, shown beside the
-- language levels wherever words are chosen (games, the lesson of the day). Each person sees and
-- changes only their own; up to 50 groups of up to 1000 words.
create table if not exists public.word_groups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  word_ids uuid[] not null default '{}' check (cardinality(word_ids) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists word_groups_user_idx on public.word_groups (user_id, created_at);

alter table public.word_groups enable row level security;
drop policy if exists "own word groups" on public.word_groups;
create policy "own word groups" on public.word_groups
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and not coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false));

revoke all on public.word_groups from anon;
grant select, insert, update, delete on public.word_groups to authenticated;

create or replace function private.word_groups_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.word_groups where user_id = new.user_id) >= 50 then
    raise exception 'too_many_groups';
  end if;
  return new;
end;
$$;
drop trigger if exists word_groups_limit on public.word_groups;
create trigger word_groups_limit before insert on public.word_groups for each row execute function private.word_groups_limit();

drop trigger if exists word_groups_touch on public.word_groups;
create trigger word_groups_touch before update on public.word_groups for each row execute function public.touch_updated_at();
