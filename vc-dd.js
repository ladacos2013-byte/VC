// NVC – app tài xế: km và phút theo đường thật tới điểm kế tiếp, vẽ đường đi trên bản đồ trong thẻ chuyến. Hỏi máy chủ NVC (/api/kmd; server/nvc-vm.js, nvc-bd.js).
// Số phút tính theo tốc độ trung bình của từng loại đường, không phải tình trạng giao thông lúc này. Nút Chỉ đường vẫn mở ứng dụng bản đồ như cũ.
(function(){const VC=window.VC;if(!VC||VC.dd)return;
if(window.VCEN){Object.assign(VCEN.D,{'Vị trí của bạn lấy từ điện thoại này.':'Your location comes from this phone.','tới điểm đón':'to the pickup','tới điểm lấy hàng':'to the pickup','tới điểm đến':'to the destination','tới điểm giao':'to the drop-off','tới chỗ xe hỏng':'to the broken-down car','tới gara':'to the garage','Theo đường thật, chưa tính lúc tắc đường.':'By actual roads, traffic jams not included.','Giờ tính theo tốc độ xe đang chạy.':'Time based on how fast you are moving.','Đường xanh trên bản đồ là đường gợi ý.':'The blue line on the map is the suggested route.'});
  VCEN.P.unshift([/^~(\d+) phút, đến khoảng (\d\d:\d\d)$/,'~$1 min, arriving around $2'],[/^Sau đó (.+) km, ~(\d+) phút$/,'Then $1 km, ~$2 min'])}
const srv=()=>VC.srv&&VC.srv.on&&VC.srv.mo,R5=v=>+(+v).toFixed(5),KHO=new Map();let H=null,tat=0,dg=0,hen=0;
const xa=(a,b)=>VC.hav(a,b)/1.35*1000; // mét, đường chim bay
// Điểm đang tới và điểm sau đó; vị trí tài xế chỉ dùng khi còn mới (3 phút)
function chang(o){const s=VC.stage(o);if(!VC.geoOk(o)||s<1||s>3||o.ret||o.cho)return null;const T=VC.isTow(o),R=VC.isRide(o),Q=VC.seqOf(o).filter(k=>!(o.okd||[])[k]&&!(o.nok||[])[k]),vt=VC.gps&&VC.gps.vt,me=vt&&Date.now()-vt.t<18e4?vt.p:null;
  const D=Q.map(k=>o.gp[k+1]),toi=T?'tới gara':R?'tới điểm đến':'tới điểm giao',t1=T?'tới chỗ xe hỏng':R?'tới điểm đón':'tới điểm lấy hàng';
  if(s===1){if(o.arr)return {A:[[o.gp[0],D[0]]],t:toi,di:0,D};return {A:me?[[me,o.gp[0]],[o.gp[0],D[0]]]:[[o.gp[0],D[0]]],t:me?t1:toi,di:me?1:0,D}}
  if(!D.length)return null;return {k:Q[0],A:[[me||(s===2?o.gp[0]:null),D[0]]].filter(x=>x[0]),t:toi,di:me?1:0,D}}
const v=o=>o.vid==='bike'||o.vid==='xm'?'m':'o',ma=(o,[a,b])=>v(o)+a.map(R5)+'|'+b.map(R5);
// Tìm trong kho; đi chưa quá 120 m so với lần hỏi trước thì dùng lại, khỏi hỏi liên tục
const lay=(o,c)=>{const z=KHO.get(ma(o,c));if(z)return z;for(const q of KHO.values())if(q.v===v(o)&&q.c[1].join()===c[1].join()){if(xa(q.c[0],c[0])<120)return q;const z=theo(q,c[0]);if(z)return z}return null};
// Tài xế đang đi đúng đường đã hỏi (lệch dưới 80 m): lấy phần đường còn lại, khỏi hỏi lại
function theo(q,p){const L=q.z&&q.z[2];if(!L||L.length<2)return null;let j=-1,d=80,w=null;for(let i=1;i<L.length;i++){const a=L[i-1],b=L[i],k=Math.cos(p[0]*Math.PI/180),x=(b[1]-a[1])*k,y=b[0]-a[0],n=x*x+y*y,t=n?Math.max(0,Math.min(1,((p[1]-a[1])*k*x+(p[0]-a[0])*y)/n)):0,g=[a[0]+y*t,a[1]+(b[1]-a[1])*t],m=xa(g,p);if(m<d){d=m;j=i;w=g}}if(j<0)return null;
  const dai=P=>P.slice(1).reduce((s,b,i)=>s+xa(P[i],b),0),C=[w,...L.slice(j)],f=Math.min(1,dai(C)/(dai(L)||1));return {c:[p,q.c[1]],v:q.v,z:[q.z[0]*f,q.z[1]*f,C]}}
// Hỏi đường thật cho các chặng A rồi cất vào kho; app khách (vc-ld.js) dùng chung
async function nap(o,A){if(!srv()||tat>Date.now()||dg)return false;dg=1;const r=await VC.srv.mo('kmd',{c:A.map(x=>x.map(p=>p.map(R5))),v:v(o),ve:1},8000).catch(()=>null);dg=0;
  if(!r||!r.ok){tat=Date.now()+(r&&r.code===404?36e5:6e4);return false}A.forEach((x,i)=>{const z=r.r[i]&&r.r[i][v(o)];KHO.set(ma(o,x),{c:x,v:v(o),z:z||null})});while(KHO.size>60)KHO.delete(KHO.keys().next().value);return true}
async function hoi(o){const c=chang(o),A=c?c.A.filter(x=>!lay(o,x)):[];if(A.length&&await nap(o,A))cap(o)}
const so=n=>String(n<10?Math.round(n*10)/10:Math.round(n)).replace('.',','),ph=n=>Math.max(1,Math.round(n));
function trong(o){const c=chang(o);if(!c||!c.A.length)return '';const z=lay(o,c.A[0]),x0=z&&z.z;if(!x0)return '';const tt=c.di&&VC.stage(o)>=2?VC.gioCon(o,c.k):0,x=tt?[x0[0],tt]:x0;const y=c.A[1]&&lay(o,c.A[1]),w=y&&y.z,t=new Date(Date.now()+x[1]*6e4),hh=n=>String(n).padStart(2,'0');
  return `<div class="note" style="margin:0 0 10px">🛣️ <b>${so(x[0])} km</b> <span>${c.t}</span> · <span>${c.di?`~${ph(x[1])} phút, đến khoảng ${hh(t.getHours())}:${hh(t.getMinutes())}`:`~${ph(x[1])} phút`}</span>${w?`<br><span>Sau đó ${so(w[0])} km, ~${ph(w[1])} phút</span>`:''}<br><small class="mute">${tt?'Giờ tính theo tốc độ xe đang chạy.':'Theo đường thật, chưa tính lúc tắc đường.'}</small></div>`}
// Đường vẽ cho bản đồ của đơn: các chặng đã biết đường thật
function line(o){const c=chang(o),L=c?c.A.map(x=>lay(o,x)).filter(z=>z&&z.z&&z.z[2]).flatMap(z=>z.z[2]):[];if(!L.length)return null;for(const p of c.D.slice(1))L.push(p);return {line:L}}
function cap(o){const h=trong(o);document.querySelectorAll('[data-dd]').forEach(e=>{if(e.dataset.dd===o.id&&e.innerHTML!==h)e.innerHTML=h});const b=document.getElementById('mp_'+o.id),l=line(o),k=l?JSON.stringify(l.line):'';if(b&&b.querySelector('svg')&&(b.dataset.l||'')!==k){H.map(o,b);b.dataset.l=k}}
const chay=()=>{const d=H&&!document.hidden&&srv()&&H.meD();if(d)(async()=>{for(const o of VC.orders().filter(o=>o.dId===d.id&&VC.stage(o)>=1&&VC.stage(o)<4&&!(VC.stage(o)===1&&o.at&&o.at-Date.now()>36e5)).slice(0,4)){if(VC.gps&&VC.gps.vt)VC.setPos(o.id,VC.gps.vt);await hoi(o);cap(o)}})()};
// sau: để trống rồi điền sau (chế độ lái xe so cả khối chữ, số phút đổi mà vẽ lại thì mất mã tài xế đang gõ)
VC.dd={init(h){H=h;addEventListener('vc-vt',chay);setInterval(chay,2e4);setTimeout(chay,300)},o:(o,sau)=>{if(!srv())return '';if(sau)queueMicrotask(()=>cap(o));const c=chang(o);if(c&&!hen&&c.A.some(x=>!lay(o,x)))hen=setTimeout(()=>{hen=0;chay()},200);return `<div data-dd="${VC.esc(o.id)}">${sau?'':trong(o)}</div>`},line,chay,lay,nap,xa,v,so,ph}})();
