-- Deleting one's own account (Settings → Privacy): the auth user goes, and with it, through the
-- foreign keys' "on delete cascade", their profile, words, progress, books, messages, games and
-- the rest. The page removes the files of cloud books first (storage can't be emptied from SQL).
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  delete from auth.users where id = uid;
end;
$function$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
