-- MIŞ v1.6: Web Push обуналари (қайси қурилмага билдиришнома юборилади).
-- Фақат янги жадвал: мавжуд маълумотга тегмайди. Қайта ишга тушириш хавфсиз.
-- Жадвални фақат сервер (service_role) ўқийди ва ёзади: RLS ёқилган, policy йўқ, anon/authenticated ҳуқуқсиз.
begin;

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  uid text not null check (char_length(uid) between 1 and 64),
  endpoint text not null unique check (char_length(endpoint) between 20 and 1000),
  p256dh text not null check (char_length(p256dh) <= 120),
  auth text not null check (char_length(auth) <= 40),
  lang text not null default 'lat' check (lang in ('lat', 'cyr', 'ru', 'en')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists push_subscriptions_uid_idx on public.push_subscriptions (uid, updated_at desc);

alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;
grant select, insert, update, delete on public.push_subscriptions to service_role;

commit;

notify pgrst, 'reload schema';
