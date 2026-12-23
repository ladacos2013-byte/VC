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
VC.dw={goalSug,usual,remind,soon,mapCard,monthCsv};
})();
