-- Messages sent before the filter learned to catch split and disguised words are checked again
-- with it, and masked the same way.
update public.chat_messages m
set body = f.masked, filtered = coalesce(m.filtered, 0) + f.hits
from public.chat_messages src, lateral private.filter_profanity(src.body) f
where src.id = m.id and m.deleted_at is null and f.hits > 0 and f.masked <> m.body;
