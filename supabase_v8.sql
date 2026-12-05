-- ============================================================
--  MIS v8 - supabase_v8.sql
--  Supabase -> SQL Editor'ga to'liq nusxalab, "Run" bosing.
--  (Qayta ishga tushirish ham xavfsiz.)
--  Avval supabase_update.sql va supabase_shops.sql ishga tushirilgan bo'lishi kerak.
-- ============================================================
begin;

-- 1) E'lonlarning qo'shimcha xususiyatlari va maosh "gacha" qiymati.
alter table public.listings add column if not exists attrs     jsonb not null default '{}'::jsonb;
alter table public.listings add column if not exists price_max numeric;
create index if not exists listings_attrs_idx  on public.listings using gin (attrs);
create index if not exists listings_type_idx   on public.listings (type, created_at desc);
create index if not exists listings_price_idx  on public.listings (type, price);
create index if not exists listings_brand_idx  on public.listings (car_brand, car_model) where type = 'auto';

-- Eski yoqilg'i cheklovi bo'lsa olib tashlanadi (propan qo'shildi).
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.listings'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ~* '\mcar_fuel\M'
  loop
    execute format('alter table public.listings drop constraint %I', c.conname);
  end loop;
end $$;

-- 2) Do'kon buyurtmalari (faqat server o'qiydi va yozadi).
create table if not exists public.orders (
  id            uuid primary key default gen_random_uuid(),
  shop_id       uuid not null references public.shops(id) on delete cascade,
  buyer_uid     text,
  buyer_name    text not null,
  buyer_phone   text not null,
  buyer_address text not null,
  note          text,
  items         jsonb not null,
  total         text,
  notified      boolean not null default false,
  created_at    timestamptz not null default now()
);
create index if not exists orders_shop_idx on public.orders (shop_id, created_at desc);
alter table public.orders enable row level security;
revoke all on public.orders from anon, authenticated;
grant all on public.orders to service_role;

-- 3) Rasm bucket'lari: hamma ko'radi, faqat server yuklaydi.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('images', 'images', true, 600000, array['image/webp', 'image/jpeg', 'image/png']),
       ('shops',  'shops',  true, 600000, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

notify pgrst, 'reload schema';
commit;
