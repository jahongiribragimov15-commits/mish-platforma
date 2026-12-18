#!/usr/bin/env bash
# mish_readonly uchun parol yaratadi (yoki yangilaydi) va /root/mish-readonly.env (600) ga yozadi.
# Parol ekranga chiqmaydi va jarayonlar ro'yxatida ko'rinmaydi. supabase_v1_8_6.sql dan keyin ishga tushiriladi.
set -euo pipefail
umask 077
ENV=/root/mish-readonly.env
PW=$(openssl rand -hex 24)
printf 'PGUSER=mish_readonly\nPGDATABASE=postgres\nPGPASSWORD=%s\n' "$PW" > "$ENV.new"
chmod 600 "$ENV.new"
printf "set log_statement = 'none';\nalter role mish_readonly with password '%s';\n" "$PW" \
  | docker exec -i supabase-db psql -U supabase_admin -d postgres -X -q -v ON_ERROR_STOP=1 >/dev/null
mv "$ENV.new" "$ENV"
echo "mish_readonly paroli yangilandi: $ENV ($(stat -c %a "$ENV"))"
