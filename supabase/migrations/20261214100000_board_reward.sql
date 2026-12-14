-- A few coins for beating a bot at a board game: 3/5/8 by the bot's level, at most six a day and
-- one every 40 seconds (a game takes longer), so it rewards playing without becoming a farm.
create or replace function public.board_reward(p_game text, p_level text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  uid uuid := (select auth.uid());
  zone text;
  today_start timestamptz;
  wins_today integer;
  last_win timestamptz;
  gain integer;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if p_game not in ('town', 'chameleon', 'billiards', 'chess', 'checkers', 'backgammon', 'battleship', 'tictactoe', 'dominoes') then raise exception 'bad_game'; end if;
  gain := case p_level when 'easy' then 3 when 'normal' then 5 when 'hard' then 8 else null end;
  if gain is null then raise exception 'bad_level'; end if;
  -- Noughts and crosses is over in seconds: less.
  if p_game = 'tictactoe' then gain := greatest(1, gain / 3); end if;

  perform pg_advisory_xact_lock(hashtext('board_reward:' || uid::text));
  select coalesce(time_zone, 'UTC') into zone from public.profiles where id = uid;
  today_start := (date_trunc('day', now() at time zone zone)) at time zone zone;
  select count(*), max(created_at) into wins_today, last_win
    from public.coin_ledger where user_id = uid and reason like 'board:%' and created_at >= today_start;

  if wins_today >= 6 then return jsonb_build_object('coins', 0, 'reason', 'limit'); end if;
  if last_win is not null and last_win > now() - interval '40 seconds' then return jsonb_build_object('coins', 0, 'reason', 'soon'); end if;

  update public.profiles set coins = coins + gain where id = uid;
  insert into public.coin_ledger (user_id, amount, reason) values (uid, gain, 'board:' || p_game);
  return jsonb_build_object('coins', gain, 'reason', 'win', 'left', 5 - wins_today);
end;
$$;

revoke all on function public.board_reward(text, text) from public, anon;
grant execute on function public.board_reward(text, text) to authenticated;
