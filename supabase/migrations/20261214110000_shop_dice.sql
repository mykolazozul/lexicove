-- Dice to buy: a new kind in the shop, worn in the "dice" slot and used by every board game with
-- dice (Town, backgammon). The plain ivory set is everyone's without buying.
alter table public.shop_items drop constraint if exists shop_items_kind_check;
alter table public.shop_items add constraint shop_items_kind_check
  check (kind in ('avatar', 'frame', 'banner', 'theme', 'title', 'card_back', 'sound', 'name_color', 'boost', 'dice'));

create or replace function public.equip_item(p_slot text, p_item text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  uid uuid := (select auth.uid());
  item public.shop_items;
  result jsonb;
begin
  if uid is null then
    raise exception 'sign in first';
  end if;
  if p_slot not in ('avatar', 'frame', 'banner', 'title', 'card_back', 'sound', 'name_color', 'dice') then
    raise exception 'bad slot';
  end if;

  if p_item is null then
    update public.profiles set equipped = equipped - p_slot where id = uid returning equipped into result;
    return result;
  end if;

  select * into item from public.shop_items where id = p_item;
  if not found or item.kind <> p_slot then
    raise exception 'item does not fit this slot';
  end if;
  -- Free achievement items too must be claimed (buy_item checks the achievement) before use.
  if not exists (select 1 from public.inventory where user_id = uid and item_id = p_item) then
    raise exception 'not owned';
  end if;

  update public.profiles set equipped = equipped || jsonb_build_object(p_slot, p_item) where id = uid returning equipped into result;
  return result;
end;
$$;

revoke all on function public.equip_item(text, text) from public, anon;
grant execute on function public.equip_item(text, text) to authenticated;

insert into public.shop_items (id, kind, price, rarity, data, sort, active, consumable) values
  ('dice_wood', 'dice', 600, 'common', '{"style":"wood"}', 77, true, false),
  ('dice_marble', 'dice', 1500, 'rare', '{"style":"marble"}', 78, true, false),
  ('dice_obsidian', 'dice', 1500, 'rare', '{"style":"obsidian"}', 79, true, false),
  ('dice_neon', 'dice', 3500, 'epic', '{"style":"neon"}', 80, true, false),
  ('dice_gold', 'dice', 8000, 'legendary', '{"style":"gold"}', 81, true, false)
on conflict (id) do nothing;
