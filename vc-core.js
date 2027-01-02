// Phần dùng chung cho app khách (index.html), app tài xế (driver.html) và trang quản lý (admin.html).
// Bản chạy thử chưa có máy chủ: mọi dữ liệu nằm trong bộ nhớ trình duyệt (localStorage).
// Vì vậy 3 trang chỉ thấy dữ liệu của nhau khi mở trên CÙNG một trình duyệt, cùng địa chỉ web.
window.VC=(()=>{
const $=id=>document.getElementById(id);
// Ô CSV: chữ bắt đầu bằng = + - @ (Excel hiểu là công thức) thì thêm dấu ' phía trước, chống chèn công thức từ dữ liệu khách nhập
const csvQ=v=>{if(typeof v==='number')return String(v);let s=String(v??'');if(/^[=+\-@\t\r]/.test(s))s="'"+s;return /[",\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const vnd=n=>Math.round(n/1000)*1000;
const fmt=n=>(n<0?'−':'')+(Math.round(Math.abs(n)/fmt.r)*fmt.r).toLocaleString('vi-VN')+' đ';fmt.r=1000; // app tài xế, trang quản lý đặt fmt.r=1 để hiện đúng từng đồng
// Lớp dữ liệu: mọi đọc/ghi đi qua store. Hôm nay là bộ nhớ trình duyệt; khi có máy chủ thật (Supabase, Firebase…)
// chỉ cần VC.store.use({name,get(k),set(k,str),del(k),keys()}) với cùng 4 hàm, các trang không phải sửa.
const LOCAL={name:'local',get:k=>localStorage.getItem(k),set:(k,s)=>localStorage.setItem(k,s),del:k=>localStorage.removeItem(k),
  keys:()=>{const a=[];for(let i=0;i<localStorage.length;i++)a.push(localStorage.key(i));return a}};
// Bản đọc chỉ-để-xem dùng chung trong cùng một lượt chạy (vẽ 500 cuốc không đọc lại kho hàng nghìn lần); ghi kho là bỏ ngay
const RO={},roClr=()=>{for(const k in RO)delete RO[k]},ro=(k,f)=>{if(!(k in RO)){RO[k]=f();queueMicrotask(roClr)}return RO[k]};
const store={a:LOCAL,use(x){roClr();this.a=x||LOCAL;return this},get name(){return this.a.name},
  get(k,d){try{const s=this.a.get(k);return s==null?d:JSON.parse(s)??d}catch(e){return d}},
  set(k,v){roClr();try{this.a.set(k,JSON.stringify(v));return true}catch(e){return false}},
  raw(k){try{return this.a.get(k)}catch(e){return null}},put(k,s){roClr();try{this.a.set(k,s);return true}catch(e){return false}},
  del(k){roClr();try{this.a.del(k)}catch(e){}},keys(){try{return this.a.keys()}catch(e){return []}}};
// ===== Ảnh lưu riêng trong IndexedDB =====
// Bộ nhớ chính của trình duyệt chỉ khoảng 5 MB nên ảnh (ảnh hàng, ảnh lúc lấy/giao, ảnh đại diện, ảnh khiếu nại) được cất
// vào IndexedDB (chứa được nhiều hơn hẳn). Trong dữ liệu đơn chỉ còn "mã ảnh": một ảnh GIF trong suốt 1×1 kèm #m=khoá,
// nên chỗ nào đang vẽ <img src="..."> vẫn chạy; app tự thay bằng ảnh thật ngay khi thẻ ảnh xuất hiện trên trang.
// Trình duyệt không có IndexedDB (hoặc chạy kiểm thử Node) thì ảnh vẫn lưu thẳng như trước.
const M_PRE='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7#m=',M_RE=/data:image\/gif;base64,R0lGODlhAQABAIAAAAAAAP\/\/\/yH5BAEAAAAALAAAAAABAAEAAAIBRAA7#m=([a-z0-9]+)/g;
const mCache=new Map(),idbOk=(()=>{try{return typeof indexedDB!=='undefined'&&!!indexedDB}catch(e){return false}})();let mDb=null;
const mOpen=()=>mDb||(mDb=new Promise((res,rej)=>{const r=indexedDB.open('nvc-media',1);r.onupgradeneeded=()=>r.result.createObjectStore('m');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}));
const mTx=(mode,fn)=>mOpen().then(db=>new Promise((res,rej)=>{const t=db.transaction('m',mode),r=fn(t.objectStore('m'));t.oncomplete=()=>res(r&&r.result);t.onerror=t.onabort=()=>rej(t.error)}));
function mHash(s){let h=0x811c9dc5,g=7;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);h=Math.imul(h^c,16777619);g=Math.imul(g+c,31)|0}return (h>>>0).toString(36)+(g>>>0).toString(36)+s.length.toString(36)}
const isRef=s=>typeof s==='string'&&s.startsWith(M_PRE);
function mPut(d){const k=mHash(d);if(!mCache.has(k)){mCache.set(k,d);mTx('readwrite',s=>s.put(d,k)).catch(()=>{})}return M_PRE+k}
// Thay mọi ảnh lớn (data:image… dài) trong dữ liệu bằng mã ảnh; ảnh nhỏ (biểu tượng) giữ nguyên
function mPack(v){if(!idbOk||v==null||typeof v!=='object')return v;
  if(Array.isArray(v)){for(let i=0;i<v.length;i++){const x=v[i];if(typeof x==='string'){if(x.length>1500&&x.startsWith('data:image/')&&!isRef(x))v[i]=mPut(x)}else if(x&&typeof x==='object')mPack(x)}return v}
  for(const k in v){const x=v[k];if(typeof x==='string'){if(x.length>1500&&x.startsWith('data:image/')&&!isRef(x))v[k]=mPut(x)}else if(x&&typeof x==='object')mPack(x)}return v}
const mLoad=async ref=>{if(!isRef(ref))return ref;const k=ref.slice(M_PRE.length);if(mCache.has(k))return mCache.get(k);
  let v=idbOk?await mTx('readonly',s=>s.get(k)).catch(()=>null):null;
  // Không có trên máy này (ảnh máy khác chụp): tải từ máy chủ nếu có (vc-srv.js gắn media.fetch)
  if(!v&&media.fetch){v=await media.fetch(k).catch(()=>null);if(v&&idbOk)mTx('readwrite',s=>s.put(v,k)).catch(()=>{})}
  if(v)mCache.set(k,v);return v||null};
const mKeysIn=s=>[...String(s||'').matchAll(M_RE)].map(m=>m[1]);
const media={PRE:M_PRE,ok:idbOk,isRef,put:d=>idbOk?mPut(d):d,pack:mPack,load:mLoad,
  get:ref=>isRef(ref)?mCache.get(ref.slice(M_PRE.length))||null:ref,
  // Chuỗi (trang in, file tải về): thay mã ảnh bằng ảnh thật đã nạp
  inline:s=>String(s).replace(M_RE,(m,k)=>mCache.get(k)||m),
  // Nạp sẵn mọi ảnh vào bộ nhớ tạm (gọi trước khi in hay tải file)
  ready:()=>mAll(),
  dump:async keys=>{await mAll();const o={};for(const k of keys||mCache.keys())if(mCache.has(k))o[k]=mCache.get(k);return o},
  restore:async o=>{if(!idbOk||!o)return 0;let n=0;for(const [k,d] of Object.entries(o))if(typeof d==='string'&&d.startsWith('data:image/')){mCache.set(k,d);n++}
    await mTx('readwrite',s=>{for(const [k,d] of Object.entries(o))if(typeof d==='string')s.put(d,k)}).catch(()=>{});return n},
  // Mã ảnh đang được dữ liệu nào đó dùng
  used:()=>{const S=new Set();for(const k of store.keys())mKeysIn(store.raw(k)).forEach(x=>S.add(x));media.hooks.forEach(h=>h.keys().forEach(x=>S.add(x)));return S},
  hooks:[], // nơi khác cũng giữ mã ảnh (đơn đã cất): {ready(): Promise, keys(): [mã]}
  // Xoá ảnh không còn dữ liệu nào dùng (đơn đã dọn ảnh, khách đã xoá)
  gc:async()=>{if(!idbOk)return 0;await Promise.all(media.hooks.map(h=>h.ready()));const U=media.used(),all=await mTx('readonly',s=>s.getAllKeys()).catch(()=>[]),del=(all||[]).filter(k=>!U.has(k));
    if(del.length)await mTx('readwrite',s=>{del.forEach(k=>s.delete(k))}).catch(()=>{});del.forEach(k=>mCache.delete(k));return del.length},
  stats:async()=>{if(!idbOk)return {n:0,b:0};await mAll();let b=0;for(const v of mCache.values())b+=v.length;return {n:mCache.size,b}},
  keysIn:mKeysIn};
async function mAll(){if(!idbOk)return 0;const r=await mTx('readonly',s=>{const a=s.getAllKeys(),b=s.getAll();return {get result(){return [a.result||[],b.result||[]]}}}).catch(()=>[[],[]]);
  r[0].forEach((k,i)=>mCache.set(k,r[1][i]));return mCache.size}
// Thẻ ảnh mang mã ảnh: thay bằng ảnh thật (từ bộ nhớ tạm, hoặc đọc IndexedDB)
function mFix(img){const s=img.getAttribute('src');if(!isRef(s))return;const v=media.get(s);if(v){img.setAttribute('src',v);return}
  mLoad(s).then(d=>{if(d&&img.getAttribute('src')===s)img.setAttribute('src',d)})}
if(idbOk&&typeof MutationObserver!=='undefined'&&typeof document!=='undefined'&&document.documentElement){
  new MutationObserver(R=>{for(const r of R){if(r.type==='attributes'){if(r.target.tagName==='IMG')mFix(r.target);continue}
    for(const n of r.addedNodes){if(n.nodeType!==1)continue;if(n.tagName==='IMG')mFix(n);else if(n.querySelectorAll)n.querySelectorAll('img[src^="data:image/gif"]').forEach(mFix)}}})
   .observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['src']});
  mAll()}
const load=(k,d)=>store.get(k,d);
// Đơn, khách, yêu cầu hỗ trợ: cất ảnh lớn sang IndexedDB trước khi lưu
const MEDIA_K=['vc_orders','vc_users','vc_tickets'];
const save=(k,v)=>store.set(k,MEDIA_K.includes(k)?mPack(v):v);
const K={orders:'vc_orders',users:'vc_users',sess:'vc_session',promos:'vc_promos',drivers:'vc_drivers',tickets:'vc_tickets',set:'vc_settings',seen:'vc_seen',dev:'vc_dev',dsess:'vc_driver_session'};
const FEE=0.2; // NVC hưởng 20% tiền khách trả; tài xế nhận phần còn lại sau VAT, và 100% tiền bo
// o.vt: % VAT nằm trong giá, ghi lúc đặt. Đơn đặt trước bản 2.99.0 không có o.vt: tài xế 80%, làm tròn nghìn như cũ
// o.thue: tài xế thuê xe NVC68 (vc-thue.js), hưởng 100% sau VAT, trả tiền thuê mỗi ngày
const vatIn=(o,x)=>o.vt?Math.round(x*o.vt/(100+o.vt)):0,chia=(o,x,c=FEE)=>(o.thue&&(c=0),o.vt?x-vatIn(o,x)-Math.round(x*c):vnd(x*(1-c)));
const VERSION='2.118.1';

// Trạng thái đơn
const STEPS=['Đang tìm tài xế','Tài xế đang đến lấy hàng','Đã lấy hàng','Đang giao','Giao thành công'];
const SIM=4000; // chế độ tài xế mô phỏng: mỗi bước 4 giây
// -2 đã huỷ · -1 đã hẹn, chưa tới giờ · 0..4 theo STEPS
function stage(o){
  if(o.cancel)return -2;
  if(o.manual){const s=o.s||0;return s===0&&o.at&&Date.now()<o.at?-1:s}
  const s0=o.at||o.t;if(Date.now()<s0)return -1;return Math.min(4,Math.floor((Date.now()-s0)/SIM));
}
const pad=n=>String(n).padStart(2,'0');
const when=t=>{const d=new Date(t);return `${pad(d.getHours())}:${pad(d.getMinutes())} ngày ${pad(d.getDate())}/${pad(d.getMonth()+1)}`};
const day=t=>{const d=new Date(t);return `${pad(d.getDate())}/${pad(d.getMonth()+1)}/${d.getFullYear()}`};
// Đơn hẹn giờ: còn bao nhiêu phút tới giờ hẹn lấy (âm = đã quá giờ hẹn); null nếu không hẹn
const atLeft=o=>o.at?Math.round((o.at-Date.now())/60000):null;
const AT_SOON=30; // nhắc trước giờ hẹn lấy (phút)
// Tài xế nhận đơn hẹn trước giờ: chưa phải "đang đến lấy hàng"
const pickName=o=>{const m=atLeft(o),r=isRide(o);return m==null||m<=0?(isTow(o)?TSTEPS:r?RSTEPS:STEPS)[1]:m<=AT_SOON?`Tài xế sắp đến ${r?'đón':'lấy hàng'} (hẹn ${when(o.at).slice(0,5)})`:`Tài xế đã nhận · hẹn ${r?'đón':'lấy'} lúc ${dueTxt(o.at)}`};
// Dịch vụ đi xe (chở người): cùng 5 bước nhưng tên khác. o.kind = 'ride'
const RSTEPS=['Đang tìm tài xế','Tài xế đang đến đón','Đã đón khách','Đang trên đường đi','Đã đến nơi'];
const isRide=o=>o&&o.kind==='ride';
// Cứu hộ ô tô (o.tow): chạy theo luồng đi xe, khách đi cùng xe cứu hộ về gara, chỉ đổi tên bước
const TSTEPS=['Đang tìm xe cứu hộ','Xe cứu hộ đang đến','Đang đưa xe lên sàn','Đang chở xe về gara','Đã giao xe tại gara'];
const isTow=o=>!!(o&&o.tow);
// Đặt lịch xe đi về có chờ (o.cho = {n: số ngày xe chờ, g: tiền chờ mỗi ngày}): xe đi cùng khách tới khi đưa về, chuyến kết thúc lúc về tới nơi
const CSTEPS=['Đang tìm tài xế','Tài xế đang đến đón','Đã đón khách','Đang đi, xe chờ rồi đưa về','Đã đưa về, xong chuyến'];
// Đơn món ăn (o.fd, quy tắc ở vc-da-kt.js): o.total là phí giao, tiền món ở o.fd.tien, khách trả cả hai
const FSTEPS=['Đang tìm tài xế','Tài xế đang đến quán','Tài xế đã lấy món','Đang giao món','Đã giao món'],due=o=>(o.total||0)+(o.fd&&!o.fd.tr?o.fd.tien:0); // fd.tr: khách đã trả tiền hàng thẳng cho cửa hàng, tài xế chỉ thu phí giao
const MSTEPS=['Đang tìm tài xế','Tài xế đang đến cửa hàng','Tài xế đã lấy hàng','Đang giao hàng','Đã giao hàng'],fst=o=>o.fd.ch?MSTEPS:FSTEPS;
const stepsOf=o=>o.fd?fst(o):isTow(o)?TSTEPS:isRide(o)?(o.cho?CSTEPS:RSTEPS):STEPS;
const choVe=o=>o&&o.cho?(o.at||o.t)+o.cho.n*864e5:0,choTxt=o=>o&&o.cho?`Đi về, xe chờ ${o.cho.n} ngày · về ngày ${day(choVe(o)).slice(0,5)}`:'';
// Chuyến chở người (đi xe, cứu hộ có khách đi cùng): mỗi khách chỉ 1 chuyến chưa xong (kể cả chuyến hẹn giờ);
// tài xế đang chạy chuyến (từ lúc nhận tới khi kết thúc) thì không nhận thêm cuốc nào. Chuyến hẹn còn xa (quá AT_SOON phút) chưa tính là đang chạy.
const rideOpen=o=>isRide(o)&&!o.cancel&&stage(o)<4;
const custRide=(uid,list)=>uid?(list||orders()).find(o=>o.uid===uid&&rideOpen(o))||null:null;
const drvBusy=(id,list)=>(list||orders()).find(o=>{if(o.dId!==id||!isRide(o)||o.cancel)return false;const s=stage(o),m=atLeft(o);return (s>=2&&s<4)||(s===1&&(m==null||m<=AT_SOON))})||null;
// Tài xế đã bấm "Đã đến điểm đón" hoặc khách đã lên xe (nhập mã lên xe): không trả chuyến được nữa
const noDrop=o=>isRide(o)&&(!!o.arr||stage(o)>=2);
// Xe chở khách: xm (xe máy) do tài xế xe máy giao hàng chạy luôn; ô tô và xe khách có tài xế riêng
const RIDE_VEH=['xm','c4','c5','c7','c16','c29'];
const VEHN={bike:'Xe máy',van:'Xe van',t1:'Xe tải 1 tấn',t2:'Xe tải 2 tấn',xm:'Xe máy',c4:'Ô tô 4 chỗ',c5:'Ô tô 5 chỗ',c7:'Ô tô 7 chỗ',c16:'Xe 16 chỗ',c29:'Xe 29 chỗ',tow:'Xe cứu hộ sàn trượt'};
const canTake=(d,o)=>o.vid===d.veh||(o.vid==='xm'&&d.veh==='bike');
const stepName=(o,i)=>o.fd&&!o.ret?(i===0&&!o.dId?o.fd.st==='cho'?o.fd.ch?'Chờ cửa hàng nhận đơn':'Chờ quán nhận đơn':!(o.paid||o.fd.tm)?o.fd.ch?'Cửa hàng đã nhận, chờ chuyển khoản':'Quán đã nhận, chờ chuyển khoản':FSTEPS[0]:fst(o)[i]):isRide(o)?(i===1&&o.at?pickName(o):stepsOf(o)[i]):o.pool&&i===0?'Đang ghép với đơn cùng hướng':i===1&&o.at?pickName(o):o.ret&&i===3?'Đang hoàn hàng về người gửi':o.ret&&i===4?(o.ret.part?'Giao xong, đã hoàn hàng điểm không nhận':'Đã hoàn hàng cho người gửi'):STEPS[i];
// Hoàn hàng: người nhận không nhận → tài xế mang hàng về, người gửi trả cước chiều về (o.ret.fee) bằng tiền mặt cho tài xế.
// Đơn 'Người nhận trả' bị hoàn: người gửi trả luôn cước chiều đi. Thu hộ: người gửi trả lại tài xế số tiền đã ứng.
const retFeeOf=o=>o.retFee??vnd(((o.lines&&o.lines[0]&&o.lines[0][1])||o.total));
// Đơn nhiều điểm: o.okd[k] = điểm k đã nhận, o.nok[k] = {why,t} điểm k không nhận. Có điểm không nhận thì cuối chuyến
// tài xế mang các gói đó về: o.ret = {..., part: true nếu có điểm đã nhận, drops: [các điểm không nhận]}.
const delivered=o=>stage(o)===4&&(!o.ret||!!o.ret.part); // giao thành công (đơn hoàn cả đơn không tính, hoàn một phần vẫn tính)
// Người gửi trả lại tài xế tiền thu hộ đã ứng khi điểm thu hộ (điểm giao 1) không nhận hàng
const codBack=o=>!!(o.cod&&o.ret&&(!o.ret.part||(o.nok&&o.nok[0])));
const label=(o,k)=>{const s=stage(o);return k&&s===1&&o.arr?(isTow(o)?'Xe cứu hộ đã đến':isRide(o)?'Tài xế đã đến, mời bạn ra xe':o.fd?o.fd.ch?'Tài xế đã đến cửa hàng':'Tài xế đã đến quán':'Tài xế đã đến điểm lấy hàng'):s===-2?'Đã huỷ':s<0?(isRide(o)?'Đã đặt lịch đón lúc ':'Đã hẹn lấy lúc ')+when(o.at):stepName(o,s)};

// Đổi tên thương hiệu VC → NVC: dữ liệu cũ lưu "Ví VC" được đổi một lần sang "Ví NVC"
try{for(const k of [K.orders,K.users]){const v=localStorage.getItem(k);if(v&&v.includes('Ví VC'))localStorage.setItem(k,v.split('Ví VC').join('Ví NVC'))}}catch(e){}
// Đơn hàng: luôn đọc lại trước khi ghi để không đè thay đổi của trang khác (app tài xế, admin)
const orders=()=>load(K.orders,[]);
// Đơn đang dùng + đơn cũ đã cất (VC.kho, vc-data.js): cho thu nhập, đối soát, đánh giá, công nợ cần cả lịch sử
const hist=()=>{const a=orders(),x=window.VC&&VC.kho&&VC.kho.cache;return x&&x.length?a.concat(x):a};
// Mỗi đơn có số phiên bản o.v và thời điểm sửa o.mt. Trang đang giữ bản cũ (o.v nhỏ hơn bản đã lưu, vì tab hoặc
// trang khác vừa sửa) thì không đè: giữ bản mới hơn và báo sự kiện 'vc-stale'. Đơn chưa có o.v (đơn mới, dữ liệu
// nhập) ghi như cũ. Đây là cách máy chủ thật sẽ làm (so phiên bản trước khi ghi).
function saveOrders(a){const cur=load(K.orders,[]),M=new Map(cur.map(o=>[o.id,o])),now=Date.now(),stale=[];
  const T=window.VC&&VC.thue;a=a.map(o=>{const c=M.get(o.id);if(T&&(o.dId||c&&c.dId)&&!(c&&o.v<c.v))T.luu(o,c);if(!c){if(o.v==null){o.v=1;o.mt=now;if(o.vt==null&&!o.dId&&!o.s&&EX.chiaTien.vatPhanTram>0)o.vt=EX.chiaTien.vatPhanTram}return o}
    if(o.v!=null&&c.v!=null&&o.v<c.v){stale.push(o.id);return c}
    if(o.v==null||JSON.stringify(o)!==JSON.stringify(c)){o.v=Math.max(o.v||0,c.v||0)+1;o.mt=now}return o});
  if(stale.length)try{dispatchEvent(new CustomEvent('vc-stale',{detail:{ids:stale}}));toast(stale.length>1?`${stale.length} đơn vừa được sửa ở nơi khác: đã giữ bản mới nhất, thử lại thao tác`:`Đơn ${stale[0]} vừa được sửa ở nơi khác: đã giữ bản mới nhất, thử lại thao tác`,4000)}catch(e){}
  if(save(K.orders,a))return true;a.slice(5).forEach(o=>{delete o.pics;delete o.pp;delete o.dp});return save(K.orders,a)}
function updOrder(id,fn){const a=orders(),o=a.find(x=>x.id===id);if(o)fn(o);saveOrders(a);return a}

// Người dùng (khách hàng), lưu theo số điện thoại
const users=()=>load(K.users,{});
function updUser(ph,fn){const a=users();if(!a[ph])return null;fn(a[ph]);save(K.users,a);return a[ph]}
function putUser(u){const a=users();a[u.ph]=u;save(K.users,a)}
function delUser(ph){const a=users();delete a[ph];save(K.users,a)}

// Tài xế mẫu
const DRV0=[
  {id:'D1',n:'Minh',ph:'0901000001',plate:'59-X1 234.56',veh:'bike',on:true,lock:false,yr:2016},
  {id:'D2',n:'Hùng',ph:'0901000002',plate:'51-H2 118.09',veh:'van',on:true,lock:false,yr:2012},
  {id:'D3',n:'Lan',ph:'0901000003',plate:'59-T3 667.21',veh:'t1',on:true,lock:false,yr:2018},
  {id:'D4',n:'Tuấn',ph:'0901000004',plate:'51-D4 902.33',veh:'t2',on:true,lock:false,yr:2009},
  {id:'D5',n:'Quang',ph:'0901000005',plate:'51K-205.18',veh:'c4',on:true,lock:false,yr:2014},
  {id:'D6',n:'Hải',ph:'0901000006',plate:'51K-377.42',veh:'c5',on:true,lock:false,yr:2019},
  {id:'D7',n:'Sơn',ph:'0901000007',plate:'51B-162.09',veh:'c16',on:true,lock:false,yr:2010},
  {id:'D8',n:'Bình',ph:'0901000008',plate:'51B-290.65',veh:'c29',on:true,lock:false,yr:2006},
  {id:'D9',n:'Phúc',ph:'0901000009',plate:'51K-718.36',veh:'c7',on:true,lock:false,yr:2013},
  {id:'D10',n:'Khoa',ph:'0901000010',plate:'51K-450.27',veh:'c4',on:true,lock:false,yr:2008},
  {id:'D11',n:'Thảo',ph:'0901000011',plate:'51K-833.60',veh:'c7',on:true,lock:false,yr:2017},
  {id:'D12',n:'Đức',ph:'0901000012',plate:'51-H5 274.18',veh:'van',on:true,lock:false,yr:2011},
  {id:'D13',n:'Nam',ph:'0901000013',plate:'59-T6 391.05',veh:'t1',on:true,lock:false,yr:2007},
  {id:'D14',n:'Vy',ph:'0901000014',plate:'59-X2 516.73',veh:'bike',on:true,lock:false,yr:2020},
  {id:'D15',n:'Trung',ph:'0901000015',plate:'51C-688.19',veh:'tow',on:true,lock:false,yr:2010}];
const DRV_V=5; // lần 2: thêm tài xế mẫu chở khách; lần 3: thêm tài xế xe 7 chỗ; lần 4: năm bắt đầu lái xe (yr) + tài xế mẫu thứ hai cho các loại xe hay chạy xa
function drivers(){const d=load(K.drivers,null);
  if(!d){save(K.drivers,DRV0);save('vc_drv_v',DRV_V);return structuredClone(DRV0)}
  if(load('vc_drv_v',1)<DRV_V){DRV0.forEach(x=>{const y=d.find(y=>y.id===x.id);if(!y){if(!d.some(z=>z.ph===x.ph))d.push(structuredClone(x))}else if(!y.yr&&y.ph===x.ph)y.yr=x.yr});save(K.drivers,d);save('vc_drv_v',DRV_V)}
  return d}
const saveDrivers=a=>save(K.drivers,a);
function drvStats(id,list){
  const mine=(list||hist()).filter(o=>o.drv&&o.drv[3]===id&&stage(o)===4),r=mine.filter(o=>o.rate&&!rateRemoved(o));
  return {trips:mine.length,rate:r.length?Math.round(r.reduce((s,o)=>s+o.rate.star,0)/r.length*10)/10:5,
    earn:mine.reduce((s,o)=>s+earn(o),0)};
}
const rateRemoved=o=>!!(o.appeal&&o.appeal.st==='Đã gỡ'); // đánh giá bị gỡ sau khi tài xế kháng cáo thành công
// ---- Khách chọn tài xế cho chuyến xa (từ PICK_KM km), cả chở hàng và chở người
// Hồ sơ: điểm trung bình, số lần 5★, số năm lái xe (d.yr = năm bắt đầu lái), số chuyến đã chạy, số lần khách khen nhiệt tình/thân thiện.
// Đơn có o.want = id tài xế: chỉ tài xế đó thấy đơn trong PICK_MIN phút đầu; quá giờ hoặc tài xế bấm không nhận (o.wantNo) thì mở cho mọi tài xế cùng loại xe.
const PICK_KM=50,PICK_MIN=15,WARM=/nhiệt tình|thân thiện/i;
function drvProfile(d,list){const L=list||hist(),done=L.filter(o=>o.drv&&o.drv[3]===d.id&&stage(o)===4),R=done.filter(o=>o.rate&&!rateRemoved(o));
  const nrev=R.length,rate=nrev?Math.round(R.reduce((s,o)=>s+o.rate.star,0)/nrev*10)/10:0,five=R.filter(o=>o.rate.star===5).length,
    warm=R.filter(o=>(o.rate.tags||[]).some(t=>WARM.test(t))||WARM.test(o.rate.msg||'')).length,
    far=done.filter(o=>(o.km||0)>=PK.tuKm).length,exp=d.yr?Math.max(0,new Date().getFullYear()-d.yr):0,
    tags={};R.forEach(o=>(o.rate.tags||[]).forEach(t=>tags[t]=(tags[t]||0)+1));
  // Điểm phù hợp: điểm sao có hiệu chỉnh theo số đánh giá (ít đánh giá thì kéo về 4,5) + kinh nghiệm + nhiệt tình
  const bay=(rate*nrev+4.5*5)/(nrev+5),score=Math.round((bay*20+Math.min(exp,20)*1.5+Math.min(done.length,300)/15+(nrev?warm/nrev*10:0)+Math.min(far,30)/3)*10)/10;
  return {d,trips:done.length,far,nrev,rate,five,warm,exp,score,top:Object.entries(tags).sort((a,b)=>b[1]-a[1]).slice(0,3)}}
const PICK_SORT={fit:['Phù hợp nhất',(a,b)=>b.score-a.score],five:['Nhiều 5★',(a,b)=>b.five-a.five||b.rate-a.rate],exp:['Kinh nghiệm',(a,b)=>b.exp-a.exp||b.trips-a.trips],warm:['Nhiệt tình',(a,b)=>b.warm-a.warm||b.rate-a.rate]};
function pickList(vid,sort,list){const L=list||hist(),B=blkOf(load(K.sess,null));return drivers().filter(d=>!d.lock&&!d.pkOff&&!docBlocked(d)&&!qLocked(d)&&!B.includes(d.id)&&canTake(d,{vid})).map(d=>drvProfile(d,L)).sort((a,b)=>(b.d.on-a.d.on)||(PICK_SORT[sort]||PICK_SORT.fit)[1](a,b))}
// Cấu hình (gia-cuoc.json › chonTaiXe): phi, tuKm, giuPhut (phút giữ đơn), mocSao + mocDanhGia (mốc huy hiệu "Đánh giá cao"),
// hoaHongPhanTram (% NVC giữ trên phí chọn tài xế). Trang nào tải gia-cuoc.json thì gọi setPick; lõi cũng tự tải một lần.
// quenSoChuyen + quenGiam: khách đã đi từ quenSoChuyen chuyến với tài xế yêu thích thì phí chọn tài xế đó giảm quenGiam (NVC chịu, tài xế hưởng như phí đầy đủ).
// giuTruocGio: chuyến đặt trước giờ thì giữ đơn cho tài xế được chọn tới trước giờ đón số giờ này (ít nhất giuPhut).
// huyHoanPhanTram: khách huỷ sau khi tài xế được chọn đã nhận / xác nhận lịch thì chỉ hoàn số % này của phí chọn; phần còn lại bù cho tài xế (sau hoa hồng).
const PK={phi:500000,tuKm:PICK_KM,giuPhut:PICK_MIN,mocSao:4.8,mocDanhGia:2,hoaHongPhanTram:FEE*100,quenSoChuyen:3,quenGiam:200000,giuTruocGio:2,huyHoanPhanTram:50};
function setPick(c){if(c&&typeof c==='object')for(const k in PK)if(typeof c[k]==='number'&&isFinite(c[k]))PK[k]=c[k];try{dispatchEvent(new Event('vc-pick'))}catch(e){}}
const pickCfg=()=>({...PK});
// Phụ phí ban đêm / ngày lễ (gia-cuoc.json › phuPhi), phí chờ (› phiCho), thưởng tuần cho tài xế (› thuongTuan)
const EX={phuPhi:{demPhanTram:20,demTu:22,demDen:5,lePhanTram:30,ngayLe:'01-01, 04-30, 05-01, 09-02'},phiCho:{mienPhut:10,moiPhut:5,xeMay:3000,xeKhac:5000},giaoLai:{phanTram:50,toiThieu:10000},thuongTuan:{moc1:30,thuong1:300000,moc2:50,thuong2:600000},gioVang:{phanTram:10,toiDa:20000,khung:'13-16, 20-22'},gioiThieu:{thuong:30000},chatLuong:{huyNhac:2,huyKhoa:4,khoaGio:24,baoKhach:2},boiThuong:{toiDa:1000000,ngay:7,taiXePhanTram:30,hanXuLy:3,tuDong:7},hoiVien:{gia:99000,giamPhanTram:10,giamToiDa:20000},caTruc:{khung:'6-10, 10-14, 14-18, 18-22',caoDiem:'10-14, 18-22',thuong:40000,soChuyen:2,donMoiTaiXe:3},danhGiaKhach:{thap:3.5,toiThieu:3},giuChan:{ngayVang:30,giamVang:30000,sinhNhat:50000,hanNgay:14},dinhKy:{taoTruocGio:12,phutGiao:60},dieuPhoi:{choPhut:5,sapTrePhut:10,themKmToiDa:4},congNo:{nhacTruocNgay:5},chiaTien:{vatPhanTram:10},thue:{gtgtPhanTram:3,tncnPhanTram:1.5,nguongNam:100000000,canhBaoPhanTram:80},luuTru:{catThang:6,anhThang:6,chungTuNam:5,ngungThang:24,nhacNgay:30},batThuong:{chamPhanTram:50,huyPhanTram:30,boDon:5,choPhut:10,minDon:3,capDon:6,xaKm:2},nhuCau:{tiLe1:1.5,tang1:10,tiLe2:2.5,tang2:20,toiDa:30,minDon:2},taiXe:{lienTucGio:4,nghiPhut:20,toiDaGio:10},veNha:{lanNgay:2,vongPhanTram:30,giamPhanTram:0,giamToiDa:20000,taiXeChiuPhanTram:0,ngayToiDa:0},loiNhuan:{chiPhiThang:0},lienHe:{hotline:'',gio:'7:00–22:00 mỗi ngày'}};
function setEx(j){if(!j)return;for(const k in EX)if(j[k]&&typeof j[k]==='object')for(const f in EX[k]){const v=j[k][f];if(typeof v===typeof EX[k][f]&&(typeof v!=='number'||isFinite(v)))EX[k][f]=v}try{dispatchEvent(new Event('vc-ex'))}catch(e){}}
const exCfg=()=>structuredClone(EX);
try{fetch('gia-cuoc.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(j=>{if(j){setPick(j.chonTaiXe);setEx(j)}}).catch(()=>{})}catch(e){}
// Ngày lễ: "MM-DD" (hằng năm) hoặc "YYYY-MM-DD" (một lần, ví dụ Tết âm lịch), ngăn bởi dấu phẩy
const holidays=()=>String(EX.phuPhi.ngayLe||'').split(/[,;\s]+/).map(s=>s.trim()).filter(s=>/^(\d{4}-)?\d{2}-\d{2}$/.test(s));
function surOf(t){const d=new Date(t||Date.now()),P=EX.phuPhi,h=d.getHours(),p2=n=>String(n).padStart(2,'0'),md=p2(d.getMonth()+1)+'-'+p2(d.getDate()),ymd=d.getFullYear()+'-'+md,H=holidays();
  const night=P.demPhanTram>0&&(P.demTu>P.demDen?(h>=P.demTu||h<P.demDen):(h>=P.demTu&&h<P.demDen)),hol=P.lePhanTram>0&&H.some(x=>x===md||x===ymd);
  return {night,hol,pn:night?P.demPhanTram:0,ph:hol?P.lePhanTram:0}}
// Phí chờ: tài xế bấm "Đã đến" (o.arr). Miễn mienPhut phút đầu, sau đó tính theo từng moiPhut phút. Chốt lúc lấy hàng / đón khách (o.wait).
const waitRate=o=>(o.vid==='bike'||o.vid==='xm')?EX.phiCho.xeMay:EX.phiCho.xeKhac;
function waitFee(o,now){if(o.wait)return o.wait;if(!o.arr||o.fd)return null;const end=(o.ts&&o.ts[2])||now||Date.now(),used=Math.max(0,(end-o.arr)/60000),C=EX.phiCho,over=Math.max(0,used-C.mienPhut),b=Math.ceil(over/C.moiPhut);
  return {used:Math.floor(used),free:C.mienPhut,blocks:b,m:b*C.moiPhut,fee:b*waitRate(o),rate:waitRate(o),per:C.moiPhut}}
// Chốt phí chờ khi tài xế lấy hàng / đón khách. Khách trả qua Ví NVC và ví đủ tiền thì trừ ví; còn lại khách trả tiền mặt cho tài xế (o.wait.cash).
function waitClose(id){const a=orders(),o=a.find(x=>x.id===id);if(!o||!o.arr||o.wait||o.fd)return null;const w=waitFee(o,Date.now());w.t=Date.now();
  if(w.fee>0){const u=o.uid&&users()[o.uid],bal=(u&&u.pays&&u.pays.wallet)||0;
    if(o.pay==='Ví NVC'&&bal>=w.fee){w.cash=false;updUser(o.uid,x=>{x.pays.wallet-=w.fee;x.pays.tx=[{t:Date.now(),x:`Phí chờ ${w.m} phút đơn ${o.id}`,a:-w.fee},...(x.pays.tx||[])]})}else w.cash=true}
  o.wait=w;saveOrders(a);return w}
// Thưởng tuần: chạy đủ moc1 chuyến xong trong tuần → thuong1; đủ moc2 → thuong2 (lấy mức cao nhất)
const bonusFor=n=>{const T=EX.thuongTuan;return n>=T.moc2&&T.moc2>0?T.thuong2:n>=T.moc1&&T.moc1>0?T.thuong1:0};
const bonusNext=n=>{const T=EX.thuongTuan;return n<T.moc1?{need:T.moc1-n,at:T.moc1,a:T.thuong1}:n<T.moc2?{need:T.moc2-n,at:T.moc2,a:T.thuong2}:null};
// ---- Giờ vắng (› gioVang): giảm phanTram% cước, tối đa toiDa, trong các khung "13-16, 21-23" (từ giờ đầu tới trước giờ cuối)
const offRanges=()=>String(EX.gioVang.khung||'').split(/[,;]/).map(s=>s.trim().match(/^(\d{1,2})\s*-\s*(\d{1,2})$/)).filter(Boolean).map(m=>[+m[1],+m[2]]);
function offOf(t){const h=new Date(t||Date.now()).getHours(),G=EX.gioVang,hit=G.phanTram>0&&offRanges().some(([a,b])=>a<b?h>=a&&h<b:h>=a||h<b);return hit?{pct:G.phanTram,max:G.toiDa}:null}
const offDisc=(ship,t)=>{const o=offOf(t);return o?vnd(Math.min(ship*o.pct/100,o.max||Infinity)):0};
// ---- Giới thiệu bạn bè (› gioiThieu): người được giới thiệu xong đơn đầu tiên → người giới thiệu nhận thuong vào Ví NVC (một lần).
// Không tính khi hai tài khoản đăng ký trên cùng một máy (u.dev0).
function refSweep(list){const L=list||hist(),U=users();let ch=0;
  for(const u of Object.values(U)){if(!u.refBy||u.refPaid||u.refNo)continue;const R=Object.values(U).find(x=>x.ref===u.refBy);if(!R){u.refNo='Không thấy người giới thiệu';ch++;continue}
    if(u.dev0&&R.dev0&&u.dev0===R.dev0){u.refNo='Cùng máy với người giới thiệu';ch++;continue}
    const o=L.find(o=>o.uid===u.ph&&delivered(o));if(!o)continue;const a=EX.gioiThieu.thuong;u.refPaid=o.id;ch++;if(a<=0)continue;
    R.pays=R.pays||{wallet:0,tx:[]};R.pays.wallet=(R.pays.wallet||0)+a;R.pays.tx=[{t:Date.now(),x:`Thưởng giới thiệu ${u.n||u.ph}`,a},...(R.pays.tx||[])];R.refEarn=(R.refEarn||0)+a;
    R.inbox=[{t:Date.now(),ti:`Bạn nhận ${fmt(a)} thưởng giới thiệu`,b:`${u.n||'Bạn của bạn'} vừa hoàn thành đơn đầu tiên. Tiền đã vào Ví NVC.`,rd:false},...(R.inbox||[])]}
  if(ch)save(K.users,U);return ch}
// ---- Chất lượng tài xế (› chatLuong). d.miss = đơn được mời mà bỏ qua / không nhận; d.drops = đơn đã nhận rồi trả lại.
// Trả đơn từ huyNhac lần trong 7 ngày → nhắc; từ huyKhoa lần → tạm khoá nhận đơn khoaGio giờ (d.qLock = hết khoá lúc).
const W7=7*864e5;
function drvLog(id,k,e){const a=drivers(),d=a.find(x=>x.id===id);if(!d)return null;d[k]=[...(d[k]||[]),{t:Date.now(),...e}].slice(-100);let r=null;
  if(k==='drops'){const n=d.drops.filter(x=>x.t>Date.now()-W7).length,C=EX.chatLuong;
    if(C.huyKhoa>0&&n>=C.huyKhoa&&!(d.qLock>Date.now())){d.qLock=Date.now()+C.khoaGio*3600e3;d.qLockN=n;r='lock'}else if(C.huyNhac>0&&n>=C.huyNhac)r='warn'}
  saveDrivers(a);return r}
const qLocked=d=>!!(d&&d.qLock&&d.qLock>Date.now());
function qScore(d,list){const L=list||hist(),now=Date.now(),from=now-30*864e5,mine=L.filter(o=>o.drv&&o.drv[3]===d.id);
  const took=mine.filter(o=>((o.ts&&o.ts[1])||o.t)>=from).length,drops=(d.drops||[]).filter(x=>x.t>=from).length,miss=(d.miss||[]).filter(x=>x.t>=from).length;
  const done=mine.filter(o=>stage(o)===4&&doneT(o)>=from),timed=done.filter(o=>gioMoc(o)&&doneAt(o)),late=timed.filter(o=>doneAt(o)-gioMoc(o)>=ONTIME_MIN*60000).length;
  const R=done.filter(o=>o.rate&&!rateRemoved(o)),rate=R.length?R.reduce((s,o)=>s+o.rate.star,0)/R.length:5;
  const got=took+drops,offers=got+miss,acc=offers?got/offers:1,can=got?drops/got:0,ont=timed.length?(timed.length-late)/timed.length:1;
  const score=Math.round(rate/5*40+acc*20+(1-can)*20+ont*20),pc=x=>Math.round(x*100);
  const tips=[];if(acc<.8)tips.push(`Nhận đơn ${pc(acc)}%: bật "Đang nghỉ" khi không chạy được thay vì bỏ qua đơn.`);
  if(can>.1)tips.push(`Trả đơn ${pc(can)}% số đơn đã nhận: chỉ bấm Nhận khi chắc chắn đi được.`);
  if(ont<.9)tips.push(`Đúng giờ ${pc(ont)}%: xuất phát sớm hơn, báo khách khi kẹt xe.`);
  if(rate<4.7)tips.push(`Điểm sao ${String(Math.round(rate*10)/10).replace('.',',')}: chào hỏi, gọi trước khi tới, giữ xe sạch.`);
  return {score,tier:score>=90?'Xuất sắc':score>=75?'Tốt':score>=60?'Cần cải thiện':'Cần chú ý',acc,can,ont,rate:Math.round(rate*10)/10,offers,got,drops,miss,done:done.length,rated:R.length,tips,
    n7:(d.drops||[]).filter(x=>x.t>now-W7).length,lock:qLocked(d)?d.qLock:0}}
// ---- Chặn và báo cáo: khách chặn tài xế (u.blk = [id tài xế]); tài xế báo khách (u.rep = [{t,by,why,oid}]) và không nhận đơn của khách đó nữa (d.blkU)
const blkOf=uid=>{const u=uid&&ro('u',users)[uid];return (u&&u.blk)||[]};
function repCust(uid,dId,why,oid){const U=users(),u=U[uid];if(!u)return 0;u.rep=[...(u.rep||[]),{t:Date.now(),by:dId,why,oid}];save(K.users,U);
  const a=drivers(),d=a.find(x=>x.id===dId);if(d&&!(d.blkU||[]).includes(uid)){d.blkU=[...(d.blkU||[]),uid];saveDrivers(a)}return repN(u)}
const repN=u=>new Set(((u&&u.rep)||[]).map(x=>x.by)).size;
// ---- Bồi thường hàng hư hỏng / mất (› boiThuong): o.claim = {t,kind,val,why,pic,cap,st:'Chờ duyệt'|'Đã bồi thường'|'Từ chối',a,drv,reply}
// Mức tối đa: giá trị đã mua bảo hiểm (o.ins); không mua bảo hiểm thì toiDa. NVC có thể trừ tài xế taiXePhanTram% khi tài xế có lỗi (vào bảng kê tuần).
const claimCap=(o,insMax)=>o.ins&&o.val?Math.min(o.val,insMax||o.val):EX.boiThuong.toiDa;
const claimOpen=o=>!!o&&!isRide(o)&&stage(o)===4&&!o.claim&&Date.now()-doneT(o)<=EX.boiThuong.ngay*864e5;
function claimDone(id,ok,a,fault,reply){const A=orders(),o=A.find(x=>x.id===id);if(!o||!o.claim||o.claim.st!=='Chờ duyệt')return false;const c=o.claim;
  c.st=ok?'Đã bồi thường':'Từ chối';c.reply=reply||'';c.done=Date.now();
  if(ok){c.a=vnd(Math.max(0,Math.min(a,c.cap)));c.drv=fault?vnd(c.a*EX.boiThuong.taiXePhanTram/100):0;
    if(o.uid)updUser(o.uid,u=>{u.pays=u.pays||{};u.pays.wallet=(u.pays.wallet||0)+c.a;u.pays.tx=[{t:Date.now(),x:'Bồi thường hàng đơn '+o.id,a:c.a},...(u.pays.tx||[])]})}
  if(o.uid)updUser(o.uid,u=>u.inbox=[{t:Date.now(),ti:ok?`NVC bồi thường ${fmt(c.a)} cho đơn ${o.id}`:`Yêu cầu bồi thường đơn ${o.id} chưa được chấp nhận`,b:ok?'Tiền đã vào Ví NVC.'+(reply?' '+reply:''):reply||'',rd:false},...(u.inbox||[])]);
  saveOrders(A);return true}
// ---- Gói hội viên tháng (› hoiVien): u.mem = {from,to,auto,pays:[{t,a}],warn}. Giảm giamPhanTram% cước mỗi đơn, tối đa giamToiDa.
const memOn=(u,t)=>{t=t||Date.now();return !!(u&&u.mem&&u.mem.from<=t&&u.mem.to>t)};
const memDisc=(ship,u,t)=>memOn(u,t)?vnd(Math.min(ship*EX.hoiVien.giamPhanTram/100,EX.hoiVien.giamToiDa)):0;
function memBuy(ph){const U=users(),u=U[ph],g=EX.hoiVien.gia;if(!u)return 'Chưa đăng nhập';const w=(u.pays&&u.pays.wallet)||0;
  if(w<g)return `Ví NVC còn ${fmt(w)}, cần ${fmt(g)} để mua gói.`;
  const now=Date.now(),from=memOn(u)?u.mem.to:now;u.pays.wallet=w-g;u.pays.tx=[{t:now,x:'Gói hội viên NVC 30 ngày',a:-g},...(u.pays.tx||[])];
  u.mem={from:memOn(u)?u.mem.from:now,to:from+30*864e5,auto:true,pays:[...((u.mem&&u.mem.pays)||[]),{t:now,a:g}]};save(K.users,U);return ''}
// Gia hạn tự động khi hết hạn (đủ tiền ví), nhắc trước 3 ngày. Gọi khi mở app / định kỳ.
function memSweep(){const U=users(),now=Date.now(),g=EX.hoiVien.gia;let ch=0;
  for(const u of Object.values(U)){const m=u.mem;if(!m)continue;const ib=(ti,b)=>{u.inbox=[{t:now,ti,b,rd:false},...(u.inbox||[])]};
    if(m.to<=now&&m.auto){if(((u.pays&&u.pays.wallet)||0)>=g){u.pays.wallet-=g;u.pays.tx=[{t:now,x:'Tự gia hạn gói hội viên NVC',a:-g},...(u.pays.tx||[])];m.from=now;m.to=now+30*864e5;m.pays=[...(m.pays||[]),{t:now,a:g}];ib('Đã tự gia hạn gói hội viên',`Trừ ${fmt(g)} từ Ví NVC. Hạn mới ${day(m.to)}.`)}
      else{m.auto=false;ib('Gói hội viên đã hết hạn',`Ví NVC không đủ ${fmt(g)} để tự gia hạn. Mua lại ở Tài khoản › Hội viên NVC.`)}ch++}
    else if(m.to>now&&m.to-now<3*864e5&&m.warn!==m.to){m.warn=m.to;ib('Gói hội viên sắp hết hạn',m.auto?`Ngày ${day(m.to)} NVC tự gia hạn ${fmt(g)} từ Ví NVC. Tắt tự gia hạn ở Tài khoản › Hội viên NVC.`:`Hết hạn ngày ${day(m.to)}.`);ch++}}
  if(ch)save(K.users,U);return ch}
// ---- Giấy tờ tài xế: d.docs = {bl|dk|bh: {no, exp:'YYYY-MM-DD'}}; tài xế gửi cập nhật vào d.docReq, NVC duyệt rồi mới thay
const DOCS=[['bl','Bằng lái xe'],['dk','Đăng kiểm xe'],['bh','Bảo hiểm xe']],DOC_WARN=[30,7];
const expT=s=>s?new Date(s+'T23:59:59').getTime():0;
function docState(d,now){now=now||Date.now();return DOCS.map(([k,n])=>{const x=((d&&d.docs)||{})[k]||null,t=x&&expT(x.exp),days=t?Math.floor((t-now)/864e5):null;
  return {k,n,no:x?x.no:'',exp:x?x.exp:'',days,st:!t?'none':days<0?'exp':days<=DOC_WARN[0]?'soon':'ok',req:((d&&d.docReq)||{})[k]||null,why:((d&&d.docNote)||{})[k]||''}})}
const docBlocked=d=>docState(d).some(s=>s.st==='exp'); // giấy tờ quá hạn: tạm khoá nhận đơn
const docTxt=s=>s.st==='none'?'Chưa khai báo':s.st==='exp'?`Hết hạn ${-s.days} ngày`:s.days===0?'Hết hạn hôm nay':`Còn ${s.days} ngày`;
function docReq(id,k,v){const a=drivers(),d=a.find(x=>x.id===id);if(!d)return;d.docReq={...(d.docReq||{}),[k]:{no:v.no,exp:v.exp,pic:v.pic||'',t:Date.now()}};saveDrivers(a)}
function docOk(id,k,ok,why){const a=drivers(),d=a.find(x=>x.id===id),r=d&&d.docReq&&d.docReq[k];if(!r)return false;
  if(ok)d.docs={...(d.docs||{}),[k]:{no:r.no,exp:r.exp,ok:Date.now()}};d.docNote={...(d.docNote||{}),[k]:ok?'':(why||'Thông tin chưa khớp ảnh chụp')};delete d.docReq[k];saveDrivers(a);return true}
// ---- An toàn chuyến đi: o.sos = [{t, by:'Khách'|'Tài xế', x, st:'Mới'|'Đã xử lý', note}]
function sosAdd(id,by,x){let r=null;updOrder(id,o=>{r={t:Date.now(),by,x:x||'',st:'Mới'};o.sos=[...(o.sos||[]),r]});return r}
function sosDone(id,i,note){updOrder(id,o=>{const s=o.sos&&o.sos[i];if(s){s.st='Đã xử lý';s.note=note||'';s.done=Date.now()}})}
// Chuyến chở khách đi lâu bất thường: từ lúc đón khách quá 1,5 lần thời gian dự kiến (40 km/giờ, ít nhất 20 phút) + 15 phút
const rideNeed=o=>Math.max(20,Math.round((o.km||0)/40*60));
function rideLate(o,now){if(!isRide(o)||o.cancel||o.cho)return null;const s=stage(o),t=o.ts&&o.ts[2];if(s<2||s>3||!t)return null;const m=Math.round(((now||Date.now())-t)/60000),need=rideNeed(o);return m>need*1.5+15?{m,need}:null}
// ---- Doanh nghiệp: chủ tài khoản (u.biz.st==='ok') thêm nhân viên u.biz.mem = [số điện thoại]; nhân viên đặt đơn "Công nợ doanh nghiệp" ghi o.biz = số chủ
function bizOf(ph){if(!ph)return null;const U=users(),me=U[ph];if(me&&me.biz&&me.biz.st==='ok')return me;return Object.values(U).find(u=>u.biz&&u.biz.st==='ok'&&(u.biz.mem||[]).includes(ph))||null}
const mKey=t=>{const d=new Date(t);return d.getFullYear()+'-'+pad(d.getMonth()+1)};
const bizOrders=(owner,list)=>(list||hist()).filter(o=>o.pay==='Công nợ doanh nghiệp'&&!o.cancel&&(o.biz||o.uid)===owner);
const bizSpent=(owner,ph,t)=>{const k=mKey(t||Date.now());return bizOrders(owner).filter(o=>o.uid===ph&&mKey(o.t)===k).reduce((s,o)=>s+(+o.total||0),0)}; // nhân viên ph đã ghi nợ bao nhiêu trong tháng
function bizMonths(owner,list){const u=users()[owner],P=(u&&u.biz&&u.biz.paid)||{},M={};
  bizOrders(owner,list).forEach(o=>{const k=mKey(o.t);M[k]=M[k]||{k,n:0,v:0,orders:[]};M[k].n++;M[k].v+=o.total;M[k].orders.push(o)});
  return Object.values(M).sort((a,b)=>b.k<a.k?-1:1).map(m=>({...m,paid:P[m.k]||0,due:m.k<mKey(Date.now())}))}
const bizCsv=(u,m)=>{const q=csvQ;
  return '\ufeff'+[['Tháng','Mã đơn','Ngày','Người đặt','Điểm đi','Điểm đến','Loại xe','Thành tiền (đ)']].concat(m.orders.map(o=>[m.k,o.id,day(o.t),o.sn||o.uid,o.from,(o.drops||[o.to]).slice(-1)[0],o.veh,o.total]))
    .concat([['','','','','','','Tổng',m.v]]).map(r=>r.map(q).join(',')).join('\n')};
// ---- Dung lượng bộ nhớ trình duyệt (khoảng 5 MB cho mỗi trang web) và lưu trữ đơn cũ thành số tổng
const STORE_MAX=5*1024*1024,ARCH='vc_archive';
function storeUse(){let b=0;try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);b+=(k.length+(localStorage.getItem(k)||'').length)*2}}catch(e){}return {b,max:STORE_MAX,pct:Math.round(b/STORE_MAX*1000)/10}}
const archive=()=>load(ARCH,{n:0,c:0,v:0,days:{},from:0,to:0,runs:[]});
// Gom đơn đã xong hoặc đã huỷ trước mốc 'months' tháng thành số tổng theo ngày; xoá chi tiết các đơn đó. Trả về số đơn đã gom.
function archiveOld(months){const cut=new Date();cut.setHours(0,0,0,0);cut.setMonth(cut.getMonth()-Math.max(1,months));const ct=cut.getTime(),a=orders(),A=archive(),keep=[],gone=[],old=o=>{const s=stage(o);return (s===4||s===-2)&&o.t<ct},K=hist().slice(a.length).filter(old);
  for(const o of a)(old(o)?gone:keep).push(o);gone.push(...K);
  if(!gone.length)return 0;K.forEach(o=>VC.kho.drop(o.id));
  for(const o of gone){const k=day(o.t),D=A.days[k]=A.days[k]||{n:0,c:0,v:0};if(stage(o)===4){const v=o.total+money(o).rf+((o.wait&&o.wait.fee)||0);D.n++;D.v+=v;A.n++;A.v+=v}else{D.c++;A.c++}
    A.from=A.from?Math.min(A.from,o.t):o.t;A.to=Math.max(A.to||0,o.t)}
  A.runs=[...(A.runs||[]),{t:Date.now(),n:gone.length,before:ct}];save(ARCH,A);saveOrders(keep);return gone.length}
const round1=x=>Math.round(x*10)/10;
// ---- Ca trực (› caTruc): các khung giờ "6-10, 10-14, …"; ca cao điểm (caoDiem) chạy đủ soChuyen chuyến thì thưởng `thuong`.
// Tài xế đăng ký trước d.shifts = [{dt:'YYYY-MM-DD', b:'18-22', t}] trong SH_DAYS ngày tới. Thưởng ca vào bảng kê tuần.
const SH_DAYS=7;
const shBlocks=()=>String(EX.caTruc.khung||'').split(/[,;]/).map(s=>s.trim().match(/^(\d{1,2})\s*-\s*(\d{1,2})$/)).filter(Boolean).map(m=>m[1]+'-'+m[2]);
const shPeak=k=>String(EX.caTruc.caoDiem||'').split(/[,;]/).map(s=>s.replace(/\s/g,'')).includes(k);
const dKey=t=>{const d=new Date(t);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const shT=(dt,k)=>{const [a,b]=k.split('-').map(Number),z=new Date(dt+'T00:00:00').getTime();return [z+a*3600e3,z+b*3600e3]};
const shTrips=(id,s,list)=>{const [a,b]=shT(s.dt,s.b);return (list||hist()).filter(o=>!o.thue&&o.drv&&o.drv[3]===id&&stage(o)===4&&doneT(o)>=a&&doneT(o)<b).length};
function shState(id,s,list,now){now=now||Date.now();const [a,b]=shT(s.dt,s.b),n=shTrips(id,s,list),C=EX.caTruc,pk=shPeak(s.b),ok=n>=C.soChuyen;
  return {...s,n,pk,need:C.soChuyen,from:a,to:b,ok,bonus:pk&&ok?C.thuong:0,st:ok?'Đạt':now<a?'Sắp tới':now<b?'Đang trong ca':'Không đạt'}}
// Tổng thưởng ca của tài xế id cho các ca bắt đầu trong [from, to)
function shBonus(id,from,to,list){const d=drivers().find(x=>x.id===id);return ((d&&d.shifts)||[]).map(s=>shState(id,s,list)).filter(s=>s.from>=from&&s.from<to).reduce((t,s)=>t+s.bonus,0)}
// Đăng ký / huỷ ca. Trả về '' nếu được, hoặc lý do không được.
function shReg(id,dt,k,on){const a=drivers(),d=a.find(x=>x.id===id);if(!d)return 'Không tìm thấy tài xế';const [s]=shT(dt,k);
  if(!shBlocks().includes(k))return 'Khung giờ không có trong lịch ca';
  if(on&&s<=Date.now())return 'Ca đã bắt đầu, không đăng ký được';
  if(on&&s>Date.now()+SH_DAYS*864e5)return `Chỉ đăng ký trước tối đa ${SH_DAYS} ngày`;
  if(!on&&s-Date.now()<2*3600e3)return 'Ca sắp bắt đầu (dưới 2 giờ), không huỷ được';
  const L=(d.shifts||[]).filter(x=>!(x.dt===dt&&x.b===k));if(on)L.push({dt,b:k,t:Date.now()});d.shifts=L.filter(x=>shT(x.dt,x.b)[1]>Date.now()-60*864e5);saveDrivers(a);return ''}
// Nhu cầu theo giờ, độ phủ ca (demand, coverage) nằm ở vc-ops.js
// ---- Tài xế chấm khách sau chuyến (› danhGiaKhach): o.cRate = {star, tags, t}. Khách điểm thấp (dưới `thap`, từ `toiThieu` lượt) thì NVC được báo.
const CR_TAGS=['Đúng giờ','Lịch sự','Hướng dẫn rõ','Đóng gói kỹ','Bắt chờ lâu','Thái độ chưa tốt','Sai địa chỉ'];
function custScore(uid,list){const R=uid?(list||hist()).filter(o=>o.uid===uid&&o.cRate):[],n=R.length,r=n?round1(R.reduce((s,o)=>s+o.cRate.star,0)/n):0,tg={};
  R.forEach(o=>(o.cRate.tags||[]).forEach(t=>tg[t]=(tg[t]||0)+1));const G=EX.danhGiaKhach;
  return {n,r,txt:n?String(r.toFixed(1)).replace('.',','):'',low:n>=G.toiThieu&&r<G.thap,top:Object.entries(tg).sort((a,b)=>b[1]-a[1]).slice(0,3)}}
const custRateOpen=o=>!!o&&!!o.uid&&stage(o)===4&&!o.cRate&&Date.now()-doneT(o)<2*864e5;
function custRate(id,star,tags){let ok=false;star=Math.max(1,Math.min(5,Math.round(+star||0)));updOrder(id,o=>{if(custRateOpen(o)){o.cRate={star,tags:(tags||[]).filter(t=>CR_TAGS.includes(t)),t:Date.now()};ok=true}});return ok}
// ---- Nhật ký quản trị: vc_audit = [{t, who, k (việc), obj (đối tượng), b (trước), a (sau), x (ghi chú)}], mới nhất trước, giữ 2000 dòng.
// Không nằm trong bản sao lưu nên khôi phục dữ liệu không xoá được nhật ký.
const AUD='vc_audit';
// Người làm: nhân viên đang đăng nhập (sessionStorage vc_adm_who) hoặc email chủ tài khoản quản trị
function audit(k,obj,b,a,x){const L=load(AUD,[]),R=(load('vc_admin',null)||{}).rec,s=v=>v==null?'':typeof v==='object'?JSON.stringify(v):String(v);
  let W=null;try{W=JSON.parse(sessionStorage.getItem('vc_adm_who')||'null')}catch(e){}
  const r={t:Date.now(),who:W&&W.id!=='owner'?`${W.n} (${W.rn})`:(R&&R.email)||'Quản trị',k,obj:s(obj),b:s(b),a:s(a),x:s(x)};save(AUD,[r,...L].slice(0,2000));return r}
const auditLog=()=>load(AUD,[]);
// ---- Giữ chân khách (› giuChan): khách vắng ngayVang ngày được mã QUAYLAI; đúng ngày sinh (u.dob 'YYYY-MM-DD') được mã SINHNHAT. Mã dùng trong hanNgay ngày.
const RET_CODES={QUAYLAI:'back',SINHNHAT:'bday'};
function retainSweep(now){now=now||Date.now();const G=EX.giuChan,U=users(),O=orders(),td=new Date(now),md=pad(td.getMonth()+1)+'-'+pad(td.getDate()),yr=td.getFullYear(),to=dKey(now+G.hanNgay*864e5);let ch=0;
  for(const u of Object.values(U)){const ib=(ti,b)=>{u.inbox=[{t:now,ti,b,rd:false},...(u.inbox||[])]},give=(code,v,kind,d)=>{u.vouchers=[...(u.vouchers||[]).filter(x=>!(x.code===code&&!x.used)),{code,t:'amt',v,min:0,to,kind,sent:now,d}]};
    const last=O.filter(o=>o.uid===u.ph&&!o.cancel).reduce((m,o)=>Math.max(m,o.t),0);
    if(G.ngayVang>0&&G.giamVang>0&&last&&now-last>=G.ngayVang*864e5&&!(u.backT>last)){u.backT=now;ch++;
      give('QUAYLAI',G.giamVang,'back',`Lâu rồi chưa gặp bạn: giảm ${fmt(G.giamVang)} cho đơn tiếp theo, dùng tới ${to.slice(8)}/${to.slice(5,7)}`);
      ib(`Tặng bạn mã QUAYLAI giảm ${fmt(G.giamVang)}`,`Đã ${Math.floor((now-last)/864e5)} ngày bạn chưa đặt NVC. Nhập mã QUAYLAI khi đặt đơn, dùng tới ${to.slice(8)}/${to.slice(5,7)}.`)}
    if(G.sinhNhat>0&&u.dob&&String(u.dob).slice(5)===md&&u.bdayY!==yr){u.bdayY=yr;ch++;
      give('SINHNHAT',G.sinhNhat,'bday',`Quà sinh nhật NVC: giảm ${fmt(G.sinhNhat)}, dùng tới ${to.slice(8)}/${to.slice(5,7)}`);
      ib('🎂 Chúc mừng sinh nhật!',`NVC tặng bạn mã SINHNHAT giảm ${fmt(G.sinhNhat)}, dùng tới ${to.slice(8)}/${to.slice(5,7)}.`)}}
  if(ch)save(K.users,U);return ch}
// Hiệu quả giữ chân trong [from, now): số mã đã gửi, số đơn dùng mã, tiền NVC giảm, doanh thu đơn đó (đơn chưa huỷ)
function retainStats(from,list){const U=Object.values(users()),O=(list||hist()).filter(o=>!o.cancel&&o.t>=from),R={};
  for(const [c,k] of Object.entries(RET_CODES)){const sent=U.reduce((n,u)=>n+(u.vouchers||[]).filter(v=>v.kind===k&&v.sent>=from).length,0),use=O.filter(o=>o.promo===c);
    R[k]={code:c,sent,used:use.length,disc:use.reduce((s,o)=>s+(o.disc||0),0),rev:use.reduce((s,o)=>s+o.total,0)}}
  return R}
// ---- Thứ tự điểm giao: o.gp = [[lat,lng] điểm lấy, điểm giao 1..n] lưu lúc đặt; o.seq = thứ tự giao (chỉ số trong o.drops)
const hav=(a,b)=>{const r=x=>x*Math.PI/180,dl=r(b[0]-a[0]),dg=r(b[1]-a[1]),h=Math.sin(dl/2)**2+Math.cos(r(a[0]))*Math.cos(r(b[0]))*Math.sin(dg/2)**2;return 2*6371*Math.asin(Math.sqrt(h))*1.35};
const geoOk=o=>!!o&&Array.isArray(o.gp)&&o.gp.length===(o.drops||[]).length+1&&o.gp.every(p=>Array.isArray(p)&&isFinite(p[0])&&isFinite(p[1]));
const seqOf=o=>{const n=((o&&o.drops)||[]).length,s=o&&o.seq;return Array.isArray(s)&&s.length===n&&[...s].sort((a,b)=>a-b).every((v,i)=>v===i)?s.slice():[...Array(n).keys()]};
const stopDone=(o,k)=>!!((o.okd||[])[k]||(o.nok||[])[k]);
function routeKm(o,seq){if(!geoOk(o))return null;let d=0,p=o.gp[0];for(const k of seq){d+=hav(p,o.gp[k+1]);p=o.gp[k+1]}return round1(d)}
// Thứ tự ngắn nhất cho các điểm chưa giao (điểm đã giao giữ nguyên ở đầu). Tối đa 7 điểm còn lại thì thử mọi cách, nhiều hơn thì chọn điểm gần nhất kế tiếp.
function routeOpt(o){if(!geoOk(o)||o.drops.length<2)return null;const cur=seqOf(o),pre=cur.filter(k=>stopDone(o,k)),rest=cur.filter(k=>!stopDone(o,k));if(rest.length<2)return null;let best=null;
  const tryS=s=>{const d=routeKm(o,s);if(!best||d<best.km-1e-9)best={seq:s.slice(),km:d}};
  if(rest.length<=7){const perm=(a,l)=>{if(l===a.length){tryS([...pre,...a]);return}for(let i=l;i<a.length;i++){[a[l],a[i]]=[a[i],a[l]];perm(a,l+1);[a[l],a[i]]=[a[i],a[l]]}};perm(rest.slice(),0)}
  else{const L=rest.slice(),S=[];let p=pre.length?o.gp[pre[pre.length-1]+1]:o.gp[0];while(L.length){L.sort((a,b)=>hav(p,o.gp[a+1])-hav(p,o.gp[b+1]));const k=L.shift();S.push(k);p=o.gp[k+1]}tryS([...pre,...S])}
  const ck=routeKm(o,cur);return {...best,cur:ck,save:round1(ck-best.km),same:best.seq.join()===cur.join()}}
// Cứu hộ: tài xế nhập phí BOT theo vé thực tế; tài xế hưởng đủ, không tính hoa hồng. Khách trả qua app thì trả phí BOT bằng tiền mặt.
function addBot(id,v){v=Math.round(+v);if(!(v>0&&v<=2e6))return false;let ok=false;updOrder(id,o=>{const s=stage(o);if(!isTow(o)||s<2||s>3)return;if(o.pay==='Chuyển khoản'&&!o.paid)o.botCk=1;o.bot=(o.bot||0)+v;o.total+=v;o.lines=[...(o.lines||[]),['Phí BOT (theo vé)',v]];
  o.chat=[...(o.chat||[]),{f:'d',x:`Tài xế đã thêm phí BOT ${fmt(v)} theo vé thực tế.${isCash(o)||o.botCk?` Tổng mới ${fmt(o.total)}.`:' Bạn trả khoản này bằng tiền mặt cho tài xế.'}`,t:Date.now()}];ok=true});return ok}
function setSeq(id,seq){let ok=false;updOrder(id,o=>{const n=(o.drops||[]).length;if(Array.isArray(seq)&&seq.length===n&&[...seq].sort((a,b)=>a-b).every((v,i)=>v===i)){o.seq=seq.slice();ok=true}});return ok}
// Giờ dự kiến tới từng điểm theo thứ tự giao: xe máy 25 km/giờ, xe khác 20 km/giờ (sau 15 km thì nhanh hơn), 5 phút mỗi điểm; chưa bắt đầu giao thì cộng 20 phút lấy hàng.
function stopEta(o,now){now=now||Date.now();if(!o||(o.drops||[]).length<2)return null;const s=stage(o),seq=seqOf(o),v=o.vid==='bike',g=geoOk(o);
  const dn=seq.filter(k=>stopDone(o,k));let p=g?(dn.length&&s>=3?o.gp[dn[dn.length-1]+1]:o.gp[0]):null,t=s>=3?now:Math.max(now,o.at||0)+20*60000,an=gioHang(o)&&s<2; // chưa lấy hàng thì chưa báo giờ giao
  return seq.map((k,i)=>{const done=stopDone(o,k);let tk=null;if(!done){t+=g?phutDi(hav(p,o.gp[k+1]),v,0,v?2.4:3)*60000:15*60000;if(g)p=o.gp[k+1];const l=VC.gioLive&&VC.gioLive(o,k);if(l)t=Math.max(l.t,now);tk=an?null:t;t+=5*60000}return {k,i,a:o.drops[k],done,ok:!!(o.okd||[])[k],t:tk}})}
// Link chỉ đường cả tuyến (Google Maps): từ điểm lấy (nếu chưa lấy hàng) qua các điểm chưa giao theo thứ tự
function routeLink(o){const s=stage(o),L=seqOf(o).filter(k=>!stopDone(o,k)).map(k=>o.drops[k]);if(!L.length)return '';const e=encodeURIComponent,dst=L.pop();
  return `https://www.google.com/maps/dir/?api=1${s<2?'&origin='+e(o.from):''}&destination=${e(dst)}${L.length?'&waypoints='+e(L.join('|')):''}&travelmode=driving`}
// Tiếng Anh: chỉ tải en.js khi người dùng chọn English (hoặc link có ?lang=en); trong lúc tải ẩn trang tối đa 1,5 giây để không nháy chữ tiếng Việt
const enOn=()=>{try{const q=new URLSearchParams(location.search).get('lang');if(q==='en'||q==='vi')return q==='en';return settings().lang==='en'}catch(e){return false}};
// extra: từ điển riêng của trang (en-d.js cho app tài xế, en-a.js cho quản trị), tải sau en.js
// Tệp tải sau (VC.need) mang theo bản dịch của nó nên phải chờ tệp ngôn ngữ nạp xong (enP), không thì mất bản dịch
let enP=null;
function loadEn(extra){if(!enOn())return;let done;enP=new Promise(r=>done=r);const h=document.documentElement;h.lang='en';h.style.visibility='hidden';const show=()=>{h.style.visibility=''};setTimeout(show,1500);
  const add=(src,f)=>{const s=document.createElement('script');s.src=src;s.onload=f;s.onerror=f;document.head.appendChild(s)},go=()=>{try{window.VCEN&&VCEN.start()}finally{show();done()}};
  const L=[].concat(extra||[]),nx=()=>L.length&&window.VCEN?add(L.shift(),nx):go();add('en.js',nx)}
const pathKm=P=>{let d=0;for(let i=1;i<P.length;i++)d+=hav(P[i-1],P[i]);return d};
const newId=ids=>{let n=0,id;do{id='VC'+String(Date.now()+n++).slice(-6)}while(ids.has(id));ids.add(id);return id};
// ---- Công nợ doanh nghiệp: tháng k hạn thanh toán ngày 10 tháng sau. Quá hạn thì tạm khoá "Công nợ doanh nghiệp" tới khi kế toán bấm Đã thu.
const bizDueAt=k=>{const [y,m]=k.split('-').map(Number);return new Date(y,m,10,23,59,59).getTime()};
function bizDue(owner,now,list){now=now||Date.now();const M=bizMonths(owner,list).filter(m=>m.due&&!m.paid).map(m=>({...m,at:bizDueAt(m.k)}));
  const over=M.filter(m=>now>m.at),soon=M.filter(m=>now<=m.at&&m.at-now<=EX.congNo.nhacTruocNgay*864e5);
  return {over,soon,amt:M.reduce((s,m)=>s+m.v,0),overAmt:over.reduce((s,m)=>s+m.v,0)}}
const bizLock=(owner,now)=>!!owner&&bizDue(owner,now).over.length>0;
// Nhắc chủ doanh nghiệp: trước hạn nhacTruocNgay ngày và khi đã quá hạn, mỗi tháng nhắc 1 lần mỗi loại
function bizRemind(now){now=now||Date.now();const U=users();let ch=0;
  for(const u of Object.values(U)){if(!u.biz||u.biz.st!=='ok')continue;const D=bizDue(u.ph,now),R=u.biz.rem||{},mm=k=>k.slice(5)+'/'+k.slice(0,4),ib=(ti,b)=>{u.inbox=[{t:now,ti,b,rd:false},...(u.inbox||[])];ch++};
    for(const m of D.soon)if(!R['s'+m.k]){R['s'+m.k]=now;ib(`Nhắc thanh toán công nợ tháng ${mm(m.k)}`,`Công nợ ${fmt(m.v)} (${m.n} đơn) hạn thanh toán ngày ${day(m.at)}. Quá hạn thì tạm dừng đặt trả sau.`)}
    for(const m of D.over)if(!R['o'+m.k]){R['o'+m.k]=now;ib(`Công nợ tháng ${mm(m.k)} đã quá hạn`,`Còn ${fmt(m.v)} chưa thanh toán. Đặt trả sau tạm dừng tới khi NVC nhận được tiền.`)}
    u.biz.rem=R}
  if(ch)save(K.users,U);return ch}
// ---- Lô đơn hàng loạt: o.lot = mã lô; u.lots = [{id, t, n, f (tên file)}]
const LOT_ST={done:'Đã giao',run:'Đang giao',wait:'Chờ tài xế',fail:'Không nhận',cx:'Đã huỷ'};
const lotSt=o=>{const s=stage(o);return o.cancel?'cx':o.ret||(o.nok||[]).some(Boolean)?'fail':s===4?'done':s>=1?'run':'wait'};
function lotStats(lot,list){const O=(list||hist()).filter(o=>o.lot===lot),c={n:O.length,done:0,run:0,wait:0,fail:0,cx:0};O.forEach(o=>c[lotSt(o)]++);return {...c,O}}
function lotCsv(lot,list){const q=csvQ;
  return '\ufeff'+[['Mã lô','Mã đơn','Điểm lấy hàng','Điểm giao','Người nhận','SĐT người nhận','Trạng thái','Mã nhận hàng','Cước (đ)','Link theo dõi']].concat(lotStats(lot,list).O.map(o=>[lot,o.id,o.from,o.drops[0],o.rcv?.[0]?.n||'',o.rcv?.[0]?.p||'',LOT_ST[lotSt(o)],o.otp?.[0]||'',o.total,trackLink(o,0)])).map(r=>r.map(q).join(',')).join('\n')}
// ---- Đơn định kỳ: u.recur = [{id, on, f:'day'|'week'|'month', days:[0..6], dom, at:'HH:MM', from:'YYYY-MM-DD', pay, tpl (đơn mẫu), last (giờ giao của lần đã tạo), n, made}]
const RECUR_F={day:'Hằng ngày',week:'Theo thứ trong tuần',month:'Hằng tháng'},DOW_VI=['CN','T2','T3','T4','T5','T6','T7'];
const recurTxt=r=>`${r.f==='day'?'Hằng ngày':r.f==='week'?'Mỗi '+(r.days||[]).slice().sort((a,b)=>((a+6)%7)-((b+6)%7)).map(d=>DOW_VI[d]).join(', '):'Ngày '+r.dom+' hằng tháng'} lúc ${r.at}`;
function recurNext(r,after){const [h,mi]=String(r.at||'08:00').split(':').map(Number),st=Math.max(after+1,r.from?new Date(r.from+'T00:00').getTime():0),d=new Date(st);d.setHours(h,mi,0,0);if(d.getTime()<st)d.setDate(d.getDate()+1);
  for(let i=0;i<400;i++){const ok=r.f==='day'||(r.f==='week'&&(r.days||[]).includes(d.getDay()))||(r.f==='month'&&d.getDate()===+r.dom);if(ok)return d.getTime();d.setDate(d.getDate()+1);d.setHours(h,mi,0,0)}return null}
const RECUR_KEEP=['from','to','drops','rcv','what','vid','veh','km','lines','sub','total','note','gp','geo','val','ins','bv','retFee','kid'];
const recurTpl=o=>{const t={};for(const k of RECUR_KEEP)if(o[k]!==undefined)t[k]=structuredClone(o[k]);t.disc=0;t.promo='';return t};
// Tạo đơn cho lần giao trong taoTruocGio giờ tới; lần đã lỡ (quá giờ) thì bỏ qua. Trả về danh sách đơn mới.
function recurSweep(now){now=now||Date.now();const U=users(),A=orders(),ids=new Set(A.map(o=>o.id)),made=[],H=EX.dinhKy.taoTruocGio*3600e3;let ch=0;
  for(const u of Object.values(U))for(const r of (u.recur||[])){if(!r.on)continue;let nx=recurNext(r,r.last||r.made||now-1);
    while(nx&&nx-now<=H){r.last=nx;ch++;if(nx<now){nx=recurNext(r,nx);continue}
      const own=r.pay==='Công nợ doanh nghiệp'?bizOf(u.ph):null;
      if(r.pay==='Công nợ doanh nghiệp'&&(!own||bizLock(own.ph,now))){u.inbox=[{t:now,ti:'Đơn định kỳ chưa tạo được',b:`Lần giao ${when(nx)} (${recurTxt(r)}) không tạo được vì công nợ doanh nghiệp đang tạm khoá hoặc bạn không còn trong doanh nghiệp.`,rd:false},...(u.inbox||[])];nx=recurNext(r,nx);continue}
      const id=newId(ids),o={...structuredClone(r.tpl),id,t:now,at:nx,uid:u.ph,sn:u.n,sp:u.ph,otp:(r.tpl.drops||[]).map(()=>String(1000+Math.floor(Math.random()*9000))),pics:[],cod:0,codFee:0,codDrv:0,pay:r.pay,biz:own?own.ph:'',
        eta:nx+EX.dinhKy.phutGiao*60000,manual:true,s:0,ts:[now],drv:null,chat:[],recur:r.id};
      made.push(o);r.n=(r.n||0)+1;u.inbox=[{t:now,ti:`Đã tạo đơn định kỳ ${id}`,b:`Lấy hàng lúc ${when(nx)} tại ${o.from}. Huỷ được ở tab Đơn hàng trước khi tài xế lấy hàng.`,rd:false},...(u.inbox||[])];nx=recurNext(r,nx)}}
  if(made.length)saveOrders([...made,...A]);if(ch)save(K.users,U);return made}
// Lần giao sắp tới của mọi khách trong 'hours' giờ (cho bảng điều phối)
function recurUpcoming(hours,now){now=now||Date.now();const R=[];for(const u of Object.values(users()))for(const r of (u.recur||[])){if(!r.on)continue;let nx=recurNext(r,Math.max(now,r.last||0));while(nx&&nx-now<=hours*3600e3){R.push({u,r,at:nx});nx=recurNext(r,nx)}}return R.sort((a,b)=>a.at-b.at)}
// Điều phối, tuyến dọc đường, file nhật ký (drvPos, freeNear, dispatchBoard, assignDrv, drvStops, alongOffers, auditCsv) nằm ở vc-ops.js
// Điểm khách chọn riêng chấm tài xế id: chỉ chuyến khách chọn đúng tài xế đó và tài xế đó chạy; bỏ đánh giá đã gỡ. r làm tròn 1 chữ số trước khi so mốc.
function pickRv(id,list){const R=(list||hist()).filter(o=>o.want===id&&o.dId===id&&o.rate&&!rateRemoved(o)),n=R.length,r=n?round1(R.reduce((s,o)=>s+o.rate.star,0)/n):0;
  return {n,r,low:R.filter(o=>o.rate.star<=3).length,hi:n>=PK.mocDanhGia&&r>=PK.mocSao,txt:n?String(r.toFixed(1)).replace('.',','):''}}
const pickHiTxt=()=>`★ ${String(PK.mocSao).replace('.',',')} trở lên từ ${PK.mocDanhGia} đánh giá khách chọn riêng`;
// Hoa hồng NVC trên phí chọn tài xế: lưu trên đơn lúc đặt (o.pickCut, 0–1); đơn cũ dùng cấu hình hiện tại.
const pickCut=o=>o&&typeof o.pickCut==='number'?o.pickCut:PK.hoaHongPhanTram/100;
const pickPaid=o=>!!(o&&o.want&&o.pickFee&&!o.pickRef&&o.dId===o.want); // phí chọn tài xế nằm trong cước (đúng tài xế được chọn chạy)
const pickRfd=o=>!!(o&&o.pkRf&&o.pkRf.st==='Đã hoàn'); // NVC đã hoàn phí chọn tài xế vì phục vụ kém
// Phần tài xế hưởng: tính trên phí đầy đủ (cả phần ưu đãi khách quen NVC chịu); bằng 0 khi NVC hoàn phí cho khách.
const pickShare=o=>pickPaid(o)&&!pickRfd(o)?chia(o,o.pickFee+(o.pickDisc||0),pickCut(o)):0;
// Khách huỷ đơn có chọn tài xế: trước khi tài xế được chọn nhận → hoàn đủ; sau khi nhận / xác nhận lịch → giữ lại (100 − huyHoanPhanTram)% phí chọn bù cho tài xế.
// Chỉ áp dụng khi khách trả qua app (tiền mặt chưa thu được nên không giữ). Trả về {fee, keep, back}.
function pickCancel(o){const f=o&&o.want&&o.pickFee&&!o.pickRef&&o.dId===o.want&&!thang(o)?o.pickFee:0,keep=f?Math.round(f*(1-PK.huyHoanPhanTram/100)/1000)*1000:0;return {fee:f,keep,back:f-keep}}
const pkKeepShare=o=>o&&o.cancel&&o.pkKeep?chia(o,o.pkKeep,pickCut(o)):0; // phần tài xế được bù khi khách huỷ
// Tài xế tắt nhận khách chọn riêng (d.pkOff) thì không hiện trong danh sách chọn; d.areas: khu vực hay chạy (chuỗi, ngăn bởi dấu phẩy)
const areasOf=d=>String((d&&d.areas)||'').split(/[,;]/).map(s=>s.trim()).filter(Boolean);
const areaHit=(d,txt)=>{const t=String(txt||'').toLowerCase();return areasOf(d).find(a=>t.includes(a.toLowerCase()))||''};
// Bảng kê tuần (thứ Hai 0:00 → thứ Hai tuần sau). wk = thời điểm đầu tuần (ms).
const weekOf=t=>{const d=new Date(t);d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d.getTime()};
const doneT=o=>(o.ts&&o.ts[4])||o.t;
// Bảng kê tuần của tài xế (weekStmt, stmtCsv) nằm ở vc-ops.js
// Ưu đãi khách quen: số chuyến đã xong của khách uid với tài xế id
const tripsWith=(uid,id,list)=>uid?(list||hist()).filter(o=>o.uid===uid&&o.drv&&o.drv[3]===id&&stage(o)===4).length:0;
const pickDiscFor=(uid,id,list)=>{const u=uid&&users()[uid];return u&&(u.fav||[]).includes(id)&&tripsWith(uid,id,list)>=PK.quenSoChuyen?Math.min(PK.quenGiam,PK.phi):0};
// Số phút giữ đơn cho tài xế được chọn: đặt trước giờ thì giữ tới trước giờ đón giuTruocGio giờ
const pickHoldMin=at=>at?Math.max(PK.giuPhut,Math.floor((at-PK.giuTruocGio*3600e3-Date.now())/60000)):PK.giuPhut;
// Đánh giá gần nhất của tài xế (bỏ đánh giá đã gỡ); trả lời của tài xế bị NVC ẩn thì không kèm
function drvReviews(id,n,list){return (list||hist()).filter(o=>o.drv&&o.drv[3]===id&&o.rate&&!rateRemoved(o)&&stage(o)===4).sort((a,b)=>b.t-a.t).slice(0,n||99)
  .map(o=>({id:o.id,t:o.t,star:o.rate.star,tags:o.rate.tags||[],msg:o.rate.msg||'',pick:o.want===id,reply:o.rate.reply&&o.rate.reply.st!=='Đã ẩn'?o.rate.reply.x:''}))}
// NVC duyệt yêu cầu hoàn phí chọn tài xế (o.pkRf = {why,t,st,drv?,reply?}): ok → hoàn vào Ví NVC của khách
function pickRefund(id,ok,reply){const a=orders(),o=a.find(x=>x.id===id);if(!o||!o.pkRf||o.pkRf.st!=='Chờ duyệt')return false;
  o.pkRf.st=ok?'Đã hoàn':'Từ chối';o.pkRf.reply=reply||'';o.pkRf.done=Date.now();
  if(ok){const f=o.pickFee||0;o.pkRf.a=f;if(o.uid)updUser(o.uid,u=>{u.pays=u.pays||{};u.pays.wallet=(u.pays.wallet||0)+f;u.pays.tx=[{t:Date.now(),x:'Hoàn phí chọn tài xế (phục vụ chưa tốt) đơn '+o.id,a:f},...(u.pays.tx||[])]})}
  saveOrders(a);return true}
// Trùng lịch: cùng tài xế có 2 chuyến đặt trước (đã nhận hoặc đang giữ riêng) cách nhau ít hơn thời gian chạy chuyến trước + 1 giờ
function pickClash(list){const L=(list||hist()).filter(o=>o.at&&!o.cancel&&o.at>Date.now()-3600e3&&stage(o)<4&&(o.dId||(o.want&&wantLeft(o)>0))),by={},out=[];
  L.forEach(o=>{const d=o.dId||o.want;(by[d]=by[d]||[]).push(o)});
  for(const d in by){const a=by[d].sort((x,y)=>x.at-y.at);for(let i=1;i<a.length;i++){const p=a[i-1],need=((p.km||0)/40+1)*3600e3+(p.cho?p.cho.n*864e5:0);if(a[i].at-p.at<need)out.push({d,a:p,b:a[i]})}}
  return out}
// Số chuyến đã xong trước đơn o của cùng khách với tài xế id (khách quen)
const repIdx=()=>ro('rq',()=>{const m={};for(const x of hist())if(x.uid&&x.drv&&stage(x)===4)(m[x.uid]=m[x.uid]||[]).push(x);return m});
const repeatN=(o,id,list)=>{id=id||o.dId||o.want;if(!id||!o.uid)return 0;return (list||repIdx()[o.uid]||[]).filter(x=>x.id!==o.id&&x.uid===o.uid&&x.drv&&x.drv[3]===id&&stage(x)===4&&x.t<o.t).length};
// Lý do tài xế không nhận đơn khách chọn
const PICK_WHY=['Đang chạy chuyến khác','Quá xa điểm đón','Đã nghỉ, không chạy nữa','Lý do khác'];
const wantLeft=o=>o.want&&!o.wantNo&&!o.dId?Math.ceil(((o.wantT||o.t)+(o.wantMin||PK.giuPhut)*60000-Date.now())/60000):0; // phút còn giữ đơn cho tài xế được chọn
const canSee=(d,o)=>canTake(d,o)&&!(o.fd&&(!(o.paid||o.fd.tm)||o.fd.st==='cho'))&&(wantLeft(o)<=0||o.want===d.id)&&!qLocked(d)&&!blkOf(o.uid).includes(d.id)&&!(d.blkU||[]).includes(o.uid);
// Phí chọn tài xế (gia-cuoc.json › chonTaiXe.phi, mặc định 500.000 đ) cộng vào cước, lưu ở o.pickFee.
// Tài xế khác nhận đơn (tài xế được chọn bận hoặc hết giờ giữ đơn) → bỏ khoản phí này: trừ khỏi cước, khách trả qua app thì hoàn vào Ví NVC.
const PICK_FEE0=500000,PICK_LINE='Phí chọn tài xế';
function pickMiss(o,d){if(!o.want||!o.pickFee||o.pickRef||o.cancel||(d&&d.id===o.want))return false;const f=o.pickFee;
  o.total-=f;o.sub=(o.sub||0)-f;o.lines=(o.lines||[]).filter(l=>!String(l[0]).startsWith(PICK_LINE));o.pickRef=Date.now();
  const back=!thang(o);
  if(back&&o.uid)updUser(o.uid,u=>{u.pays=u.pays||{};u.pays.wallet=(u.pays.wallet||0)+f;u.pays.tx=[{t:Date.now(),x:'Hoàn phí chọn tài xế đơn '+o.id,a:f},...(u.pays.tx||[])]});
  o.chat=[...(o.chat||[]),{f:'d',x:`Tài xế ${o.wantN||''} bạn chọn không nhận được${o.wantWhy?' ('+o.wantWhy.toLowerCase()+')':''}. NVC ${back?'đã hoàn '+fmt(f)+' phí chọn tài xế vào Ví NVC':'đã bỏ '+fmt(f)+' phí chọn tài xế, bạn trả ít hơn'}.${d?` Tài xế ${d.n} sẽ phục vụ bạn.`:' NVC đang tìm tài xế khác cho bạn, hoặc bạn tự chọn tài xế khác trong màn theo dõi đơn.'}`,t:Date.now()}];return true}
// Khách chọn lại tài xế khác khi tài xế đã chọn không nhận (đơn chưa có tài xế, phí đã hoàn/bỏ). Trả về lỗi (chuỗi) hoặc ''.
// Thu lại phí chọn tài xế: tiền mặt thì cộng vào cước; trả qua app thì trừ Ví NVC (ví không đủ thì báo lỗi).
function pickAgain(id,d){let err='';const a=orders(),o=a.find(x=>x.id===id);
  if(!o||o.cancel||o.dId||!o.want||!(o.pickRef||o.wantNo))return 'Đơn này không chọn lại tài xế được nữa.';
  if(d.id===o.want||(o.wantHist||[]).some(h=>h.id===d.id))return 'Tài xế này đã không nhận đơn của bạn.';
  const f=PK.phi,back=!thang(o);
  if(back&&o.uid){const u=users()[o.uid],w=(u&&u.pays&&u.pays.wallet)||0;if(w<f)return `Ví NVC còn ${fmt(w)}, chưa đủ ${fmt(f)} phí chọn tài xế. Nạp thêm ví hoặc để NVC tự tìm tài xế.`;
    updUser(o.uid,u=>{u.pays.wallet-=f;u.pays.tx=[{t:Date.now(),x:'Phí chọn lại tài xế đơn '+o.id,a:-f},...(u.pays.tx||[])]})}
  if(!o.pickRef){o.total-=o.pickFee||0;o.sub=(o.sub||0)-(o.pickFee||0);o.lines=(o.lines||[]).filter(l=>!String(l[0]).startsWith(PICK_LINE))}
  o.wantHist=[...(o.wantHist||[]),{id:o.want,n:o.wantN,why:o.wantWhy||'',t:Date.now()}];
  Object.assign(o,{want:d.id,wantN:d.n,wantNo:false,wantWhy:'',pickRef:0,wantT:Date.now(),wantMin:PK.giuPhut,pickFee:f,pickCut:PK.hoaHongPhanTram/100});
  o.total+=f;o.sub=(o.sub||0)+f;o.lines=[...(o.lines||[]),[`${PICK_LINE} ${d.n}`,f]];
  o.chat=[...(o.chat||[]),{f:'d',x:`Bạn đã chọn lại tài xế ${d.n}. NVC giữ ${isRide(o)?'chuyến':'đơn'} cho ${d.n} ${PK.giuPhut} phút.`,t:Date.now()}];
  saveOrders(a);return err}
// Gọi khi mở trang/vẽ lại: đơn đã hết giờ giữ cho tài xế được chọn (hoặc tài xế đó bấm không nhận, trả đơn) mà chưa hoàn phí → hoàn
function pickSweep(){const a=orders();let ch=false;for(const o of a)if(o.want&&o.pickFee&&!o.pickRef&&!o.cancel&&o.dId!==o.want&&wantLeft(o)<=0&&pickMiss(o,o.dId?{id:o.dId,n:o.drv?o.drv[0]:''}:null))ch=true;if(ch)saveOrders(a);return ch}
const earn=o=>money(o).inc; // tài xế nhận theo giá trước khuyến mãi, VC chịu phần giảm giá

// ---- Đối soát tiền giữa tài xế và công ty
// Khách trả tiền mặt (hoặc người nhận trả) → tài xế cầm tiền cước.
// Thu hộ (COD): công ty KHÔNG tham gia. Tài xế ứng tiền hàng cho người gửi lúc lấy hàng, thu lại của người nhận → không vào đối soát.
//   Phí thu hộ nằm trong cước; tài xế hưởng phần codDrv (mặc định 100%), không bị chia hoa hồng.
// Ví VC, chuyển khoản, thẻ, ví liên kết, công nợ doanh nghiệp → tiền về tài khoản công ty. Tiền bo khách trả qua app → về công ty.
// Mỗi đơn: net = tiền tài xế cầm − thu nhập tài xế. net > 0: tài xế nộp lại công ty. net < 0: công ty trả tài xế.
const CASH_PAY=['Tiền mặt','Người nhận trả','Chuyển khoản cho tài xế']; // chuyển khoản vào tài khoản riêng của tài xế: tài xế cầm tiền như tiền mặt
const isCash=o=>CASH_PAY.includes(o.pay);
const thang=o=>isCash(o)||o.pay==='Chuyển khoản'&&!o.paid; // khách trả thẳng tài xế: NVC chưa cầm đồng nào nên không hoàn, không trừ vào ví
const traQuan=o=>o.fd&&o.fd.tq?o.fd.tien:0; // đơn món: tài xế trả quán lúc lấy, thu lại của khách. Khách bỏ đơn thì NVC bù cho tài xế
function money(o){const cf=o.codFee||0,cd=o.codDrv??cf,rf=o.ret&&o.ret.done?o.ret.fee||0:0,pf=pickPaid(o)?o.pickFee:0,W=o.wait&&o.wait.fee||0,wf=chia(o,W),bt=o.bot||0,A=o.total+(o.disc||0)-(o.hmTx||0)-cf-pf-bt,vat=vatIn(o,A)+vatIn(o,rf)+vatIn(o,W)+(pickShare(o)?vatIn(o,pf+(o.pickDisc||0)):0),fee=chia(o,A)+pickShare(o)+chia(o,rf)+wf+bt,tip=(o.rate&&o.rate.tip)||0,cl=o.claim&&o.claim.st==='Đã bồi thường'?o.claim.drv||0:0,L2=o.lan2&&o.lan2.st==='ok'?o.lan2:{},cash=(isCash(o)?o.fd&&o.vang?0:due(o)-(L2.how==='vi'?L2.fee:0):(o.botCk?0:bt)+(L2.how==='mat'?L2.fee:0))+rf+(W&&o.wait.cash?W:0),cod=o.cod||0;
  return {vat,fee,tip,cd,rf,wf,cl,inc:fee+tip+cd-cl,cash,cod,hold:cash-traQuan(o),net:cash-traQuan(o)-fee-tip-cd+cl}}
// Giá theo nhu cầu (› nhuCau): đơn chờ tài xế so với tài xế rảnh đang nhận đơn. Quản trị bật tay được (mưa, sự kiện) tới một giờ nhất định.
// Trả về {p: % tăng, auto, man, why, until, w: đơn chờ, f: tài xế rảnh, r: tỉ lệ}. Đơn hẹn giờ quá 30 phút không tính.
function surge(now){now=now||Date.now();const C=EX.nhuCau,O=orders(),M=load('vc_surge',null),man=M&&M.until>now?M.p:0,
  w=O.filter(o=>!o.cancel&&!o.dId&&o.manual&&(o.s||0)===0&&(!o.at||o.at<=now+18e5)).length,
  f=drivers().filter(d=>d.on&&!d.lock&&!O.some(x=>x.dId===d.id&&!x.cancel&&(s=>s>=1&&s<4)(stage(x)))).length,r=Math.round(w/Math.max(1,f)*10)/10,
  auto=w>=C.minDon&&r>=C.tiLe2?C.tang2:w>=C.minDon&&r>=C.tiLe1?C.tang1:0;
  return {p:C.toiDa>0?Math.min(C.toiDa,Math.max(auto,man)):0,auto,man,why:man?M.why||'':'',until:man?M.until:0,w,f,r}}
const drvDone=(id,list)=>(list||hist()).filter(o=>o.drv&&o.drv[3]===id&&stage(o)===4);
// Khoản nộp/trả: {id,t,a,how,st,note}. a > 0: tài xế nộp công ty. a < 0: công ty trả tài xế. st: Chờ xác nhận | Đã xác nhận | Từ chối
// luc: tính tiền thuê xe tới lúc này. Chuyến lúc thuê xe (o.thue) không tính thưởng.
function ledger(id,list,luc){const d=drivers().find(x=>x.id===id)||{},S=(d.settle||[]).slice().sort((x,y)=>y.t-x.t),done=drvDone(id,list);
  const kc=(list||hist()).filter(o=>o.cancel&&o.pkKeep&&o.dId===id); // bù phí chọn khi khách huỷ: NVC trả tài xế
  const rent=VC.thue?VC.thue.no(d,luc):0,W={};done.forEach(o=>{if(o.thue)return;const w=weekOf(doneT(o));W[w]=(W[w]||0)+1});const shift=shBonus(id,0,Infinity,list),bonus=Object.values(W).reduce((s,n)=>s+bonusFor(n),0)+shift; // thưởng tuần + thưởng ca trực: NVC trả tài xế
  const owe=done.reduce((s,o)=>s+money(o).net,0)-kc.reduce((s,o)=>s+pkKeepShare(o),0)-bonus+rent,ok=S.filter(x=>x.st==='Đã xác nhận'),wait=S.filter(x=>x.st==='Chờ xác nhận');
  const paid=ok.reduce((s,x)=>s+x.a,0);
  return {done,kc,bonus,shift,rent,S,owe,paid,wait:wait.reduce((s,x)=>s+x.a,0),bal:owe-paid}}
function addSettle(id,e){const a=drivers(),d=a.find(x=>x.id===id);if(!d)return;d.settle=[...(d.settle||[]),{id:'S'+Date.now().toString(36),t:Date.now(),...e}];saveDrivers(a)}
function setSettle(id,sid,fn){const a=drivers(),d=a.find(x=>x.id===id),x=d&&(d.settle||[]).find(y=>y.id===sid);if(x){fn(x);saveDrivers(a)}}
// Thông tin công ty nhận tiền (gia-cuoc.json › congTy ghi đè được)
const CTY0={"ten":"Công ty CP Ladacos Việt Nam","mst":"0106359504","diaChi":"14-15A, Tầng 7, Tòa nhà Charmvit, Số 117 Trần Duy Hưng, Phường Yên Hòa, Thành phố Hà Nội, Việt Nam","email":"ladacos2013@gmail.com","nganHang":{"ten":"VPBank – Chi nhánh Thăng Long","maBin":"970432","soTk":"61605789","chuTk":"CONG TY CP LADACOS VIET NAM"}};
const qrPay=(b,amt,info)=>`https://img.vietqr.io/image/${b.maBin}-${b.soTk}-compact2.png?amount=${Math.max(0,Math.round(amt))}&addInfo=${encodeURIComponent(info)}&accountName=${encodeURIComponent(b.chuTk)}`;

// Giờ giao dự kiến: VC hứa dư ra một chút để thường giao SỚM hơn hứa
// Trễ dưới ONTIME_MIN phút vẫn ghi là đúng hẹn. o.lateGift: mã xin lỗi của đơn cũ (từ bản 2.62.6 không còn tự tặng)
const ONTIME_MIN=15;
const doneAt=o=>stage(o)!==4?null:o.manual?((o.ts||[])[4]||null):(o.at||o.t)+4*SIM;
// Giờ kèm ngày khi không phải hôm nay: '21:00' hoặc '12:00 ngày 17/12'
const dueTxt=t=>{const a=new Date(t),b=new Date();return when(t).slice(0,5)+(a.toDateString()===b.toDateString()?'':` ngày ${pad(a.getDate())}/${pad(a.getMonth()+1)}`)};
// Ghép đơn: o.eta = hạn giao (21:00 trong ngày nếu đặt trước giờ chốt, không thì 12:00 hôm sau).
// Còn bao nhiêu phút đến hạn (âm = đã quá hạn); null nếu không phải đơn ghép
const dueLeft=o=>o.pool&&o.eta?Math.round((o.eta-Date.now())/60000):null;
// Hai đơn ghép cùng hướng: điểm lấy cách nhau ≤ 5 km và hướng đi lệch nhau ≤ 45°. o.geo = {a:[lat,lng] điểm lấy, b:[lat,lng] điểm giao cuối}
function sameWay(x,y){if(!x.geo||!y.geo)return false;const r=v=>v*Math.PI/180;
  const km=(p,q)=>{const dl=r(q[0]-p[0]),dg=r(q[1]-p[1]),h=Math.sin(dl/2)**2+Math.cos(r(p[0]))*Math.cos(r(q[0]))*Math.sin(dg/2)**2;return 2*6371*Math.asin(Math.sqrt(h))};
  const brg=g=>Math.atan2(r(g.b[1]-g.a[1])*Math.cos(r(g.a[0])),r(g.b[0]-g.a[0]))*180/Math.PI;
  const dif=Math.abs(((brg(x.geo)-brg(y.geo))%360+540)%360-180);return km(x.geo.a,y.geo.a)<=5&&dif<=45}
// ---- Giờ giao của đơn giao hàng: chỉ có sau khi tài xế đã lấy hàng, máy chủ tính lại theo vị trí và tốc độ thật của xe (server/nvc-gio.js)
// Đơn ghép có hạn riêng, đơn hẹn giao lại lần 2 theo giờ đã hẹn, đi xe theo giờ báo lúc đặt: vẫn dùng o.eta
const gioHang=o=>!isRide(o)&&!o.pool&&!(o.lan2&&o.lan2.st==='ok');
// Phút chạy. that: phút theo đường thật lưu lúc đặt (o.pdi; bỏ qua nếu vô lý). Không có thì 15 km đầu tính như trong phố, phần xa hơn tính như đường dài. Giống server/nvc-gio.js
const phutDi=(km,two,that,a)=>that>=km*.55&&that<=km*6+15?that:Math.min(km,15)*(a||(two?3:4))+Math.max(0,km-15)*(two?1.9:1.2);
// Mốc tính lúc vừa lấy hàng: dùng khi chưa có vị trí xe, và để biết giao sớm hay trễ. Chưa lấy hàng: 0
function gioMoc(o){if(!gioHang(o))return o.eta||0;if(!o.eta||stage(o)<2)return 0;const t=o.manual?+(o.ts||[])[2]:0,k=+o.km;if(!t||!k)return o.eta||0;return t+Math.ceil((phutDi(k,o.vid==='bike'||o.vid==='xm',+o.pdi)+((o.drops||[]).length-1)*8+5)*1.2/5)*5*60000}
// Hạn để NVC theo dõi đơn trễ: chưa lấy hàng thì theo giờ ước tính lúc đặt (khách không thấy giờ này)
const hanGiao=o=>gioMoc(o)||o.eta||0;
// Chữ hiện giờ giao, giờ đến nơi (etaNote, etaBig) nằm ở vc-gio.js
// Thời lượng dễ đọc: '25 phút', '1 giờ 5 phút', '2 giờ'
const dur=m=>m>=60?`${Math.floor(m/60)} giờ${m%60?' '+m%60+' phút':''}`:`${m} phút`;
// Link theo dõi cho người nhận: thông tin chính gói trong link để mở được trên máy khác
function b64e(o){return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function b64d(s){try{return JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g,'+').replace(/_/g,'/')))))}catch(e){return null}}
// noOtp: link in trên nhãn dán gói hàng, không kèm mã nhận hàng (ai cầm gói hàng cũng quét được)
// Khoá link theo dõi: có khoá này thì máy người nhận hỏi được trạng thái mới từ máy chủ (/api/theo)
function tkOf(o){if(!o.tk){o.tk=Array.from(crypto.getRandomValues(new Uint8Array(14)),b=>(b%36).toString(36)).join('');updOrder(o.id,x=>{if(x.tk)o.tk=x.tk;else x.tk=o.tk})}return o.tk}
function trackLink(o,i,noOtp){
  const snap={id:o.id,s:stage(o),t:o.t,kind:o.kind||'',pax:o.pax||0,from:o.from,a:(o.drops||[o.to])[i],rn:o.rcv?.[i]?.n||'',sn:o.sn||'',veh:o.veh,eta:gioMoc(o),otp:isRide(o)||noOtp?'':o.otp?.[i]||'',g:geoOk(o)?[o.gp[0],o.gp[i+1]].map(p=>p.map(v=>Math.round(v*1e4)/1e4)):null,cod:i===0?o.cod||0:0,fee:i===0&&o.pay==='Người nhận trả'?o.total:0,drv:o.drv?[o.drv[0],o.drv[1],o.drv[2]]:null};
  return new URL(`track.html?id=${encodeURIComponent(o.id)}&d=${i}&k=${tkOf(o)}${settings().lang==='en'?'&lang=en':''}#${b64e(snap)}`,location.href).href;
}

// Khuyến mãi mẫu
const PROMO0=[
  {code:'VCMOI',t:'pct',v:20,max:30000,min:0,first:true,on:true,d:'Giảm 20% đơn đầu tiên, tối đa 30.000 đ'},
  {code:'GIAM10K',t:'amt',v:10000,min:50000,on:true,per:3,d:'Giảm 10.000 đ cho đơn từ 50.000 đ, mỗi khách 3 lần'},
  {code:'XETAI50',t:'amt',v:50000,min:300000,veh:'truck',on:true,d:'Giảm 50.000 đ cho xe van, xe tải, đơn từ 300.000 đ'}];
function promos(){const p=load(K.promos,null);if(p)return p;save(K.promos,PROMO0);return structuredClone(PROMO0)}
const savePromos=a=>save(K.promos,a);
// Tìm mã: ưu tiên mã riêng của khách (quà giới thiệu, đổi điểm), sau đó mã chung
function findPromo(code,u){
  code=String(code||'').trim().toUpperCase();if(!code)return null;
  const vi=u?(u.vouchers||[]).findIndex(v=>v.code===code&&!v.used):-1;
  if(vi>=0)return {...u.vouchers[vi],vi};
  const p=promos().find(p=>p.code===code);return p?{...p}:null;
}
// Lịch khuyến mãi: p.from, p.to = 'YYYY-MM-DD'; p.dow = [thứ trong tuần, 0 = Chủ nhật], trống = mọi ngày. '' = đang chạy, 'soon' = chưa tới ngày, 'end' = hết hạn, 'dow' = hôm nay không áp dụng
const DOWN=['Chủ nhật','thứ 2','thứ 3','thứ 4','thứ 5','thứ 6','thứ 7'];
function promoWin(p,now=Date.now()){if(p.to&&now>new Date(p.to+'T23:59:59').getTime())return 'end';if(p.from&&now<new Date(p.from+'T00:00:00').getTime())return 'soon';return Array.isArray(p.dow)&&p.dow.length&&!p.dow.includes(new Date(now).getDay())?'dow':''}
function promoDisc(p,sub,vid,uOrders){
  if(!p)return {msg:'Mã không đúng hoặc không tồn tại'};
  if(p.on===false)return {msg:'Mã đã ngừng áp dụng'};
  const pw=promoWin(p);if(pw==='end')return {msg:'Mã đã hết hạn'};if(pw==='soon')return {msg:`Mã dùng được từ ngày ${p.from.slice(8)}/${p.from.slice(5,7)}`};if(pw)return {msg:`Mã chỉ dùng vào ${p.dow.map(d=>DOWN[d]).join(', ')}`};
  const used=(uOrders||[]).filter(o=>!o.cancel);
  if(p.first&&used.length)return {msg:'Mã chỉ dùng cho đơn đầu tiên'};
  if(p.veh==='truck'&&(vid==='bike'||RIDE_VEH.includes(vid)))return {msg:'Mã chỉ dùng cho giao hàng bằng xe van, xe tải'};
  if(p.veh==='bike'&&vid!=='bike')return {msg:'Mã chỉ dùng cho xe máy'};
  if(sub<(p.min||0))return {msg:`Đơn từ ${fmt(p.min)} mới dùng được mã này`};
  if(p.per&&p.vi==null&&used.filter(o=>o.promo===p.code).length>=p.per)return {msg:'Bạn đã dùng hết lượt của mã này'};
  let d=p.t==='pct'?sub*p.v/100:p.v;if(p.max)d=Math.min(d,p.max);d=Math.min(d,sub);
  return {d:vnd(d),p};
}

// Mã QR, nhãn, bảng kê in được nằm ở vc-print.js (tải khi bấm In, xem printDoc)
// Mã đơn đọc được từ nội dung QR (link theo dõi) hoặc chữ gõ tay
const qrOrderId=s=>{s=String(s||'').trim();try{const u=new URL(s);const id=u.searchParams.get('id');if(id)return id.toUpperCase()}catch(e){}const m=s.toUpperCase().match(/\b(VC\d{4,})\b/);return m?m[1]:''};
// ---- Bản đồ: nền VIETMAP + tuyến + điểm đánh dấu, vẽ bằng SVG. P = [{p:[lat,lng], k:'a'|'b'|'d'|'w', t, title}]
const MK={a:['#0b5cad','L'],b:['#c2410c','G'],d:['#12813f','🛵'],w:['#a16207','!'],f:['#475569','•']};
// Tiết kiệm dữ liệu: khách bật trong Cài đặt, hoặc máy đang bật tiết kiệm dữ liệu / mạng 2G. Bản đồ chỉ vẽ tuyến và điểm, bấm nút mới tải ảnh nền.
let nen=0;const lite=()=>{const v=settings().lite,c=navigator.connection;return v===true||(v!==false&&!!c&&(!!c.saveData||/2g/.test(c.effectiveType||'')))};
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-nen]');if(!b)return;nen=1;const g=b.parentNode.querySelector('svg.map .tl0');if(g)g.innerHTML=g.dataset.t;b.remove()});
// Nền bản đồ VIETMAP: nenT tạo thẻ nền cho khung (mức phóng, góc trái trên, cỡ), vc-vec.js tự thấy thẻ và vẽ vào. Không có máy chủ NVC (bản chạy thử) thì không có nền. Ảnh hỏng thì ẩn, không để hình ảnh lỗi phủ kín bản đồ
const coSrv=()=>{const s=window.VC&&window.VC.srv;return s&&s.on?s:null},nenK=(...a)=>a.map(v=>+v.toFixed(3)).join(),nenT=(z,x,y,w,h,m)=>`<image class="vn" data-f="${nenK(z,x,y,w,h)}"${m?' data-m="1"':''} preserveAspectRatio="none"/>`,nenC=()=>coSrv()?'© VIETMAP, OpenStreetMap':'';
const nenQ=()=>{const V=window.VC;if(V&&V.vec)V.vec.quet();else if(coSrv()&&document.querySelector('image.vn'))need('vc-vec.js').catch(()=>{})},nenF=(e,...a)=>{e.setAttribute('data-f',nenK(...a));nenQ()};
if(typeof MutationObserver!=='undefined')new MutationObserver(L=>{if(L.some(r=>r.addedNodes.length))nenQ()}).observe(document.documentElement,{childList:true,subtree:true});
document.addEventListener('error',e=>{if(e.target&&e.target.tagName==='image')e.target.style.display='none'},true);
function mapSvg(P,o){o=o||{};const W=o.w||640,H=o.h||300,pts=(P||[]).filter(x=>x&&x.p&&isFinite(x.p[0])&&isFinite(x.p[1]));if(!pts.length)return '';
  const L=(o.line||[]).filter(p=>p&&isFinite(p[0])&&isFinite(p[1])),all=pts.map(x=>x.p).concat(L),pad=36;
  const X=(lng,z)=>(lng+180)/360*256*2**z,Y=(lat,z)=>{const s=Math.sin(lat*Math.PI/180);return (0.5-Math.log((1+s)/(1-s))/(4*Math.PI))*256*2**z};
  const la=all.map(p=>p[0]),lo=all.map(p=>p[1]),a0=Math.min(...la),a1=Math.max(...la),o0=Math.min(...lo),o1=Math.max(...lo);let z=16;
  for(;z>3;z--)if(X(o1,z)-X(o0,z)<=W-2*pad&&Y(a0,z)-Y(a1,z)<=H-2*pad)break;
  const ox=(X(o1,z)+X(o0,z))/2-W/2,oy=(Y(a0,z)+Y(a1,z))/2-H/2,px=p=>[X(p[1],z)-ox,Y(p[0],z)-oy].map(v=>Math.round(v*10)/10),t=nenT(z,ox,oy,W,H);
  const ln=L.length>1?`<polyline points="${L.map(p=>px(p).join(',')).join(' ')}" fill="none" stroke="#0b5cad" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="${o.dash?'8 6':'none'}" opacity=".85"/>`:'';
  const mk=pts.map(x=>{const [c,s]=MK[x.k]||MK.f,[a,b]=px(x.p),r=x.k==='d'?14:11;return `<g class="mk mk-${x.k||'f'}"${x.cu?' opacity=".5"':''} transform="translate(${a} ${b})"><title>${esc(x.title||'')}</title><circle r="${r}" fill="${c}" stroke="#fff" stroke-width="3"/><text y="${x.k==='d'?5:4}" text-anchor="middle" font-size="${x.k==='d'?14:12}" font-weight="700" fill="#fff">${esc(x.t||s)}</text></g>`}).join('');
  const lt=lite()&&!nen;
  // Danh sách điểm bằng chữ ngay sau bản đồ cho trình đọc màn hình (ẩn trên màn hình)
  const li=pts.filter(x=>x.title).map(x=>`<li>${esc(x.title)}</li>`).join('');
  return `<svg class="map" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label||'Bản đồ')}" style="width:100%;height:auto;display:block;border-radius:12px"><rect width="${W}" height="${H}" fill="#e6edf2"/>${lt?`<g class="tl0" data-t="${esc(t)}"></g>`:t}${ln}${mk}<text x="${W-6}" y="${H-6}" text-anchor="end" font-size="11" fill="#222" stroke="#fff" stroke-width="3" paint-order="stroke">${nenC()}</text></svg>${lt?'<button type="button" class="link" data-nen style="min-height:44px">Hiện nền bản đồ</button>':''}${li?`<ul class="mapL" aria-label="${esc((o.label||'Bản đồ')+': các điểm')}" style="position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0">${li}</ul>`:''}`}
// Vị trí ước tính của tài xế (bản chạy thử chưa có GPS thật): đang tới điểm lấy thì đi dần từ chỗ cách khoảng 2 km; đang giao thì đi dần theo tuyến tới giờ dự kiến
function along(P,f){let k=pathKm(P)*Math.max(0,Math.min(1,f));for(let i=1;i<P.length;i++){const d=hav(P[i-1],P[i]);if(k<=d||i===P.length-1){const r=d?Math.min(1,k/d):1;return [P[i-1][0]+(P[i][0]-P[i-1][0])*r,P[i-1][1]+(P[i][1]-P[i-1][1])*r]}k-=d}return P[0]}
// Vị trí thật từ máy tài xế (máy chủ gửi về, tối đa 3 phút tuổi) thì dùng thay vị trí ước tính
const RP={},setPos=(id,x)=>{if(x&&x.p)RP[id]=x;else delete RP[id]},realPos=(o,now)=>{const r=o&&RP[o.id];return r&&(now||Date.now())-r.t<18e4?r.p:null};
// Mất tín hiệu quá 3 phút: giữ chỗ cuối cùng trong 1 tiếng, vẽ mờ và ghi rõ giờ
const lastPos=(o,now)=>{const r=o&&RP[o.id],k=r?(now||Date.now())-r.t:0;return r&&k>=18e4&&k<36e5?r:null};
const posTi=o=>{const l=lastPos(o);return realPos(o)?'Vị trí tài xế':l?`Vị trí tài xế lúc ${when(l.t).slice(0,5)}`:'Tài xế (vị trí ước tính)'};
const posTxt=o=>realPos(o)?'Vị trí tài xế gửi từ điện thoại, cập nhật mỗi 30 giây.':lastPos(o)?posTi(o)+'. Đang chờ vị trí mới.':coSrv()?'Máy tài xế chưa gửi vị trí.':'Vị trí tài xế là ước tính, cập nhật mỗi phút.';
function livePos(o,now){if(!geoOk(o))return null;now=now||Date.now();const s=stage(o),G=o.gp,T=o.ts||[];if(s===4)return G[G.length-1];if(s<1)return null;{const r=realPos(o,now)||(lastPos(o,now)||{}).p;if(r)return r}
  if(coSrv()&&s!==2)return null; // chạy thật mà máy tài xế chưa gửi vị trí: không vẽ xe ước tính
  if(s===1){const h=[...String(o.id)].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7),g=(h%360)*Math.PI/180;return along([[G[0][0]+0.014*Math.cos(g),G[0][1]+0.014*Math.sin(g)],G[0]],(now-(T[1]||now))/(12*60000))}
  if(s===2)return G[0];const R=[G[0],...seqOf(o).map(k=>G[k+1])],t0=T[3]||T[2]||now,end=o.eta&&o.eta>t0+60000?o.eta:t0+30*60000;return along(R,Math.min(.97,(now-t0)/(end-t0)))}
function orderMap(o,now,opt){if(!geoOk(o))return '';const s=stage(o),q=seqOf(o),R=isRide(o),multi=o.drops.length>1,P=[{p:o.gp[0],k:'a',t:R?'Đ':'L',title:(R?'Điểm đón: ':'Lấy hàng: ')+o.from}];
  q.forEach((k,i)=>P.push({p:o.gp[k+1],k:'b',t:multi?String(i+1):R?'Đ':'G',title:(R?'Điểm đến: ':'Giao: ')+o.drops[k]}));
  const v=s>=1&&s<4?livePos(o,now):null;if(v)P.push({p:v,k:'d',t:R?'🚗':'🛵',title:posTi(o),cu:!!lastPos(o)});
  return mapSvg(P,{line:[o.gp[0],...q.map(k=>o.gp[k+1])],label:`Bản đồ ${R?'chuyến':'đơn'} ${o.id}`,...(opt||{})})}
// ---- Khiếu nại bồi thường mở rộng: NVC hỏi thêm (st 'Cần bổ sung', c.ask), khách gửi thêm (c.add), tài xế giải trình (c.dx),
// khách khiếu nại lại một lần trong boiThuong.ngay ngày sau khi bị từ chối (c.ap)
function claimUpd(id,fn){const A=orders(),o=A.find(x=>x.id===id);if(!o||!o.claim)return false;if(fn(o.claim,o)===false)return false;saveOrders(A);return true}
const CLAIM_OPEN=['Chờ duyệt','Cần bổ sung'];
function claimAsk(id,ask){const ok=claimUpd(id,c=>{if(c.st!=='Chờ duyệt')return false;c.st='Cần bổ sung';c.ask={t:Date.now(),x:ask}}),o=ok&&orders().find(x=>x.id===id);
  if(o&&o.uid)updUser(o.uid,u=>{u.inbox=[{t:Date.now(),ti:`NVC cần thêm thông tin bồi thường đơn ${o.id}`,b:ask,rd:false},...(u.inbox||[])]});return ok}
const claimAdd=(id,x,pic)=>claimUpd(id,c=>{if(c.st!=='Cần bổ sung')return false;c.add=[...(c.add||[]),{t:Date.now(),x,pic:pic||null}];c.st='Chờ duyệt'});
const claimExplain=(id,dId,x)=>claimUpd(id,(c,o)=>{if(!o.drv||o.drv[3]!==dId||!CLAIM_OPEN.includes(c.st))return false;c.dx={t:Date.now(),x}});
const claimCanAppeal=o=>!!(o&&o.claim&&o.claim.st==='Từ chối'&&!o.claim.ap&&Date.now()-(o.claim.done||0)<=EX.boiThuong.ngay*864e5);
const claimAppeal=(id,x)=>claimUpd(id,(c,o)=>{if(!claimCanAppeal(o))return false;c.ap={t:Date.now(),x,prev:c.reply||''};c.st='Chờ duyệt';c.reply=''});
function claimStats(list,from,to){const L=(list||hist()).filter(o=>o.claim&&o.claim.t>=(from||0)&&o.claim.t<(to||Infinity)),P=L.filter(o=>o.claim.st==='Đã bồi thường'),by={},dr={};
  L.forEach(o=>{by[o.claim.kind]=(by[o.claim.kind]||0)+1;const d=o.drv&&o.drv[3];if(d){dr[d]=dr[d]||{id:d,n:o.drv[0],c:0,a:0};dr[d].c++;dr[d].a+=o.claim.drv||0}});
  const D=L.filter(o=>o.claim.done&&o.claim.st!=='Đã đóng');
  return {n:L.length,pend:L.filter(o=>CLAIM_OPEN.includes(o.claim.st)).length,paid:P.length,rej:L.filter(o=>o.claim.st==='Từ chối').length,amt:P.reduce((s,o)=>s+(o.claim.a||0),0),drv:P.reduce((s,o)=>s+(o.claim.drv||0),0),
    closed:L.filter(o=>o.claim.st==='Đã đóng').length,late:L.filter(o=>claimLate(o.claim)).length,avg:D.length?Math.round(D.reduce((s,o)=>s+workDays(o.claim.t,o.claim.done),0)/D.length*10)/10:null,
    kinds:Object.entries(by).sort((a,b)=>b[1]-a[1]),drivers:Object.values(dr).sort((a,b)=>b.c-a.c||b.a-a.a)}}
// Hạn xử lý khiếu nại (› boiThuong.hanXuLy ngày làm việc, bỏ thứ Bảy, Chủ nhật), tính từ lần khách gửi gần nhất (gửi, bổ sung, khiếu nại lại).
// Khiếu nại 'Cần bổ sung' mà khách không trả lời sau boiThuong.tuDong ngày thì tự đóng (st 'Đã đóng') và báo khách.
function workDays(a,b){const d=new Date(a),e=new Date(b);d.setHours(0,0,0,0);e.setHours(0,0,0,0);let n=0;while(d<e){d.setDate(d.getDate()+1);const w=d.getDay();if(w!==0&&w!==6)n++}return n}
const claimFrom=c=>Math.max(c.t||0,...(c.add||[]).map(x=>x.t||0),c.ap?c.ap.t:0);
const claimAge=(c,now)=>workDays(claimFrom(c),now||Date.now());
const claimLate=(c,now)=>!!c&&c.st==='Chờ duyệt'&&claimAge(c,now)>=EX.boiThuong.hanXuLy;
function claimSweep(now){now=now||Date.now();const N=EX.boiThuong.tuDong;if(!(N>0))return [];
  const ids=orders().filter(o=>o.claim&&o.claim.st==='Cần bổ sung'&&o.claim.ask&&now-o.claim.ask.t>N*864e5).map(o=>o.id);
  ids.forEach(id=>{if(!claimUpd(id,c=>{if(c.st!=='Cần bổ sung')return false;c.st='Đã đóng';c.done=now;c.reply=`Khách chưa bổ sung thông tin sau ${N} ngày`}))return;
    const o=orders().find(x=>x.id===id);if(o&&o.uid)updUser(o.uid,u=>{u.inbox=[{t:now,ti:`Đã đóng yêu cầu bồi thường đơn ${id}`,b:`NVC chưa nhận được thông tin bổ sung sau ${N} ngày nên đã đóng yêu cầu. Cần xem lại, bạn nhắn Hỗ trợ trong app.`,rd:false},...(u.inbox||[])]})});
  return ids}
// Quyền riêng tư, thời hạn lưu trữ, thu nhập tháng và thuế của tài xế nằm ở vc-ops.js (driver.html, admin.html nạp sẵn; app khách nạp khi cần)
// ---- Thông báo hệ thống: giờ yên lặng settings().quiet = 'HH-HH' (không kêu, không rung, không hiện thông báo; vẫn lưu vào hộp thư)
const quietNow=t=>{const q=String(settings().quiet||'').match(/^(\d{1,2})-(\d{1,2})$/);if(!q)return false;const h=new Date(t||Date.now()).getHours(),a=+q[1],b=+q[2];return a===b?false:a<b?h>=a&&h<b:h>=a||h<b};
function sysNotify(ti,b,url,force,acts,tag){if(!('Notification' in window)||Notification.permission!=='granted'||(!force&&(quietNow()||document.visibilityState==='visible')))return false;
  const ic=/driver\.html/.test(location.pathname)?'icon-d-192.png':'icon-192.png'; // app tài xế có biểu tượng riêng
  const o={body:b||'',icon:ic,badge:ic,tag:tag||(url||'')+ti,data:{url:new URL(url||location.href,location.href).href},...(acts?{actions:acts,requireInteraction:true}:{})},plain=()=>{try{const n=new Notification(ti,o);n.onclick=()=>{focus();location.href=o.data.url;n.close()}}catch(e){}};
  try{const sw=navigator.serviceWorker;(sw&&sw.getRegistration?sw.getRegistration():Promise.resolve(null)).then(r=>r?r.showNotification(ti,o):plain()).catch(plain)}catch(e){plain()}return true}

// Mở trang in (nhãn, bảng kê) trong tab mới
function openHtml(h){const w=open(URL.createObjectURL(new Blob([media.inline(h)],{type:'text/html'})),'_blank');if(!w)toast('Trình duyệt chặn cửa sổ mới. Cho phép cửa sổ bật lên để mở trang in.');return w}
// Tải thêm một file js khi cần (một lần): trang in, từ điển tiếng Anh cho trang in
const NEED={};
const need=s=>NEED[s]||(NEED[s]=new Promise((ok,no)=>{const go=()=>{const e=document.createElement('script');e.src=s;e.onload=()=>ok();e.onerror=()=>{delete NEED[s];e.remove();no(new Error(s))};document.head.appendChild(e)};if(enP&&!/^en/.test(s))enP.then(go);else go()}));
// In: mở tab ngay lúc bấm (để không bị chặn cửa sổ), tải vc-print.js rồi dựng trang. Đang dùng English thì tải en-p.js và dịch trang in.
// fn: 'labelHtml' | 'bizPrint' | 'drvMonthHtml'
function printDoc(fn,...a){const w=open('','_blank');if(!w){toast('Trình duyệt chặn cửa sổ mới. Cho phép cửa sổ bật lên để mở trang in.');return Promise.resolve(null)}
  const en=enOn()&&!!window.VCEN;try{w.document.title='NVC';w.document.body.innerHTML='<p style="font:16px system-ui,sans-serif;padding:24px">'+(en?'Preparing the print page…':'Đang chuẩn bị trang in…')+'</p>'}catch(e){}
  return Promise.all([need('vc-print.js'),en?need('en-p.js'):0,media.ready()]).then(()=>{let h=media.inline(window.VC[fn](...a));if(en)h=h.replace('<html lang="vi">','<html lang="en">');
    w.location.replace(URL.createObjectURL(new Blob([h],{type:'text/html'})));if(en)enDoc(w);return w}).catch(()=>{try{w.close()}catch(e){}toast('Không tải được trang in. Kiểm tra mạng rồi thử lại.');return null})}
function enDoc(w,n){n=n||0;try{const D=w.document;if(w.location.protocol==='blob:'&&D.readyState==='complete'&&D.body){VCEN.tr(D.body);const t=VCEN.t(D.title);if(t)D.title=t;D.body.dataset.en='1';return}}catch(e){}if(n<200)setTimeout(()=>enDoc(w,n+1),50)}
// Bản đồ chọn điểm (VC.mapPick) nằm ở vc-map.js, chỉ tải khi khách mở "Chọn điểm trên bản đồ"

// Khiếu nại, hỗ trợ
const tickets=()=>load(K.tickets,[]);
const saveTickets=a=>save(K.tickets,a);

// Cài đặt trên máy này
const SET0={notiOrder:true,notiPromo:true,sound:true,lang:'vi',theme:'auto',defVeh:'auto',sim:true,big:!/admin/.test(location.pathname)}; // chữ to bật sẵn, trừ trang quản lý
// Chạy với máy chủ thật (vc-srv.js): đơn do tài xế thật nhận nên luôn tắt tài xế mô phỏng
const srvOn=()=>!!(load('vc_srv',null)||{}).on;
const settings=()=>{const s={...SET0,...load(K.set,{})};if(srvOn())s.sim=false;return s};
function setSetting(k,v){save(K.set,{...load(K.set,{}),[k]:v})}
// Trợ năng: S.big = chữ to (phóng cả trang 125%), S.still = giảm chuyển động (tắt hiệu ứng; máy đặt "giảm chuyển động" thì cũng tắt)
const A11Y_CSS=`html.vc-big body{zoom:1.25}html.vc-big dialog{max-width:77vw!important;max-height:75dvh!important}html.vc-big .sheet .in{max-height:73vh}html.vc-big .nbn{width:min(500px,calc(80vw - 20px))}
html.vc-still *,html.vc-still *::before,html.vc-still *::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
.vc-sr{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap;margin:-1px;padding:0;border:0}`;
function applyTheme(){const S=settings(),h=document.documentElement,t=S.theme;if(t==='auto')delete h.dataset.theme;else h.dataset.theme=t;
  h.classList.toggle('vc-big',!!S.big);h.classList.toggle('vc-still',!!S.still);
  if(!document.getElementById('vcA11y')){const st=document.createElement('style');st.id='vcA11y';st.textContent=A11Y_CSS;document.head.appendChild(st)}}
// Đọc to cho trình đọc màn hình (vùng aria-live ẩn). Đổi nội dung sau một nhịp để câu giống lần trước vẫn được đọc.
function say(t){if(!document.body)return;let r=document.getElementById('srLive');
  if(!r){r=document.createElement('div');r.id='srLive';r.className='vc-sr';r.setAttribute('role','status');r.setAttribute('aria-live','polite');document.body.appendChild(r)}
  r.textContent='';setTimeout(()=>{r.textContent=t},60)}
// Trạng thái đơn đổi (tài xế nhận, đã lấy hàng, đang giao, đã giao, đã huỷ) thì đọc to. Lần gọi đầu chỉ ghi nhớ, không đọc.
const SAY0={};
function sayStages(list){const ch=[];for(const o of list){const l=label(o),p=SAY0[o.id];SAY0[o.id]=l;if(p!==undefined&&p!==l)ch.push(`Đơn ${o.id}: ${l}`)}
  if(ch.length)say(ch.join('. '));return ch}

// Số điện thoại Việt Nam
function normPh(s){let d=String(s||'').replace(/\D/g,'');if(d.startsWith('84')&&d.length===11)d='0'+d.slice(2);return d}
const validPh=s=>/^0[35789]\d{8}$/.test(normPh(s));
const showPh=s=>normPh(s).replace(/^(\d{4})(\d{3})(\d{3})$/,'$1 $2 $3');

// Thu nhỏ ảnh trước khi lưu
function shrink(file,max=480){const lt=lite();if(lt)max=Math.min(max,360);return new Promise(res=>{const img=new Image(),u=URL.createObjectURL(file);
  img.onload=()=>{const k=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=img.width*k;c.height=img.height*k;
    c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(u);res(c.toDataURL('image/jpeg',lt?.5:.6))};
  img.onerror=()=>{URL.revokeObjectURL(u);res(null)};img.src=u})}

function toast(t,ms=2400){document.querySelectorAll('.toast').forEach(x=>x.remove());const d=document.createElement('div');d.className='toast';d.setAttribute('role','status');d.textContent=t;document.body.append(d);setTimeout(()=>d.remove(),ms)}
// ---- Hướng dẫn lần đầu dùng app: hộp thoại vài bước S = [[biểu tượng, tiêu đề, nội dung]]; đã xem thì lưu localStorage[key].
// force = mở lại từ nút "?". Đóng bằng Bỏ qua, Esc hoặc xong bước cuối; trả tiêu điểm về chỗ cũ.
// Giữ phím Tab trong hộp thoại đang mở (Tab ở nút cuối quay về nút đầu, Shift+Tab ngược lại); trả về hàm thả ra,
// gọi khi đóng để đưa focus về nút đã mở hộp thoại. Chưa có ô nào được focus thì focus vào chính hộp thoại để trình đọc màn hình đọc tiêu đề.
const FOCUSABLE='a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
function trap(box){const op=document.activeElement,vis=x=>x.getClientRects().length>0;
  const key=e=>{if(e.key!=='Tab'||!document.contains(box))return;const F=[...box.querySelectorAll(FOCUSABLE)].filter(vis),a=F[0],z=F[F.length-1],c=document.activeElement;
    if(!F.length){e.preventDefault();return}if(!box.contains(c)||c===box){e.preventDefault();(e.shiftKey?z:a).focus();return}
    if(e.shiftKey&&c===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&c===z){e.preventDefault();a.focus()}};
  document.addEventListener('keydown',key,true);if(!box.contains(document.activeElement)){if(!box.hasAttribute('tabindex'))box.tabIndex=-1;box.focus({preventScroll:true})}
  return ()=>{document.removeEventListener('keydown',key,true);
    // Trang vẽ lại lúc hộp thoại đang mở thì nút cũ không còn: tìm nút mới cùng id
    const b=op&&op!==document.body&&(document.contains(op)?op:op.id&&document.getElementById(op.id));if(b&&b.focus)try{b.focus({preventScroll:true})}catch(e){}}}
// Phần vẽ hộp thoại nằm ở vc-tour.js, chỉ nạp khi cần (đã xem rồi thì không tải). Trả về true nếu sẽ mở hướng dẫn
function tour(key,S,force){if(!force&&localStorage.getItem(key))return false;need('vc-tour.js').then(()=>window.VC._tour(key,S,force),()=>{});return true}
const otp6=()=>String(Math.floor(100000+Math.random()*900000));
function dev(){let d=load(K.dev,null);if(!d){d='M'+Math.random().toString(36).slice(2,10);save(K.dev,d)}return d}
function devName(){const u=navigator.userAgent;
  const os=/iPhone|iPad/.test(u)?(/iPad/.test(u)?'iPad':'iPhone'):/Android/.test(u)?'Android':/Windows/.test(u)?'Windows':/Mac/.test(u)?'Mac':/Linux/.test(u)?'Linux':'Thiết bị';
  const br=/Edg\//.test(u)?'Edge':/Firefox\//.test(u)?'Firefox':/Chrome\//.test(u)?'Chrome':/Safari\//.test(u)?'Safari':'Trình duyệt';
  return os+' · '+br}

return {lite,store,media,surge,csvQ,ordersAll:hist,say,sayStages,SH_DAYS,shBlocks,shPeak,dKey,shT,shTrips,shState,shBonus,shReg,doneT,round1,CR_TAGS,custScore,custRate,custRateOpen,AUD,audit,auditLog,tour,trap,RET_CODES,retainSweep,retainStats,hav,geoOk,seqOf,stopDone,routeKm,routeOpt,setSeq,stopEta,routeLink,enOn,loadEn,pathKm,newId,bizDueAt,bizDue,bizLock,bizRemind,LOT_ST,lotSt,lotStats,lotCsv,RECUR_F,DOW_VI,recurTxt,recurNext,recurTpl,recurSweep,recurUpcoming,qrOrderId,need,printDoc,workDays,claimAge,claimLate,claimSweep,nenT,nenF,nenC,mapSvg,along,livePos,orderMap,claimAsk,claimAdd,claimExplain,claimCanAppeal,claimAppeal,claimStats,CLAIM_OPEN,quietNow,sysNotify,openHtml,drvLog,qLocked,qScore,blkOf,repCust,repN,claimCap,claimOpen,claimDone,memOn,memDisc,memBuy,memSweep,offRanges,offOf,offDisc,refSweep,DOCS,DOC_WARN,docState,docBlocked,docTxt,docReq,docOk,sosAdd,sosDone,rideNeed,rideLate,bizOf,mKey,bizOrders,bizMonths,bizSpent,setPos,lastPos,posTi,posTxt,realPos,bizCsv,STORE_MAX,ARCH,storeUse,archive,archiveOld,EX,setEx,exCfg,holidays,surOf,waitFee,waitClose,waitRate,bonusFor,bonusNext,pickCancel,pkKeepShare,areasOf,areaHit,weekOf,pickRfd,tripsWith,pickDiscFor,pickHoldMin,drvReviews,pickRefund,pickClash,setPick,pickCfg,pickRv,pickHiTxt,pickCut,pickPaid,pickShare,repeatN,PICK_WHY,pickAgain,PICK_FEE0,PICK_LINE,pickMiss,pickSweep,get PICK_KM(){return PK.tuKm},get PICK_MIN(){return PK.giuPhut},PICK_SORT,drvProfile,pickList,wantLeft,canSee,RSTEPS,TSTEPS,isTow,addBot,isRide,rideOpen,custRide,drvBusy,noDrop,RIDE_VEH,VEHN,canTake,doneAt,ONTIME_MIN,gioHang,gioMoc,phutDi,hanGiao,dur,dueTxt,dueLeft,sameWay,atLeft,AT_SOON,b64d,trackLink,rateRemoved,$,esc,vnd,fmt,load,save,K,FEE,chia,VERSION,srvOn,STEPS,SIM,stage,pad,when,day,stepName,label,orders,saveOrders,updOrder,users,updUser,putUser,delUser,
  due,stepsOf,choVe,choTxt,drivers,saveDrivers,drvStats,earn,retFeeOf,delivered,codBack,CASH_PAY,isCash,thang,traQuan,money,drvDone,ledger,addSettle,setSettle,CTY0,qrPay,promos,savePromos,findPromo,promoDisc,promoWin,DOWN,tickets,saveTickets,settings,setSetting,applyTheme,normPh,validPh,showPh,shrink,toast,otp6,dev,devName};
})();
