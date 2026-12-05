-- Economy, second pass. An active day (about 60 answers, the goal, the chest, the quests, a
-- couple of games) earns about 140 coins, so the shop lasts:
--   common ≈ 600 (four or five days), rare ≈ 1 500 (two weeks), epic ≈ 3 500 (a month),
--   legendary ≈ 8 000 (two months); boosts stay within a few days (300–400).
-- Coins: 1 per right answer up to 40 a day (was 150); the daily goal 25 (was 20); the chest
-- 10–25, sometimes 30–60 (was 10–30 / 40–80); daily quests 10–20 (were 15–25); every seventh
-- day of a streak +50. XP: answers as before but up to 1 500 a day (was 3 000); games 2 XP a
-- right answer up to 40 (was 1, up to 30), so a game counts like a short lesson.

-- ---------- prices ----------
update public.shop_items set price = case
    when kind = 'boost' and id = 'double_xp' then 300
    when kind = 'boost' and id = 'streak_freeze' then 400
    when kind = 'title' and price = 0 then 0 -- titles earned by achievements stay free
    when kind = 'theme' and rarity = 'rare' then 2000
    when kind = 'theme' and rarity = 'epic' then 4000
    when rarity = 'common' then 600
    when rarity = 'rare' then 1500
    when rarity = 'epic' then 3500
    when rarity = 'legendary' then 8000
    else price end
where active;

-- ---------- answers, goal, streak ----------
do $$
declare def text;
begin
  def := pg_get_functiondef('private.on_review'::regproc);
  if position('3000 - stats.xp_today' in def) = 0 or position('stats.coins_today < 150' in def) = 0 then
    raise exception 'on_review changed; review this migration';
  end if;
  def := replace(def, '3000 - stats.xp_today', '1500 - stats.xp_today');
  def := replace(def, 'stats.coins_today < 150', 'stats.coins_today < 40');
  def := replace(def, $q$    bonus := bonus + 20;
    xp_gain := xp_gain + 50;
    insert into public.coin_ledger (user_id, amount, reason) values (new.user_id, 20, 'daily_goal');$q$,
    $q$    bonus := bonus + 25;
    xp_gain := xp_gain + 50;
    insert into public.coin_ledger (user_id, amount, reason) values (new.user_id, 25, 'daily_goal');$q$);
  -- Every seventh day of a streak pays 50, once, on the first answer of that day.
  def := replace(def, $q$    stats.best_streak := greatest(stats.best_streak, stats.current_streak);$q$,
    $q$    stats.best_streak := greatest(stats.best_streak, stats.current_streak);
    if stats.current_streak > 0 and stats.current_streak % 7 = 0 then
      bonus := bonus + 50;
      insert into public.coin_ledger (user_id, amount, reason) values (new.user_id, 50, 'streak_week');
    end if;$q$);
  execute def;
end $$;

-- ---------- the chest ----------
do $$
declare def text;
begin
  def := pg_get_functiondef('public.open_daily_chest()'::regprocedure);
  def := replace(def, 'reward := case when roll < 0.7 then 10 + floor(random() * 21)::integer else 40 + floor(random() * 41)::integer end;',
                      'reward := case when roll < 0.75 then 10 + floor(random() * 16)::integer else 30 + floor(random() * 31)::integer end;');
  execute def;
end $$;

-- ---------- daily quests ----------
do $$
declare def text;
begin
  def := pg_get_functiondef('public.ensure_quests()'::regprocedure);
  def := replace(def, $q$        ('answers', 'answers', 20, 15),
        ('answers', 'answers', 40, 25),
        ('correct', 'correct', 15, 15),
        ('correct', 'correct', 30, 25),
        ('goal', 'goal', 1, 25),
        ('mode', 'mode:cards', 15, 15),
        ('mode', 'mode:choice', 10, 20),
        ('mode', 'mode:typing', 10, 20),
        ('new', 'new_words', 5, 20)$q$, $q$        ('answers', 'answers', 20, 10),
        ('answers', 'answers', 40, 20),
        ('correct', 'correct', 15, 10),
        ('correct', 'correct', 30, 20),
        ('goal', 'goal', 1, 15),
        ('mode', 'mode:cards', 15, 10),
        ('mode', 'mode:choice', 10, 15),
        ('mode', 'mode:typing', 10, 15),
        ('new', 'new_words', 5, 15)$q$);
  execute def;
end $$;

-- ---------- games ----------
do $$
declare def text;
begin
  def := pg_get_functiondef('public.game_reward(text, numeric, integer)'::regprocedure);
  def := replace(def, 'xp_gain := least(30, greatest(0, coalesce(p_correct, 0)));', 'xp_gain := least(40, 2 * greatest(0, coalesce(p_correct, 0)));');
  execute def;
end $$;
