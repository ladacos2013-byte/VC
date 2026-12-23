#!/bin/bash
# NVC – đẩy bản sao lưu ra ngoài VPS (Google Drive, OneDrive, Dropbox, S3… qua rclone), mỗi đêm một lần.
# VPS hỏng ổ hoặc bị xoá thì vẫn còn bản sao ở nơi khác. File được mã hoá bằng mật khẩu riêng trước khi gửi đi:
# nơi lưu (Google…) không đọc được dữ liệu khách. Giải mã: node /var/www/nvc/server/nvc-giai-ma.js <file.nvc> <file.db>
#
# Cài một lần (xem server/HUONG-DAN.md, mục "Sao lưu ra ngoài VPS"):
#   1. Cài rclone và tạo nơi lưu tên "gdrive":  rclone config
#   2. Thêm vào /etc/nvc/nvc.env:
#        NVC_RCLONE=gdrive:nvc-sao-luu        (nơi lưu:thư mục)
#        NVC_OFFSITE_PW='mat-khau-rieng-dai'   (từ 8 ký tự, cất kỹ: mất là không mở được file)
#        NVC_OFFSITE_DAYS=30                   (giữ bao nhiêu ngày trên nơi lưu, mặc định 30)
#   3. Chạy thử: bash /var/www/nvc/server/nvc-offsite.sh   (chạy được thì tự cài lịch 3:17 sáng mỗi ngày)
# Kết quả ghi vào /var/lib/nvc/offsite.json (trang quản lý › Tổng quan › Dung lượng máy chủ hiện lần gửi gần nhất)
# và nhật ký hệ thống: journalctl -t nvc-offsite
ENVF=${NVC_ENV:-/etc/nvc/nvc.env}
[ -f "$ENVF" ] && { set -a; . "$ENVF"; set +a; }
APP=${NVC_APP:-/var/www/nvc}
DATA=$(dirname "${NVC_DB:-/var/lib/nvc/nvc.db}")
BAK=${NVC_BACKUP:-$DATA/sao-luu}
KEEP=${NVC_OFFSITE_DAYS:-30}
ST=$DATA/offsite.json
say(){ echo "$1"; logger -t nvc-offsite "$1" 2>/dev/null || true; }
# Ghi kết quả cho máy chủ đọc (ok=true/false, tên file, cỡ, thời điểm, lỗi)
mark(){ printf '{"t":%s,"ok":%s,"to":"%s","f":"%s","b":%s,"err":"%s"}\n' "$(date +%s)000" "$1" "${NVC_RCLONE//\"/}" "$2" "${3:-0}" "${4//\"/}" > "$ST.tmp" && mv "$ST.tmp" "$ST" && chown nvc:nvc "$ST" 2>/dev/null; true; }
fail(){ say "❌ $1"; mark false "${2:-}" 0 "$1"; exit 1; }

[ -n "$NVC_RCLONE" ] || { echo "Chưa cấu hình: thêm NVC_RCLONE=gdrive:nvc-sao-luu vào $ENVF (xem server/HUONG-DAN.md, mục \"Sao lưu ra ngoài VPS\")."; exit 0; }
[ ${#NVC_OFFSITE_PW} -ge 8 ] || fail "Thiếu NVC_OFFSITE_PW (mật khẩu mã hoá, từ 8 ký tự) trong $ENVF"
command -v rclone >/dev/null || fail "Chưa cài rclone. Cài: curl https://rclone.org/install.sh | bash   rồi: rclone config"
F=$(ls -1 "$BAK" 2>/dev/null | grep -E '^nvc-[0-9]{4}-[0-9]{2}-[0-9]{2}\.db$' | sort | tail -1)
[ -n "$F" ] || fail "Không thấy bản sao lưu nào trong $BAK"
TMP=$(mktemp -d) || fail "Không tạo được thư mục tạm"
trap 'rm -rf "$TMP"' EXIT
OUT=$TMP/$F.nvc
NVC_PW="$NVC_OFFSITE_PW" node "$APP/server/nvc-giai-ma.js" --ma-hoa "$BAK/$F" "$OUT" || fail "Mã hoá $F không được" "$F"
SZ=$(stat -c %s "$OUT")
E=$(rclone copyto "$OUT" "${NVC_RCLONE%/}/$F.nvc" --retries 3 2>&1) || fail "Gửi lên $NVC_RCLONE không được: $(echo "$E" | tail -1 | cut -c1-150)" "$F"
# Kiểm tra file đã nằm trên nơi lưu, đúng cỡ
RS=$(rclone size "${NVC_RCLONE%/}/$F.nvc" --json 2>/dev/null | grep -o '"bytes":[0-9]*' | cut -d: -f2)
[ "$RS" = "$SZ" ] || fail "File trên $NVC_RCLONE sai cỡ ($RS so với $SZ)" "$F"
# Xoá bản cũ hơn KEEP ngày trên nơi lưu (chỉ file sao lưu của NVC)
rclone delete "${NVC_RCLONE%/}" --min-age "${KEEP}d" --include 'nvc-*.db.nvc' >/dev/null 2>&1 || true
mark true "$F.nvc" "$SZ" ""
say "✓ Đã gửi $F.nvc ($SZ byte) lên $NVC_RCLONE"
# Lần đầu chạy được: cài lịch chạy mỗi đêm 3:17
if [ -z "$NVC_NO_CRON" ] && [ "$(id -u)" = 0 ] && [ ! -f /etc/cron.d/nvc-offsite ] && [ -d /etc/cron.d ]; then
  echo "17 3 * * * root bash $APP/server/nvc-offsite.sh >/dev/null 2>&1" > /etc/cron.d/nvc-offsite && chmod 644 /etc/cron.d/nvc-offsite && say "✓ Đã cài lịch gửi mỗi đêm 3:17 (/etc/cron.d/nvc-offsite)"
fi
