-- Town: a new personal best tells the friends it overtook (once a day per friend), in the bell.
create or replace function public.town_record(p_worth integer, p_won boolean, p_variant text, p_players integer, p_rounds integer)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  before integer;
  score integer := greatest(0, least(p_worth, 100000));
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if (select count(*) from public.town_records where user_id = uid and created_at > now() - interval '1 day') >= 40 then
    raise exception 'too_many';
  end if;
  select max(r.worth) into before from public.town_records r where r.user_id = uid;
  insert into public.town_records (user_id, worth, won, variant, players, rounds)
  values (uid, score, p_won, p_variant, p_players, greatest(1, least(p_rounds, 1000)));
  if score > coalesce(before, 0) then
    insert into public.notes (user_id, kind, from_user, data)
    select fb.user_id, 'town_beaten', uid, jsonb_build_object('score', score, 'yours', fb.best)
    from public.friendships f
    join (select t.user_id, max(t.worth) as best from public.town_records t group by t.user_id) fb
      on fb.user_id = case when f.requester = uid then f.addressee else f.requester end
    where f.status = 'accepted' and uid in (f.requester, f.addressee)
      and fb.best < score and fb.best >= coalesce(before, 0)
      and not exists (
        select 1 from public.notes n where n.user_id = fb.user_id and n.from_user = uid and n.kind = 'town_beaten' and n.created_at > now() - interval '1 day'
      );
  end if;
end;
$$;
revoke all on function public.town_record(integer, boolean, text, integer, integer) from public, anon;
grant execute on function public.town_record(integer, boolean, text, integer, integer) to authenticated;
