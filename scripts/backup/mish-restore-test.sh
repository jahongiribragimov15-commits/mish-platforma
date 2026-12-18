#!/usr/bin/env bash
# MIŞ: захирани тиклаш синови. Серверда: /usr/local/sbin/mish-restore-test
# Жонли базага тегмайди: охирги restic нусхаси вақтинча папкага, база эса тармоқсиз
# алоҳида контейнерга (жонли база билан бир хил image) тикланади, сонлар солиштирилади,
# кейин контейнер ва папка ўчирилади. Шахсий қийматлар чиқмайди — фақат қаторлар сони.
set -Eeuo pipefail
umask 077
ENV_FILE=/root/mish-backup.env
WORK=/var/tmp/mish-restore-test
CT=mish-restore-test
LIVE=supabase-db

set -a; . "$ENV_FILE"; set +a
RESTIC=(restic -o "s3.region=${S3_REGION:-uz-2}" -o s3.bucket-lookup=dns)
log() { echo "[$(date '+%F %T')] $*"; }
cleanup() { docker rm -f "$CT" >/dev/null 2>&1 || true; rm -rf "$WORK"; }
trap cleanup EXIT
cleanup

log "1/4 охирги нусхани S3'дан тиклаш"
"${RESTIC[@]}" snapshots --tag nightly --latest 1 --compact
"${RESTIC[@]}" restore latest --tag nightly --target "$WORK" >/dev/null
DUMP=$(find "$WORK" -name 'db_*.dump' | sort | tail -1)
[ -n "$DUMP" ] || { log "дамп топилмади"; exit 1; }
log "тикланди: $(basename "$DUMP"), $(find "$WORK" -type f | wc -l) файл"

log "2/4 storage файлларини солиштириш"
R="$WORK/opt/supabase/volumes/storage"
echo "жонли:   $(find /opt/supabase/volumes/storage -type f | wc -l) файл, $(du -sb /opt/supabase/volumes/storage | cut -f1) байт"
echo "нусхада: $(find "$R" -type f | wc -l) файл, $(du -sb "$R" | cut -f1) байт"
echo "фарқ (захирадан кейин янги юкланганлар бўлиши мумкин): $(diff -rq /opt/supabase/volumes/storage "$R" | wc -l)"

log "3/4 базани алоҳида контейнерга тиклаш"
IMAGE=$(docker inspect "$LIVE" --format '{{.Config.Image}}')
docker run -d --name "$CT" --network none --memory 700m --memory-swap 1500m \
  -e POSTGRES_PASSWORD="$(openssl rand -hex 16)" "$IMAGE" >/dev/null
for _ in $(seq 1 90); do
  docker exec "$CT" pg_isready -U postgres >/dev/null 2>&1 && break; sleep 2
done
sleep 5
docker cp "$DUMP" "$CT:/tmp/db.dump" >/dev/null
# Аввал роллар (globals): ҳақиқий тиклашда ҳам шу тартиб. Мавжуд роллар «already exists» беради — бу нормал.
GLOBALS=$(find "$WORK" -name 'globals_*.sql' | sort | tail -1)
if [ -n "$GLOBALS" ]; then
  docker exec -i "$CT" psql -U supabase_admin -d postgres -X -q < "$GLOBALS" > /dev/null 2> "$WORK/globals.err" || true
  echo "роллар юкланди (мавжудлари ўтказиб юборилди: $(grep -c 'already exists' "$WORK/globals.err" || true))"
fi
set +e
docker exec "$CT" pg_restore -U supabase_admin -d postgres --clean --if-exists /tmp/db.dump 2> "$WORK/restore.err"
set -e
echo "pg_restore огоҳлантириш/хатолари: $(grep -c 'error:' "$WORK/restore.err" || true) (supabase тизим объектлари одатда «already exists» беради)"
# Турлари бўйича хулоса (объект номлари қолади, маълумот қийматлари чиқмайди).
grep -oE 'error: .*' "$WORK/restore.err" | sed -E 's/"[^"]*"/"…"/g; s/[0-9]+/N/g' | sort | uniq -c | sort -rn | head -8 || true

log "4/4 қаторлар сонини солиштириш (жонли ↔ тикланган)"
Q="select format('%s.%s', n.nspname, c.relname) from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where c.relkind='r' and (n.nspname='public' or (n.nspname, c.relname) in (('auth','users'),('storage','objects'),('storage','buckets')))
   order by 1"
ok=0; bad=0
for t in $(docker exec "$LIVE" psql -U supabase_admin -d postgres -XtAc "$Q"); do
  a=$(docker exec "$LIVE" psql -U supabase_admin -d postgres -XtAc "select count(*) from $t")
  b=$(docker exec "$CT" psql -U supabase_admin -d postgres -XtAc "select count(*) from $t" 2>/dev/null || echo "йўқ")
  if [ "$a" = "$b" ]; then ok=$((ok+1)); else bad=$((bad+1)); echo "ФАРҚ: $t жонли=$a нусха=$b"; fi
done
echo "НАТИЖА: $ok жадвал мос, $bad жадвалда фарқ"
[ "$bad" -eq 0 ]
