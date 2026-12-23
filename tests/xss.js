// Kiểm thử bảo mật: chèn mã độc (XSS) vào mọi chuỗi người dùng nhập trong dữ liệu đã lưu (đơn, khách, tài xế,
// khiếu nại, khuyến mãi, nhật ký, nhân viên quản trị), rồi đi qua mọi màn hình của app khách, trang theo dõi đơn,
// app tài xế và mọi thẻ quản trị. Thêm một đường link theo dõi đơn giả mạo (mọi trường đều là mã độc).
// Mã độc nào chạy được là lỗi: in ra màn hình, đoạn HTML chứa nó, và thoát với mã 1.
// Chạy: python3 -m http.server 8765 & rồi node tests/xss.js (khoảng 4 phút).
const {chromium}=require('playwright');
const {seedEn,SCREENS}=require('./en-scan.js');const {scanDA}=require('./en-scan-da.js');
const B='http://localhost:8765/';
const INIT=()=>{window.__xss=(n,el)=>{const c=el&&el.parentElement?el.parentElement.outerHTML.slice(0,300):'';console.log('XSSHIT '+n+' @ '+location.pathname+' :: '+(window.__scr||'')+' :: '+c)};
  const P1='<img src=x onerror=__xss("tag",this)>',P2='"\'><svg onload=__xss("attr",this)>';
  // Trường dạng liệt kê (trạng thái, cách trả tiền...), số điện thoại, mã đơn giữ nguyên để app chạy đúng
  const SKIP=/^(id|uid|dId|ph|sp|rp|p|s|st|pay|by|kind|role|veh|vid|svc|how|lang|k|key|mode|type|t|tbl|act|v|ref|refBy|code|dt|b|u|plate|want|wantN|biz|lot|promo|ret|mstSt|seg|tab|cat|tags|ok|id2|mst|unit|dob|th|sim|theme|big|dk)$/;
  const walk=(x,k)=>{if(typeof x==='string'){if(SKIP.test(k||'')||/[<>"']/.test(x)||/^VC\d|^D\d+$|^0\d{9}$|^\d|^#|^https?:/.test(x)||x.length<2)return x;
      return x+([...x].reduce((a,c)=>a+c.charCodeAt(0),0)%2?P2:P1)}
    if(Array.isArray(x))return x.map(v=>walk(v,k));if(x&&typeof x==='object'){const o={};for(const [kk,v] of Object.entries(x))o[kk]=walk(v,kk);return o}return x};
  const KEYS=/^vc_(orders|users|drivers|tickets|promos|audit|admin)$/,set=Storage.prototype.setItem;
  Storage.prototype.setItem=function(k,v){if(KEYS.test(k)){try{const j=JSON.parse(v);if(j&&typeof j==='object')v=JSON.stringify(k==='vc_admin'?{...j,staff:walk(j.staff||[],'staff')}:walk(j,''))}catch(e){}}return set.call(this,k,v)}};
(async()=>{const b=await chromium.launch(),all=[];const _nc=b.newContext.bind(b);
  b.newContext=async o=>{const c=await _nc(o);await require('./gates-off.js')(c);await c.route(/tile\.openstreetmap|img\.vietqr/,r=>r.fulfill({status:200,contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGO4/+IOAAVNAqRW9JQaAAAAAElFTkSuQmCC','base64')}));
    await c.addInitScript(INIT);c.on('page',p=>p.on('console',m=>{if(/^XSSHIT/.test(m.text()))all.push(m.text())}));return c};
  // PART=1 nửa đầu màn hình app khách; PART=3 nửa sau và trang theo dõi; PART=2 app tài xế và quản trị (GitHub chạy 3 phần song song). Không đặt thì chạy hết
  const PART=process.env.PART;
  // 1. App khách: mọi màn hình trong bộ quét tiếng Anh, rồi trang theo dõi đơn
  if(PART!=='2'){const h=Math.ceil(SCREENS.length/2),SC=PART==='1'?SCREENS.slice(0,h):PART==='3'?SCREENS.slice(h):SCREENS;const ctx=await b.newContext({viewport:{width:390,height:844}}),p=await ctx.newPage();p.setDefaultTimeout(5000); // màn nào không tới được thì bỏ nhanh, khỏi chờ 30 giây
   await p.goto(B+'index.html');await p.evaluate(seedEn);
   await p.evaluate(()=>{for(const k of ['vc_orders','vc_users','vc_drivers'])if(localStorage.getItem(k))localStorage.setItem(k,localStorage.getItem(k))});await p.reload();await p.waitForTimeout(1000);
   let n=0;for(const [nm,f] of SC){await p.evaluate(x=>window.__scr=x,nm);try{await f(p);n++}catch(e){}await p.waitForTimeout(250)}
   console.log('app khách: đã qua',n,'/',SC.length,'màn hình');
   if(n<SC.length*0.7) // cả bộ 37 màn hình đi được 32 (5 màn cần trạng thái mà bộ quét chưa dựng); chia đôi thì nửa sau 13/18{console.log('✗ đi được quá ít màn hình, bài thử không đáng tin');process.exitCode=1}
   if(PART!=='1'){const t=await ctx.newPage();await t.goto(B+'track.html?id=VC500001');await t.waitForTimeout(1500);
   // Link theo dõi giả mạo: mọi trường của bản tóm tắt trong link (sau dấu #) là mã độc, kể cả trường số
   for(const all_ of [false,true]){const u=await t.evaluate(A=>{const P='<img src=x onerror=__xss("link",this)>';
     const o={id:'NVC1',from:'A',to:'B',drops:['B','C'],sn:'S',sp:'0900000000',rn:'R',rp:'0911111111',what:'W',veh:'Xe máy',s:2,t:Date.now(),fee:30000,cod:100000,pf:5000,pfr:1,wantN:'K',want:'D1',drv:['Khoa','0912','59A','D1'],otp:'1234',note:'N',km:3,pay:'Tiền mặt',svc:'ride',pax:2,lug:1,at:Date.now()+9e5,cancel:{why:'x'},nok:{why:'y'}};
     const z=v=>Array.isArray(v)?v.map(z):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,z(x)])):(typeof v==='string'||A)?P:v;
     return 'track.html?id=ZZ&d=0#'+btoa(unescape(encodeURIComponent(JSON.stringify(z(o))))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')},all_);
     await t.goto(B+u);await t.waitForTimeout(800)}}
   await ctx.close()}
  // 2. App tài xế và mọi thẻ quản trị
  if(!PART||PART==='2')await scanDA(b,B);
  await b.close();
  const U=[...new Set(all)];
  console.log(U.length?'\n✗ Mã độc chạy được:\n'+U.join('\n'):'\n✓ không có mã độc nào chạy');
  console.log(`\n${U.length?0:1} đạt, ${U.length} lỗi`);if(U.length)process.exitCode=1})().catch(e=>{console.error(e);process.exit(1)});
