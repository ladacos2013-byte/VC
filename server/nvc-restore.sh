#!/bin/bash
# NVC – khôi phục dữ liệu từ một bản sao lưu: nvc khoi-phuc <file.db | file.db.gz | file.nvc>
# Dừng máy chủ, giữ lại bản đang dùng (nvc.db.truoc-khoi-phuc-<giờ>), chép bản sao lưu vào, sửa quyền, chạy lại, kiểm tra.
# Tự bật chế độ bảo trì trong lúc khôi phục (app khách tạm không nhận đơn mới) và tự tắt khi máy chủ chạy lại.
# Thêm --giu-bao-tri để giữ bảo trì, kiểm tra dữ liệu xong thì: nvc bao-tri tat
set -e
YES="";HOLD="";ARGS=()
for a in "$@"; do case "$a" in -y) YES=1;; --giu-bao-tri) HOLD=1;; *) ARGS+=("$a");; esac; done
set -- "${ARGS[@]}"
ENVF=/etc/nvc/nvc.env
[ -f $ENVF ] && { set -a; . $ENVF; set +a; }
DB=${NVC_DB:-/var/lib/nvc/nvc.db}
PORT=${NVC_PORT:-8780}
F="$1";ORIG="$1"
[ "$(id -u)" = 0 ] || { echo "Cần chạy bằng root."; exit 1; }
[ -n "$F" ] || { echo "Cách dùng: nvc khoi-phuc <file sao lưu .db hoặc .db.gz>"; echo "Các bản trên VPS:"; ls -1t "${NVC_BACKUP:-/var/lib/nvc/sao-luu}"/nvc-*.db* 2>/dev/null | head -10; exit 1; }
[ -f "$F" ] || { echo "Không thấy file: $F"; exit 1; }
TMPD=""
# Bản sao lưu cũ đã nén (.db.gz): giải nén ra thư mục tạm
if [ "$(head -c 2 "$F" | od -An -tx1 | tr -d ' ')" = "1f8b" ]; then
  echo "File đã nén, đang giải nén…"
  TMPD=$(mktemp -d "$(dirname "$DB")/.khoi-phuc-XXXX" 2>/dev/null || mktemp -d)
  trap 'rm -rf "$TMPD"' EXIT
  gzip -dc "$F" > "$TMPD/giai-nen.db" || { echo "Không giải nén được (file hỏng)."; exit 1; }
  F="$TMPD/giai-nen.db"
fi
if [ "$(head -c 7 "$F")" = "NVCENC1" ]; then
  echo "File có mật khẩu (tải từ trang quản lý)."
  [ -n "$TMPD" ] || { TMPD=$(mktemp -d "$(dirname "$DB")/.khoi-phuc-XXXX" 2>/dev/null || mktemp -d); trap 'rm -rf "$TMPD"' EXIT; }
  node "$(dirname "$(readlink -f "$0")")/nvc-giai-ma.js" "$F" "$TMPD/giai-ma.db" || { echo "Không giải mã được."; exit 1; }
  F="$TMPD/giai-ma.db"
fi
[ "$(head -c 15 "$F")" = "SQLite format 3" ] || { echo "File này không phải bản sao lưu NVC (SQLite)."; exit 1; }
F=$(readlink -f "$F")
[ "$F" != "$(readlink -f "$DB")" ] || { echo "File này chính là dữ liệu đang dùng."; exit 1; }
if [ -z "$YES" ]; then read -r -p "Thay toàn bộ dữ liệu hiện tại bằng $ORIG? Gõ co để tiếp tục: " A; [ "$A" = "co" ] || { echo "Đã huỷ."; exit 1; }; fi
KEEP="$DB.truoc-khoi-phuc-$(date +%Y%m%d-%H%M%S)"
SRV="$(dirname "$(readlink -f "$0")")/nvc-server.js"
mt(){ NVC_DB="$1" node --disable-warning=ExperimentalWarning "$SRV" bao-tri "${@:2}" >/dev/null 2>&1 || true; }
systemctl stop nvc
cp -p "$DB" "$KEEP" 2>/dev/null || true
rm -f "$DB-wal" "$DB-shm"
cp "$F" "$DB"
mt "$DB" bat "NVC đang khôi phục dữ liệu, quay lại sau ít phút"
own(){ for x in "$DB" "$DB-wal" "$DB-shm"; do [ -e "$x" ] && chown nvc:nvc "$x" || true; done; }
own; chmod 640 "$DB"
systemctl start nvc
for i in 1 2 3 4 5 6 7 8 9 10; do sleep 1; curl -fs --max-time 3 "http://127.0.0.1:$PORT/api/health" >/dev/null 2>&1 && {
  if [ -n "$HOLD" ]; then echo "🛠️ Đang giữ chế độ bảo trì. Kiểm tra dữ liệu xong thì chạy: nvc bao-tri tat"; else mt "$DB" tat; own; echo "Đã tắt chế độ bảo trì, khách đặt đơn lại được."; fi
  echo "✅ Đã khôi phục từ $ORIG. Bản cũ giữ ở $KEEP"; exit 0; }; done
echo "⚠️ Máy chủ chưa trả lời sau khi khôi phục. Xem: journalctl -u nvc -n 30. Quay lại bản cũ: nvc khoi-phuc $KEEP"; exit 1
