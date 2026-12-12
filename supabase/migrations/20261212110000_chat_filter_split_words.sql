-- The chat filter also catches a word cut into short pieces ("Пі да рас", "га н дон") and words
-- spelled with symbols and Latin look-alike letters together ("бл@ть", "x y й"). Pieces are only put
-- together when each has four letters or fewer and the bad word starts a piece, so ordinary
-- phrases are left alone.

create or replace function private.filter_profanity(p_body text, out masked text, out hits integer)
returns record
language plpgsql
stable security definer
set search_path = ''
as $function$
declare
  stem_list text;
  word_list text;
  pattern text;
  squeezed_pattern text;
  glued_pattern text;
  variant text;
  start_at integer;
  hit_start integer;
  hit_end integer;
  lowered text := lower(p_body);
  symbols text := translate(lower(p_body), '0134578@$', 'oieastbas');
  lookalike text := translate(translate(lower(p_body), '0134578@$', 'oieastbas'), 'aeopcxykmtbiё', 'аеорсхукмтвіе');
  src text;
  sq text;
  map integer[];
  ch text;
  prev text;
  n integer;
  i integer;
  from_at integer;
  to_at integer;
  -- Gluing short pieces together.
  g text;
  gmap integer[];
  tok integer[];
  toklen integer[];
  t integer;
  in_word boolean;
  first_tok integer;
  last_tok integer;
  ok boolean;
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

  -- 1. The words as written, with digits and symbols read as letters, and with Latin look-alikes.
  -- ('@' also stands for 'я': 'бл@ть'.)
  foreach variant in array array[symbols, translate(lowered, 'aeopcxykmtbiё', 'аеорсхукмтвіе'), lookalike, translate(translate(lowered, '0134578@$', 'oieastbяs'), 'aeopcxykmtbiё', 'аеорсхукмтвіе')] loop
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

  -- 2. Letters spaced or dotted one by one, and letters doubled ("х у й", "бляяять").
  select concat_ws('|',
    '\m(' || string_agg(regexp_replace(word, '(.)\1+', '\1', 'g'), '|') filter (where not whole_word) || ')[[:alnum:]_]*',
    '\m(' || string_agg(regexp_replace(word, '(.)\1+', '\1', 'g'), '|') filter (where whole_word) || ')\M')
  into squeezed_pattern from public.chat_filter_words;
  foreach src in array array[symbols, lookalike] loop
    continue when char_length(src) <> char_length(p_body);
    sq := '';
    map := '{}';
    prev := '';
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
    start_at := 1;
    loop
      hit_start := regexp_instr(sq, squeezed_pattern, start_at, 1, 0, 'i');
      exit when hit_start = 0;
      hit_end := regexp_instr(sq, squeezed_pattern, start_at, 1, 1, 'i');
      exit when hit_end <= hit_start;
      from_at := map[hit_start];
      to_at := map[hit_end - 1];
      if substr(masked, from_at, to_at - from_at + 1) !~ '^[*\s]+$' then
        masked := overlay(masked placing regexp_replace(substr(masked, from_at, to_at - from_at + 1), '\S', '*', 'g') from from_at for to_at - from_at + 1);
        hits := hits + 1;
      end if;
      start_at := hit_end;
    end loop;
  end loop;

  -- 3. A word cut into short pieces ("пі да рас"): the letters glued together, and a bad word
  --    of four letters or more that is made of whole pieces of up to four letters each.
  select string_agg(regexp_replace(word, '(.)\1+', '\1', 'g'), '|') filter (where char_length(word) >= 4)
  into glued_pattern from public.chat_filter_words;
  if glued_pattern is not null then
    glued_pattern := '(' || glued_pattern || ')';
    foreach src in array array[symbols, lookalike] loop
      continue when char_length(src) <> char_length(p_body);
      g := '';
      gmap := '{}';
      tok := '{}';
      toklen := '{0}';
      t := 0;
      in_word := false;
      prev := '';
      n := char_length(src);
      for i in 1..n loop
        ch := substr(src, i, 1);
        if ch ~ '[[:alpha:]]' then
          if not in_word then
            t := t + 1;
            toklen[t] := 0;
            in_word := true;
            prev := '';
          end if;
          toklen[t] := toklen[t] + 1;
          if ch = prev then continue; end if;
          g := g || ch;
          gmap := gmap || i;
          tok := tok || t;
          prev := ch;
        else
          in_word := false;
        end if;
      end loop;
      start_at := 1;
      loop
        hit_start := regexp_instr(g, glued_pattern, start_at, 1, 0, 'i');
        exit when hit_start = 0;
        hit_end := regexp_instr(g, glued_pattern, start_at, 1, 1, 'i');
        exit when hit_end <= hit_start;
        first_tok := tok[hit_start];
        last_tok := tok[hit_end - 1];
        -- It starts a piece and spans two or more; a stem may end inside the last piece ("підар" in
        -- "рас"), and then the whole of that piece is covered.
        ok := first_tok <> last_tok and (hit_start = 1 or tok[hit_start - 1] <> first_tok);
        if ok then
          for i in first_tok..last_tok loop
            if toklen[i] > 4 then ok := false; end if;
          end loop;
        end if;
        if ok then
          from_at := gmap[hit_start];
          to_at := gmap[hit_end - 1];
          for i in hit_end..coalesce(array_length(tok, 1), 0) loop
            exit when tok[i] <> last_tok;
            to_at := gmap[i];
          end loop;
          if substr(masked, from_at, to_at - from_at + 1) !~ '^[*\s]+$' then
            masked := overlay(masked placing regexp_replace(substr(masked, from_at, to_at - from_at + 1), '\S', '*', 'g') from from_at for to_at - from_at + 1);
            hits := hits + 1;
          end if;
          start_at := hit_end;
        else
          start_at := hit_start + 1;
        end if;
      end loop;
    end loop;
  end if;
end;
$function$;
