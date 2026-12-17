-- MIŞ v1.8: anon ва authenticated ролларидан керак бўлмаган БАРЧА ҳуқуқларни олиш.
--
-- Нега: v1.3 restore'дан кейин anon/authenticated'да 37 жадвалга SELECT ҳуқуқи қолган
-- (profiles'нинг 26 устуни, messages, orders, credentials ва ҳ.к.). Ҳозир уларни фақат RLS
-- тўсиб турибди (policy йўқ → 0 қатор). Бу файл иккинчи қулф қўяди: ҳуқуқнинг ўзи олинади.
--
-- Сайт ва илова (TWA) базага сервер орқали, service_role билан уланади — унга таъсир қилмайди.
-- Браузер тўғридан-тўғри фақат reviews'га изоҳ ёзади (lib/store.js) — шу ҳуқуқ қолади.
--
-- Қолган ҳуқуқлар:
--   anon          : SELECT — listings, shops, reviews, stats, house_images
--   authenticated : SELECT — шу 5 жадвал; INSERT — reviews
-- listings'га ёзиш (INSERT/UPDATE/DELETE) authenticated'дан олинади: сайт уни фақат
-- service_role калити йўқ бўлганда (not_configured) ишлатарди, production'да бу йўл ишламайди.
--
-- Ишга тушириш (default privileges'нинг supabase_admin қисми ҳам бажарилиши учун):
--   docker exec -i supabase-db psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 < supabase_v1_8.sql
-- -U postgres билан ҳам ишлайди, лекин supabase_admin қисми ўтказиб юборилади (NOTICE чиқади).
-- Қайта ишга тушириш хавфсиз. Маълумот ўчирилмайди, фақат ҳуқуқлар ўзгаради.
--
-- МУҲИМ (кейинги миграциялар учун): янги жадвал ва функциялар anon/authenticated'га энди
-- ўзи очилмайди. Браузер ўқиши керак бўлса — grant ва RLS policy'ни қўлда ёзинг. RLS
-- policy ичида чақириладиган янги функцияга ҳам `grant execute ... to anon, authenticated` керак.
begin;

-- 1) Ҳамма ҳуқуқни олиш (жадваллар ва sequence'лар)
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

-- 2) Керакли минимумни қайтариш
grant select on public.listings, public.shops, public.reviews, public.stats, public.house_images
  to anon, authenticated;
grant insert on public.reviews to authenticated;

-- 3) Янги объектлар учун default privileges (postgres яратадиганлар)
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke execute on functions from public, anon, authenticated;

-- 4) supabase_admin яратадиган объектлар учун ҳам (фақат унинг номидан ишга туширилганда)
do $$
begin
  if pg_has_role(current_user, 'supabase_admin', 'MEMBER') then
    execute 'alter default privileges for role supabase_admin in schema public revoke all on tables from anon, authenticated';
    execute 'alter default privileges for role supabase_admin in schema public revoke all on sequences from anon, authenticated';
    execute 'alter default privileges for role supabase_admin in schema public revoke execute on functions from public, anon, authenticated';
  else
    raise notice 'supabase_admin default privileges ўтказиб юборилди: файлни -U supabase_admin билан ишга туширинг';
  end if;
end $$;

commit;

notify pgrst, 'reload schema';
