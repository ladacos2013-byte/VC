// Giữ tài xế online và không để lỡ đơn:
// 1) Lâu không mở app: hỏi "Còn nhận đơn không?" trước khi tắt nhận đơn. Trả lời ngay trên thông báo (mã dùng một lần) hoặc mở app.
// 2) Đơn mới chưa ai nhận: kêu lại như chuông gọi (8 giây một lần, 5 lần), rồi 30 giây một lần, 3 lần. Bỏ qua người đã thấy trong app hoặc đã bấm Bỏ qua.
//    Nhờ vậy tài xế đang chơi game, lướt web vẫn nghe. Bấm Bỏ qua trên thông báo là thôi kêu, không phải mở app.
// 3) Quản lý xem tài xế nào có máy nhận được thông báo.
'use strict';
const crypto=require('crypto'),CHO=15*6e4,GAN=5,LAN=8,LAI=n=>n<GAN?8e3:3e4;
module.exports=x=>{const {S,P,row,recOf,now,last,isOpen,pushTo,pushNew,en,store}=x,BI=crypto.randomBytes(32),ky=(d,o)=>crypto.createHmac('sha256',BI).update(d+'|'+o).digest('hex').slice(0,32),HOI=new Map(),MOI=new Map(),THAY=new Map();
  // Trả về true: đang chờ trả lời, chưa tắt. false: hết giờ chờ, hoặc máy không nhận được thông báo nên không hỏi được
  function hoi(d,t){const a=HOI.get(d.id);if(a&&a.t>=last(d.id)){if(t-a.t<CHO-6e4)return true;HOI.delete(d.id);return false}
    if(!S.pOf.all(d.id).length)return false;const k=crypto.randomBytes(16).toString('hex');HOI.set(d.id,{t,k});
    pushTo(d.id,{title:'🟢 Bạn còn nhận đơn không?',body:'Bấm Còn nhận hoặc mở app để online tiếp. Không trả lời trong 15 phút thì máy chủ tắt nhận đơn.',url:'driver.html?go=new',tag:'con',icon:'icon-d-192.png',vib:[400,200,400,200,400],k,ttl:900,acts:[{action:'con',title:'Còn nhận'}]});return true}
  // Bấm Còn nhận trên thông báo: không cần mở app
  // Mã của nút Bỏ qua: đúng tài xế, đúng đơn; máy chủ khởi động lại thì hết hạn và máy mở app như cũ
  const maBo=(d,o)=>[d,o,ky(d,o)].join('|');
  function boQua(k){const [d,o,m]=k.split('|');if(m!==ky(d,o))return [404,{err:'old'}];const w=row('drivers',d),z=recOf(w);if(z&&!(z.miss||[]).some(e=>e&&e.id===o))store('drivers',d,{...z,miss:[...(z.miss||[]),{t:now(),id:o}].slice(-100)},'d:'+d,w);return [200,{ok:true}]}
  function con(k){k=String(k||'');if(k.includes('|'))return boQua(k);for(const [id,a] of HOI)if(a.k===k){HOI.delete(id);const d=recOf(row('drivers',id));if(!d||!d.on||d.lock||now()-a.t>CHO+6*6e4)break;x.thay(id);
      const m={title:'✅ Bạn đang online',body:'Có đơn là máy báo. Không chạy nữa thì mở app tắt nhận đơn.'};return [200,{ok:true,...(S.pAll.all().some(r=>r.did===id&&(P(r.sub)||{}).en)?en(m):m)}]}
    return [404,{err:'old'}]}
  const moi=(L,rel)=>{const t=now();for(const o of L)if(o&&!o.gi)MOI.set(o.id,{t,l:t,n:0,rel:!!rel})};
  // Người đã mở app sau khi đơn được báo thì app đã tự kêu, không báo lại
  const bo=(d,o)=>{const e=MOI.get(o.id);return !!e&&((THAY.get(d.id)||0)>e.t||(d.miss||[]).some(m=>m&&m.id===o.id))};
  function nhac(t=now()){let n=0;const G=[[],[]];for(const [id,e] of MOI){const o=recOf(row('orders',id));if(!isOpen(o)||e.n>=LAN||t-e.t>10*6e4){MOI.delete(id);continue}if(t-e.l<LAI(e.n))continue;e.n++;e.l=t;n++;G[+e.rel].push(o)}G.forEach((L,i)=>L.length&&pushNew(L,!!i,true));return n}
  const ds=()=>[...new Set(S.pAll.all().map(r=>String(r.did)).filter(z=>!z.includes(':')))];
  return {hoi,con,maBo,moi,bo,nhac,ds,vis:id=>THAY.set(id,now())}};
