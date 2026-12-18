-- MIŞ v1.8.1: эгаси устунларини anon ва authenticated учун ёпиш (устун даражасидаги ҳуқуқ).
--
-- Нега: owner_key = kind + '_' + sha256('mish|kind|id') — калитсиз хеш. Телефон (ph_) ва Telegram ID (tg_)
-- ни ундан тўлиқ саналаб топиш мумкин. owner_auth_id — Supabase аккаунт ID'си.
-- Бу файл REST (anon калит) орқали шу устунларни ўқишни ёпади:
--   listings: owner_key, owner_auth_id   shops: owner_key   reviews: author_id
-- Қолган устунлар олдингидек очиқ. Сайт ва илова сервер орқали (service_role) ўқийди — таъсир йўқ.
--
-- Оқибат: REST'да anon/authenticated билан `select=*` энди 42501 қайтаради, устунларни номма-ном сўраш керак.
-- Бу жадвалларга кейин қўшилган янги устун anon'га ўзи очилмайди: керак бўлса шу файлни қайта ишга туширинг.
--
-- Ишга тушириш: docker exec -i supabase-db psql -U postgres -d postgres -v ON_ERROR_STOP=1 < supabase_v1_8_1.sql
-- Қайта ишга тушириш хавфсиз. Маълумот ўзгармайди, фақат ҳуқуқлар.
-- Бекор қилиш: grant select on public.listings, public.shops, public.reviews to anon, authenticated;
begin;

do $$
declare
  t record;
  cols text;
begin
  for t in
    select * from (values
      ('listings', array['owner_key', 'owner_auth_id']),
      ('shops',    array['owner_key']),
      ('reviews',  array['author_id'])
    ) as v(tbl, hidden)
  loop
    select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into cols
    from information_schema.columns
    where table_schema = 'public' and table_name = t.tbl and column_name <> all (t.hidden);

    -- Жадвал даражасидаги SELECT олинади, ўрнига яширин устунларсиз устун даражасидаги SELECT берилади.
    execute format('revoke select on public.%I from anon, authenticated', t.tbl);
    execute format('revoke select (%s) on public.%I from anon, authenticated',
      (select string_agg(quote_ident(h), ', ') from unnest(t.hidden) h), t.tbl);
    execute format('grant select (%s) on public.%I to anon, authenticated', cols, t.tbl);
  end loop;
end $$;

commit;

notify pgrst, 'reload schema';
