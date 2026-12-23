#!/bin/bash
# Cài máy chủ NVC lên VPS (Ubuntu). Chạy bằng tài khoản root:   bash /var/www/nvc/server/cai-dat.sh
# Chạy lại nhiều lần không sao: bước nào đã xong thì bỏ qua. Dữ liệu ở /var/lib/nvc, không bị xoá khi app cập nhật.
set -e
APP=/var/www/nvc
DATA=/var/lib/nvc
ENVF=/etc/nvc/nvc.env
ok(){ echo "✓ $1"; }
[ "$(id -u)" = 0 ] || { echo "Cần chạy bằng root."; exit 1; }
[ -f $APP/server/nvc-server.js ] || { echo "Chưa thấy $APP/server/nvc-server.js. Chờ VPS tự cập nhật bản mới (tối đa 5 phút) hoặc chạy: nvc-update"; exit 1; }

# 1. Node.js 22 (bản có sẵn của Ubuntu 24.04 là 18, quá cũ)
need_node(){ command -v node >/dev/null || return 0; node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=13)?1:0)'; }
if need_node; then
  echo "Đang cài Node.js 22…"
  apt-get update -qq && apt-get install -y -qq ca-certificates curl gnupg >/dev/null
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash - >/dev/null
  apt-get install -y -qq nodejs >/dev/null
fi
ok "Node.js $(node -v)"

# 2. Tài khoản riêng cho máy chủ và thư mục dữ liệu
id nvc >/dev/null 2>&1 || useradd --system --home $DATA --shell /usr/sbin/nologin nvc
mkdir -p $DATA/sao-luu /etc/nvc
chown -R nvc:nvc $DATA && chmod 750 $DATA
if [ ! -f $ENVF ]; then
  cat > $ENVF <<EOF
NVC_PORT=8780
NVC_HOST=127.0.0.1
NVC_DB=$DATA/nvc.db
NVC_BACKUP=$DATA/sao-luu
# show: hiện mã OTP trên màn hình (chưa có SMS) · log: chỉ ghi vào nhật ký máy chủ (journalctl -u nvc)
NVC_OTP=log
EOF
fi
ok "Dữ liệu lưu ở $DATA, cấu hình ở $ENVF"

# 3. Lệnh tắt "nvc" để quản trị: nvc quan-tri chu · nvc ds-quan-tri · nvc sao-luu · nvc thu-sao-luu-cu · nvc thu-khoi-phuc · nvc khoi-phuc <file> · nvc bao-tri bat|tat · nvc ngoai-vps · nvc sua-lich · nvc cap-nhat · nvc quay-lai
cat > /usr/local/bin/nvc <<EOF
#!/bin/bash
[ "\$1" = khoi-phuc ] && exec bash $APP/server/nvc-restore.sh "\${@:2}"
[ "\$1" = ngoai-vps ] && exec bash $APP/server/nvc-offsite.sh
case "\$1" in cap-nhat|quay-lai) grep -qs NVC_BAN /usr/local/bin/nvc-update || { echo "Chạy trước: sudo bash $APP/server/nvc-lich.sh"; exit 1; }; exec bash /usr/local/bin/nvc-update "\$@";; esac
[ "\$1" = sua-lich ] && exec bash $APP/server/nvc-lich.sh "\${@:2}"
set -a; . $ENVF; set +a
cd $DATA && exec runuser -u nvc -- /usr/bin/node --disable-warning=ExperimentalWarning $APP/server/nvc-server.js "\$@"
EOF
chmod +x /usr/local/bin/nvc
ok "Lệnh nvc đã sẵn sàng"

# 4. Chạy máy chủ như một dịch vụ: tự bật lại khi lỗi hoặc khởi động lại VPS
cp $APP/server/nvc.service /etc/systemd/system/nvc.service
systemctl daemon-reload
systemctl enable --now nvc >/dev/null 2>&1
systemctl restart nvc
sleep 2
curl -fsS http://127.0.0.1:8780/api/health >/dev/null && ok "Máy chủ NVC đang chạy" || { echo "Máy chủ chưa chạy. Xem lỗi: journalctl -u nvc -n 50"; exit 1; }

# 5. Nginx chuyển /api/ vào máy chủ NVC
SITE=/etc/nginx/sites-available/default
cp $APP/server/nginx-nvc-api.conf /etc/nginx/snippets/nvc-api.conf
if ! grep -q "snippets/nvc-api.conf" $SITE; then
  cp $SITE /etc/nginx/default.truoc-nvc
  sed -i 's#^\(\s*\)root /var/www/nvc;#&\n\1include snippets/nvc-api.conf;#' $SITE
fi
if nginx -t >/dev/null 2>&1; then systemctl reload nginx; ok "Nginx đã nối /api/ vào máy chủ NVC"
else echo "Cấu hình nginx lỗi, trả lại bản cũ."; cp /etc/nginx/default.truoc-nvc $SITE; nginx -t; exit 1; fi

# 5b. Nén JS/CSS/JSON khi gửi (nginx mặc định chỉ nén HTML). Nginx đã tự đặt gzip_types thì để nguyên.
GZ=/etc/nginx/conf.d/nvc-gzip.conf
if [ -f $GZ ]; then cp $APP/server/nginx-nvc-gzip.conf $GZ
elif ! nginx -T 2>/dev/null | grep -Eq '^\s*gzip_types'; then cp $APP/server/nginx-nvc-gzip.conf $GZ; fi
if [ -f $GZ ]; then
  if nginx -t >/dev/null 2>&1; then systemctl reload nginx; ok "Nginx nén JS, CSS, dữ liệu khi gửi"; else rm -f $GZ; nginx -t >/dev/null 2>&1 && systemctl reload nginx; echo "Không bật được nén (cấu hình nginx khác thường), bỏ qua."; fi
else ok "Nginx đã có cài đặt nén riêng, giữ nguyên"; fi

# 6. Mỗi lần app tự cập nhật (nvc-update) thì khởi động lại máy chủ để chạy mã mới
if [ -f /usr/local/bin/nvc-update ] && ! grep -q "restart nvc" /usr/local/bin/nvc-update; then
  echo 'cp /var/www/nvc/server/nvc.service /etc/systemd/system/nvc.service && systemctl daemon-reload && systemctl restart nvc || true' >> /usr/local/bin/nvc-update
fi
ok "Cập nhật tự động sẽ khởi động lại máy chủ NVC"

# 6b. Tự kiểm tra máy chủ mỗi phút: treo thì khởi động lại, báo quản trị
install -m 755 $APP/server/nvc-watch.sh /usr/local/bin/nvc-watch
echo '* * * * * root /usr/local/bin/nvc-watch' > /etc/cron.d/nvc-watch && chmod 644 /etc/cron.d/nvc-watch
if [ -f /usr/local/bin/nvc-update ] && ! grep -q "nvc-watch" /usr/local/bin/nvc-update; then
  echo 'install -m 755 /var/www/nvc/server/nvc-watch.sh /usr/local/bin/nvc-watch || true' >> /usr/local/bin/nvc-update
fi
ok "Tự kiểm tra máy chủ mỗi phút (nhật ký: journalctl -t nvc-watch)"

# 6c. Mỗi lần nvc-update chạy thì ghi giờ: thẻ Sức khoẻ hệ thống báo đỏ khi quá 1 ngày không cập nhật
if [ -f /usr/local/bin/nvc-update ] && ! grep -q "nvc-update.t" /usr/local/bin/nvc-update; then
  echo 'date +%s > /var/lib/nvc/nvc-update.t || true' >> /usr/local/bin/nvc-update
fi

# 7. Tài khoản quản trị đầu tiên
if [ -z "$(nvc ds-quan-tri)" ]; then
  echo; echo "Tạo tài khoản quản trị (tên đăng nhập: chu). Gõ mật khẩu rồi Enter, mật khẩu không hiện trên màn hình."
  nvc quan-tri chu chu
fi
echo
if curl -fsSk --resolve nvc68.com:443:127.0.0.1 https://nvc68.com/api/health >/dev/null 2>&1; then ok "Xong. https://nvc68.com/api/health đã trả lời."
else echo "Máy chủ chạy nhưng https://nvc68.com/api/ chưa vào được. Gửi kết quả lệnh này cho người hỗ trợ: grep -n 'root\|include\|listen' $SITE"; fi
