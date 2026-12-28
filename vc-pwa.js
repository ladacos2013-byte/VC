// NVC – dùng tốt khi mạng yếu (app khách và app tài xế): đăng ký service worker (sw.js), báo khi có phiên bản mới,
// nút cài app lên màn hình chính, thanh báo mất mạng. Không đổi dữ liệu; trang tự lắng nghe sự kiện 'vc-net' và 'vc-install'.
(function(){if(!window.VC||VC.pwa)return;
const css=`.pwab{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(76px + env(safe-area-inset-bottom));z-index:90;width:min(94vw,460px);display:flex;gap:10px;align-items:center;
 background:#0b1024;color:#fff;border-radius:14px;padding:10px 12px;box-shadow:0 10px 30px rgb(0 0 0/.3);font:14px/1.4 system-ui,sans-serif}
.pwab span{flex:1}.pwab button{min-height:40px;border:0;border-radius:10px;padding:0 12px;font:600 14px system-ui,sans-serif;cursor:pointer;background:#2b3354;color:#fff}.pwab button.go{background:#3b9bff;color:#05122b}
.pwab button:focus-visible{outline:3px solid #ffd24d;outline-offset:2px}
.pwan{position:fixed;top:0;left:0;right:0;z-index:95;background:#b45309;color:#fff;text-align:center;font:600 13px/1.3 system-ui,sans-serif;padding:6px 10px calc(6px)}`;
const st=document.createElement('style');st.id='pwaCss';st.textContent=css;document.head.appendChild(st);
// Thanh nổi có nút; id để không hiện trùng
function bar(id,txt,btns){document.getElementById(id)?.remove();const b=document.createElement('div');b.id=id;b.className='pwab';b.setAttribute('role','status');
  b.innerHTML=`<span></span>`;b.firstChild.textContent=txt;for(const [t,fn,go] of btns){const x=document.createElement('button');x.type='button';x.textContent=t;if(go)x.className='go';x.onclick=()=>{b.remove();fn&&fn()};b.appendChild(x)}
  document.body.appendChild(b);return b}
// Phiên bản mới: sw.js mới cài xong thì chờ; người dùng bấm Tải lại mới chuyển sang bản mới (không làm mất thao tác đang dở)
// Trang báo đang rảnh (VC.pwa.ranh trả về địa chỉ mở lại, ví dụ trang theo dõi đơn) thì tự chuyển, khỏi chờ bấm. Thẻ khác đang mở thì không bị tải lại theo.
let upd=null,minh=0,toi='';
const mo=()=>{if(toi)location.replace(toi);else location.reload()},doi=w=>{minh=1;if(w.state==='activated')mo();else w.postMessage({t:'skip'})};
function tuDoi(){const u=upd&&!minh&&VC.pwa&&VC.pwa.ranh&&VC.pwa.ranh();if(u){toi=u;doi(upd)}}
function showUpd(w){upd=w;bar('pwaUpd','Có phiên bản mới của app.',[['Để sau'],['Tải lại',()=>doi(w),1]]);tuDoi();dispatchEvent(new Event('vc-update'))}
if('serviceWorker' in navigator){try{
  navigator.serviceWorker.register('sw.js').then(reg=>{
    const ask=w=>{if(w&&navigator.serviceWorker.controller)showUpd(w)};
    if(reg.waiting)ask(reg.waiting);
    reg.addEventListener('updatefound',()=>{const w=reg.installing;if(w)w.addEventListener('statechange',()=>{if(w.state==='installed')ask(w)})});
    let luc=Date.now();const hoi=()=>{luc=Date.now();reg.update().catch(()=>{})};setInterval(hoi,30*60e3);setInterval(tuDoi,5e3);
    // Khách quay lại app sau hơn 1 phút: dò bản mới ngay
    document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-luc>6e4)hoi()})}).catch(()=>{});
  let re=false;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(re||!upd||!minh)return;re=true;mo()})}catch(e){}}
// Cài app lên màn hình chính: Chrome/Edge/Android có hộp cài; iPhone/iPad hướng dẫn bấm Chia sẻ › Thêm vào MH chính
let defer=null;
const standalone=()=>{try{return matchMedia('(display-mode: standalone)').matches||navigator.standalone===true}catch(e){return false}};
const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)&&!/CriOS|FxiOS/.test(navigator.userAgent);
addEventListener('beforeinstallprompt',e=>{e.preventDefault();defer=e;dispatchEvent(new Event('vc-install'))});
addEventListener('appinstalled',()=>{defer=null;try{localStorage.setItem('vc_installed','1')}catch(e){}dispatchEvent(new Event('vc-install'))});
const install={can:()=>!standalone()&&(!!defer||ios),ios,standalone,
  go:async()=>{if(defer){const d=defer;defer=null;d.prompt();const r=await d.userChoice.catch(()=>({outcome:'dismissed'}));dispatchEvent(new Event('vc-install'));return r.outcome}return ios?'ios':'none'}};
// Mất mạng: thanh trên cùng; trang nghe 'vc-net' để gửi các thao tác đang chờ khi có mạng lại
function net(){const off=navigator.onLine===false,n=document.getElementById('pwaNet');
  if(off&&!n){const b=document.createElement('div');b.id='pwaNet';b.className='pwan';b.setAttribute('role','status');b.textContent='Đang mất mạng. Thao tác vẫn được lưu và tự gửi khi có mạng lại.';document.body.appendChild(b)}
  else if(!off&&n)n.remove();dispatchEvent(new CustomEvent('vc-net',{detail:{off}}))}
addEventListener('online',net);addEventListener('offline',net);
if(document.body)net();else addEventListener('DOMContentLoaded',net);
VC.pwa={bar,install,net,upd:showUpd,online:()=>navigator.onLine!==false};
})();
