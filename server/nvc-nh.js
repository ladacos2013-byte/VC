// Tắt tính năng theo nhóm khách, và nhật ký nhân viên xem số điện thoại khách.
// kv: nhom = {pc:{tính năng: % khách được dùng}, ph:[số thử]}, xso:YYYY-MM-DD = {nhân viên: {n: số khách đã xem, h: [mã băm số]}}
'use strict';
const crypto=require('crypto');
module.exports=x=>{const {S,P,J,now,audit,viewer,pushChu,TAT,tatAll,normPh}=x,DAY=864e5,NG=100,KHO=new Set(['reg']);
  const kv=(k,d)=>{const v=P((S.kvGet.get(k)||{}).v);return v&&typeof v==='object'?v:d},dayK=t=>new Date(t+7*36e5).toISOString().slice(0,10),sha=s=>crypto.createHash('sha256').update(s).digest();
  const get=()=>{const g=kv('nhom',{});return {pc:g.pc||{},ph:Array.isArray(g.ph)?g.ph:[]}};
  // Mỗi khách có một số 0–99 cố định cho từng tính năng: tăng % thì chỉ thêm người, không ai đang dùng bị mất
  const cua=(k,ph)=>sha(k+':'+ph).readUInt32BE(0)%100,co=(g,k,ph)=>g.ph.includes(ph)||cua(k,ph)<g.pc[k];
  // Tính năng khách này không dùng được: {khoá: lúc tắt} (tắt hẳn), {khoá: -1} (đang thử với nhóm khác)
  const cho=ph=>{const T={...tatAll()},g=get();for(const k of Object.keys(g.pc))if(!T[k]&&!(ph&&co(g,k,ph)))T[k]=-1;return T};
  const mo=()=>{const K=Object.keys(get().pc);return K.length?{gr:Object.fromEntries(K.map(k=>[k,-1]))}:{}};
  function dat(b,v){if(v.a.role!=='chu')return [403,{err:'chu'}];const g=get(),who='a:'+v.a.u;
    if(b.op==='nhom'){if(!TAT[b.k]||KHO.has(b.k))return [400,{err:'bad'}];const n=Math.round(+b.pc);if(!(n>=0&&n<=100))return [400,{err:'bad'}];if(n===100)delete g.pc[b.k];else g.pc[b.k]=n;audit(who,'Mở tính năng theo nhóm',`${TAT[b.k]}: ${n===100?'mọi khách':n?n+'% khách và số thử':'chỉ số thử'}`)}
    else{g.ph=[...new Set((Array.isArray(b.ph)?b.ph:[]).map(normPh).filter(p=>/^0\d{9}$/.test(p)))].slice(0,50);audit(who,'Đổi danh sách số thử tính năng',g.ph.length+' số')}
    S.kvPut.run('nhom',J(g));return [200,{ok:true,...get()}]}
  // Ghi một lần xem số khách (mỗi khách một lần mỗi ngày), quá NG khách thì báo chủ
  function ghi(u,p,w){const t=now();
    const key='xso:'+dayK(t),z=kv(key,{}),e=z[u]||{n:0,h:[]},h=sha(p+'|'+key).toString('hex').slice(0,10);if(e.h.includes(h))return;
    if(!S.kvGet.get(key))for(let i=91;i<100;i++)S.kvDel.run('xso:'+dayK(t-i*DAY));
    e.n++;e.h=[...e.h,h].slice(-1000);z[u]=e;S.kvPut.run(key,J(z));const r=S.get.get('users',p),c=r&&P(r.rec);
    audit('a:'+u,'Xem số khách',`${c&&c.n||'Người ngoài'} · ${p.slice(0,4)}***${p.slice(-3)}${w?' · mục '+String(w).replace(/[<>\d]/g,'').slice(0,20):''}`);
    if(e.n===NG)pushChu({title:'👁 Xem nhiều số khách trong một ngày',body:`Tài khoản ${u} đã xem số của ${NG} khách hôm nay. Xem Nhật ký; không phải việc cần làm thì đăng xuất tài khoản đó.`,url:'admin.html?tab=sec',tag:'xso'+u});}
  // Số nhân viên tự gõ (tìm, tạo đơn hộ): quá 300 số khác nhau một ngày thì báo chủ, vì có thể đang dò số
  function go(u,p){const t=now(),key='xsg:'+dayK(t),z=kv(key,{}),e=z[u]||{n:0,h:[]},h=sha(p+'|'+key).toString('hex').slice(0,10);if(e.h.includes(h))return;if(!S.kvGet.get(key))for(let i=8;i<15;i++)S.kvDel.run('xsg:'+dayK(t-i*DAY));e.n++;e.h=[...e.h,h].slice(-1000);z[u]=e;S.kvPut.run(key,J(z));
    if(e.n===300)pushChu({title:'👁 Gõ rất nhiều số điện thoại',body:`Tài khoản ${u} đã gõ 300 số khác nhau hôm nay. Có thể đang dò số khách. Xem Nhật ký.`,url:'admin.html?tab=sec',tag:'xsg'+u});}
  function xso(b){const {v}=viewer(b&&b.toks);if(!v.a)return [401,{err:'login'}];const t=now(),u=v.a.u;
    if(b.op==='xem'){if(v.a.role!=='chu')return [403,{err:'chu'}];const L={};for(let i=0;i<30;i++){const k=dayK(t-i*DAY),z=kv('xso:'+k,null);if(z)L[k]=Object.fromEntries(Object.entries(z).map(([n,e])=>[n,e.n]))}return [200,{ok:true,L,kg:x.xs().gen()}]}
    if(b.op==='khoa'){if(v.a.role!=='chu')return [403,{err:'chu'}];const g=x.xs().doi();audit('a:'+u,'Đổi khoá số tạm của khách','lần '+g.n);return [200,{ok:true,kg:g}]}
    const p=normPh(x.xs().that(String(b.p||'')));if(!/^0\d{9,10}$/.test(p))return [400,{err:'bad'}];if(v.a.role==='chu')return [200,{ok:true,p}];
    if(b.op==='tim'){if(x.xs().nguoi(b))go(u,p);return [200,{ok:true,a:x.xs().tam(p)}]}ghi(u,p,b.w);return [200,{ok:true,p}]}
  return {cho,mo,dat,xso,get,ghi,go}};
