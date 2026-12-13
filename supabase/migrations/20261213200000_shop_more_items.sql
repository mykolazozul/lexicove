-- More things in the shop, of the kinds already there: frames, banners, card backs, name
-- colours, titles to buy and sound packs (their looks are in src/styles/index.css and
-- src/lib/sounds.ts).
insert into public.shop_items (id, kind, price, rarity, data, sort, active, consumable) values
  ('frame_ocean', 'frame', 1500, 'rare', '{"style":"ocean"}', 36, true, false),
  ('frame_emerald', 'frame', 1500, 'rare', '{"style":"emerald"}', 37, true, false),
  ('frame_ice', 'frame', 3500, 'epic', '{"style":"ice"}', 38, true, false),
  ('frame_galaxy', 'frame', 8000, 'legendary', '{"style":"galaxy"}', 39, true, false),
  ('banner_ocean', 'banner', 1500, 'rare', '{"style":"ocean"}', 58, true, false),
  ('banner_forest', 'banner', 3500, 'epic', '{"style":"forest"}', 59, true, false),
  ('banner_neoncity', 'banner', 3500, 'epic', '{"style":"neoncity"}', 60, true, false),
  ('card_hex', 'card_back', 600, 'common', '{"style":"hex"}', 74, true, false),
  ('card_stars', 'card_back', 1500, 'rare', '{"style":"stars"}', 75, true, false),
  ('card_marble', 'card_back', 3500, 'epic', '{"style":"marble"}', 76, true, false),
  ('color_emerald', 'name_color', 600, 'common', '{"color":"#34d399"}', 101, true, false),
  ('color_rose', 'name_color', 600, 'common', '{"color":"#fb7185"}', 102, true, false),
  ('color_sky', 'name_color', 1500, 'rare', '{"color":"#38bdf8"}', 103, true, false),
  ('title_polyglot', 'title', 1500, 'rare', '{}', 68, true, false),
  ('title_idiom_master', 'title', 1500, 'rare', '{}', 69, true, false),
  ('title_grandmaster', 'title', 3500, 'epic', '{}', 70, true, false),
  ('sound_chime', 'sound', 1500, 'rare', '{"pack":"chime"}', 83, true, false),
  ('sound_harp', 'sound', 1500, 'rare', '{"pack":"harp"}', 84, true, false),
  ('sound_kalimba', 'sound', 1500, 'rare', '{"pack":"kalimba"}', 85, true, false),
  ('sound_bubble', 'sound', 600, 'common', '{"pack":"bubble"}', 86, true, false)
on conflict (id) do nothing;
