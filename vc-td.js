// NVC – ô điểm đi (đón tại, lấy hàng tại, xe đang hỏng ở) và chỗ nhận đồ ăn tự có địa chỉ chỗ khách đang đứng. Khách gõ địa chỉ khác thì giữ địa chỉ đó.
// Hỏi quyền vị trí nhiều nhất một lần mỗi lần mở app; khách không cho thì ô để trống như cũ.
(function(){const VC=window.VC;if(!VC||VC.td)return;
if(window.VCEN)Object.assign(VCEN.D,{'Đang lấy vị trí…':'Getting your location…','Đang dùng vị trí hiện tại của bạn.':'Using your current location.'});
let X=null,AU='',AP=null,hoi=0,dang=null;const M=(a,b)=>VC.hav(a,b)/1.35*1000,ngu=t=>new Promise(r=>setTimeout(r,t)); // AU, AP: địa chỉ và toạ độ app đã tự điền
// Chỗ đang đứng → {p, a: địa chỉ, s: sai số mét} hoặc null. Chưa đi quá 30 m thì dùng lại địa chỉ lần trước, khỏi tốn lượt bản đồ
const vt=()=>dang||(dang=lay().catch(()=>null).finally(()=>{dang=null}));
async function lay(){const g=navigator.geolocation;if(!g)return null;let q='prompt';try{q=(await navigator.permissions.query({name:'geolocation'})).state}catch(e){}
  if(q==='denied'||q!=='granted'&&hoi)return null;if(q!=='granted'){hoi=1;await ngu(800);while(document.getElementById('tour'))await ngu(400)}
  const c=await new Promise(r=>g.getCurrentPosition(z=>r(z.coords),()=>r(null),{enableHighAccuracy:true,timeout:12000,maximumAge:5000}));if(!c)return null;
  const p=[+c.latitude.toFixed(5),+c.longitude.toFixed(5)],s=+c.accuracy||0;if(p[0]<8||p[0]>24||p[1]<102||p[1]>118||s>1000)return null;
  const L=VC.load('vc_vt',null);if(L&&L.a&&Array.isArray(L.p)&&M(L.p,p)<30)return {p,a:L.a,s};
  await VC.need('vc-dg.js');const a=await VC.dg.dc(p);if(a)VC.save('vc_vt',{p,a});return {p,a,s}}
// Điền khi ô trống, hoặc ô còn nguyên địa chỉ app tự điền mà khách đã đi quá 100 m. Đang gõ hoặc đang mở khung khác thì thôi
async function dien(){const e=X.$('from'),v=e.value,duoc=()=>e.value===v&&(!v.trim()||v===AU)&&document.activeElement!==e&&(!v.trim()||X.$('sheet').classList.contains('hide'));if(!duoc())return;
  const C='Đang lấy vị trí…',ph=e.placeholder;if(!v.trim()&&ph!==C)e.placeholder=C;const r=await vt();if(e.placeholder===C&&ph!==C)e.placeholder=ph;if(!r||!duoc()||v.trim()&&AP&&M(AP,r.p)<100)return;AU=r.a||`📍 ${r.p[0].toFixed(5)}, ${r.p[1].toFixed(5)}`;AP=r.p;if(r.a)X.pinSet(r.a,r.p);e.value=AU;X.render();
  if(r.s>150)VC.toast('Vị trí máy báo chưa thật chính xác. Xem lại trên bản đồ nhé.',4000)}
// Chạm vào địa chỉ tự điền: chọn sẵn cả dòng, gõ là thay luôn
let moi=0;const chon=e=>{if(moi&&e.value===AU&&document.activeElement===e)e.select()};
VC.td={vt,dien,la:a=>!!AU&&a===AU,init(x){X=x;const e=X.$('from');e.addEventListener('focus',()=>{moi=1;chon(e)});e.addEventListener('click',()=>{chon(e);moi=0});e.addEventListener('input',()=>{moi=0});
  document.addEventListener('click',z=>{if(z.target.closest&&z.target.closest('#svc [data-svc]:not([data-svc=food]),nav [data-v=vBook]'))dien()});document.addEventListener('visibilitychange',()=>{if(!document.hidden)dien()});dien()}}})();
