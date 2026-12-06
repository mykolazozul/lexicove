-- Records by setup: a game played for 30 seconds, or a small crossword, has records of its own
-- (and friends hear of a beaten one only against the same setup). The usual setup is variant ''.
-- Hand-picked words stay practice (no record), as before.

alter table public.game_bests add column if not exists variant text not null default '';
alter table public.game_bests drop constraint if exists game_bests_variant_check;
alter table public.game_bests add constraint game_bests_variant_check check (variant ~ '^[a-z0-9-]{0,24}$');
alter table public.game_bests drop constraint game_bests_pkey;
alter table public.game_bests add primary key (user_id, game, variant);

-- Saving a best (the device's own, synced): per setup.
drop function if exists public.game_best_save(text, numeric, boolean);
create or replace function public.game_best_save(p_game text, p_score numeric, p_lower boolean, p_variant text default '')
returns numeric language plpgsql security definer set search_path = '' as $function$
declare
  uid uuid := auth.uid();
  lower_better boolean;
  kept numeric;
begin
  if uid is null then
    raise exception 'unauthorized' using errcode = '42501';
  end if;
  if not (p_game = any (private.game_ids())) then raise exception 'bad_game'; end if;
  if coalesce(p_variant, '') !~ '^[a-z0-9-]{0,24}$' then raise exception 'bad_variant'; end if;
  lower_better := private.game_lower(p_game);
  if p_score is null or p_score < 0 or p_score > 100000 or (lower_better and p_score < 1) then raise exception 'bad_score'; end if;
  insert into public.game_bests as b (user_id, game, variant, score) values (uid, p_game, coalesce(p_variant, ''), p_score)
  on conflict (user_id, game, variant) do update
    set score = case when lower_better then least(b.score, excluded.score) else greatest(b.score, excluded.score) end,
        updated_at = now()
  returning score into kept;
  return kept;
end;
$function$;
revoke all on function public.game_best_save(text, numeric, boolean, text) from public, anon;
grant execute on function public.game_best_save(text, numeric, boolean, text) to authenticated;

-- The reward: a best is a best within its own setup.
drop function if exists public.game_reward(text, numeric, integer, boolean);
create or replace function public.game_reward(p_game text, p_score numeric, p_correct integer, p_ranked boolean default true, p_variant text default '')
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare
  uid uuid := (select auth.uid());
  zone text;
  today_start timestamptz;
  plays_today integer;
  last_play timestamptz;
  bests_today integer;
  previous numeric;
  is_best boolean := false;
  xp_gain integer;
  coin_gain integer := 0;
  first_today boolean;
  week_start timestamptz := date_trunc('week', now());
  all_games boolean := false;
  setup text := coalesce(p_variant, '');
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if not (p_game = any (private.game_ids())) then
    raise exception 'bad_game';
  end if;
  if setup !~ '^[a-z0-9-]{0,24}$' then raise exception 'bad_variant'; end if;
  if p_score is null or p_score < 0 or p_score > 100000 then raise exception 'bad_score'; end if;

  perform pg_advisory_xact_lock(hashtext('game_reward:' || uid::text));
  select coalesce(time_zone, 'UTC') into zone from public.profiles where id = uid;
  today_start := (date_trunc('day', now() at time zone zone)) at time zone zone;

  select count(*), max(created_at), count(*) filter (where best)
    into plays_today, last_play, bests_today
    from public.game_plays where user_id = uid and created_at >= today_start;
  first_today := plays_today = 0;

  xp_gain := least(40, 2 * greatest(0, coalesce(p_correct, 0)));
  if plays_today >= 10 then xp_gain := xp_gain / 2; end if;
  if last_play is not null and last_play > now() - interval '4 seconds' then xp_gain := 0; end if;

  select score into previous from public.game_bests where user_id = uid and game = p_game and variant = setup;
  if p_ranked and p_score > 0 and (previous is null or (case when private.game_lower(p_game) then p_score < previous else p_score > previous end)) then
    is_best := true;
    insert into public.game_bests (user_id, game, variant, score, updated_at) values (uid, p_game, setup, p_score, now())
    on conflict (user_id, game, variant) do update set score = excluded.score, updated_at = now();
  end if;

  if first_today and xp_gain > 0 then coin_gain := coin_gain + 10; end if;
  if is_best and previous is not null and bests_today < 5 then coin_gain := coin_gain + 5; end if;

  insert into public.game_plays (user_id, game, score, xp, coins, best) values (uid, p_game, p_score, xp_gain, coin_gain, is_best);

  if (select count(distinct game) from public.game_plays where user_id = uid and created_at >= week_start) >= 12
     and not exists (select 1 from public.coin_ledger where user_id = uid and reason = 'games_week:' || week_start::date) then
    all_games := true;
    coin_gain := coin_gain + 36;
    insert into public.coin_ledger (user_id, amount, reason) values (uid, 36, 'games_week:' || week_start::date);
  end if;

  if xp_gain > 0 or coin_gain > 0 then
    update public.profiles set xp = xp + xp_gain, coins = coins + coin_gain where id = uid;
  end if;
  if coin_gain - (case when all_games then 36 else 0 end) > 0 then
    insert into public.coin_ledger (user_id, amount, reason) values (uid, coin_gain - (case when all_games then 36 else 0 end), 'game:' || p_game);
  end if;
  if xp_gain > 0 then perform private.league_add_xp(uid, xp_gain); end if;
  perform private.game_check_achievements(uid);

  return jsonb_build_object('xp', xp_gain, 'coins', coin_gain, 'best', is_best, 'first', first_today and xp_gain > 0, 'all', all_games, 'tired', plays_today >= 10);
end;
$function$;
revoke all on function public.game_reward(text, numeric, integer, boolean, text) from public, anon;
grant execute on function public.game_reward(text, numeric, integer, boolean, text) to authenticated;

-- A friend hears of a beaten record only against the same setup, and which setup it was.
create or replace function private.notify_record_beaten()
returns trigger language plpgsql security definer set search_path = '' as $function$
begin
  if tg_op = 'UPDATE' and new.score = old.score then return new; end if;
  insert into public.notes (user_id, kind, from_user, data)
  select fb.user_id, 'record_beaten', new.user_id, jsonb_build_object('game', new.game, 'variant', new.variant, 'score', new.score, 'yours', fb.score)
  from public.friendships f
  join public.game_bests fb on fb.user_id = case when f.requester = new.user_id then f.addressee else f.requester end
    and fb.game = new.game and fb.variant = new.variant
  where f.status = 'accepted' and new.user_id in (f.requester, f.addressee)
    and (case when private.game_lower(new.game) then new.score < fb.score else new.score > fb.score end)
    -- once a day per friend, game and setup is plenty
    and not exists (
      select 1 from public.notes n where n.user_id = fb.user_id and n.from_user = new.user_id and n.kind = 'record_beaten'
        and n.data->>'game' = new.game and coalesce(n.data->>'variant', '') = new.variant and n.created_at > now() - interval '1 day'
    );
  return new;
end;
$function$;

-- A profile shows the records of the usual setup.
do $$
declare def text;
begin
  def := pg_get_functiondef('public.public_profile(uuid)'::regprocedure);
  def := replace(def, 'from public.game_bests g where g.user_id = p.id', 'from public.game_bests g where g.user_id = p.id and g.variant = ''''');
  if position('g.variant = ''''' in def) = 0 then raise exception 'profile patch did not apply'; end if;
  execute def;
end $$;
