-- ============================================================
--  MIS v11 - supabase_v11.sql
--  (bazada rate-limit, bepul TOP, taklif tizimi, saqlangan qidiruv)
--  Supabase -> SQL Editor'ga to'liq nusxalab, "Run" bosing.
--  Qayta ishga tushirish xavfsiz. Avval oldingi supabase_*.sql
--  fayllari ishga tushirilgan bo'lishi kerak.
-- ============================================================
begin;

-- 1) RATE-LIMIT: barcha server nusxalari uchun yagona hisoblagich.
create table if not exists public.rate_limits (
  key      text primary key,
  hits     integer not null default 0,
  reset_at timestamptz not null
);
create index if not exists rate_limits_reset_idx on public.rate_limits (reset_at);
alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from anon, authenticated;
grant all on public.rate_limits to service_role;

-- true  = ruxsat;  false = chegaradan oshdi. Bitta so'rovda atomik ishlaydi.
create or replace function public.mish_rate_limit(p_key text, p_max integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare v_hits integer;
begin
  insert into public.rate_limits as r (key, hits, reset_at)
  values (p_key, 1, now() + make_interval(secs => p_window_seconds))
  on conflict (key) do update set
    hits     = case when r.reset_at <= now() then 1 else r.hits + 1 end,
    reset_at = case when r.reset_at <= now() then excluded.reset_at else r.reset_at end
  returning r.hits into v_hits;
  return v_hits <= p_max;
end $$;
revoke all on function public.mish_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.mish_rate_limit(text, integer, integer) to service_role;

-- 2) BEPUL TOP: alohida ustun. Muddati tugasa e'lon o'chmaydi, faqat TOP'dan tushadi.
alter table public.listings add column if not exists top_until timestamptz;
create index if not exists listings_top_idx on public.listings (top_until desc nulls last, urgent desc, created_at desc);

-- 3) SPAM: saytni chetlab, to'g'ridan-to'g'ri bazaga yozishga ham chek (server bunga kirmaydi).
create or replace function public.mish_guard_listings()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(auth.role(), '') in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.top_until := null;
      if not public.mish_rate_limit('db-post:' || coalesce(auth.uid()::text, 'anon'), 10, 60) then
        raise exception 'too_many_requests';
      end if;
    else
      new.top_until := old.top_until;   -- TOP'ni faqat server beradi
    end if;
  end if;
  return new;
end $$;
drop trigger if exists mish_guard_listings on public.listings;
create trigger mish_guard_listings before insert or update on public.listings
  for each row execute function public.mish_guard_listings();

create or replace function public.mish_guard_reports()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(auth.role(), '') in ('anon', 'authenticated') then
    if not public.mish_rate_limit('db-report:' || coalesce(new.listing_id::text, ''), 10, 3600)
       or not public.mish_rate_limit('db-report:all', 300, 3600) then
      raise exception 'too_many_requests';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists mish_guard_reports on public.reports;
create trigger mish_guard_reports before insert on public.reports
  for each row execute function public.mish_guard_reports();

create or replace function public.mish_guard_reviews()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(auth.role(), '') in ('anon', 'authenticated') then
    if not public.mish_rate_limit('db-review:' || coalesce(auth.uid()::text, 'anon'), 5, 60) then
      raise exception 'too_many_requests';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists mish_guard_reviews on public.reviews;
create trigger mish_guard_reviews before insert on public.reviews
  for each row execute function public.mish_guard_reviews();

-- 4) TAKLIF TIZIMI: faqat server o'qiydi va yozadi.
create table if not exists public.referral_codes (
  uid        text primary key,
  code       text not null unique,
  created_at timestamptz not null default now()
);
create table if not exists public.referrals (
  invitee_uid text primary key,            -- har bir odam faqat bir marta hisoblanadi
  inviter_uid text not null,
  created_at  timestamptz not null default now(),
  used_at     timestamptz,                 -- bo'sh = ishlatilmagan bepul TOP
  listing_id  text,
  check (invitee_uid <> inviter_uid)
);
create index if not exists referrals_inviter_idx on public.referrals (inviter_uid, created_at desc);
alter table public.referral_codes enable row level security;
alter table public.referrals      enable row level security;
revoke all on public.referral_codes, public.referrals from anon, authenticated;
grant all on public.referral_codes, public.referrals to service_role;

-- 5) SAQLANGAN QIDIRUV (Telegram bildirishnoma).
create table if not exists public.saved_searches (
  id         uuid primary key default gen_random_uuid(),
  uid        text not null,
  params     jsonb not null,
  params_key text not null,
  types      text[] not null default '{}',
  region     text,
  label      text not null,
  lang       text not null default 'lat',
  created_at timestamptz not null default now(),
  unique (uid, params_key)
);
create index if not exists saved_searches_region_idx on public.saved_searches (region, created_at);
alter table public.saved_searches enable row level security;
revoke all on public.saved_searches from anon, authenticated;
grant all on public.saved_searches to service_role;

notify pgrst, 'reload schema';
commit;
