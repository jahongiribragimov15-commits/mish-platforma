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
create unique index if not exists profiles_phone_key on public.profiles (phone);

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
