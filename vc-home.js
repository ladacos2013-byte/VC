// NVC – app tài xế: "Về nhà / nhận chuyến theo hướng". Tài xế lưu tối đa 5 điểm về (Nhà, Nhà bố mẹ, Bãi xe…), chọn một điểm,
// bật "Đang về nhà" thì cuốc trả khách gần điểm đó hoặc cùng đường về hiện lên đầu (nhãn 🏠, chuông riêng), hoặc chỉ hiện các cuốc đó.
// Mỗi ngày bật được tối đa veNha.lanNgay lần (quản trị đặt, 0 = không giới hạn). Hẹn giờ tự bật (ví dụ 17:00). Về tới nơi thì tự tắt.
// Lưu ở hồ sơ tài xế: d.home = {pts:[{n,p:[lat,lng]}], cur, on, only, r, auto:'HH:MM', autoDay, cnt:{day,k}}. Máy chủ không gửi d.home cho người khác.
(()=>{const VC=window.VC;if(!VC)return;
const $=id=>document.getElementById(id),E=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),n1=v=>String(Math.round(v*10)/10).replace('.',',');
const R0=5,RS=[3,5,10,20],MAXP=5,dk=(t=Date.now())=>{const x=new Date(t);return x.getFullYear()+'-'+(x.getMonth()+1)+'-'+x.getDate()};
let GPS=null,gw=0,away=false; // vị trí đang đứng (chỉ khi đang về nhà), không lưu, không gửi đi
const pts=d=>{const h=d&&d.home;if(!h)return [];return Array.isArray(h.pts)?h.pts:h.p?[{n:h.n||'Nhà',p:h.p}]:[]};
const H=d=>{const L=pts(d);if(!L.length)return null;const h=d.home;return {...L[h.cur|0]||L[0],r:h.r||R0,on:h.on,only:h.only}},ON=d=>{const h=H(d);return h&&h.on?h:null};
const lim=()=>+((VC.EX.veNha||{}).lanNgay)||0,used=d=>{const c=d&&d.home&&d.home.cnt;return c&&c.day===dk()?c.k:0},left=d=>lim()?Math.max(0,lim()-used(d)):Infinity;
const pos=(d,all)=>GPS&&Date.now()-GPS.t<10*6e4?GPS.p:VC.drvPos?VC.drvPos(d,all):null;
// P: vị trí tính sẵn (một lần cho cả danh sách); không truyền thì tự tính
function match(d,o,all,P){const h=ON(d);if(!h)return null;return VC.homeFit(h,o,P===undefined?pos(d,all):P)}
const tag=(d,o,all,P)=>{const m=match(d,o,all,P);return m?`<span class="pill" style="background:#e6f4ea;color:#1e6b34;font-weight:700">🏠 ${m.near?'Trả khách gần nhà':'Cùng đường về nhà'} · còn ${n1(m.left)} km tới ${E(ON(d).n||'nhà')}</span> ${(()=>{const X=VC.EX.veNha;return X.giamPhanTram>0&&!capOut()?`<span class="pill" style="background:#fff4e6;color:#a6460b">Khách được giảm ${X.giamPhanTram}%${X.taiXeChiuPhanTram>0?`, bạn chịu ${X.taiXeChiuPhanTram}% phần giảm`:''}</span> `:''})()}`:''};
// Cuốc hợp đường lên đầu (gần nhà nhất trước); "chỉ hiện" thì bỏ cuốc khác (trừ cuốc khách chọn riêng mình). sort.P: vị trí đã tính, để vẽ nhãn khỏi tính lại
function sort(d,pool,all,keep){const h=ON(d);if(!h)return pool;const P=pos(d,all),M=new Map(pool.map(o=>[o,VC.homeFit(h,o,P)]));sort.P=P;sort.n=[...M.values()].filter(Boolean).length;
  const L=pool.filter(o=>M.get(o)||!h.only||(keep&&keep(o)));L.sort((x,y)=>(M.get(x)?0:1)-(M.get(y)?0:1)||((M.get(x)||{}).left||0)-((M.get(y)||{}).left||0));return L}
// Chưa có cuốc hợp đường: gợi ý khu hay có đơn vào giờ này (14 ngày qua, ô ~1 km theo điểm lấy) nằm gần đường về, đi vòng thêm ít
// Đơn 14 ngày qua gom theo ô khoảng 1 km quanh điểm lấy; ok(giờ đặt) chọn khung giờ. Trả về [{n, p (tâm), name (phần cuối địa chỉ hay gặp nhất)}], ô từ 3 đơn
function cells(t,ok){const C={};for(const o of VC.orders())if(!o.cancel&&o.t>t-14*864e5&&VC.geoOk(o)&&ok(new Date(o.t).getHours())){
    const g=o.gp[0],k=Math.round(g[0]*100)+','+Math.round(g[1]*100),c=C[k]=C[k]||{n:0,la:0,lo:0,A:{}};c.n++;c.la+=g[0];c.lo+=g[1];const a=String(o.from||'').split(',').pop().trim();if(a)c.A[a]=(c.A[a]||0)+1}
  return Object.values(C).filter(c=>c.n>=3).map(c=>({n:c.n,p:[c.la/c.n,c.lo/c.n],name:Object.entries(c.A).sort((a,b)=>b[1]-a[1])[0]?.[0]||''}))}
function spot(d,t=Date.now()){const h=ON(d),P=sort.P;if(!h||!P)return null;const hr=new Date(t).getHours(),home=VC.hav(P,h.p);
  let best=null;for(const c of cells(t,x=>{const dh=Math.abs(x-hr);return Math.min(dh,24-dh)<=1})){const go=VC.hav(P,c.p);if(go<1)continue;const km=go+VC.hav(c.p,h.p)-home;
    if(km>Math.max(2,home*0.3))continue;if(!best||c.n>best.n||c.n===best.n&&km<best.km)best={...c,km}}return best}
// Tài xế đang bật nhận đơn, không chạy chuyến, không bật về nhà, rảnh từ 10 phút: gợi ý khu gần (trong 8 km) hay có đơn giờ này và giờ tới
const IDLE=10*6e4;
function idleFor(d,all,t=Date.now()){if(!d||!d.on)return 0;const L=all||VC.orders();if(L.some(o=>o.dId===d.id&&!o.cancel&&(s=>s>=1&&s<4)(VC.stage(o))))return 0;
  const on=(d.onLog||[]).filter(e=>Array.isArray(e)&&!e[1]).map(e=>e[0]),last=Math.max(0,...on,...L.filter(o=>o.dId===d.id&&o.ts&&o.ts[4]).map(o=>o.ts[4]));return last?t-last:0}
function idle(d,all,t=Date.now()){if(ON(d))return null;const w=idleFor(d,all,t);if(w<IDLE)return null;const P=pos(d,all);if(!P)return null;const hr=new Date(t).getHours();
  // Khu đã gợi ý cho từ 2 tài xế khác trong 30 phút qua thì xếp sau, để không dồn mọi người về một chỗ
  const R=[];for(const z of VC.drivers())if(z.id!==d.id)for(const e of z.idleLog||[])if(e.t>t-18e5&&e.p)R.push(e.p);
  let best=null;for(const c of cells(t,x=>x===hr||x===(hr+1)%24)){const km=VC.hav(P,c.p);if(km<0.7||km>8)continue;const x={...c,km,full:R.filter(p=>VC.hav(p,c.p)<1).length>=2};
    if(!best||(x.full!==best.full?!x.full:c.n>best.n||c.n===best.n&&km<best.km))best=x}return best&&{...best,min:Math.floor(w/6e4)}}
// Ghi lần gợi ý (mỗi khu tối đa một lần / 30 phút) và lần bấm Chỉ đường, để quản trị đo gợi ý có giúp tài xế có đơn không (Báo cáo › Khu đông khách)
const idleLog=(d,x)=>{const z=VC.drivers().find(y=>y.id===d.id),l=z&&(z.idleLog||[]).slice(-1)[0];if(z&&(!l||l.a!==x.name||Date.now()-l.t>18e5))VC.drvLog(d.id,'idleLog',{a:x.name,p:x.p.map(v=>+v.toFixed(4)),n:x.n})};
addEventListener('click',e=>{if(!e.target.closest||!e.target.closest('#idleSpot a'))return;const id=e.target.closest('#idleSpot').dataset.d,a=VC.drivers(),z=a.find(y=>y.id===id),l=z&&(z.idleLog||[]).slice(-1)[0];if(l&&!l.go){l.go=Date.now();VC.saveDrivers(a)}},true);
// Điều phối vừa mời tới một khu (trong 30 phút, chưa nhận đơn sau đó): hiện lời mời thay cho gợi ý tự động
// Trả lời lời mời: máy chủ không mời lại người vừa từ chối (3 giờ), báo cáo tính tỉ lệ nhận lời
addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#idleSpot [data-ans]');if(!b)return;const id=b.closest('#idleSpot').dataset.d,a=VC.drivers(),z=a.find(y=>y.id===id),l=z&&(z.idleLog||[]).slice(-1)[0];if(!l||!l.inv)return;
  l.ans=b.dataset.ans;l.at=Date.now();if(l.ans==='go'&&!l.go)l.go=l.at;VC.saveDrivers(a);VC.toast(l.ans==='go'?'Đã báo NVC: bạn đang tới khu này':'Đã báo NVC: lần này không tiện');const w=b.closest('#idleSpot');if(l.ans==='no')w.remove();else w.querySelector('span').outerHTML='<br>✓ Đã báo NVC: bạn đang tới.'});
const lastInv=d=>{const z=VC.drivers().find(y=>y.id===d.id),l=z&&(z.idleLog||[]).slice(-1)[0];return l&&l.inv?l:null};
const invOf=d=>{const l=lastInv(d);return l&&!l.cancel&&Date.now()-l.t<18e5?l:null};
// Lời mời đã huỷ (điều phối huỷ) hoặc hết hạn (quá 30 phút chưa trả lời): báo rõ trong 1 giờ để tài xế khỏi tới khu đã có người
const invGone=d=>{const l=lastInv(d),n=Date.now();if(!l||l.ans==='no')return '';if(l.cancel&&n-l.cancel<36e5)return `✖ NVC đã huỷ lời mời tới khu <b>${E(l.a)}</b>: khu đó đã có người.`;
  if(!l.cancel&&!l.ans&&n-l.t>=18e5&&n-l.t<36e5)return `⌛ Lời mời tới khu <b>${E(l.a)}</b> đã hết hạn (quá 30 phút).`;return ''};
const idleTxt=(d,all)=>{const v=!VC.drvBusy(d.id)&&invOf(d);if(v&&v.ans==='no')return '';{const g=!v&&!VC.drvBusy(d.id)&&invGone(d);if(g)return `<div class="note" id="invGone" role="status" style="margin:0 0 12px">${g}</div>`}if(v)return `<div data-d="${E(d.id)}" class="note" id="idleSpot" role="status" style="margin:0 0 12px">📍 NVC mời bạn tới khu <b>${E(v.a)}</b>: giờ tới khu này thường đông đơn. <a href="https://www.google.com/maps/dir/?api=1&destination=${(+v.p[0]).toFixed(5)},${(+v.p[1]).toFixed(5)}" target="_blank" rel="noopener">Chỉ đường</a>${v.ans?'<br>✓ Đã báo NVC: bạn đang tới.':`<span style="display:flex;gap:8px;margin-top:8px"><button class="btn2" data-ans="go">Tôi đang tới</button><button class="btn2" data-ans="no">Không tiện</button></span>`}</div>`;
  const x=idle(d,all);if(x)idleLog(d,x);return x?`<div data-d="${E(d.id)}" class="note" id="idleSpot" role="status" style="margin:0 0 12px">💡 Rảnh ${x.min} phút rồi? Khu <b>${E(x.name||(x.p[0].toFixed(3)+', '+x.p[1].toFixed(3)))}</b> thường có ${x.n} đơn vào giờ này và giờ tới (14 ngày qua), cách bạn khoảng ${n1(x.km)} km. <a href="https://www.google.com/maps/dir/?api=1&destination=${x.p[0].toFixed(5)},${x.p[1].toFixed(5)}" target="_blank" rel="noopener">Chỉ đường</a></div>`:''};
const spotTxt=d=>{const x=sort.n===0&&spot(d);return x?`<br><span id="homeSpot">📍 Chưa có cuốc hợp đường. Khu <b>${E(x.name||(x.p[0].toFixed(3)+', '+x.p[1].toFixed(3)))}</b> thường có ${x.n} đơn vào giờ này (14 ngày qua), ${x.km<0.5?'gần như nằm trên đường về':`chỉ đi vòng thêm khoảng ${n1(x.km)} km`}. <a href="https://www.google.com/maps/dir/?api=1&destination=${x.p[0].toFixed(5)},${x.p[1].toFixed(5)}" target="_blank" rel="noopener">Chỉ đường</a></span>`:''};
const bar=(d,hid)=>{const h=ON(d);return h?`<div class="note" id="homeBar" style="margin:0 0 12px;background:#e6f4ea;border-color:#9fd3ae"><b>🏠 Đang về nhà: ${E(h.n||'nhà')}</b><br>${h.only?'Chỉ hiện':'Ưu tiên'} cuốc trả khách trong ${h.r} km quanh nhà hoặc cùng đường về.${hid?` Đang ẩn ${hid} cuốc khác hướng.`:''}${spotTxt(d)} <button class="btn2" id="homeOff" style="min-height:34px;margin-top:6px">Tắt chế độ về nhà</button></div>`:''};
function card(d){const h=H(d),L=pts(d),cur=d.home&&d.home.cur|0,lf=left(d);
  return `<div class="card" id="homeCard"><h2>🏠 Nhận chuyến về nhà</h2><p class="mute" style="margin:0 0 8px;font-size:14px">Ví dụ đang chạy ở Long Biên, nhà ở Hà Đông: bật "Đang về nhà" để được ưu tiên cuốc trả khách gần nhà hoặc cùng đường về, đỡ chạy xe không.</p>
   ${h?`${L.length>1?`<label>Điểm về</label><div id="homePts" style="display:flex;flex-wrap:wrap;gap:6px;margin:4px 0">${L.map((x,i)=>`<button class="${i===cur?'btn1':'btn2'}" data-hpt="${i}" aria-pressed="${i===cur}" style="min-height:36px;width:auto;padding:4px 12px">${E(x.n)}</button>`).join('')}</div>`
      :`<div class="row"><span class="mute">Điểm về</span><span><b>${E(h.n||'Nhà')}</b></span></div>`}
    <label for="homeR" style="margin-top:8px">Trả khách cách nhà tối đa</label><select id="homeR" style="width:100%">${RS.map(v=>`<option value="${v}"${h.r===v?' selected':''}>${v} km</option>`).join('')}</select>
    <label style="display:flex;gap:10px;align-items:center;margin:10px 0 0"><input type="checkbox" id="homeOnly"${h.only?' checked':''} style="width:22px;height:22px;flex:none"> Chỉ hiện cuốc về nhà (ẩn cuốc khác hướng)</label>
    <label for="homeAuto" style="margin-top:8px">Tự bật lúc (mỗi ngày, để trống nếu không cần)</label><input type="time" id="homeAuto" value="${E(d.home.auto||'')}" style="width:100%">
    <button class="${h.on?'btn2':'btn1'}" id="${h.on?'homeOff':'homeOn'}" style="width:100%;margin-top:10px"${!h.on&&!lf?' disabled':''}>${h.on?'Tắt chế độ về nhà':'🏠 Bật: đang về nhà'}</button>
    ${lim()?`<p class="mute" id="homeLeft" style="font-size:13px;margin:6px 0 0">${lf?`Hôm nay còn ${lf}/${lim()} lần bật.`:`Hôm nay đã bật đủ ${lim()} lần. Mai bật lại được.`}</p>`:''}
    <div class="row" style="gap:8px;margin-top:8px"><button class="btn2" id="homeSet" style="flex:1">Sửa điểm này</button>${L.length<MAXP?'<button class="btn2" id="homeAdd" style="flex:1">+ Thêm điểm về</button>':''}</div>
    ${L.length>1?'<button class="btn2" id="homeDel" style="width:100%;margin-top:8px">Xoá điểm này</button>':''}`
   :'<button class="btn1" id="homeSet" style="width:100%">Đặt điểm về nhà</button>'}<div id="homeEd"></div></div>`}
const upd=(id,f)=>{const a=VC.drivers(),x=a.find(y=>y.id===id);if(!x)return;if(x.home&&!Array.isArray(x.home.pts)){const {n,p,...r}=x.home;x.home={...r,pts:p?[{n:n||'Nhà',p}]:[],cur:0}}f(x);VC.saveDrivers(a)};
const me=()=>{try{return VC.drivers().find(x=>x.id===VC.load(VC.K.dsess,null))}catch(e){return null}};
const redraw=()=>{try{window.app&&window.app()}catch(e){}};
function editor(d,add){const el=$('homeEd');if(!el)return;const h=add?{}:H(d)||{};let pt=h.p||null;
  el.innerHTML=`<label for="homeN" style="margin-top:10px">Tên điểm về</label><input id="homeN" maxlength="60" value="${E(h.n||'')}" placeholder="${add&&pts(d).length?'Ví dụ: Nhà bố mẹ':'Ví dụ: Nhà ở Hà Đông'}">
   <div class="row" style="gap:8px;margin-top:8px"><button class="btn2" id="homeGps" style="flex:1">📍 Lấy chỗ đang đứng</button><button class="btn2" id="homeMap" style="flex:1">🗺️ Chọn trên bản đồ</button></div>
   <div id="homeM" style="margin-top:8px"></div><p class="mute" id="homeT" style="font-size:13px">${pt?`Đã chọn ${pt[0].toFixed(4)}, ${pt[1].toFixed(4)}`:'Đứng ở nhà bấm "Lấy chỗ đang đứng", hoặc chọn trên bản đồ.'}</p>
   <button class="btn1" id="homeSave" style="width:100%">Lưu điểm về</button>`;
  const setP=p=>{pt=p;$('homeT').textContent=`Đã chọn ${p[0].toFixed(4)}, ${p[1].toFixed(4)}`};
  $('homeGps').onclick=()=>{if(!navigator.geolocation){VC.toast('Máy này không lấy được vị trí. Chọn trên bản đồ.');return}$('homeT').textContent='Đang lấy vị trí…';
    navigator.geolocation.getCurrentPosition(p=>setP([p.coords.latitude,p.coords.longitude]),()=>{$('homeT').textContent='Chưa lấy được vị trí. Cho phép quyền vị trí hoặc chọn trên bản đồ.'},{enableHighAccuracy:true,timeout:15000})};
  $('homeMap').onclick=()=>{const c=pt||pos(d,VC.orders())||[21.0285,105.8542];VC.need('vc-map.js').then(()=>VC.mapPick($('homeM'),c,setP,13)).catch(()=>{$('homeT').textContent='Không tải được bản đồ. Kiểm tra mạng.'})};
  $('homeSave').onclick=()=>{if(!pt){VC.toast('Chọn điểm về trước');return}const n=$('homeN').value.trim()||'Nhà',P={n,p:pt.map(v=>Math.round(v*1e5)/1e5)};
    upd(d.id,x=>{const o=x.home||{pts:[],cur:0,r:R0};if(add||!o.pts.length){o.pts.push(P);o.cur=o.pts.length-1}else o.pts[o.cur|0]=P;o.r=o.r||R0;o.t=Date.now();x.home=o});VC.toast('Đã lưu điểm về: '+n);redraw()}}
// Bật (tay hoặc hẹn giờ): tính một lần trong số lần được bật hôm nay
function turnOn(d,auto){if(!left(d)){VC.toast(`Hôm nay đã bật đủ ${lim()} lần chế độ về nhà`);return false}
  away=false;upd(d.id,x=>{x.home.on=true;x.home.onT=Date.now();const c=x.home.cnt&&x.home.cnt.day===dk()?x.home.cnt:{day:dk(),k:0};c.k++;x.home.cnt=c;if(auto)x.home.autoDay=dk()});watch(true);
  VC.toast(auto?`🏠 Đã tự bật chế độ về nhà (${d.home.auto})`:'🏠 Đang về nhà: ưu tiên cuốc cùng đường');redraw();return true}
function turnOff(d,msg){upd(d.id,x=>{if(x.home){x.home.on=false;x.home.onT=0}});watch(false);VC.toast(msg||'Đã tắt chế độ về nhà');redraw()}
// Theo dõi vị trí khi đang về nhà; đã ra xa (trên 1,5 km) rồi tới cách điểm về dưới 0,7 km thì tự tắt (bật ngay tại nhà thì không tắt)
function watch(on){if(!navigator.geolocation)return;
  if(on&&!gw)gw=navigator.geolocation.watchPosition(p=>{GPS={p:[p.coords.latitude,p.coords.longitude],t:Date.now()};const d=me(),h=ON(d);if(!h)return;const k=VC.hav(GPS.p,h.p);if(k>1.5)away=true;if(away&&k<0.7)turnOff(d,`🏠 Đã về tới ${h.n||'nhà'}, tắt chế độ về nhà`)},()=>{},{enableHighAccuracy:false,maximumAge:6e4,timeout:2e4})||1;
  if(!on&&gw){try{navigator.geolocation.clearWatch(gw)}catch(e){}gw=0;GPS=null}}
// Hẹn giờ: tới giờ (trong vòng 3 tiếng sau giờ hẹn), chưa bật, hôm nay chưa tự bật thì bật
function tick(t=Date.now()){const d=me(),h=d&&H(d);if(!h)return;const a=d.home.auto;if(h.on||!a||d.home.autoDay===dk(t)||!/^\d\d:\d\d$/.test(a))return;
  const x=new Date(t),[hh,mm]=a.split(':').map(Number),at=new Date(x.getFullYear(),x.getMonth(),x.getDate(),hh,mm).getTime();
  if(t>=at&&t-at<3*36e5){if(!turnOn(d,true))upd(d.id,z=>{z.home.autoDay=dk(t)})}}
document.addEventListener('click',e=>{const b=e.target.closest('#homeSet,#homeAdd,#homeDel,#homeOn,#homeOff,[data-hpt]');if(!b)return;const d=me();if(!d)return;
  if(b.id==='homeSet'||b.id==='homeAdd'){editor(d,b.id==='homeAdd');return}
  if(b.dataset.hpt){upd(d.id,x=>{x.home.cur=+b.dataset.hpt});redraw();return}
  if(b.id==='homeDel'){const h=H(d);if(!confirm(`Xoá điểm về "${h.n}"?`))return;upd(d.id,x=>{x.home.pts.splice(x.home.cur|0,1);x.home.cur=0});redraw();return}
  if(b.id==='homeOn')turnOn(d);else turnOff(d)});
document.addEventListener('change',e=>{const t=e.target;if(!['homeR','homeOnly','homeAuto'].includes(t.id))return;const d=me();if(!d)return;
  upd(d.id,x=>{if(!x.home)return;if(t.id==='homeR')x.home.r=+t.value;else if(t.id==='homeOnly')x.home.only=t.checked;else if((x.home.auto||'')!==t.value){x.home.auto=t.value||'';x.home.autoDay=''}});
  if(t.id==='homeAuto'){VC.toast(t.value?`Sẽ tự bật chế độ về nhà lúc ${t.value} mỗi ngày`:'Đã bỏ hẹn giờ tự bật');tick()}redraw()});
// Vị trí khi rảnh: chỉ khi tài xế đã cho phép vị trí (không hỏi), đang nhận đơn, không chở đơn; làm tròn khoảng 100 m, 5 phút một lần. Máy chủ dùng để mời đúng người gần nhất
let shT=0;function share(t=Date.now()){const d=me();if(!d||!d.on||t-shT<3e5||!navigator.geolocation||!navigator.permissions)return;shT=t;
  navigator.permissions.query({name:'geolocation'}).then(s=>{if(s.state==='granted'&&!VC.drvBusy(d.id))navigator.geolocation.getCurrentPosition(p=>upd(d.id,z=>{z.idleP={p:[+p.coords.latitude.toFixed(3),+p.coords.longitude.toFixed(3)],t:Date.now()}}),()=>{},{maximumAge:3e5,timeout:2e4})}).catch(()=>{})}
setTimeout(()=>{const d=me();if(ON(d))watch(true);tick();share()},1500);setInterval(()=>{tick();share()},30000);
// Tab Thu nhập: km chạy không 7 ngày qua, so ngày có và không bật về nhà
const earn=(d,H)=>{if(!d||!VC.emptyKm)return '';const X=VC.emptyKm(H,Date.now(),7,d.id),r=X.R[0];if(!r||r.n<2)return '';const p=v=>String(v).replace('.',',')+'%';
  return `<div class="note" id="emptyMe" style="margin:0 0 12px">🛣️ 7 ngày qua bạn chạy không <b>${n1(r.empty)} km</b> (${p(r.pct)} quãng đường).${X.home!=null&&X.other!=null?` Ngày bật về nhà: ${p(X.home)}, ngày không bật: ${p(X.other)}.${X.home<X.other?' Bật "Đang về nhà" giúp bạn đỡ chạy xe không.':''}`:''}</div>`};
// Cuốc thuận đường (Cấu hình › veNha.giamPhanTram, 0 = tắt): tài xế đang về nhà nhận cuốc cùng đường thì khách được giảm.
// Cuốc tiền mặt: khách trả ít hơn. Cuốc đã trả trước (ví, thẻ…): phần giảm hoàn vào ví NVC (o.hmWal, app khách cộng ví khi thấy).
// Phần tài xế chịu (taiXeChiuPhanTram) trừ vào thu nhập (o.hmTx), còn lại NVC chịu.
// Mức NVC chịu tối đa mỗi ngày (veNha.ngayToiDa, 0 = không giới hạn): chạm mức thì ngưng giảm tới hôm sau (cuốc cuối có thể vượt nhẹ).
// Có máy chủ: máy chủ giữ mức (máy tài xế chỉ thấy đơn của mình) và bỏ phần giảm nếu đã hết. Bản chạy thử: tính trên đơn trong máy.
const spent=(L,t)=>{const d=new Date(t||Date.now());d.setHours(0,0,0,0);return (L||VC.orders()).filter(o=>o.hmOff&&!o.cancel&&(o.hmT||o.t)>=+d).reduce((s,o)=>s+o.hmOff-(o.hmTx||0),0)};
const capOut=()=>{const c=+VC.EX.veNha.ngayToiDa||0;return c>0&&!VC.srvOn()&&spent()>=c};
const disc=o=>{const X=VC.EX.veNha,p=+X.giamPhanTram||0;if(!p||o.hmOff||!(o.total>0)||capOut())return 0;
  const x=Math.min(VC.vnd(o.total*p/100),+X.giamToiDa||Infinity,o.total);if(x<=0)return 0;o.hmOff=x;o.hmT=Date.now();o.total-=x;o.disc=(o.disc||0)+x;o.hmTx=VC.vnd(x*Math.min(100,+X.taiXeChiuPhanTram||0)/100);if(!VC.isCash(o))o.hmWal=x;
  o.lines=[...(o.lines||[]),['🏠 Giảm cuốc thuận đường',-x]];return x};
// Nợ sắp chạm hạn mức (từ 80%): nhắc trước khi bị tạm dừng nhận đơn
const near=d=>{const l=+VC.EX.taiKhoan.hanMuc||0;if(!l)return '';const S=VC.debtState(d),b=S.bal-Math.max(0,S.wait);if(S.lock||b<l*.8)return '';
  return `<div class="note" id="debtNear" role="status" style="margin:0 0 12px">⚠️ Bạn đang nợ NVC <b>${VC.fmt(b)}</b>, sắp chạm hạn mức ${VC.fmt(l)}. Trả trước để không bị tạm dừng nhận đơn. <button class="btn2" data-pay="1" style="margin-top:8px;width:100%">Chuyển khoản trả nợ</button></div>`};
// Vừa bấm đã giao: máy đang ở cách điểm giao bao xa (chỉ khi đã cho phép vị trí và điểm giao có toạ độ thật). Chỉ lưu số km, không lưu vị trí
function far(o){const p=o.gk&&Array.isArray(o.gp)?o.gp[VC.seqOf(o).slice(-1)[0]+1]:null;if(!p||!navigator.geolocation||!navigator.permissions)return;
  navigator.permissions.query({name:'geolocation'}).then(s=>{if(s.state==='granted')navigator.geolocation.getCurrentPosition(g=>{const c=g.coords;if(c.accuracy>500)return;const k=Math.round(VC.hav([c.latitude,c.longitude],p)/1.35*10)/10;VC.updOrder(o.id,z=>{z.farD=k})},()=>{},{enableHighAccuracy:true,maximumAge:3e4,timeout:15e3})}).catch(()=>{})}
VC.home={near,far,share,invOf,lastInv,invGone,spot,idle,idleFor,idleTxt,match,tag,sort,bar,card,watch,tick,pos,earn,disc,spent,capOut,turnOn:a=>turnOn(me(),a)};
})();
