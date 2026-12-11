-- MIŞ v1.3.2: функция ҳуқуқларини қайта ёпиш.
-- v1.3 да база Тошкентга кўчирилганда эски миграциялардаги `revoke` лар йўқолди: қуйидаги функцияларни
-- очиқ калит (anon) ва кирган фойдаланувчи (authenticated) ҳам чақира оладиган бўлиб қолди.
-- Бу файл эски ниятни тиклайди: фақат сервер (service_role) ва база ўзи (pg_cron, триггерлар) ишлатади.
-- Қайта ишга тушириш хавфсиз. Жадваллар ва RLS ўзгармайди.
-- Ишга тушириш (серверда): docker exec -i supabase-db psql -U postgres -d postgres < supabase_v1_3_2.sql
begin;

-- Тозалаш функциялари: pg_cron чақиради (postgres номидан), браузер эмас.
revoke all on function public.delete_expired_urgent() from public, anon, authenticated;
grant execute on function public.delete_expired_urgent() to service_role;
revoke all on function public.delete_expired_stories() from public, anon, authenticated;
grant execute on function public.delete_expired_stories() to service_role;

-- Rate limit: сервер /rpc/mish_rate_limit ни service_role билан чақиради; триггерлар security definer.
revoke all on function public.mish_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.mish_rate_limit(text, integer, integer) to service_role;

-- Триггер функциялари: триггер ишлаганда EXECUTE ҳуқуқи текширилмайди, RPC орқали чақириш керак эмас.
revoke all on function public.listing_likes_count() from public, anon, authenticated;
revoke all on function public.mish_username_guard() from public, anon, authenticated;
revoke all on function public.shop_subscriptions_count() from public, anon, authenticated;
revoke all on function public.story_likes_count() from public, anon, authenticated;
revoke all on function public.story_views_count() from public, anon, authenticated;

notify pgrst, 'reload schema';
commit;
