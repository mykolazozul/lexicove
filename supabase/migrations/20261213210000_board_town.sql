-- Town (Містечко), a trading board game for two to four: played online like the others, every
-- move's whole state going through board_move.
create or replace function private.board_variant_ok(p_game text, p_variant text)
returns boolean language sql immutable set search_path = '' as $$
  select (p_game = 'chess' and p_variant in ('classic', 'koth', 'threeCheck', 'antichess', 'pawns', 'odds'))
    or (p_game = 'checkers' and p_variant in ('ukrainian', 'english', 'international', 'giveaway'))
    or (p_game = 'dominoes' and p_variant in ('draw', 'block', 'fives'))
    or (p_game = 'tictactoe' and p_variant in ('ttt3', 'ttt4', 'gomoku10', 'gomoku15', 'gomoku19', 'ultimate'))
    or (p_game = 'backgammon' and p_variant in ('short', 'long'))
    or (p_game = 'battleship' and p_variant in ('fleet', 'fleetSmall', 'fleetBonus'))
    or (p_game = 'town' and p_variant in ('townClassic', 'townQuick'));
$$;

alter table public.board_matches drop constraint if exists board_matches_game_check;
alter table public.board_matches add constraint board_matches_game_check check (game in ('chess', 'checkers', 'dominoes', 'tictactoe', 'backgammon', 'battleship', 'town'));
