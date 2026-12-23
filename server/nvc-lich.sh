#!/bin/bash
# NVC – cài lại các lịch tự chạy (thường mất sau khi cài lại máy) rồi chạy thử ngay một lần. Chạy bằng root:
#   nvc sua-lich        (hoặc lần đầu trên máy cũ: bash /var/www/nvc/server/nvc-lich.sh)
# Lịch cài lại: kiểm tra máy chủ mỗi phút (nvc-watch); gửi sao lưu ra ngoài VPS 3:17 mỗi đêm và thử khôi phục bản ngoài VPS ngày 1 hằng tháng
# (khi đã cấu hình NVC_RCLONE). Thử khôi phục bản trên VPS do máy chủ NVC tự chạy hằng tháng, không cần cron.
# In ra những gì đã cài, rồi thử khôi phục ngay: bản trên VPS (nvc thu-khoi-phuc) và bản ngoài VPS nếu có.
ENVF=${NVC_ENV:-/etc/nvc/nvc.env}
[ -f "$ENVF" ] && { set -a; . "$ENVF"; set +a; }
APP=${NVC_APP:-/var/www/nvc}
CR=${NVC_CRON_DIR:-/etc/cron.d}
WR=${NVC_WRAP:-/usr/local/bin/nvc}
NVC=${NVC_CMD:-$WR}
ok(){ echo "✓ $1"; }
bad(){ echo "✗ $1"; FAIL=1; }
FAIL=0
[ -n "$NVC_CRON_DIR" ] || [ "$(id -u)" = 0 ] || { echo "Cần chạy bằng root: sudo bash $APP/server/nvc-lich.sh"; exit 1; }
[ -d "$CR" ] || { echo "Không thấy thư mục lịch $CR (máy chưa cài cron?)"; exit 1; }

# 1. Lệnh nvc biết "nvc sua-lich" (máy cài từ bản cũ chưa có dòng này)
if [ -f "$WR" ] && ! grep -q 'sua-lich' "$WR"; then
  sed -i "2i [ \"\\\$1\" = sua-lich ] \&\& exec bash $APP/server/nvc-lich.sh \"\\\${@:2}\"" "$WR" && ok "Lệnh nvc đã biết: nvc sua-lich"
fi

if [ -f "$WR" ] && ! grep -q 'quay-lai' "$WR"; then
  U=${NVC_UPD:-/usr/local/bin/nvc-update}; T=$(mktemp)
  { head -1 "$WR"; cat <<EOF
case "\$1" in cap-nhat|quay-lai) grep -qs NVC_BAN $U || { echo "Chạy trước: sudo bash $APP/server/nvc-lich.sh"; exit 1; }; exec bash $U "\$@";; esac
EOF
    tail -n +2 "$WR"; } > "$T" && cat "$T" > "$WR" && ok "Lệnh nvc đã biết: nvc cap-nhat, nvc quay-lai"; rm -f "$T"
fi

# 2. Kiểm tra máy chủ mỗi phút
if [ -f "$APP/server/nvc-watch.sh" ]; then
  [ -n "$NVC_CRON_DIR" ] || install -m 755 "$APP/server/nvc-watch.sh" /usr/local/bin/nvc-watch
  echo '* * * * * root /usr/local/bin/nvc-watch' > "$CR/nvc-watch" && chmod 644 "$CR/nvc-watch" && ok "Lịch kiểm tra máy chủ mỗi phút ($CR/nvc-watch)"
fi

# 3. Sao lưu ra ngoài VPS và thử khôi phục bản ngoài VPS hằng tháng
if [ -n "$NVC_RCLONE" ]; then
  printf '17 3 * * * root bash %s/server/nvc-offsite.sh >/dev/null 2>&1\n47 4 1 * * root bash %s/server/nvc-offsite.sh thu >/dev/null 2>&1\n' "$APP" "$APP" > "$CR/nvc-offsite" && chmod 644 "$CR/nvc-offsite" \
    && ok "Lịch gửi sao lưu ra ngoài VPS 3:17 mỗi đêm, thử khôi phục bản ngoài VPS ngày 1 hằng tháng ($CR/nvc-offsite)"
else echo "· Chưa cấu hình sao lưu ngoài VPS (NVC_RCLONE): bỏ qua lịch gửi ra ngoài"; fi

# 4. Tự cập nhật app: chỉ kiểm tra (lịch này cài khi dựng VPS, không thuộc kho mã)
UPD=${NVC_UPD:-/usr/local/bin/nvc-update}
# Thay bộ cập nhật cũ bằng nvc-cap-nhat.sh: thử bản mới trước khi đổi, lỗi thì tự quay về, có nvc quay-lai. Bản cũ giữ ở nvc-update.cu
BAN=${NVC_BAN:-/var/lib/nvc-ban}
if [ -f "$UPD" ] && [ -f "$APP/server/nvc-cap-nhat.sh" ] && ! grep -q 'NVC_BAN' "$UPD"; then
  R=$(grep -oE 'https://[^ "'"'"']*github\.com/[A-Za-z0-9_-]+/[A-Za-z0-9_-]+' "$UPD" | head -1); R=${NVC_REPO:-${R:-https://github.com/ladacos2013-byte/VC}}
  if command -v git >/dev/null && git ls-remote "${R%.git}.git" refs/heads/main 2>/dev/null | grep -q .; then
    mkdir -p "$BAN" && (umask 077; echo "${R%.git}.git" > "$BAN/repo") && cp -p "$UPD" "$UPD.cu" && install -m 755 "$APP/server/nvc-cap-nhat.sh" "$UPD" \
      && ok "nvc-update bản an toàn: thử bản mới trước khi đổi, lỗi thì giữ bản cũ (bản cập nhật cũ cất ở $UPD.cu)"
  else echo "· Chưa thay nvc-update: máy chưa có git hoặc không đọc được kho mã. Vẫn dùng bộ cập nhật cũ"; fi
fi
if [ -f "$UPD" ] && ! grep -q 'nvc-update.t' "$UPD"; then
  echo "date +%s > ${NVC_DATA:-/var/lib/nvc}/nvc-update.t || true" >> "$UPD" && ok "nvc-update ghi giờ chạy (thẻ Sức khoẻ hệ thống báo khi quá 1 ngày không cập nhật)"
fi
if grep -rqs 'nvc-update' "$CR" /var/spool/cron/crontabs 2>/dev/null; then ok "Có lịch tự cập nhật app (nvc-update)"
else echo "· Không thấy lịch tự cập nhật app (nvc-update): app sẽ không tự lấy bản mới (xem nvc-update trong server/HUONG-DAN.md)"; fi

# 5. Chạy thử ngay
echo; echo "Thử khôi phục ngay:"
if O=$($NVC thu-khoi-phuc 2>&1); then ok "Bản sao lưu trên VPS: khôi phục được"; else bad "Bản sao lưu trên VPS: $(echo "$O" | tail -1)"; fi
if [ -n "$NVC_RCLONE" ]; then
  if O=$(bash "$APP/server/nvc-offsite.sh" thu 2>&1); then ok "Bản sao lưu ngoài VPS: $(echo "$O" | tail -1 | sed 's/^✓ //')"; else bad "Bản sao lưu ngoài VPS: $(echo "$O" | tail -1 | sed 's/^❌ //')"; fi
fi
echo; [ "$FAIL" = 0 ] && echo "Xong: lịch đã cài lại, thử khôi phục đều được. Thẻ Sức khoẻ ở trang quản lý sẽ hết báo đỏ." || echo "Lịch đã cài lại nhưng thử khôi phục có lỗi (xem dòng ✗ ở trên)."
exit $FAIL
