-- Chests paid out too freely (a 300 chest could give 380). Coins now come back clearly under the
-- price on average, and only now and then above it: wood 80–320 (≈200), silver 250–950 (≈600),
-- gold 700–2600 (≈1 650).
do $$
declare def text;
begin
  def := pg_get_functiondef('public.open_shop_chest(text)'::regprocedure);
  def := replace(def, 'won := 120 + floor(random() * 261)::integer', 'won := 80 + floor(random() * 241)::integer');
  def := replace(def, 'won := 350 + floor(random() * 751)::integer', 'won := 250 + floor(random() * 701)::integer');
  def := replace(def, 'won := 1000 + floor(random() * 2001)::integer', 'won := 700 + floor(random() * 1901)::integer');
  execute def;
end $$;
