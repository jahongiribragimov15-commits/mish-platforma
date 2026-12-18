#!/usr/bin/env bash
# MIŞ: тунги захира (ҳар кеча 03:00, Тошкент вақти; systemd: mish-backup.timer).
# Серверда: /usr/local/sbin/mish-backup. Йўриқнома: docs/backup.md
#
# Нима қилади:
#   1) Базани pg_dump (тўлиқ, supabase_admin номидан) ва ролларни (globals) олади;
#   2) restic билан шифрлаб Servercore S3'га (uz-2, Тошкент) юборади: дамп, storage файллари, конфиглар;
#   3) S3'да 7 кунлик + 4 ҳафталик нусха қолдиради, қолганини ўчиради;
#   4) репозиторийни текширади (якшанба куни маълумотни тўлиқ ўқиб);
#   5) серверда 7 кунлик маҳаллий дамп қолдиради.
# Хато бўлса скрипт 0 бўлмаган код билан чиқади ва systemd mish-backup-alert'ни ишга туширади.
set -Eeuo pipefail
umask 077

ENV_FILE=/root/mish-backup.env
LOCAL_DIR=/var/backups/mish/daily
STATE_DIR=/var/lib/mish-backup
KEEP_LOCAL_DAYS=7
DB_CONTAINER=supabase-db
SUPABASE_DIR=/opt/supabase
HOST_TAG=mish-api

log() { echo "[$(date '+%F %T')] $*"; }
trap 'log "ХАТО: $BASH_COMMAND (қатор $LINENO)"' ERR

set -a; . "$ENV_FILE"; set +a
: "${RESTIC_REPOSITORY:?}" "${RESTIC_PASSWORD_FILE:?}" "${AWS_ACCESS_KEY_ID:?}" "${AWS_SECRET_ACCESS_KEY:?}"
RESTIC=(restic -o "s3.region=${S3_REGION:-uz-2}" -o s3.bucket-lookup=dns)

mkdir -p "$LOCAL_DIR" "$STATE_DIR"
exec 9>"$STATE_DIR/lock"
flock -n 9 || { log "бошқа захира ҳали ишлаяпти"; exit 1; }

TS=$(date +%Y%m%d_%H%M%S)
DUMP="$LOCAL_DIR/db_$TS.dump"
GLOBALS="$LOCAL_DIR/globals_$TS.sql"

log "1/5 pg_dump"
docker exec "$DB_CONTAINER" pg_dump -U supabase_admin -d postgres -Fc > "$DUMP.part"
mv "$DUMP.part" "$DUMP"
docker exec "$DB_CONTAINER" pg_dumpall -U supabase_admin --globals-only > "$GLOBALS.part"
mv "$GLOBALS.part" "$GLOBALS"
TABLES=$(docker exec -i "$DB_CONTAINER" pg_restore -l < "$DUMP" | grep -c 'TABLE DATA' || true)
if [ "$TABLES" -lt 50 ]; then log "дамп шубҳали: TABLE DATA=$TABLES"; exit 1; fi
log "дамп: $(du -h "$DUMP" | cut -f1), $TABLES жадвал маълумоти"

log "2/5 restic backup"
"${RESTIC[@]}" backup --tag nightly --host "$HOST_TAG" \
  "$DUMP" "$GLOBALS" \
  "$SUPABASE_DIR/volumes/storage" \
  "$SUPABASE_DIR/.env" "$SUPABASE_DIR"/docker-compose*.yml \
  "$SUPABASE_DIR/volumes/db"/*.sql "$SUPABASE_DIR/volumes/api" \
  /etc/caddy/Caddyfile

log "3/5 эски нусхаларни тозалаш (7 кун + 4 ҳафта)"
"${RESTIC[@]}" forget --tag nightly --host "$HOST_TAG" --keep-daily 7 --keep-weekly 4 --prune

log "4/5 текширув"
if [ "$(date +%u)" = 7 ]; then "${RESTIC[@]}" check --read-data; else "${RESTIC[@]}" check; fi

log "5/5 маҳаллий дампларни тозалаш ($KEEP_LOCAL_DAYS кун)"
find "$LOCAL_DIR" -maxdepth 1 -type f \( -name 'db_*.dump' -o -name 'globals_*.sql' \) \
  -mtime +$((KEEP_LOCAL_DAYS - 1)) -delete

date '+%F %T %s' > "$STATE_DIR/last_ok"
log "тайёр"
