// NVC – xác thực khuôn mặt tài xế, tài khoản tài xế (nợ hoa hồng, hạn mức, rút tiền) và xe dùng chung.
// driver.html, admin.html nạp ngay sau vc-ops.js. Cấu hình trong gia-cuoc.json › xacThuc, taiKhoan (sửa ở Bảng giá).
// Bản chạy thử chỉ chụp và lưu ảnh để quản trị xem lại; so khớp khuôn mặt tự động (eKYC) làm ở giai đoạn 3.
(function(){if(!window.VC||VC.faceNeed)return;
const {drivers,saveDrivers,ledger,ordersAll,stage,doneT,dKey,EX,audit,media,fmt}=VC;
// Mặc định; gia-cuoc.json ghi đè
EX.xacThuc={bat:1,ngauNhien:7,toiDa:30,thuLai:3,giuAnh:20,...(EX.xacThuc||{})};
EX.taiKhoan={hanMuc:200000,hanMucMon:1000000,khoaQuaNgay:1,rutToiThieu:50000,...(EX.taiKhoan||{})};
const ex=j=>{if(!j)return;let ch=0;for(const k of ['xacThuc','taiKhoan'])if(j[k]&&typeof j[k]==='object')for(const f in EX[k]){const v=j[k][f];if(typeof v==='number'&&isFinite(v)&&EX[k][f]!==v){EX[k][f]=v;ch=1}}
  if(ch)try{dispatchEvent(new Event('vc-ex'))}catch(e){}};
try{fetch('gia-cuoc.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(ex).catch(()=>{})}catch(e){}
const upd=(id,fn)=>{const a=drivers(),d=a.find(x=>x.id===id);if(!d)return null;const r=fn(d);saveDrivers(a);return r};
const day0=t=>new Date(t||Date.now()).setHours(0,0,0,0);

// ===== Xác thực khuôn mặt =====
// Xe 2 lái (đứng tên hộ kinh doanh, công ty) — mỗi ngày (tính từ 0h, theo từng tài xế): chụp khi mở app để nhận đơn, sau đơn xong đầu tiên,
// và sau khoảng ngauNhien đơn chọn ngẫu nhiên trong các đơn thứ 2..toiDa.
// Xe 1 lái (cá nhân kinh doanh): chụp 2 lần — lần đầu bật nhận đơn trong ngày (bắt đầu ca) và khi bấm tắt nhận đơn (kết thúc ca).
// Sai thuLai lần thì khoá nhận đơn, báo chủ xe và NVC.
function rnd(s){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return ()=>{h=Math.imul(h^h>>>15,2246822507);h=Math.imul(h^h>>>13,3266489909);return ((h^=h>>>16)>>>0)/4294967296}}
function facePts(id,dk){const C=EX.xacThuc,r=rnd(id+'|'+dk),A=[];for(let i=2;i<=Math.max(2,C.toiDa);i++)A.push(i);
  for(let i=A.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[A[i],A[j]]=[A[j],A[i]]}
  return [1,...A.slice(0,Math.max(0,Math.min(C.ngauNhien,A.length))).sort((a,b)=>a-b)]}
const doneToday=(id,now)=>{const t0=day0(now);return ordersAll().filter(o=>o.drv&&o.drv[3]===id&&stage(o)===4&&doneT(o)>=t0).length};
const sKey=(id,dk)=>'vc_fv_'+id+'_'+dk;
const sGet=k=>{try{return sessionStorage.getItem(k)}catch(e){return null}},sSet=k=>{try{sessionStorage.setItem(k,'1')}catch(e){}};
// Xe 1 lái: xe cá nhân kinh doanh (chỉ 1 tài xế). Xe 2 lái: xe đứng tên hộ kinh doanh hoặc công ty (tối đa 2 tài xế thay nhau lái).
// fvMode (NVC đặt riêng từng tài xế): 'ca' = chụp 2 lần mỗi ngày, 'don' = chụp theo đơn; không đặt thì theo loại xe
const solo=d=>!!d&&(d.fvMode==='ca'||(d.fvMode!=='don'&&ownOf(d).loai==='canhan'));
// Quên kết thúc ca: xe 1 lái đang nhận đơn mà app không mở quá 2 giờ, không có chuyến đang chạy → tắt nhận đơn, ghi fvMiss cho NVC.
// Máy chủ làm việc này cả khi app đóng; app tự kiểm tra lúc mở lại (bản chạy thử). Gọi mỗi phút khi app đang mở để ghi "lần cuối mở app".
const IDLE=2*36e5;
function faceAlive(id,now){now=now||Date.now();const k='vc_fv_seen_'+id;let last=0,r=null;try{last=+localStorage.getItem(k)||0;localStorage.setItem(k,String(now))}catch(e){}
  if(!last||now-last<IDLE)return null;
  upd(id,d=>{if(!EX.xacThuc.bat||!d.on||!solo(d)||ordersAll().some(o=>(o.dId===id||(o.drv&&o.drv[3]===id))&&!o.cancel&&stage(o)>=1&&stage(o)<4))return;
    d.on=false;delete d.fvOut;if(VC.onLog)VC.onLog(d,false,last);r={t:now,day:dKey(last),why:'Không chụp ảnh kết thúc ca, app không mở '+Math.round((now-last)/36e5)+' giờ'};
    d.fvMiss=[r,...(d.fvMiss||[])].slice(0,30);audit('Tự tắt nhận đơn: quên kết thúc ca',`${d.n} (${d.id})`,'','',r.day)});
  return r}
// Nhắc nghỉ: nhận đơn 9 giờ trong ngày thì nhắc một lần, quá 10 giờ nhắc dừng (máy chủ cũng báo qua thông báo đẩy)
function restTick(id,now){now=now||Date.now();const d=drivers().find(x=>x.id===id);if(!d||!d.on)return '';const a0=day0(now);let ms=0;
  for(const e of d.onLog||[]){const a=Math.max(e[0]||0,a0),b=Math.min(e[1]||now,now);if(b>a)ms+=b-a}const h=ms/36e5,lv=h>=10?10:h>=9?9:0;if(!lv)return '';
  const k='vc_rest_'+id+'_'+dKey(now)+'_'+lv;try{if(localStorage.getItem(k))return '';localStorage.setItem(k,'1')}catch(e){}
  return lv===10?'⛔ Hôm nay bạn đã nhận đơn quá 10 giờ. Xong chuyến này hãy nghỉ cho an toàn.':'⏰ Hôm nay bạn đã nhận đơn 9 giờ. Nghỉ ngơi cho an toàn nhé.'}
// Tài xế chọn hiện / ẩn ảnh chân dung thu nhỏ với khách (tab Tôi)
const avCard=d=>!d||!d.avS?'':`<div class="card" id="avCard"><h2>📷 Ảnh của bạn cho khách</h2><label style="display:flex;gap:10px;align-items:center;margin:0"><input type="checkbox" id="avOn"${d.avOff?'':' checked'} style="width:22px;height:22px"><span>Hiện ảnh chân dung cho khách khi bạn nhận chuyến</span></label><p class="mute" style="font-size:13px;margin:6px 0 0">Khách thấy ảnh để nhận đúng tài xế, an toàn hơn cho cả hai bên. Tắt thì khách chỉ thấy tên và biển số.</p></div>`;
try{document.addEventListener('change',e=>{if(e.target.id!=='avOn')return;let id=null;try{id=JSON.parse(localStorage.getItem(VC.K.dsess))}catch(x){}
  if(id)upd(id,d=>{if(e.target.checked)delete d.avOff;else d.avOff=true})})}catch(e){}
const missNote=d=>{const m=d.fvMiss&&d.fvMiss[0];return m&&m.t>Date.now()-3*864e5?`<div class="note" role="status">⚠️ Ngày ${m.day.split('-').reverse().join('/')} bạn chưa chụp ảnh kết thúc ca nên app đã tự tắt nhận đơn. NVC đã được báo. Lần sau bấm tắt nhận đơn và chụp ảnh trước khi đóng app.</div>`:''};
// null: không cần chụp. {lock}: đang khoá chờ NVC duyệt. {why:'open'|'order'|'in'|'out', n}: cần chụp trước khi nhận đơn mới / trước khi tắt.
function faceNeed(d,now){if(!d||!EX.xacThuc.bat)return null;now=now||Date.now();
  if(d.fvLock&&d.fvLock.st==='Chờ duyệt')return {lock:d.fvLock};
  const dk=dKey(now),s=d.fv&&d.fv.day===dk?d.fv:{day:dk,ok:[],fails:0};
  if(solo(d)){if(d.fvOut)return {why:'out',fails:s.fails||0};if(!s.inT)return {why:'in',fails:s.fails||0};return null}
  const n=doneToday(d.id,now),P=facePts(d.id,dk).filter(p=>p<=n&&!s.ok.includes(p));
  if(P.length)return {why:'order',n:P[0],fails:s.fails||0};
  if(!sGet(sKey(d.id,dk)))return {why:'open',fails:s.fails||0};
  return null}
const faceBlocked=d=>!!faceNeed(d);
// Bấm tắt nhận đơn: xe một người lái thì phải chụp ảnh kết thúc ca trước (true = đã chuyển sang bước chụp)
function faceOut(id){return !!upd(id,d=>{if(!EX.xacThuc.bat||!d.on||!solo(d)||(d.fvLock&&d.fvLock.st==='Chờ duyệt'))return false;d.fvOut=Date.now();return true})}
const faceOutCancel=id=>upd(id,d=>{delete d.fvOut;return true});
// Kiểm tra ảnh ngay trên máy: đủ sáng, không quá chói, có khuôn mặt (trình duyệt hỗ trợ FaceDetector)
function faceCheck(src){return new Promise(res=>{const img=new Image();img.onload=async()=>{try{
    const w=64,h=Math.max(1,Math.round(64*img.height/img.width)),c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.drawImage(img,0,0,w,h);
    const D=g.getImageData(0,0,w,h).data;let s=0,s2=0;const n=D.length/4;for(let i=0;i<D.length;i+=4){const y=.299*D[i]+.587*D[i+1]+.114*D[i+2];s+=y;s2+=y*y}
    const m=s/n,sd=Math.sqrt(Math.max(0,s2/n-m*m));
    if(img.width<120||img.height<120)return res({ok:false,why:'Ảnh quá nhỏ'});
    if(m<45)return res({ok:false,why:'Ảnh quá tối'});if(m>225)return res({ok:false,why:'Ảnh quá chói'});
    if(sd<12)return res({ok:false,why:'Ảnh mờ hoặc bị che'});
    if(typeof FaceDetector==='function'){try{const f=await new FaceDetector({fastMode:true,maxDetectedFaces:2}).detect(img);if(!f.length)return res({ok:false,why:'Không thấy khuôn mặt'});if(f.length>1)return res({ok:false,why:'Có nhiều hơn một khuôn mặt'})}catch(e){}}
    res({ok:true})}catch(e){res({ok:true})}};img.onerror=()=>res({ok:false,why:'Không đọc được ảnh'});img.src=src})}
const FACE_TIPS=['Đứng chỗ đủ sáng, không quay lưng về phía đèn hoặc mặt trời','Nhìn thẳng vào camera trước, để cả khuôn mặt trong khung','Bỏ khẩu trang, kính râm, mũ bảo hiểm','Chỉ một người trong ảnh, giữ máy chắc tay'];
function faceCard(d,F,fvErr){const C=EX.xacThuc,esc=VC.esc||(x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'));
  if(F.lock){const o=ownOf(d);return `<div class="card" style="text-align:center" id="fvCard"><h2>⛔ Tạm dừng nhận đơn</h2><p class="mute">Ảnh khuôn mặt chưa đạt ${C.thuLai} lần. NVC${o.ten?' và chủ xe '+esc(o.ten):''} đã nhận ảnh để kiểm tra. NVC duyệt xong là bạn nhận đơn lại được.</p><p class="mute" style="font-size:13px">Chuyến đang chạy vẫn làm tiếp bình thường.</p></div>`}
  const left=C.thuLai-(F.fails||0);
  return `<div class="card" id="fvCard"><h2 style="text-align:center">🙂 Xác thực khuôn mặt</h2>${missNote(d)}<p class="mute" style="text-align:center">${F.why==='order'?`Bạn vừa xong đơn thứ ${F.n} hôm nay. Chụp`:F.why==='in'?'<b>Bắt đầu ca:</b> chụp':F.why==='out'?'<b>Kết thúc ca:</b> chụp':'Trước khi nhận đơn, chụp'} ảnh khuôn mặt để NVC biết đúng tài xế đang lái xe.${F.why==='out'?(sessionStorage.vc_fv_lo?' Chụp xong app tắt nhận đơn và đăng xuất.':' Chụp xong app tắt nhận đơn.'):F.why==='in'?' Mỗi ngày chụp 2 lần: lúc bắt đầu và lúc kết thúc ca.':''}</p>
   ${F.fails?`<div class="note dbad" role="alert">${esc(fvErr||'Ảnh chưa đạt')}. Còn ${left} lần thử.</div>`:''}
   <ul style="margin:8px 0;padding-left:20px;font-size:14px">${FACE_TIPS.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>
   <button class="btn1" id="fvGo">📷 Chụp ảnh khuôn mặt</button>${F.why==='out'?'<button class="btn2" id="fvBack" style="width:100%;margin-top:8px">Chưa tắt, nhận đơn tiếp</button>':''}<input type="file" id="fvIn" accept="image/*" capture="user" class="hide" aria-label="Ảnh khuôn mặt">
   <p class="mute" style="font-size:12px;margin:8px 0 0">Ảnh chỉ NVC xem để đối chiếu. Sai ${C.thuLai} lần thì tạm dừng nhận đơn, NVC và chủ xe được báo.</p></div>`}
// Gửi kết quả một lần chụp. Trả về {ok, left, lock}
function faceSubmit(id,pic,ok,why,now){now=now||Date.now();const C=EX.xacThuc,dk=dKey(now);let R=null;
  upd(id,d=>{const need=faceNeed(d,now);if(!need||need.lock){R={ok:true,left:C.thuLai};return}
    const s=d.fv&&d.fv.day===dk?d.fv:{day:dk,ok:[],fails:0},ref=pic?media.put(pic):'';
    d.fvLog=[{t:now,why:need.why==='order'?'Sau đơn thứ '+need.n+' hôm nay':need.why==='in'?'Bắt đầu ca (bật nhận đơn)':need.why==='out'?'Kết thúc ca (tắt nhận đơn)':'Mở app nhận đơn',ok:!!ok,err:ok?'':why||'',pic:ref},...(d.fvLog||[])].slice(0,C.giuAnh);
    if(ok&&need.why==='in'){s.inT=now;s.fails=0;d.fv=s;R={ok:true,left:C.thuLai};return}
    if(ok&&need.why==='out'){s.outT=now;s.fails=0;d.fv=s;delete d.fvOut;d.on=false;VC.onLog&&VC.onLog(d,false);R={ok:true,left:C.thuLai,off:true};return}
    if(ok){const n=doneToday(id,now);s.ok=[...new Set([...s.ok,...facePts(id,dk).filter(p=>p<=n)])];s.fails=0;d.fv=s;sSet(sKey(id,dk));R={ok:true,left:C.thuLai};return}
    s.fails=(s.fails||0)+1;d.fv=s;const left=Math.max(0,C.thuLai-s.fails);
    if(!left){delete d.fvOut;d.fvLock={t:now,st:'Chờ duyệt',pic:ref,why:why||'Ảnh không đạt',n:s.fails,own:d.own?{...d.own}:null};d.on=false;
      audit('Khoá nhận đơn: xác thực khuôn mặt không đạt',`${d.n} (${d.id})`,'','Chờ duyệt',why||'')}
    R={ok:false,left,lock:!left}});
  return R||{ok:false,left:0}}
// Quản trị duyệt ảnh: ok → mở khoá (tài xế chụp lại khi nhận đơn); không đúng người → khoá tài khoản
function faceReview(id,ok,note){return upd(id,d=>{if(!d.fvLock)return false;const L=d.fvLock;L.st=ok?'Đã mở khoá':'Không đúng người';L.done=Date.now();if(note)L.note=note;
  audit(ok?'Duyệt ảnh khuôn mặt: đúng người':'Duyệt ảnh khuôn mặt: không đúng người',`${d.n} (${d.id})`,'Chờ duyệt',L.st,note||'');
  d.fvHist=[L,...(d.fvHist||[])].slice(0,10);delete d.fvLock;if(d.fv)d.fv.fails=0;if(!ok){d.lock=true;d.on=false}return true})}

// ===== Tài khoản tài xế: không ký quỹ, tự bù trừ =====
// Chuyến tiền mặt: tài xế giữ tiền, nợ NVC phần hoa hồng. Chuyến trả qua app: NVC giữ tiền, cộng thu nhập cho tài xế,
// tự trừ vào nợ (ledger). Nợ vượt hạn mức, hoặc sang ngày mới mà nợ hôm trước chưa trả: tạm dừng nhận đơn tới khi NVC xác nhận đã nhận tiền.
// H: danh sách đơn đã đọc sẵn (trang quản lý tính cho nhiều tài xế một lượt, khỏi đọc lại 5.000 đơn mỗi người)
function debtState(d,now,H){const C=EX.taiKhoan;H=H||ordersAll();const L=ledger(d.id,H,now),t0=day0(now);
  // Tiền thuê xe của hôm qua ghi nợ lúc 0h: có cả hôm nay để trả, chưa tính là nợ hôm trước và không lấn hạn mức
  const L0=ledger(d.id,H.filter(o=>stage(o)!==4||doneT(o)<t0),t0-1),old=Math.max(0,L0.bal),bal=L.bal;
  // Tiền món thu hộ quán hôm nay (đơn trả tiền mặt) tính hạn mức riêng, không lấn vào hạn mức nợ thường
  const mon=L.done.reduce((s,o)=>s+(o.fd&&o.fd.tm&&!o.fd.tq&&!o.vang&&doneT(o)>=t0?o.fd.tien:0),0),lim=C.hanMuc>0?(mon>C.hanMucMon?C.hanMucMon:C.hanMuc+mon)+L.rent-L0.rent:0;
  const over=lim>0&&bal>lim,stale=!!C.khoaQuaNgay&&old>=1000&&bal>0,lock=over||stale;
  const pay=lock?Math.min(bal,Math.max(over?bal-lim:0,stale?old:0)):0;
  const wd=(d.settle||[]).filter(x=>x.st==='Chờ duyệt rút').reduce((s,x)=>s-x.a,0);
  return {bal,lim,old,over,stale,lock,pay,wait:L.wait,wd,avail:Math.max(0,-bal-wd)}}
const debtBlocked=d=>debtState(d).lock;
function wdReq(id,a,bank){const C=EX.taiKhoan,d=drivers().find(x=>x.id===id);if(!d)return 'Không tìm thấy tài xế';const S=debtState(d);a=Math.round(+a||0);
  if(!bank||!bank.ten||!/^\d{6,20}$/.test(bank.soTk||'')||!bank.chuTk)return 'Nhập đủ ngân hàng, số tài khoản và tên chủ tài khoản';
  if(a<C.rutToiThieu)return 'Rút tối thiểu '+fmt(C.rutToiThieu);if(a>S.avail)return 'Số dư có thể rút là '+fmt(S.avail);
  upd(id,x=>{x.bank={ten:bank.ten,soTk:bank.soTk,chuTk:String(bank.chuTk).toUpperCase()};x.settle=[...(x.settle||[]),{id:'S'+Date.now().toString(36),t:Date.now(),a:-a,how:'Rút về ngân hàng',st:'Chờ duyệt rút',note:`${x.bank.ten} · ${x.bank.soTk} · ${x.bank.chuTk}`}]});return ''}
function wdReview(id,sid,ok,note){return upd(id,d=>{const x=(d.settle||[]).find(y=>y.id===sid);if(!x||x.st!=='Chờ duyệt rút')return false;
  audit(ok?'Duyệt rút tiền tài xế':'Từ chối rút tiền tài xế',`${d.n} (${d.id}) · ${fmt(-x.a)}`,x.st,ok?'Đã xác nhận':'Từ chối',note||'');x.st=ok?'Đã xác nhận':'Từ chối';x.done=Date.now();if(note)x.note=(x.note?x.note+' · ':'')+note;return true})}

// ===== Xe dùng chung: cá nhân kinh doanh 1 tài xế/xe, hộ kinh doanh hoặc công ty tối đa 2 tài xế/xe =====
const OWN={canhan:'Cá nhân kinh doanh',ho:'Hộ kinh doanh',cty:'Công ty'};
const plateK=p=>String(p||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const ownOf=d=>(d&&d.own&&OWN[d.own.loai])?d.own:{loai:'canhan'};
const vehMax=loai=>loai==='canhan'?1:2;
const sameVeh=(d,list)=>(list||drivers()).filter(x=>x.id!==d.id&&!x.del&&plateK(x.plate)===plateK(d.plate));
// Lỗi khi thêm tài xế vào một xe (chuỗi rỗng = được)
function vehAddErr(plate,loai,list){const A=(list||drivers()).filter(x=>!x.del&&plateK(x.plate)===plateK(plate));if(!A.length)return '';
  const l0=ownOf(A[0]).loai;if(l0!==loai)return `Xe ${plate} đã đăng ký là ${OWN[l0].toLowerCase()}. Chọn đúng loại chủ xe.`;
  return A.length>=vehMax(loai)?(loai==='canhan'?`Xe cá nhân kinh doanh chỉ 1 tài xế. Xe ${plate} đã có ${A[0].n}.`:`Mỗi xe ${OWN[loai].toLowerCase()} tối đa 2 tài xế. Xe ${plate} đã đủ.`):''}
// Tài xế khác cùng xe đang nhận đơn hoặc đang chạy chuyến: không bật nhận đơn được
function vehBusy(d,list){const O=VC.orders();return sameVeh(d,list).find(x=>x.on||O.some(o=>o.dId===x.id&&!o.cancel&&(s=>s>=1&&s<4)(stage(o))))||null}

// ===== "Đã nhận đủ tiền?": kết thúc chuyến có thu tiền mặt → tài xế bấm Đã nhận mới nhận được chuyến tiếp =====
// Đơn trả hết qua app không hỏi. Tài xế báo sự cố thì NVC xác nhận thay (cashOk.by = 'NVC').
const cashDue=o=>VC.money(o).cash;
// Khách chọn chuyển khoản mà NVC chưa thấy tiền: khách có thể đưa tiền mặt, tài xế bấm xác nhận (cashIn) thì đơn đổi sang Tiền mặt, công nợ tính như chuyến thu tiền mặt.
const ckCho=o=>o.pay==='Chuyển khoản'&&!o.paid&&!o.cancel;
function cashMark(id){let r=false;VC.updOrder(id,o=>{if(stage(o)!==4||o.cashAsk)return;const a=cashDue(o);if(!(a>0||ckCho(o)))return;o.cashAsk=Date.now();if(o.cashIn&&o.cashIn.a===a)o.cashOk={t:o.cashIn.t,by:'Tài xế'};else r=true});return r}
const cashWait=(id,list)=>(list||VC.orders()).filter(o=>o.dId===id&&o.cashAsk&&!o.cashOk&&stage(o)===4).sort((a,b)=>a.cashAsk-b.cashAsk);
function cashOkSet(id,by,note){let r=false;VC.updOrder(id,o=>{if(o.cashAsk&&!o.cashOk){o.cashOk={t:Date.now(),by:by||'Tài xế',...(note?{note}:{})};if(o.cashRep)o.cashRep.st='Đã xử lý';r=true}});
  if(r&&by==='NVC')audit('Xác nhận thay tài xế đã nhận tiền','Đơn '+id,'Chờ tài xế xác nhận','Đã nhận',note||'');return r}
function cashReport(id,why){let r=false;VC.updOrder(id,o=>{if(o.cashAsk&&!o.cashOk){o.cashRep={t:Date.now(),why:String(why||'').slice(0,300),st:'Chờ xử lý'};r=true}});return r}
Object.assign(VC,{ckCho,cashDue,cashMark,cashWait,cashOkSet,cashReport,facePts,faceNeed,faceBlocked,faceOut,faceOutCancel,faceSolo:solo,faceAlive,faceCard,restTick,avCard,faceCheck,faceSubmit,faceReview,FACE_TIPS,doneToday,debtState,debtBlocked,wdReq,wdReview,OWN,ownOf,vehMax,sameVeh,vehAddErr,vehBusy,plateK});
})();
