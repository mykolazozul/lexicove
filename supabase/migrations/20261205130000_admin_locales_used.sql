-- Interface languages in the admin overview count people who used a language for two minutes or
-- more ("locale_used", sent by src/lib/analytics.ts), not every app opening.
do $$
declare
  def text;
begin
  def := pg_get_functiondef('public.admin_overview'::regproc);
  def := replace(def, $q$(select coalesce(locale, '?') k, count(*) n from events where name = 'app_open' group by 1)$q$, $q$(select coalesce(locale, '?') k, count(distinct coalesce(user_id::text, id::text)) n from events where name = 'locale_used' group by 1)$q$);
  if position('locale_used' in def) = 0 then
    raise exception 'locales part not found';
  end if;
  execute def;
end $$;
