// Giữ tài xế online và không để lỡ đơn:
// 1) Lâu không mở app: hỏi "Còn nhận đơn không?" trước khi tắt nhận đơn. Trả lời ngay trên thông báo (mã dùng một lần) hoặc mở app.
// 2) Đơn mới chưa ai nhận: 30 giây báo lại một lần, tối đa 3 lần, bỏ qua người đã thấy trong app hoặc đã bấm Bỏ qua.
// 3) Quản lý xem tài xế nào có máy nhận được thông báo.
'use strict';
const crypto=require('crypto'),CHO=15*6e4,LAI=3e4,LAN=3;
module.exports=x=>{const {S,P,row,recOf,now,last,isOpen,pushTo,pushNew,en}=x,HOI=new Map(),MOI=new Map(),THAY=new Map();
  // Trả về true: đang chờ trả lời, chưa tắt. false: hết giờ chờ, hoặc máy không nhận được thông báo nên không hỏi được
  function hoi(d,t){const a=HOI.get(d.id);if(a&&a.t>=last(d.id)){if(t-a.t<CHO-6e4)return true;HOI.delete(d.id);return false}
    if(!S.pOf.all(d.id).length)return false;const k=crypto.randomBytes(16).toString('hex');HOI.set(d.id,{t,k});
    pushTo(d.id,{title:'🟢 Bạn còn nhận đơn không?',body:'Bấm Còn nhận hoặc mở app để online tiếp. Không trả lời trong 15 phút thì máy chủ tắt nhận đơn.',url:'driver.html?go=new',tag:'con',icon:'icon-d-192.png',vib:[400,200,400,200,400],k,ttl:900,acts:[{action:'con',title:'Còn nhận'}]});return true}
  // Bấm Còn nhận trên thông báo: không cần mở app
  function con(k){k=String(k||'');for(const [id,a] of HOI)if(a.k===k){HOI.delete(id);const d=recOf(row('drivers',id));if(!d||!d.on||d.lock||now()-a.t>CHO+6*6e4)break;x.thay(id);
      const m={title:'✅ Bạn đang online',body:'Có đơn là máy báo. Không chạy nữa thì mở app tắt nhận đơn.'};return [200,{ok:true,...(S.pAll.all().some(r=>r.did===id&&(P(r.sub)||{}).en)?en(m):m)}]}
    return [404,{err:'old'}]}
  const moi=(L,rel)=>{const t=now();for(const o of L)if(o&&!o.gi)MOI.set(o.id,{t,l:t,n:0,rel:!!rel})};
  // Người đã mở app sau khi đơn được báo thì app đã tự kêu, không báo lại
  const bo=(d,o)=>{const e=MOI.get(o.id);return !!e&&((THAY.get(d.id)||0)>e.t||(d.miss||[]).some(m=>m&&m.id===o.id))};
  function nhac(t=now()){let n=0;for(const [id,e] of MOI){const o=recOf(row('orders',id));if(!isOpen(o)||e.n>=LAN||t-e.t>10*6e4){MOI.delete(id);continue}if(t-e.l<LAI)continue;e.n++;e.l=t;n++;pushNew([o],e.rel,true)}return n}
  const ds=()=>[...new Set(S.pAll.all().map(r=>String(r.did)).filter(z=>!z.includes(':')))];
  return {hoi,con,moi,bo,nhac,ds,vis:id=>THAY.set(id,now())}};
