# AI cheklovlari (v1.8.6)

Claude (va boshqa AI yordamchilar) jonli baza va serverga zarar yetkaza olmasligi uchun uch qavat.

## 1. Taqiqlangan buyruqlar (shu kompyuterdagi Claude Code)

| Qavat | Fayl | Nima qiladi |
|---|---|---|
| Ruxsat ro'yxati | `C:\Users\i7\.claude\settings.json` → `permissions.deny` (41 qoida) | Oddiy shakllarni darhol rad etadi |
| Tekshiruv skripti (hook) | `C:\Users\i7\.claude\hooks\ai-guard.mjs`, ulangan joyi `settings.json` → `hooks.PreToolUse` (Bash, PowerShell) | Har buyruqni ishga tushishidan oldin o'qiydi; buyruqda tilga olingan `.sql` fayllarni ham tekshiradi |

Manba nusxasi: `scripts/ai-guard/ai-guard.mjs`. Rad etilganlar jurnali: `C:\Users\i7\.claude\hooks\ai-guard.log`
(faqat qoida nomi yoziladi, buyruq matni emas). Sozlamaning eski nusxasi: `C:\Users\i7\.claude\backups\`.

Taqiqlanganlar:
- baza, sxema yoki jadvalni o'chirish (`DROP TABLE/SCHEMA/DATABASE/VIEW`, `dropdb`), `TRUNCATE`;
- `WHERE`siz `DELETE` va `UPDATE`, filtrsiz REST `DELETE`/`PATCH`;
- bucket o'chirish yoki bo'shatish (SQL `storage.buckets`, `/storage/v1/bucket` API);
- `rm -rf` (bayroqlar qanday yozilmasin), `Remove-Item -Recurse -Force`, `rd /s`;
- disk formatlash (`mkfs`, `wipefs`, `fdisk`, `parted`, `dd of=/dev/…`, `Format-Volume` …);
- backup o'chirish (`restic forget/prune`, `/root/backups`, restic paroli, `mish-backup` xizmatini to'xtatish, S3 o'chirish);
- Docker ma'lumot tomlarini o'chirish (`docker volume rm`, `compose down -v`, `/opt/supabase` ichida o'chirish).

Bunday amal haqiqatan kerak bo'lsa, uni foydalanuvchi o'zi bajaradi. Taqiqni vaqtincha olish: `settings.json`dagi
`PreToolUse` yozuvini o'chirish (buni AI qilmaydi).

## 2. Faqat o'qiydigan baza foydalanuvchisi

- Rol: `mish_readonly` (`supabase_v1_8_6.sql`, `supabase_v1_8_7.sql`). `auth` sxemasidan tashqari hamma jadvalni ko'radi
  (har sxemaga alohida SELECT, kelajakdagi jadvallar ham; RLS chetlab o'tiladi). `auth` (foydalanuvchilar, parol xeshlari,
  sessiyalar) yopiq. Hech qayerda yozish, o'zgartirish va o'chirish huquqi yo'q; har tranzaksiya faqat o'qish, so'rov 30 s gacha, 3 ta ulanish.
- Parol: serverda `/root/mish-readonly.env` (600, root). Yangilash: `mish-ro-setup` (parol ekranga chiqmaydi).
- Ishlatish (serverda, root): `echo "select count(*) from public.listings" | mish-ro-psql -At`
  (`/usr/local/sbin/mish-ro-psql`, manbasi `scripts/ai-guard/`). AI baza holatini shu yo'l bilan ko'rishi kerak,
  `supabase_admin` bilan emas.

## 3. Root bo'lmagan SSH foydalanuvchisi

- `mish@api.mish.uz` — root bilan bir xil SSH kalit, `sudo` guruhida, lekin sudo **parol so'raydi**.
  Parol: `/root/mish-sudo.pass` (600). Ko'rish (o'zingiz, serverda): `cat /root/mish-sudo.pass`.
- `mish` docker'ga va `/root`ga kira olmaydi; parolsiz `sudo` ishlamaydi.
- Root kirishi o'zgartirilmagan (`PermitRootLogin without-password`, faqat kalit). Root'ni yopish — alohida qaror.
  Yopishdan oldin: `ssh mish@api.mish.uz` va `sudo -v` ishlashini tekshiring.

Nusxalar: `/root/backups/pre_v1_8_6_roles_*.sql`, `/root/backups/pre_v1_8_6_users_*/`.
