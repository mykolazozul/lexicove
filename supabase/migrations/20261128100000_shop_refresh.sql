-- Shop refresh: the animated avatars leave the shop, and the plain gradient banners make way for
-- banners with an idea of their own (src/styles/index.css, .banner-*). Items people already own
-- stay in their inventory; inactive ones simply aren't sold or shown any more.

update public.shop_items set active = false where kind = 'avatar';
update public.shop_items set active = false
where id in ('banner_sunset', 'banner_aurora', 'banner_ocean', 'banner_stars', 'banner_matrix', 'banner_lava');

insert into public.shop_items (id, kind, price, rarity, data, sort) values
  ('banner_words', 'banner', 150, 'common', '{"style": "words"}', 50),
  ('banner_topo', 'banner', 150, 'common', '{"style": "topo"}', 51),
  ('banner_paper', 'banner', 250, 'rare', '{"style": "paper"}', 52),
  ('banner_halftone', 'banner', 300, 'rare', '{"style": "halftone"}', 53),
  ('banner_synthwave', 'banner', 450, 'epic', '{"style": "synthwave"}', 54),
  ('banner_blueprint', 'banner', 450, 'epic', '{"style": "blueprint"}', 55),
  ('banner_northern', 'banner', 600, 'epic', '{"style": "northern"}', 56),
  ('banner_galaxy', 'banner', 900, 'legendary', '{"style": "galaxy"}', 57)
on conflict (id) do update set kind = excluded.kind, price = excluded.price, rarity = excluded.rarity,
  data = excluded.data, sort = excluded.sort, active = true;
