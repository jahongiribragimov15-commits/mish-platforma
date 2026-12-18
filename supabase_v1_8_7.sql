-- v1.8.7: mish_readonly «auth» sxemasini (foydalanuvchilar, parol xeshlari, sessiyalar) ko'rmaydi.
-- pg_read_all_data (hamma sxema) o'rniga har sxemaga alohida SELECT beriladi — auth'dan tashqari.
-- Kelajakdagi jadvallar ham o'qiladi (default privileges: supabase_admin va postgres yaratganlari).
-- Qayta ishga tushirsa bo'ladi.
--   docker exec -i supabase-db psql -U supabase_admin -d postgres < supabase_v1_8_7.sql
begin;

revoke pg_read_all_data from mish_readonly;

do $$
declare s text;
begin
  for s in
    select nspname from pg_namespace
     where nspname not like 'pg\_%' and nspname not in ('information_schema', 'auth', 'pgbouncer')
  loop
    execute format('grant usage on schema %I to mish_readonly', s);
    execute format('grant select on all tables in schema %I to mish_readonly', s);
    execute format('alter default privileges for role supabase_admin in schema %I grant select on tables to mish_readonly', s);
    execute format('alter default privileges for role postgres in schema %I grant select on tables to mish_readonly', s);
  end loop;
end $$;

-- auth: hech qanday huquq yo'q.
revoke all on all tables in schema auth from mish_readonly;
revoke usage on schema auth from mish_readonly;

-- Tekshiruv
do $$
begin
  if has_schema_privilege('mish_readonly', 'auth', 'USAGE')
     or has_table_privilege('mish_readonly', 'auth.users', 'SELECT') then
    raise exception 'v1.8.7: mish_readonly hali auth''ni ko''radi';
  end if;
  if not has_table_privilege('mish_readonly', 'public.listings', 'SELECT') then
    raise exception 'v1.8.7: mish_readonly public jadvallarni ko''rmayapti';
  end if;
  if exists (select 1 from pg_auth_members where member = 'mish_readonly'::regrole) then
    raise exception 'v1.8.7: mish_readonly hali biror rolga a''zo';
  end if;
end $$;

commit;

select 'auth.users: ' || has_table_privilege('mish_readonly', 'auth.users', 'SELECT')
    || ', public.listings: ' || has_table_privilege('mish_readonly', 'public.listings', 'SELECT') as tekshiruv;
-- Orqaga qaytarish: grant pg_read_all_data to mish_readonly;
