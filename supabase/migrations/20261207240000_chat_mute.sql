-- A chat can be muted for a while or for good: its messages still come in, but it doesn't count
-- towards what's unread (no badge) until the mute is over.
alter table public.chat_reads add column if not exists muted_until timestamptz;
alter table public.chat_reads alter column read_at drop not null;

create or replace function public.chat_mute(p_room text, p_until timestamptz)
returns void language plpgsql security definer set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null or p_room is null or length(p_room) > 120 then return; end if;
  if p_room like 'dm:%' and not private.dm_member(p_room, uid) then return; end if;
  if p_room not like 'dm:%' and not exists (select 1 from public.chat_rooms where id = p_room) then return; end if;
  insert into public.chat_reads (user_id, room, read_at, muted_until) values (uid, p_room, null, p_until)
  on conflict (user_id, room) do update set muted_until = excluded.muted_until;
end;
$function$;
revoke all on function public.chat_mute(text, timestamptz) from public, anon;
grant execute on function public.chat_mute(text, timestamptz) to authenticated;

do $$
declare def text;
begin
  def := pg_get_functiondef('public.chat_threads()'::regprocedure);
  def := replace(def, $q$'last', last, 'unread', least(unread, 99)$q$, $q$'last', last, 'unread', least(unread, 99),
      'muted_until', (select cr.muted_until from public.chat_reads cr where cr.user_id = uid and cr.room = threads.room and cr.muted_until > now())$q$);
  if position('muted_until' in def) = 0 then raise exception 'threads patch did not apply'; end if;
  execute def;
end $$;
