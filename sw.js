// Giúp app mở được cả khi mạng yếu: lưu sẵn các file chính của app.
const CACHE = 'vc-v281';
const FILES = ['./', './index.html', './dv.webp', './pho.webp', './vc-core.js', './vc-gio.js', './vc-thue.js', './vc-thue-tx.js', './en-t.js','./en.js', './en-d.js', './vc-print.js','./vc-map.js','./vc-gv.js','./vc-td.js','./vc-buoc.js','./vc-tour.js', './vc-ops.js', './vc-acc.js', './vc-dx.js', './vc-gh.js', './vc-xt.js', './vc-tt.js', './vc-kn.js', './vc-gi.js', './vc-gap.js', './vc-lx.js', './vc-on.js', './vc-tkh.js', './vc-tkd.js', './vc-home.js', './vc-dw.js', './vc-tx.js', './vc-ch.js', './vc-kh.js', './vc-tk.js', './vc-qh.js', './vc-ks.js', './vc-do.js', './vc-dn.js', './vc-at.js', './vc-gps.js', './vc-dg.js', './vc-dd.js', './vc-ld.js', './vc-nm.js', './vc-cp.js', './vc-lh.js', './vc-vi.js', './vc-gl.js', './vc-thu.js', './vc-tn.js', './vc-moi.js', './vc-shop.js', './vc-kho.js', './vc-de.js', './vc-bg.js', './vc-tb.js', './vc-hl.js','./vc-cfgchk.js', './vc-data.js', './vc-srv.js', './vc-pwa.js', './vc-reg.js', './vc-ring.js', './vc-hs.js', './vc-fv.js', './vc-pk.js', './en-c.js', './en-p.js', './driver.html', './track.html', './manifest.webmanifest', './quan.html', './vc-quan.js', './vc-quan-kt.js', './en-q.js', './vc-quan-don.js','./vc-quan-tien.js', './vc-da-kt.js', './vc-da.js', './en-da.js', './vc-sh.js', './en-sh.js', './vc-ai.js', './vc-ai-viec.js', './vc-noi.js', './vc-chao.js', './manifest-driver.webmanifest', './manifest-quan.webmanifest', './icon-192.png', './icon-512.png', './icon-d-192.png', './apple-touch-icon-d.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
  // Lần đầu cài thì dùng ngay; có bản cũ đang chạy thì chờ người dùng bấm "Tải lại" (vc-pwa.js gửi {t:'skip'})
});
self.addEventListener('message', e => { if (e.data && e.data.t === 'skip') self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
// Ưu tiên bản mới trên mạng; mất mạng thì dùng bản đã lưu.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  // Ảnh quán, ảnh món (/api/anh/<mã>): mã đổi theo nội dung nên ảnh đã tải thì dùng lại, khỏi tải lần nữa
  if (/\/api\/(anh|nen)\//.test(new URL(e.request.url).pathname)) { // nen: ảnh nền bản đồ
    e.respondWith(caches.open(CACHE).then(c => c.match(e.request).then(m => m || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }))));
    return;
  }
  if (new URL(e.request.url).pathname.includes('/api/')) return; // máy chủ NVC: luôn hỏi trực tiếp, không lưu sẵn
  e.respondWith(
    fetch(e.request).then(r => {
      const copy = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request))
  );
});
// Thông báo đẩy từ máy chủ NVC (đơn mới cho tài xế, trạng thái đơn cho khách, hồ sơ mới cho quản trị): hiện cả khi app đóng hoặc màn hình tắt
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: 'NVC', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'NVC', {
    body: d.body || '', icon: d.icon || 'icon-d-192.png', badge: d.icon || 'icon-d-192.png', tag: d.tag || undefined, renotify: !!d.tag,
    requireInteraction: !!d.acts, vibrate: d.vib || [200, 100, 200, 100, 200], actions: d.acts || [],
    data: { url: new URL(d.url || './', self.registration.scope).href, k: d.k }
  }));
});
// Bấm vào thông báo: mở lại trang của app (đơn hàng, chuyến) hoặc mở tab mới
self.addEventListener('notificationclick', e => {
  e.notification.close();
  let url = (e.notification.data && e.notification.data.url) || './';
  // Còn nhận, Bỏ qua: trả lời máy chủ, không mở app. Mất mạng hoặc mã hết hạn thì mở app
  const n = e.notification, k = n.data && n.data.k;
  if (e.action !== 'con' && e.action) url += (url.includes('?') ? '&' : '?') + 'act=' + encodeURIComponent(e.action);
  if (/con|skip/.test(e.action) && k) {
    e.waitUntil(fetch(new URL('api/push', self.registration.scope), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ con: k }) }).then(r => r.json())
      .then(r => { if (!r.ok) throw 0; return r.title && self.registration.showNotification(r.title, { body: r.body, icon: n.icon, badge: n.icon, tag: n.tag, silent: true, data: { url } }); })
      .catch(() => self.clients.openWindow(url)));
    return;
  }
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(L => {
    const w = L.find(c => c.url.split('?')[0] === url.split('?')[0]);
    if (w) return w.focus().then(c => (c && c.navigate && c.url !== url ? c.navigate(url) : c)).catch(() => w);
    return self.clients.openWindow(url);
  }));
});
