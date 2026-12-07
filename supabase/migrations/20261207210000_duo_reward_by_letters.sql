-- Puzzle for two pays by what each one did: the coins (10 a player, all together) and the XP are
-- shared by the right letters each typed into the finished grid, not the same for all.
do $$
declare def text;
begin
  def := pg_get_functiondef('public.duo_type(uuid,text,text)'::regprocedure);
  def := replace(def, $q$    for p in select user_id from public.game_room_players where room = p_room and state = 'joined' loop
      update public.profiles set coins = coins + 10 where id = p.user_id;
      insert into public.coin_ledger (user_id, amount, reason) values (p.user_id, 10, 'room_duo:crossword');
      perform private.game_check_achievements(p.user_id);
    end loop;$q$, $q$    declare
      total integer := greatest(1, (select count(*) from jsonb_object_keys(rm.puzzle -> 'cells')));
      players integer := greatest(1, (select count(*) from public.game_room_players where room = p_room and state = 'joined'));
      mine integer;
      coins_now integer;
      xp_now integer;
    begin
      for p in select user_id from public.game_room_players where room = p_room and state = 'joined' loop
        select count(*) into mine from public.game_room_cells c where c.room = p_room and c.by_user = p.user_id;
        -- A share of the pot by letters typed; whoever typed at least one gets something.
        coins_now := case when mine = 0 then 0 else greatest(2, round(10.0 * players * mine / total)::integer) end;
        xp_now := least(40, mine);
        if coins_now > 0 then
          update public.profiles set coins = coins + coins_now, xp = xp + xp_now where id = p.user_id;
          insert into public.coin_ledger (user_id, amount, reason) values (p.user_id, coins_now, 'room_duo:crossword');
          if xp_now > 0 then perform private.league_add_xp(p.user_id, xp_now); end if;
        end if;
        perform private.game_check_achievements(p.user_id);
      end loop;
    end;$q$);
  if position('coins_now' in def) = 0 then raise exception 'duo patch did not apply'; end if;
  execute def;
end $$;
