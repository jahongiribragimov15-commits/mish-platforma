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
