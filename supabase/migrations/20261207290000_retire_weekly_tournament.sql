-- The weekly tournament is retired: no new rounds, and its functions are closed to clients.
-- Its tables stay (no data is dropped).
do $$ begin
  if exists (select 1 from cron.job where jobname = 'tournament-tick') then perform cron.unschedule('tournament-tick'); end if;
end $$;
revoke execute on function public.tournament_bracket() from authenticated, anon, public;
revoke execute on function public.tournament_join() from authenticated, anon, public;
revoke execute on function public.tournament_leave() from authenticated, anon, public;

-- Its achievement goes too (nobody had earned it).
delete from public.achievements where id = 'tournament_win' and not exists (select 1 from public.user_achievements where achievement_id = 'tournament_win');
