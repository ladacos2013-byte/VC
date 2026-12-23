// NVC – tiện ích đặt đơn cho app khách, index.html nạp sau khi trang đã chạy: giữ đơn nhập dở, đổi chiều lấy/giao, nói địa chỉ,
// nhắc điểm lấy và giao trùng nhau, nhắc hàng cấm, lọc lịch sử đơn + tải CSV, đặt chiều ngược lại, thêm đơn hẹn vào lịch.
(function(){if(!window.VC||VC.kh)return;
const {esc,fmt,stage,when,label}=VC,KD='vc_draft',DAY=864e5,N=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
let X=null,$=null;
// ---- Đơn nhập dở: chỉ lưu trên máy này, giữ 24 giờ, đặt xong hoặc đăng xuất thì xoá. Không lưu ảnh
const F=['from','to','what','kg','pcs','cod','val','note','at','carT','carP','carS'],SK=['svc','stops','rcv','veh','auto','pax','lug','rOv','sOv','when'];
const snap=()=>{const d={};for(const i of F){const e=$(i);if(e&&e.value)d[i]=e.value}const s={};for(const k of SK)s[k]=X.st[k];return JSON.stringify({d,s})};
let base='',tm=0;
function save(){clearTimeout(tm);tm=setTimeout(()=>{const j=snap();if(j===base)return;const {d,s}=JSON.parse(j);
  try{if(!d.from&&!d.to&&!(s.rcv||[]).some(r=>r&&(r.n||r.p))){localStorage.removeItem(KD);return}const u=X.me();localStorage.setItem(KD,JSON.stringify({t:Date.now(),u:u?u.ph:'',d,s}))}catch(e){}},400)}
const drop=()=>{clearTimeout(tm);try{localStorage.removeItem(KD)}catch(e){}const b=$('khDraft');if(b)b.remove()};
function draft(){let j=null;try{j=JSON.parse(localStorage.getItem(KD)||'null')}catch(e){}if(!j||!j.d||!j.s)return null;const u=X.me();
  if(Date.now()-j.t>DAY||(j.u&&(!u||u.ph!==j.u))){drop();return null}return j}
function fill(j){const s=j.s,st=X.st;X.setSvc(['goods','ride','tow'].includes(s.svc)?s.svc:'goods');for(const k of SK)if(k!=='svc'&&s[k]!==undefined)st[k]=s[k];st.stops=Array.isArray(st.stops)?st.stops.map(String).slice(0,4):[];st.rcv=Array.isArray(st.rcv)&&st.rcv.length?st.rcv.map(r=>r||{}):[{}];
  for(const i of F)if(j.d[i]!=null&&$(i))$(i).value=j.d[i];
  if(st.when==='later'&&new Date(j.d.at||0).getTime()>Date.now()+15*6e4){$('at').classList.remove('hide')}else{st.when='now';$('at').value='';$('at').classList.add('hide')}
  document.querySelectorAll('#when .chip').forEach(c=>c.classList.toggle('on',c.dataset.w===st.when));X.rcvRender();X.stopsRender();X.senderRender();X.render()}
function offer(){const j=draft();if(!j||JSON.stringify({d:j.d,s:j.s})===snap())return;const p=[j.d.from,j.d.to].filter(Boolean).join(' → ');
  $('vBook').insertAdjacentHTML('afterbegin',`<div class="note" id="khDraft" role="status" style="margin:0 0 12px">📝 <b>Bạn đang nhập dở một đơn</b>${p?`<br><span>${esc(p)}</span>`:''}<div class="g3" style="margin-top:8px"><button class="btn2" id="khNo">Bỏ</button><button class="btn1" id="khYes">Nhập tiếp</button></div></div>`);
  $('khYes').onclick=()=>{$('khDraft').remove();fill(j);X.toast('Đã điền lại đơn đang nhập dở')};$('khNo').onclick=drop}
// ---- Đổi chiều, nói địa chỉ
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
function swap(){const st=X.st,a=$('from').value,L=[a,$('to').value,...st.stops].reverse();
  if(X.ride()){$('from').value=L[0];$('to').value=L[1];st.stops=L.slice(2)}
  else{const r=st.rcv[0]||{},u=X.me(),s=st.sOv||(u?{n:u.n,p:u.ph}:{});$('from').value=$('to').value;$('to').value=a;st.rcv[0]={n:s.n||'',p:s.p||''};st.sOv=r.n||r.p?(u&&VC.normPh(r.p||'')===u.ph?null:{n:r.n||'',p:r.p||''}):null}
  X.senderRender();X.rcvRender();X.stopsRender();X.render();save();X.toast(X.ride()?'Đã đổi điểm đón và điểm đến':'Đã đổi điểm lấy và điểm giao, kèm người gửi và người nhận')}
function hear(id){const el=$(id),r=new SR();r.lang='vi-VN';r.interimResults=false;r.maxAlternatives=1;X.toast('🎤 Đang nghe, bạn đọc địa chỉ…',5000);
  r.onresult=e=>{const t=String(e.results[0][0].transcript||'').trim().replace(/[.。]$/,'');if(!t)return;el.value=t[0].toUpperCase()+t.slice(1);el.dispatchEvent(new Event('input',{bubbles:true}));X.toast('Đã nhập: '+el.value+'. Xem lại cho đúng số nhà nhé.',4000)};
  r.onerror=e=>X.toast(e.error==='not-allowed'?'Bạn chưa cho phép dùng micro':e.error==='no-speech'?'Chưa nghe thấy gì, bấm nói lại nhé':'Chưa nhận được giọng nói, bạn gõ giúp nhé',3500);try{r.start()}catch(e){}}
function tools(){$('mapPickB').insertAdjacentHTML('afterend',`<div class="chips" id="khTools" style="margin-top:8px"><button class="chip" type="button" id="khSwap">⇅ Đổi chiều</button>${SR?'<button class="chip" type="button" data-hear="from">🎤 Nói điểm đi</button><button class="chip" type="button" data-hear="to">🎤 Nói điểm đến</button>':''}</div><div class="note hide" id="khNear" role="status" style="margin-top:8px"></div>`);
  $('khTools').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.id==='khSwap')swap();else hear(b.dataset.hear)});
  $('what').insertAdjacentHTML('afterend','<div class="err" id="khBan" role="status"></div>')}
// ---- Điểm lấy và giao trùng hoặc quá gần (dưới 100 m, chỉ khi biết rõ toạ độ)
function near(){const P=[$('from').value,...X.drops()].map(s=>s.trim()).filter(Boolean);if(P.length<2)return null;
  for(let i=1;i<P.length;i++){if(N(P[i])===N(P[i-1]))return {same:1};const a=X.place(P[i-1]),b=X.place(P[i]);if(a&&b&&a.known&&b.known&&VC.hav([a.lat,a.lng],[b.lat,b.lng])/1.35<.1)return {same:0}}return null}
// ---- Hàng cấm: nhận ra từ khoá trong ô mô tả
const BAN=[[/\b(phao no|phao hoa|thuoc no|min no|dan duoc|luu dan)\b/,'chất nổ, pháo'],[/\b(sung|vu khi|dao gam|kiem nhat)\b/,'vũ khí'],[/\b(ma tuy|can sa|heroin|thuoc lac|bong cuoi|khi cuoi)\b/,'chất cấm'],[/\b(binh gas|binh ga|xang dau|can xang|chai xang|xang|axit|acid|hoa chat)\b/,'chất cháy nổ, hoá chất'],[/\b(tien mat|vang mieng|vang bac|ngoai te)\b/,'tiền mặt, vàng bạc'],[/\b(nga voi|sung te giac|vay te te|dong vat hoang da)\b/,'động vật hoang dã']];
const ban=()=>{if(X.ride())return '';const t=N($('what').value+' '+$('note').value);const b=BAN.find(b=>b[0].test(t));return b?b[1]:''};
function rn(){if(!X)return;const n=near(),e=$('khNear'),b=ban();if(!e)return;e.classList.toggle('hide',!n);if(n)e.textContent=n.same?'⚠️ Hai điểm liền nhau đang trùng địa chỉ. Bạn kiểm tra lại nhé.':'⚠️ Hai điểm rất gần nhau (dưới 100 m). Bạn kiểm tra lại địa chỉ nhé.';
  $('khSwap').classList.toggle('hide',X.tow()||(!X.ride()&&X.st.stops.length>0));$('khBan').textContent=b?`Có vẻ là hàng cấm gửi: ${b}. NVC không nhận chở.`:''}
let pass='';
function ok(){const n=near(),b=ban();if(!(n&&n.same)&&!b)return true;const k=snap();if(pass===k)return true;const go=()=>{pass=k;X.book()};
  if(b)X.confirmBox('Hàng này có bị cấm gửi không?',`Mô tả có chữ giống ${b}. Gửi hàng cấm thì tài xế được từ chối, bạn chịu trách nhiệm trước pháp luật. Chỉ đặt tiếp nếu chắc chắn không phải hàng cấm.`,'Không phải hàng cấm, đặt tiếp',go,1);
  else X.confirmBox('Hai điểm trùng địa chỉ','Điểm lấy và điểm giao đang giống nhau. Bạn vẫn muốn đặt?','Vẫn đặt',go);return false}
function done(o){drop();base=snap();if(pass&&ban())VC.updOrder(o.id,x=>{x.banOk=Date.now()});pass=''}
// ---- Lịch sử: lọc theo tháng, loại, chữ tìm (địa chỉ, người nhận, mã đơn); tổng tiền; tải CSV
const H={m:'',k:'',q:''},mk=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')},kind=o=>VC.isTow(o)?'tow':VC.isRide(o)?'ride':'goods',KN={goods:'Giao hàng',ride:'Đi xe',tow:'Cứu hộ'};
const cost=o=>stage(o)===4?(o.total||0)+((o.ret&&o.ret.fee)||0)+((o.wait&&o.wait.fee)||0):0;
const hf=o=>(!H.m||mk(o.t)===H.m)&&(!H.k||kind(o)===H.k)&&(!H.q||N([o.id,o.from,o.to,o.what,...(o.rcv||[]).map(r=>r&&r.n+' '+r.p)].join(' ')).includes(N(H.q)));
const his=()=>{const u=X.me();if(!u)return [];const L=X.myOrders().filter(o=>{const s=stage(o);return s===4||s===-2}),I=new Set(L.map(o=>o.id));return L.concat((VC.kho?VC.kho.byUser(u.ph):[]).filter(o=>!I.has(o.id)))};
function bar(){const A=his();if(!A.length)return '';const M=[...new Set(A.map(o=>mk(o.t)))].sort().reverse(),KS=[...new Set(A.map(kind))],L=A.filter(hf),d=L.filter(o=>stage(o)===4),s=d.reduce((n,o)=>n+cost(o),0),t=mk(Date.now()),mt=A.filter(o=>mk(o.t)===t).reduce((n,o)=>n+cost(o),0),mn=m=>`Tháng ${m.slice(5)}/${m.slice(0,4)}`;
  return `<div id="khBar" style="padding:4px 0 10px"><div class="row"><span class="mute">Chi tháng này</span><b id="khMon">${fmt(mt)}</b></div>
   <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px"><select id="khM" aria-label="Lọc theo tháng"><option value="">Mọi tháng</option>${M.map(m=>`<option value="${m}"${m===H.m?' selected':''}>${mn(m)}</option>`).join('')}</select>
   <select id="khK" aria-label="Lọc theo loại"><option value="">Mọi loại</option>${KS.map(k=>`<option value="${k}"${k===H.k?' selected':''}>${KN[k]}</option>`).join('')}</select></div>
   <input id="khQ" type="search" value="${esc(H.q)}" placeholder="Tìm người nhận, địa chỉ, mã đơn" aria-label="Tìm trong lịch sử" style="margin-top:8px">
   <div class="row" style="margin-top:8px"><span class="mute" id="khSum">${L.length} đơn · ${fmt(s)}</span><button class="btn2" id="khCsv"${L.length?'':' disabled'}>⬇️ Tải CSV</button></div></div>`}
const Q=v=>{let s=String(v==null?'':v);if(/^[=+\-@\t]/.test(s)&&!/^-?\d+$/.test(s))s="'"+s;return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
function csv(){const L=his().filter(hf).sort((a,b)=>b.t-a.t);return '\ufeff'+[['Mã đơn','Ngày','Loại','Xe','Từ','Đến','Người nhận','SĐT người nhận','Trạng thái','Cách trả','Tiền (đ)'],...L.map(o=>[o.id,new Date(o.t).toLocaleString('vi-VN'),KN[kind(o)],o.veh,o.from,(o.drops||[o.to]).join(' → '),(o.rcv||[]).map(r=>r.n).join('; '),(o.rcv||[]).map(r=>r.p).join('; '),label(o),o.pay,cost(o)])].map(r=>r.map(Q).join(',')).join('\r\n')}
function dl(name,txt,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000)}
// ---- Chiều ngược lại: điểm giao cuối thành điểm lấy, người nhận thành người gửi
function back(o){const D=[o.from,...(o.drops||[o.to])];
  if(VC.isRide(o)){const R=D.reverse();X.again({...o,from:R[0],drops:R.slice(1),to:R.slice(1).join(' → '),dId:'',drv:null});return}
  const r=(o.rcv||[]).slice(-1)[0]||{},u=X.me();X.again({...o,from:D[D.length-1],drops:[o.from],to:o.from,rcv:[{n:o.sn||'',p:o.sp||''}],dId:'',drv:null});
  X.st.sOv=r.p&&!(u&&VC.normPh(r.p)===u.ph)?{n:r.n||'',p:r.p}:null;X.senderRender();X.render();X.toast('Đã đổi chiều: lấy ở điểm giao, trả về điểm lấy')}
// ---- Đơn hẹn giờ vào lịch điện thoại (.ics), nhắc trước 30 phút
function ics(o){const z=t=>new Date(t).toISOString().replace(/[-:]|\.\d+/g,''),e=s=>String(s||'').replace(/([\\;,])/g,'\\$1').replace(/\n/g,'\\n'),R=VC.isRide(o);
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//NVC//VI','BEGIN:VEVENT','UID:'+o.id+'@nvc','DTSTAMP:'+z(Date.now()),'DTSTART:'+z(o.at),'DTEND:'+z(o.at+36e5),'SUMMARY:'+e((R?'NVC đón khách ':'NVC lấy hàng ')+o.id),'LOCATION:'+e(o.from),'DESCRIPTION:'+e(o.from+' → '+(o.drops||[o.to]).join(' → ')),'BEGIN:VALARM','TRIGGER:-PT30M','ACTION:DISPLAY','DESCRIPTION:'+e('Sắp tới giờ hẹn NVC '+o.id),'END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n')}
const cal=o=>{dl('nvc-'+o.id+'.ics',ics(o),'text/calendar');X.toast('Đã tạo lịch hẹn. Mở tệp vừa tải để thêm vào lịch.',4000)};
function init(x){X=x;$=x.$;tools();offer();base=snap();rn();
  for(const ev of ['input','change','click'])$('vBook').addEventListener(ev,e=>{if(!e.target.closest('#khDraft'))save()});$('note').addEventListener('input',rn);
  const L=$('list');L.addEventListener('change',e=>{if(e.target.id==='khM')H.m=e.target.value;else if(e.target.id==='khK')H.k=e.target.value;else return;const id=e.target.id;X.list();$(id)?.focus()});
  let q=0;L.addEventListener('input',e=>{if(e.target.id!=='khQ')return;H.q=e.target.value;clearTimeout(q);q=setTimeout(()=>{X.list();const i=$('khQ');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}},300)});
  L.addEventListener('click',e=>{if(e.target.closest('#khCsv')){dl('lich-su-don-nvc.csv',csv(),'text/csv;charset=utf-8');X.toast('Đã tải lịch sử đơn')}});X.after()}
VC.kh={init,rn,ok,done,drop,bar,hf,csv,back,ics,cal,draft};
})();
