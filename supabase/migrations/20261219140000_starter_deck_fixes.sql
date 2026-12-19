-- Starter decks: no two words of a deck share a translation (matching games and the word rain
-- couldn't tell them apart), spelling twins go, and words below C2 move to B2.
update public.deck_words set translation = 'заїжджий (що працює то тут, то там)' where lang = 'en' and deck = 'c2' and word = 'itinerant';
update public.deck_words set translation = 'кочовий' where lang = 'en' and deck = 'c2' and word = 'peripatetic';
update public.deck_words set translation = 'підкріплювати доказами' where lang = 'en' and deck = 'c2' and word = 'corroborate';
update public.deck_words set translation = 'доводити правоту' where lang = 'en' and deck = 'c2' and word = 'bear out';
update public.deck_words set translation = 'вставати (з ліжка)' where lang = 'en' and deck = 'a1' and word = 'get up';
update public.deck_words set translation = 'встати на ноги' where lang = 'en' and deck = 'a1' and word = 'stand up';
update public.deck_words set translation = 'з гарними краєвидами' where lang = 'en' and deck = 'b2' and word = 'scenic';
delete from public.deck_words where lang = 'en' and deck = 'a2' and word = 'neighbour' and exists (select 1 from public.deck_words where lang = 'en' and deck = 'a2' and word = 'neighbor');
delete from public.deck_words where lang = 'en' and deck = 'c1' and word = 'scrutinise' and exists (select 1 from public.deck_words where lang = 'en' and deck = 'c1' and word = 'scrutinize');
update public.deck_words set deck = 'b2' where lang = 'en' and deck = 'c2' and word in ('algorithm', 'carnivore', 'symbiosis');
