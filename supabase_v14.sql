-- ============================================================
--  MIS v14 - supabase_v14.sql
--  (do'kon istoriyalari 24 soat, chatda rasm/video/fayl, ovoz to'lqini,
--   Telegram / Instagram / WhatsApp havolalari)
--  Supabase -> SQL Editor'ga to'liq nusxalab, "Run" bosing.
--  Qayta ishga tushirish xavfsiz. Avval supabase_v13.sql ishga tushirilgan bo'lishi kerak.
-- ============================================================
begin;

-- 1) DO'KON ISTORIYALARI: faqat do'kon egasi joylaydi, 24 soatdan keyin yashiriladi va tozalanadi.
create table if not exists public.shop_stories (
  id          uuid primary key default gen_random_uuid(),
  shop_id     uuid not null references public.shops(id) on delete cascade,
  owner_key   text not null,                       -- shops.owner_key bilan bir xil
  media_url   text not null check (char_length(media_url) <= 600),
  media_type  text not null check (media_type in ('image', 'video')),
  overlay_url text check (overlay_url is null or char_length(overlay_url) <= 600),
  caption     text check (caption is null or char_length(caption) <= 200),
  price       text check (price is null or char_length(price) <= 40),
  trim_start  real,
  trim_end    real,
  duration    real check (duration is null or duration <= 30.5),
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default (now() + interval '24 hours'),
  check (expires_at <= created_at + interval '25 hours')
);
create index if not exists shop_stories_active_idx on public.shop_stories (expires_at desc, created_at);
create index if not exists shop_stories_shop_idx   on public.shop_stories (shop_id, expires_at desc);
create index if not exists shop_stories_owner_idx  on public.shop_stories (owner_key);
-- Faqat server (service_role) o'qiydi va yozadi.
alter table public.shop_stories enable row level security;
revoke all on public.shop_stories from anon, authenticated;
grant all on public.shop_stories to service_role;

-- Sayt muddati o'tgan istoriyani fayli bilan birga o'zi o'chiradi. Bu funksiya esa
-- (pg_cron bo'lsa) 2 kundan eski qolib ketgan yozuvlarni zaxira sifatida tozalaydi.
create or replace function public.delete_expired_stories()
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.shop_stories where expires_at < now() - interval '2 days';
$$;
revoke all on function public.delete_expired_stories() from public, anon, authenticated;
grant execute on function public.delete_expired_stories() to service_role;

-- 2) CHAT: rasm, video va istalgan fayl (25 MB gacha) + ovozli xabar to'lqini.
alter table public.messages add column if not exists media_url  text;
alter table public.messages add column if not exists media_kind text;
alter table public.messages add column if not exists media_name text;
alter table public.messages add column if not exists media_size integer;
alter table public.messages add column if not exists media_meta jsonb not null default '{}'::jsonb;
alter table public.messages add column if not exists voice_peaks text;
alter table public.messages drop constraint if exists messages_media_kind_check;
alter table public.messages add constraint messages_media_kind_check
  check (media_kind is null or media_kind in ('image', 'video', 'file'));
alter table public.messages drop constraint if exists messages_voice_peaks_check;
alter table public.messages add constraint messages_voice_peaks_check
  check (voice_peaks is null or char_length(voice_peaks) <= 300);
-- Matn bo'sh bo'lishi mumkin: ovozli xabar yoki fayl bo'lsa.
alter table public.messages drop constraint if exists messages_body_check;
alter table public.messages add constraint messages_body_check
  check (char_length(body) <= 1500 and (char_length(body) >= 1 or voice_url is not null or media_url is not null));

-- 3) IJTIMOIY TARMOQLAR (ixtiyoriy): profil va do'kon.
alter table public.profiles add column if not exists instagram text;
alter table public.profiles add column if not exists whatsapp  text;
alter table public.shops    add column if not exists telegram  text;
alter table public.shops    add column if not exists instagram text;
alter table public.shops    add column if not exists whatsapp  text;
alter table public.shops drop constraint if exists shops_socials_check;
alter table public.shops add constraint shops_socials_check check (
  (telegram  is null or char_length(telegram)  <= 40) and
  (instagram is null or char_length(instagram) <= 40) and
  (whatsapp  is null or char_length(whatsapp)  <= 20)
);

-- 4) STORAGE: "stories" (rasm/video) va "chat-media" (istalgan fayl) bucket'lari.
--    Havola orqali ko'rinadi (manzil tasodifiy, 128 bit). Faqat server bir martalik
--    imzolangan havola beradi, fayl esa brauzerdan to'g'ridan-to'g'ri yuklanadi.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('stories', 'stories', true, 26214400,
        array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic',
              'video/mp4', 'video/webm', 'video/quicktime']),
       ('chat-media', 'chat-media', true, 26214400, null)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

notify pgrst, 'reload schema';
commit;

-- 5) Har soatda avtomatik tozalash (pg_cron mavjud bo'lsa).
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('mish-stories-cleanup', '17 * * * *', 'select public.delete_expired_stories()');
exception when others then
  raise notice 'pg_cron yoqilmadi: %. Sayt o''zi ham tozalab turadi.', sqlerrm;
end $$;
