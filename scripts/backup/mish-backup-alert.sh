#!/usr/bin/env bash
# MIŞ: захира хабарлари. Серверда: /usr/local/sbin/mish-backup-alert
#   mish-backup-alert fail "<матн>"  — mish-backup.service хато билан тугаганда (systemd OnFailure).
#   mish-backup-alert watch           — ҳар куни 09:00: охирги муваффақиятли захира 26 соатдан эскими?
#   mish-backup-alert test            — Telegram хабари келишини синаш.
# Telegram: /root/mish-backup-alert.env (600) да MISH_ALERT_BOT_TOKEN ва MISH_ALERT_CHAT_ID бўлса юборилади.
# Улар бўлмаса ҳам хабар journal'га (logger) ва /var/lib/mish-backup/alerts.log га ёзилади.
set -u
STATE_DIR=/var/lib/mish-backup
mkdir -p "$STATE_DIR"
set -a
. /root/mish-backup.env 2>/dev/null
. /root/mish-backup-alert.env 2>/dev/null
set +a

send() {
  local msg="⚠️ MIŞ backup: $1 ($(hostname), $(date '+%F %T'))"
  logger -t mish-backup "$msg"
  echo "$msg" >> "$STATE_DIR/alerts.log"
  if [ -n "${MISH_ALERT_BOT_TOKEN:-}" ] && [ -n "${MISH_ALERT_CHAT_ID:-}" ]; then
    # Токен буйруқ қаторида кўринмаслиги учун curl'га stdin орқали берилади.
    printf 'url = "https://api.telegram.org/bot%s/sendMessage"\n' "$MISH_ALERT_BOT_TOKEN" |
      curl -s --max-time 20 -o /dev/null -w 'telegram %{http_code}\n' -K - \
        --data-urlencode "chat_id=$MISH_ALERT_CHAT_ID" --data-urlencode "text=$msg"
  else
    echo "Telegram созланмаган (MISH_ALERT_BOT_TOKEN / MISH_ALERT_CHAT_ID йўқ)"
  fi
}

case "${1:-}" in
  fail)  send "${2:-тунги захира хато билан тугади}. Батафсил: journalctl -u mish-backup -n 80" ;;
  watch)
    last=$(awk '{print $3}' "$STATE_DIR/last_ok" 2>/dev/null || echo 0)
    age=$(( ($(date +%s) - ${last:-0}) / 3600 ))
    if [ "$age" -ge 26 ]; then send "охирги муваффақиятли захира $age соат олдин олинган"; else echo "OK: $age соат олдин"; fi ;;
  test)  send "синов хабари (хаммаси жойида, бу фақат текширув)" ;;
  *)     echo "ишлатиш: $0 fail <матн> | watch | test"; exit 2 ;;
esac
