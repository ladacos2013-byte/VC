// NVC – nối app với máy chủ thật (server/nvc-server.js). Nạp ngay sau vc-data.js ở mọi trang.
// Trang mở từ VPS có máy chủ (trả lời api/health) thì tự chuyển sang dữ liệu thật: lần đầu bỏ dữ liệu mẫu trên máy,
// bật đồng bộ với máy chủ, đăng nhập lấy mã OTP từ máy chủ. Trang trên GitHub Pages hoặc máy chưa có máy chủ vẫn là bản chạy thử.
// Mỗi vai trò (c: khách, d: tài xế, a: quản trị) có một thẻ đăng nhập riêng, lưu ở vc_srv.toks; mở nhiều app trên cùng
// trình duyệt thì gửi kèm mọi thẻ, máy chủ cho thấy phần dữ liệu của từng vai trò.
(()=>{const VC=window.VC;if(!VC||!VC.sync)return;
const API=new URL('api/',location.href).href;
const rd=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}};
const wr=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const J=JSON.stringify,mEv=()=>{try{dispatchEvent(new Event('vc-maint'))}catch(e){}};
const cfg=()=>rd('vc_srv',{}),set=x=>wr('vc_srv',{...cfg(),...x}),on=()=>!!cfg().on,toks=()=>cfg().toks||{};
const skip=location.protocol==='file:'||/\.github\.io$/.test(location.hostname)||rd('vc_srv_off',0);
async function call(p,b,ms){const ac=typeof AbortController!=='undefined'?new AbortController():null,t=setTimeout(()=>ac&&ac.abort(),ms||15000);
  try{const r=await fetch(API+p,{method:b?'POST':'GET',headers:b?{'content-type':'application/json'}:{},body:b?JSON.stringify(b):undefined,cache:'no-store',signal:ac&&ac.signal});
    const j=await r.json().catch(()=>({}));return {code:r.status,...j}}
  catch(e){return {code:0,err:'net'}}finally{clearTimeout(t)}}
const SESS={c:VC.K.sess,d:VC.K.dsess};
// Bỏ hết dữ liệu trên máy này (dữ liệu mẫu, hoặc dữ liệu của người vừa đăng xuất); máy chủ không bị xoá gì
function wipe(){VC.sync.wipe();wr('vc_drv_v',999);try{sessionStorage.removeItem('vc_adm_ok');sessionStorage.removeItem('vc_adm_who')}catch(e){}}
// Máy chủ bắt đầu hoặc thôi che số khách với tài khoản này: gửi hết thay đổi đang chờ (chờ lượt đồng bộ đang chạy xong) rồi lấy lại dữ liệu từ đầu, trên máy không còn bản cũ
let mkT=0;function doiMk(m){if(m===(cfg().mk||'')||mkT)return;mkT=setTimeout(async()=>{try{await VC.sync.now()}catch(e){}mkT=0;if(VC.sync.status().pending)return;set({mk:m});if((cfg().mk||'')!==m)return;VC.sync.wipe();localStorage.removeItem('vc_sync_lead');if(m&&VC.ng)VC.ng.xoaSo();location.reload()},400)}
// Lần đầu thấy máy chủ: chuyển máy này sang dữ liệu thật rồi tải lại trang
function first(h){VC.sync.disable();for(const k of Object.values(SESS))localStorage.removeItem(k);wipe();
  set({on:true,otp:h.otp,pk:h.pk,t:Date.now(),toks:{}});VC.sync.enable(API.replace(/\/$/,''));setTimeout(()=>location.reload(),50)}
// Tính năng đang tắt với khách này: h.gr = tính năng đang thử với một nhóm, phải hỏi riêng theo tài khoản
async function tatOf(h){let T={...h.gr,...h.tat};if(h.gr&&toks().c){const r=await call('tat',{toks:{c:toks().c}},6000);if(r.ok)T=r.off}return Object.keys(T).length?T:null}
async function detect(){if(skip)return false;const h=await call('health',null,6000);if(h.code!==200||h.ok!==true)return false;
  if(!on()){first(h);return true}set({otp:h.otp,pk:h.pk,seen:Date.now(),maint:h.maint||null,tat:await tatOf(h),da:h.da||0,chh:h.ch||0,ai:h.ai||0,cl:h.cl||0});mEv();pushSub();return true}
// Thẻ hết hạn hoặc bị thu hồi: đăng xuất vai trò đó trên máy này
function drop(roles){const T={...toks()};let ch=false;for(const r of roles||[])if(T[r]){delete T[r];ch=true;if(SESS[r])localStorage.removeItem(SESS[r])}
  if(!ch)return;set({toks:T});setTimeout(()=>{wipe();location.reload()},0)}
if(on()){
  VC.sync.iv=3000;
  VC.sync.send=async body=>{const r=await call('sync',{...body,v:VC.VERSION||'',toks:toks(),...(document.hidden?{}:{vis:1}),...(toks().a?{recent:60}:{})},30000);if(r.code!==200)throw new Error(r.code?'http '+r.code:'network');if(r.bad&&r.bad.length)drop(r.bad);if(r.lk)VC.toast('Đơn này thuộc tháng đã khoá sổ nên không sửa được tiền.',5000);if(r.bz)VC.toast({lim:'Đơn vượt hạn mức công nợ tháng này nên chưa đặt được.',due:'Công nợ doanh nghiệp đang quá hạn thanh toán nên đơn chưa đặt được.',lock:'Tài khoản đang bị tạm khoá nên đơn chưa đặt được.'}[r.bz]||'Bạn không còn trong tài khoản doanh nghiệp này nên đơn chưa đặt được.',6000);if(toks().a)doiMk(r.mk||'');if(r.maint&&!cfg().maint){set({maint:{t:Date.now()}});mEv()}if(r.tat){set({tat:r.tat});mEv();if(body.changes.some(c=>c.tbl==='orders'&&c.rec&&!c.rec.recur))VC.toast('NVC vừa tạm ngưng dịch vụ này nên đơn chưa được nhận. Bạn chưa bị trừ tiền.',6000)}return r};
  setInterval(async()=>{if(document.hidden)return;const h=await call('health',null,6000);if(h.code!==200)return;const m=h.maint||null,t=await tatOf(h);if(J([m,t,h.da||0,h.ch||0,h.ai||0,h.cl||0])!==J([cfg().maint||null,cfg().tat||null,cfg().da||0,cfg().chh||0,cfg().ai||0,cfg().cl||0])){set({maint:m,tat:t,da:h.da||0,chh:h.ch||0,ai:h.ai||0,cl:h.cl||0});mEv()}},12e4);
  // Ảnh máy khác chụp: gom các mã cần trong 60 ms rồi tải một lần
  if(VC.media){let W=null;VC.media.fetch=k=>new Promise(res=>{if(!W){W=new Map();setTimeout(async()=>{const M=W;W=null;const K=[...M.keys()];
    for(let i=0;i<K.length;i+=40){const ks=K.slice(i,i+40),r=await call('m',{k:ks,toks:toks()},30000),m=r.m||{};ks.forEach(x=>M.get(x).forEach(f=>f(m[x]||null)));if(r.m)VC.sync.mediaUp(Object.keys(m))}},60)}
    (W.get(k)||W.set(k,[]).get(k)).push(res)})}
  if(!VC.sync.status().on)VC.sync.enable(API.replace(/\/$/,''));else setTimeout(()=>VC.sync.now(),0);
}
const ERR={totp:'Nhập mã 6 số trong app xác thực (Google Authenticator…).',totpbad:'Mã 6 số chưa đúng hoặc đã dùng. Chờ mã mới rồi nhập lại.',ip:'Máy này không nằm trong mạng được phép vào trang quản lý. Nhờ chủ thêm IP ở tab Bảo mật.',ph:'Số điện thoại chưa đúng.','not-driver':'Số này chưa đăng ký làm tài xế NVC.',pending:'Hồ sơ tài xế của bạn đang chờ NVC duyệt. NVC sẽ gọi cho bạn.',exists:'Số này đã đăng ký làm tài xế. Bấm Đăng nhập.',form:'Điền đủ họ tên, loại xe và biển số.',off:'NVC tạm ngưng nhận hồ sơ tài xế mới. Bạn thử lại sau.',pics:'Chụp đủ ảnh CCCD 2 mặt, bằng lái và đăng ký xe.',locked:'Tài khoản đang bị khoá. Liên hệ NVC.',
  wait:'Bạn gửi mã nhiều quá. Chờ một lát rồi thử lại.',exp:'Mã đã hết hạn. Bấm Gửi lại mã.',tries:'Nhập sai quá 5 lần. Bấm Gửi lại mã để nhận mã mới.',nopk:'Máy chủ chưa có vân tay của bạn. Đăng nhập bằng mã rồi bật lại ở tab Tôi.',pk:'Không xác thực được vân tay. Thử lại hoặc dùng mã.',phlock:'Số này tạm khoá 1 giờ vì nhập sai mã nhiều lần. Gọi NVC nếu cần.',
  code:'Mã chưa đúng.',pw:'Tên đăng nhập hoặc mật khẩu chưa đúng.',off:'Tài khoản quản trị này đã bị khoá.',net:'Chưa kết nối được máy chủ NVC. Kiểm tra mạng rồi thử lại.',server:'Máy chủ NVC đang lỗi. Thử lại sau ít phút.'};
const msg=r=>r.err==='wait'&&r.wait?`Chờ ${r.wait} giây rồi gửi lại mã.`:r.err==='code'&&r.left!=null?`Mã chưa đúng, còn ${r.left} lần thử.`:r.err==='locked'&&r.min?`Nhập sai quá nhiều lần. Thử lại sau ${r.min} phút.`:ERR[r.err]||ERR.server;
// Gửi mã OTP: trả về {ok, demo (mã hiện trên màn hình khi máy chủ chưa gửi SMS)} hoặc {err, msg}
let SM='';async function otp(ph,role){const r=await call('otp',{ph,role});SM=r.sms||'';return r.ok?{ok:true,demo:r.demo||''}:{err:r.err||'server',msg:msg(r)}}
// Đăng nhập: lưu thẻ, nhận ngay hồ sơ của mình, lấy lại dữ liệu mình được thấy
async function login(b,p){const r=await call(p||'login',{dev:VC.devName(),did:VC.dev(),...b});if(!r.tok)return {err:r.err||'server',msg:msg(r)};
  set({toks:{...toks(),[r.role]:r.tok}});VC.sync.take(r.own);VC.sync.restart();VC.sync.now();pushSub();if(r.role==='c'&&cfg().tat)detect();return {ok:true,id:r.id,ar:r.ar,ts:r.totpSetup,bk:r.bk}}
// Thông báo đẩy cho tài xế: máy chủ báo đơn mới tới điện thoại cả khi app chạy nền hoặc màn hình tắt (cần cho phép thông báo)
const u8=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((s.length+3)%4)),c=>c.charCodeAt(0));
const canPush=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
// Mỗi vai trò đang đăng nhập trên máy (tài xế, khách, quản trị) đăng ký nhận thông báo của mình; trang chưa có service worker thì đăng ký luôn
const pushR=()=>({...(cfg().push&&!cfg().pushR?{d:cfg().push}:{}),...(cfg().pushR||{})});
async function pushSub(){try{const T=toks(),pk=cfg().pk,R=['d','c','a','q'].filter(r=>T[r]);if(!on()||!pk||!R.length||!canPush()||Notification.permission!=='granted')return false;
  const W=navigator.serviceWorker;if(!(await W.getRegistration()))await W.register('sw.js');const reg=await W.ready;let s=await reg.pushManager.getSubscription();
  if(s&&cfg().pk0&&cfg().pk0!==pk){await s.unsubscribe();s=null} // máy chủ đổi khoá: đăng ký lại
  s=s||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:u8(pk)});
  const P={};let ok=false;for(const r of R){const x=await call('push',{toks:{[r]:T[r]},role:r,sub:s.toJSON(),lang:VC.enOn()?'en':'vi'});if(x.ok){P[r]=s.endpoint;ok=true}}
  set({push:null,pushR:P,pk0:pk});return ok}catch(e){return false}}
const verify=(ph,code,role)=>login({ph,code,role});
// Chưa có SMS: máy chủ không trả mã về app, nhân viên NVC xem mã ở trang quản lý rồi nhắn Zalo / gọi đọc mã
const waitTxt=ph=>SM?`Đã gửi mã tới <b>${String(VC.showPh(ph)).replace(/[<>&"]/g,"")}</b> qua tin nhắn SMS. Chưa thấy sau 1 phút thì bấm gửi lại mã.`:`Nhân viên NVC sẽ <b>nhắn Zalo hoặc gọi</b> báo mã cho ${String(VC.showPh(ph)).replace(/[<>&"]/g,"")}. Mã dùng 15 phút, đừng đưa ai.`;
// Quản trị đồng bộ không tải đơn 60 ngày không ai sửa (recent:60). Cần thì tìm (q) hoặc tải hết (all) về máy này
async function old(q,all){let n=0,bf=0,r;do{r=await call('old',{toks:{a:toks().a},q,before:bf,days:60,lim:500},30000);if(!r.list)return {err:r.err||'server'};VC.sync.take(r.list);n+=r.list.length;bf=r.next}while(all&&r.more);return {n,total:r.total,more:r.more}}
// Khách, tài xế ở lại 1 năm: xin trình duyệt đừng tự xoá phiên khi máy đầy (Firefox hỏi quyền nên bỏ qua)
setTimeout(()=>{try{if((toks().c||toks().d)&&!/Firefox/.test(navigator.userAgent))navigator.storage.persist().catch(()=>{})}catch(e){}},6000);
const desk=async()=>{const r=await call('otpdesk',{toks:{a:toks().a}},8000);return r.list||null};
// Gửi hồ sơ đăng ký làm tài xế (kèm mã OTP vai trò 'r'): máy chủ lưu hồ sơ chờ quản trị duyệt
async function apply(b){const r=await call('apply',b);return r.ok?{ok:true,id:r.id}:{err:r.err||'server',msg:msg(r)}}
const admin=(u,pw,totp)=>login({role:'a',u,pw,totp,dev:VC.devName?VC.devName():''});
// Đăng xuất một vai trò: gửi nốt thay đổi, huỷ thẻ trên máy chủ, xoá dữ liệu trên máy này (các vai trò khác lấy lại sau)
async function logout(role){const tok=toks()[role];if(!tok)return;try{await VC.sync.now()}catch(e){}
  {const P=pushR();if(P[role]){call('push',{toks:{[role]:tok},role,off:P[role]},5000);delete P[role];set({push:null,pushR:P})}}
  if(SESS[role])localStorage.removeItem(SESS[role]);const T={...toks()};delete T[role];set({toks:T});call('logout',{tok},5000);wipe();VC.sync.restart();VC.sync.now()}
VC.srv={get mk(){return cfg().mk||''},get on(){return on()},api:API,old,otp,verify,apply,waitTxt,desk,mo:(p,b,ms)=>call(p,b,ms),stor:()=>call('stor',{toks:{a:toks().a}},8000),adm:(p,b)=>call(p,{...b,toks:{a:toks().a}},15000),drv:(p,b)=>call(p,{...b,toks:{d:toks().d}},15000),cu:(p,b)=>call(p,{...b,toks:{c:toks().c}},15000),get da(){return cfg().da||0},get chh(){return cfg().chh||0},get ai(){return cfg().ai||0},get cl(){return cfg().cl||0},tk:k=>({[k]:toks()[k]}),dm:(b,r)=>call('do-an',{...b,toks:{[r]:toks()[r]}},20000),qn:b=>call('quan',{...b,toks:{q:toks().q}},30000),sess:b=>call('msess',{...b,toks:{[b.role]:toks()[b.role]}}),atok:()=>toks().a,regSt:ph=>call('regst',{ph},8000),pk:(p,b)=>call(p,{...b,toks:{d:toks().d}}),pkLogin:(b,p)=>login(b,p||'pklogin'),get maint(){return cfg().maint||null},get tat(){return cfg().tat||{}},admin,logout,detect,pushSub,has:r=>!!toks()[r],get showOtp(){return cfg().otp!=='log'},
  pushTest:async r=>{await pushSub();return call('push',{toks:{[r]:toks()[r]},role:r,thu:1})},get pushOn(){return pushFor('d')},pushFor,canPush};
function pushFor(r){return !!pushR()[r]&&canPush()&&Notification.permission==='granted'}
VC.srv.biet=detect(); // xong khi đã biết có máy chủ hay không
// Bảng giá chủ lưu trên máy chủ: ghép lên gia-cuoc.json (trang nào tải file giá cũng nhận bản đã ghép) và áp lại vào VC.EX mỗi khi cấu hình đổi
{const M=(a,b)=>{const r={...(a||{})};for(const [k,v] of Object.entries(b||{}))r[k]=v&&typeof v==='object'&&!Array.isArray(v)&&r[k]&&typeof r[k]==='object'&&!Array.isArray(r[k])?{...r[k],...v}:v;return r};
 let P0=null,C=null,CT=null,NX=null,me=0;const nx=r=>{const v=r&&r.next||null;if(JSON.stringify(v)!==JSON.stringify(NX)){NX=v;try{dispatchEvent(new Event('vc-cfgsoon'))}catch(e){}}}, // bảng giá hẹn giờ: giờ áp dụng, mức đổi cước
  get=()=>P0||(P0=call('cfg',{},6000).then(r=>{CT=r&&r.t||0;nx(r);return C=r&&r.cfg||null},()=>null));
 const ap=()=>{if(!C||me)return;me=1;try{VC.setEx(C);if(C.chonTaiXe&&VC.setPick)VC.setPick(C.chonTaiXe)}finally{me=0}};
 const F=window.fetch&&window.fetch.bind(window);if(F)window.fetch=(u,o)=>{const s=typeof u==='string'?u:u&&u.url||'';if(!on()||!/(^|\/)gia-cuoc\.json(\?|$)/.test(s)||/[?&]raw=1/.test(s))return F(u,o); // ?raw=1: đúng file trên GitHub, không ghép
   return Promise.all([F(u,o),get()]).then(async([r,c])=>{if(!c||!r.ok)return r;return new Response(J(M(await r.json(),c)),{status:200,headers:{'content-type':'application/json'}})})};
 if(on())get().then(ap);
 // Chủ lưu bảng giá mới: lần đồng bộ sau báo mốc giờ khác → tải lại, áp ngay (không cần mở lại app). Bỏ bảng giá máy chủ → quay về file
 addEventListener('vc-cfgt',e=>{if(CT===null||e.detail===CT)return;const old=CT;CT=e.detail;P0=null;get().then(async c=>{if(c)ap();else{const j=await F('gia-cuoc.json?raw=1',{cache:'no-store'}).then(r=>r.json()).catch(()=>null);if(j){me=1;try{VC.setEx(j);VC.setPick&&VC.setPick(j.chonTaiXe)}finally{me=0}}}
   try{dispatchEvent(new CustomEvent('vc-cfgnew',{detail:{t:CT,old}}))}catch(x){}})});VC.srv.cfgT=()=>CT;VC.srv.cfgNext=()=>NX;
 // Máy chưa đăng nhập không đồng bộ: tự hỏi mốc bảng giá mỗi 5 phút và khi quay lại app
 const chk=()=>on()?call('cfg',{},6000).then(r=>{if(r&&!r.err)nx(r);if(r&&!r.err)dispatchEvent(new CustomEvent('vc-cfgt',{detail:r.t||0}))},()=>{}):Promise.resolve();VC.srv.cfgChk=chk;
 setInterval(chk,3e5);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')chk()});addEventListener('vc-ex',()=>{if(!me)setTimeout(ap,0)});VC.srv.cfgSave=(c,at,pct,until)=>call('cfgset',{cfg:c,...(at?{at,pct}:{}),...(until?{until}:{}),toks:{a:toks().a}},15000);VC.srv.cfgCancel=()=>call('cfgset',{next:null,toks:{a:toks().a}},15000);VC.srv.cfgInfo=()=>call('cfg',{toks:{a:toks().a}},8000);VC.srv.cfgUndo=()=>call('cfgset',{undo:1,toks:{a:toks().a}},15000)}
// Lỗi JavaScript trên máy người dùng: gửi về máy chủ (tối đa 5 lỗi mỗi lần mở trang, không gửi trùng), chủ xem ở thẻ Sức khoẻ hệ thống
{const N=navigator.userAgent||'',UA=((/(Edg|OPR|SamsungBrowser|Firefox|Chrome|Version)\/(\d+)/.exec(N)||[])[0]||'').replace('Version','Safari')+' · '+(/Android/.test(N)?'Android':/iPhone|iPad/.test(N)?'iOS':/Windows/.test(N)?'Windows':/Mac/.test(N)?'Mac':/Linux/.test(N)?'Linux':'khác'),seen=new Set(),pg=location.pathname.split('/').pop()||'index.html',rep=(m,src,ln)=>{if(!on()||seen.size>=5||!m)return;const k=String(m).slice(0,200)+'|'+src;if(seen.has(k))return;seen.add(k);
  call('cerr',{m:String(m).slice(0,300),src:String(src||'').split('?')[0].split('/').pop().slice(0,80),ln:ln|0,pg,v:VC.VERSION||'',ua:UA},8000)};VC.srv.cerr=rep;
 addEventListener('error',e=>rep(e.message,e.filename,e.lineno));addEventListener('unhandledrejection',e=>{const r=e.reason,m=r&&r.stack&&/\/([\w.-]+\.(?:js|html)):(\d+)/.exec(r.stack);rep(r&&r.message||r,m?m[1]:'',m?+m[2]:0)})}
})();
