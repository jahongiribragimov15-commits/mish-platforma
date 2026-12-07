-- ============================================================
--  MIS v15 - supabase_v15.sql
--  (do'konlarga obuna bo'lish, obunachilar soni, Telegram xabarnomasi)
--  Supabase -> SQL Editor'ga to'liq nusxalab, "Run" bosing.
--  Qayta ishga tushirish xavfsiz. Avval supabase_v14.sql ishga tushirilgan bo'lishi kerak.
-- ============================================================
begin;

-- 1) OBUNALAR: bir foydalanuvchi bir do'konga bir marta obuna bo'ladi.
create table if not exists public.shop_subscriptions (
  shop_id    uuid not null references public.shops(id) on delete cascade,
  user_key   text not null check (char_length(user_key) between 1 and 128),   -- profiles.uid bilan bir xil
  lang       text not null default 'lat' check (lang in ('lat', 'cyr', 'ru', 'en')),  -- Telegram xabari tili
  created_at timestamptz not null default now(),
  primary key (shop_id, user_key)
);
create index if not exists shop_subscriptions_user_idx on public.shop_subscriptions (user_key, created_at desc);
-- Faqat server (service_role) o'qiydi va yozadi.
alter table public.shop_subscriptions enable row level security;
revoke all on public.shop_subscriptions from anon, authenticated;
grant all on public.shop_subscriptions to service_role;

-- 2) OBUNACHILAR SONI: do'kon kartochkasida tez ko'rsatish uchun tayyor hisoblagich.
alter table public.shops add column if not exists subscribers_count integer not null default 0;

create or replace function public.shop_subscriptions_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    update public.shops set subscribers_count = subscribers_count + 1 where id = new.shop_id;
  elsif tg_op = 'DELETE' then
    update public.shops set subscribers_count = greatest(subscribers_count - 1, 0) where id = old.shop_id;
  end if;
  return null;
end;
$$;
revoke all on function public.shop_subscriptions_count() from public, anon, authenticated;

drop trigger if exists shop_subscriptions_count_trg on public.shop_subscriptions;
create trigger shop_subscriptions_count_trg
  after insert or delete on public.shop_subscriptions
  for each row execute function public.shop_subscriptions_count();

-- Mavjud obunalar bo'yicha sonni qayta hisoblash (qayta ishga tushirilganda ham to'g'ri bo'ladi).
update public.shops s
   set subscribers_count = coalesce((select count(*) from public.shop_subscriptions x where x.shop_id = s.id), 0)
 where s.subscribers_count is distinct from coalesce((select count(*) from public.shop_subscriptions x where x.shop_id = s.id), 0);

notify pgrst, 'reload schema';
commit;
