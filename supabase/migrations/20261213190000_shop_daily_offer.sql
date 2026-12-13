-- Today's offer: each person gets their own item of the day (rare or better, not yet theirs)
-- with their own discount, 5 to 39 percent, fixed for the day. Buying it charges that price.
create table if not exists public.shop_offers (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  item_id text not null references public.shop_items (id) on delete cascade,
  pct integer not null check (pct between 5 and 39),
  primary key (user_id, day)
);
alter table public.shop_offers enable row level security;
-- Read and written only through the functions below.

create or replace function public.shop_offer()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  today date := (now() at time zone 'utc')::date;
  offer public.shop_offers;
begin
  if uid is null then return null; end if;
  select * into offer from public.shop_offers where user_id = uid and day = today;
  if not found then
    insert into public.shop_offers (user_id, day, item_id, pct)
    select uid, today, i.id, 5 + floor(random() * 35)::integer
    from public.shop_items i
    where i.active and not i.consumable and i.price > 0 and i.requires_achievement is null and i.rarity <> 'common'
      and not exists (select 1 from public.inventory v where v.user_id = uid and v.item_id = i.id)
    order by random() limit 1
    on conflict (user_id, day) do nothing
    returning * into offer;
    if offer.item_id is null then
      select * into offer from public.shop_offers where user_id = uid and day = today;
    end if;
  end if;
  if offer.item_id is null then return null; end if;
  delete from public.shop_offers where user_id = uid and day < today - 2;
  return jsonb_build_object('item', offer.item_id, 'pct', offer.pct);
end;
$$;
revoke all on function public.shop_offer() from public, anon;
grant execute on function public.shop_offer() to authenticated;

create or replace function public.buy_item(p_item text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  item public.shop_items;
  balance integer;
  cost integer;
  off integer;
begin
  if uid is null then
    raise exception 'sign in first';
  end if;
  select * into item from public.shop_items where id = p_item and active;
  if not found then
    raise exception 'no such item';
  end if;
  if item.requires_achievement is not null and not exists (
    select 1 from public.user_achievements where user_id = uid and achievement_id = item.requires_achievement
  ) then
    raise exception 'locked';
  end if;
  if not item.consumable and exists (select 1 from public.inventory where user_id = uid and item_id = p_item) then
    raise exception 'already owned';
  end if;

  -- Today's offer for this person: its discount.
  select pct into off from public.shop_offers where user_id = uid and day = (now() at time zone 'utc')::date and item_id = p_item;
  cost := case when off is null then item.price else round(item.price * (100 - off) / 100.0)::integer end;

  select coins into balance from public.profiles where id = uid for update;
  if balance < cost then
    raise exception 'not enough coins';
  end if;

  update public.profiles set coins = coins - cost where id = uid;
  insert into public.inventory (user_id, item_id, quantity) values (uid, p_item, 1)
  on conflict (user_id, item_id) do update set quantity = public.inventory.quantity + 1;
  if cost > 0 then
    insert into public.coin_ledger (user_id, amount, reason) values (uid, -cost, 'buy:' || p_item);
  end if;
  return balance - cost;
end;
$$;
