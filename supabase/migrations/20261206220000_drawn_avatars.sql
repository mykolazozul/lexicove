-- Drawn avatars replace the emoji ones (which stay switched off): twelve characters in one style,
-- priced by the economy's tiers (common 600, rare 1 500, epic 3 500, legendary 8 000).

insert into public.shop_items (id, kind, price, rarity, data, consumable, sort, active) values
  ('avatar_art_fox', 'avatar', 600, 'common', '{"art": "fox"}', false, 1, true),
  ('avatar_art_cat', 'avatar', 600, 'common', '{"art": "cat"}', false, 2, true),
  ('avatar_art_panda', 'avatar', 600, 'common', '{"art": "panda"}', false, 3, true),
  ('avatar_art_penguin', 'avatar', 600, 'common', '{"art": "penguin"}', false, 4, true),
  ('avatar_art_bunny', 'avatar', 600, 'common', '{"art": "bunny"}', false, 5, true),
  ('avatar_art_frog', 'avatar', 600, 'common', '{"art": "frog"}', false, 6, true),
  ('avatar_art_owl', 'avatar', 1500, 'rare', '{"art": "owl"}', false, 7, true),
  ('avatar_art_bear', 'avatar', 1500, 'rare', '{"art": "bear"}', false, 8, true),
  ('avatar_art_robot', 'avatar', 1500, 'rare', '{"art": "robot"}', false, 9, true),
  ('avatar_art_astronaut', 'avatar', 3500, 'epic', '{"art": "astronaut"}', false, 10, true),
  ('avatar_art_octopus', 'avatar', 3500, 'epic', '{"art": "octopus"}', false, 11, true),
  ('avatar_art_dragon', 'avatar', 8000, 'legendary', '{"art": "dragon"}', false, 12, true)
on conflict (id) do update set price = excluded.price, rarity = excluded.rarity, data = excluded.data, active = true;
