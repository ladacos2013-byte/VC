// NVC – "Máy đang đăng nhập" cho khách (c) và tài xế (d), chỉ khi chạy với máy chủ: xem các máy, đăng xuất từng máy hoặc mọi máy khác.
(function(){const VC=window.VC;if(!VC||VC.tb)return;
const esc=VC.esc,on=r=>!!(VC.srv&&VC.srv.on&&VC.srv.has(r)),S={};
const ago=t=>{const m=Math.round((Date.now()-t)/6e4);return m<2?'vừa xong':m<60?m+' phút trước':m<2880?Math.round(m/60)+' giờ trước':Math.round(m/1440)+' ngày trước'};
const row=x=>`<div class="opt" style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 0"><span>${x.dev?esc(x.dev):'Máy chưa rõ tên'}${x.me?' <span class="pill ok">Máy này</span>':''}<small class="mute" style="display:block">Dùng gần nhất: <span>${ago(x.seen)}</span></small></span>${x.me?'':`<button class="btn2" style="width:auto;flex:none;padding-left:14px;padding-right:14px" data-tbx="${esc(x.id)}">Đăng xuất</button>`}</div>`;
const body=r=>{const x=S[r];return !x?'<p class="mute">Đang tải…</p>':x.err?'<p class="mute">Chưa tải được danh sách máy. Kiểm tra mạng rồi mở lại trang này.</p>'
  :x.list.map(row).join('')+(x.list.length>1?'<button class="btn2" data-tbx="all" style="width:100%;margin-top:8px">Đăng xuất khỏi mọi máy khác</button><p class="mute" style="font-size:13px;margin:6px 0 0">Thấy máy lạ thì đăng xuất máy đó và đừng đưa mã đăng nhập cho ai.</p>':'')};
const paint=r=>{const el=document.querySelector(`[data-tb="${r}"]`);if(el)el.innerHTML=body(r)};
async function load(r){const x=await VC.srv.sess({role:r}).catch(()=>({}));if(x.list)S[r]={list:x.list};else if(!S[r])S[r]={err:1};paint(r)}
// Khối HTML để đặt trong trang; tự tải danh sách sau khi trang vẽ xong (tối đa 20 giây một lần)
let at=0;function html(r){if(!on(r))return '';if(Date.now()-at>2e4||!S[r]){at=Date.now();setTimeout(()=>load(r),0)}return `<div data-tb="${r}">${body(r)}</div>`}
const card=r=>on(r)?`<div class="card" id="tbCard"><h2>Máy đang đăng nhập</h2>${html(r)}</div>`:'';
document.addEventListener('click',async e=>{const b=e.target.closest('[data-tbx]');if(!b)return;const r=b.closest('[data-tb]').dataset.tb,all=b.dataset.tbx==='all';
  if(all&&!confirm('Đăng xuất khỏi mọi máy khác? Máy này vẫn giữ đăng nhập.'))return;b.disabled=true;
  const x=await VC.srv.sess({role:r,del:b.dataset.tbx}).catch(()=>({}));VC.toast(x.ok?'Đã đăng xuất máy khác':'Chưa đăng xuất được, thử lại');if(!x.ok){b.disabled=false;return}load(r)});
// Thử thông báo: máy chủ gửi sau 10 giây để kịp tắt màn hình. Chạy không có máy chủ thì báo ngay trên máy
async function thu(r){if(!on(r)){VC.sysNotify(r==='d'?'NVC Tài xế: thử thông báo':'NVC: thử thông báo','Thông báo trên máy đã hoạt động.',r==='d'?'driver.html':'index.html',true);VC.toast('Đã gửi thông báo thử');return}
  const x=await VC.srv.pushTest(r).catch(()=>({}));VC.toast(x.ok?'Tắt màn hình hoặc mở app khác ngay. Máy chủ gửi tin thử sau 10 giây.':x.err==='none'?'Máy chưa đăng ký nhận thông báo. Đóng hẳn app, mở lại rồi thử.':x.err==='wait'?'Bạn thử nhiều lần quá. Chờ 10 phút rồi thử lại.':'Chưa gửi được. Kiểm tra mạng rồi thử lại.',6000)}
if(window.VCEN)Object.assign(VCEN.D,{'Tắt màn hình hoặc mở app khác ngay. Máy chủ gửi tin thử sau 10 giây.':'Turn off your screen or open another app now. The server sends a test in 10 seconds.','Máy chưa đăng ký nhận thông báo. Đóng hẳn app, mở lại rồi thử.':'This device is not registered for notifications. Close the app fully, reopen it and try again.','Bạn thử nhiều lần quá. Chờ 10 phút rồi thử lại.':'Too many tests. Wait 10 minutes and try again.','Chưa gửi được. Kiểm tra mạng rồi thử lại.':'Could not send. Check your connection and try again.'});
VC.tb={html,card,load,thu};
})();
