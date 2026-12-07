-- The chat filter catches more: insults it let through ("лох", "чмо"), the same words typed in Latin
-- letters (pidar, suka, blyat), letters stretched out ("лооох", "fuuuck") and spelt out one by one
-- ("п і д а р", "п.і.д.а.р"). The new third pass reads a squeezed copy of the message (letters only,
-- repeats once) and masks the matching span of the original.

insert into public.chat_filter_words (word, whole_word) values
  ('лох', true), ('лоха', true), ('лохи', true), ('лохів', true), ('лошар', false), ('лошок', true),
  ('чмо', true), ('чмош', false), ('чмир', false),
  ('підр', true), ('пидр', true), ('підарас', false), ('пидарас', false), ('педр', false),
  ('уйоб', false), ('уйобок', false), ('ублюд', false), ('виродок', false), ('выродок', false),
  ('гівн', false), ('говн', false), ('засран', false), ('срак', false), ('жопа', true), ('жопу', true), ('жоп', true),
  ('хер', true), ('херн', false), ('мразот', false), ('шмар', false), ('повія', true), ('потаскух', false), ('довбн', false),
  ('pidar', false), ('pidor', false), ('pidr', true), ('suka', true), ('suki', true), ('blyat', false), ('blyad', false), ('blya', true),
  ('huy', false), ('hui', true), ('huj', false), ('pizd', false), ('pyzd', false), ('ebat', false), ('yebat', false), ('nahui', false), ('nahuy', false),
  ('mudak', false), ('gandon', false), ('debil', false), ('loh', true), ('lox', true), ('chmo', true),
  ('dick', true), ('dicks', true), ('cock', true), ('cocksucker', false), ('fucker', false), ('motherfucker', false), ('bullshit', false),
  ('jackass', false), ('dumbass', false), ('douche', false), ('prick', true), ('bollocks', false), ('wank', false)
on conflict do nothing;

create or replace function private.filter_profanity(p_body text, out masked text, out hits integer)
language plpgsql stable security definer set search_path = '' as $function$
declare
  stem_list text;
  word_list text;
  pattern text;
  squeezed_pattern text;
  variant text;
  start_at integer;
  hit_start integer;
  hit_end integer;
  lowered text := lower(p_body);
  -- the squeezed copy and, for each of its letters, where it stood in the original
  src text;
  sq text := '';
  map integer[] := '{}';
  ch text;
  prev text := '';
  n integer;
  i integer;
  from_at integer;
  to_at integer;
begin
  masked := p_body;
  hits := 0;
  select string_agg(word, '|') filter (where not whole_word), string_agg(word, '|') filter (where whole_word)
  into stem_list, word_list from public.chat_filter_words;
  pattern := concat_ws('|',
    case when stem_list is not null then '\m(' || stem_list || ')[[:alnum:]_]*' end,
    case when word_list is not null then '\m(' || word_list || ')\M' end);
  if pattern = '' then
    return;
  end if;

  -- 1-2. As typed (digits and symbols read as letters, Latin look-alikes read as Cyrillic): every
  -- character keeps its place, so a match marks the same span of the original.
  foreach variant in array array[
    translate(lowered, '0134578@$', 'oieastbas'),
    translate(lowered, 'aeopcxykmtbiё', 'аеорсхукмтвіе')
  ] loop
    continue when char_length(variant) <> char_length(p_body);
    start_at := 1;
    loop
      hit_start := regexp_instr(variant, pattern, start_at, 1, 0, 'i');
      exit when hit_start = 0;
      hit_end := regexp_instr(variant, pattern, start_at, 1, 1, 'i');
      exit when hit_end <= hit_start;
      if substr(masked, hit_start, hit_end - hit_start) !~ '^\*+$' then
        masked := overlay(masked placing repeat('*', hit_end - hit_start) from hit_start for hit_end - hit_start);
        hits := hits + 1;
      end if;
      start_at := hit_end;
    end loop;
  end loop;

  -- 3. Squeezed: dots, dashes and stars between letters dropped, a space dropped when it only
  -- splits single letters ("п і д а р"), a letter repeated counted once ("лооох").
  src := translate(lowered, '0134578@$', 'oieastbas');
  n := char_length(src);
  for i in 1..n loop
    ch := substr(src, i, 1);
    if ch ~ '[[:alpha:]]' then
      if ch = prev then continue; end if;
      sq := sq || ch;
      map := map || i;
      prev := ch;
    elsif ch ~ '[._*+~''`-]' then
      continue;
    elsif ch ~ '\s'
      and i > 1 and i < n
      and substr(src, i - 1, 1) ~ '[[:alpha:]]' and (i = 2 or substr(src, i - 2, 1) !~ '[[:alpha:]]')
      and substr(src, i + 1, 1) ~ '[[:alpha:]]' and (i + 1 = n or substr(src, i + 2, 1) !~ '[[:alpha:]]') then
      continue;
    else
      sq := sq || ' ';
      map := map || i;
      prev := '';
    end if;
  end loop;
  select concat_ws('|',
    '\m(' || string_agg(regexp_replace(word, '(.)\1+', '\1', 'g'), '|') filter (where not whole_word) || ')[[:alnum:]_]*',
    '\m(' || string_agg(regexp_replace(word, '(.)\1+', '\1', 'g'), '|') filter (where whole_word) || ')\M')
  into squeezed_pattern from public.chat_filter_words;
  start_at := 1;
  loop
    hit_start := regexp_instr(sq, squeezed_pattern, start_at, 1, 0, 'i');
    exit when hit_start = 0;
    hit_end := regexp_instr(sq, squeezed_pattern, start_at, 1, 1, 'i');
    exit when hit_end <= hit_start;
    from_at := map[hit_start];
    to_at := map[hit_end - 1];
    if substr(masked, from_at, to_at - from_at + 1) ~ '[^*\s]' and substr(masked, from_at, to_at - from_at + 1) !~ '^[*\s]+$' then
      masked := overlay(masked placing regexp_replace(substr(masked, from_at, to_at - from_at + 1), '\S', '*', 'g') from from_at for to_at - from_at + 1);
      hits := hits + 1;
    end if;
    start_at := hit_end;
  end loop;
end;
$function$;
