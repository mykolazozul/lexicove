-- Squares around a sunk ship are marked 'a' (crossed off, never shot), not 'm' (a miss), so a
-- real miss and an empty square next to a sunk ship look different.
do $$
declare d text;
begin
  select pg_get_functiondef('public.sea_fire(uuid,text,integer)'::regprocedure) into d;
  if position($q$'"m"'); end if;$q$ in d) = 0 then raise exception 'pattern not found'; end if;
  d := replace(d, $q$'"m"'); end if;$q$, $q$'"a"'); end if;$q$);
  execute d;
end $$;
