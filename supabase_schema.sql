-- ============================================================
--  MIŞ — Supabase ma'lumotlar bazasi sxemasi
--  Supabase → SQL Editor ga shu faylni to'liq nusxalab, "Run" bosing.
--  1 soniyada barcha jadvallar, indekslar va xavfsizlik qoidalari yaratiladi.
-- ============================================================

-- ---------- 1) FOYDALANUVCHILAR PROFILI (profiles) ----------
create table if not exists public.profiles (
  id          uuid primary key default gen_random_uuid(),
  auth_id     uuid,                              -- Supabase Auth foydalanuvchi id
  name        text,
  phone       text,
  telegram    text,
  photo_url   text,
  provider    text default 'local',              -- google | telegram | phone | local
  blocked     boolean not null default false,
  created_at  timestamptz not null default now()
);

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
  created_at     timestamptz not null default now()
);
-- Mavjud bazaga yangi ustunlarni xavfsiz qo'shish (v2).
alter table public.listings add column if not exists area  integer default 0;
alter table public.listings add column if not exists floor text;
create index if not exists listings_type_idx       on public.listings (type);
create index if not exists listings_hidden_idx     on public.listings (hidden);
create index if not exists listings_region_idx     on public.listings (region);
create index if not exists listings_created_at_idx on public.listings (created_at desc);

-- ---------- 3) UY RASMLARI (house_images) ----------
--  (listings.images massiv bilan ishlash yetarli, lekin alohida saqlash ham mumkin)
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
--  Bot orqali "1 soniyada" kirish uchun vaqtinchalik kod saqlaydi.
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

-- ---------- 8) TELEFON OTP (phone_otp) ----------
--  Telefon raqamga yuborilgan 5 xonali kodni saqlaydi.
--  Telegram Gateway ishlatilsa request_id saqlanadi (kodni Gateway o'zi tekshiradi),
--  zaxira Eskiz SMS ishlatilsa code saqlanadi.
create table if not exists public.phone_otp (
  phone       text primary key,                  -- +998XXXXXXXXX
  request_id  text,                              -- Telegram Gateway request_id
  code        text,                              -- zaxira SMS kodi
  created_at  timestamptz not null default now()
);

-- ============================================================
--  XAVFSIZLIK (Row Level Security)
-- ============================================================
alter table public.profiles       enable row level security;
alter table public.listings       enable row level security;
alter table public.house_images   enable row level security;
alter table public.reviews        enable row level security;
alter table public.reports        enable row level security;
alter table public.stats          enable row level security;
alter table public.login_sessions enable row level security;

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

-- --- Telefon OTP (server anon kaliti bilan ishlaydi) ---
alter table public.phone_otp enable row level security;
drop policy if exists "phone_otp_read_all"   on public.phone_otp;
drop policy if exists "phone_otp_insert_all" on public.phone_otp;
drop policy if exists "phone_otp_update_all" on public.phone_otp;
drop policy if exists "phone_otp_delete_all" on public.phone_otp;
create policy "phone_otp_read_all"   on public.phone_otp for select using (true);
create policy "phone_otp_insert_all" on public.phone_otp for insert with check (true);
create policy "phone_otp_update_all" on public.phone_otp for update using (true) with check (true);
create policy "phone_otp_delete_all" on public.phone_otp for delete using (true);

-- ============================================================
--  Tayyor. Endi .env.local ichiga quyidagilarni to'ldiring:
--    NEXT_PUBLIC_SUPABASE_URL=...
--    NEXT_PUBLIC_SUPABASE_ANON_KEY=...
--    SUPABASE_SERVICE_ROLE_KEY=...
-- ============================================================
