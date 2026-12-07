-- ============================================================
--  MIS v13 - supabase_v13.sql
--  (parol bilan kirish, foydalanuvchini bloklash, shikoyatlar, Google Play talablari)
--  Supabase -> SQL Editor'ga to'liq nusxalab, "Run" bosing.
--  Qayta ishga tushirish xavfsiz. Avval supabase_v11.sql ishga tushirilgan bo'lishi kerak.
-- ============================================================
begin;

-- 1) PAROL BILAN KIRISH: telefon (+998...) yoki email + scrypt xeshi.
--    Parolning o'zi hech qayerda saqlanmaydi. Faqat server (service_role) o'qiydi va yozadi.
create table if not exists public.credentials (
  login         text primary key,                 -- '+998901234567' yoki 'ism@mail.uz'
  kind          text not null check (kind in ('phone', 'email')),
  uid           text not null,                    -- profiles.uid bilan bir xil
  password_hash text not null check (password_hash like 'scrypt$%'),
  verified      boolean not null default false,   -- SMS kod yoki Gmail orqali tasdiqlangan
  failed        integer not null default 0,       -- ketma-ket xato urinishlar
  locked_until  timestamptz,                      -- 8 ta xato -> 15 daqiqa yopiq
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists credentials_uid_idx on public.credentials (uid);
alter table public.credentials enable row level security;
revoke all on public.credentials from anon, authenticated;
grant all on public.credentials to service_role;

-- 2) FOYDALANUVCHINI BLOKLASH: bloklanganning e'lonlari va xabarlari bloklaganga ko'rinmaydi.
create table if not exists public.user_blocks (
  blocker_uid  text not null,
  blocked_uid  text not null,
  blocked_name text,
  created_at   timestamptz not null default now(),
  primary key (blocker_uid, blocked_uid),
  check (blocker_uid <> blocked_uid)
);
create index if not exists user_blocks_blocked_idx on public.user_blocks (blocked_uid);
alter table public.user_blocks enable row level security;
revoke all on public.user_blocks from anon, authenticated;
grant all on public.user_blocks to service_role;

-- 3) SHIKOYATLAR: e'lon, do'kon, chat xabari va foydalanuvchi uchun.
alter table public.reports add column if not exists target_type  text not null default 'listing';
alter table public.reports add column if not exists target_id    text;
alter table public.reports add column if not exists target_uid   text;
alter table public.reports add column if not exists reporter_uid text;
alter table public.reports add column if not exists details      text;
alter table public.reports add column if not exists status       text not null default 'open';
alter table public.reports add column if not exists reviewed_at  timestamptz;
update public.reports set target_id = listing_id where target_id is null and listing_id is not null;
alter table public.reports drop constraint if exists reports_target_type_check;
alter table public.reports add constraint reports_target_type_check
  check (target_type in ('listing', 'shop', 'message', 'user'));
alter table public.reports drop constraint if exists reports_status_check;
alter table public.reports add constraint reports_status_check
  check (status in ('open', 'resolved', 'dismissed'));
create index if not exists reports_open_idx   on public.reports (status, created_at desc);
create index if not exists reports_target_idx on public.reports (target_type, target_id);
-- Shikoyatlarni endi faqat server yozadi va o'qiydi (boshqalarning shikoyatlari ko'rinmaydi).
drop policy if exists "reports_read_all"   on public.reports;
drop policy if exists "reports_insert_all" on public.reports;
revoke all on public.reports from anon, authenticated;
grant all on public.reports to service_role;

-- 4) Admin bloklagan profil: kira olmaydi va e'lon bera olmaydi.
alter table public.profiles add column if not exists blocked boolean not null default false;
create index if not exists profiles_telegram_idx on public.profiles (telegram_id) where telegram_id is not null;

-- 5) Chat va buyurtmalarni tez o'chirish (akkaunt o'chirilganda).
create index if not exists orders_buyer_idx     on public.orders (buyer_uid);
create index if not exists listings_owner_idx   on public.listings (owner_key);
create index if not exists saved_searches_uid_idx on public.saved_searches (uid);

notify pgrst, 'reload schema';
commit;
