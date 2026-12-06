-- The reader in more languages, and subtitles as reading: a document knows its language (en, es,
-- de), which the word lookup, the voice and the saved words follow; and a video's subtitles can
-- be read like a book. Only their text is kept (in pages, like photographed pages) with a link
-- to the video; nothing of the video itself is stored.

alter table public.reader_docs add column if not exists lang text not null default 'en';
alter table public.reader_docs drop constraint if exists reader_docs_lang_check;
alter table public.reader_docs add constraint reader_docs_lang_check check (lang in ('en', 'es', 'de'));

alter table public.reader_docs add column if not exists source_url text;
alter table public.reader_docs drop constraint if exists reader_docs_source_url_check;
alter table public.reader_docs add constraint reader_docs_source_url_check
  check (source_url is null or (char_length(source_url) <= 300 and source_url ~ '^https://(www\.|m\.)?(youtube\.com|youtu\.be)/'));

alter table public.reader_docs drop constraint if exists reader_docs_kind_check;
alter table public.reader_docs add constraint reader_docs_kind_check
  check (kind in ('epub', 'mobi', 'fb2', 'pdf', 'txt', 'html', 'docx', 'photos', 'subtitles'));
