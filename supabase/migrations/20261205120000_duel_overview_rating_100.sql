-- Someone who hasn't played yet shows the new starting rating, 100 (was 1000).
do $$
declare
  def text;
begin
  def := pg_get_functiondef('public.duel_overview'::regproc);
  def := replace(def, 'coalesce(s.rating, 1000)', 'coalesce(s.rating, 100)');
  def := replace(def, 'coalesce(s.best_rating, 1000)', 'coalesce(s.best_rating, 100)');
  execute def;
end $$;
