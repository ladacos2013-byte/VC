// NVC – trang quản lý, tải sau khi mở trang. Tab Báo cáo: mục tiêu doanh thu tháng, tuổi nợ doanh nghiệp, khoá sổ tháng (chỉ chủ, cần máy chủ).
// Tab Điều phối: âm báo khi đơn chờ lâu, sổ giao ca. Chạy thử không có máy chủ thì mục tiêu và sổ giao ca nằm trong bộ nhớ trình duyệt.
(function(){const VC=window.VC;if(!VC||VC.so)return;
const {esc,fmt,toast,stage}=VC,$=id=>document.getElementById(id),D=864e5,SV=()=>!!(VC.srv&&VC.srv.on&&VC.srv.has('a')),mK=t=>VC.monthKey(t),mT=m=>m.slice(5)+'/'+m.slice(0,4),bad='color:light-dark(#b3261e,#ffb4ab);font-weight:600';
let X=null,at=0;const tabF=()=>(document.querySelector('#tabs button.on')||{dataset:{}}).dataset.tab;
const loc=()=>({lock:{},mt:{},ca:[],me:'Bạn',chu:true,...VC.load('vc_so',{})});
// Gọi máy chủ (hoặc bộ nhớ trình duyệt khi chạy thử). Trả về lỗi dạng chữ, '' khi xong
async function call(b={}){if(SV()){const r=await VC.srv.adm('so',b);if(r.ok){X=r;at=Date.now();return ''}return r.err==='chu'?'Chỉ tài khoản chủ làm được việc này':r.err==='why'?'Ghi lý do mở lại (từ 3 ký tự)':r.err==='chua'?'Tháng này chưa hết, chưa khoá được':'Chưa lưu được, thử lại'}
  const x=loc();if(b.op==='mt'){if(b.v)x.mt[b.m]=b.v;else delete x.mt[b.m]}else if(b.op==='ca')x.ca=[{id:Date.now().toString(36),t:Date.now(),u:x.me,s:b.s,x:b.x},...x.ca].slice(0,100);else if(b.op==='nhan'){const c=x.ca.find(c=>c.id===b.id);if(c)c.r={u:x.me,t:Date.now()}}
  if(b.op)VC.save('vc_so',{mt:x.mt,ca:x.ca});X=x;at=Date.now();return ''}
// ---- Mục tiêu tháng: doanh thu tới giờ, dự kiến cuối tháng theo mức trung bình mỗi ngày đã qua
function goalData(now=Date.now(),list,U){const d=new Date(now),a=new Date(d.getFullYear(),d.getMonth(),1).getTime(),b=new Date(d.getFullYear(),d.getMonth()+1,1).getTime(),rev=VC.profit(a,Math.min(b,now+1),list,U).rev,el=(now-a)/D,all=Math.round((b-a)/D);
  return {m:mK(now),rev,est:el>=3?Math.round(rev/el*all/1e4)*1e4:null,left:Math.max(1,Math.ceil((b-now)/D))}}
function goalCard(O,U){const g=goalData(Date.now(),O,U),t=+X.mt[g.m]||0,p=t?Math.min(100,Math.round(g.rev/t*100)):0,need=t>g.rev?Math.ceil((t-g.rev)/g.left/1e3)*1e3:0;
  return `<div class="card" id="soMt"><h2>🎯 Mục tiêu doanh thu tháng ${mT(g.m)}</h2><p class="hint">Doanh thu là cước của các đơn đã xong trong tháng, chưa trừ phần tài xế.</p>
   ${t?`<div style="height:10px;border-radius:5px;background:var(--line);overflow:hidden" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100" aria-label="Tiến độ doanh thu tháng"><div style="height:100%;width:${p}%;background:#2b8a3e"></div></div>
    <p style="margin:8px 0 0"><b>${fmt(g.rev)}</b> / ${fmt(t)} (${p}%)</p><p class="small" style="margin:4px 0 0">${need?`Còn ${g.left} ngày, cần thêm khoảng ${fmt(need)} mỗi ngày.`:'Đã đạt mục tiêu tháng này.'}</p>`:`<p style="margin:0"><b>${fmt(g.rev)}</b> từ đầu tháng. Chưa đặt mục tiêu.</p>`}
   ${g.est!=null?`<p class="small" style="margin:4px 0 0${t&&g.est<t?';'+bad:''}">Theo tốc độ này, cả tháng khoảng ${fmt(g.est)}.</p>`:''}
   ${X.chu?`<div style="display:flex;gap:8px;margin-top:10px;align-items:flex-end;flex-wrap:wrap"><div><label for="soMv">Mục tiêu tháng này (đ)</label><input id="soMv" inputmode="numeric" value="${t?t.toLocaleString('vi-VN'):''}" placeholder="Ví dụ: 500.000.000" style="max-width:220px"></div><button class="btn b1 sm" data-so="mt">Lưu mục tiêu</button></div>`:''}</div>`}
// ---- Tuổi nợ doanh nghiệp: hạn thanh toán là ngày 10 tháng sau
const BK=['Chưa tới hạn','Quá 1–30 ngày','Quá 31–60 ngày','Quá 61–90 ngày','Trên 90 ngày'];
function aging(now=Date.now(),list,U){const O=list||VC.ordersAll();return Object.values(U||VC.users()).filter(u=>u.biz&&u.biz.st==='ok').map(u=>{const b=[0,0,0,0,0];let old=0;
  for(const m of VC.bizMonths(u.ph,O)){if(!m.due||m.paid)continue;const d=Math.ceil((now-VC.bizDueAt(m.k))/D);b[d<=0?0:d<=30?1:d<=60?2:d<=90?3:4]+=m.v;old=Math.max(old,d)}return {u,b,old,s:b.reduce((x,y)=>x+y,0)}}).filter(r=>r.s>0).sort((x,y)=>y.old-x.old||y.s-x.s)}
function ageCard(O,U){const L=aging(Date.now(),O,U);if(!L.length)return '';const S=BK.map((_,i)=>L.reduce((s,r)=>s+r.b[i],0));
  return `<div class="card" id="soNo"><h2>⏳ Tuổi nợ doanh nghiệp</h2><p class="hint">Chỉ tính các tháng đã chốt mà chưa thu. Nợ càng lâu càng khó đòi: gọi dòng trên cùng trước.</p><div class="scroll" tabindex="0"><table class="tbl"><thead><tr><th>Doanh nghiệp</th>${BK.map(x=>`<th class="r">${x}</th>`).join('')}<th class="r">Tổng</th></tr></thead><tbody>
   ${L.map(r=>`<tr><td><b>${esc(r.u.biz.name)}</b><div class="small"><a href="tel:${esc(r.u.ph)}">${esc(VC.showPh(r.u.ph))}</a></div></td>${r.b.map((v,i)=>`<td class="r"${i>1&&v?` style="${bad}"`:''}>${v?fmt(v):'–'}</td>`).join('')}<td class="r"><b>${fmt(r.s)}</b></td></tr>`).join('')}
   <tr><td><b>Tổng</b></td>${S.map(v=>`<td class="r"><b>${v?fmt(v):'–'}</b></td>`).join('')}<td class="r"><b>${fmt(S.reduce((a,b)=>a+b,0))}</b></td></tr></tbody></table></div></div>`}
// ---- Khoá sổ: 6 tháng gần nhất đã hết
function lockCard(){if(!SV())return '';const M=[];for(let i=1;i<=6;i++){const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-i);M.push(mK(d.getTime()))}for(const k of Object.keys(X.lock))if(!M.includes(k))M.push(k);
  return `<div class="card" id="soKs"><h2>🔒 Khoá sổ tháng</h2><p class="hint">Đối chiếu xong thì khoá: không ai sửa tiền, đổi trạng thái hoặc xoá đơn đã xong của tháng đó. Vẫn thu nợ, bồi thường, đánh giá được. Chỉ chủ khoá và mở, mọi lần đều ghi nhật ký.</p>
   ${M.map(k=>{const l=X.lock[k],df=l&&l.now&&(l.now.n!==l.n||l.now.rev!==l.rev);return `<div style="display:flex;gap:10px;align-items:center;padding:8px 0;border-top:1px solid var(--line)"><b style="flex:0 0 68px">${mT(k)}</b><div style="flex:1;min-width:0">${l?`<span class="pill ok">Đã khoá</span> <span class="small">${esc(VC.day(l.t))} · ${esc(l.by)}</span><div class="small">${l.n} đơn · ${fmt(l.rev)}</div>${df?`<div class="small" style="${bad}">Hiện là ${l.now.n} đơn · ${fmt(l.now.rev)}, lệch so với lúc khoá. Thường do tài xế gửi đơn muộn vì mất mạng.</div>`:''}`:'<span class="small">Chưa khoá</span>'}</div>
    ${X.chu?l?`<button class="btn b2 sm" style="flex:none" data-so="mo" data-m="${k}">Mở lại</button>`:`<button class="btn b1 sm" style="flex:none" data-so="khoa" data-m="${k}">Khoá sổ</button>`:''}</div>`}).join('')}</div>`}
const draw=H=>{const el=$('soRep');if(!el)return;const O=H||VC.ordersAll(),U=VC.users();el.innerHTML=goalCard(O,U)+ageCard(O,U)+lockCard()};
async function rep(P,H){let el=$('soRep');if(!el){P.insertAdjacentHTML('beforeend','<div id="soRep" style="display:grid;gap:14px"></div>');el=$('soRep')}if(X)draw(H);if(!X||Date.now()-at>3e4){await call();if(X)draw()}}
// ---- Sổ giao ca
const cnt=(now=Date.now())=>{const O=VC.orders(),w=O.filter(o=>!o.cancel&&!o.dId&&o.manual&&stage(o)===0).length,r=O.filter(o=>!o.cancel&&o.dId&&stage(o)>=1&&stage(o)<4).length,h=O.filter(o=>!o.cancel&&o.at&&o.at>now&&o.at-now<12*36e5&&stage(o)<1).length,t=VC.tickets().filter(t=>t.st!=='Đã giải quyết').length,d=VC.drivers().filter(d=>d.on&&!d.lock).length;
  return `${w} đơn chờ tài xế · ${r} đơn đang chạy · ${h} đơn hẹn trong 12 giờ tới · ${t} khiếu nại chưa xong · ${d} tài xế đang bật nhận đơn`};
let txt='';
const caRow=c=>`<div style="padding:8px 0;border-top:1px solid var(--line)"><b>${esc(c.u)}</b> <span class="small">${esc(VC.when(c.t))}</span><div class="small">${esc(c.s)}</div>${c.x?`<div style="white-space:pre-wrap" data-raw>${esc(c.x)}</div>`:''}${c.r?`<div class="small">✓ <span data-raw>${esc(c.r.u)}</span> đã nhận ca lúc ${esc(VC.when(c.r.t))}</div>`:`<button class="btn b2 sm" data-so="nhan" data-id="${esc(c.id)}" style="margin-top:6px">Tôi nhận ca</button>`}</div>`;
const sOn=()=>!!VC.load('vc_dpsnd',false);
function disp(P){if(!X){if(Date.now()-at>1e4){at=Date.now();call().then(()=>{if(X&&tabF()==='disp'&&!P.contains(document.activeElement))disp(P)})}if(!X)return}
  if(!$('soSnd'))P.insertAdjacentHTML('afterbegin',`<div class="card" id="soSnd" style="padding:12px 16px"><label style="display:flex;gap:8px;margin:0;align-items:center"><input type="checkbox" id="soSd"${sOn()?' checked':''}> <span><b>Âm báo đơn chờ lâu</b> <span class="small">Kêu khi có đơn chờ tài xế từ ${VC.EX.dieuPhoi.choPhut} phút, nhắc lại mỗi 3 phút. Để mở trang này trên máy.</span></span></label></div>`);
  const h=`<h2>📋 Sổ giao ca</h2><p class="hint">Ghi việc còn dở cho người ca sau. Số đơn, khiếu nại lúc giao ca được ghi kèm tự động.</p><p class="small" style="margin:0 0 6px">${cnt()}</p><label for="soCx">Lời nhắn cho ca sau</label><textarea id="soCx" rows="3" maxlength="1000" placeholder="Ví dụ: đơn VC123456 khách dặn gọi lại lúc 14 giờ">${esc(txt)}</textarea><button class="btn b1 sm" data-so="ca" style="margin-top:8px">Giao ca</button>
   ${X.ca.slice(0,3).map(caRow).join('')}${X.ca.length>3?`<details><summary>Các ca trước</summary>${X.ca.slice(3,30).map(caRow).join('')}</details>`:''}`;
  let c=$('soCa');if(!c){P.insertAdjacentHTML('beforeend','<div class="card" id="soCa"></div>');c=$('soCa')}c.innerHTML=h;
  if(SV()&&!$('soDc'))P.insertAdjacentHTML('beforeend','<details class="card" id="soDc"><summary><b>📌 Ghi chú địa chỉ và báo đường của tài xế</b></summary><div id="soDcB"><p class="small">Đang tải…</p></div></details>');if($('soDc'))$('soDc').ontoggle=e=>{if(e.target.open)dc()}}
// Tài xế ghi địa chỉ khó tìm, báo đường ngập: xem và xoá nội dung sai
const RD={ngap:'Ngập',cam:'Cấm đường',ket:'Kẹt xe',tn:'Tai nạn'};
async function dc(){const [n,r]=await Promise.all([VC.srv.adm('dcghi',{}),VC.srv.adm('duong',{})]),B=$('soDcB');if(!B)return;const nm=Object.fromEntries(VC.drivers().map(d=>[d.id,d.n])),row=(k,id,a,x,by,t)=>`<div style="display:flex;gap:10px;align-items:center;padding:8px 0;border-top:1px solid var(--line)"><div style="flex:1;min-width:0"><b>${esc(a)}</b><div><span data-raw>${esc(x)}</span></div><div class="small"><span data-raw>${esc(nm[by]||by)}</span> · ${esc(VC.when(t))}</div></div><button class="btn b2 sm" style="flex:none" data-sdc="${k}" data-id="${esc(id)}">Xoá</button></div>`;
  B.innerHTML=!n.list||!r.list?'<p class="small">Chưa tải được, thử lại sau.</p>':(r.list.map(z=>row('r',z.id,RD[z.k]||z.k,z.x,z.by,z.t)).join('')+n.list.map(z=>row('n',z.id,z.a,z.x,z.by,z.t)).join('')||'<p class="small">Chưa có ghi chú nào.</p>')}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-sdc]');if(!b)return;b.disabled=true;const r=b.dataset.sdc==='n'?await VC.srv.adm('dcghi',{op:'del',nid:b.dataset.id}):await VC.srv.adm('duong',{op:'het',id:b.dataset.id});toast(r.ok?'Đã xoá':'Chưa xoá được, thử lại');dc()});
document.addEventListener('input',e=>{if(e.target.id==='soCx')txt=e.target.value});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-so]');if(!b)return;const op=b.dataset.so,m=b.dataset.m;let q={op,m},ok='';
  if(op==='mt'){const v=+$('soMv').value.replace(/\D/g,'');q={op,m:mK(Date.now()),v};ok=v?'Đã lưu mục tiêu':'Đã bỏ mục tiêu tháng này'}
  if(op==='khoa'){if(!confirm(`Khoá sổ tháng ${mT(m)}? Sau khi khoá, không sửa được tiền của các đơn đã xong trong tháng.`))return;ok='Đã khoá sổ tháng '+mT(m)}
  if(op==='mo'){const w=prompt(`Lý do mở lại sổ tháng ${mT(m)}:`,'');if(w==null)return;q.why=w;ok='Đã mở lại sổ tháng '+mT(m)}
  if(op==='ca'){q={op,x:txt.trim(),s:cnt()};ok='Đã giao ca'}if(op==='nhan'){q={op,id:b.dataset.id};ok='Đã nhận ca'}
  b.disabled=true;const er=await call(q);b.disabled=false;if(er){toast(er);return}if(op==='ca')txt='';toast(ok);if($('soRep'))draw();if(op==='ca'||op==='nhan')disp($('pDisp'))});
// ---- Âm báo đơn chờ lâu: kêu ngay khi có đơn mới vượt mốc, sau đó 3 phút một lần khi còn đơn chờ
let ac=null,seen=new Set(),last=0,tt='';
function beep(){try{ac=ac||new AudioContext();if(ac.state==='suspended')ac.resume();[0,.25,.5].forEach((d,i)=>{const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=i===1?660:880;g.gain.value=.12;o.connect(g);g.connect(ac.destination);o.start(ac.currentTime+d);o.stop(ac.currentTime+d+.18)})}catch(e){}}
function tick(now=Date.now()){const W=sOn()?VC.dispatchBoard(now).wait.filter(x=>x.m>=VC.EX.dieuPhoi.choPhut):[],nw=W.some(x=>!seen.has(x.o.id));if(tt&&!W.length){document.title=tt;tt=''}if(!W.length){seen=new Set();return 0}
  if(!tt)tt=document.title;document.title=`(${W.length}) đơn chờ lâu`;const go=nw||now-last>=18e4;seen=new Set(W.map(x=>x.o.id));if(go){last=now;VC.so.beeps++;beep()}return W.length}
setInterval(()=>{try{if(sessionStorage.getItem('vc_adm_ok'))tick()}catch(e){}},15e3);
document.addEventListener('change',e=>{if(e.target.id!=='soSd')return;VC.save('vc_dpsnd',e.target.checked);if(e.target.checked){beep();seen=new Set();last=0}tick();toast(e.target.checked?'Đã bật âm báo':'Đã tắt âm báo')});
VC.so={beeps:0,init(){if(!sessionStorage.getItem('vc_adm_ok'))return;const t=tabF();if(t==='disp')disp($('pDisp'));if(t==='rep'&&$('pRep').children.length)rep($('pRep'))},rep,disp,tick,aging,goalData,call,get x(){return X}};
})();
