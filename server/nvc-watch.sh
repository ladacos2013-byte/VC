#!/bin/bash
# NVC – tự kiểm tra máy chủ mỗi phút (cron /etc/cron.d/nvc-watch, cài bởi cai-dat.sh).
# Máy chủ không trả lời /api/health 2 lần liên tiếp thì khởi động lại dịch vụ nvc, ghi nhật ký (journalctl -t nvc-watch)
# và để lại file watch-restart: máy chủ chạy lại thấy file này thì báo quản trị "máy chủ vừa khởi động lại".
ENVF=/etc/nvc/nvc.env
[ -f $ENVF ] && { set -a; . $ENVF; set +a; }
PORT=${NVC_PORT:-8780}
DATA=$(dirname "${NVC_DB:-/var/lib/nvc/nvc.db}")
FAIL=$DATA/.watch-fail
# Cần 2 lần liên tiếp không trả lời (lúc nvc-update khởi động lại để chạy bản mới chỉ mất vài giây)
if curl -fs --max-time 8 "http://127.0.0.1:$PORT/api/health" >/dev/null 2>&1; then rm -f $FAIL; exit 0; fi
n=$(( $(cat $FAIL 2>/dev/null || echo 0) + 1 ))
echo $n > $FAIL
if [ $n -ge 2 ]; then
  logger -t nvc-watch "Máy chủ NVC không trả lời $n lần, khởi động lại"
  date +%s > $DATA/watch-restart && chown nvc:nvc $DATA/watch-restart 2>/dev/null
  systemctl restart nvc
  rm -f $FAIL
fi
