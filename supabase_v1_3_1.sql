-- MIŞ v1.3.1: тозалаш сайт сўровларидан базанинг ўз таймерига (pg_cron) ўтади.
-- Қайта ишга тушириш хавфсиз. Жадваллар ва RLS ўзгармайди: фақат 3 та функция ва cron жоблари.
-- Ишга тушириш (серверда): docker exec -i supabase-db psql -U postgres -d postgres < supabase_v1_3_1.sql
begin;

-- 1) Муддати ўтган бепул TOP бўшатилади (эълоннинг ўзи қолади). Ҳар 5 дақиқада.
create or replace function public.reset_expired_top()
returns void
language sql
security definer
set search_path = public
as $$
  update public.listings set top_until = null where top_until is not null and top_until < now();
$$;
revoke all on function public.reset_expired_top() from public, anon, authenticated;

-- 2) 1 кундан эски rate-limit ёзувлари ўчирилади. Ҳар соатда.
create or replace function public.delete_old_rate_limits()
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.rate_limits where reset_at < now() - interval '1 day';
$$;
revoke all on function public.delete_old_rate_limits() from public, anon, authenticated;

-- 3) Муддати ўтган шошилинч эълонлар: аввал сайт (/api/listings/cleanup) уларни расм ва овоз
-- файллари билан бирга ўчиради. База 1 кун кутиб, қолганини ўчиради — Storage'да етим файл қолмайди.
create or replace function public.delete_expired_urgent()
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.listings where urgent and urgent_expires_at < now() - interval '1 day';
$$;
revoke execute on function public.delete_expired_urgent() from public;

commit;

-- 4) Жадвал (pg_cron мавжуд бўлса). Бир хил номли жоб қайта ёзилади, иккиланмайди.
-- cron.job_run_details ҳар ишга тушишни ёзади: 7 кундан эскиси ўчирилади (2 GB сервер).
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('mish-top-cleanup', '*/5 * * * *', 'select public.reset_expired_top()');
  perform cron.schedule('mish-rate-limits-cleanup', '23 * * * *', 'select public.delete_old_rate_limits()');
  perform cron.schedule('mish-cron-log-cleanup', '41 3 * * *',
    $job$delete from cron.job_run_details where end_time < now() - interval '7 days'$job$);
exception when others then
  raise warning 'pg_cron ёқилмади: %. TOP ва rate-limit ёзувлари тозаланмайди!', sqlerrm;
end $$;
