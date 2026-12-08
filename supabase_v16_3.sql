-- ============================================================
--  MIS v16.3 - supabase_v16_3.sql
--  (yangi bo'lim: MIS Servis - xizmatlar)
--  Supabase -> SQL Editor'ga to'liq nusxalab, "Run" bosing.
--  Qayta ishga tushirish xavfsiz. RLS qoidalari o'zgarmaydi.
-- ============================================================
begin;

-- listings.type: work | employer | house | market | auto | build | service
alter table public.listings drop constraint if exists listings_type_check;
alter table public.listings add constraint listings_type_check
  check (type in ('work', 'employer', 'house', 'market', 'auto', 'build', 'service')) not valid;

notify pgrst, 'reload schema';
commit;
