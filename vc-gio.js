// NVC – giờ giao, giờ đến nơi hiện cho khách, người nhận, tài xế, quản lý. Nạp ngay sau vc-core.js.
(function(){const VC=window.VC;if(!VC||VC.etaNote)return;const {stage,isRide,gioHang,gioMoc,doneAt,dueTxt,dur,when,ONTIME_MIN}=VC;
// Giờ giao máy chủ tính lại theo vị trí và tốc độ thật của xe (server/nvc-gio.js), giữ trong bộ nhớ của trang
const GIO={},setGio=(id,g)=>{if(g&&g.e)GIO[id]=g;else delete GIO[id]};
// Giờ máy chủ vừa tính cho điểm giao k (không ghi k: điểm cuối) → {t, f: giờ tính lần đầu, cu: 1 khi quá 3 phút chưa có vị trí mới}
function gioLive(o,k){const g=o&&GIO[o.id],s=g?stage(o):0;if(!g||s<2||s>3||!gioHang(o))return null;if(k==null)k=Object.keys(g.e).sort((a,b)=>g.e[b]-g.e[a])[0];const t=g.e[k];return t?{t,f:(g.f||{})[k]||t,cu:Date.now()-g.t>18e4?1:0}:null}
// Số phút còn lại tới điểm giao k, hoặc 0 khi chưa có
const gioCon=(o,k)=>{const l=gioLive(o,k);return l&&!l.cu?Math.max(1,(l.t-Date.now())/60000):0};
function etaNote(o,k){ // {txt, kind:'ok'|'late'|'wait'}
  const E=gioMoc(o),l=gioLive(o,k);if(!E&&!l||o.cancel||o.ret)return null;const d=doneAt(o),hm=dueTxt,G=isRide(o)?'Đến nơi':'Giao',g=G.toLowerCase();if(d&&!E)return null;
  if(!d&&gioHang(o)){const t=l?l.t:E,n=Date.now();return t>n+3e4?{txt:`Dự kiến giao khoảng ${hm(t)}`,kind:'wait',t}:l&&!l.cu?{txt:'Sắp giao tới nơi',kind:'wait',t:0}:{txt:`Đơn đang chậm hơn dự kiến ${Math.max(1,Math.round((n-t)/60000))} phút`,kind:'late',t}}
  if(d){const m=Math.round((E-d)/60000);return m>=1?{txt:o.pool?`${G} lúc ${hm(d)}, trước hạn ghép đơn`:`${G} lúc ${hm(d)}, sớm hơn dự kiến ${m} phút`,kind:'ok'}:m>-ONTIME_MIN?{txt:`${G} lúc ${hm(d)}, đúng hẹn`,kind:'ok'}:{txt:`${G} lúc ${hm(d)}, trễ ${-m} phút so với hẹn${o.lateGift?'. NVC đã tặng bạn mã '+o.lateGift+' để xin lỗi':''}`,kind:'late'}}
  const now=Date.now();if(now<=o.eta)return {txt:o.pool?`Ghép đơn: giao trước ${hm(o.eta)}`:`Dự kiến ${g} trước ${hm(o.eta)}`,kind:'wait'};
  return {txt:`${isRide(o)?'Chuyến':'Đơn'} ${o.pool?'ghép đã quá hạn':'đang chậm hơn dự kiến'} ${Math.round((now-o.eta)/60000)} phút`,kind:'late'};
}
// Giờ giao dạng to để hiện nổi bật: {kind:'ok'|'late'|'wait', lb nhãn, big giờ to, day ngày (nếu khác hôm nay), sub dòng phụ}
function etaBig(o,k){const n=etaNote(o,k);if(!n)return null;const d=doneAt(o),hm=t=>when(t).slice(0,5),dy=t=>dueTxt(t).slice(5).trim(),cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
  const g=isRide(o)?'đến nơi':'giao';
  if(d)return {kind:n.kind,lb:isRide(o)?'Đã đến nơi lúc':'Đã giao lúc',big:hm(d),day:dy(d),sub:cap(n.txt.replace(/^(Giao|Đến nơi) lúc [^,]+, /,''))};
  if(gioHang(o)){const l=gioLive(o,k),now=Date.now();if(n.kind==='late')return {kind:'late',lb:'Đang chậm hơn dự kiến',big:'+'+dur(Math.max(1,Math.round((now-n.t)/60000))),day:'',sub:`Dự kiến lúc đầu ${dueTxt(n.t)}`};if(!n.t)return {kind:'wait',lb:'Sắp giao tới nơi',big:hm(now),day:'',sub:''};
    const c=Math.max(1,Math.round((n.t-now)/60000)),y=l?Math.round((l.t-l.f)/60000):0;return {kind:'wait',lb:'Dự kiến giao khoảng',big:hm(n.t),day:dy(n.t),sub:l&&l.cu?'Chưa có vị trí mới của tài xế, giờ có thể lệch':y>=5?`Còn khoảng ${dur(c)}. Đường chậm, muộn hơn lúc đầu ${dur(y)}`:`Còn khoảng ${dur(c)}`}}
  const m=Math.round((o.eta-Date.now())/60000);
  if(n.kind==='wait')return {kind:'wait',lb:o.pool?'Hạn giao ghép đơn':`Dự kiến ${g} trước`,big:hm(o.eta),day:dy(o.eta),sub:m<1?`Sắp đến giờ hẹn ${g}`:`Còn khoảng ${dur(m)}`};
  return {kind:'late',lb:o.pool?'Đơn ghép đã quá hạn':'Đang chậm so với hẹn',big:'+'+dur(-m),day:'',sub:`Hẹn ${g} trước ${dueTxt(o.eta)}`}}
Object.assign(VC,{setGio,gioLive,gioCon,etaNote,etaBig});
})();
