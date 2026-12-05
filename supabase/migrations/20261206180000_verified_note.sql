-- A newly verified person hears about it, with a pointer to pick their badge.
create or replace function public.admin_set_verified(p_user uuid, p_verified boolean)
returns void
language plpgsql security definer set search_path = '' as $function$
begin
  perform private.require_role('owner');
  update public.profiles set verified = p_verified where id = p_user;
  if not found then
    raise exception 'no such user';
  end if;
  if p_verified and p_user <> (select auth.uid()) then
    insert into public.notes (user_id, kind, from_user) values (p_user, 'verified', null);
  end if;
  insert into public.admin_audit_log (actor_id, action, target_id, details)
  values ((select auth.uid()), 'set_verified', p_user, jsonb_build_object('verified', p_verified));
end;
$function$;
