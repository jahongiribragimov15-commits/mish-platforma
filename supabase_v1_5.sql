-- MIŞ v1.5: эълонлар 90 кун фаол, кейин архив; тасдиқланган дўкон эълонлари муддатсиз.
-- Ҳеч бир эълон ўчирилмайди. Қайта ишга тушириш хавфсиз. Аввал база (шу файл), кейин код чиқарилади.
--
-- Қоида (битта жойда — триггерда):
--   шошилинч              → 1–3 кун, архивга тушмайди (аввалгидек);
--   тасдиқланган дўкон    → expires_at = null (муддатсиз);
--   тасдиқланмаган дўкон  → 365 кун (аввалгидек), кейин архив;
--   оддий эълон           → 90 кун, кейин архив.
-- archived доим expires_at'дан ҳисобланади: рўйхатлар муддатга қарайди, cron кечикса ҳам хато бўлмайди.
begin;

alter table public.listings add column if not exists archived boolean not null default false;
alter table public.listings alter column expires_at set default (now() + interval '90 days');

create or replace function public.mish_listing_lifecycle() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_verified boolean := false;
begin
  if coalesce(new.urgent, false) then
    new.archived := false;
    return new;
  end if;
  if new.shop_id is not null then
    select coalesce(s.verified, false) into v_verified from public.shops s where s.id = new.shop_id;
  end if;
  if coalesce(v_verified, false) then
    new.expires_at := null;
    new.archived := false;
    return new;
  end if;
  if new.expires_at is null then
    new.expires_at := now() + case when new.shop_id is null then interval '90 days' else interval '365 days' end;
  end if;
  new.expires_at := least(new.expires_at, now() + interval '366 days');
  new.archived := new.expires_at <= now();
  return new;
end $$;

drop trigger if exists mish_listing_lifecycle on public.listings;
create trigger mish_listing_lifecycle
  before insert or update of expires_at, shop_id, urgent, archived on public.listings
  for each row execute function public.mish_listing_lifecycle();

-- Дўкон тасдиқланса — эълонлари муддатсиз (архивдагилари ҳам қайтади); белги олинса — яна 365 кун.
create or replace function public.mish_shop_verified_listings() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.verified, false) is distinct from coalesce(old.verified, false) then
    update public.listings set expires_at = null
    where shop_id = new.id and not coalesce(urgent, false);
  end if;
  return null;
end $$;

drop trigger if exists mish_shop_verified_listings on public.shops;
create trigger mish_shop_verified_listings
  after update of verified on public.shops
  for each row execute function public.mish_shop_verified_listings();

-- Тасдиқланган дўконнинг шошилинч эълони муддати тугаса ўчмайди — оддий (муддатсиз) эълонга айланади.
create or replace function public.mish_release_shop_urgent() returns void
language sql security definer set search_path = public as $$
  update public.listings l set urgent = false, urgent_expires_at = null
  from public.shops s
  where s.id = l.shop_id and s.verified and l.urgent and l.urgent_expires_at < now();
$$;

create or replace function public.delete_expired_urgent() returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.mish_release_shop_urgent();
  delete from public.listings where urgent and urgent_expires_at < now() - interval '1 day';
end $$;

-- Муддати тугаган оддий эълон: ўчирилмайди, архивга ўтади.
create or replace function public.archive_expired_listings() returns void
language sql security definer set search_path = public as $$
  update public.listings set archived = true
  where not archived and not coalesce(urgent, false) and expires_at <= now();
$$;

revoke all on function public.mish_listing_lifecycle(), public.mish_shop_verified_listings(),
  public.mish_release_shop_urgent(), public.delete_expired_urgent(), public.archive_expired_listings()
  from public, anon, authenticated;
grant execute on function public.mish_release_shop_urgent(), public.delete_expired_urgent(),
  public.archive_expired_listings() to service_role;

-- Мавжуд эълонлар: ҳали фаол оддий эълонлар жойлаштирилган кундан 90 кунгача узаяди.
update public.listings
set expires_at = greatest(expires_at, created_at + interval '90 days')
where shop_id is null and not coalesce(urgent, false) and expires_at > now();

-- Қолганлари триггер орқали: тасдиқланган дўконники — муддатсиз, муддати ўтгани — архив.
update public.listings l set expires_at = null
from public.shops s
where s.id = l.shop_id and s.verified and not coalesce(l.urgent, false) and l.expires_at is not null;
select public.archive_expired_listings();

-- Архивдаги эълон (телефон рақами билан) очиқ API'дан ҳам ўқилмайди; эгаси ва админ кўради.
drop policy if exists listings_read_active on public.listings;
create policy listings_read_active on public.listings for select using (
  public.is_mish_owner()
  or (auth.uid() is not null and owner_auth_id = auth.uid())
  or (
    coalesce(hidden, false) = false
    and (expires_at is null or expires_at > now())
    and (urgent_expires_at is null or urgent_expires_at > now())
  )
);

-- Ҳар соатда архивлаш. Бир хил номли вазифа қайта ёзилади.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('mish-archive-listings', '29 * * * *', 'select public.archive_expired_listings()');
  end if;
end $$;

commit;

notify pgrst, 'reload schema';
