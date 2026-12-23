// NVC – trang quản lý (khi chạy với máy chủ), phần 2: mã 2 lớp (TOTP, như Google Authenticator), bắt buộc mã 2 lớp cho nhân viên,
// danh sách IP được vào trang quản lý, và nhật ký thao tác lưu trên máy chủ (lọc, tải CSV).
(()=>{const VC=window.VC;if(!VC||!VC.sec)return;
const $=id=>document.getElementById(id),E=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),SV=()=>!!(VC.srv&&VC.srv.on);
const qr=async url=>{try{await VC.need('vc-print.js');return VC.qrSvg(url,'Mã QR để thêm vào app xác thực')}catch(e){return ''}};
// ---- Màn đăng nhập: tài khoản có mã 2 lớp thì hiện ô nhập mã 6 số
function askTotp(){if($('ptp')){$('ptp').focus();return}const pw=$('pw');if(!pw)return;
  pw.insertAdjacentHTML('afterend','<label for="ptp" style="margin-top:10px">Mã 6 số trong app xác thực</label><input id="ptp" inputmode="numeric" autocomplete="one-time-code" maxlength="9" placeholder="123456"><button type="button" class="btn b2 sm" id="ptpBk" style="margin-top:6px">Mất điện thoại? Dùng mã dự phòng</button>');$('ptp').focus();
  $('ptpBk').onclick=()=>{const i=$('ptp');i.inputMode='text';i.autocomplete='off';i.placeholder='abcd-ef23';i.previousElementSibling.textContent='Mã dự phòng (8 ký tự, mỗi mã dùng 1 lần)';$('ptpBk').remove();i.value='';i.focus()}}
// ---- 10 mã dự phòng: hiện một lần ngay khi bật hoặc tạo bộ mới, chép hoặc tải về để cất
function codes(el,C,done){const t='Mã dự phòng 2 lớp NVC (mỗi mã dùng 1 lần khi mất điện thoại):\n'+C.join('\n');
  el.innerHTML=`<div class="note" id="tpbkBox" style="margin-top:8px"><b>🔑 10 mã dự phòng</b><p class="small" style="margin:4px 0">Mất điện thoại có app xác thực thì nhập một mã này thay cho mã 6 số. Mỗi mã dùng một lần. Mã chỉ hiện lần này: chép hoặc tải về, cất nơi an toàn (không lưu trong điện thoại có app xác thực).</p>
   <pre id="tpbkList" style="font-size:16px;line-height:1.6;columns:2;margin:6px 0">${C.map(E).join('\n')}</pre><div class="chips"><button class="btn b2 sm" id="tpbkCopy">📋 Chép</button><button class="btn b2 sm" id="tpbkDl">⬇️ Tải tệp</button><button class="btn b1 sm" id="tpbkDone">Tôi đã cất các mã</button></div></div>`;
  $('tpbkCopy').onclick=()=>{try{navigator.clipboard.writeText(t);VC.toast('Đã chép 10 mã')}catch(e){}};
  $('tpbkDl').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:'text/plain'}));a.download='nvc-ma-du-phong.txt';HTMLAnchorElement.prototype.click.call(a)};
  $('tpbkDone').onclick=done}
// ---- Khung bật mã 2 lớp: quét QR (hoặc gõ khoá) vào app, nhập mã 6 số để xác nhận
async function totpBox(el,done){el.textContent='Đang tạo mã…';const n=await VC.srv.adm('atotp',{step:'new'});if(!n.sec){el.innerHTML='<p class="err">Chưa tạo được mã, thử lại.</p>';return}
  el.innerHTML=`<ol class="small" style="padding-left:18px;margin:6px 0"><li>Cài app <b>Google Authenticator</b> (hoặc Microsoft Authenticator) trên điện thoại.</li><li>Trong app bấm <b>+</b> › <b>Quét mã QR</b>, quét mã dưới đây. Không quét được thì chọn <b>Nhập khoá</b> và gõ khoá bên dưới.</li><li>Nhập mã 6 số app hiện ra.</li></ol>
   <div style="max-width:200px;background:#fff">${await qr(n.url)}</div><p class="small">Khoá: <code id="tpSec" style="word-break:break-all">${E(n.sec.replace(/(.{4})/g,'$1 ').trim())}</code></p>
   <label for="tpCode">Mã 6 số</label><input id="tpCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6"><button class="btn b1" id="tpOn" style="margin-top:8px;width:100%">Bật mã 2 lớp</button><div class="err" id="tpE"></div>`;
  $('tpOn').onclick=async()=>{const b=$('tpOn');b.disabled=true;const r=await VC.srv.adm('atotp',{step:'on',code:$('tpCode').value});b.disabled=false;
    if(r.ok){VC.toast('Đã bật mã 2 lớp');r.codes?codes(el,r.codes,done):done()}else $('tpE').textContent=r.err==='exp'?'Quá 15 phút, tải lại trang để tạo mã mới.':'Mã chưa đúng. Kiểm tra giờ trên điện thoại rồi nhập mã mới.'}}
// Chủ bắt buộc mà nhân viên chưa bật: sau mật khẩu đúng thì phải bật ngay mới vào được
function setupTotp(done){const G=$('gate');if(!G)return done();
  G.innerHTML=`<div class="card" id="tpSetup"><h2>🔐 Bật mã 2 lớp</h2><p class="hint">Chủ NVC yêu cầu mọi tài khoản nhân viên dùng mã 2 lớp. Bật xong mới vào được trang quản lý. Lần sau đăng nhập: mật khẩu và mã 6 số trong app (hoặc vân tay).</p><div id="tpBox"></div></div>`;
  totpBox($('tpBox'),done)}
// ---- Thêm vào tab Bảo mật (vc-sec.js gọi sau khi vẽ)
function more(el,C,L){const me=L.find(x=>x.me)||{},ST=C.staff||[],chu=!!C.noex,ap=el.querySelector('#apkCard');if(!ap)return;
  ap.insertAdjacentHTML('afterend',`<div class="card" id="totpCard"><h2>🔢 Mã 2 lớp khi đăng nhập bằng mật khẩu</h2><p class="hint">Ngoài mật khẩu phải nhập mã 6 số đổi mỗi 30 giây trong app trên điện thoại. Lộ mật khẩu thì người khác vẫn không vào được. Đăng nhập bằng vân tay không cần mã.</p>
    ${C.totp?`<p style="margin:0">✅ Tài khoản này đã bật mã 2 lớp. <span id="tpbkN"></span></p><div id="tpbkNew"></div>${C.totpReq&&!chu?'':`<label for="tpOff" style="margin-top:8px">Nhập mã 6 số để tắt</label><input id="tpOff" inputmode="numeric" maxlength="6"><button class="btn b2 sm" id="tpOffGo" style="margin-top:8px">Tắt mã 2 lớp</button>`}`
     :'<button class="btn b1 sm" id="tpNew">Bật mã 2 lớp</button><div id="tpBox"></div>'}
    ${chu?`<label class="row" style="gap:8px;margin-top:12px"><input type="checkbox" id="tpReq"${C.totpReq?' checked':''}> Bắt buộc mọi nhân viên dùng mã 2 lớp</label>
     ${ST.length?`<p class="small" style="margin:4px 0 0">${ST.map(a=>`${E(a.u)}: ${a.totp?'✅ đã bật':'⚠️ chưa bật'}`).join(' · ')}</p>`:''}
     <p class="hint">Nhân viên chưa bật sẽ phải bật ngay ở lần đăng nhập tới. Ai mất điện thoại: trên VPS chạy <code>nvc tat-2-lop &lt;tên&gt;</code>.</p>`:''}<div class="err" id="tpE2"></div></div>`);
  if(C.totp)VC.srv.adm('atotp',{step:'info'}).then(r=>{const x=$('tpbkN');if(!x||!r||r.bk==null)return;x.textContent=`Còn ${r.bk} mã dự phòng.`;if(r.bk<=2)x.className='err';
    $('tpbkNew').innerHTML=`<label for="tpbkC" style="margin-top:8px">Tạo 10 mã dự phòng mới (bộ cũ hết hiệu lực): nhập mã 6 số</label><input id="tpbkC" inputmode="numeric" maxlength="6"><button class="btn b2 sm" id="tpbkGo" style="margin-top:8px">Tạo bộ mã dự phòng mới</button>`});
  const ac=el.querySelector('#acfgCard');if(ac)ac.insertAdjacentHTML('beforeend',`<label for="aIps" style="margin-top:12px">Chỉ cho nhân viên vào trang quản lý từ các IP này</label>
    <textarea id="aIps" rows="3" placeholder="Ví dụ: 203.0.113.25">${E((C.ips||[]).join('\n'))}</textarea>
    <p class="hint">Mỗi dòng một IP. Kết thúc bằng dấu chấm để cho cả dải, ví dụ <code>203.0.113.</code>. Để trống: vào từ mọi nơi. IP của máy này lúc đăng nhập: <b>${E(me.ip||'không rõ')}</b>. Tài khoản chủ luôn vào được.</p>
    <button class="btn b2 sm" id="ipSave">Lưu danh sách IP</button>
    <label for="aStale" style="margin-top:12px">Tự khoá tài khoản nhân viên không đăng nhập sau</label><select id="aStale">${[[0,'Không tự khoá'],[30,'30 ngày'],[60,'60 ngày'],[90,'90 ngày'],[180,'180 ngày']].map(([v,t])=>`<option value="${v}"${(C.stale??60)===v?' selected':''}>${t}</option>`).join('')}</select>
    <label for="aNight" style="margin-top:12px">Báo tôi khi nhân viên đăng nhập trong khung giờ</label><select id="aNight">${[['','Không báo'],['0-5','0–5 giờ sáng'],['22-6','22 giờ – 6 giờ sáng'],['23-7','23 giờ – 7 giờ sáng']].map(([v,t])=>`<option value="${v}"${(C.night??'0-5')===v?' selected':''}>${t}</option>`).join('')}</select>
    <p class="hint">Tài khoản bị khoá thì đăng xuất mọi máy, chủ nhận thông báo. Mở lại trên VPS: <code>nvc quan-tri &lt;tên&gt; &lt;vai trò&gt;</code>.</p>`)}
document.addEventListener('click',async e=>{const b=e.target.closest('#tpNew,#tpOffGo,#ipSave,#tpbkGo');if(!b)return;
  if(b.id==='tpNew'){b.remove();totpBox($('tpBox'),()=>VC.sec.card());return}
  b.disabled=true;
  if(b.id==='tpbkGo'){const r=await VC.srv.adm('atotp',{step:'codes',code:$('tpbkC').value});b.disabled=false;if(!r.codes){$('tpE2').textContent='Mã 6 số chưa đúng.';return}codes($('tpbkNew'),r.codes,()=>VC.sec.card());return}
  if(b.id==='tpOffGo'){const r=await VC.srv.adm('atotp',{step:'off',code:$('tpOff').value});if(!r.ok){$('tpE2').textContent=r.err==='req'?'Chủ đang bắt buộc mã 2 lớp, không tắt được.':'Mã chưa đúng.';b.disabled=false;return}VC.toast('Đã tắt mã 2 lớp')}
  if(b.id==='ipSave'){const L=$('aIps').value.split(/[\s,;]+/).map(x=>x.trim()).filter(Boolean),r=await VC.srv.adm('acfg',{set:{ips:L}});
    if(!r.ok){VC.toast('Chưa lưu được, thử lại');b.disabled=false;return}VC.toast(r.ips.length<L.length?`Đã lưu ${r.ips.length} IP, bỏ ${L.length-r.ips.length} dòng không phải IP`:r.ips.length?`Đã lưu ${r.ips.length} IP`:'Đã bỏ giới hạn IP')}
  VC.sec.card()});
document.addEventListener('change',async e=>{if(e.target.id==='aNight'){const r=await VC.srv.adm('acfg',{set:{night:e.target.value}});VC.toast(r.ok?(r.night?`Sẽ báo khi nhân viên đăng nhập lúc ${r.night.replace('-','–')} giờ`:'Đã tắt báo đăng nhập ngoài giờ'):'Chưa lưu được, thử lại');return}
  if(e.target.id==='aStale'){const r=await VC.srv.adm('acfg',{set:{stale:+e.target.value}});VC.toast(r.ok?(r.stale?`Tự khoá tài khoản không dùng sau ${r.stale} ngày`:'Đã tắt tự khoá tài khoản không dùng'):'Chưa lưu được, thử lại');return}
  if(e.target.id!=='tpReq')return;const on=e.target.checked;
  if(on&&!confirm('Bắt buộc mã 2 lớp? Nhân viên chưa bật sẽ phải bật ngay ở lần đăng nhập tới.')){e.target.checked=false;return}
  const r=await VC.srv.adm('acfg',{set:{totpReq:on}});VC.toast(r.ok?(on?'Đã bắt buộc mã 2 lớp':'Đã bỏ bắt buộc mã 2 lớp'):'Chưa lưu được, thử lại');VC.sec.card()});
// ---- Nhật ký trên máy chủ (tab Nhật ký): chủ xem tất cả, nhân viên xem việc của mình
const LQ={days:'7',who:'',what:'',q:''};let OPT=null,tmr=0;
const whoN=w=>String(w||'').replace(/^a:/,''),cell=s=>'"'+String(s??'').replace(/"/g,'""')+'"';
async function slog(){const P=$('pLog');if(!P||!SV()||!VC.srv.has('a'))return;let el=$('slogCard');
  if(!el){P.insertAdjacentHTML('afterbegin','<div class="card" id="slogCard"></div>');el=$('slogCard')}
  if(!OPT){const r=await VC.srv.adm('alog',{days:90,n:1,opt:1});OPT=r.opt||{who:[],what:[]}}
  const sel=(id,k,L,all)=>`<select id="${id}"><option value="">${all}</option>${L.map(x=>`<option value="${E(x)}"${LQ[k]===x?' selected':''}>${E(k==='who'?whoN(x):x)}</option>`).join('')}</select>`;
  el.innerHTML=`<h2>🗄️ Nhật ký trên máy chủ</h2><p class="hint">Mọi đăng nhập, tải dữ liệu, đổi cài đặt, khoá tài khoản… của mọi máy. Lưu 1 năm, không xoá được từ trang quản lý.</p>
   <div class="lgf">${OPT.who.length?`<div><label for="slW">Người</label>${sel('slW','who',OPT.who,'Mọi người')}</div>`:''}
    <div><label for="slK">Việc</label>${sel('slK','what',OPT.what,'Mọi việc')}</div>
    <div><label for="slD">Thời gian</label><select id="slD">${[['1','24 giờ qua'],['7','7 ngày'],['30','30 ngày'],['365','1 năm']].map(([v,t])=>`<option value="${v}"${LQ.days===v?' selected':''}>${t}</option>`).join('')}</select></div>
    <div><label for="slQ">Tìm</label><input id="slQ" type="search" value="${E(LQ.q)}" placeholder="Tên, IP, mã đơn…"></div>
    <div><button class="btn b2" id="slCsv" style="width:100%">⬇️ Tải CSV</button></div></div><div id="slT"><p class="small">Đang tải…</p></div>`;
  rows()}
async function rows(){const T=$('slT');if(!T)return;const r=await VC.srv.adm('alog',{...LQ,n:300});if(!r.rows){T.innerHTML='<p class="small">Chưa tải được nhật ký.</p>';return}
  T.innerHTML=`<p class="small">${r.n>r.rows.length?`Hiện ${r.rows.length} / ${r.n} dòng mới nhất`:`${r.n} dòng`}</p><div class="scroll" tabindex="0"><table class="tbl"><thead><tr><th>Lúc</th><th>Ai</th><th>Việc</th><th>Chi tiết</th></tr></thead><tbody>
   ${r.rows.map(x=>`<tr><td>${E(VC.when(x.t))}</td><td>${E(whoN(x.who))}</td><td>${E(x.what)}</td><td class="small">${E(x.x)}</td></tr>`).join('')||'<tr><td colspan="4" class="small">Không có dòng nào.</td></tr>'}</tbody></table></div>`}
document.addEventListener('input',e=>{const k={slW:'who',slK:'what',slD:'days',slQ:'q'}[e.target.id];if(!k)return;LQ[k]=e.target.value;clearTimeout(tmr);tmr=setTimeout(rows,k==='q'?350:0)});
document.addEventListener('click',async e=>{if(e.target.id!=='slCsv')return;const r=await VC.srv.adm('alog',{...LQ,n:5000,csv:1});if(!r.rows){VC.toast('Chưa tải được, thử lại');return}
  const txt='\ufeff'+[['Lúc','Ai','Việc','Chi tiết'].map(cell).join(','),...r.rows.map(x=>[VC.when(x.t),whoN(x.who),x.what,x.x].map(cell).join(','))].join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:'text/csv;charset=utf-8'}));a.download=`nhat-ky-may-chu-${new Date().toISOString().slice(0,10)}.csv`;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),5e3)});
Object.assign(VC.sec,{askTotp,setupTotp,more,slog});
})();
