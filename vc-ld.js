// NVC – app khách, mục Chỉ đường trên trang theo dõi: xe đang tới đón theo đường nào, còn bao xa; lên xe rồi thì thấy lộ trình còn lại tới điểm đến.
// Vị trí xe: điện thoại tài xế gửi về. Tài xế chưa gửi mà khách đang ngồi trên xe thì lấy vị trí điện thoại của khách. Không có cả hai thì chỉ vẽ lộ trình dự kiến.
(function(){const VC=window.VC;if(!VC||VC.ld)return;const {esc,stage,isRide,isTow}=VC;let H=null,MY=null,Q='',luc=0,ban=0,nghi=0;
if(window.VCEN){Object.assign(VCEN.D,{'🧭 Chỉ đường':'🧭 Route','Đang tính đường…':'Measuring the route…','Vị trí tài xế gửi từ điện thoại, cập nhật mỗi 30 giây.':'Driver location sent from their phone, updated every 30 seconds.','Vị trí lấy từ điện thoại của bạn. Đường xanh là lộ trình gợi ý.':'Location from your phone. The blue line is the suggested route.','Máy tài xế chưa gửi vị trí. Đường xanh là lộ trình dự kiến.':'The driver’s phone has not sent a location yet. The blue line is the planned route.','Máy tài xế chưa gửi vị trí.':'The driver’s phone has not sent a location yet.','📍 Xem tôi đang ở đâu trên đường':'📍 Show where I am on the route','Vị trí đang bị chặn. Mở cài đặt trình duyệt, cho phép vị trí cho trang NVC.':'Location is blocked. Allow location for the NVC site in your browser settings.'});
  VCEN.P.unshift([/^Còn (.+) km tới (điểm đến|gara|điểm giao) · ~(\d+) phút, đến khoảng (\d\d:\d\d)$/,(m,k,t,p,h)=>`${k.replace(',','.')} km to the ${{'điểm đến':'destination',gara:'garage','điểm giao':'drop-off'}[t]} · ~${p} min, arriving around ${h}`],[/^Lộ trình tới (điểm đến|gara|điểm giao): (.+) km · ~(\d+) phút$/,(m,t,k,p)=>`Route to the ${{'điểm đến':'destination',gara:'garage','điểm giao':'drop-off'}[t]}: ${k.replace(',','.')} km · ~${p} min`],[/^Vị trí tài xế lúc (\d\d:\d\d)\. Đang chờ vị trí mới\.$/,'Driver location at $1. Waiting for an update.'])}
const D=()=>VC.dd,on=o=>!!(o&&VC.nm&&VC.srv&&VC.srv.on&&D()&&VC.geoOk(o)&&!o.ret&&!o.cho&&stage(o)>=1&&stage(o)<=3),lenXe=o=>stage(o)>=2;
// Khách đặt cho chính mình và đã lên xe thì điện thoại của khách ở trên xe
const tren=o=>lenXe(o)&&isRide(o)&&!isTow(o)&&VC.normPh(o.rp||o.uid)===VC.normPh(o.uid);
const dich=o=>VC.seqOf(o).filter(k=>!(o.okd||[])[k]&&!(o.nok||[])[k]).map(k=>o.gp[k+1]);
const noi=L=>L.slice(1).map((p,i)=>[L[i],p]).slice(0,4),duKien=o=>noi([o.gp[0],...dich(o)]);
// Gần lộ trình dự kiến trong 2 km mới tin là khách đang trên xe
function gan(o,p){const L=duKien(o).flatMap(c=>(z=>z&&z.z&&z.z[2]||c)(D().lay(o,c)));return L.some(q=>D().xa(q,p)<2000)}
function xe(o){const r=VC.realPos(o);if(r)return {p:r,k:'r'};if(tren(o)&&MY&&Date.now()-MY.t<12e4&&gan(o,MY.p))return {p:MY.p,k:'m'};const l=VC.lastPos(o);return l?{p:l.p,k:'l'}:null}
const chang=(o,x)=>!lenXe(o)&&!o.arr?(x?[[x.p,o.gp[0]]]:[]):noi([lenXe(o)&&x?x.p:o.gp[0],...dich(o)]);
// Chặng nào chưa biết đường thật thì đi hỏi rồi vẽ lại
function hoi(o,A){const T=A.filter(c=>!D().lay(o,c));if(!T.length||ban||nghi>Date.now())return;ban=1;D().nap(o,T).then(ok=>{ban=0;if(!ok)nghi=Date.now()+3e4;H.redraw()})}
const tong=(o,A)=>{const Z=A.map(c=>D().lay(o,c)).map(z=>z&&z.z);return A.length&&Z.every(Boolean)?[Z.reduce((s,z)=>s+z[0],0),lenXe(o)&&VC.gioCon(o)||Z.reduce((s,z)=>s+z[1],0)]:null};
const gio=m=>{const t=new Date(Date.now()+m*6e4);return [t.getHours(),t.getMinutes()].map(n=>String(n).padStart(2,'0')).join(':')};
// Xe còn cách điểm đón bao xa theo đường thật: {km, ph, h} hoặc null (vc-gap.js ghi vào dòng trên bản đồ)
function den(o){if(!on(o)||lenXe(o)||o.arr||!VC.realPos(o))return null;const t=tong(o,chang(o,xe(o)));return t&&{km:t[0],ph:D().ph(t[1]),h:gio(t[1])}}
function map(o,x,A,t){const R=isRide(o),T=isTow(o),P=[],L=A.flatMap(c=>(z=>z&&z.z&&z.z[2]||c)(D().lay(o,c)));
  if(!lenXe(o)||!x)P.push({p:o.gp[0],k:'a',t:R?'Đ':'L',title:(R?'Điểm đón: ':'Lấy hàng: ')+o.from});
  if(lenXe(o)||o.arr){const q=VC.seqOf(o).filter(k=>!(o.okd||[])[k]&&!(o.nok||[])[k]);q.forEach((k,i)=>P.push({p:o.gp[k+1],k:'b',t:q.length>1?String(i+1):R?'Đ':'G',title:(R?'Điểm đến: ':'Giao: ')+o.drops[k]}))}
  if(x)P.push({p:x.p,k:'d',t:T?'🚨':D().v(o)==='m'?'🛵':'🚗',title:x.k==='m'?'Vị trí của bạn':VC.posTi(o),cu:x.k==='l'});
  return {P,L,dash:A.some(c=>!D().lay(o,c)),t:t?D().ph(t[1])+' phút':'',label:`Bản đồ ${R?'chuyến':'đơn'} ${o.id}`}}
const noiDen=o=>isTow(o)?'gara':isRide(o)?'điểm đến':'điểm giao',ghi=(o,x)=>x&&x.k==='m'?'Vị trí lấy từ điện thoại của bạn. Đường xanh là lộ trình gợi ý.':x?VC.posTxt(o):lenXe(o)||o.arr?'Máy tài xế chưa gửi vị trí. Đường xanh là lộ trình dự kiến.':'Máy tài xế chưa gửi vị trí.';
// Dữ liệu cho bản đồ mở to (vc-nm.js hỏi mỗi giây); hết chuyến hoặc sang trang khác thì null để tự đóng
function to(id){const o=H.cur();if(!on(o)||o.id!==id)return null;const x=xe(o),A=chang(o,x),t=tong(o,A),di=!lenXe(o)&&!o.arr,w=noiDen(o),dr=o.drv||[],q=VC.seqOf(o).filter(k=>!(o.okd||[])[k]&&!(o.nok||[])[k]);
  return {d:map(o,x,A,t),tu:lenXe(o)?'Xe của bạn':o.arr?o.from:'Tài xế '+(dr[0]||''),raw:!lenXe(o)&&!!o.arr,den:di?o.from:o.drops[q[q.length-1]]||o.to,t:t?D().ph(t[1])+' phút':'',km:t?D().so(t[0]):'',cho:x||!di?'Đang tính đường…':'Máy tài xế chưa gửi vị trí.',gio:t&&x&&x.k!=='l'&&(di||lenXe(o))?di?`Tài xế tới ${isRide(o)?'điểm đón':'điểm lấy hàng'} khoảng ${gio(t[1])}`:`Tới ${w} khoảng ${gio(t[1])}`:'',note:ghi(o,x),ten:dr[0]||'',bien:dr[1]||'',goi:dr[2]||''}}
function dat(rm,o){const x=xe(o),A=chang(o,x);hoi(o,A);const t=tong(o,A);let e=rm.querySelector('.nmw');if(!e||rm.dataset.ld!==o.id){rm.innerHTML='<div class="nmw"></div><div></div>';rm.dataset.ld=o.id;rm._h=null;e=rm.firstChild}
  VC.nm.ve(e,map(o,x,A,t),()=>to(o.id));const h=bang(o,x,t),b=e.nextSibling;if(b._h!==h){b._h=h;b.innerHTML=h}}
function bang(o,x,t){if(!lenXe(o)&&!o.arr)return '';
  const w=noiDen(o),s=lenXe(o)&&x&&x.k!=='l',nut=tren(o)&&!VC.realPos(o)&&(!x||x.k==='l')&&Q==='prompt';
  return `<div class="note" id="ldB" style="margin:8px 0 0;display:block"><b>🧭 Chỉ đường</b><br>${t?`<span>${s?`Còn ${D().so(t[0])} km tới ${w} · ~${D().ph(t[1])} phút, đến khoảng ${gio(t[1])}`:`Lộ trình tới ${w}: ${D().so(t[0])} km · ~${D().ph(t[1])} phút`}</span><br>`:ban?'<span>Đang tính đường…</span><br>':''}${lenXe(o)?`<small class="mute">${esc(ghi(o,x))}</small>`:''}${nut?'<button type="button" class="btn2" data-ld style="width:100%;margin-top:8px">📍 Xem tôi đang ở đâu trên đường</button>':''}</div>`}
// Chỉ lấy vị trí khách khi trang theo dõi đang mở, khách đã cho phép và tài xế không gửi được. Vị trí chỉ dùng để vẽ và hỏi đường, không lưu vào đơn
function lay(){luc=Date.now();navigator.geolocation.getCurrentPosition(g=>{Q='granted';if(g.coords.accuracy>300)return;MY={p:[g.coords.latitude,g.coords.longitude],t:Date.now()};H.redraw()},e=>{if(e&&e.code===1){Q='denied';H.redraw();VC.toast('Vị trí đang bị chặn. Mở cài đặt trình duyệt, cho phép vị trí cho trang NVC.',5000)}},{enableHighAccuracy:true,maximumAge:1e4,timeout:15e3})}
async function tick(){const o=H&&H.cur();if(document.hidden||!navigator.geolocation||!on(o)||!tren(o)||VC.realPos(o))return;const q=Q;if(Q!=='granted')try{Q=(await navigator.permissions.query({name:'geolocation'})).state}catch(e){Q=Q||'prompt'}if(Q==='granted'){if(Date.now()-luc>2e4)lay()}else if(q!==Q)H.redraw()}
document.addEventListener('click',e=>{if(e.target.closest('[data-ld]')&&H)lay()});
VC.ld={init(h){H=h;setInterval(tick,5e3);document.addEventListener('visibilitychange',tick);H.redraw();tick()},on,dat,den}})();
