// NVC – tiện ích cho tài xế (driver.html): chọn app chỉ đường, tạm nghỉ 15/30/60 phút, nhắc đơn thu hộ lớn.
(function(){if(!window.VC||VC.tx)return;
const {fmt}=VC,A={g:'Google Maps',w:'Waze',a:'Apple Maps'},cur=()=>{const v=VC.load('vc_nav','g');return A[v]?v:'g'},e=encodeURIComponent;
function nav(a,p){const q=p&&isFinite(p[0])&&isFinite(p[1])?p[0]+','+p[1]:'',v=cur();
  if(v==='w')return 'https://waze.com/ul?'+(q?'ll='+q:'q='+e(a))+'&navigate=yes';
  if(v==='a')return 'https://maps.apple.com/?daddr='+(q||e(a))+'&dirflg=d';
  return 'https://www.google.com/maps/dir/?api=1&destination='+e(q||a)}
const navCard=()=>`<div class="card"><h2>App chỉ đường</h2><p class="mute" style="font-size:13px;margin:0 0 8px">Nút Chỉ đường mở app này. Đơn nhiều điểm luôn mở Google Maps.</p><select id="txNav" style="width:100%;min-height:48px;font:inherit;color:inherit;background:var(--card,#fff);border:1px solid var(--line);border-radius:12px;padding:0 12px" aria-label="App chỉ đường">${Object.entries(A).map(([k,n])=>`<option value="${k}"${k===cur()?' selected':''}>${n}</option>`).join('')}</select></div>`;
document.addEventListener('change',x=>{if(x.target.id!=='txNav')return;VC.save('vc_nav',x.target.value);VC.toast('Đã đổi sang '+A[cur()])});
const rest=()=>`<div class="card" id="txRest"><b>☕ Tạm nghỉ</b><p class="mute" style="font-size:13px;margin:2px 0 8px">Trong lúc nghỉ NVC không gửi đơn mới cho bạn.</p><div class="g3" style="grid-template-columns:repeat(3,1fr)">${[15,30,60].map(m=>`<button class="btn2" data-rest="${m}">${m} phút</button>`).join('')}</div></div>`;
// Thu hộ lớn: từ nửa mức tối đa mỗi đơn
const lim=()=>Math.max(5e5,(VC.EX.thuHo&&+VC.EX.thuHo.canhBao)||1e6),big=o=>!!o&&(o.cod||0)>=lim();
const cod=o=>big(o)?`<div class="note warn">⚠️ <b>Thu hộ lớn.</b> Mang đủ ${fmt(o.cod)} tiền mặt. Kiểm hàng kỹ trước khi ứng, gọi người nhận xác nhận họ sẽ lấy và trả tiền.</div>`:'';
const codOk=o=>!big(o)||confirm(`Đơn này cần ứng ${fmt(o.cod)} tiền mặt cho người gửi. Bạn mang đủ tiền không?`);
// ===== Sổ chi phí: xăng, sửa xe… → tiền còn lại thật mỗi tháng. Lưu trong hồ sơ tài xế (d.cost), khách không thấy =====
const CK=['Xăng, sạc điện','Sửa xe, thay nhớt','Gửi xe, cầu đường','Ăn uống','Điện thoại, 4G','Phạt','Khác'],ymd=t=>{const d=new Date(t),p=v=>String(v).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())};let cMk='';
function cost(d,mk,H){cMk=mk;const {esc}=VC,L=(d.cost||[]).filter(e=>String(e.d).slice(0,7)===mk).sort((a,b)=>a.d<b.d?1:-1),inc=VC.drvMonth(d.id,mk,H).inc,sum=L.reduce((s,e)=>s+e.a,0),G={};for(const e of L)G[e.k]=(G[e.k]||0)+e.a;const net=inc-sum;
  return `<div class="card" id="txCost" data-id="${esc(d.id)}"><h2 style="margin:0 0 4px">⛽ Sổ chi phí</h2><p class="mute" style="font-size:13px;margin:0 0 8px">Tháng ${mk.slice(5)}/${mk.slice(0,4)}. Ghi tiền xăng, sửa xe để biết còn lại bao nhiêu.</p>
   <div class="row"><span class="mute">Thu nhập</span><span>${fmt(inc)}</span></div><div class="row"><span class="mute">Chi phí</span><span>${sum?'−':''}${fmt(sum)}</span></div><div class="row"><b>Còn lại</b><b id="txNet" style="font-size:20px">${net<0?'−':''}${fmt(Math.abs(net))}</b></div>
   ${Object.entries(G).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div class="row" style="font-size:14px"><span class="mute">${esc(k)}</span><span>${fmt(v)}</span></div>`).join('')}
   <div style="display:grid;gap:8px;margin-top:10px"><div><label for="txK">Loại chi phí</label><select id="txK" style="width:100%;min-height:48px;font:inherit;color:inherit;background:var(--card,#fff);border:1px solid var(--line);border-radius:12px;padding:0 12px">${CK.map(k=>`<option>${k}</option>`).join('')}</select></div><div><label for="txA">Số tiền (đ)</label><input id="txA" inputmode="numeric" autocomplete="off" placeholder="50.000"></div><div><label for="txD">Ngày</label><input id="txD" type="date" value="${ymd(Date.now())}" max="${ymd(Date.now())}"></div><button class="btn1" id="txAdd">Ghi chi phí</button></div>
   ${L.length?`<details style="margin-top:10px"><summary>Đã ghi ${L.length} khoản</summary>${L.map(e=>`<div class="row" style="align-items:center"><span style="font-size:14px"><span>${esc(e.k)}</span> · <span>${esc(e.d.slice(8)+'/'+e.d.slice(5,7))}</span></span><span>${fmt(e.a)} <button class="btn2" data-txdel="${esc(e.id)}" aria-label="Xoá khoản ${esc(e.k)} ${fmt(e.a)}" style="width:44px;padding:0">×</button></span></div>`).join('')}</details>`:''}</div>`}
function costSet(f){const c=document.getElementById('txCost'),A=VC.drivers(),d=c&&A.find(x=>x.id===c.dataset.id);if(!d)return;d.cost=f(d.cost||[]).slice(-1000);VC.saveDrivers(A);const o=c.querySelector('details'),op=o&&o.open;c.outerHTML=cost(d,cMk,VC.ordersAll());const n=document.querySelector('#txCost details');if(n&&op)n.open=true}
document.addEventListener('click',x=>{const b=x.target.closest('#txAdd,[data-txdel]');if(!b)return;const g=i=>document.getElementById(i).value;
  if(b.dataset.txdel){if(confirm('Xoá khoản chi này?'))costSet(L=>L.filter(e=>e.id!==b.dataset.txdel));return}
  const a=+g('txA').replace(/\D/g,''),dt=g('txD'),k=g('txK');if(!a||a>1e8){VC.toast('Nhập số tiền từ 1 đến 100.000.000 đ');return}if(!/^\d{4}-\d{2}-\d{2}$/.test(dt)||dt>ymd(Date.now())){VC.toast('Chọn ngày hôm nay hoặc trước đó');return}
  costSet(L=>[...L,{id:Date.now().toString(36)+L.length,d:dt,k,a}]);VC.toast(dt.slice(0,7)===cMk?'Đã ghi chi phí':'Đã ghi vào tháng '+dt.slice(5,7)+'/'+dt.slice(0,4))});
VC.tx={cost,nav,navCard,rest,cod,codOk,big,lim};
})();
