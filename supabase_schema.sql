-- ============================================================
--  MIŞ — Supabase ma'lumotlar bazasi sxemasi (v3)
--  Supabase → SQL Editor ga shu faylni to'liq nusxalab, "Run" bosing.
--  Bir marta ishga tushirish yetarli: barcha jadval, ustun, indeks
--  va xavfsizlik qoidalari xavfsiz (idempotent) yaratiladi.
--  Qamrov: phone_verifications, expires_at, is_verified (+ verifiedUsers).
-- ============================================================

-- ---------- 1) FOYDALANUVCHILAR PROFILI (profiles) ----------
create table if not exists public.profiles (
  id          uuid primary key default gen_random_uuid(),
  auth_id     uuid,                              -- Supabase Auth foydalanuvchi id
  name        text,
  phone       text,                              -- +998XXXXXXXXX (yagona)
  telegram    text,
  photo_url   text,
  provider    text default 'local',              -- google | telegram | phone | local
  blocked     boolean not null default false,
  is_verified boolean not null default false,    -- admin "Tasdiqlangan profil ✓"
  created_at  timestamptz not null default now()
);
-- v3: mavjud bazaga yangi ustunlarni xavfsiz qo'shish.
alter table public.profiles add column if not exists is_verified boolean not null default false;
-- Telefon bo'yicha upsert (merge-duplicates) ishlashi uchun yagona indeks.
-- (Postgres'da NULL qiymatlar takrorlanishi mumkin — google/telegram uchun muammo yo'q.)

-- ---------- 2) E'LONLAR (listings) ----------
create table if not exists public.listings (
  id             text primary key,               -- 'u-1699...' yoki uuid
  type           text not null,                  -- work | employer | house
  urgent         boolean not null default false,
  verified       boolean not null default false,
  hidden         boolean not null default false,
  name           text not null,
  phone          text not null,
  telegram       text,
  profession     text,                           -- ustalar uchun kasb / ish beruvchi izlagan kasb
  region         text,
  district       text,
  rent_type      text,                           -- daily | monthly | sale
  salary_unit    text,                           -- daily | monthly  (employer uchun)
  rooms          integer default 0,
  area           integer default 0,              -- uy maydoni (m²)
  floor          text,                           -- qavat, masalan '3/5'
  price          numeric default 0,
  currency       text default 'so''m',
  unit           text,
  description    text,
  images         text[] default '{}',
  owner_auth_id  uuid,                           -- e'lon egasining auth id si
  created_at     timestamptz not null default now(),
  expires_at     timestamptz default (now() + interval '30 days')  -- 30 kunlik amal muddati
);
-- v3: mavjud bazaga yangi ustunlarni xavfsiz qo'shish.
alter table public.listings add column if not exists area       integer default 0;
alter table public.listings add column if not exists floor      text;
alter table public.listings add column if not exists expires_at timestamptz default (now() + interval '30 days');
-- Mavjud e'lonlarga expiry to'ldirib qo'yamiz (yo'q bo'lsa).
update public.listings set expires_at = created_at + interval '30 days' where expires_at is null;
create index if not exists listings_type_idx       on public.listings (type);
create index if not exists listings_hidden_idx     on public.listings (hidden);
create index if not exists listings_region_idx     on public.listings (region);
create index if not exists listings_created_at_idx on public.listings (created_at desc);
create index if not exists listings_expires_at_idx on public.listings (expires_at);

-- ---------- 3) UY RASMLARI (house_images) ----------
create table if not exists public.house_images (
  id          uuid primary key default gen_random_uuid(),
  listing_id  text references public.listings(id) on delete cascade,
  url         text not null,
  position    integer default 0,
  created_at  timestamptz not null default now()
);
create index if not exists house_images_listing_idx on public.house_images (listing_id);

-- ---------- 4) IZOHLAR VA YULDUZCHALAR (reviews) ----------
create table if not exists public.reviews (
  id          uuid primary key default gen_random_uuid(),
  listing_id  text references public.listings(id) on delete cascade,
  name        text,
  stars       integer not null default 5 check (stars between 1 and 5),
  text        text,
  author_id   uuid,
  created_at  timestamptz not null default now()
);
create index if not exists reviews_listing_idx on public.reviews (listing_id);

-- ---------- 5) SHIKOYATLAR (reports) ----------
create table if not exists public.reports (
  id          uuid primary key default gen_random_uuid(),
  listing_id  text references public.listings(id) on delete cascade,
  reason      text default 'shikoyat',
  author_id   uuid,
  created_at  timestamptz not null default now()
);
create index if not exists reports_listing_idx on public.reports (listing_id);

-- ---------- 6) STATISTIKA (stats) ----------
create table if not exists public.stats (
  listing_id  text primary key references public.listings(id) on delete cascade,
  views       integer not null default 0,
  calls       integer not null default 0
);

-- ---------- 7) TEZKOR TELEGRAM KIRISH SESSIYALARI (login_sessions) ----------
create table if not exists public.login_sessions (
  code         text primary key,                 -- login_КЕЙИНГИ махсус код
  telegram_id  bigint,
  name         text,
  username     text,
  photo_url    text,
  status       text not null default 'pending',  -- pending | confirmed
  created_at   timestamptz not null default now()
);
create index if not exists login_sessions_status_idx on public.login_sessions (status);

-- ---------- 8) TELEFON TASDIQLASH KODLARI (phone_verifications) ----------
--  Telefon raqamga yuborilgan 5 xonali kodni saqlaydi.
--  Telegram Gateway ishlatilsa request_id saqlanadi (kodni Gateway o'zi tekshiradi),
--  zaxira Eskiz SMS ishlatilsa code saqlanadi.
create table if not exists public.phone_verifications (
  phone       text primary key,                  -- +998XXXXXXXXX (normalizatsiya qilingan)
  request_id  text,                              -- Telegram Gateway request_id
  code        text,                              -- zaxira SMS kodi
  created_at  timestamptz not null default now()
);
-- Eski nom (phone_otp) bo'lsa — ma'lumotlarni ko'chirib, moslikni saqlaymiz.
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'phone_otp') then
    insert into public.phone_verifications (phone, request_id, code, created_at)
      select phone, request_id, code, created_at from public.phone_otp
      on conflict (phone) do nothing;
  end if;
end $$;

-- ============================================================
--  XAVFSIZLIK (Row Level Security)
-- ============================================================
alter table public.profiles            enable row level security;
alter table public.listings            enable row level security;
alter table public.house_images        enable row level security;
alter table public.reviews             enable row level security;
alter table public.reports             enable row level security;
alter table public.stats               enable row level security;
alter table public.login_sessions      enable row level security;
alter table public.phone_verifications enable row level security;

-- --- E'lonlar: hamma ko'ra oladi, lekin faqat tizimga kirganlar qo'shadi ---
drop policy if exists "listings_read_all"   on public.listings;
drop policy if exists "listings_insert_auth" on public.listings;
drop policy if exists "listings_update_own" on public.listings;
drop policy if exists "listings_delete_own" on public.listings;
create policy "listings_read_all"    on public.listings for select using (true);
create policy "listings_insert_auth" on public.listings for insert to authenticated with check (true);
create policy "listings_update_own"  on public.listings for update to authenticated using (true);
create policy "listings_delete_own"  on public.listings for delete to authenticated using (true);

-- --- Izohlar: hamma ko'radi, tizimga kirganlar yozadi ---
drop policy if exists "reviews_read_all"   on public.reviews;
drop policy if exists "reviews_insert_auth" on public.reviews;
create policy "reviews_read_all"    on public.reviews for select using (true);
create policy "reviews_insert_auth" on public.reviews for insert to authenticated with check (true);

-- --- Shikoyatlar: istalgan foydalanuvchi yuboradi ---
drop policy if exists "reports_read_all"   on public.reports;
drop policy if exists "reports_insert_all" on public.reports;
create policy "reports_read_all"   on public.reports for select using (true);
create policy "reports_insert_all" on public.reports for insert with check (true);

-- --- Profil va statistika ---
drop policy if exists "profiles_read_all"  on public.profiles;
drop policy if exists "profiles_upsert"    on public.profiles;
drop policy if exists "profiles_update"    on public.profiles;
drop policy if exists "stats_read_all"     on public.stats;
drop policy if exists "stats_upsert"       on public.stats;
create policy "profiles_read_all" on public.profiles for select using (true);
create policy "profiles_upsert"   on public.profiles for insert with check (true);
create policy "profiles_update"   on public.profiles for update using (true) with check (true);
create policy "stats_read_all"    on public.stats    for select using (true);
create policy "stats_upsert"      on public.stats    for insert with check (true);

-- --- Uy rasmlari ---
drop policy if exists "house_images_read_all"   on public.house_images;
drop policy if exists "house_images_insert_auth" on public.house_images;
create policy "house_images_read_all"    on public.house_images for select using (true);
create policy "house_images_insert_auth" on public.house_images for insert to authenticated with check (true);

-- --- Tezkor Telegram kirish sessiyalari (server anon kaliti bilan ishlaydi) ---
drop policy if exists "login_sessions_read_all"   on public.login_sessions;
drop policy if exists "login_sessions_insert_all" on public.login_sessions;
drop policy if exists "login_sessions_update_all" on public.login_sessions;
drop policy if exists "login_sessions_delete_all" on public.login_sessions;
create policy "login_sessions_read_all"   on public.login_sessions for select using (true);
create policy "login_sessions_insert_all" on public.login_sessions for insert with check (true);
create policy "login_sessions_update_all" on public.login_sessions for update using (true) with check (true);
create policy "login_sessions_delete_all" on public.login_sessions for delete using (true);

-- --- Telefon tasdiqlash kodlari (server anon kaliti bilan ishlaydi) ---
drop policy if exists "phone_verifications_read_all"   on public.phone_verifications;
drop policy if exists "phone_verifications_insert_all" on public.phone_verifications;
drop policy if exists "phone_verifications_update_all" on public.phone_verifications;
drop policy if exists "phone_verifications_delete_all" on public.phone_verifications;
create policy "phone_verifications_read_all"   on public.phone_verifications for select using (true);
create policy "phone_verifications_insert_all" on public.phone_verifications for insert with check (true);
create policy "phone_verifications_update_all" on public.phone_verifications for update using (true) with check (true);
create policy "phone_verifications_delete_all" on public.phone_verifications for delete using (true);

-- ============================================================
--  Tayyor. Endi .env.local ichiga quyidagilarni to'ldiring:
--    NEXT_PUBLIC_SUPABASE_URL=...
--    NEXT_PUBLIC_SUPABASE_ANON_KEY=...
--    SUPABASE_SERVICE_ROLE_KEY=...
--    TELEGRAM_GATEWAY_TOKEN=...   (Telegram Gateway uchun)
--              yoki
--    ESKIZ_EMAIL / ESKIZ_PASSWORD (zaxira SMS uchun)
-- ============================================================

-- ============================================================
--  v5: Avto savdo, xarita koordinatalari, admin himoyasi
-- ============================================================
alter table public.listings add column if not exists car_brand        text;
alter table public.listings add column if not exists car_model        text;
alter table public.listings add column if not exists car_year         integer;
alter table public.listings add column if not exists car_mileage      integer;
alter table public.listings add column if not exists car_fuel         text;  -- petrol | gas | diesel | hybrid | electric
alter table public.listings add column if not exists car_transmission text;  -- manual | automatic
alter table public.listings add column if not exists latitude         double precision;
alter table public.listings add column if not exists longitude        double precision;
-- listings.type: work | employer | house | market | auto | build

-- Platforma egasi (JWT dagi email yoki telefon bo'yicha).
create or replace function public.is_mish_owner()
returns boolean language sql stable as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) = 'jahongiribragimov15@gmail.com'
      or regexp_replace(coalesce(auth.jwt() ->> 'phone', ''), '[^0-9]', '', 'g') = '998331007070';
$$;

-- E'lonni faqat egasi yoki admin o'zgartira / o'chira oladi.
drop policy if exists "listings_update_own" on public.listings;
drop policy if exists "listings_delete_own" on public.listings;
create policy "listings_update_own" on public.listings for update to authenticated
  using (owner_auth_id = auth.uid() or public.is_mish_owner())
  with check (owner_auth_id = auth.uid() or public.is_mish_owner());
create policy "listings_delete_own" on public.listings for delete to authenticated
  using (owner_auth_id = auth.uid() or public.is_mish_owner());

-- ============================================================
--  MIŞ — supabase_update.sql
--  Supabase → SQL Editor'ga to'liq nusxalab, BIR MARTA "Run" bosing.
--  (Qayta ishga tushirish ham xavfsiz.)
--  Ichida: profil sozlamalari, 6 ta bo'lim, chat, shoshilinch e'lon,
--  avto va xarita ustunlari, xavfsizlik, ovozli xabar (voices bucket).
--  AVVAL serverga SUPABASE_SERVICE_ROLE_KEY qo'shing va yangi kodni deploy qiling.
-- ============================================================
begin;

-- 1) E'LONLAR: yangi ustunlar
alter table public.listings add column if not exists area              integer default 0;
alter table public.listings add column if not exists floor             text;
alter table public.listings add column if not exists salary_unit       text;
alter table public.listings add column if not exists expires_at        timestamptz default (now() + interval '30 days');
alter table public.listings add column if not exists car_brand         text;
alter table public.listings add column if not exists car_model         text;
alter table public.listings add column if not exists car_year          integer;
alter table public.listings add column if not exists car_mileage       integer;
alter table public.listings add column if not exists car_fuel          text;
alter table public.listings add column if not exists car_transmission  text;
alter table public.listings add column if not exists latitude          double precision;
alter table public.listings add column if not exists longitude         double precision;
alter table public.listings add column if not exists urgent_expires_at timestamptz;
alter table public.listings add column if not exists owner_key         text;

-- Eski tur (type/category) cheklovlarini olib tashlab, 6 ta bo'limga ruxsat beramiz.
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.listings'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ~* '\m(type|category)\M'
  loop
    execute format('alter table public.listings drop constraint %I', c.conname);
  end loop;
end $$;
alter table public.listings add constraint listings_type_check
  check (type in ('work', 'employer', 'house', 'market', 'auto', 'build')) not valid;

-- Eski "shoshilinch" e'lonlar o'chib ketmasin: oddiy e'longa aylanadi.
update public.listings set urgent = false where urgent and urgent_expires_at is null;
alter table public.listings drop constraint if exists listings_urgent_max;
alter table public.listings add constraint listings_urgent_max
  check (urgent_expires_at is null or urgent_expires_at <= created_at + interval '73 hours') not valid;

update public.listings set owner_key = 'sb_' || owner_auth_id::text
  where owner_key is null and owner_auth_id is not null;
create index if not exists listings_owner_key_idx on public.listings (owner_key);
create index if not exists listings_urgent_exp_idx on public.listings (urgent_expires_at) where urgent;

-- 2) PROFILLAR
alter table public.profiles add column if not exists uid         text;
alter table public.profiles add column if not exists first_name  text;
alter table public.profiles add column if not exists last_name   text;
alter table public.profiles add column if not exists region      text;
alter table public.profiles add column if not exists district    text;
alter table public.profiles add column if not exists telegram_id bigint;
alter table public.profiles add column if not exists is_verified boolean not null default false;
-- Endi profil uid bo'yicha yagona (bitta raqam turli kirish usullarida bo'lishi mumkin).
drop index if exists public.profiles_phone_key;
create index if not exists profiles_phone_idx on public.profiles (phone);
create unique index if not exists profiles_uid_key on public.profiles (uid);

-- 3) CHAT XABARLARI
create table if not exists public.messages (
  id            uuid primary key default gen_random_uuid(),
  listing_id    text not null,          -- FK yo'q: e'lon o'chsa ham yozishma saqlanadi
  listing_title text,
  sender_uid    text not null,
  receiver_uid  text not null,
  sender_name   text,
  receiver_name text,
  body          text not null check (char_length(body) between 1 and 1500),
  created_at    timestamptz not null default now(),
  read_at       timestamptz
);
create index if not exists messages_receiver_idx on public.messages (receiver_uid, created_at desc);
create index if not exists messages_sender_idx   on public.messages (sender_uid, created_at desc);
create index if not exists messages_thread_idx   on public.messages (listing_id, created_at);

alter table public.login_sessions add column if not exists uid text;

-- 4) XAVFSIZLIK: bu jadvallarga FAQAT server (service_role) kira oladi.
do $$
declare p record;
begin
  for p in
    select policyname, tablename from pg_policies
    where schemaname = 'public'
      and tablename in ('phone_verifications', 'login_sessions', 'profiles', 'messages', 'listings')
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;
alter table public.phone_verifications enable row level security;
alter table public.login_sessions      enable row level security;
alter table public.profiles            enable row level security;
alter table public.messages            enable row level security;
alter table public.listings            enable row level security;
do $$
begin
  if to_regclass('public.phone_otp') is not null then
    execute 'alter table public.phone_otp enable row level security';
  end if;
end $$;

-- Platforma egasi
create or replace function public.is_mish_owner()
returns boolean language sql stable as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) = 'jahongiribragimov15@gmail.com'
      or regexp_replace(coalesce(auth.jwt() ->> 'phone', ''), '[^0-9]', '', 'g') = '998331007070';
$$;

-- E'lonlar: muddati o'tgan shoshilinchlar hech kimga ko'rinmaydi.
create policy "listings_read_active" on public.listings for select
  using (urgent_expires_at is null or urgent_expires_at > now() or public.is_mish_owner());
create policy "listings_insert_own" on public.listings for insert to authenticated
  with check (owner_auth_id = auth.uid() and verified = false
              and (owner_key is null or owner_key = 'sb_' || auth.uid()::text));
create policy "listings_update_admin" on public.listings for update to authenticated
  using (public.is_mish_owner()) with check (public.is_mish_owner());
create policy "listings_delete_own" on public.listings for delete to authenticated
  using (owner_auth_id = auth.uid() or public.is_mish_owner());

-- 5) Ochiq qolgan bot tokenli rasm havolalarini tozalash.
update public.profiles set photo_url = null where photo_url like '%api.telegram.org/file/bot%';
update public.listings
  set images = array(select x from unnest(images) as x where x not like '%api.telegram.org/file/bot%')
  where array_to_string(images, ' ') like '%api.telegram.org/file/bot%';
delete from public.login_sessions;

-- 6) Muddati o'tgan shoshilinch e'lonlarni o'chirish.
create or replace function public.delete_expired_urgent()
returns void language sql security definer set search_path = public as $$
  delete from public.listings where urgent and urgent_expires_at < now();
$$;
revoke execute on function public.delete_expired_urgent() from public;

-- 7) OVOZLI XABARLAR
alter table public.listings add column if not exists voice_url     text;
alter table public.listings add column if not exists voice_seconds integer;
alter table public.messages add column if not exists voice_url     text;
alter table public.messages add column if not exists voice_seconds integer;
-- Ovozli xabarda matn bo'sh bo'lishi mumkin.
alter table public.messages drop constraint if exists messages_body_check;
alter table public.messages add constraint messages_body_check
  check (char_length(body) <= 1500 and (char_length(body) >= 1 or voice_url is not null));

-- "voices" bucket: havola orqali eshitiladi, fayl 1.5 MB gacha, faqat audio.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('voices', 'voices', true, 1500000,
        array['audio/mp4', 'audio/webm', 'audio/ogg', 'audio/mpeg', 'audio/aac'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Server (service_role) yuklaydi; Gmail/Google foydalanuvchisi faqat o'z papkasiga yoza oladi.
drop policy if exists "voices_insert_own" on storage.objects;
create policy "voices_insert_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'voices' and (storage.foldername(name))[1] = 'sb_' || auth.uid()::text);

notify pgrst, 'reload schema';
commit;

-- 8) Har soatda avtomatik o'chirish (pg_cron mavjud bo'lsa).
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('mish-urgent-cleanup', '7 * * * *', 'select public.delete_expired_urgent()');
exception when others then
  raise notice 'pg_cron yoqilmadi: %. Sayt o''zi ham tozalab turadi.', sqlerrm;
end $$;
