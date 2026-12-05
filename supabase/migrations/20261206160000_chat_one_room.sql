-- One public chat room: General. The topic rooms (all empty) are gone for good.
delete from public.chat_rooms where id <> 'general';
