-- Verified people pick what stands for their check: a few kinds of check and a few emoji.

alter table public.profiles add column if not exists verified_badge text not null default 'check'
  check (verified_badge in ('check', 'check-gold', 'check-green', 'check-pink', 'seal', 'star', 'crown', 'gem', 'fire', 'sparkles'));

create or replace function private.public_card(p_user uuid)
returns jsonb
language sql stable security definer set search_path = '' as $function$
  select jsonb_build_object(
    'id', p.id, 'username', p.username, 'display_name', p.display_name, 'avatar_url', p.avatar_url,
    'role', p.role, 'xp', p.xp, 'equipped', p.equipped, 'verified', p.verified, 'badge', p.verified_badge
  )
  from public.profiles p where p.id = p_user;
$function$;

create or replace function public.set_verified_badge(p_badge text)
returns void
language plpgsql security definer set search_path = '' as $function$
begin
  update public.profiles set verified_badge = p_badge
  where id = (select auth.uid()) and verified;
  if not found then raise exception 'not_verified'; end if;
end;
$function$;

revoke all on function public.set_verified_badge(text) from public, anon;
grant execute on function public.set_verified_badge(text) to authenticated;
