// Cửa hàng phía máy chủ: nhắc trước giờ lấy cố định của từng kho 1 tiếng, báo cáo tuần sáng thứ 2, gộp tin khi tài xế nhận cả lô.
// kv: khoh = {số khách: [[mã kho, tên, 'HH:MM', nghỉ Chủ nhật]]}, khon = {khách|kho|ngày: 1}, tuanr = thứ 2 đã gửi
'use strict';
module.exports=x=>{const {S,P,J,ntOk,pushTo}=x,DAY=864e5,VN=7*36e5,kv=k=>P((S.kvGet.get(k)||{}).v)||{},tx=s=>String(s??'').replace(/[<>]/g,'').trim().slice(0,40),ic='icon-192.png';
  const idx=u=>(Array.isArray(u&&u.kho)?u.kho:[]).filter(k=>k&&/^([01]\d|2[0-3]):[0-5]\d$/.test(k.h||'')).slice(0,20).map(k=>[String(k.id).slice(0,12),tx(k.n),k.h,k.cn0?1:0]);
  function user(ph,rec){const H=kv('khoh'),L=idx(rec);if(J(H[ph]||[])===J(L))return;if(L.length)H[ph]=L;else delete H[ph];S.kvPut.run('khoh',J(H))}
  const open=ph=>S.byOw.all(ph).map(r=>P(r.rec)).filter(o=>o&&o.kind!=='ride'&&!o.cancel);
  function nhac(t){const H=kv('khoh'),K=Object.keys(H);if(!K.length)return 0;const v=new Date(t+VN),m=v.getUTCHours()*60+v.getUTCMinutes(),day=v.toISOString().slice(0,10),D=kv('khon');let n=0,c=0;
    for(const k of Object.keys(D))if(!k.endsWith(day)){delete D[k];c=1}
    for(const ph of K)for(const [id,nm,h,cn] of H[ph]){const g=+h.slice(0,2)*60+ +h.slice(3),q=ph+'|'+id+'|'+day;if(m<g-60||m>=g-20||D[q]||(cn&&v.getUTCDay()===0))continue;D[q]=1;c=1;if(!ntOk(ph,'shop'))continue;
      const e=t-m*6e4+(g+1)*6e4,L=open(ph).filter(o=>o.kid===id&&(o.s||0)<2&&(!o.at||o.at<=e)).length;n++;
      pushTo('c:'+ph,{title:`${h} tài xế tới lấy hàng ở ${nm}`,body:L?`Đã có ${L} đơn. Còn đơn nào thì đặt trước giờ lấy 30 phút.`:'Chưa có đơn nào. Đặt trước giờ lấy 30 phút để kịp chuyến.',url:'index.html',tag:'kho'+id,icon:ic})}
    if(c)S.kvPut.run('khon',J(D));return n}
  function tuan(t){const v=new Date(t+VN);if(v.getUTCDay()!==1||v.getUTCHours()<8||v.getUTCHours()>20)return 0;const b=Math.floor((t+VN)/DAY)*DAY-VN,k=v.toISOString().slice(0,10);if((S.kvGet.get('tuanr')||{}).v===J(k))return 0;S.kvPut.run('tuanr',J(k));const G={};let n=0;
    for(const r of S.tbl.all('orders')){const o=P(r.rec);if(!o||!o.uid||o.kind==='ride'||o.cancel||!(o.t>=b-7*DAY&&o.t<b))continue;const g=G[o.uid]=G[o.uid]||{n:0,p:0,bad:0};g.n++;if((o.s||0)>=4)(o.drops||[o.to]).forEach((_,i)=>{g.p++;if((o.nok||[])[i]||(o.ret&&!o.ret.part&&!(o.okd||[])[i]))g.bad++})}
    for(const [ph,g] of Object.entries(G))if(g.n>=3&&ntOk(ph,'shop')){n++;pushTo('c:'+ph,{title:`Tuần trước bạn gửi ${g.n} đơn`,body:g.p?`Giao thành công ${Math.round((g.p-g.bad)/g.p*100)}%. Bấm để xem báo cáo tuần.`:'Bấm để xem báo cáo tuần.',url:'index.html?go=tuan',tag:'tuan',icon:ic})}return n}
  // Tài xế nhận cả lô bằng một mã: nhiều đơn đổi bước cùng lúc thì gộp thành một tin cho khách
  function gop(L){const G=new Map(),R=[];for(const p of L){const [a,b]=p;if(b&&b.bg&&(b.s||0)===2&&(a.s||0)<2&&b.uid&&!b.cancel){const k=b.uid+'|'+b.bg.t+'|'+b.dId;G.set(k,[...(G.get(k)||[]),p])}else R.push(p)}
    for(const A of G.values()){if(A.length<2){R.push(...A);continue}const b=A[0][1];if(ntOk(b.uid,'mid'))pushTo('c:'+b.uid,{title:`Tài xế đã nhận ${A.length} đơn của bạn`,body:'Các đơn đang trên đường giao.',url:'index.html',tag:'bg'+b.bg.t,icon:ic})}return R}
  // Tin nhắn mới giữa khách và tài xế lúc đang chạy: đẩy tới máy bên kia, tắt màn hình vẫn biết. Vị trí thì không ghi toạ độ ra thông báo
  function tin(r,b){if(!r||!b||r.cancel||!r.dId||r.dId!==b.dId||(r.s|0)<1||(r.s|0)>3)return;const A=r.chat||[],n=(b.chat||[]).length;if(!Array.isArray(A)||A.length<=n)return;const m=A[A.length-1];if(!m||!m.x)return;
    const s=String(m.x),x=m.img?'📷 Đã gửi ảnh':/google\.com\/maps\?q=/.test(s)?'📍 Đã gửi vị trí':s.replace(/[<>]/g,'').slice(0,140),id=encodeURIComponent(r.id);
    if(m.f==='c')pushTo(r.dId,{title:`💬 ${tx(r.rn||r.sn)||'Khách'} nhắn bạn`,body:x,url:'driver.html?go=chat:'+id,tag:'m'+r.id,icon:'icon-d-192.png'});
    else if(r.uid)pushTo('c:'+r.uid,{title:`💬 ${tx(r.drv&&r.drv[0])||'Tài xế'} nhắn bạn`,body:x,url:'index.html?o='+id,tag:'m'+r.id,icon:ic})}
  return {user,sweep:t=>nhac(t)+tuan(t),gop,tin}};
