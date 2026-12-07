-- ============================================================
--  MIS v10 - supabase_v10.sql  (do'kon verifikatsiyasi)
--  Supabase -> SQL Editor'ga to'liq nusxalab, "Run" bosing.
--  Qayta ishga tushirish xavfsiz. Avval supabase_shops.sql ishga tushirilgan bo'lishi kerak.
-- ============================================================
begin;

-- 1) Arizalar: faqat server (service_role) o'qiydi va yozadi.
create table if not exists public.shop_verifications (
  id            uuid primary key default gen_random_uuid(),
  shop_id       uuid not null unique references public.shops(id) on delete cascade,
  owner_key     text not null,
  business_type text not null check (business_type in ('yatt', 'mchj', 'individual')),
  stir          text,
  doc_path      text,
  photo_path    text not null,
  status        text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reason        text,
  created_at    timestamptz not null default now(),
  reviewed_at   timestamptz
);
create index if not exists shop_verifications_status_idx on public.shop_verifications (status, created_at);
alter table public.shop_verifications enable row level security;
revoke all on public.shop_verifications from anon, authenticated;
grant all on public.shop_verifications to service_role;

-- 2) Hujjatlar uchun YOPIQ bucket (public = false). Admin vaqtinchalik havola orqali ko'radi.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('verification', 'verification', false, 600000, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

notify pgrst, 'reload schema';
commit;
