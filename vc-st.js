// NVC – trang quản lý: thẻ Dung lượng máy chủ (tách từ vc-hs.js) và thẻ Việc cần làm hôm nay ở Tổng quan.
(()=>{const VC=window.VC;if(!VC)return;
const $=id=>document.getElementById(id),E=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
// ---- Dung lượng máy chủ (dữ liệu, ảnh, sao lưu, chỗ trống ổ đĩa): Tổng quan, cập nhật mỗi 5 phút
const ago=t=>{if(!t)return 'chưa có';const m=Math.round((Date.now()-t)/6e4);return m<60?m+' phút trước':m<2880?Math.round(m/60)+' giờ trước':Math.round(m/1440)+' ngày trước'},dur=ms=>{const h=Math.floor(ms/36e5);return h<48?h+' giờ':Math.floor(h/24)+' ngày'};
let SX=null;
const GB=b=>b>=1e9?(b/1e9).toFixed(1).replace('.',',')+' GB':Math.max(0,Math.round(b/1e6))+' MB';let sT=0,sH='';
async function stor(){const V=VC.srv,P=$('pDash');if(!V||!V.on||!V.has('a')||!V.stor||!P||document.hidden)return;
  if(Date.now()-sT>3e5||!sH){sT=Date.now();const x=await V.stor();if(!x||x.code!==200)return;
    const mm=await V.adm('mmiss',{}).catch(()=>null);SX={x,mm};
    const low=x.free!=null&&(x.free<2e9||x.free<x.total*0.1),u=x.total?Math.round((1-x.free/x.total)*100):0;
    sH=`<div class="card" id="storCard"${low?' style="border:2px solid #c92a2a"':''}><b>💾 Dung lượng máy chủ</b>${x.total?`<div style="height:8px;border-radius:4px;background:#e9ecef;margin:8px 0;overflow:hidden" role="img" aria-label="Đã dùng ${u}% ổ đĩa"><div style="height:100%;width:${u}%;background:${low?'#c92a2a':'#2b8a3e'}"></div></div>`:''}
     <div class="small">Dữ liệu ${GB(x.db)} · Ảnh ${GB(x.img)} (${x.imgN} ảnh) · Sao lưu ${GB(x.bak)} (${x.bakN} bản)${x.free!=null?` · Còn trống ${GB(x.free)}`:''}</div>
     ${VC.xd?VC.xd.disk(x):''}
     ${x.up!=null?`<div class="small" id="srvSt" style="margin-top:4px">Máy chủ chạy liên tục ${dur(x.up)}${x.watch?` · tự khởi động lại gần nhất ${ago(x.watch)}`:''} · sao lưu mới nhất ${ago(x.bakT)} · tải về máy gần nhất <span${!x.dl||Date.now()-x.dl>7*864e5?' style="color:#c92a2a;font-weight:600"':''}>${ago(x.dl)}</span></div>`:''}
     ${x.chk?`<div class="small" style="margin-top:4px${x.chk.ok?'':';color:#c92a2a;font-weight:600'}">${x.chk.ok?'✅ Bản sao lưu mới nhất đọc được':'❌ Bản sao lưu mới nhất bị hỏng'} (${E(x.chk.name)}, kiểm tra ${ago(x.chk.t)})</div>`:''}
     ${x.off?`<div class="small" id="offSt" style="margin-top:4px${!x.off.ok||Date.now()-x.off.last>2*864e5?';color:#c92a2a;font-weight:600':''}">☁️ Sao lưu ra ngoài VPS (${E(x.off.to)}): ${x.off.ok?`gửi được ${ago(x.off.t)}`:`lỗi ${ago(x.off.t)}: ${E(x.off.err)}${x.off.last?` · gửi được gần nhất ${ago(x.off.last)}`:''}`}</div>`:''}
     ${x.offT?`<div class="small" id="offTSt" style="margin-top:4px${x.offT.ok?'':';color:#c92a2a;font-weight:600'}">${x.offT.ok?'✅':'❌'} Thử khôi phục bản ngoài VPS ${ago(x.offT.t)}: ${E(x.offT.msg)}</div>`:''}
     ${x.cert&&x.cert.exp?`<div class="small" id="certSt" style="margin-top:4px${x.cert.days<14?';color:#c92a2a;font-weight:600':''}">${x.cert.days<0?'🚨':x.cert.days<14?'⚠️':'🔒'} Chứng chỉ HTTPS ${E(x.cert.host)} ${x.cert.days<0?'đã hết hạn':`còn ${x.cert.days} ngày`}${x.cert.days<14?'. Trên VPS chạy: <code>certbot renew &amp;&amp; systemctl reload nginx</code>':''}</div>`:''}
     ${low?'<p class="small" style="color:#c92a2a;margin:6px 0 0">Ổ đĩa sắp đầy: máy chủ chỉ giữ 7 bản sao lưu. Nâng dung lượng VPS hoặc xoá bớt file không dùng.</p>':''}
     ${x.bakN?'<label for="bakPw" class="small" style="display:block;margin-top:8px">Mật khẩu cho file (ít nhất 8 ký tự, nên đặt; nhớ kỹ, mất là không mở được)</label><input id="bakPw" type="password" autocomplete="new-password" style="max-width:260px"><button class="btn b2 sm" id="bakGo" style="margin-top:6px">⬇️ Tải bản sao lưu mới nhất</button><p class="small" style="margin:4px 0 0">Sao lưu đang nằm cùng ổ đĩa VPS. Mỗi tuần tải một bản về máy tính hoặc Google Drive cho chắc.</p>':''}
     ${mm&&mm.n>0?(m=>`<details style="margin-top:8px"><summary class="small" style="color:#c92a2a">⚠️ ${m.n} ảnh chưa có trên máy chủ (${m.list.length} hồ sơ, đơn)</summary><p class="small">Ảnh chụp trước bản 2.14.0 chỉ nằm trong máy đã chụp. Nhắn người đó mở app (app tự gửi bù), hoặc chụp lại.</p>${m.list.slice(0,30).map(r=>`<div class="small">${r.tbl==='drivers'?'Tài xế':'Đơn'} ${VC.esc?VC.esc(r.key):r.key}${r.nm?' · '+(VC.esc?VC.esc(r.nm):r.nm):''}${r.ph?' · '+VC.showPh(r.ph):''} · ${r.n} ảnh${r.tbl!=='drivers'?'':r.push?` <button class="btn b2 sm" data-nudge="${E(r.key)}">📣 Nhắc mở app</button>`:` <span class="small">(chưa bật thông báo)</span> <button class="btn b2 sm" data-zl="${E(r.ph)}">💬 Zalo</button> <a class="btn b2 sm" href="tel:${E(r.ph)}">📞 Gọi</a>`}</div>`).join('')}</details>`)(mm):''}</div>`}
  const el=$('storCard');if(el){if(el.outerHTML!==sH)el.outerHTML=sH}else P.insertAdjacentHTML('beforeend',sH)}
setInterval(stor,1e4);setTimeout(stor,1500);
const NUDGE='NVC nhắn: một số ảnh (giấy tờ, ảnh xác thực) của bạn chưa lên máy chủ. Bạn mở app NVC Tài xế khi có mạng một lần, app sẽ tự gửi. Cảm ơn bạn!';
document.addEventListener('click',async e=>{const zb=e.target.closest('[data-zl]');if(zb){try{await navigator.clipboard.writeText(NUDGE);VC.toast('Đã chép câu nhắn, dán vào Zalo')}catch(x){}window.open('https://zalo.me/'+String(zb.dataset.zl).replace(/\D/g,''),'_blank','noopener');return}
  const nb=e.target.closest('[data-nudge]');if(nb){nb.disabled=true;const r=await VC.srv.adm('nudge',{id:nb.dataset.nudge}).catch(()=>null);
    VC.toast(r&&r.code===200?(r.again?'Hôm nay đã nhắc tài xế này rồi':'Đã gửi thông báo nhắc tài xế mở app'):'Chưa gửi được, thử lại');nb.textContent='✓ Đã nhắc';return}
  if(!e.target.closest('#bakGo'))return;const b=e.target.closest('#bakGo'),pi=$('bakPw'),pw=pi?pi.value:'';if(pw&&pw.length<8){VC.toast('Mật khẩu file ít nhất 8 ký tự');pi.focus();return}
  if(!pw&&!confirm('Tải file không có mật khẩu? File chứa số điện thoại, địa chỉ của khách và tài xế.'))return;b.disabled=true;b.textContent='Đang tải…';
  try{const r=await VC.xd.bak(pw?{pw}:{});if(!r)return;
    if(r.status===403){VC.toast('Chỉ tài khoản chủ tải được bản sao lưu');return}if(r.status===400){VC.toast('Mật khẩu file ít nhất 8 ký tự');return}if(!r.ok){VC.toast('Chưa có bản sao lưu');return}
    const n=(/filename="([^"]+)"/.exec(r.headers.get('content-disposition')||'')||[])[1]||'nvc-sao-luu.db',a=document.createElement('a');a.href=URL.createObjectURL(await r.blob());a.download=n;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000)}
  catch(x){VC.toast('Không tải được, thử lại')}finally{b.disabled=false;b.textContent='⬇️ Tải bản sao lưu mới nhất';if(pi)pi.value='';sT=0;setTimeout(stor,500)}});
// ---- Việc cần làm hôm nay: gom mọi việc chờ quản trị lên đầu Tổng quan, bấm là tới đúng chỗ
let tH='';
function todo(){const P=$('pDash');if(!P)return;const L=[],D=VC.drivers(),go=(t,h)=>`data-todo="${t}"${h?` data-h="${h}"`:''}`;
  const bad=VC.fvBad?VC.fvBad():0,pend=D.filter(d=>d.pend&&!d.del).length,fl=D.filter(d=>!d.del&&d.fvLock&&d.fvLock.st==='Chờ duyệt').length;
  const nop=D.reduce((n,d)=>n+(d.settle||[]).filter(x=>x.st==='Chờ xác nhận').length,0);
  if(nop)L.push(['💰',`${nop} khoản tài xế báo đã nộp, chờ xác nhận`,go('drv','payTop'),1]);
  if(pend)L.push(['📝',`${pend} hồ sơ tài xế chờ duyệt`,go('drv','regCard'),0]);
  if(bad)L.push(['⚠️',`${bad} ảnh ca khác ảnh chân dung cần xem`,go('drv','fvCa'),1]);
  if(fl)L.push(['🙂',`${fl} tài xế chờ duyệt xác thực khuôn mặt`,go('drv','fvAdm'),1]);
  VC.qk&&VC.qk.todo(L,go,D);
  if(SX){const x=SX.x,mm=SX.mm;
    if(x.chk&&!x.chk.ok)L.push(['❌','Bản sao lưu mới nhất bị hỏng',go('dash','storCard'),1]);
    if(x.offT&&!x.offT.ok)L.push(['☁️','Bản sao lưu ngoài VPS không khôi phục được',go('dash','storCard'),1]);
    if(x.off&&(!x.off.ok||Date.now()-x.off.last>2*864e5))L.push(['☁️','Sao lưu ra ngoài VPS chưa chạy',go('dash','storCard'),1]);
    if(x.cert&&x.cert.exp&&x.cert.days<14)L.push(['🔒',x.cert.days<0?'Chứng chỉ HTTPS đã hết hạn':`Chứng chỉ HTTPS còn ${x.cert.days} ngày`,go('dash','storCard'),1]);
    if(x.free!=null&&(x.free<2e9||x.free<x.total*0.1))L.push(['💽','Ổ đĩa máy chủ sắp đầy',go('dash','storCard'),1]);
    if(x.bakN&&(!x.dl||Date.now()-x.dl>7*864e5))L.push(['💾',x.dl?'Quá 7 ngày chưa tải bản sao lưu về máy':'Chưa tải bản sao lưu về máy lần nào',go('dash','storCard'),0]);
    if(mm&&mm.n>0)L.push(['📷',`${mm.n} ảnh chưa có trên máy chủ`,go('dash','storCard'),0])}
  tH=L.length?`<div class="card" id="todoCard"><b>📋 Việc cần làm hôm nay (${L.length})</b>${L.map(([i,t,a,r])=>`<button class="btn b2 sm" ${a} style="display:flex;width:100%;text-align:left;margin-top:6px;gap:8px${r?';border-color:#c92a2a;color:#c92a2a':''}"><span aria-hidden="true">${i}</span><span style="flex:1">${E(t)}</span><span aria-hidden="true">›</span></button>`).join('')}</div>`:'';
  put()}
function put(){const P=$('pDash');if(!P)return;const t=$('todoCard');if(t){if(t.outerHTML!==tH){if(tH)t.outerHTML=tH;else t.remove()}}else if(tH)P.insertAdjacentHTML('afterbegin',tH);
  const el=$('storCard');if(!el&&sH)P.insertAdjacentHTML('beforeend',sH)}
document.addEventListener('click',e=>{const b=e.target.closest('[data-todo]');if(!b)return;const t=b.dataset.todo,h=b.dataset.h,tb=document.querySelector(`#tabs [data-tab="${t}"]`);if(tb&&!tb.classList.contains('on'))tb.click();
  if(h){let n=0;const f=()=>{const el=$(h);if(el)el.scrollIntoView({behavior:'smooth',block:'start'});else if(n++<20)setTimeout(f,100)};setTimeout(f,60)}});
// Tổng quan vẽ lại thì gắn lại 2 thẻ ngay
try{const P=$('pDash');if(P)new MutationObserver(()=>{if((tH&&!$('todoCard'))||(sH&&!$('storCard')))put()}).observe(P,{childList:true})}catch(e){}
setInterval(todo,1e4);setTimeout(todo,1200);VC.todo=todo;
})();
