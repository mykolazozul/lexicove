-- A chat inside an online board game. Only the match's players can read it; every message goes
-- through the same word filter as the other chats, is at most 200 characters, and a player
-- can't send more than three in five seconds. (Reactions are only flashed over the socket and
-- never stored.)

create table if not exists public.board_chat (
  id bigint generated always as identity primary key,
  match uuid not null references public.board_matches (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 200),
  created_at timestamptz not null default now()
);
create index if not exists board_chat_match_idx on public.board_chat (match, id);
alter table public.board_chat enable row level security;
drop policy if exists "players read their game chat" on public.board_chat;
create policy "players read their game chat" on public.board_chat for select to authenticated using (private.in_board(match));

do $$ begin
  alter publication supabase_realtime add table public.board_chat;
exception when duplicate_object then null; end $$;

create or replace function public.board_say(p_match uuid, p_text text)
returns void language plpgsql security definer set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
  clean text := btrim(coalesce(p_text, ''));
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if not exists (select 1 from public.board_players where match = p_match and user_id = uid and state = 'joined') then raise exception 'match_gone'; end if;
  if char_length(clean) < 1 or char_length(clean) > 200 then raise exception 'bad_state'; end if;
  if (select count(*) from public.board_chat where match = p_match and user_id = uid and created_at > now() - interval '5 seconds') >= 3 then
    raise exception 'too_fast';
  end if;
  insert into public.board_chat (match, user_id, body) values (p_match, uid, (private.filter_profanity(clean)).masked);
end;
$function$;

revoke all on function public.board_say(uuid, text) from public, anon;
grant execute on function public.board_say(uuid, text) to authenticated;
