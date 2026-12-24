// NVC – trang quản lý, tab Sao lưu: tải và khôi phục bản sao lưu, đồng bộ, dung lượng, cất đơn cũ. Tải khi mở tab.
// admin.html truyền các hàm dùng chung vào (VC.slMod), giống vc-rep.js
VC.slMod=({$,K,load,save,esc,fmt,when,day,showPh,pad,toast,users,draw,dlTxt,bkDays,BK_T,stage})=>{
const BK_KEYS=[K.orders,K.users,K.promos,K.drivers,K.tickets,'vc_drv_v','vc_adm_inbox','vc_adm_ev',VC.ARCH],BK_PRE=['vc_drv_inbox_','vc_drv_ev_'];
const bkKey=k=>BK_KEYS.includes(k)||BK_PRE.some(p=>k.startsWith(p));
let arM=6;
const kb=b=>b>=1048576?String(Math.round(b/104857.6)/10).replace('.',',')+' MB':Math.max(1,Math.round(b/1024))+' KB';
function bkDump(){const data={};for(const k of VC.store.keys())if(bkKey(k))data[k]=VC.store.raw(k);return {app:'NVC',v:1,t:Date.now(),data}}
function bkCount(data){const j=k=>{try{return JSON.parse(data[k]||'null')}catch(e){return null}};return {o:(j(K.orders)||[]).length,u:Object.keys(j(K.users)||{}).length,d:(j(K.drivers)||[]).length,p:(j(K.promos)||[]).length,t:(j(K.tickets)||[]).length}}
let bkFile=null;
// Đồng bộ với máy chủ (vc-data.js): bật/tắt, trạng thái, nhật ký gộp khi hai nơi cùng sửa
const SYT={orders:'Đơn',users:'Khách',drivers:'Tài xế',tickets:'Khiếu nại',promos:'Mã khuyến mãi'};
function syncTxt(){const S=VC.sync.status(),hm=t=>when(t).slice(0,5);
  if(!S.on)return {c:'',t:'Đang tắt: dữ liệu chỉ nằm trên trình duyệt này.'};
  const w=S.pending?`${S.pending} thay đổi đang chờ gửi`:'không còn thay đổi chờ gửi';
  if(S.err==='net')return {c:'bad',t:`⚠️ Mất mạng: ${S.pending} thay đổi đang chờ gửi. Có mạng lại app tự gửi.`};
  if(S.err)return {c:'bad',t:`⚠️ Máy chủ chưa nhận (${S.msg||'lỗi'}). ${S.pending} thay đổi đang chờ gửi.`};
  return S.ok?{c:'ok',t:`✓ Đã đồng bộ lúc ${hm(S.ok)} · ${w}`}:{c:'',t:`Đang đồng bộ lần đầu… ${w}`}}
// Tên các mục hay sửa, để nhật ký đọc được (mục khác gộp thành "mục khác")
const SYF={s:'trạng thái',ts:'trạng thái',drv:'tài xế',dId:'tài xế',adminNote:'ghi chú quản trị',note:'ghi chú',dNote:'ghi chú',rate:'đánh giá',what:'hàng gửi',from:'điểm lấy',to:'điểm giao',drops:'điểm giao',rcv:'người nhận',total:'cước',sub:'cước',lines:'cước',pay:'thanh toán',chat:'tin nhắn',pics:'ảnh',claim:'khiếu nại',cancel:'huỷ đơn',at:'giờ hẹn',vat:'hoá đơn',n:'tên',saved:'địa chỉ đã lưu',pays:'ví, thẻ',vouchers:'ưu đãi',inbox:'hộp thư',st:'tình trạng',msgs:'tin nhắn',areas:'khu vực',docs:'giấy tờ',on:'trạng thái nhận đơn'};
function syncLog(x){const n=`${SYT[x.tbl]||x.tbl} ${x.tbl==='users'?showPh(x.key):x.key}`,f=a=>[...new Set((a||[]).map(k=>SYF[k]||'mục khác'))].join(', ');
  if(x.x==='local-del'||x.x==='server-del')return `${n}: bị xoá ở một nơi, sửa ở nơi khác. Giữ bản máy chủ.`;
  const k={merge:'đã gộp cả hai bản',server:'giữ bản máy chủ',local:'giữ bản máy này'}[x.keep]||x.keep;
  return `${n} sửa ở hai nơi: ${k}.${x.l&&x.l.length?` Máy này: ${f(x.l)}.`:''}${x.s&&x.s.length?` Máy khác: ${f(x.s)}.`:''}${x.x&&x.x.length?` Cùng sửa ${f(x.x)}: lấy bản ${x.xw==='local'?'máy này':'máy chủ'}.`:''}`}
function syncCard(){const S=VC.sync.status(),T=syncTxt();
  return `<div class="card" id="syncCard"><h2>🔄 Đồng bộ với máy chủ</h2><p class="hint">Gửi mọi thay đổi (đơn, khách, tài xế, khiếu nại, khuyến mãi) lên máy chủ và nhận thay đổi từ máy khác. Mất mạng thì thay đổi nằm chờ trong hàng đợi, có mạng lại tự gửi. Hai nơi cùng sửa một bản ghi thì gộp theo từng mục và ghi vào nhật ký dưới đây. Ảnh chưa được gửi lên máy chủ.</p>
   <p id="syncSt" class="sst ${T.c}" role="status">${esc(T.t)}</p>
   <label for="syncUrl">Địa chỉ máy chủ</label><input id="syncUrl" inputmode="url" autocomplete="off" placeholder="https://may-chu.vi-du.vn" value="${esc(S.url)}"${S.on?' disabled':''}>
   <div class="chips" style="margin-top:8px">${S.on?'<button class="btn b1 sm" id="syncNow">Đồng bộ ngay</button>'+(VC.srv&&VC.srv.on?'':'<button class="btn b3 sm" id="syncOff">Tắt đồng bộ</button>'):'<button class="btn b1 sm" id="syncOn">Bật đồng bộ</button>'}</div>
   <details style="margin-top:8px"><summary>Nhật ký đồng bộ (${S.log.length})</summary>${S.log.length?`<ul class="slog">${S.log.slice(0,20).map(x=>`<li><span class="small">${esc(when(x.t))}</span> ${esc(syncLog(x))}</li>`).join('')}</ul>`:'<p class="small">Chưa có lần nào hai nơi cùng sửa một bản ghi.</p>'}</details></div>`}
function syncBind(){const go=async()=>{const r=await VC.sync.now();syncDraw();if(r&&r.err)toast('Chưa gửi được: '+(VC.sync.status().err==='net'?'mất mạng, thay đổi vẫn nằm chờ':'máy chủ chưa nhận'))};
  if($('syncOn'))$('syncOn').onclick=async()=>{const u=$('syncUrl').value.trim();if(!/^https?:\/\/[^\s]+$/.test(u)){toast('Nhập địa chỉ máy chủ bắt đầu bằng http:// hoặc https://');$('syncUrl').focus();return}
    VC.audit('Bật đồng bộ máy chủ',u,'','');const p=VC.sync.enable(u);bakPage();await p;syncDraw()};
  if($('syncNow'))$('syncNow').onclick=go;
  if($('syncOff'))$('syncOff').onclick=()=>{const n=VC.sync.status().pending;if(n&&!confirm(`Còn ${n} thay đổi chưa gửi lên máy chủ. Vẫn tắt đồng bộ?`))return;VC.sync.disable();VC.audit('Tắt đồng bộ máy chủ',VC.sync.status().url,'','');bakPage()}}
function syncDraw(){const el=$('syncSt');if(!el)return;const T=syncTxt();el.textContent=T.t;el.className='sst '+T.c}
setInterval(()=>{if(!$('pBak').classList.contains('hide'))syncDraw()},1500);
// Đơn cũ đã cất trong IndexedDB
function khoCard(){const C=VC.EX.luuTru,n=VC.kho.pick(VC.orders(),Date.now(),C.catThang,users()).length;
  return `<div class="card" id="khoCard"><h2>📦 Đơn cũ đã cất</h2><p class="hint">Đơn đã xong hoặc đã huỷ quá ${C.catThang} tháng${C.catThang>0?'':' (đang tắt)'} được tự cất vào IndexedDB mỗi ngày cho bộ nhớ chính nhẹ. Đơn đã cất vẫn tính vào thu nhập, thuế, đối soát, công nợ và vẫn tìm được ở ô tìm nhanh, tab Đơn hàng. Đổi mốc ở tab Bảng giá › Thời hạn lưu trữ dữ liệu.</p>
   <p id="khoN" style="margin:8px 0">${VC.kho.ok?'Đang đếm…':'Trình duyệt này không có IndexedDB: không cất được.'}</p>
   <button class="btn b3" id="khoGo"${n&&VC.kho.ok?'':' disabled'}>Cất ngay ${n} đơn</button></div>`}
function khoBind(){VC.kho.ready().then(()=>{const el=$('khoN');if(el&&VC.kho.ok)el.textContent=`Đã cất ${VC.kho.cache.length} đơn (không tính vào dung lượng ở trên).`});
  $('khoGo').onclick=async()=>{const n=await VC.kho.run(Date.now());if(n)VC.audit('Cất đơn cũ vào IndexedDB','Chạy tay bởi quản trị','',`${n} đơn`);toast(n?`Đã cất ${n} đơn cũ`:'Không có đơn nào cần cất');bakPage()}}
// Thời hạn lưu trữ: xem trước số mục sẽ dọn và chạy ngay (app cũng tự chạy mỗi ngày một lần khi mở trang quản lý)
function keepCard(){const C=VC.EX.luuTru,P=VC.retPlan(),L=load('vc_ret_last',0),off=v=>v>0?'':' (đang tắt)';
  return `<div class="card" id="retCard"><h2>🗂️ Thời hạn lưu trữ dữ liệu</h2><p class="hint">Sửa các mốc ở tab Bảng giá › Thời hạn lưu trữ dữ liệu. App tự dọn mỗi ngày một lần khi mở trang này; mỗi lần dọn đều ghi vào Nhật ký.</p>
   <div class="kpis" style="margin:10px 0"><div class="kpi"><p>Xoá ảnh, tin nhắn</p><b>${P.media}</b><span class="small">đơn xong quá ${C.anhThang} tháng${off(C.anhThang)}</span></div>
    <div class="kpi"><p>Ẩn thông tin đơn cũ</p><b>${P.old}</b><span class="small">quá ${C.chungTuNam} năm${off(C.chungTuNam)}</span></div>
    <div class="kpi"><p>Nhắc khách ngưng dùng</p><b>${P.warn.length}</b><span class="small">${C.ngungThang} tháng không dùng${off(C.ngungThang)}</span></div>
    <div class="kpi"><p>Ẩn thông tin khách</p><b>${P.gone.length}</b><span class="small">${P.keep.length?P.keep.length+' khách còn ví, đơn hoặc công nợ nên giữ lại':'đã nhắc đủ '+C.nhacNgay+' ngày'}</span></div></div>
   <button class="btn b1" id="retGo">Dọn ngay</button> <span class="small">${L?'Lần dọn gần nhất '+when(L):'Chưa dọn lần nào'}</span></div>`}
function bakPage(){const n=bkDays(),c=bkCount(bkDump().data);
  $('pBak').innerHTML=`<div class="card"><h2>💾 Tải bản sao lưu</h2><p class="hint">Bản chạy thử chưa có máy chủ: mọi đơn, khách, tài xế nằm trong bộ nhớ trình duyệt này. Xoá dữ liệu trình duyệt hoặc đổi máy là mất hết, nên tải bản sao lưu về máy ít nhất mỗi tuần. File không gồm mật khẩu quản trị.</p>
   <div class="kpis" style="margin:10px 0"><div class="kpi"><p>Đơn hàng</p><b>${c.o}</b></div><div class="kpi"><p>Khách hàng</p><b>${c.u}</b></div><div class="kpi"><p>Tài xế</p><b>${c.d}</b></div><div class="kpi"><p>Lần sao lưu gần nhất</p><b style="font-size:20px">${n===Infinity?'Chưa có':n===0?'Hôm nay':n+' ngày trước'}</b>${n>=7&&c.o?'<span class="small" style="color:var(--po)">Nên sao lưu ngay</span>':''}</div></div>
   <button class="btn b1" id="bkDl">⬇️ Tải bản sao lưu (.json)</button></div>
   <div class="card" id="dbCard"><h2>🗄️ Dữ liệu dạng bảng cho máy chủ</h2><p class="hint">Mỗi loại dữ liệu là một bảng, mỗi dòng có khoá riêng (đơn: mã đơn, khách: số điện thoại, tài xế: mã tài xế), đúng dạng sẽ đưa lên máy chủ thật. Mỗi đơn có số phiên bản để hai máy cùng sửa không ghi đè nhau. Nhập lại file này ở mục Khôi phục bên dưới.</p>
    <p class="small" style="margin:0 0 8px">Đang lưu ở: <b>${VC.store.name==='local'?'bộ nhớ trình duyệt này':esc(VC.store.name)}</b></p>
    <button class="btn b3" id="dbDl">⬇️ Tải dữ liệu dạng bảng (.json)</button></div>
   ${syncCard()}${khoCard()}
   ${(()=>{const S=VC.storeUse(),A=VC.archive(),cut=new Date();cut.setHours(0,0,0,0);cut.setMonth(cut.getMonth()-arM);const el=VC.ordersAll().filter(o=>{const s=stage(o);return (s===4||s===-2)&&o.t<cut.getTime()}),fresh=bkDays()===0,lv=S.pct>=90?'bad':S.pct>=80?'warn':'';
    return `<div class="card"><h2>📦 Dung lượng bộ nhớ trình duyệt</h2><p class="hint">Trình duyệt cho mỗi trang web khoảng ${kb(VC.STORE_MAX)}. Gần đầy thì app chậm và có lúc không lưu được đơn mới, ảnh chụp hàng bị bỏ bớt.</p>
     <div class="sbar ${lv}" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${S.pct}" aria-label="Dung lượng đã dùng"><i style="width:${Math.min(100,S.pct)}%"></i></div>
     <div class="row" style="margin-top:6px"><span><b>${kb(S.b)}</b> / ${kb(S.max)} · ${String(S.pct).replace('.',',')}%</span><span class="small">${VC.orders().length} đơn đang lưu chi tiết</span></div>
     <p class="small" id="mediaUse" style="margin:6px 0 0">${VC.media.ok?'Đang đếm ảnh lưu riêng…':'Trình duyệt này không có IndexedDB: ảnh lưu chung với dữ liệu.'}</p>
     ${S.pct>=80?`<p style="color:#c42b1c;font-weight:700;margin:6px 0 0">Bộ nhớ sắp đầy. Tải bản sao lưu rồi gom đơn cũ ở dưới.</p>`:''}</div>
    <div class="card"><h2>🗂️ Gom đơn cũ thành số tổng</h2><p class="hint">Đơn đã giao xong hoặc đã huỷ trước mốc dưới đây được gom thành số tổng theo ngày (số đơn, số huỷ, doanh thu), rồi xoá chi tiết để nhẹ bộ nhớ. Đơn đang chạy không bị đụng tới. Chi tiết vẫn còn trong file sao lưu.</p>
     <label for="arM">Gom đơn cũ hơn</label><select id="arM" style="max-width:240px">${[3,6,12].map(m=>`<option value="${m}"${m===arM?' selected':''}>${m} tháng</option>`).join('')}</select>
     <p style="margin:8px 0">${el.length?`<b>${el.length} đơn</b> trước ${esc(day(cut.getTime()))} sẽ được gom.`:'Không có đơn nào cũ hơn mốc này.'}</p>
     ${fresh?'':'<p class="small" style="color:var(--warnT);font-weight:700">Cần tải bản sao lưu hôm nay trước khi gom.</p>'}
     <button class="btn b3" id="arGo"${el.length&&fresh?'':' disabled'}>Gom ${el.length} đơn cũ</button>
     ${A.n||A.c?`<div class="tk" style="margin-top:10px"><b>Đã gom từ trước: ${A.n} đơn xong, ${A.c} đơn huỷ</b><div class="small">Doanh thu ${fmt(A.v)} · từ ${esc(day(A.from))} đến ${esc(day(A.to))} · ${(A.runs||[]).length} lần gom</div></div>`:''}</div>`})()}
   ${keepCard()}
   <div class="card"><h2>♻️ Khôi phục từ file sao lưu</h2><p class="hint">Dữ liệu hiện tại trên trình duyệt này sẽ bị thay bằng dữ liệu trong file. Nên tải bản sao lưu hiện tại trước khi khôi phục.</p>
   <label for="bkIn">Chọn file sao lưu NVC hoặc file dữ liệu dạng bảng (.json)</label><input type="file" id="bkIn" accept="application/json,.json">
   <div id="bkPrev" style="margin-top:10px"></div></div>`;
  $('arM').onchange=e=>{arM=+e.target.value;bakPage()};syncBind();khoBind();
  if(VC.media.ok)VC.media.stats().then(m=>{const el=$('mediaUse');if(el)el.textContent=`Ảnh lưu riêng (IndexedDB, không tính vào dung lượng trên): ${m.n} ảnh · ${kb(m.b)}`});
  $('retGo').onclick=()=>{const r=VC.retSweep(Date.now(),'Chạy tay bởi quản trị');save('vc_ret_last',Date.now());toast(r.media+r.old+r.warn+r.gone?`Đã dọn: ${r.media} đơn xoá ảnh, tin nhắn · ${r.old} đơn cũ ẩn thông tin · nhắc ${r.warn} khách · ẩn ${r.gone} khách`:'Không có gì cần dọn',4000);bakPage()};
  $('arGo').onclick=()=>{if(bkDays()!==0){toast('Tải bản sao lưu trước');return}if(!confirm(`Gom đơn cũ hơn ${arM} tháng thành số tổng và xoá chi tiết các đơn đó khỏi trình duyệt này?`))return;const n=VC.archiveOld(arM);if(n)VC.audit('Gom đơn cũ',`Đơn xong / huỷ cũ hơn ${arM} tháng`,`${n} đơn chi tiết`,'Số tổng theo ngày');toast(`Đã gom ${n} đơn cũ`);draw()};
  $('dbDl').onclick=()=>{const j=VC.dbExport(),d=new Date();dlTxt(`nvc-bang-${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}.json`,JSON.stringify(j,null,1),'application/json');toast(`Đã tải ${j.counts.orders} đơn, ${j.counts.users} khách, ${j.counts.drivers} tài xế dạng bảng`)};
  $('bkDl').onclick=async()=>{const j=bkDump(),d=new Date();if(VC.media.ok){const ks=new Set(Object.values(j.data).flatMap(v=>VC.media.keysIn(v)));j.media=await VC.media.dump([...ks])}await VC.kho.ready();if(VC.kho.cache.length){j.kho=VC.kho.cache;const ks=VC.media.keysIn(JSON.stringify(j.kho)).filter(k=>!(j.media||{})[k]);if(ks.length)Object.assign(j.media=j.media||{},await VC.media.dump(ks))}const u=URL.createObjectURL(new Blob([JSON.stringify(j)],{type:'application/json'})),a=document.createElement('a');
    a.href=u;a.download=`nvc-sao-luu-${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}.json`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000);
    save(BK_T,Date.now());toast('Đã tải bản sao lưu');draw()};
  $('bkIn').onchange=async e=>{const f=e.target.files[0];bkFile=null;const P=$('bkPrev');if(!f)return;
    let j=null;try{j=JSON.parse(await f.text())}catch(x){}
    if(j&&j.schema==='nvc-db'){const er=VC.dbCheck(j);if(er){P.innerHTML=`<div class="err">${esc(er)}</div>`;return}j={app:'NVC',v:1,t:j.t,data:VC.dbToData(j)}}
    if(!j||j.app!=='NVC'||!j.data||typeof j.data!=='object'){P.innerHTML='<div class="err">File này không phải bản sao lưu NVC.</div>';return}
    const keys=Object.keys(j.data).filter(bkKey),c=bkCount(j.data);
    {const LST=[K.orders,K.drivers,K.promos,K.tickets],bad=keys.find(k=>{let v;try{v=JSON.parse(String(j.data[k]))}catch(e){return true}return LST.includes(k)?!Array.isArray(v)||v.some(x=>!x||typeof x!=='object'):k===K.users&&(!v||typeof v!=='object'||Array.isArray(v))});if(bad){P.innerHTML=`<div class="err">Bản sao lưu bị hỏng ở mục ${esc(bad)}. Không khôi phục để tránh làm hỏng dữ liệu.</div>`;return}}bkFile={...j,data:Object.fromEntries(keys.map(k=>[k,String(j.data[k])]))};
    P.innerHTML=`<div class="tk"><b>Bản sao lưu lúc ${esc(when(j.t||0))}</b><div class="small">${c.o} đơn${j.kho&&j.kho.length?` (và ${j.kho.length} đơn cũ đã cất)`:''} · ${c.u} khách · ${c.d} tài xế · ${c.p} mã khuyến mãi · ${c.t} khiếu nại</div>
      <button class="btn b3 sm" id="bkGo" style="margin-top:8px">Thay dữ liệu hiện tại bằng bản này</button></div>`;
    $('bkGo').onclick=()=>{if(!bkFile||!confirm(`Thay toàn bộ dữ liệu hiện tại bằng bản sao lưu (${c.o} đơn, ${c.u} khách, ${c.d} tài xế)?`))return;
      // Ghi dữ liệu mới trước rồi mới xoá khoá thừa: các trang đang mở không thấy khoảnh khắc trống (khách không bị đăng xuất)
      const old=VC.store.keys().filter(k=>bkKey(k)&&!(k in bkFile.data));
      if(bkFile.media)VC.media.restore(bkFile.media);{const kf=bkFile.kho;VC.kho.clear().then(()=>kf&&VC.kho.restore(kf))}
      for(const [k,v] of Object.entries(bkFile.data))VC.store.put(k,v);old.forEach(k=>VC.store.del(k));bkFile=null;VC.audit('Khôi phục dữ liệu',`Bản sao lưu lúc ${when(j.t||0)}`,'Dữ liệu trước đó',`${c.o} đơn, ${c.u} khách, ${c.d} tài xế`);toast(`Đã khôi phục ${c.o} đơn, ${c.u} khách, ${c.d} tài xế`);draw()}}}
return {page:bakPage}};
