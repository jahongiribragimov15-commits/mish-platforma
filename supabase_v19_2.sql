begin;

alter table public.messages add column if not exists reply_to_id uuid references public.messages(id) on delete set null;
create index if not exists messages_reply_idx on public.messages (reply_to_id) where reply_to_id is not null;

alter table if exists public.message_reactions drop constraint if exists message_reactions_emoji_check;
alter table if exists public.message_reactions add constraint message_reactions_emoji_check check (char_length(emoji) between 1 and 16);

notify pgrst, 'reload schema';
commit;
