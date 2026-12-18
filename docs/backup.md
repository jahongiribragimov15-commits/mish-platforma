# MIŞ: тунги захира (backup) ва тиклаш

## Қисқача
- **Қачон:** ҳар кеча 03:00 (Тошкент), `mish-backup.timer`. Сервер ўчиқ бўлса, ёқилганда ўтказиб юборилган захира олинади (`Persistent=true`).
- **Нима:** тўлиқ база (`pg_dump`, supabase_admin), роллар (`pg_dumpall --globals-only`), Storage файллари
  (`/opt/supabase/volumes/storage`), `/opt/supabase/.env`, docker-compose файллари, `volumes/db/*.sql`, `volumes/api`, Caddyfile.
- **Қаерга:** Servercore S3, бакет `mish-backup`, пул `uz-2` (Тошкент, **маълумот Ўзбекистонда қолади**).
  Endpoint `https://s3.uz-2.srvstorage.uz` (Servercore ҳужжати: «Domains in S3»).
- **Шифрлаш:** restic (AES-256). Пароль: серверда `/root/.mish-restic-pass`. **Унинг нусхаси сервердан ташқарида
  (парол менежерида) сақланиши шарт** — сервер йўқолса, паролсиз захирани очиб бўлмайди.
- **Сақлаш:** S3'да 7 кунлик + 4 ҳафталик нусха; серверда `/var/backups/mish/daily` да 7 кунлик дамп.
- **Текширув:** ҳар кеча `restic check`, якшанба куни `restic check --read-data`.
- **Хабар:** хато бўлса `mish-backup-alert.service` (systemd `OnFailure`); ҳар куни 09:00 `mish-backup-watch.timer`
  охирги муваффақиятли захира 26 соатдан эски бўлса хабар беради. Telegram учун `/root/mish-backup-alert.env` (600) га
  `MISH_ALERT_BOT_TOKEN` ва `MISH_ALERT_CHAT_ID` ёзилади (бўлмаса — фақат journal ва `/var/lib/mish-backup/alerts.log`).

## Сервердаги файллар
| Файл | Вазифа |
|---|---|
| `/usr/local/sbin/mish-backup` | захира скрипти (`scripts/backup/mish-backup.sh`) |
| `/usr/local/sbin/mish-backup-alert` | хабарлар: `fail`, `watch`, `test` (`scripts/backup/mish-backup-alert.sh`) |
| `/usr/local/sbin/mish-restore-test` | тиклаш синови (`scripts/backup/mish-restore-test.sh`) |
| `/etc/systemd/system/mish-backup*.{service,timer}` | `scripts/backup/systemd/` |
| `/root/mish-backup.env` (600) | S3 калитлари, `RESTIC_REPOSITORY`, `RESTIC_PASSWORD_FILE`. **Ҳеч қачон чиқарманг.** |
| `/root/mish-backup-alert.env` (600) | Telegram: `MISH_ALERT_BOT_TOKEN`, `MISH_ALERT_CHAT_ID`. **Ҳеч қачон чиқарманг.** |
| `/root/.mish-restic-pass` (600) | restic пароли |
| `/var/lib/mish-backup/last_ok` | охирги муваффақиятли захира вақти |

## Кундалик буйруқлар (серверда, root)
```bash
systemctl list-timers | grep mish                  # кейинги захира қачон
journalctl -u mish-backup -n 80                     # охирги захира логи
systemctl start mish-backup.service                 # ҳозир захира олиш
/usr/local/sbin/mish-restore-test                   # тиклаш синови (жонли базага тегмайди)
/usr/local/sbin/mish-backup-alert test              # Telegram хабарини синаш
set -a; . /root/mish-backup.env; set +a
restic -o s3.region=uz-2 -o s3.bucket-lookup=dns snapshots   # S3'даги нусхалар
```

## Тиклаш синови
`mish-restore-test` охирги нусхани S3'дан `/var/tmp/mish-restore-test` га тиклайди, Storage файлларини
жонлиси билан солиштиради, базани **тармоқсиз алоҳида контейнерга** (жонли база билан бир хил image) тиклайди:
аввал роллар (globals), кейин дамп. Кейин `public` жадваллари, `auth.users`, `storage.objects`, `storage.buckets`
қаторлар сонини солиштиради ва контейнер ҳамда папкани ўчиради. Ойда бир марта ишга туширинг.

## Ҳақиқий тиклаш (сервер йўқолганда), қисқа
1. Янги серверга Docker, Caddy ва restic ўрнатилади; `/root/mish-backup.env` ва restic пароли қайта ёзилади.
2. `restic ... restore latest --target /restore` — дамп, globals, `.env`, compose файллари, storage.
3. `/opt/supabase` тикланади (`.env` ва compose), фақат `db` хизмати ишга туширилади.
4. `psql -U supabase_admin -d postgres < globals_*.sql`, кейин `pg_restore -U supabase_admin -d postgres --clean --if-exists db_*.dump`.
5. Storage файллари `/opt/supabase/volumes/storage` га кўчирилади, қолган хизматлар ишга туширилади.
6. DNS (`api.mish.uz`) янги IP'га йўналтирилади (billur.com, 4 та NS ҳам текширилади).
`MISH_APP_SECRET` (Vercel) ўзгармайди — сессиялар ва сейф PIN'лари ишлашда давом этади.
