#!/bin/bash
# NVC – tự cập nhật app trên VPS, an toàn: tải bản mới ra chỗ riêng, thử trước, đạt mới thay; chạy lỗi thì tự quay về bản cũ.
# Cài thành /usr/local/bin/nvc-update (nvc sua-lich), cron chạy 5 phút một lần. Chạy tay bằng root:
#   nvc cap-nhat            lấy bản mới ngay (bỏ ghim nếu đang ghim)
#   nvc quay-lai            quay về bản ngay trước đó
#   nvc quay-lai ds         xem các bản đang giữ
#   nvc quay-lai <mã>       quay về đúng bản đó
# Quay lại rồi thì máy không tự lên lại bản vừa bỏ; GitHub có bản mới hơn thì mới cập nhật tiếp.
# Mỗi bản lưu ở /var/lib/nvc-ban/<mã>, giữ 5 bản. Dữ liệu (đơn, khách, tài xế) không bị đụng tới.
APP=${NVC_APP:-/var/www/nvc}
BAN=${NVC_BAN:-/var/lib/nvc-ban}
ENVF=${NVC_ENV:-/etc/nvc/nvc.env}
BIN=${NVC_BIN:-/usr/local/bin}
[ -f "$ENVF" ] && { set -a; . "$ENVF"; set +a; }
DATA=$(dirname "${NVC_DB:-/var/lib/nvc/nvc.db}")
PORT=${NVC_PORT:-8780}
GIU=5
say(){ echo "$1"; command -v logger >/dev/null && logger -t nvc-update "$1" 2>/dev/null; return 0; }
[ -n "$NVC_BAN" ] || [ "$(id -u)" = 0 ] || { echo "Cần chạy bằng root."; exit 1; }
mkdir -p "$BAN" && chmod 755 "$BAN"
exec 9>"$BAN/.khoa"; flock -w 120 9 || { echo "Đang có lần cập nhật khác chạy, thử lại sau."; exit 1; }
REPO=$(cat "$BAN/repo" 2>/dev/null || echo "https://github.com/ladacos2013-byte/VC.git")
cur(){ cat "$BAN/dang-chay" 2>/dev/null; }
# Kết quả lần cập nhật gần nhất cho thẻ Sức khoẻ và nvc kiem-tra: ok=0 thì máy chủ báo chủ
ghi(){ rm -f "$DATA/nvc-update.json.moi"; printf '{"t":%s,"ok":%s,"ban":"%s","loi":"%s","msg":"%s"}\n' "$(date +%s)" "$1" "$(cur)" "$2" "$(printf '%s' "$3" | tr -d '"\\\n' | cut -c1-200)" > "$DATA/nvc-update.json.moi" 2>/dev/null \
  && mv -f "$DATA/nvc-update.json.moi" "$DATA/nvc-update.json" && chmod 644 "$DATA/nvc-update.json"; return 0; }
gio(){ date +%s > "$DATA/nvc-update.t" 2>/dev/null; chmod 644 "$DATA/nvc-update.t" 2>/dev/null; return 0; }
song(){ local i; for i in $(seq 1 "${NVC_CHO:-20}"); do curl -fs --max-time 5 "http://127.0.0.1:$PORT/api/health" >/dev/null 2>&1 && return 0; sleep 1; done; return 1; }

# Lần đầu: cất bản đang chạy để còn quay lại được
dau(){ [ -n "$(cur)" ] && return 0; [ -f "$APP/index.html" ] || return 0
  local m; m=$(git -c safe.directory='*' -C "$APP" rev-parse --short=10 HEAD 2>/dev/null) || m=ban-dau
  echo "$m" > "$BAN/goc" # bản gốc có thể lẫn tệp riêng của máy: không dựa vào nó để xoá tệp
  mkdir -p "$BAN/$m" && (cd "$APP" && tar --exclude=./.git -cf - .) | tar -xf - -C "$BAN/$m" && echo "$m" > "$BAN/dang-chay" && echo "$(date +%s) $m" >> "$BAN/lich-su"; }

# Chép một bản vào chỗ đang chạy. Tệp có ở bản cũ mà bản này không có thì xoá; tệp lạ (không thuộc bản nào) giữ nguyên. sw.js chép cuối
chep(){ local d="$BAN/$1" c; c=$(cur)
  tep(){ (cd "$1" && find . -type f -not -path './.git/*' | LC_ALL=C sort); }
  (cd "$d" && tar --exclude=./.git --exclude=./sw.js -cf - .) | tar -xf - -C "$APP" --no-same-owner || return 1
  [ -f "$d/sw.js" ] && { cp -f "$d/sw.js" "$APP/.sw.moi" && mv -f "$APP/.sw.moi" "$APP/sw.js" || return 1; }
  if [ -n "$c" ] && [ -d "$BAN/$c" ] && [ "$c" != "$(cat "$BAN/goc" 2>/dev/null)" ]; then LC_ALL=C comm -23 <(tep "$BAN/$c") <(tep "$d") | while IFS= read -r f; do rm -f "$APP/$f"; done; fi
  chmod -R a+rX "$APP" 2>/dev/null; echo "$1" > "$APP/.nvc-ban"; echo "$1" > "$BAN/dang-chay"; }

chay_lai(){ [ -f "$ENVF" ] || return 0; command -v systemctl >/dev/null || return 0
  [ -f "$APP/server/nvc.service" ] && [ -z "$NVC_BAN" ] && { cp "$APP/server/nvc.service" /etc/systemd/system/nvc.service && systemctl daemon-reload; }
  systemctl restart nvc; song; }

# Đổi sang bản $1; máy chủ không trả lời thì quay về bản đang chạy trước đó
doi(){ local truoc; truoc=$(cur)
  if chep "$1" && chay_lai; then echo "$(date +%s) $1" >> "$BAN/lich-su"; return 0; fi
  if [ -n "$truoc" ] && [ -d "$BAN/$truoc" ]; then chep "$truoc"; chay_lai || say "✗ Đã quay về bản $truoc nhưng máy chủ vẫn chưa trả lời. Xem: journalctl -u nvc -n 50"; fi
  return 1; }

# Thử một bản trước khi cho chạy. In lý do nếu không đạt
thu(){ local d="$1" f e
  for f in index.html driver.html admin.html track.html sw.js gia-cuoc.json server/nvc-server.js; do [ -s "$d/$f" ] || { echo "thiếu tệp $f"; return 1; }; done
  for f in "$d"/*.js "$d"/server/*.js; do node --check "$f" >/dev/null 2>&1 || { echo "lỗi cú pháp ở $(basename "$f")"; return 1; }; done
  for f in "$d"/server/*.sh; do bash -n "$f" 2>/dev/null || { echo "lỗi cú pháp ở $(basename "$f")"; return 1; }; done
  node -e 'JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"))' "$d/gia-cuoc.json" 2>/dev/null || { echo "gia-cuoc.json hỏng"; return 1; }
  # Chạy thử máy chủ mới trên bản sao dữ liệu (không đụng dữ liệu thật, không gửi thông báo)
  local R=(); [ "$(id -u)" = 0 ] && id nvc >/dev/null 2>&1 && R=(runuser -u nvc --)
  [ -f "${NVC_DB:-/khong-co}" ] || return 0
  e=$("${R[@]}" timeout 120 node --disable-warning=ExperimentalWarning "$d/server/nvc-server.js" tu-kiem 2>&1) || { echo "máy chủ bản mới chạy thử không được: $(echo "$e" | tail -1)"; return 1; }
  return 0; }

don(){ local c; c=$(cur); (cd "$BAN" && ls -1dt */ 2>/dev/null | tr -d / | grep -vx "$c" | grep -v '^\.' | tail -n +$GIU | while IFS= read -r x; do rm -rf "${BAN:?}/$x"; done); }

case "$1" in
quay-lai)
  dau; C=$(cur)
  if [ "$2" = ds ]; then
    echo "Các bản đang giữ:"; (cd "$BAN" && ls -1dt */ 2>/dev/null | tr -d /) | while IFS= read -r x; do V=$(grep -o 'vc-v[0-9]*' "$BAN/$x/sw.js" 2>/dev/null | head -1); echo "  $x  $V$([ "$x" = "$C" ] && echo '  ← đang chạy')"; done
    [ -s "$BAN/ghim" ] && echo "Đang bỏ qua bản $(cat "$BAN/ghim"): có bản mới hơn thì máy tự cập nhật tiếp, hoặc chạy nvc cap-nhat."; exit 0; fi
  M=$2
  if [ -z "$M" ]; then M=$(awk '{print $2}' "$BAN/lich-su" 2>/dev/null | tac | while IFS= read -r x; do [ "$x" != "$C" ] && [ -d "$BAN/$x" ] && { echo "$x"; break; }; done); fi
  case "$M" in ''|*[!A-Za-z0-9-]*) echo "Chưa có bản cũ nào để quay lại. Xem: nvc quay-lai ds"; exit 1;; esac
  [ -d "$BAN/$M" ] || { echo "Không giữ bản $M. Xem: nvc quay-lai ds"; exit 1; }
  [ "$M" = "$C" ] && { echo "Bản $M đang chạy rồi."; exit 0; }
  if doi "$M"; then echo "$C" > "$BAN/ghim"; ghi 1 '' "Đã quay lại bản $M"; say "✓ Đã quay về bản $M. Máy sẽ bỏ qua bản $C, có bản mới hơn thì tự cập nhật."
    echo "Người dùng mở app sẽ thấy báo có phiên bản mới, bấm Tải lại là về bản này."; exit 0
  else say "✗ Bản $M không chạy được, đã giữ bản $C"; exit 1; fi;;
''|cap-nhat) ;;
*) echo "Dùng: nvc cap-nhat · nvc quay-lai · nvc quay-lai ds · nvc quay-lai <mã>"; exit 1;;
esac

# ----- Cập nhật
command -v git >/dev/null || { say "✗ Máy chưa cài git"; exit 1; }
dau
H=$(git ls-remote "$REPO" refs/heads/main 2>/dev/null | cut -c1-10); [ -n "$H" ] || { say "✗ Không hỏi được GitHub, thử lại lần sau"; exit 1; }
C=$(cur)
if [ "$1" = cap-nhat ]; then rm -f "$BAN/ghim" "$BAN/hong"; fi
if [ "$H" = "$C" ]; then rm -f "$BAN/ghim"; gio; [ -t 1 ] && echo "Đang ở bản mới nhất ($H)."; exit 0; fi
if [ "$H" = "$(cat "$BAN/ghim" 2>/dev/null)" ] || [ "$H" = "$(cat "$BAN/hong" 2>/dev/null)" ]; then gio; exit 0; fi # bản đã bỏ, hoặc đã thử và hỏng
T="$BAN/.tai"; rm -rf "$T"
git clone -q --depth 1 --branch main "$REPO" "$T" 2>/dev/null || { rm -rf "$T"; say "✗ Tải bản mới không được, thử lại lần sau"; exit 1; }
H=$(git -C "$T" rev-parse HEAD | cut -c1-10); rm -rf "$T/.git"; chmod -R a+rX "$T"
if ! W=$(thu "$T"); then rm -rf "$T"; echo "$H" > "$BAN/hong"; gio; ghi 0 "$H" "$W"; say "✗ Bản $H chưa đạt ($W). Giữ bản đang chạy $C. Thử lại: nvc cap-nhat"; exit 1; fi
rm -rf "${BAN:?}/$H"; mv "$T" "$BAN/$H"; touch "$BAN/$H"
if ! doi "$H"; then echo "$H" > "$BAN/hong"; gio; ghi 0 "$H" "máy chủ không trả lời sau khi đổi bản, đã tự quay về bản cũ"; say "✗ Bản $H chạy lỗi, đã tự quay về bản $C"; exit 1; fi
rm -f "$BAN/ghim" "$BAN/hong"; gio; ghi 1 '' "Đã lên bản $H"
# Các tệp chạy ngoài thư mục app (thay bằng tệp mới, không ghi đè tệp đang chạy)
install -m 755 "$APP/server/nvc-watch.sh" "$BIN/nvc-watch" 2>/dev/null
[ -f "$APP/server/nvc-cap-nhat.sh" ] && install -m 755 "$APP/server/nvc-cap-nhat.sh" "$BIN/nvc-update"
don; say "✓ Đã lên bản $H"
exit 0
# Dấu cho cai-dat.sh, nvc-lich.sh biết tệp này đã có đủ: restart nvc · nvc-watch · nvc-update.t
