// Đồ ăn: tài khoản quán. Quán đăng nhập bằng mã gửi về số điện thoại (vai trò q), tự nhập hồ sơ và thực đơn; chủ NVC duyệt, đặt phần trăm từng quán.
// Bảng quan(id, ph, rec, t). Quy tắc nằm ở ../vc-quan-kt.js (dùng chung với bản chạy thử). Giấy phép của quán chỉ quán và quản trị xem được.
'use strict';
const KT=require('../vc-quan-kt.js');
module.exports=x=>{const {S,P,J,db,now,limit,audit,viewer,mHash,pushAdm,pushTo}=x;
  db.exec('CREATE TABLE IF NOT EXISTS quan(id TEXT PRIMARY KEY,ph TEXT UNIQUE NOT NULL,rec TEXT NOT NULL,t INTEGER)');
  const qPut=db.prepare('INSERT OR REPLACE INTO quan VALUES(?,?,?,?)'),M=new Map();for(const r of db.prepare('SELECT rec FROM quan').all()){const q=P(r.rec);if(q)M.set(q.id,q)}
  // Ảnh ai cũng xem được: ảnh quán, ảnh món
  let PUB=null;const pub=()=>{if(!PUB){PUB=new Set();for(const q of M.values()){PUB.add(q.img);for(const d of q.menu)if(d.img)PUB.add(d.img)}}return PUB},keys=()=>[...pub(),...[...M.values()].map(q=>q.giay).filter(Boolean)];
  const doc=k=>{const w=S.mGet.get(k);return w?w.d:''},pc=n=>String(n).replace('.',',');
  const bao=(v,q,e)=>{const Q=(title,body)=>pushTo('q:'+q.ph,{title,body,url:'quan.html',tag:'quan',icon:'icon-192.png'});
    if(v==='moi')pushAdm({title:KT.laCH(q)?'🛍️ Cửa hàng chờ duyệt':'🍜 Quán ăn chờ duyệt',body:`${q.n} · ${q.addr}. Xem hồ sơ và duyệt.`,url:'admin.html?tab=quan',tag:'quan'+q.id});
    else if(v==='bank')pushAdm({title:'🏦 Quán đổi tài khoản nhận tiền',body:`${q.n} vừa đổi tài khoản ngân hàng. Gọi quán xác nhận trước khi chuyển tiền.`,url:'admin.html?tab=quan',tag:'quanb'+q.id});
    else if(v==='duyet')Q('✅ Quán của bạn đã được duyệt','Kiểm tra thực đơn và giờ mở cửa trong trang quán.');
    else if(v==='no')Q('📝 Hồ sơ quán cần sửa',q.why);
    else if(v==='khoa')Q('🔒 Quán của bạn đang tạm khoá',q.why);
    else if(v==='mokhoa')Q('🔓 Quán của bạn đã được mở lại','Kiểm tra thực đơn và giờ mở cửa trong trang quán.');
    else if(v==='pct')Q('💰 NVC đổi phí hoặc kỳ trả tiền của quán',`Phí ${pc(q.pct)}% tiền món · Trả tiền: ${KT.KY[q.ky]}`)};
  const kho=w=>({now,all:()=>[...M.values()],get:id=>M.get(id)||null,byPh:ph=>[...M.values()].find(q=>q.ph===ph)||null,put:q=>{qPut.run(q.id,q.ph,J(q),now());M.set(q.id,q);PUB=null},cfg:()=>P((S.kvGet.get('quancfg')||{}).v),setCfg:c=>S.kvPut.run('quancfg',J(c)),
    anh:d=>{if(typeof d!=='string'||d.length>1.5e6||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(d)||limit('qanh:'+w.q,400,864e5))return '';const k=mHash(d);if(!S.mHas.get(k))S.mPut.run(k,d,now(),'q:'+w.q);return k},xemAnh:doc,bao,nk:audit});
  function api(b){const {v}=viewer(b&&b.toks);if(b&&b.ql){if(!v.a||v.a.role==='dp')return [v.a?403:401,{err:v.a?'chu':'login'}];const w={a:v.a.u,chu:v.a.role==='chu',tien:v.a.role==='kt'};return KT.quanTri(kho(w),w,b)}
    if(!v.q)return [401,{err:'login'}];const w={q:v.q};if(b.op!=='xem'&&limit('qop:'+v.q,300,6e5))return [429,{err:'wait'}];return KT.quan(kho(w),w,b)}
  // Ảnh công khai, trả về đúng dạng ảnh để trình duyệt giữ lại
  function anh(k){if(!pub().has(k))return null;const m=/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(doc(k));return m?{type:m[1],buf:Buffer.from(m[2],'base64')}:null}
  const K0=kho({q:'may'});return {api,anh,keys,all:K0.all,get:K0.get,put:K0.put}};
