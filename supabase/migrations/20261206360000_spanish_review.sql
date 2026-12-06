-- A second pass over the Spanish deck translations: false friends and loose meanings fixed.
--   complacent  → not "complaciente" (obliging) but over-confident, settled
--   compromise  → "compromiso" mostly means commitment; the give-and-take sense is "concesión"
--   vindicate   → shown to have been right, not "reivindicar" (to claim)
--   put down    → set something down
--   commute     → the daily trip to work
update public.deck_words d set translation_es = v.es
from (values
  ('b2', 77, 'confiado en exceso; conformista'),
  ('b2', 75, 'acuerdo mutuo; concesión'),
  ('c2', 32, 'dar la razón; justificar'),
  ('a1', 99, 'dejar; soltar'),
  ('b1', 15, 'desplazarse al trabajo')
) as v(deck, sort, es)
where d.lang = 'en' and d.deck = v.deck and d.sort = v.sort;
