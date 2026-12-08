-- ============================================================
--  MIS v16.1 - supabase_v16_1.sql
--  (rasmiy MIS istoriyasi, 50 MB video, barcha e'lonlarga layk)
--  Supabase -> SQL Editor'ga to'liq nusxalab, "Run" bosing.
--  Qayta ishga tushirish xavfsiz. Avval supabase_v16.sql ishga tushirilgan bo'lishi kerak.
-- ============================================================
begin;

-- 0) v16 ishga tushirilganini tekshirish.
do $$
begin
  if to_regclass('public.listing_likes') is null then
    raise exception 'Avval supabase_v16.sql faylini ishga tushiring, keyin shu faylni.';
  end if;
end $$;

-- 1) RASMIY MIS ISTORIYASI: muddati yo'q, faqat admin qo'shadi va o'chiradi (server orqali).
create table if not exists public.official_stories (
  id          uuid primary key default gen_random_uuid(),
  media_url   text not null check (char_length(media_url) <= 600),
  media_type  text not null check (media_type in ('image', 'video')),
  overlay_url text check (overlay_url is null or char_length(overlay_url) <= 600),
  caption     text check (caption is null or char_length(caption) <= 200),
  trim_start  real,
  trim_end    real,
  duration    real check (duration is null or duration <= 60.5),
  created_at  timestamptz not null default now()
);
alter table public.official_stories enable row level security;
revoke all on public.official_stories from anon, authenticated;
grant all on public.official_stories to service_role;

-- 2) VIDEO 50 MB gacha (istoriya va chat).
update storage.buckets set file_size_limit = 52428800 where id in ('stories', 'chat-media');

-- 3) LAYK endi faqat do'kon tovariga emas, har qanday e'longa bosiladi.
alter table public.listing_likes alter column shop_id drop not null;

notify pgrst, 'reload schema';
commit;
