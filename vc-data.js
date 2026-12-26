// NVC – chuẩn bị lên máy chủ thật. Nạp ngay sau vc-core.js ở mọi trang.
// 1) Đồng bộ (VC.sync): bản ghi đổi thì vào hàng đợi (vc_sync_q) rồi gửi máy chủ (giao thức: tests/mock-server.js).
//    Mất mạng thì giữ hàng đợi. Hai nơi cùng sửa: gộp theo từng trường; cùng một trường thì đơn lấy bản có
//    số phiên bản (o.v) lớn hơn, dữ liệu khác lấy bản máy chủ.
// 2) Cất đơn cũ (VC.kho): đơn đã xong hoặc huỷ quá luuTru.catThang tháng được chuyển sang IndexedDB cho bộ nhớ
//    chính nhẹ. Thu nhập, thuế, đối soát, đánh giá, xuất dữ liệu vẫn tính cả đơn đã cất (VC.ordersAll).
(()=>{const VC=window.VC;if(!VC)return;
const {store,EX,stage,doneT}=VC;
const T={orders:['vc_orders','id'],users:['vc_users','ph'],drivers:['vc_drivers','id'],tickets:['vc_tickets','id'],promos:['vc_promos','code']};
const TK=Object.fromEntries(Object.entries(T).map(([t,[k]])=>[k,t]));
const J=JSON.stringify,P=s=>{try{return s==null?null:JSON.parse(s)}catch(e){return null}},rid=(t,k)=>t+'\t'+k;
// Bản ghi của một bảng từ chuỗi đã lưu: Map khoá → chuỗi JSON của bản ghi
const recs=(t,s)=>{const v=P(s),M=new Map(),kf=T[t][1];if(!v)return M;for(const r of Array.isArray(v)?v:Object.values(v))if(r&&r[kf]!=null)M.set(String(r[kf]),J(r));return M};
let A=store.a,quiet=0;
const raw=k=>{try{return A.get(k)}catch(e){return null}},put=(k,v)=>{try{A.set(k,J(v))}catch(e){}};
const rd=(k,d)=>P(raw(k))??d;
const cfg=()=>rd('vc_sync',{}),on=()=>!!cfg().on,Q=()=>rd('vc_sync_q',{}),KN=()=>rd('vc_sync_known',{});
// Đưa một bản ghi vào hàng đợi; prev = bản trước lần sửa đầu tiên chưa gửi (để gộp khi xung đột)
function qPut(q,t,k,rec,prev,kn){const i=rid(t,k),e=q[i];
  if(e){if(rec==null&&e.prev==null&&!(i in (kn||KN())))delete q[i];else{e.rec=rec;e.t=Date.now()}}else q[i]={tbl:t,key:k,rec,prev,t:Date.now()}}
function track(t,old,s){if(old===s)return;const O=recs(t,old),N=recs(t,s),q=Q(),kn=KN();let n=0;
  for(const [k,v] of N){const o=O.get(k);if(o!==v){qPut(q,t,k,P(v),P(o),kn);n++}}
  for(const [k,o] of O)if(!N.has(k)){qPut(q,t,k,null,P(o),kn);n++}
  if(n){put('vc_sync_q',q);soon()}}
// Bọc lớp lưu: ghi bảng cần đồng bộ thì ghi vào hàng đợi (khi đồng bộ đang bật, trừ lúc đang nhận dữ liệu từ máy chủ)
function wrap(a){A=a;return {name:a.name,get:k=>a.get(k),keys:()=>a.keys(),
  set(k,s){const t=TK[k];if(!t||quiet||!on())return a.set(k,s);const old=a.get(k);a.set(k,s);try{track(t,old,s)}catch(e){}},
  del(k){const t=TK[k];if(!t||quiet||!on())return a.del(k);const old=a.get(k);a.del(k);try{track(t,old,null)}catch(e){}}}}
const use0=store.use.bind(store);store.use=x=>use0(wrap(x||{name:'local',get:k=>localStorage.getItem(k),set:(k,s)=>localStorage.setItem(k,s),del:k=>localStorage.removeItem(k),
  keys:()=>{const r=[];for(let i=0;i<localStorage.length;i++)r.push(localStorage.key(i));return r}}));
use0(wrap(store.a));
const quietly=f=>{quiet++;try{return f()}finally{quiet--}};
// Ghi một bản ghi nhận từ máy chủ vào máy này (không đưa lại vào hàng đợi)
function apply(t,k,rec){const [sk,kf]=T[t],cur=rd(sk,t==='users'?{}:[]);
  if(t==='users'){if(rec==null)delete cur[k];else cur[k]=rec}
  else{const i=cur.findIndex(r=>r&&String(r[kf])===k);if(rec==null){if(i>=0)cur.splice(i,1)}else if(i>=0)cur[i]=rec;else cur.unshift(rec)}
  if(t==='orders'&&rec)AR.drop(k);
  quietly(()=>put(sk,cur));try{dispatchEvent(new StorageEvent('storage',{key:sk}))}catch(e){}}
// Tin nhắn, SOS: hai bên cùng thêm khi mất mạng thì giữ đủ, xếp theo giờ
const LIST=['chat','sos'];
function mList(p,l,s){const k=x=>[x&&x.t,x&&(x.f||x.by)||'',x&&x.x||''].join('|'),M=a=>new Map((a||[]).map(x=>[k(x),x])),A=M(p),L=M(l),S=M(s),R=new Map(S);for(const [i,x] of L){if(!S.has(i)){if(!A.has(i))R.set(i,x)}else if(J(x)!==J(S.get(i))&&J(S.get(i))===J(A.get(i)))R.set(i,x)}return [...R.values()].sort((a,b)=>(a&&a.t||0)-(b&&b.t||0))}
// Gộp ba chiều theo trường: prev = bản chung trước khi hai bên sửa (có thể không có)
function merge(t,prev,loc,srv){const out={},why={l:[],s:[],x:[]},pv=prev||{},F=new Set([...Object.keys(loc),...Object.keys(srv)]);
  const lw=t==='orders'&&((loc.v||0)>(srv.v||0)||((loc.v||0)===(srv.v||0)&&(loc.mt||0)>(srv.mt||0)));
  for(const f of F){if(t==='orders'&&(f==='v'||f==='mt'))continue;const l=J(loc[f]),s=J(srv[f]),p=J(pv[f]);
    if(l===s){if(loc[f]!==undefined)out[f]=loc[f]}
    else if(l===p){if(srv[f]!==undefined)out[f]=srv[f];why.s.push(f)}
    else if(s===p){if(loc[f]!==undefined)out[f]=loc[f];why.l.push(f)}
    else if(t==='orders'&&LIST.includes(f)&&Array.isArray(loc[f])&&Array.isArray(srv[f])){out[f]=mList(pv[f],loc[f],srv[f]);(J(out[f])===s?why.s:why.l).push(f)}
    else{why.x.push(f);const w=lw?loc:srv;if(w[f]!==undefined)out[f]=w[f]}}
  if(t==='orders'){const same=!why.l.length&&!(why.x.length&&lw);out.v=same?srv.v:Math.max(loc.v||0,srv.v||0)+1;out.mt=same?srv.mt:Date.now()}
  return {rec:out,local:why.l.length>0||(why.x.length>0&&lw),why,lw}}
const LOGN=50,log=x=>{const L=rd('vc_sync_log',[]);L.unshift({t:Date.now(),...x});put('vc_sync_log',L.slice(0,LOGN))};
const st=x=>put('vc_sync_st',{...rd('vc_sync_st',{}),...x});
// Xử lý một bản máy chủ khi máy này còn bản chưa gửi của cùng bản ghi
function clash(q,kn,s){const i=rid(s.tbl,s.key),e=q[i];kn[i]=s.sv;
  if(!e){apply(s.tbl,s.key,s.rec);return}
  if(e.rec==null||s.rec==null){apply(s.tbl,s.key,s.rec);delete q[i];log({tbl:s.tbl,key:s.key,keep:'server',x:e.rec==null?'local-del':'server-del'});return}
  const m=merge(s.tbl,e.prev,e.rec,s.rec);apply(s.tbl,s.key,m.local?m.rec:s.rec);
  if(m.local){e.rec=m.rec;e.prev=s.rec;e.t=Date.now()}else delete q[i];
  if(m.why.l.length+m.why.s.length+m.why.x.length)log({tbl:s.tbl,key:s.key,keep:m.local?(m.why.s.length?'merge':'local'):(m.why.l.length?'merge':'server'),l:m.why.l,s:m.why.s,x:m.why.x,xw:m.lw?'local':'server'})}
// Ảnh: bản ghi chỉ mang "mã ảnh"; ảnh thật gửi máy chủ một lần (kèm lần đồng bộ), vc_media_up nhớ ảnh máy chủ đã có.
// Ảnh tải từ máy chủ về (vc-srv.js) cũng ghi vào đây. Cứ 20 lần đồng bộ rà lại mọi ảnh trên máy, gửi nốt ảnh cũ chưa lên.
let mRun=0;
async function mediaOut(ch){const M=VC.media;if(!M||!M.ok||!M.keysIn)return null;const up=new Set(rd('vc_media_up',[])),need=new Set();
  for(const c of ch)if(c.rec)M.keysIn(J(c.rec)).forEach(k=>up.has(k)||need.add(k));
  if(!(mRun++%20))try{for(const k of M.used())if(!up.has(k))need.add(k)}catch(e){}
  if(!need.size)return null;await M.ready();const o={};let b=0;
  for(const k of need){const d=M.get(M.PRE+k);if(!d||!/^data:image\//.test(d))continue;if(b&&b+d.length>4e6)break;o[k]=d;b+=d.length}
  return Object.keys(o).length?o:null}
function mediaAck(r,med){const M=VC.media;if(!M||!M.keysIn)return;const up=new Set(rd('vc_media_up',[])),n0=up.size;
  for(const k of r.mok||[])up.add(k);
  if(up.size!==n0)put('vc_media_up',[...up].slice(-20000));if(med&&r.mok&&r.mok.length&&!r.mfull&&Object.keys(med).some(k=>!up.has(k)))soon(2000)}
// Gửi lên máy chủ: thay VC.sync.send để dùng máy chủ khác (Supabase, Firebase…) với cùng dữ liệu vào/ra
async function send(body){const u=String(cfg().url||'').replace(/\/+$/,'');if(!u)throw new Error('no url');
  const r=await fetch(u+'/sync',{method:'POST',headers:{'content-type':'application/json'},body:J(body),cache:'no-store'});if(!r.ok)throw new Error('http '+r.status);return r.json()}
// Chỉ một tab gửi (các tab cùng trình duyệt dùng chung hàng đợi)
const ME=Math.random().toString(36).slice(2);
function lead(){const x=rd('vc_sync_lead',null),n=Date.now();if(x&&x.id!==ME&&n-x.t<12000)return false;put('vc_sync_lead',{id:ME,t:n});return true}
// Tải lại hoặc đóng trang: nhường quyền gửi ngay, trang mới khỏi phải chờ 12 giây mới đẩy được dữ liệu
if(typeof addEventListener==='function')addEventListener('pagehide',()=>{const x=rd('vc_sync_lead',null);if(x&&x.id===ME)try{localStorage.removeItem('vc_sync_lead')}catch(e){}});
let busy=null;
function now_(){if(busy)return busy;busy=run().finally(()=>{busy=null});return busy}
async function run(){if(!on())return {off:true};if(!lead())return {follower:true};
  const c=cfg(),q0=Q(),kn0=KN(),sent={};const ch=Object.entries(q0).map(([i,e])=>{sent[i]=e.t;return {tbl:e.tbl,key:e.key,rec:e.rec,base:kn0[i]||0}});
  st({try:Date.now()});let r;const med=await mediaOut(ch);
  try{r=await sync.send({client:c.client,since:+rd('vc_sync_cur',0)||0,changes:ch,...(med?{media:med}:{})});if(!r||!Array.isArray(r.ok))throw new Error('bad reply')}
  catch(e){const off=typeof navigator!=='undefined'&&navigator.onLine===false;st({err:off||/fetch|network|Failed/i.test(e.message)?'net':'srv',msg:String(e.message).slice(0,120),n:Object.keys(Q()).length});return {err:e.message}}
  const q=Q(),kn=KN();let nc=0;
  for(const a of r.ok){const i=rid(a.tbl,a.key);kn[i]=a.sv;const e=q[i];
    if(a.rec!==undefined&&(!e||e.t===sent[i]))apply(a.tbl,a.key,a.rec); // máy chủ sửa lại vài trường (trường chỉ quản trị được đổi)
    if(!e)continue;
    if(e.t===sent[i])delete q[i];else e.prev=(q0[i]||{}).rec??e.prev} // sửa thêm trong lúc gửi: gửi tiếp lần sau
  // Máy chủ không cho sửa (không phải đơn, hồ sơ của mình, hoặc đơn đã có tài xế khác nhận): bỏ thay đổi, lấy bản máy chủ
  for(const s of r.rejected||[]){const i=rid(s.tbl,s.key);kn[i]=s.sv;delete q[i];apply(s.tbl,s.key,s.rec);log({tbl:s.tbl,key:s.key,keep:'server',x:'denied'})}
  for(const s of r.conflicts||[]){nc++;clash(q,kn,s)}
  for(const s of r.changes||[]){const i=rid(s.tbl,s.key);if((kn[i]||0)>=s.sv)continue;if(q[i]){nc++;clash(q,kn,s)}else{kn[i]=s.sv;apply(s.tbl,s.key,s.rec)}}
  mediaAck(r,med);if(r.cfgT!==undefined)try{dispatchEvent(new CustomEvent('vc-cfgt',{detail:r.cfgT}))}catch(e){} // bảng giá trên máy chủ đổi: vc-srv.js tải lại
  put('vc_sync_q',q);put('vc_sync_known',kn);put('vc_sync_cur',r.cursor||0);
  const n=Object.keys(q).length;st({ok:Date.now(),err:'',msg:'',n,sent:ch.length,got:(r.changes||[]).length,nc});if((n&&nc)||r.more)soon(300);
  return {sent:ch.length,got:(r.changes||[]).length,conflicts:nc,left:n}}
let st0=0;const soon=(ms)=>{clearTimeout(st0);st0=setTimeout(()=>{if(on())now_()},ms||800)};
// Bật: đưa mọi bản ghi máy này lên hàng đợi (máy chủ đã có thì gộp), nhận dữ liệu máy khác
function enable(url,client){const old=cfg(),same=old.url===url;
  put('vc_sync',{on:true,url,client:client||old.client||('c_'+Math.random().toString(36).slice(2,10))});
  if(!same){put('vc_sync_known',{});put('vc_sync_cur',0);put('vc_sync_log',[])}
  const q={},kn=KN();for(const [t,[sk]] of Object.entries(T))for(const [k,v] of recs(t,raw(sk)))if(!(rid(t,k) in kn))q[rid(t,k)]={tbl:t,key:k,rec:P(v),prev:null,t:Date.now()};
  put('vc_sync_q',{...q,...Q()});st({err:'',n:Object.keys(Q()).length});return now_()}
function disable(){put('vc_sync',{...cfg(),on:false});put('vc_sync_q',{});put('vc_sync_known',{});put('vc_sync_cur',0);st({n:0,err:''})}
const status=()=>{const c=cfg(),s=rd('vc_sync_st',{});return {on:!!c.on,url:c.url||'',client:c.client||'',pending:Object.keys(Q()).length,ok:s.ok||0,try:s.try||0,err:s.err||'',msg:s.msg||'',log:rd('vc_sync_log',[])}};
// Nhận một loạt bản ghi máy chủ gửi ngoài lần đồng bộ (ví dụ hồ sơ của mình ngay khi đăng nhập)
function take(L){const q=Q(),kn=KN();for(const s of L||[]){const i=rid(s.tbl,s.key);if((kn[i]||0)>=s.sv)continue;if(q[i])clash(q,kn,s);else{kn[i]=s.sv;apply(s.tbl,s.key,s.rec)}}put('vc_sync_q',q);put('vc_sync_known',kn)}
// Lấy lại từ đầu mọi bản ghi máy này được thấy (sau khi đăng nhập thêm vai trò)
const restart=()=>put('vc_sync_cur',0);
// Xoá dữ liệu đồng bộ trên máy này (đăng xuất trên máy dùng chung); không gửi lệnh xoá lên máy chủ
function wipe(){quietly(()=>{for(const [t,[sk]] of Object.entries(T))put(sk,t==='users'?{}:[])});put('vc_sync_q',{});put('vc_sync_known',{});put('vc_sync_cur',0);AR.clear()}
const mediaUp=ks=>{const up=new Set(rd('vc_media_up',[]));ks.forEach(k=>up.add(k));put('vc_media_up',[...up].slice(-20000))};
const sync={enable,disable,now:now_,status,send,merge,quietly,take,restart,wipe,mediaUp,iv:5000,tables:Object.keys(T)};
try{const tk=()=>setTimeout(()=>{if(on())now_();tk()},sync.iv||5000);tk();
  addEventListener('online',()=>{if(on())now_()});addEventListener('visibilitychange',()=>{if(on()&&!document.hidden)now_()})}catch(e){}

// ===== Cất đơn cũ =====
const MON=30.44*864e5,idb=(()=>{try{return typeof indexedDB!=='undefined'&&!!indexedDB}catch(e){return false}})();let db=null;
const open=()=>db||(db=new Promise((res,rej)=>{const r=indexedDB.open('nvc-arch',1);r.onupgradeneeded=()=>r.result.createObjectStore('o');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}));
const tx=(mode,fn)=>open().then(d=>new Promise((res,rej)=>{const t=d.transaction('o',mode),r=fn(t.objectStore('o'));t.oncomplete=()=>res(r&&r.result);t.onerror=t.onabort=()=>rej(t.error)}));
// Đơn được cất: đã xong hoặc huỷ quá số tháng, không còn việc đang mở (khiếu nại, hoàn phí, kháng cáo, hoá đơn VAT, công nợ chưa thu)
function pick(O,now,months,U){if(!(months>0))return [];const lim=now-months*MON,OPEN=VC.CLAIM_OPEN||[];U=U||{};
  return O.filter(o=>{const s=stage(o);if(s!==4&&s!==-2)return false;const t=s===4?doneT(o):(o.cancel&&o.cancel.t)||o.t;if(!(t<lim))return false;
    if(o.claim&&OPEN.includes(o.claim.st))return false;if((o.pkRf&&o.pkRf.st==='Chờ duyệt')||(o.appeal&&o.appeal.st==='Chờ duyệt'))return false;if(o.vat&&!o.vat.done)return false;
    if(o.pay==='Công nợ doanh nghiệp'&&!o.cancel){const u=U[o.biz||o.uid],d=new Date(o.t),k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');if(!(u&&u.biz&&u.biz.paid&&u.biz.paid[k]))return false}
    return true}).map(o=>o.id)}
const AR={ok:idb,cache:[],pick,
  ready:()=>AR.loaded,
  find:id=>AR.cache.find(o=>o.id===id)||null,
  byUser:uid=>AR.cache.filter(o=>o.uid===uid),
  // Cất các đơn đủ điều kiện: ghi IndexedDB xong mới xoá khỏi bộ nhớ chính
  async run(now,months){if(!idb)return 0;await AR.loaded;now=now||Date.now();months=months??EX.luuTru.catThang;
    const ids=new Set(pick(VC.orders(),now,months,VC.users()));if(!ids.size)return 0;
    const L=VC.orders().filter(o=>ids.has(o.id)).map(o=>({...o,arT:now}));await tx('readwrite',s=>{L.forEach(o=>s.put(o,o.id))});
    quietly(()=>put('vc_orders',VC.orders().filter(o=>!ids.has(o.id))));
    const m=new Map(AR.cache.map(o=>[o.id,o]));L.forEach(o=>m.set(o.id,o));AR.cache=[...m.values()].sort((a,b)=>b.t-a.t);
    try{dispatchEvent(new StorageEvent('storage',{key:'vc_orders'}))}catch(e){}return L.length},
  // Sửa đơn đã cất (ẩn thông tin khi xoá tài khoản, dọn ảnh theo thời hạn): fn trả về đơn mới hoặc null
  map(fn){const ch=[];AR.cache=AR.cache.map(o=>{const r=fn(o);if(!r)return o;ch.push([o,r]);return r});if(!ch.length)return 0;
    if(idb)tx('readwrite',s=>{ch.forEach(([,r])=>s.put(r,r.id))}).catch(()=>{});
    if(on()){const q=Q();ch.forEach(([o,r])=>qPut(q,'orders',r.id,r,o));put('vc_sync_q',q);soon()}return ch.length},
  // Đơn cất rồi lại có ở bộ nhớ chính (nhận từ máy chủ, khôi phục): bỏ khỏi chỗ cất
  drop(id){if(!AR.cache.some(o=>o.id===id))return;AR.cache=AR.cache.filter(o=>o.id!==id);if(idb)tx('readwrite',s=>s.delete(id)).catch(()=>{})},
  async clear(){AR.cache=[];if(idb)await tx('readwrite',s=>s.clear()).catch(()=>{})},
  async restore(L){if(!idb||!Array.isArray(L))return 0;await tx('readwrite',s=>{L.forEach(o=>o&&o.id&&s.put(o,o.id))});const m=new Map(AR.cache.map(o=>[o.id,o]));L.forEach(o=>o&&o.id&&m.set(o.id,o));AR.cache=[...m.values()].sort((a,b)=>b.t-a.t);return L.length}};
AR.loaded=idb?tx('readonly',s=>s.getAll()).then(a=>{const live=new Set(VC.orders().map(o=>o.id));AR.cache=(a||[]).filter(o=>!live.has(o.id)).sort((x,y)=>y.t-x.t);return AR.cache.length}).catch(()=>0):Promise.resolve(0);
if(VC.media&&VC.media.hooks)VC.media.hooks.push({ready:()=>AR.loaded,keys:()=>VC.media.keysIn(J(AR.cache))});
Object.assign(VC,{sync,kho:AR});
})();
