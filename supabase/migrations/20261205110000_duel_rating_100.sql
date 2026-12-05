-- Duel rating from 100, moved by every duel between people: ranked ones as before, friendly ones
-- and tournament matches by half as much. Everyone starts again at 100, and the rating achievement
-- asks for 400 instead of 1200.

alter table public.duel_stats alter column rating set default 100;
alter table public.duel_stats alter column best_rating set default 100;
update public.duel_stats set rating = 100, best_rating = 100;
update public.achievements set threshold = 400 where id = 'rating_1200';

create or replace function private.duel_check_achievements(p_user uuid)
returns void
language plpgsql security definer set search_path = '' as $function$
declare
  s public.duel_stats;
begin
  select * into s from public.duel_stats where user_id = p_user;
  if s.user_id is null then
    return;
  end if;
  if s.wins >= 1 then perform private.duel_award(p_user, 'duel_win_1'); end if;
  if s.wins >= 10 then perform private.duel_award(p_user, 'duel_win_10'); end if;
  if s.wins >= 50 then perform private.duel_award(p_user, 'duel_win_50'); end if;
  if s.best_rating >= 400 then perform private.duel_award(p_user, 'rating_1200'); end if;
  if s.tournament_wins >= 1 then perform private.duel_award(p_user, 'tournament_win'); end if;
end;
$function$;

create or replace function private.duel_settle(p_duel uuid)
returns void
language plpgsql security definer set search_path = '' as $function$
declare
  d public.duels;
  b_correct_n integer;
  b_answered_n integer;
  b_time integer;
  a_eff bigint;
  b_eff bigint;
  result text;
  ra integer;
  rb integer;
  ka integer;
  kb integer;
  ea double precision;
  sa double precision;
  change_a integer;
  change_b integer;
  winner uuid;
  wins_today integer;
begin
  select * into d from public.duels where id = p_duel for update;
  if not found or d.status <> 'active' then
    return;
  end if;

  if d.kind = 'bot' then
    select count(*) filter (where (e->>'correct')::boolean), coalesce(sum((e->>'ms')::integer), 0)
    into b_correct_n, b_time
    from jsonb_array_elements(d.bot_plan) e;
    b_answered_n := 10;
  else
    b_correct_n := d.b_correct;
    b_answered_n := d.b_answered;
    b_time := d.b_time_ms;
  end if;

  a_eff := d.a_time_ms + (10 - d.a_answered) * 15000;
  b_eff := b_time + (10 - b_answered_n) * 15000;
  result := case
    when d.a_answered = 0 and b_answered_n = 0 then 'draw'
    when d.a_correct > b_correct_n then 'a'
    when d.a_correct < b_correct_n then 'b'
    when a_eff < b_eff then 'a'
    when a_eff > b_eff then 'b'
    else 'draw'
  end;

  update public.duels
  set status = 'finished', outcome = result, finished_at = now(),
    b_answered = b_answered_n, b_correct = b_correct_n, b_time_ms = b_time
  where id = p_duel;

  if d.kind = 'bot' then
    return;
  end if;

  insert into public.duel_stats (user_id) values (d.player_a), (d.player_b) on conflict do nothing;
  update public.duel_stats s
  set
    wins = s.wins + (case when (result = 'a' and s.user_id = d.player_a) or (result = 'b' and s.user_id = d.player_b) then 1 else 0 end),
    losses = s.losses + (case when (result = 'b' and s.user_id = d.player_a) or (result = 'a' and s.user_id = d.player_b) then 1 else 0 end),
    draws = s.draws + (case when result = 'draw' then 1 else 0 end),
    updated_at = now()
  where s.user_id in (d.player_a, d.player_b);

  -- Every duel between two people moves the rating: a ranked one fully, a friendly one or a
  -- tournament match by half (they are chosen opponents, so they count for less).
  select rating, case when ranked_games < 10 then 40 else 32 end into ra, ka from public.duel_stats where user_id = d.player_a for update;
  select rating, case when ranked_games < 10 then 40 else 32 end into rb, kb from public.duel_stats where user_id = d.player_b for update;
  if d.kind <> 'ranked' then
    ka := ka / 2;
    kb := kb / 2;
  end if;
  ea := 1 / (1 + power(10, (rb - ra) / 400.0));
  sa := case result when 'a' then 1 when 'b' then 0 else 0.5 end;
  change_a := round(ka * (sa - ea));
  change_b := round(kb * (ea - sa));
  update public.duel_stats
  set rating = greatest(0, rating + change_a), best_rating = greatest(best_rating, rating + change_a), ranked_games = ranked_games + 1
  where user_id = d.player_a;
  update public.duel_stats
  set rating = greatest(0, rating + change_b), best_rating = greatest(best_rating, rating + change_b), ranked_games = ranked_games + 1
  where user_id = d.player_b;
  update public.duels set a_rating_change = change_a, b_rating_change = change_b where id = p_duel;

  if d.kind = 'ranked' then
    -- A ranked win pays 10 coins, for up to ten wins a day.
    if result <> 'draw' then
      winner := case when result = 'a' then d.player_a else d.player_b end;
      select count(*) into wins_today from public.coin_ledger
      where user_id = winner and reason = 'duel_win' and created_at > now() - interval '1 day';
      if wins_today < 10 then
        perform private.duel_pay(winner, 10, 'duel_win');
      end if;
    end if;
  elsif d.kind = 'friendly' and d.stake > 0 then
    if result = 'draw' then
      perform private.duel_pay(d.player_a, d.stake, 'duel_refund');
      perform private.duel_pay(d.player_b, d.stake, 'duel_refund');
    else
      perform private.duel_pay(case when result = 'a' then d.player_a else d.player_b end, d.stake * 2, 'duel_pot');
    end if;
  elsif d.kind = 'tournament' then
    perform private.tournament_match_done(p_duel, result);
  end if;

  perform private.duel_check_achievements(d.player_a);
  perform private.duel_check_achievements(d.player_b);
end;
$function$;
