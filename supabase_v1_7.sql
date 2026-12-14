-- MIŞ v1.7: охирги фаоллик вақти (суҳбатдош профили) ва хабар ўчирилганда файлни тез текшириш учун индекслар.
-- Фақат янги жадвал ва индекслар: мавжуд маълумотга тегмайди. Қайта ишга тушириш хавфсиз.
-- Жадвални фақат сервер (service_role) ўқийди ва ёзади: RLS ёқилган, policy йўқ, anon/authenticated ҳуқуқсиз.
begin;

create table if not exists public.user_presence (
  uid text primary key check (char_length(uid) between 1 and 64),
  seen_at timestamptz not null default now()
);

alter table public.user_presence enable row level security;
revoke all on public.user_presence from anon, authenticated;
grant select, insert, update, delete on public.user_presence to service_role;

create index if not exists messages_media_url_idx on public.messages (media_url) where media_url is not null;
create index if not exists messages_voice_url_idx on public.messages (voice_url) where voice_url is not null;
create index if not exists saved_messages_media_url_idx on public.saved_messages (media_url) where media_url is not null;
create index if not exists saved_messages_voice_url_idx on public.saved_messages (voice_url) where voice_url is not null;

commit;

notify pgrst, 'reload schema';
