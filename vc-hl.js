// NVC – trang quản lý (khi chạy với máy chủ): thẻ "Sức khoẻ hệ thống" cho chủ ở đầu tab Bảo mật. Gom trên một màn hình:
// chứng chỉ HTTPS, sao lưu trên VPS / tải về máy / ngoài VPS / thử khôi phục, ổ đĩa, máy đang đăng nhập, mã 2 lớp, tài khoản lâu không dùng,
// lần khởi động lại gần nhất. Mỗi dòng xanh (ổn), vàng (nên xem), đỏ (cần sửa ngay).
(()=>{const VC=window.VC;if(!VC||!VC.sec)return;
const E=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),D=864e5;
const ago=t=>{if(!t)return 'chưa có';const m=Math.round((Date.now()-t)/6e4);return m<60?`${Math.max(1,m)} phút trước`:m<1440?`${Math.round(m/60)} giờ trước`:`${Math.round(m/1440)} ngày trước`};
const GB=b=>(Math.round(b/1e8)/10).toString().replace('.',',')+' GB';
const C3={ok:['🟢','light-dark(#237032,#7ee2a0)','Ổn'],warn:['🟡','light-dark(#8a4b00,#ffc66b)','Nên xem'],bad:['🔴','light-dark(#b3261e,#ffb4ab)','Cần sửa']}; // đủ tương phản ở cả chế độ sáng và tối
// Các dòng: [mức, tên, chi tiết, cách sửa]
function rows(x,C,L){const R=[],now=Date.now();
  if(x.cert&&x.cert.exp)R.push([x.cert.days<7?'bad':x.cert.days<14?'warn':'ok','Chứng chỉ HTTPS',x.cert.days<0?'đã hết hạn':`còn ${x.cert.days} ngày (${E(x.cert.host)})`,x.cert.days<14?'Trên VPS: certbot renew && systemctl reload nginx':'']);
  else R.push(['warn','Chứng chỉ HTTPS',x.cert&&x.cert.err?'chưa đọc được: '+E(x.cert.err):'chưa kiểm tra (máy chủ kiểm tra mỗi ngày)','']);
  R.push([!x.bakT||now-x.bakT>30*36e5?'bad':x.chk&&!x.chk.ok?'bad':'ok','Sao lưu trên VPS',`bản mới nhất ${ago(x.bakT)}${x.chk?x.chk.ok?', đọc được':', bị hỏng':''}`,!x.bakT||now-x.bakT>30*36e5?'Trên VPS: nvc sao-luu':'']);
  if(x.old&&x.old.ok&&x.old.drop&&x.old.drop.length)R.push(['bad','Dữ liệu so với bản sao lưu cũ',`đang chạy ít hơn ${E(x.old.name)}: ${x.old.drop.map(t=>`${({orders:'đơn',users:'khách',drivers:'tài xế'})[t]} ${x.old.live[t]}/${x.old.cnt[t]}`).join(', ')}`,'Vừa dọn dữ liệu cũ thì bỏ qua; nếu không, đừng xoá bản sao lưu nào, xem Nhật ký']);
  if(x.run&&x.run.ok&&now-x.run.t>35*D)R.push(['bad','Thử khôi phục (hằng tháng)',`lần cuối ${ago(x.run.t)}: <b>quá 35 ngày không chạy</b>, lịch tự chạy có thể đã mất`,'Trên VPS chạy: nvc sua-lich (cài lại lịch, thử ngay)']);
  else if(x.run)R.push([x.run.ok?'ok':'bad','Thử khôi phục (hằng tháng)',x.run.ok?`${ago(x.run.t)} dựng thử từ ${E(x.run.name)}: đăng nhập, tải dữ liệu, báo cáo đều được`:`${ago(x.run.t)} dựng thử từ ${E(x.run.name)}: <b>lỗi</b> ở ${x.run.steps.filter(z=>!z.ok).map(z=>E(z.n)).join(', ')}`,x.run.ok?'':'Trên VPS chạy: nvc thu-khoi-phuc để xem chi tiết']);
  if(x.old)R.push([x.old.ok?'ok':'bad','Bản sao lưu cũ (đã nén)',`${ago(x.old.t)} giải nén thử ${E(x.old.name)}: ${x.old.ok?'đọc được, '+E(x.old.msg):'<b>hỏng</b> ('+E(x.old.msg)+')'} · có ${x.old.of} bản nén`,x.old.ok?'':'Xem ổ đĩa VPS: df -h; các bản khác vẫn dùng được']);
  R.push([!x.dl||now-x.dl>7*D?'warn':'ok','Tải sao lưu về máy',`gần nhất ${ago(x.dl)}`,!x.dl||now-x.dl>7*D?'Tổng quan › Dung lượng máy chủ › Tải bản sao lưu':'']);
  if(x.off)R.push([!x.off.ok||now-x.off.last>2*D?'bad':'ok','Sao lưu ngoài VPS',x.off.ok?`gửi được ${ago(x.off.t)} (${E(x.off.to)})`:`lỗi ${ago(x.off.t)}: ${E(x.off.err)}`,!x.off.ok?'Trên VPS: bash /var/www/nvc/server/nvc-offsite.sh':'']);
  else R.push(['warn','Sao lưu ngoài VPS','chưa cài: VPS hỏng là mất cả bản sao lưu','Xem server/HUONG-DAN.md, mục "Sao lưu ra ngoài VPS"']);
  if(x.offT)R.push([!x.offT.ok||now-x.offT.t>35*D?'bad':'ok','Thử khôi phục bản ngoài VPS',`${ago(x.offT.t)}: ${E(x.offT.msg)}${now-x.offT.t>35*D?' · <b>quá 35 ngày không chạy</b>, lịch tự chạy có thể đã mất':''}`,!x.offT.ok?'Trên VPS: bash /var/www/nvc/server/nvc-offsite.sh thu':now-x.offT.t>35*D?'Trên VPS chạy: nvc sua-lich (cài lại lịch, thử ngay)':'']);
  else if(x.off)R.push(['warn','Thử khôi phục bản ngoài VPS','chưa thử lần nào (tự chạy ngày 1 hằng tháng)','Trên VPS: bash /var/www/nvc/server/nvc-offsite.sh thu']);
  if(x.free!=null&&x.total){const p=Math.round(x.free/x.total*100);R.push([x.free<2e9||p<10?'bad':p<20?'warn':'ok','Ổ đĩa',`còn trống ${GB(x.free)} (${p}%)`,p<20?'Nâng dung lượng VPS hoặc xoá bớt file không dùng':''])}
  {const MB=b=>b<1e6?Math.max(1,Math.round(b/1e3))+' KB':(Math.round(b/1e5)/10).toString().replace('.',',')+' MB',N={orders:'đơn',users:'khách',drivers:'tài xế',log:'nhật ký quản trị',med:'ảnh'};
   if(x.tb&&x.tb.length)R.push(['ok','Dung lượng theo bảng',x.tb.slice(0,6).map(t=>`${E(N[t.k]||t.k)} ${MB(t.b)} (${t.n.toLocaleString('vi-VN')})`).join(' · '),''])}
  if(x.upd!==undefined)R.push([!x.upd||now-x.upd>D?'bad':'ok','Cập nhật app tự động (nvc-update)',x.upd?`lần gần nhất ${ago(x.upd)}${now-x.upd>D?': <b>quá 1 ngày không cập nhật</b>':''}`:'chưa thấy lần nào (bản cài cũ chưa ghi giờ)',!x.upd||now-x.upd>D?'Trên VPS chạy: nvc-update, rồi nvc sua-lich':'']);
  if(x.updR&&!x.updR.ok)R.push(['bad','Bản mới bị lỗi, app đang giữ bản cũ',`bản ${E(x.updR.loi)}: ${E(x.updR.msg)} · đang chạy bản ${E(x.updR.ban)}`,'Khách không bị ảnh hưởng. Có bản sửa thì máy tự cập nhật; thử lại ngay: nvc cap-nhat']);
  R.push(['ok','Máy đang đăng nhập quản trị',`${L.length} máy${L.length?': '+[...new Set(L.map(s=>s.u))].map(E).join(', '):''}`,'']);
  const ST=C.staff||[],no2=ST.filter(a=>!a.totp);R.push([no2.length?'warn':'ok','Mã 2 lớp của nhân viên',ST.length?no2.length?`${no2.length}/${ST.length} chưa bật: ${no2.map(a=>E(a.u)).join(', ')}`:`cả ${ST.length} tài khoản đã bật`:'chưa có nhân viên',no2.length?'Tab Bảo mật › Bắt buộc mọi nhân viên dùng mã 2 lớp':'']);
  const old=ST.filter(a=>a.last&&now-a.last>30*D);R.push([old.length?'warn':'ok','Tài khoản lâu không dùng',old.length?old.map(a=>`${E(a.u)} (${Math.floor((now-a.last)/D)} ngày)`).join(', '):'không có tài khoản nào quá 30 ngày không đăng nhập',old.length?(C.stale?`Tự khoá sau ${C.stale} ngày, hoặc khoá ngay: nvc khoa-quan-tri <tên>`:'Bật tự khoá bên dưới, hoặc: nvc khoa-quan-tri <tên>'):'']);
  if(x.cerr){const c=x.cerr,od=c.old?`<br><span class="small" id="hlOld">Đã tự ẩn ${c.old} lỗi (${c.oldN} lần) chỉ gặp ở bản cũ, từ lúc có bản ${E(c.av)} chưa gặp lại.</span>`:'';R.push([c.n>=50?'bad':c.n?'warn':'ok','Lỗi trên máy người dùng',(c.n?`${c.n} lần, ${c.k} loại trong 24 giờ qua<ul id="hlErr" style="margin:4px 0 0;padding-left:18px">${c.top.map(y=>`<li><code>${E(y.m)}</code> · ${E(y.pg)}${y.src?` · ${E(y.src)}:${y.ln}`:''} · ${y.n} lần${y.v?` · bản ${E(y.v)}`:''}${y.ua&&y.ua.length?` · ${y.ua.map(E).join(', ')}`:''}${y.again?' · <b>lặp lại sau khi sửa</b>':''} <button class="btn b2 sm" data-cfix="${E(y.id)}">Đã sửa</button></li>`).join('')}</ul>`:'không có lỗi nào trong 24 giờ qua')+od,c.n?'Gửi các dòng lỗi này cho người làm app để sửa':''])}
  R.push([x.watch&&now-x.watch<D?'warn':'ok','Máy chủ',`chạy liên tục ${x.up!=null?ago(now-x.up).replace(' trước',''):'?'}${x.watch?` · tự khởi động lại ${ago(x.watch)}`:''}`,x.watch&&now-x.watch<D?'Xem lỗi trên VPS: journalctl -u nvc -n 100':'']);
  return R}
let last=null;
async function health(el,C,L){if(!C.noex||el.querySelector('#hlCard'))return; // chỉ chủ
  last=[el,C,L];
  el.insertAdjacentHTML('afterbegin','<div class="card" id="hlCard"><h2>🩺 Sức khoẻ hệ thống</h2><p class="hint">Đang kiểm tra…</p></div>');
  const x=await VC.srv.stor().catch(()=>null),c=el.querySelector('#hlCard');if(!c)return;if(!x||x.t==null){c.querySelector('.hint').textContent='Chưa đọc được thông tin máy chủ.';return}
  const R=rows(x,C,L),n={ok:0,warn:0,bad:0};for(const r of R)n[r[0]]++;
  c.innerHTML=`<h2>🩺 Sức khoẻ hệ thống</h2><p class="small" id="hlSum" style="margin:0 0 8px;font-weight:600;color:${n.bad?C3.bad[1]:n.warn?C3.warn[1]:C3.ok[1]}">${n.bad?`${n.bad} việc cần sửa ngay`:n.warn?`${n.warn} việc nên xem`:'Mọi thứ đều ổn'}</p>
   <div class="scroll" tabindex="0"><table class="tbl" id="hlT"><tbody>${R.map(([lv,k,v,fix])=>`<tr data-lv="${lv}"><td style="width:28px" title="${C3[lv][2]}"><span aria-label="${C3[lv][2]}">${C3[lv][0]}</span></td><td><b>${k}</b><div class="small">${v}</div>${fix?`<div class="small" style="color:${C3[lv][1]}">${E(fix)}</div>`:''}</td></tr>`).join('')}</tbody></table></div>${x.offPw&&x.bakN?'<button class="btn b2 sm" id="hlBak" style="margin-top:8px">⬇️ Tải bản sao lưu đã mã hoá</button><p class="small" style="margin:4px 0 0">Cùng mật khẩu với sao lưu ngoài VPS (NVC_OFFSITE_PW). Mở bằng: node server/nvc-giai-ma.js</p>':''}`}
// Tải bản sao lưu mới nhất, máy chủ mã hoá bằng mật khẩu sao lưu ngoài VPS (không phải gõ mật khẩu)
document.addEventListener('click',async e=>{const b=e.target.closest('#hlBak');if(!b)return;b.disabled=true;
  try{const r=await fetch(VC.srv.api+'bak',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({toks:{a:VC.srv.atok()},off:true})});if(!r.ok){VC.toast(r.status===403?'Chỉ tài khoản chủ tải được bản sao lưu':'Chưa tải được, thử lại');return}
    const n=(/filename="([^"]+)"/.exec(r.headers.get('content-disposition')||'')||[])[1]||'nvc-sao-luu.db.nvc',a=document.createElement('a');a.href=URL.createObjectURL(await r.blob());a.download=n;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1e3);VC.toast('Đã tải '+n)}
  catch(x){VC.toast('Chưa tải được, thử lại')}finally{b.disabled=false}});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-cfix]');if(!b)return;const r=await VC.srv.adm('cfix',{id:b.dataset.cfix});VC.toast(r.ok?'Đã ẩn lỗi này. Gặp lại thì sẽ hiện lại.':'Chưa lưu được, thử lại');if(r.ok&&last){const c=document.getElementById('hlCard');if(c)c.remove();health(...last)}});
const m0=VC.sec.more;VC.sec.more=(el,C,L)=>{if(m0)m0(el,C,L);health(el,C,L)};VC.sec.health=health;VC.sec.hlRows=rows;
})();
