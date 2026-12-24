// Điều phối phía máy chủ: báo tài xế khi quản lý gán, đổi hoặc chuyển đơn; chia khu cho từng điều phối viên.
// kv: khu = {tên tài khoản quản trị: [khu, …]}
'use strict';
module.exports=x=>{const {S,P,J,audit,viewer,pushTo}=x,tx=(s,n)=>String(s??'').replace(/[<>]/g,'').trim().slice(0,n),fm=n=>Math.round(n).toLocaleString('vi-VN')+' đ',khuAll=()=>P((S.kvGet.get('khu')||{}).v)||{};
  function changed(o,old,by){if(!o||!old||o.cancel||!String(by).startsWith('a:')||!o.dId||o.dId===old.dId)return;const R=o.kind==='ride',W=R?'chuyến':'đơn',h=o.hand&&o.hand.to===o.dId?o.hand:null,ic='icon-d-192.png';
    pushTo(o.dId,h?{title:`NVC chuyển ${W} ${o.id} cho bạn`,body:`Gặp tài xế ${tx(h.n,40)} tại ${tx(h.place,120)}. Mở app để xem.`,url:'driver.html?go=run',tag:'gan'+o.id,icon:ic}:{title:`NVC gán ${W} ${o.id} cho bạn`,body:`${R?'Đón khách':'Lấy hàng'}: ${tx(o.from,120)}`,url:'driver.html?go=run',tag:'gan'+o.id,icon:ic});
    if(old.dId)pushTo(old.dId,{title:`${R?'Chuyến':'Đơn'} ${o.id} đã chuyển cho tài xế khác`,body:h?(h.m>0?`Tài xế ${tx((o.drv||[])[0],40)} sẽ đưa lại bạn ${fm(h.m)}.`:h.m<0?`Đưa cho tài xế ${tx((o.drv||[])[0],40)} ${fm(-h.m)}.`:`Giao lại cho tài xế ${tx((o.drv||[])[0],40)}.`):'Bạn không cần chạy nữa.',url:'driver.html',tag:'gan'+o.id,icon:ic})}
  function khu(b){b=b||{};const {v}=viewer(b.toks);if(!v.a)return [401,{err:'login'}];const chu=v.a.role==='chu',A=S.aAll.all().filter(a=>!a.off&&['chu','dp'].includes(a.role)).map(a=>a.u),K=khuAll();
    if(b.op==='dat'){const u=String(b.u||v.a.u);if(!chu&&u!==v.a.u||!['chu','dp'].includes(v.a.role))return [403,{err:'role'}];if(!A.includes(u))return [404,{err:'none'}];const L=[...new Set((Array.isArray(b.L)?b.L:[]).map(s=>tx(s,60)).filter(Boolean))].slice(0,40);if(L.length)K[u]=L;else delete K[u];S.kvPut.run('khu',J(K));audit('a:'+v.a.u,'Chia khu điều phối',u+': '+(L.join(', ')||'mọi khu'))}
    const o={};for(const u of A)if(K[u])o[u]=K[u];return [200,{K:o,A,me:v.a.u,chu}]}
  return {changed,khu}};
