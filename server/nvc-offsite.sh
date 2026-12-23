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
# Thử khôi phục (tự chạy ngày 1 hằng tháng): bash /var/www/nvc/server/nvc-offsite.sh thu
#   tải bản mới nhất từ nơi lưu về, giải mã, mở thử, đếm đơn/khách/tài xế so với dữ liệu đang chạy, rồi dựng một máy chủ chạy thử trên đó (nvc thu-khoi-phuc <file>). Kết quả: /var/lib/nvc/offsite-test.json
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

# ---- Thử khôi phục: tải về, giải mã, kiểm tra đọc được và đủ dữ liệu
if [ "$1" = thu ]; then
  TS=$DATA/offsite-test.json
  tmark(){ printf '{"t":%s,"ok":%s,"f":"%s","msg":"%s"}\n' "$(date +%s)000" "$1" "$2" "${3//\"/}" > "$TS.tmp" && mv "$TS.tmp" "$TS" && chown nvc:nvc "$TS" 2>/dev/null; true; }
  tfail(){ say "❌ Thử khôi phục: $1"; tmark false "${2:-}" "$1"; exit 1; }
  [ -n "$NVC_RCLONE" ] || { echo "Chưa cấu hình NVC_RCLONE trong $ENVF."; exit 0; }
  [ ${#NVC_OFFSITE_PW} -ge 8 ] || tfail "Thiếu NVC_OFFSITE_PW trong $ENVF"
  command -v rclone >/dev/null || tfail "Chưa cài rclone"
  R=$(rclone lsf "${NVC_RCLONE%/}" --include 'nvc-*.db.nvc' 2>&1) || tfail "Không đọc được $NVC_RCLONE: $(echo "$R" | tail -1 | cut -c1-150)"
  F=$(echo "$R" | grep -E '^nvc-[0-9]{4}-[0-9]{2}-[0-9]{2}\.db\.nvc$' | sort | tail -1)
  [ -n "$F" ] || tfail "Trên $NVC_RCLONE chưa có bản sao lưu nào"
  TMP=$(mktemp -d) || tfail "Không tạo được thư mục tạm"; trap 'rm -rf "$TMP"' EXIT
  rclone copyto "${NVC_RCLONE%/}/$F" "$TMP/$F" --retries 3 >/dev/null 2>&1 || tfail "Không tải được $F về" "$F"
  NVC_PW="$NVC_OFFSITE_PW" node "$APP/server/nvc-giai-ma.js" "$TMP/$F" "$TMP/x.db" >/dev/null 2>&1 || tfail "Giải mã $F không được (sai mật khẩu hoặc file hỏng)" "$F"
  M=$(node --disable-warning=ExperimentalWarning -e '
    const {DatabaseSync}=require("node:sqlite"),[,f,live]=process.argv;
    const cnt=p=>{const d=new DatabaseSync(p,{readOnly:true});const q=d.prepare("PRAGMA quick_check").get();const c={};for(const r of d.prepare("SELECT tbl,COUNT(*) n FROM rec WHERE rec IS NOT NULL GROUP BY tbl").all())c[r.tbl]=r.n;d.close();return {ok:Object.values(q)[0]==="ok",c}};
    const a=cnt(f);let b=null;try{b=cnt(live).c}catch(e){}
    if(!a.ok){console.log("ERR File hỏng (quick_check không đạt)");process.exit(0)}
    const low=b?["orders","users","drivers"].filter(k=>(b[k]||0)>=20&&(a.c[k]||0)<(b[k]||0)*0.8):[];
    const s=["orders","users","drivers"].map(k=>`${{orders:"đơn",users:"khách",drivers:"tài xế"}[k]} ${a.c[k]||0}${b?"/"+(b[k]||0):""}`).join(", ");
    console.log((low.length?"LOW ":"OK ")+s)' "$TMP/x.db" "${NVC_DB:-$DATA/nvc.db}" 2>&1)
  case "$M" in
    OK*) # Dựng một máy chủ chạy thử trên bản tải về: đăng nhập, tải toàn bộ dữ liệu, xem đơn cũ, đọc bảng giá, tính báo cáo
      K=$(node --disable-warning=ExperimentalWarning "$APP/server/nvc-server.js" thu-khoi-phuc "$TMP/x.db" 2>&1) || tfail "$F mở được nhưng dựng thử không được: $(echo "$K" | grep -E '❌|LỖI' | head -2 | tr '\n' ' ' | cut -c1-200)" "$F"
      tmark true "$F" "Mở được, dựng thử được, ${M#OK }"; say "✓ Thử khôi phục $F: mở được, dựng thử được (đăng nhập, tải dữ liệu, báo cáo), ${M#OK }";;
    LOW*) tfail "$F thiếu dữ liệu so với đang chạy: ${M#LOW }" "$F";;
    *) tfail "${M#ERR }" "$F";;
  esac
  exit 0
fi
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
# Lần đầu chạy được: cài lịch gửi mỗi đêm 3:17 và thử khôi phục ngày 1 hằng tháng lúc 4:47 (bản cũ chỉ có lịch gửi thì thêm lịch thử)
CR=/etc/cron.d/nvc-offsite
if [ -z "$NVC_NO_CRON" ] && [ "$(id -u)" = 0 ] && [ -d /etc/cron.d ] && ! grep -qs ' thu' $CR; then
  printf '17 3 * * * root bash %s/server/nvc-offsite.sh >/dev/null 2>&1\n47 4 1 * * root bash %s/server/nvc-offsite.sh thu >/dev/null 2>&1\n' "$APP" "$APP" > $CR && chmod 644 $CR && say "✓ Đã cài lịch: gửi mỗi đêm 3:17, thử khôi phục ngày 1 hằng tháng ($CR)"
fi
