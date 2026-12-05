-- ============================================================
--  MIS Dokonlar - supabase_shops.sql
--  Supabase -> SQL Editor'ga to'liq nusxalab, "Run" bosing.
--  (Qayta ishga tushirish ham xavfsiz.)
--  Avval supabase_update.sql bir marta ishga tushirilgan bo'lishi kerak.
-- ============================================================
begin;

create table if not exists public.shops (
  id          uuid primary key default gen_random_uuid(),
  owner_key   text not null unique,              -- bitta foydalanuvchi = bitta do'kon
  slug        text not null unique
              check (slug ~ '^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$'),
  name        text not null check (char_length(name) between 2 and 60),
  category    text not null default 'other',
  description text,
  hours       text,
  phone       text,
  address     text,
  latitude    double precision,
  longitude   double precision,
  logo        text check (logo is null or char_length(logo) <= 250000),
  banner      text check (banner is null or char_length(banner) <= 250000),
  verified    boolean not null default false,    -- faqat admin beradi
  hidden      boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists shops_list_idx on public.shops (hidden, verified desc, created_at desc);

-- Do'kon tovarlari oddiy e'lonlar jadvalida, shop_id bilan ajratiladi.
alter table public.listings add column if not exists shop_id uuid references public.shops(id) on delete cascade;
create index if not exists listings_shop_idx on public.listings (shop_id) where shop_id is not null;
create index if not exists listings_created_idx on public.listings (created_at desc);

-- Platforma egasi
create or replace function public.is_mish_owner()
returns boolean language sql stable as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) = 'jahongiribragimov15@gmail.com'
      or regexp_replace(coalesce(auth.jwt() ->> 'phone', ''), '[^0-9]', '', 'g') = '998331007070';
$$;

-- XAVFSIZLIK: do'konlarni hamma o'qiydi, yozish FAQAT server (service_role) orqali.
alter table public.shops enable row level security;
drop policy if exists "shops_read_public" on public.shops;
create policy "shops_read_public" on public.shops for select
  using (hidden = false or public.is_mish_owner());
revoke insert, update, delete on public.shops from anon, authenticated;
grant select on public.shops to anon, authenticated;
grant all on public.shops to service_role;

-- Birovning do'koniga to'g'ridan-to'g'ri tovar qo'shib bo'lmaydi.
drop policy if exists "listings_insert_own" on public.listings;
create policy "listings_insert_own" on public.listings for insert to authenticated
  with check (owner_auth_id = auth.uid() and verified = false and shop_id is null
              and (owner_key is null or owner_key = 'sb_' || auth.uid()::text));

notify pgrst, 'reload schema';
commit;
