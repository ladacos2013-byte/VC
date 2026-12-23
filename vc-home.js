// NVC – app tài xế: "Về nhà / nhận chuyến theo hướng". Tài xế đặt điểm muốn về (nhà ở Hà Đông, đang chạy ở Long Biên…),
// bật "Đang về nhà" thì cuốc có điểm trả gần nhà hoặc cùng đường về nhà hiện lên đầu (nhãn 🏠), hoặc chỉ hiện các cuốc đó.
// Lưu ở hồ sơ tài xế: d.home = {n: tên điểm, p: [lat,lng], on, only, r: bán kính km quanh nhà}. Máy chủ không gửi d.home cho người khác.
(()=>{const VC=window.VC;if(!VC)return;
const $=id=>document.getElementById(id),E=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),n1=v=>String(Math.round(v*10)/10).replace('.',',');
const R0=5,RS=[3,5,10,20];
let GPS=null,gw=0; // vị trí đang đứng (chỉ khi đang về nhà), không lưu, không gửi đi
const watch=on=>{if(!navigator.geolocation)return;if(on&&!gw)gw=navigator.geolocation.watchPosition(p=>{GPS={p:[p.coords.latitude,p.coords.longitude],t:Date.now()}},()=>{},{enableHighAccuracy:false,maximumAge:6e4,timeout:2e4})||1;
  if(!on&&gw){try{navigator.geolocation.clearWatch(gw)}catch(e){}gw=0;GPS=null}};
const H=d=>d&&d.home&&Array.isArray(d.home.p)?d.home:null,ON=d=>{const h=H(d);return h&&h.on?h:null};
// Vị trí tài xế lúc này: GPS (nếu cho phép) hoặc điểm trả của chuyến gần nhất
const pos=(d,all)=>GPS&&Date.now()-GPS.t<10*6e4?GPS.p:VC.drvPos?VC.drvPos(d,all):null;
// Cuốc o có hợp đường về nhà không. Hợp khi: điểm trả trong bán kính r quanh nhà, hoặc điểm trả gần nhà hơn hẳn chỗ đang đứng
// mà phải đi vòng ít (quãng đi thêm so với về thẳng ≤ 30% quãng về nhà, tối thiểu 3 km).
function match(d,o,all){const h=ON(d);if(!h||!o||!VC.geoOk||!VC.geoOk(o))return null;const hav=VC.hav,a=o.gp[0],b=o.gp[o.gp.length-1],left=hav(b,h.p),r=+h.r||R0;
  const P=pos(d,all);if(left<=r)return {left,near:true};if(!P)return null;
  const home=hav(P,h.p),extra=hav(P,a)+VC.pathKm(o.gp)+left-home;
  return home>r&&left<home*0.6&&extra<=Math.max(3,home*0.3)?{left,extra}:null}
const tag=(d,o,all)=>{const m=match(d,o,all);return m?`<span class="pill" style="background:#e6f4ea;color:#1e6b34;font-weight:700">🏠 ${m.near?'Trả khách gần nhà':'Cùng đường về nhà'} · còn ${n1(m.left)} km tới ${E(ON(d).n||'nhà')}</span> `:''};
// Sắp xếp / lọc danh sách cuốc mới: cuốc hợp đường lên đầu (gần nhà nhất trước); chế độ "chỉ hiện" thì bỏ cuốc khác (trừ cuốc khách chọn riêng mình)
function sort(d,pool,all,keep){const h=ON(d);if(!h)return pool;const M=new Map(pool.map(o=>[o,match(d,o,all)]));
  const L=pool.filter(o=>M.get(o)||!h.only||(keep&&keep(o)));L.sort((x,y)=>(M.get(x)?0:1)-(M.get(y)?0:1)||((M.get(x)||{}).left||0)-((M.get(y)||{}).left||0));return L}
// Dải trên đầu tab Cuốc mới
const bar=(d,hid)=>{const h=ON(d);return h?`<div class="note" id="homeBar" style="margin:0 0 12px;background:#e6f4ea;border-color:#9fd3ae"><b>🏠 Đang về nhà: ${E(h.n||'nhà')}</b><br>${h.only?'Chỉ hiện':'Ưu tiên'} cuốc trả khách trong ${h.r||R0} km quanh nhà hoặc cùng đường về.${hid?` Đang ẩn ${hid} cuốc khác hướng.`:''} <button class="btn2" id="homeOff" style="min-height:34px;margin-top:6px">Tắt chế độ về nhà</button></div>`:''};
// Thẻ cài đặt ở tab Tôi
function card(d){const h=H(d);
  return `<div class="card" id="homeCard"><h2>🏠 Nhận chuyến về nhà</h2><p class="mute" style="margin:0 0 8px;font-size:14px">Ví dụ đang chạy ở Long Biên, nhà ở Hà Đông: bật "Đang về nhà" để được ưu tiên cuốc trả khách gần nhà hoặc cùng đường về, đỡ chạy xe không.</p>
   ${h?`<div class="row"><span class="mute">Điểm về</span><span><b>${E(h.n||'Nhà')}</b></span></div>
    <label for="homeR" style="margin-top:8px">Trả khách cách nhà tối đa</label><select id="homeR" style="width:100%">${RS.map(v=>`<option value="${v}"${(+h.r||R0)===v?' selected':''}>${v} km</option>`).join('')}</select>
    <label style="display:flex;gap:10px;align-items:center;margin:10px 0 0"><input type="checkbox" id="homeOnly"${h.only?' checked':''} style="width:22px;height:22px;flex:none"> Chỉ hiện cuốc về nhà (ẩn cuốc khác hướng)</label>
    <button class="${h.on?'btn2':'btn1'}" id="${h.on?'homeOff':'homeOn'}" style="width:100%;margin-top:10px">${h.on?'Tắt chế độ về nhà':'🏠 Bật: đang về nhà'}</button>
    <button class="btn2" id="homeSet" style="width:100%;margin-top:8px">Đổi điểm về</button>`
   :'<button class="btn1" id="homeSet" style="width:100%">Đặt điểm về nhà</button>'}<div id="homeEd"></div></div>`}
const upd=(id,f)=>{const a=VC.drivers(),x=a.find(y=>y.id===id);if(!x)return;f(x);VC.saveDrivers(a)};
const me=()=>{try{return VC.drivers().find(x=>x.id===VC.load(VC.K.dsess,null))}catch(e){return null}};
const redraw=()=>{try{window.app&&window.app()}catch(e){}};
function editor(d){const el=$('homeEd');if(!el)return;const h=H(d)||{};let pt=h.p||null;
  el.innerHTML=`<label for="homeN" style="margin-top:10px">Tên điểm về</label><input id="homeN" maxlength="60" value="${E(h.n||'')}" placeholder="Ví dụ: Nhà ở Hà Đông">
   <div class="row" style="gap:8px;margin-top:8px"><button class="btn2" id="homeGps" style="flex:1">📍 Lấy chỗ đang đứng</button><button class="btn2" id="homeMap" style="flex:1">🗺️ Chọn trên bản đồ</button></div>
   <div id="homeM" style="margin-top:8px"></div><p class="mute" id="homeT" style="font-size:13px">${pt?`Đã chọn ${pt[0].toFixed(4)}, ${pt[1].toFixed(4)}`:'Đứng ở nhà bấm "Lấy chỗ đang đứng", hoặc chọn trên bản đồ.'}</p>
   <button class="btn1" id="homeSave" style="width:100%">Lưu điểm về</button>`;
  const setP=p=>{pt=p;$('homeT').textContent=`Đã chọn ${p[0].toFixed(4)}, ${p[1].toFixed(4)}`};
  $('homeGps').onclick=()=>{if(!navigator.geolocation){VC.toast('Máy này không lấy được vị trí. Chọn trên bản đồ.');return}$('homeT').textContent='Đang lấy vị trí…';
    navigator.geolocation.getCurrentPosition(p=>setP([p.coords.latitude,p.coords.longitude]),()=>{$('homeT').textContent='Chưa lấy được vị trí. Cho phép quyền vị trí hoặc chọn trên bản đồ.'},{enableHighAccuracy:true,timeout:15000})};
  $('homeMap').onclick=()=>{const c=pt||pos(d,VC.orders())||[21.0285,105.8542];VC.need('vc-map.js').then(()=>VC.mapPick($('homeM'),c,setP,13)).catch(()=>{$('homeT').textContent='Không tải được bản đồ. Kiểm tra mạng.'})};
  $('homeSave').onclick=()=>{if(!pt){VC.toast('Chọn điểm về trước');return}const n=$('homeN').value.trim()||'Nhà';upd(d.id,x=>{x.home={...(x.home||{}),n,p:pt.map(v=>Math.round(v*1e5)/1e5),r:(x.home&&x.home.r)||R0,t:Date.now()}});VC.toast('Đã lưu điểm về: '+n);redraw()}}
document.addEventListener('click',e=>{const b=e.target.closest('#homeSet,#homeOn,#homeOff');if(!b)return;const d=me();if(!d)return;
  if(b.id==='homeSet'){editor(d);return}
  const on=b.id==='homeOn';upd(d.id,x=>{if(x.home){x.home.on=on;x.home.onT=on?Date.now():0}});watch(on);VC.toast(on?'🏠 Đang về nhà: ưu tiên cuốc cùng đường':'Đã tắt chế độ về nhà');redraw()});
document.addEventListener('change',e=>{const t=e.target;if(t.id!=='homeR'&&t.id!=='homeOnly')return;const d=me();if(!d)return;
  upd(d.id,x=>{if(!x.home)return;if(t.id==='homeR')x.home.r=+t.value;else x.home.only=t.checked});redraw()});
// Mở app khi đang bật: theo dõi lại vị trí
setTimeout(()=>{const d=me();if(ON(d))watch(true)},1500);
VC.home={match,tag,sort,bar,card,watch};
})();
