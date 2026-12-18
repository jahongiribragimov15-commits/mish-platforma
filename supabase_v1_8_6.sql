-- v1.8.6: faqat o'qiydigan baza foydalanuvchisi «mish_readonly» (AI va tekshiruvlar uchun).
-- Hamma jadvalni ko'radi (pg_read_all_data + RLS'ni chetlab o'qish), lekin yozish, o'zgartirish va
-- o'chirish huquqi yo'q. Parol bu faylda YO'Q: u serverda yaratiladi va /root/mish-readonly.env (600)
-- fayliga yoziladi (scripts/ai-guard/mish-ro-setup.sh). Qayta ishga tushirsa bo'ladi.
--   docker exec -i supabase-db psql -U supabase_admin -d postgres < supabase_v1_8_6.sql
begin;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'mish_readonly') then
    create role mish_readonly login;
  end if;
end $$;

-- Hech qanday boshqaruv huquqi yo'q; RLS jadvallaridagi qatorlarni ham ko'rishi uchun BYPASSRLS
-- (bu faqat o'qishga ta'sir qiladi: yozish huquqi baribir berilmagan).
alter role mish_readonly with login nosuperuser nocreatedb nocreaterole noreplication bypassrls inherit connection limit 3;
alter role mish_readonly set default_transaction_read_only = on;
alter role mish_readonly set statement_timeout = '30s';
alter role mish_readonly set idle_in_transaction_session_timeout = '60s';

grant pg_read_all_data to mish_readonly;

-- Tekshiruv: yozuvchi rollarga a'zo emas va superuser emas.
do $$
declare bad int;
begin
  select count(*) into bad from pg_auth_members m join pg_roles r on r.oid = m.roleid
   where m.member = 'mish_readonly'::regrole and r.rolname <> 'pg_read_all_data';
  if bad > 0 then raise exception 'v1.8.6: mish_readonly boshqa rolga a''zo (% ta)', bad; end if;
  if (select rolsuper or rolcreaterole or rolcreatedb from pg_roles where rolname = 'mish_readonly') then
    raise exception 'v1.8.6: mish_readonly ortiqcha huquqqa ega';
  end if;
end $$;

commit;

select rolname, rolsuper, rolbypassrls, rolconnlimit, rolconfig from pg_roles where rolname = 'mish_readonly';
-- Orqaga qaytarish: revoke pg_read_all_data from mish_readonly; alter role mish_readonly nologin;
