-- Notes reach the phone too: an invite to play together, a friend beating your record, being
-- verified. A trigger on notes calls the push function (as the duel invite does); the function
-- reads who to tell through push_note_targets. The duel switch in Settings covers these as well.

create or replace function public.push_note_targets(p_note bigint)
returns table(id uuid, endpoint text, p256dh text, auth text, locale text, kind text, name text, data jsonb)
language sql stable security definer set search_path = '' as $function$
  select s.id, s.endpoint, s.p256dh, s.auth, s.locale, n.kind, coalesce(f.display_name, f.username, 'Lexicove'), n.data
  from public.notes n
  join public.profiles p on p.id = n.user_id
  left join public.profiles f on f.id = n.from_user
  join public.push_subscriptions s on s.user_id = n.user_id
  where n.id = p_note and n.created_at > now() - interval '10 minutes' and p.duel_push
    and n.kind in ('room_invite', 'record_beaten', 'verified');
$function$;
revoke all on function public.push_note_targets(bigint) from public, anon, authenticated;
grant execute on function public.push_note_targets(bigint) to service_role;

create or replace function private.note_push()
returns trigger language plpgsql security definer set search_path = '' as $function$
begin
  if new.kind in ('room_invite', 'record_beaten', 'verified')
    and exists (select 1 from public.push_subscriptions s where s.user_id = new.user_id)
    and (select duel_push from public.profiles where id = new.user_id) then
    perform net.http_post(
      url := 'https://eahfdgqyjeyensmskvcg.supabase.co/functions/v1/push',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-cron-token', (select decrypted_secret from vault.decrypted_secrets where name = 'push_cron_token')
      ),
      body := jsonb_build_object('action', 'note', 'note', new.id)
    );
  end if;
  return new;
end;
$function$;

drop trigger if exists notes_push on public.notes;
create trigger notes_push after insert on public.notes for each row execute function private.note_push();

-- An invite to a room leaves a note for each friend invited (the push rides on it).
create or replace function private.room_invite_note()
returns trigger language plpgsql security definer set search_path = '' as $function$
declare
  r public.game_rooms;
begin
  if new.state <> 'invited' then return new; end if;
  select * into r from public.game_rooms where id = new.room;
  insert into public.notes (user_id, kind, from_user, data)
  values (new.user_id, 'room_invite', r.host, jsonb_build_object('room', r.id, 'game', r.game));
  return new;
end;
$function$;

drop trigger if exists room_players_invite_note on public.game_room_players;
create trigger room_players_invite_note after insert on public.game_room_players for each row execute function private.room_invite_note();
