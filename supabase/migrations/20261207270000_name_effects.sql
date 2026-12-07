-- Name effects in the shop: glitch (soft and strong), neon, shine, fire, wave and holo.
-- Drawn by DisplayName (src/components/cosmetics.tsx) from data.effect; data.color is the base colour.
insert into public.shop_items (id, kind, price, rarity, data, sort, active) values
  ('name_glitch_soft', 'name_color', 2000, 'rare', '{"color": "#e2e8f0", "effect": "glitch-soft"}', 94, true),
  ('name_neon', 'name_color', 2500, 'rare', '{"color": "#f0abfc", "effect": "neon"}', 95, true),
  ('name_shine', 'name_color', 2500, 'rare', '{"color": "#fbbf24", "effect": "shine"}', 96, true),
  ('name_glitch', 'name_color', 4000, 'epic', '{"color": "#f8fafc", "effect": "glitch"}', 97, true),
  ('name_wave', 'name_color', 4000, 'epic', '{"color": "#67e8f9", "effect": "wave"}', 98, true),
  ('name_fire', 'name_color', 4500, 'epic', '{"color": "#fb923c", "effect": "fire"}', 99, true),
  ('name_holo', 'name_color', 8000, 'legendary', '{"color": "#c4b5fd", "effect": "holo"}', 100, true)
on conflict (id) do update set price = excluded.price, rarity = excluded.rarity, data = excluded.data, sort = excluded.sort, active = true;
