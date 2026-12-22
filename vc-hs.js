// Hồ sơ tài xế: tra kết quả đăng ký (app tài xế), báo kết quả qua Zalo, in hồ sơ PDF, mã đăng nhập chờ lâu (trang quản lý)
(()=>{const VC=window.VC;if(!VC)return;
const $=id=>document.getElementById(id),E=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),ph9=p=>E(VC.showPh(p));
const SITE=location.origin+location.pathname.replace(/[^/]*$/,'');
// ---- App tài xế: người đăng ký nhập số điện thoại để xem hồ sơ đang ở bước nào
VC.regStatus=(login,reg,ph0)=>{const m=$('main');if(!m)return;
  m.innerHTML=`<div class="card regv" id="rsCard"><h2>Kiểm tra hồ sơ đăng ký</h2><p class="mute" style="margin:0">Nhập số điện thoại đã dùng khi đăng ký làm tài xế.</p>
   <label for="rsPh">Số điện thoại</label><input id="rsPh" type="tel" inputmode="tel" autocomplete="tel" placeholder="09xx xxx xxx" value="${ph0?ph9(ph0):''}">
   <div class="err" id="rsEr"></div><button class="btn1" id="rsGo" style="margin-top:12px">Xem kết quả</button><div id="rsOut"></div>
   <p class="mute" style="margin:14px 0 0;text-align:center"><button class="link" id="rsBack">Về màn đăng nhập</button></p></div>`;
  $('rsBack').onclick=login;
  $('rsGo').onclick=async()=>{const ph=VC.normPh($('rsPh').value),er=$('rsEr'),out=$('rsOut');er.textContent='';out.innerHTML='';
    if(!VC.validPh(ph)){er.textContent='Số điện thoại chưa đúng.';return}
    let st;if(VC.srv&&VC.srv.on){$('rsGo').disabled=true;const r=await VC.srv.regSt(ph);if(!$('rsGo'))return;$('rsGo').disabled=false;if(!r.st){er.textContent=r.code===429?'Bạn tra nhiều quá, thử lại sau ít phút.':'Chưa kết nối được NVC, thử lại sau.';return}st=r.st}
    else{const d=VC.drivers().find(x=>x.ph===ph);st=!d?'none':d.pend?'cho':d.lock?'khoa':'ok'}
    const T={cho:['⏳','Hồ sơ đang chờ NVC duyệt','NVC sẽ gọi hoặc nhắn Zalo cho bạn trong 24 giờ để hẹn xem giấy tờ. Bạn chưa cần làm gì thêm.'],
      ok:['✅','Hồ sơ đã được duyệt','Đăng nhập bằng số này để bắt đầu nhận đơn.'],
      khoa:['🔒','Tài khoản đang tạm khoá','Gọi NVC để biết lý do và mở lại.'],
      no:['❌','Hồ sơ chưa được duyệt','NVC sẽ nhắn Zalo báo lý do. Bạn có thể bổ sung giấy tờ rồi đăng ký lại.'],
      none:['ℹ️','Chưa có hồ sơ với số này','Kiểm tra lại số điện thoại, hoặc đăng ký làm tài xế.']}[st];
    out.innerHTML=`<div class="note" id="rsRes" data-st="${st}" style="margin-top:12px"><b>${T[0]} ${T[1]}</b><br>${T[2]}</div>${st==='ok'?'<button class="btn1" id="rsLogin" style="margin-top:8px">Đăng nhập</button>':st==='no'||st==='none'?'<button class="btn2" id="rsReg" style="width:100%;margin-top:8px">Đăng ký làm tài xế</button>':''}`;
    if($('rsLogin'))$('rsLogin').onclick=login;if($('rsReg'))$('rsReg').onclick=reg};
  if(ph0)$('rsGo').click()};
if(!/admin\.html/.test(location.pathname))return;
// ---- Trang quản lý: duyệt / từ chối hồ sơ xong thì soạn sẵn tin báo kết quả, sao chép rồi mở Zalo đúng số
function resBox(ok,d){const msg=ok?`NVC chào ${d.n}. Hồ sơ tài xế của bạn đã được duyệt. Mở app NVC Tài xế tại ${SITE}driver.html rồi đăng nhập bằng số ${VC.showPh(d.ph)} để bắt đầu nhận đơn.`
    :`NVC chào ${d.n}. Rất tiếc hồ sơ tài xế của bạn chưa được duyệt. Lý do: …\nBạn có thể bổ sung giấy tờ rồi đăng ký lại tại ${SITE}driver.html?reg=1`;
  const el=document.createElement('div');el.id='rsBox';el.setAttribute('role','dialog');el.setAttribute('aria-label','Báo kết quả hồ sơ');
  el.style.cssText='position:fixed;inset:0;background:#0007;z-index:99;display:grid;place-items:center;padding:16px';
  el.innerHTML=`<div class="card" style="max-width:520px;width:100%;margin:0"><h2 style="margin-top:0">Báo kết quả cho ${E(d.n)}</h2><p class="hint">${ok?'Đã duyệt.':'Đã từ chối. Điền lý do vào chỗ “…”.'} Sửa tin nếu cần, bấm nút để sao chép rồi dán vào Zalo của ${ph9(d.ph)}.</p>
   <textarea id="rsMsg" rows="5" style="width:100%">${E(msg)}</textarea>
   <div class="chips" style="margin-top:8px"><button class="btn b1 sm" id="rsZalo">Sao chép và mở Zalo</button><a class="btn b2 sm" href="tel:${E(d.ph)}">Gọi</a><button class="btn b3 sm" id="rsX">Đóng</button></div></div>`;
  document.body.append(el);
  if(!ok){const t=$('rsMsg'),i=t.value.indexOf('…');t.focus();t.setSelectionRange(i,i+1)}
  $('rsX').onclick=()=>el.remove();
  $('rsZalo').onclick=async()=>{try{await navigator.clipboard.writeText($('rsMsg').value)}catch(e){}VC.toast('Đã sao chép tin, dán vào Zalo');const a=document.createElement('a');a.href='https://zalo.me/'+d.ph;a.target='_blank';a.rel='noopener';document.body.append(a);a.click();a.remove();el.remove()}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-rgok],[data-rgno]');if(!b)return;const ok=!!b.dataset.rgok,id=b.dataset.rgok||b.dataset.rgno,d=VC.drivers().find(x=>x.id===id);if(!d)return;
  const x={n:d.n,ph:d.ph};setTimeout(()=>{const n=VC.drivers().find(y=>y.id===id);if(ok?n&&!n.pend:!n)resBox(ok,x)},300)},true);
// ---- In hồ sơ tài xế ra giấy / lưu PDF (trình duyệt › In › Lưu thành PDF)
function pdf(id){const d=VC.drivers().find(x=>x.id===id);if(!d)return;const P=d.regPic||{},R=d.reg||{};
  const row=(k,v)=>v?`<tr><th>${k}</th><td>${E(v)}</td></tr>`:'',pic=(k,n)=>P[k]?`<figure><img src="${E(P[k])}" alt="${n}"><figcaption>${n}</figcaption></figure>`:'';
  const docs=(VC.docState?VC.docState(d):[]).map(s=>row(s.n,s.exp?`${s.no?'Số '+s.no+' · ':''}hết hạn ${s.exp.split('-').reverse().join('/')}${s.st==='exp'?' (ĐÃ HẾT HẠN)':''}`:'Chưa khai báo')).join('');
  const html=(`<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>Hồ sơ tài xế ${E(d.n)}</title><style>body{font:14px/1.5 system-ui,sans-serif;color:#111;margin:24px}h1{font-size:20px;margin:0}table{border-collapse:collapse;margin:12px 0;width:100%}th,td{border:1px solid #bbb;padding:5px 8px;text-align:left;vertical-align:top}th{width:32%;background:#f3f5f8}.top{display:flex;gap:16px;align-items:flex-start}.av img{width:120px;height:150px;object-fit:cover;border:1px solid #999}.pics{display:grid;grid-template-columns:1fr 1fr;gap:10px}.pics img{width:100%;max-height:260px;object-fit:contain;border:1px solid #ccc}figure{margin:0}figcaption{font-size:12px;color:#444}.sig{display:flex;justify-content:space-between;margin-top:30px}</style></head><body>
   <div class="top">${P.av?`<div class="av"><img src="${E(P.av)}" alt="Ảnh chân dung"></div>`:''}<div style="flex:1"><h1>HỒ SƠ TÀI XẾ ĐỐI TÁC NVC</h1><div>Mã ${E(d.id)} · in ngày ${new Date().toLocaleDateString('vi-VN')}</div>
   <table>${row('Họ và tên',d.n)}${row('Số điện thoại',VC.showPh(d.ph))}${row('Loại xe',(VC.VEHN||{})[d.veh]||d.veh)}${row('Biển số',d.plate)}${row('Lái xe từ năm',d.yr)}${row('Khu vực',R.area)}${row('Ngày đăng ký',R.t&&new Date(R.t).toLocaleString('vi-VN'))}${row('Trạng thái',d.pend?'Chờ duyệt':d.lock?'Đang khoá':'Đã duyệt')}</table></div></div>
   ${docs?`<h3>Giấy tờ</h3><table>${docs}</table>`:''}<h3>Ảnh giấy tờ</h3><div class="pics">${pic('cf','CCCD mặt trước')}${pic('cb','CCCD mặt sau')}${pic('bl','Bằng lái xe')}${pic('dk','Đăng ký xe (cà vẹt)')}</div>${['cf','cb','bl','dk'].some(k=>P[k])?'':'<p>Không có ảnh giấy tờ.</p>'}
   <div class="sig"><div>Tài xế ký tên</div><div>Người duyệt NVC</div></div></body></html>`);
  // In qua khung ẩn trong trang: hộp In của trình duyệt mở ra, chọn “Lưu thành PDF” để lưu file
  let f=$('hsPrint');if(f)f.remove();f=document.createElement('iframe');f.id='hsPrint';f.title='Hồ sơ tài xế '+d.n;f.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  f.onload=()=>setTimeout(()=>{try{f.contentWindow.focus();f.contentWindow.print()}catch(e){}},300);f.srcdoc=html;document.body.append(f);VC.audit&&VC.audit('In hồ sơ tài xế',`${d.n} (${d.id})`,'','')}
document.addEventListener('click',e=>{const b=e.target.closest('[data-rgpdf]');if(b)pdf(b.dataset.rgpdf)});
VC.drvPdf=pdf;
// ---- Mã đăng nhập đang chờ (máy chủ không gửi mã về app). Chờ quá 2 phút: tô đỏ và báo lại.
let last='';const RL={c:'Khách',d:'Tài xế',r:'Đăng ký tài xế'},told=new Set();
async function tick(){const V=VC.srv,P=$('pDash');if(!V||!V.on||!V.has('a')||V.showOtp||!P||document.hidden)return;
  const L=await V.desk();if(!L)return;const t=Date.now(),late=x=>t-x.t>120000;
  for(const x of L)if(late(x)&&!told.has(x.ph+x.t)){told.add(x.ph+x.t);VC.toast(`⏰ ${VC.showPh(x.ph)} chờ mã đã 2 phút`);if(!V.pushFor('a'))VC.sysNotify(`⏰ ${VC.showPh(x.ph)} chờ mã đã 2 phút`,`Mã ${x.code}. Nhắn Zalo hoặc gọi báo mã ngay.`,'admin.html?tab=dash',false,null,'otp'+x.ph)}
  const n=L.filter(late).length,h=L.length?`<div class="card" id="otpDesk"${n?' style="border:2px solid #c92a2a"':''}><b>🔑 Mã đăng nhập đang chờ (${L.length})${n?` · <span style="color:#c92a2a">${n} người chờ quá 2 phút</span>`:''}</b><p class="hint">Chưa có SMS: nhắn Zalo hoặc gọi đúng số điện thoại để đọc mã. Không đọc mã cho số khác.</p>${L.map(x=>`<div class="row${late(x)?' late':''}" style="align-items:center;gap:8px${late(x)?';background:#fff0f0;border-radius:8px;padding:4px 6px':''}"><span>${RL[x.role]||''} <b>${ph9(x.ph)}</b> · ${late(x)?`<b style="color:#c92a2a">⏰ chờ ${Math.floor((t-x.t)/6e4)} phút</b>`:'vừa xin mã'} · còn ${Math.max(1,Math.ceil((x.exp-t)/6e4))} phút</span><b style="font-size:22px;letter-spacing:3px">${E(x.code)}</b><a class="btn2" href="https://zalo.me/${E(x.ph)}" target="_blank" rel="noopener">Zalo</a><a class="btn2" href="tel:${E(x.ph)}">Gọi</a></div>`).join('')}</div>`:'';
  let el=$('otpDesk');if(h===last&&(el||!h))return;last=h;
  if(!h){el&&el.remove();return}if(el)el.outerHTML=h;else P.insertAdjacentHTML('afterbegin',h)}
setInterval(tick,5000);setTimeout(tick,800);
// ---- Dung lượng máy chủ (dữ liệu, ảnh, sao lưu, chỗ trống ổ đĩa): Tổng quan, cập nhật mỗi 5 phút
const ago=t=>{if(!t)return 'chưa có';const m=Math.round((Date.now()-t)/6e4);return m<60?m+' phút trước':m<2880?Math.round(m/60)+' giờ trước':Math.round(m/1440)+' ngày trước'},dur=ms=>{const h=Math.floor(ms/36e5);return h<48?h+' giờ':Math.floor(h/24)+' ngày'};
const GB=b=>b>=1e9?(b/1e9).toFixed(1).replace('.',',')+' GB':Math.max(0,Math.round(b/1e6))+' MB';let sT=0,sH='';
async function stor(){const V=VC.srv,P=$('pDash');if(!V||!V.on||!V.has('a')||!V.stor||!P||document.hidden)return;
  if(Date.now()-sT>3e5||!sH){sT=Date.now();const x=await V.stor();if(!x||x.code!==200)return;
    const mm=await V.adm('mmiss',{}).catch(()=>null);
    const low=x.free!=null&&(x.free<2e9||x.free<x.total*0.1),u=x.total?Math.round((1-x.free/x.total)*100):0;
    sH=`<div class="card" id="storCard"${low?' style="border:2px solid #c92a2a"':''}><b>💾 Dung lượng máy chủ</b>${x.total?`<div style="height:8px;border-radius:4px;background:#e9ecef;margin:8px 0;overflow:hidden" role="img" aria-label="Đã dùng ${u}% ổ đĩa"><div style="height:100%;width:${u}%;background:${low?'#c92a2a':'#2b8a3e'}"></div></div>`:''}
     <div class="small">Dữ liệu ${GB(x.db)} · Ảnh ${GB(x.img)} (${x.imgN} ảnh) · Sao lưu ${GB(x.bak)} (${x.bakN} bản)${x.free!=null?` · Còn trống ${GB(x.free)}`:''}</div>
     ${x.up!=null?`<div class="small" id="srvSt" style="margin-top:4px">Máy chủ chạy liên tục ${dur(x.up)}${x.watch?` · tự khởi động lại gần nhất ${ago(x.watch)}`:''} · sao lưu mới nhất ${ago(x.bakT)} · tải về máy gần nhất <span${!x.dl||Date.now()-x.dl>7*864e5?' style="color:#c92a2a;font-weight:600"':''}>${ago(x.dl)}</span></div>`:''}
     ${low?'<p class="small" style="color:#c92a2a;margin:6px 0 0">Ổ đĩa sắp đầy: máy chủ chỉ giữ 7 bản sao lưu. Nâng dung lượng VPS hoặc xoá bớt file không dùng.</p>':''}
     ${x.bakN?'<button class="btn b2 sm" id="bakGo" style="margin-top:8px">⬇️ Tải bản sao lưu mới nhất</button><p class="small" style="margin:4px 0 0">Sao lưu đang nằm cùng ổ đĩa VPS. Mỗi tuần tải một bản về máy tính hoặc Google Drive cho chắc.</p>':''}
     ${mm&&mm.n>0?(m=>`<details style="margin-top:8px"><summary class="small" style="color:#c92a2a">⚠️ ${m.n} ảnh chưa có trên máy chủ (${m.list.length} hồ sơ, đơn)</summary><p class="small">Ảnh chụp trước bản 2.14.0 chỉ nằm trong máy đã chụp. Nhắn người đó mở app (app tự gửi bù), hoặc chụp lại.</p>${m.list.slice(0,30).map(r=>`<div class="small">${r.tbl==='drivers'?'Tài xế':'Đơn'} ${VC.esc?VC.esc(r.key):r.key}${r.nm?' · '+(VC.esc?VC.esc(r.nm):r.nm):''}${r.ph?' · '+VC.showPh(r.ph):''} · ${r.n} ảnh${r.tbl==='drivers'?` <button class="btn b2 sm" data-nudge="${VC.esc?VC.esc(r.key):r.key}">📣 Nhắc mở app</button>`:''}</div>`).join('')}</details>`)(mm):''}</div>`}
  const el=$('storCard');if(el){if(el.outerHTML!==sH)el.outerHTML=sH}else P.insertAdjacentHTML('beforeend',sH)}
setInterval(stor,1e4);setTimeout(stor,1500);
document.addEventListener('click',async e=>{const nb=e.target.closest('[data-nudge]');if(nb){nb.disabled=true;const r=await VC.srv.adm('nudge',{id:nb.dataset.nudge}).catch(()=>null);
    VC.toast(r&&r.code===200?(r.again?'Hôm nay đã nhắc tài xế này rồi':'Đã gửi thông báo nhắc tài xế mở app'):'Chưa gửi được, thử lại');nb.textContent='✓ Đã nhắc';return}
  if(!e.target.closest('#bakGo'))return;const b=e.target.closest('#bakGo');b.disabled=true;b.textContent='Đang tải…';
  try{const r=await fetch(VC.srv.api+'bak',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({toks:{a:VC.srv.atok()}})});
    if(r.status===403){VC.toast('Chỉ tài khoản chủ tải được bản sao lưu');return}if(!r.ok){VC.toast('Chưa có bản sao lưu');return}
    const n=(/filename="([^"]+)"/.exec(r.headers.get('content-disposition')||'')||[])[1]||'nvc-sao-luu.db',a=document.createElement('a');a.href=URL.createObjectURL(await r.blob());a.download=n;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000)}
  catch(x){VC.toast('Không tải được, thử lại')}finally{b.disabled=false;b.textContent='⬇️ Tải bản sao lưu mới nhất';sT=0;setTimeout(stor,500)}});
})();
