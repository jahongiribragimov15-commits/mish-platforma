-- ============================================================
--  MIS v17 - supabase_v17.sql
--  (Apple bilan kirish, yagona @username, «Saqlangan xabarlar»)
--  Supabase -> SQL Editor'ga to'liq nusxalab, "Run" bosing.
--  Qayta ishga tushirish xavfsiz (idempotent).
--  Apple bilan kirish uchun SQL kerak emas: Supabase -> Authentication
--  -> Providers -> Apple yoqiladi (.env.example'dagi izohga qarang).
-- ============================================================
begin;

-- 1) @USERNAME: foydalanuvchi va do'kon uchun bitta umumiy nomlar maydoni.
--    Faqat kichik lotin harfi, raqam va "_", 4–32 belgi, harf bilan boshlanadi.
alter table public.profiles add column if not exists username text;
alter table public.shops    add column if not exists username text;

-- Eski yozuvlar (agar qo'lda kiritilgan bo'lsa) kichik harfga keltiriladi.
update public.profiles set username = lower(username) where username is not null and username <> lower(username);
update public.shops    set username = lower(username) where username is not null and username <> lower(username);

alter table public.profiles drop constraint if exists profiles_username_check;
alter table public.profiles add constraint profiles_username_check
  check (username is null or username ~ '^[a-z][a-z0-9_]{3,31}$');
alter table public.shops drop constraint if exists shops_username_check;
alter table public.shops add constraint shops_username_check
  check (username is null or username ~ '^[a-z][a-z0-9_]{3,31}$');

-- Har bir jadval ichida yagona.
create unique index if not exists profiles_username_key on public.profiles (username) where username is not null;
create unique index if not exists shops_username_key    on public.shops    (username) where username is not null;

-- Jadvallar o'rtasida ham yagona: @baraka foydalanuvchiniki bo'lsa, do'kon uni ololmaydi (va aksincha).
-- Advisory lock bir vaqtda ikki joydan bir xil nom olinishining oldini oladi.
create or replace function public.mish_username_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.username is null then
    return new;
  end if;
  new.username := lower(new.username);
  perform pg_advisory_xact_lock(hashtext('mish_username:' || new.username));
  if tg_table_name = 'profiles' then
    if exists (select 1 from public.shops where username = new.username) then
      raise exception 'username_taken' using errcode = '23505';
    end if;
  else
    if exists (select 1 from public.profiles where username = new.username) then
      raise exception 'username_taken' using errcode = '23505';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.mish_username_guard() from public, anon, authenticated;

drop trigger if exists profiles_username_guard on public.profiles;
create trigger profiles_username_guard
  before insert or update of username on public.profiles
  for each row execute function public.mish_username_guard();

drop trigger if exists shops_username_guard on public.shops;
create trigger shops_username_guard
  before insert or update of username on public.shops
  for each row execute function public.mish_username_guard();

-- 2) «SAQLANGAN XABARLAR» (Saved Messages): har kim faqat o'zi uchun.
create table if not exists public.saved_messages (
  id                uuid primary key default gen_random_uuid(),
  owner_uid         text not null check (char_length(owner_uid) between 1 and 64),
  body              text not null default '' check (char_length(body) <= 1500),
  voice_url         text,
  voice_seconds     integer,
  voice_peaks       text check (voice_peaks is null or char_length(voice_peaks) <= 300),
  media_url         text,
  media_kind        text check (media_kind is null or media_kind in ('image', 'video', 'file')),
  media_name        text,
  media_size        integer,
  media_meta        jsonb not null default '{}'::jsonb,
  fwd_name          text check (fwd_name is null or char_length(fwd_name) <= 80),     -- kimdan uzatilgan
  fwd_listing_id    text check (fwd_listing_id is null or char_length(fwd_listing_id) <= 64),
  fwd_listing_title text check (fwd_listing_title is null or char_length(fwd_listing_title) <= 160),
  fwd_listing_image text check (fwd_listing_image is null or char_length(fwd_listing_image) <= 600),
  created_at        timestamptz not null default now(),
  -- Bo'sh xabar bo'lmaydi: matn, ovoz, fayl yoki e'lon bo'lishi shart.
  constraint saved_messages_content_check
    check (char_length(body) >= 1 or voice_url is not null or media_url is not null or fwd_listing_id is not null)
);
create index if not exists saved_messages_owner_idx on public.saved_messages (owner_uid, created_at desc);

-- XAVFSIZLIK: faqat server (service_role) o'qiydi va yozadi; egasi server tomonda tekshiriladi.
alter table public.saved_messages enable row level security;
revoke all on public.saved_messages from anon, authenticated;
grant all on public.saved_messages to service_role;

notify pgrst, 'reload schema';
commit;
