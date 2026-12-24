// NVC – thêm cho app tài xế: gợi ý mục tiêu tuần (4 tuần qua), nhắc trước giờ đông đơn quen, bản đồ nhỏ khu sắp đông, CSV thu nhập theo tháng.
(function(){
const E=s=>VC.esc(String(s)),F=n=>VC.fmt(n),W=7*864e5;
const mine=(o,id)=>(o.dId===id||(o.drv&&o.drv[3]===id))&&!o.cancel&&VC.stage(o)===4,tD=o=>(o.ts&&o.ts[4])||o.t,area=o=>String(o.from||'').split(',').pop().trim();
const ok=o=>Array.isArray(o.gp)&&o.gp.length&&Array.isArray(o.gp[0])&&isFinite(o.gp[0][0])&&isFinite(o.gp[0][1]);
// Gợi ý mục tiêu tuần: trung bình 4 tuần trọn vẹn gần nhất (bỏ tuần không chạy, cần ít nhất 2 tuần) cộng 5%, làm tròn 100.000 đ
function goalSug(d,now=Date.now(),list){const w0=VC.weekOf(now),S=[0,0,0,0];for(const o of list||VC.ordersAll()){if(!mine(o,d.id))continue;const k=Math.floor((w0-1-tD(o))/W);if(k>=0&&k<4)S[k]+=VC.earn(o)}
  const L=S.filter(x=>x>0);if(L.length<2)return null;const avg=Math.round(L.reduce((a,b)=>a+b,0)/L.length);return {avg,g:Math.max(5e5,Math.round(avg*1.05/1e5)*1e5),n:L.length}}
// Giờ và khu bạn hay nhận đơn nhất (28 ngày, từ 4 đơn trên 3 ngày khác nhau)
let UC={};
function usual(d,now=Date.now(),list){const L=list||VC.ordersAll(),c=UC[d.id];if(c&&c.n===L.length&&now-c.t<6e5&&now>=c.t)return c.v;const G={};
  for(const o of L){if(!mine(o,d.id)||o.t<now-28*864e5||o.t>now)continue;const a=area(o);if(!a)continue;const h=new Date(o.t).getHours(),k=h+'|'+a,g=G[k]=G[k]||{h,a,n:0,D:new Set()};g.n++;g.D.add(new Date(o.t).toDateString())}
  const v=Object.values(G).filter(g=>g.n>=4&&g.D.size>=3).sort((x,y)=>y.n-x.n)[0]||null;UC[d.id]={t:now,n:L.length,v:v&&{h:v.h,a:v.a,n:v.n}};return UC[d.id].v}
// Nhắc 15 phút trước giờ quen: trả về {k,h,a} khi đang trong 15 phút đó
function remind(d,now=Date.now(),list){const u=usual(d,now,list);if(!u)return null;const t=new Date(now);if(t.getMinutes()<45||(t.getHours()+1)%24!==u.h)return null;
  return {k:t.toDateString()+'|'+u.h,h:u.h,a:u.a}}
// Khu sắp đông giờ tới: 14 ngày qua cùng giờ, gom theo ô ~2 km, từ 3 đơn
function soon(now=Date.now(),list){const h=(new Date(now).getHours()+1)%24,C={};
  for(const o of list||VC.ordersAll()){if(o.cancel||!ok(o)||o.t<now-14*864e5||o.t>now||new Date(o.t).getHours()!==h)continue;const p=o.gp[0],k=Math.round(p[0]/.02)+','+Math.round(p[1]/.02),c=C[k]=C[k]||{n:0,la:0,lo:0,A:{}};c.n++;c.la+=p[0];c.lo+=p[1];const a=area(o);if(a)c.A[a]=(c.A[a]||0)+1}
  return Object.values(C).filter(c=>c.n>=3).sort((a,b)=>b.n-a.n).slice(0,5).map(c=>({p:[c.la/c.n,c.lo/c.n],n:c.n,a:(Object.entries(c.A).sort((x,y)=>y[1]-x[1])[0]||[''])[0],h}))}
function mapCard(d,list){const A=soon(Date.now(),list);if(!A.length||!VC.mapSvg)return '';const me=d.idleP&&Date.now()-d.idleP.t<9e5&&Array.isArray(d.idleP.p)?[{p:d.idleP.p,k:'d',title:'Bạn đang ở đây'}]:[];
  const P=[...A.map((x,i)=>({p:x.p,k:'w',t:String(i+1),title:`${i+1}. ${x.a||'Khu '+(i+1)}: thường có ${x.n} đơn lúc ${x.h}h`})),...me];
  return `<div class="card" id="soonMap"><h2 style="margin:0 0 6px">🗺️ Khu sắp đông lúc ${A[0].h}h</h2><div style="position:relative">${VC.mapSvg(P,{w:640,h:260,label:'Bản đồ khu sắp đông'})}</div>
   <p class="mute" style="margin:6px 0 0;font-size:14px">${A.map((x,i)=>`${i+1}. ${E(x.a||'Khu '+(i+1))} (${x.n} đơn)`).join(' · ')}. Tính theo đơn 14 ngày qua cùng giờ.</p></div>`}
// CSV thu nhập theo tháng: tháng, số chuyến, km, thu nhập, tiền bo
function monthCsv(d,list){const M={};for(const o of list||VC.ordersAll()){if(!mine(o,d.id))continue;const t=new Date(tD(o)),k=t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0'),m=M[k]=M[k]||{n:0,km:0,e:0,tip:0};
    m.n++;m.km+=+o.km||0;m.e+=VC.earn(o);m.tip+=+((o.rate&&o.rate.tip)||0)}
  const K=Object.keys(M).sort().reverse();return {n:K.length,csv:'\ufeff'+[['Tháng','Số chuyến','Km','Thu nhập (đ)','Tiền bo (đ)'],...K.map(k=>[k.split('-').reverse().join('/'),M[k].n,Math.round(M[k].km*10)/10,Math.round(M[k].e),Math.round(M[k].tip)])].map(r=>r.join(',')).join('\r\n')}}
// Tuần này so với cùng lúc này tuần trước, và dự kiến cả tuần: phần đã chạy + trung bình các ngày còn lại của 4 tuần qua (bỏ tuần không chạy)
function weekData(d,now=Date.now(),list){const w0=VC.weekOf(now),el=now-w0,z=()=>({e:0,n:0,km:0}),A=z(),B=z(),R=[0,0,0,0],T=[0,0,0,0];
  for(const o of list||VC.ordersAll()){if(!mine(o,d.id))continue;const t=tD(o),e=VC.earn(o),add=x=>{x.e+=e;x.n++;x.km+=+o.km||0};if(t>now)continue;if(t>=w0){add(A);continue}const k=Math.floor((w0-1-t)/W),off=t-(w0-(k+1)*W);if(k===0&&off<=el)add(B);if(k<4){T[k]+=e;if(off>el)R[k]+=e}}
  const K=[0,1,2,3].filter(k=>T[k]>0);return {A,B,last:T[0],est:K.length>=2?Math.round((A.e+K.reduce((s,k)=>s+R[k],0)/K.length)/1e4)*1e4:null}}
function week(d,list){const x=weekData(d,Date.now(),list);if(!x.A.n&&!x.last)return '';const cmp=(a,b,f)=>{const c=a-b;return !b&&!a?'':c===0?'bằng tuần trước':`<span style="color:${c>0?'var(--ok)':'var(--bad)'};font-weight:700">${c>0?'▲':'▼'} ${f(Math.abs(c))}</span>`},n1=v=>String(Math.round(v*10)/10).replace('.',',')+' km',
  L=(t,a,b,f)=>`<div class="row"><span class="mute">${t}</span><span style="text-align:right"><b>${f(a)}</b><br><small>${cmp(a,b,f)}</small></span></div>`;
  return `<div class="card" id="wkCmp"><h2 style="margin:0">📈 Tuần này so với tuần trước</h2><p class="mute" style="font-size:13px;margin:2px 0 8px">So với cùng thứ, cùng giờ của tuần trước.</p>${L('Thu nhập',x.A.e,x.B.e,F)}${L('Số chuyến',x.A.n,x.B.n,String)}${L('Quãng đường',x.A.km,x.B.km,n1)}
   ${x.est!=null?`<div class="note" id="wkEst" style="margin-top:8px">Dự kiến cả tuần khoảng <b>${F(x.est)}</b>, nếu bạn chạy các ngày còn lại như mọi tuần.</div>`:''}</div>`}
// Hồ sơ còn thiếu gì: [tên, xong chưa, id thẻ để cuộn tới hoặc tab]
function missList(d){const S=VC.docState(d),P=d.regPic||{},np='Notification' in window&&Notification.permission==='granted';
  return [...S.map(x=>[x.n,x.st==='ok'||x.st==='soon'||!!x.req,'docs']),['Ảnh chân dung',!!(d.avS||P.av),''],['Mã số thuế cá nhân',!!d.mst,'earn'],['Thông báo đơn mới trên máy',np,'dNoti']]}
function miss(d){const L=missList(d),N=L.filter(x=>!x[1]);if(!N.length)return '';const p=Math.round((L.length-N.length)/L.length*100);
  return `<div class="card" id="missC"><h2 style="margin:0">🧩 Hồ sơ xong ${p}%</h2><div class="gbar" style="height:8px;border-radius:4px;background:var(--line);overflow:hidden;margin:8px 0" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100" aria-label="Hồ sơ đã xong"><i style="display:block;height:100%;width:${p}%;background:var(--ok)"></i></div>
   ${N.map(([n,,g])=>`<div class="row" style="align-items:center;padding:4px 0"><span>${E(n)}</span>${g?`<button class="btn2" data-miss="${g}" style="width:auto;flex:none;min-height:40px">Bổ sung</button>`:'<span class="mute" style="font-size:13px">Gọi NVC để gửi</span>'}</div>`).join('')}</div>`}
document.addEventListener('click',e=>{const b=e.target.closest('[data-miss]');if(!b)return;const g=b.dataset.miss;
  if(g==='earn'){const t=document.querySelector('[data-t="earn"]');if(t)t.click();return}const c=document.getElementById(g);if(c)c.scrollIntoView({block:'start'})});
VC.dw={weekData,week,missList,miss,goalSug,usual,remind,soon,mapCard,monthCsv};
})();
