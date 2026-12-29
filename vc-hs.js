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
// Ô nằm ngay trên #pDash (không nằm trong: Tổng quan tự vẽ lại thì xoá mất ô). Người xin trước đứng trên, người mới thêm xuống dưới.
let last='',LS=[];const RL={c:'Khách',d:'Tài xế',r:'Đăng ký tài xế',q:'Quán ăn'},told=new Set(),SK='vc_otp_gui',key=x=>x.ph+x.role+x.t,
sent=()=>{try{return JSON.parse(sessionStorage.getItem(SK))||[]}catch(e){return []}};
const css=document.createElement('style');css.textContent=`#otpDesk{max-width:1100px;width:calc(100% - 2*max(16px,3vw));margin:16px auto 0}#otpDesk:has(+#pDash.hide){display:none}.odr{border-top:1px solid var(--line,#dde3ea);padding:10px 0}.odr.late{background:#fff0f0;border-radius:8px;padding:10px 8px}.odr.late,.odr.late *:not(a){color:#a61e1e}.od1{display:flex;justify-content:space-between;align-items:center;gap:8px}.od1>b{font-size:24px;letter-spacing:3px;white-space:nowrap}.od2{display:flex;gap:8px;margin-top:8px}.od2 a{display:grid;place-items:center;min-height:44px;text-decoration:none;flex:1}.od2 .odz{flex:2;background:#0068ff;color:#fff;border-radius:10px;font-weight:700}.odr.done .odz{background:#2b7a3d}`;document.head.append(css);
function put(){const D=$('otpDesk'),P=$('pDash'),t=Date.now(),G=sent(),done=x=>G.includes(key(x)),late=x=>t-x.t>120000&&!done(x),n=LS.filter(late).length;
  const h=LS.length?`<b>🔑 Mã đăng nhập đang chờ (${LS.length})</b>${n?`<div style="color:#c92a2a;font-weight:700">${n} người chờ quá 2 phút</div>`:''}<p class="hint">Bấm Gửi Zalo: tin có mã đã chép sẵn, vào khung chat dán rồi gửi. Chỉ gửi đúng số đã xin mã.</p>${LS.map(x=>`<div class="odr${late(x)?' late':done(x)?' done':''}" data-odr="${E(x.ph)}"><div class="od1"><span>${RL[x.role]||''}<br><b>${ph9(x.ph)}</b></span><b>${E(x.code)}</b></div><small>${done(x)?'✓ Đã mở Zalo':late(x)?`⏰ chờ ${Math.floor((t-x.t)/6e4)} phút`:'vừa xin mã'} · còn ${Math.max(1,Math.ceil((x.exp-t)/6e4))} phút</small><div class="od2"><a class="odz" data-odz="${E(key(x))}" href="https://zalo.me/${E(x.ph)}" target="_blank" rel="noopener">${done(x)?'Gửi lại Zalo':'Gửi Zalo'}</a><a class="btn2" href="tel:${E(x.ph)}">Gọi</a></div></div>`).join('')}`:'';
  if(h===last&&(D||!h))return;last=h;if(!h){D&&D.remove();return}
  if(D)D.innerHTML=h;else P.insertAdjacentHTML('beforebegin',`<div class="card" id="otpDesk">${h}</div>`)}
document.addEventListener('click',e=>{const a=e.target.closest('[data-odz]'),x=a&&LS.find(y=>key(y)===a.dataset.odz);if(!x)return;
  const m=`NVC: mã đăng nhập của bạn là ${x.code}. Mã dùng trong 15 phút, không đưa mã này cho người khác.`,no=()=>VC.toast('Máy không cho chép. Gõ mã vào khung chat Zalo.');
  try{navigator.clipboard.writeText(m).then(()=>VC.toast('Đã chép tin có mã, dán vào Zalo'),no)}catch(_){no()}
  try{sessionStorage.setItem(SK,JSON.stringify([...sent(),key(x)].slice(-50)))}catch(_){}setTimeout(put,300)});
async function tick(){const V=VC.srv,P=$('pDash');if(!V||!V.on||V.showOtp||!P||document.hidden)return;
  if(!V.has('a')){LS=[];return put()}
  const L=await V.desk();if(!L)return;LS=L.sort((a,b)=>a.t-b.t);const t=Date.now(),G=sent();
  for(const x of L)if(t-x.t>120000&&!G.includes(key(x))&&!told.has(key(x))){told.add(key(x));VC.toast(`⏰ ${VC.showPh(x.ph)} chờ mã đã 2 phút`);if(!V.pushFor('a'))VC.sysNotify(`⏰ ${VC.showPh(x.ph)} chờ mã đã 2 phút`,`Mã ${x.code}. Nhắn Zalo hoặc gọi báo mã ngay.`,'admin.html?tab=dash',false,null,'otp'+x.ph)}
  put()}
setInterval(tick,5000);setTimeout(tick,800);
})();
