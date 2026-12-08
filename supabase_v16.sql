-- ============================================================
--  MIS v16 - supabase_v16.sql
--  (istoriyalar 24/48/72 soat, ko'rishlar soni, do'kon tovarlari va
--   istoriyalariga ❤️ layk, do'konning umumiy layklari)
--  Supabase -> SQL Editor'ga to'liq nusxalab, "Run" bosing.
--  Qayta ishga tushirish xavfsiz. Avval supabase_v15.sql ishga tushirilgan bo'lishi kerak.
-- ============================================================
begin;

-- 1) ISTORIYA MUDDATI: 24, 48 yoki 72 soat (do'kon egasi o'zi tanlaydi).
--    Eski «25 soat» cheklovini (nomi avtomatik berilgan) topib o'chiramiz.
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
     where conrelid = 'public.shop_stories'::regclass and contype = 'c'
       and pg_get_constraintdef(oid) ilike '%expires_at%'
  loop
    execute format('alter table public.shop_stories drop constraint %I', c.conname);
  end loop;
end $$;
alter table public.shop_stories add constraint shop_stories_expiry_check
  check (expires_at <= created_at + interval '73 hours');

-- 2) KO'RISHLAR: bir kishi (yoki bir qurilma) bitta istoriyani bir marta hisoblaydi.
alter table public.shop_stories add column if not exists views_count integer not null default 0;
alter table public.shop_stories add column if not exists likes_count integer not null default 0;

create table if not exists public.story_views (
  story_id   uuid not null references public.shop_stories(id) on delete cascade,
  viewer_key text not null check (char_length(viewer_key) between 3 and 140),  -- 'u:<uid>' yoki 'd:<qurilma>'
  created_at timestamptz not null default now(),
  primary key (story_id, viewer_key)
);
alter table public.story_views enable row level security;
revoke all on public.story_views from anon, authenticated;
grant all on public.story_views to service_role;

create or replace function public.story_views_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.shop_stories set views_count = views_count + 1 where id = new.story_id;
  return null;
end;
$$;
revoke all on function public.story_views_count() from public, anon, authenticated;

drop trigger if exists story_views_count_trg on public.story_views;
create trigger story_views_count_trg
  after insert on public.story_views
  for each row execute function public.story_views_count();

-- 3) LAYKLAR: faqat ro'yxatdan o'tgan foydalanuvchi, bitta narsaga bir marta.
alter table public.listings add column if not exists likes_count integer not null default 0;
alter table public.shops    add column if not exists likes_count integer not null default 0;  -- do'konning umumiy layklari

create table if not exists public.listing_likes (
  listing_id text not null references public.listings(id) on delete cascade,
  shop_id    uuid not null references public.shops(id) on delete cascade,
  user_key   text not null check (char_length(user_key) between 1 and 128),
  created_at timestamptz not null default now(),
  primary key (listing_id, user_key)
);
create index if not exists listing_likes_user_idx on public.listing_likes (user_key, created_at desc);
alter table public.listing_likes enable row level security;
revoke all on public.listing_likes from anon, authenticated;
grant all on public.listing_likes to service_role;

create table if not exists public.story_likes (
  story_id   uuid not null references public.shop_stories(id) on delete cascade,
  shop_id    uuid not null references public.shops(id) on delete cascade,
  user_key   text not null check (char_length(user_key) between 1 and 128),
  created_at timestamptz not null default now(),
  primary key (story_id, user_key)
);
create index if not exists story_likes_user_idx on public.story_likes (user_key, created_at desc);
alter table public.story_likes enable row level security;
revoke all on public.story_likes from anon, authenticated;
grant all on public.story_likes to service_role;

-- Hisoblagichlar. Tovar o'chirilsa yoki istoriya muddati tugab tozalansa (cascade),
-- do'konning umumiy layklari kamaymaydi — ular do'kon yutug'i bo'lib qoladi.
create or replace function public.listing_likes_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    update public.listings set likes_count = likes_count + 1 where id = new.listing_id;
    update public.shops    set likes_count = likes_count + 1 where id = new.shop_id;
  elsif tg_op = 'DELETE' then
    if exists (select 1 from public.listings where id = old.listing_id) then
      update public.listings set likes_count = greatest(likes_count - 1, 0) where id = old.listing_id;
      update public.shops    set likes_count = greatest(likes_count - 1, 0) where id = old.shop_id;
    end if;
  end if;
  return null;
end;
$$;
revoke all on function public.listing_likes_count() from public, anon, authenticated;

drop trigger if exists listing_likes_count_trg on public.listing_likes;
create trigger listing_likes_count_trg
  after insert or delete on public.listing_likes
  for each row execute function public.listing_likes_count();

create or replace function public.story_likes_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    update public.shop_stories set likes_count = likes_count + 1 where id = new.story_id;
    update public.shops        set likes_count = likes_count + 1 where id = new.shop_id;
  elsif tg_op = 'DELETE' then
    if exists (select 1 from public.shop_stories where id = old.story_id) then
      update public.shop_stories set likes_count = greatest(likes_count - 1, 0) where id = old.story_id;
      update public.shops        set likes_count = greatest(likes_count - 1, 0) where id = old.shop_id;
    end if;
  end if;
  return null;
end;
$$;
revoke all on function public.story_likes_count() from public, anon, authenticated;

drop trigger if exists story_likes_count_trg on public.story_likes;
create trigger story_likes_count_trg
  after insert or delete on public.story_likes
  for each row execute function public.story_likes_count();

-- Tovar va istoriya hisoblagichlarini qayta hisoblash (qayta ishga tushirilganda ham to'g'ri bo'ladi).
update public.listings l
   set likes_count = coalesce((select count(*) from public.listing_likes x where x.listing_id = l.id), 0)
 where l.shop_id is not null
   and l.likes_count is distinct from coalesce((select count(*) from public.listing_likes x where x.listing_id = l.id), 0);
update public.shop_stories s
   set likes_count = coalesce((select count(*) from public.story_likes x where x.story_id = s.id), 0),
       views_count = coalesce((select count(*) from public.story_views x where x.story_id = s.id), 0);
-- Do'konning umumiy layklari hech qachon hozirgi layklar yig'indisidan kam bo'lmaydi.
update public.shops sh
   set likes_count = greatest(sh.likes_count,
         coalesce((select count(*) from public.listing_likes x where x.shop_id = sh.id), 0)
       + coalesce((select count(*) from public.story_likes  x where x.shop_id = sh.id), 0));

notify pgrst, 'reload schema';
commit;
