-- Chests in the shop: four of them, from a wooden one to a legendary case. What falls out is
-- drawn here, on the server: coins, a boost, or a cosmetic of some rarity the person doesn't
-- own yet (if they own them all, its worth in coins instead). Coins come back on average a bit
-- under the price; the items make up the rest, so a chest is a gamble on style, not a mint.

create table if not exists public.chest_kinds (
  id text primary key,
  tier text not null check (tier in ('wood', 'silver', 'gold', 'legend')),
  price integer not null check (price > 0),
  sort integer not null default 0,
  active boolean not null default true
);
alter table public.chest_kinds enable row level security;
drop policy if exists "anyone reads chests" on public.chest_kinds;
create policy "anyone reads chests" on public.chest_kinds for select to anon, authenticated using (active);

insert into public.chest_kinds (id, tier, price, sort) values
  ('chest_wood', 'wood', 300, 1),
  ('chest_silver', 'silver', 900, 2),
  ('chest_gold', 'gold', 2500, 3),
  ('chest_legend', 'legend', 6000, 4)
on conflict (id) do update set tier = excluded.tier, price = excluded.price, sort = excluded.sort, active = true;

-- One cosmetic of a rarity the person doesn't have; null when they have them all.
create or replace function private.chest_pick_item(p_user uuid, p_rarity text)
returns public.shop_items language sql volatile security definer set search_path = '' as $$
  select i.* from public.shop_items i
  where i.active and i.price > 0 and i.kind <> 'boost' and i.rarity = p_rarity and i.requires_achievement is null
    and not exists (select 1 from public.inventory v where v.user_id = p_user and v.item_id = i.id)
  order by random() limit 1;
$$;

create or replace function public.open_shop_chest(p_chest text)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
  chest public.chest_kinds;
  balance integer;
  r double precision := random();
  prize text;
  rarity text;
  won integer := 0;
  item public.shop_items;
  fallback constant jsonb := '{"common": 400, "rare": 1000, "epic": 2500, "legendary": 6000}';
begin
  if uid is null then raise exception 'sign in first'; end if;
  select * into chest from public.chest_kinds where id = p_chest and active;
  if not found then raise exception 'no such item'; end if;
  select coins into balance from public.profiles where id = uid for update;
  if balance < chest.price then raise exception 'not enough coins'; end if;

  -- What the roll gives, by the chest's tier.
  if chest.tier = 'wood' then
    prize := case when r < 0.05 then 'freeze' when r < 0.13 then 'common' when r < 0.15 then 'rare' else 'coins' end;
    if prize = 'coins' then won := 120 + floor(random() * 261)::integer; end if;
  elsif chest.tier = 'silver' then
    prize := case when r < 0.08 then 'boost' when r < 0.12 then 'freeze' when r < 0.28 then 'common' when r < 0.38 then 'rare' when r < 0.41 then 'epic' else 'coins' end;
    if prize = 'coins' then won := 350 + floor(random() * 751)::integer; end if;
  elsif chest.tier = 'gold' then
    prize := case when r < 0.25 then 'rare' when r < 0.40 then 'epic' when r < 0.44 then 'legendary' else 'coins' end;
    if prize = 'coins' then won := 1000 + floor(random() * 2001)::integer; end if;
  else
    prize := case when r < 0.65 then 'epic' else 'legendary' end;
  end if;

  if prize in ('common', 'rare', 'epic', 'legendary') then
    rarity := prize;
    item := private.chest_pick_item(uid, rarity);
    if item.id is null then
      prize := 'coins';
      won := (fallback ->> rarity)::integer;
    else
      prize := 'item';
      insert into public.inventory (user_id, item_id, quantity) values (uid, item.id, 1)
      on conflict (user_id, item_id) do nothing;
    end if;
  elsif prize = 'freeze' then
    insert into public.inventory (user_id, item_id, quantity) values (uid, 'streak_freeze', 1)
    on conflict (user_id, item_id) do update set quantity = public.inventory.quantity + 1;
  elsif prize = 'boost' then
    insert into public.inventory (user_id, item_id, quantity) values (uid, 'double_xp', 1)
    on conflict (user_id, item_id) do update set quantity = public.inventory.quantity + 1;
  end if;

  update public.profiles set coins = coins - chest.price + won where id = uid;
  insert into public.coin_ledger (user_id, amount, reason) values (uid, -chest.price, 'chest:' || chest.id);
  if won > 0 then
    insert into public.coin_ledger (user_id, amount, reason) values (uid, won, 'chest_prize:' || chest.id);
  end if;

  return jsonb_build_object(
    'prize', prize,
    'coins', won,
    'rarity', case when prize = 'item' then item.rarity when prize in ('freeze', 'boost') then 'rare' else null end,
    'item', case when prize = 'item' then jsonb_build_object('id', item.id, 'kind', item.kind, 'rarity', item.rarity, 'data', item.data) end,
    'balance', balance - chest.price + won
  );
end;
$function$;

revoke all on function public.open_shop_chest(text) from public, anon;
grant execute on function public.open_shop_chest(text) to authenticated;
