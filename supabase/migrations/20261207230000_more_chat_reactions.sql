-- Sixteen reactions in the chat instead of six.
alter table public.chat_reactions drop constraint chat_reactions_emoji_check;
alter table public.chat_reactions add constraint chat_reactions_emoji_check check (emoji = any (array['👍','❤️','😂','😮','🎉','🔥','👏','😢','😡','🤔','💯','🙏','😍','👀','✅','🚀']));
