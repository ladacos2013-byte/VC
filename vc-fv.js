// NVC – trang quản lý, tab Tài xế: ca làm và ảnh khuôn mặt.
// • Đối chiếu ảnh ca với ảnh chân dung lúc đăng ký: "Đúng người" hoặc "Không phải người này" (tạm dừng nhận đơn, chờ duyệt như ảnh sai 3 lần).
// • Quên kết thúc ca (fvMiss, máy chủ hoặc app ghi), giờ nhận đơn 7 ngày (từ onLog), cảnh báo lái quá 10 giờ một ngày, tải CSV.
// • Cách chụp riêng từng tài xế (fvMode): theo loại xe / 2 lần mỗi ngày / theo đơn.
(()=>{const VC=window.VC;if(!VC||VC.fvAdm)return;
const E=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const hm=t=>{const d=new Date(t);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')};
const dk=t=>VC.dKey(t),dd=k=>k.split('-').reverse().slice(0,2).join('/');
const MAXH=10,MODE={'':'Theo loại xe','ca':'2 lần/ngày (bắt đầu, kết thúc ca)','don':'Theo đơn'};
const days=n=>{const a=[];for(let i=n-1;i>=0;i--)a.push(dk(Date.now()-i*864e5));return a};
// Giờ nhận đơn theo ngày: cắt các khoảng bật/tắt theo nửa đêm
function hours(d){const H={},now=Date.now();
  for(const [a,b] of d.onLog||[]){let s=a;const e=b||now;while(s<e){const m=new Date(s).setHours(24,0,0,0),x=Math.min(e,m),k=dk(s);
    const h=H[k]||(H[k]={ms:0,a:s,b:x});h.ms+=x-s;h.a=Math.min(h.a,s);h.b=Math.max(h.b,x);s=x}}
  for(const f of d.fvLog||[])if(f.ok&&/^(Bắt đầu|Kết thúc) ca/.test(f.why||'')){const h=H[dk(f.t)]||(H[dk(f.t)]={ms:0,a:f.t,b:f.t});if(/^Bắt/.test(f.why))h.in=h.in||f.t;else h.out=f.t}
  for(const m of d.fvMiss||[]){const h=H[m.day]||(H[m.day]={ms:0});h.miss=m}
  return H}
const live=()=>VC.drivers().filter(d=>!d.del&&!d.pend);
// Ảnh chân dung nhỏ (160 px) để khách thấy tài xế khi đón: tạo từ ảnh chân dung lúc đăng ký, lưu ở d.avS (chỉ quản trị đặt)
const mk=new Set();
async function avsMake(D){for(const d of D){if(d.avS||!d.regPic||!d.regPic.av||mk.has(d.id))continue;mk.add(d.id);
  try{const src=VC.media&&VC.media.isRef(d.regPic.av)?await VC.media.load(d.regPic.av):d.regPic.av;if(!src)continue;
    const img=new Image();await new Promise(r=>{img.onload=img.onerror=r;img.src=src});if(!img.width)continue;
    const k=Math.min(1,160/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);
    c.getContext('2d').drawImage(img,0,0,c.width,c.height);const u=c.toDataURL('image/jpeg',.7),ref=VC.media?VC.media.put(u):u;
    const a=VC.drivers(),x=a.find(y=>y.id===d.id);if(x&&!x.avS){x.avS=ref;VC.saveDrivers(a)}}catch(e){}}}
// ---- Máy chấm điểm giống nhau (face-api, MIT, lib/face-api): khoảng cách giữa ảnh ca và ảnh chân dung, lưu ở fvLog[].sim
// Dưới 0,5: giống · 0,5–0,6: hơi giống · trên 0,6: khác. -1: không đọc được mặt ở ảnh chân dung · -2: không thấy mặt ở ảnh ca.
// Chỉ để xếp ảnh nghi vấn lên đầu; quản trị vẫn tự xem và bấm Đúng người / Không phải người này.
const AI={p:null,busy:0};
const simK=x=>x.sim==null?0:x.sim<0?0.55:x.sim;
const simTag=x=>x.sim==null?'':x.sim===-1?'<span class="pill">Ảnh chân dung không rõ mặt</span> ':x.sim===-2?'<span class="pill bad">Không thấy mặt</span> ':x.sim<0.5?`<span class="pill ok">✅ Giống (${String(x.sim).replace('.',',')})</span> `:x.sim<0.6?`<span class="pill">❔ Hơi giống (${String(x.sim).replace('.',',')})</span> `:`<span class="pill bad">⚠️ Khác (${String(x.sim).replace('.',',')})</span> `;
function aiLoad(){if(AI.p)return AI.p;const U='lib/face-api/';
  AI.p=new Promise((res,rej)=>{if(window.faceapi)return res();const sc=document.createElement('script');sc.src=U+'face-api.js';sc.onload=res;sc.onerror=()=>rej(new Error('lib'));document.head.appendChild(sc)})
   .then(async()=>{const f=window.faceapi;await Promise.all([f.nets.tinyFaceDetector,f.nets.faceLandmark68TinyNet,f.nets.faceRecognitionNet].map(n=>n.loadFromUri(U+'model')));return f});
  AI.p.catch(()=>{AI.p=null});return AI.p}
async function aiImg(ref){const src=VC.media&&VC.media.isRef(ref)?await VC.media.load(ref):ref;if(!src)return null;const i=new Image();await new Promise(r=>{i.onload=i.onerror=r;i.src=src});return i.width?i:null}
async function aiDesc(f,ref,C){if(C.has(ref))return C.get(ref);const i=await aiImg(ref);let v=null;
  try{const r=i&&await f.detectSingleFace(i,new f.TinyFaceDetectorOptions({inputSize:320,scoreThreshold:0.35})).withFaceLandmarks(true).withFaceDescriptor();v=r?r.descriptor:null}catch(e){}C.set(ref,v);return v}
async function aiRun(){if(AI.busy)return 0;AI.busy=1;redraw();let n=0;
  try{const f=await aiLoad(),C=new Map(),t7=Date.now()-7*864e5,out=[];
    for(const d of live()){const av=d.regPic&&d.regPic.av;if(!av)continue;
      for(const x of (d.fvLog||[]).filter(x=>x.ok&&x.pic&&!x.chk&&x.sim==null&&x.t>t7).slice(0,6)){const A=await aiDesc(f,av,C),B=A?await aiDesc(f,x.pic,C):null;
        out.push([d.id,x.t,!A?-1:!B?-2:Math.round(f.euclideanDistance(A,B)*100)/100])}}
    if(out.length){const a=VC.drivers();for(const [id,t,v] of out){const x=((a.find(y=>y.id===id)||{}).fvLog||[]).find(e=>e.t===t);if(x&&x.sim==null){x.sim=v;n++}}if(n)VC.saveDrivers(a)}
    try{localStorage.setItem('vc_fv_ai','1')}catch(e){}}
  catch(e){VC.toast&&VC.toast('Chưa tải được máy chấm điểm, thử lại sau')}
  finally{AI.busy=0;redraw()}return n}
// Thẻ vẽ ngay sau khi tab Tài xế hiện xong (bảng giờ làm tính trên nhiều tài xế, không làm chậm lúc mở tab)
let fT=0;
// Máy chấm thấy ảnh khác chân dung (điểm từ 0,6) mà quản trị chưa xem: báo ngay đầu tab Tài xế
const badN=()=>{const t7=Date.now()-7*864e5;return live().reduce((n,d)=>n+(d.fvLog||[]).filter(x=>x.ok&&x.pic&&!x.chk&&x.sim>=0.6&&x.t>t7).length,0)};
function warn(){const P=document.getElementById('pDrv');if(!P)return;const n=badN(),el=document.getElementById('fvWarn'),h=n?`<div class="card" id="fvWarn" style="border:2px solid #c92a2a;padding:10px 12px"><b>⚠️ ${n} ảnh ca khác ảnh chân dung cần xem</b> <button class="btn b2 sm" data-fvgo="1">Xem ngay</button></div>`:'';
  if(el){if(el.outerHTML!==h)el.outerHTML=h||''}else if(h){const T=document.getElementById('drvTop');T?T.insertAdjacentHTML('afterend',h):P.insertAdjacentHTML('afterbegin',h)}}
function card(D){clearTimeout(fT);fT=setTimeout(()=>{const el=document.getElementById('fvCa');if(el)el.outerHTML=full(D)||'<div id="fvCa"></div>';warn()},30);return '<div id="fvCa"></div>'}
function full(D){const C=VC.EX.xacThuc;D=(D||live()).filter(d=>!d.del&&!d.pend);setTimeout(()=>avsMake(D),0);
  try{if(localStorage.getItem('vc_fv_ai')==='1'&&!AI.busy&&D.some(d=>d.regPic&&d.regPic.av&&(d.fvLog||[]).some(x=>x.ok&&x.pic&&!x.chk&&x.sim==null&&x.t>Date.now()-7*864e5)))setTimeout(aiRun,800)}catch(e){}if(!C.bat&&!D.some(d=>(d.fvMiss||[]).length))return '';
  const wk=days(7),t7=Date.now()-7*864e5;
  const Q=D.flatMap(d=>(d.fvLog||[]).filter(x=>x.ok&&x.pic&&!x.chk&&x.t>t7).slice(0,4).map(x=>({d,x}))).sort((a,b)=>simK(b.x)-simK(a.x)||b.x.t-a.x.t).slice(0,12);
  const M=D.flatMap(d=>(d.fvMiss||[]).filter(m=>m.t>t7).map(m=>({d,m}))).sort((a,b)=>b.m.t-a.m.t);
  const im=(s,a)=>s?`<img src="${E(s)}" alt="${E(a)}" style="width:84px;height:84px;object-fit:cover;border-radius:10px">`:'<div class="small" style="width:84px">Chưa có ảnh chân dung</div>';
  // Chỉ tài xế có giờ nhận đơn, ảnh hoặc quên kết thúc ca trong 7 ngày (nhiều giờ nhất lên trên, tối đa 50 dòng; CSV có đủ)
  const act=d=>(d.onLog||[]).some(e=>(e[1]||Date.now())>t7)||(d.fvMiss||[]).some(m=>m.t>t7)||(d.fvLog||[]).some(f=>f.t>t7);
  const HS=D.filter(act).map(d=>{const H=hours(d);return {d,H,n:wk.reduce((s,k)=>s+(H[k]?H[k].ms+(H[k].miss?1:0)+(H[k].in?1:0):0),0)}}).filter(x=>x.n>0).sort((a,b)=>b.n-a.n).slice(0,50);
  const rows=HS.map(({d,H})=>{const solo=VC.faceSolo(d);return `<tr><td><b>${E(d.n)}</b><div class="small">${E(d.id)} · ${E(d.plate||'')}</div></td>
    <td><select data-fvmode="${E(d.id)}" aria-label="Cách chụp ảnh của ${E(d.n)}">${Object.entries(MODE).map(([k,v])=>`<option value="${k}"${(d.fvMode||'')===k?' selected':''}>${E(v)}</option>`).join('')}</select><div class="small">${solo?'Đang: 2 lần/ngày':'Đang: theo đơn'}</div></td>
    ${wk.map(k=>{const h=H[k];if(!h)return '<td class="small">–</td>';const g=h.ms/36e5,over=g>MAXH;
      return `<td${over?' style="color:var(--bad);font-weight:700"':''} title="${h.a?hm(h.a)+'–'+hm(h.b):''}">${g?g.toFixed(1).replace('.',',')+' g':'–'}${over?' ⚠️':''}${h.miss?'<div><span class="pill bad">Quên kết thúc ca</span></div>':''}</td>`}).join('')}</tr>`}).join('');
  return `<div class="card" id="fvCa"><h2>🕘 Ca làm và đối chiếu ảnh</h2>
   <p class="hint">Xe 1 lái chụp ảnh khi bắt đầu ca và khi kết thúc ca. Xe 2 lái (hộ kinh doanh, công ty) chụp theo đơn. Quên kết thúc ca thì tự tắt nhận đơn sau 2 giờ không mở app.</p>
   ${Q.length?`<h3>Đối chiếu với ảnh chân dung (${Q.length})</h3><p class="small">${AI.busy?'🤖 Đang chấm điểm…':`<button class="btn b2 sm" data-fvai="1">🤖 Máy chấm điểm giống nhau</button> Chạy ngay trên máy này, không gửi ảnh đi đâu (lần đầu tải khoảng 8 MB). Ảnh khác nhiều xếp lên đầu.`}</p><div style="display:flex;gap:14px;flex-wrap:wrap">${Q.map(({d,x})=>`<div class="tk" style="min-width:200px"><div style="display:flex;gap:6px">
     <div><div class="small">Chân dung</div>${im(d.regPic&&d.regPic.av,'Ảnh chân dung của '+d.n)}</div><div><div class="small">${E(hm(x.t))} ${E(dd(dk(x.t)))}</div>${im(x.pic,'Ảnh ca của '+d.n)}</div></div>
     <div class="small">${simTag(x)}<b>${E(d.n)}</b> · ${E(x.why)}</div><div class="chips" style="margin-top:4px"><button class="btn b1 sm" data-fvc="${E(d.id)}" data-fvt="${x.t}" data-fvv="ok">Đúng người</button><button class="btn b3 sm" data-fvc="${E(d.id)}" data-fvt="${x.t}" data-fvv="no">Không phải người này</button></div></div>`).join('')}</div>`:''}
   ${M.length?`<h3>Quên kết thúc ca 7 ngày qua (${M.length})</h3>${M.map(({d,m})=>`<div class="small">⚠️ <b>${E(d.n)}</b> · ${E(d.plate||'')} · ngày ${E(dd(m.day))}: ${E(m.why)}</div>`).join('')}`:''}
   <h3>Giờ nhận đơn 7 ngày</h3><p class="small">Đỏ: quá ${MAXH} giờ một ngày, nhắc tài xế nghỉ cho an toàn.</p>
   ${rows?'':'<p class="small">7 ngày qua chưa tài xế nào bật nhận đơn.</p>'}<div style="overflow-x:auto"><table><thead><tr><th>Tài xế</th><th>Cách chụp ảnh</th>${wk.map(k=>`<th>${dd(k)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>
   <button class="btn b2 sm" data-fvcsv="1" style="margin-top:8px">Tải bảng giờ làm (CSV)</button>
   <h3>Đổi cách chụp ảnh cho tài xế bất kỳ</h3><div class="chips"><input id="fvPkD" placeholder="Mã tài xế hoặc số điện thoại" aria-label="Mã tài xế hoặc số điện thoại" style="max-width:220px">
   <select id="fvPkM" aria-label="Cách chụp ảnh">${Object.entries(MODE).map(([k,v])=>`<option value="${k}">${E(v)}</option>`).join('')}</select><button class="btn b1 sm" data-fvpk="1">Lưu</button></div></div>`}
function csv(){const L=[['Mã tài xế','Tên','Biển số','Ngày','Bật nhận đơn đầu tiên','Tắt cuối cùng','Số giờ nhận đơn','Ảnh bắt đầu ca','Ảnh kết thúc ca','Quên kết thúc ca']];
  for(const d of live()){const H=hours(d);for(const k of Object.keys(H).sort()){const h=H[k];L.push([d.id,d.n,d.plate||'',k,h.a?hm(h.a):'',h.b?hm(h.b):'',(h.ms/36e5).toFixed(2),h.in?hm(h.in):'',h.out?hm(h.out):'',h.miss?'Có':''])}}
  const s='\ufeff'+L.map(r=>r.map(x=>{x=String(x);if(/^[=+\-@]/.test(x))x="'"+x;return /[",\n;]/.test(x)?'"'+x.replace(/"/g,'""')+'"':x}).join(',')).join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([s],{type:'text/csv;charset=utf-8'}));a.download='gio-lam-tai-xe-'+dk(Date.now())+'.csv';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)}
const redraw=()=>{try{if(typeof drv==='function')drv()}catch(e){}};
const upd=(id,fn)=>{const a=VC.drivers(),d=a.find(x=>x.id===id);if(!d)return;fn(d);VC.saveDrivers(a);redraw()};
// Đối chiếu ảnh: không phải người này → tạm dừng nhận đơn, đưa vào "Chờ duyệt" (mở khoá hay khoá tài khoản như ảnh sai 3 lần)
function check(id,t,ok){upd(id,d=>{const x=(d.fvLog||[]).find(f=>f.t===t);if(!x)return;x.chk=ok?'ok':'no';x.chkT=Date.now();
  if(!ok){d.fvLock={t:Date.now(),st:'Chờ duyệt',pic:x.pic,why:'NVC đối chiếu: không giống ảnh chân dung',n:0,own:d.own?{...d.own}:null};d.on=false;delete d.fvOut}
  VC.audit(ok?'Đối chiếu ảnh khuôn mặt: đúng người':'Đối chiếu ảnh khuôn mặt: không phải người này, tạm dừng nhận đơn',`${d.n} (${d.id})`,'',x.why||'',new Date(t).toLocaleString('vi-VN'))})}
document.addEventListener('click',e=>{const b=e.target.closest('[data-fvc],[data-fvcsv],[data-fvpk],[data-fvai],[data-fvgo]');if(!b)return;
  if(b.dataset.fvai){aiRun();return}
  if(b.dataset.fvgo){const c=document.getElementById('fvCa');c&&c.scrollIntoView({behavior:'smooth',block:'start'});return}
  if(b.dataset.fvcsv){csv();return}
  if(b.dataset.fvpk){const q=document.getElementById('fvPkD').value.trim().toUpperCase(),v=document.getElementById('fvPkM').value,ph=q.replace(/\D/g,''),d=live().find(x=>x.id.toUpperCase()===q||(ph.length>=9&&String(x.ph||'').replace(/\D/g,'').endsWith(ph.slice(-9))));
    if(!d){VC.toast&&VC.toast('Không tìm thấy tài xế. Tải lại trang rồi thử lại.');return}setMode(d.id,v);VC.toast&&VC.toast('Đã lưu cách chụp ảnh: '+d.n);return}
  const ok=b.dataset.fvv==='ok';if(!ok&&!confirm('Tạm dừng nhận đơn của tài xế này và đưa ảnh vào mục Chờ duyệt?'))return;check(b.dataset.fvc,+b.dataset.fvt,ok)});
const setMode=(id,v)=>upd(id,d=>{const o=d.fvMode||'';if(v)d.fvMode=v;else delete d.fvMode;delete d.fvOut;VC.audit('Đổi cách chụp ảnh khuôn mặt',`${d.n} (${d.id})`,MODE[o],MODE[v])});
document.addEventListener('change',e=>{const s=e.target.closest('[data-fvmode]');if(s)setMode(s.dataset.fvmode,s.value)});
// Thẻ ảnh khuôn mặt chờ duyệt / ảnh gần đây (chuyển từ admin.html; dùng esc, when, showPh của trang quản lý)
VC.faceCardA=(()=>{const esc=E,when=VC.when,showPh=VC.showPh;return function(D){const C=VC.EX.xacThuc,Q=D.filter(d=>d.fvLock&&d.fvLock.st==='Chờ duyệt'),R=D.flatMap(d=>(d.fvLog||[]).slice(0,3).map(x=>({d,x}))).sort((a,b)=>b.x.t-a.x.t).slice(0,12);
  if(!C.bat&&!Q.length&&!R.length)return '';
  const im=(src,alt)=>src?`<img src="${esc(src)}" alt="${esc(alt)}" style="width:96px;height:96px;object-fit:cover;border-radius:10px">`:'<div class="small">Không có ảnh</div>';
  return `<div class="card" id="fvAdm"><h2>🙂 Xác thực khuôn mặt tài xế</h2><p class="hint">${C.bat?`Xe 1 lái chụp khi bắt đầu và kết thúc ca. Xe 2 lái chụp khi mở app nhận đơn, sau đơn đầu tiên và khoảng ${C.ngauNhien} đơn ngẫu nhiên mỗi ngày. Sai ${C.thuLai} lần thì tạm dừng nhận đơn chờ NVC xem ảnh.`:'Đang tắt xác thực khuôn mặt (Bảng giá › Xác thực khuôn mặt tài xế).'} So khớp khuôn mặt tự động làm ở giai đoạn 3; bây giờ NVC đối chiếu bằng mắt.</p>
   ${Q.length?`<h3>Chờ duyệt (${Q.length})</h3>${Q.map(d=>{const ok=(d.fvLog||[]).find(x=>x.ok),o=VC.ownOf(d);return `<div class="tk"><b>${esc(d.n)}</b> · ${esc(d.id)} · ${esc(d.plate)} <span class="pill bad">Khoá ${esc(when(d.fvLock.t))}</span>
     <div class="small">Lỗi lần cuối: ${esc(d.fvLock.why)} · ${esc(VC.OWN[o.loai])}${o.ten?' '+esc(o.ten):''}${o.ph?' · đã báo chủ xe '+esc(showPh(o.ph)):''}</div>
     <div style="display:flex;gap:10px;margin-top:6px;flex-wrap:wrap"><div><div class="small">Ảnh không đạt</div>${im(d.fvLock.pic,'Ảnh không đạt của '+d.n)}</div><div><div class="small">Ảnh đạt gần nhất</div>${im(ok&&ok.pic,'Ảnh đạt gần nhất của '+d.n)}</div></div>
     <div class="chips" style="margin-top:6px"><button class="btn b1 sm" data-fvok="${esc(d.id)}">Đúng người, mở khoá</button><button class="btn b3 sm" data-fvno="${esc(d.id)}">Không đúng người, khoá tài khoản</button></div></div>`}).join('')}`:''}
   <h3>Ảnh gần đây</h3>${R.length?`<div style="display:flex;gap:10px;flex-wrap:wrap">${R.map(({d,x})=>`<div style="width:110px">${im(x.pic,'Ảnh '+d.n+' '+when(x.t))}<div class="small"><b>${esc(d.n)}</b> ${x.ok?'✅':'❌'}<br>${esc(when(x.t))}<br>${esc(x.why)}${x.err?' · '+esc(x.err):''}</div></div>`).join('')}</div>`:'<p class="small">Chưa có ảnh nào.</p>'}</div>`}})();
VC.fvAdm=card;VC.fvAi=aiRun;VC.fvBad=badN;VC.fvFull=full;VC.fvAvs=avsMake;VC.fvHours=hours;VC.fvCsv=csv})();
