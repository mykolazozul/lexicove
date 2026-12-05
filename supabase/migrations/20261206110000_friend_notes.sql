-- Little notes between friends: "Ivan beat your record in Wordle". Written by a trigger when a
-- best is set, read (and marked seen) by the app once a minute together with who's online.

create table if not exists public.notes (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  from_user uuid references auth.users (id) on delete cascade,
  data jsonb not null default '{}',
  created_at timestamptz not null default now(),
  seen_at timestamptz
);
create index if not exists notes_user_idx on public.notes (user_id, created_at desc);
alter table public.notes enable row level security;
drop policy if exists "own notes" on public.notes;
create policy "own notes" on public.notes for select to authenticated using (user_id = (select auth.uid()));

create or replace function private.notify_record_beaten()
returns trigger language plpgsql security definer set search_path = '' as $function$
begin
  if tg_op = 'UPDATE' and new.score = old.score then return new; end if;
  insert into public.notes (user_id, kind, from_user, data)
  select fb.user_id, 'record_beaten', new.user_id, jsonb_build_object('game', new.game, 'score', new.score, 'yours', fb.score)
  from public.friendships f
  join public.game_bests fb on fb.user_id = case when f.requester = new.user_id then f.addressee else f.requester end and fb.game = new.game
  where f.status = 'accepted' and new.user_id in (f.requester, f.addressee)
    and (case when private.game_lower(new.game) then new.score < fb.score else new.score > fb.score end)
    -- once a day per friend and game is plenty
    and not exists (
      select 1 from public.notes n where n.user_id = fb.user_id and n.from_user = new.user_id and n.kind = 'record_beaten'
        and n.data->>'game' = new.game and n.created_at > now() - interval '1 day'
    );
  return new;
end;
$function$;

drop trigger if exists game_bests_notify on public.game_bests;
create trigger game_bests_notify after insert or update of score on public.game_bests
for each row execute function private.notify_record_beaten();

-- Who of my friends is online right now, and my unseen notes (which become seen).
create or replace function public.friend_pulse()
returns jsonb
language plpgsql security definer set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
  result jsonb;
begin
  if uid is null then return null; end if;
  with fresh as (
    update public.notes set seen_at = now()
    where id in (select id from public.notes where user_id = uid and seen_at is null order by created_at limit 20)
    returning id, kind, from_user, data, created_at
  )
  select jsonb_build_object(
    'online', (
      select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.display_name)), '[]')
      from public.friendships f
      join public.profiles p on p.id = case when f.requester = uid then f.addressee else f.requester end
      where f.status = 'accepted' and uid in (f.requester, f.addressee) and private.is_online(p)
    ),
    'notes', (
      select coalesce(jsonb_agg(jsonb_build_object('kind', n.kind, 'from', n.from_user, 'name', p.display_name, 'data', n.data) order by n.created_at), '[]')
      from fresh n left join public.profiles p on p.id = n.from_user
    )
  ) into result;
  return result;
end;
$function$;

revoke all on function public.friend_pulse() from public, anon;
grant execute on function public.friend_pulse() to authenticated;
