// NVC – tiện ích cho tài xế (driver.html): chọn app chỉ đường, tạm nghỉ 15/30/60 phút, nhắc đơn thu hộ lớn.
(function(){if(!window.VC||VC.tx)return;
const {fmt}=VC,A={g:'Google Maps',w:'Waze',a:'Apple Maps'},cur=()=>{const v=VC.load('vc_nav','g');return A[v]?v:'g'},e=encodeURIComponent;
function nav(a,p){const q=p&&isFinite(p[0])&&isFinite(p[1])?p[0]+','+p[1]:'',v=cur();
  if(v==='w')return 'https://waze.com/ul?'+(q?'ll='+q:'q='+e(a))+'&navigate=yes';
  if(v==='a')return 'https://maps.apple.com/?daddr='+(q||e(a))+'&dirflg=d';
  return 'https://www.google.com/maps/dir/?api=1&destination='+e(q||a)}
const navCard=()=>`<div class="card"><h2>App chỉ đường</h2><p class="mute" style="font-size:13px;margin:0 0 8px">Nút Chỉ đường mở app này. Đơn nhiều điểm luôn mở Google Maps.</p><select id="txNav" aria-label="App chỉ đường">${Object.entries(A).map(([k,n])=>`<option value="${k}"${k===cur()?' selected':''}>${n}</option>`).join('')}</select></div>`;
document.addEventListener('change',x=>{if(x.target.id!=='txNav')return;VC.save('vc_nav',x.target.value);VC.toast('Đã đổi sang '+A[cur()])});
const rest=()=>`<div class="card" id="txRest"><b>☕ Tạm nghỉ</b><p class="mute" style="font-size:13px;margin:2px 0 8px">Trong lúc nghỉ NVC không gửi đơn mới cho bạn.</p><div class="g3" style="grid-template-columns:repeat(3,1fr)">${[15,30,60].map(m=>`<button class="btn2" data-rest="${m}">${m} phút</button>`).join('')}</div></div>`;
// Thu hộ lớn: từ nửa mức tối đa mỗi đơn
const lim=()=>Math.max(5e5,(VC.EX.thuHo&&+VC.EX.thuHo.canhBao)||1e6),big=o=>!!o&&(o.cod||0)>=lim();
const cod=o=>big(o)?`<div class="note warn">⚠️ <b>Thu hộ lớn.</b> Mang đủ ${fmt(o.cod)} tiền mặt. Kiểm hàng kỹ trước khi ứng, gọi người nhận xác nhận họ sẽ lấy và trả tiền.</div>`:'';
const codOk=o=>!big(o)||confirm(`Đơn này cần ứng ${fmt(o.cod)} tiền mặt cho người gửi. Bạn mang đủ tiền không?`);
VC.tx={nav,navCard,rest,cod,codOk,big,lim};
})();
