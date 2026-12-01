-- Videos in focus mode, per person and synced between devices: what was watched (and where it
-- stopped), what was put aside to watch later, and the subtitles added to a video.
create table public.video_items (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  video_id text not null check (video_id ~ '^[A-Za-z0-9_-]{6,20}$'),
  kind text not null check (kind in ('history', 'later')),
  title text not null default '' check (char_length(title) <= 300),
  channel text not null default '' check (char_length(channel) <= 200),
  position integer not null default 0 check (position >= 0),
  captions text check (char_length(captions) <= 300000),
  updated_at timestamptz not null default now(),
  primary key (user_id, video_id, kind)
);
create index video_items_recent on public.video_items (user_id, kind, updated_at desc);

alter table public.video_items enable row level security;
create policy "own video items" on public.video_items
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.video_items to authenticated;
revoke all on public.video_items from anon;
