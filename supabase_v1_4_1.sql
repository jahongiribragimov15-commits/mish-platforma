-- MIŞ v1.4.1: anon ва authenticated ролларидаги ортиқча ёзиш ҳуқуқларини ёпиш.
-- v1.3 кўчириш (restore) пайтида эски revoke'лар йўқолган. Қайта ишга тушириш хавфсиз;
-- база бэкапдан тикланса, яна бир марта ишга туширинг.
-- Ўқиш (SELECT) ҳуқуқларига тегилмайди. Сервер service_role билан ёзади.
begin;

revoke insert, update, delete, truncate, references, trigger
  on all tables in schema public from anon, authenticated;
revoke usage, update on all sequences in schema public from anon, authenticated;

-- Браузер тўғридан-тўғри ёзадиган жойлар (RLS сиёсатлари билан чекланган).
grant insert, update, delete on public.listings to authenticated;
grant insert on public.reviews to authenticated;

-- Янги жадваллар ҳам ёзиш ҳуқуқисиз яратилсин.
alter default privileges for role postgres in schema public
  revoke insert, update, delete, truncate, references, trigger on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke usage, update on sequences from anon, authenticated;

commit;
