// NVC – trang quản lý, tab Khuyến mãi (tải khi mở tab): tạo mã, lịch tự bật tự tắt (ngày bắt đầu, ngày hết hạn, thứ trong tuần), bật, tắt, xoá mã.
(function(){const VC=window.VC;if(!VC||VC.km)return;
const {esc,fmt,toast,promos,savePromos}=VC,$=id=>document.getElementById(id);
const pst=p=>{const w=p.on===false?'off':VC.promoWin(p),[c,t]={off:['bad','Đã tắt'],end:['bad','Đã hết hạn'],soon:['','Sắp chạy'],dow:['','Hôm nay nghỉ'],'':['ok','Đang chạy']}[w];return `<span class="pill ${c}">${t}</span>`};
function pro(){
  const P=promos(),O=VC.orders();
  $('pPro').innerHTML=`<div class="card"><h2>Tạo mã mới</h2><div class="grid" style="margin-top:8px">
    <div><label for="pc">Mã</label><input id="pc" style="text-transform:uppercase" placeholder="VD: TET2027"></div>
    <div><label for="pt">Loại</label><select id="pt"><option value="amt">Giảm số tiền</option><option value="pct">Giảm phần trăm</option></select></div>
    <div><label for="pv">Mức giảm (đ hoặc %)</label><input id="pv" type="number" min="0"></div><div><label for="pm">Giảm tối đa (đ, 0 = không giới hạn)</label><input id="pm" type="number" min="0" value="0"></div>
    <div><label for="pmin">Đơn tối thiểu (đ)</label><input id="pmin" type="number" min="0" value="0"></div>
    <div><label for="pvh">Áp dụng cho xe</label><select id="pvh"><option value="">Mọi loại xe</option><option value="bike">Chỉ xe máy</option><option value="truck">Xe van, xe tải</option></select></div>
    <div><label for="pper">Lượt mỗi khách (0 = không giới hạn)</label><input id="pper" type="number" min="0" value="0"></div><div><label for="pfr">Bắt đầu (bỏ trống = chạy ngay)</label><input id="pfr" type="date"></div><div><label for="pto">Hết hạn (bỏ trống = không hạn)</label><input id="pto" type="date"></div>
    <fieldset style="grid-column:1/-1;border:0;padding:0;margin:0"><legend class="small">Chỉ áp dụng vào (không chọn = mọi ngày)</legend><div class="chips">${[1,2,3,4,5,6,0].map(d=>`<label class="chip" style="display:inline-flex;gap:6px;align-items:center;margin:0"><input type="checkbox" data-pdow="${d}"> ${['Chủ nhật','Thứ 2','Thứ 3','Thứ 4','Thứ 5','Thứ 6','Thứ 7'][d]}</label>`).join('')}</div></fieldset>
    <div style="grid-column:1/-1"><label for="pd">Mô tả cho khách</label><input id="pd" placeholder="VD: Giảm 15% đơn xe tải dịp Tết"></div>
    <label style="display:flex;gap:8px;align-items:center;color:var(--ink)"><input type="checkbox" id="pf"> Chỉ đơn đầu tiên</label><label style="display:flex;gap:8px;align-items:center;color:var(--ink)"><input type="checkbox" id="ppush"> Gửi thông báo cho khách</label></div>
    <div class="err" id="pe2"></div><button class="btn b1" id="padd" style="margin-top:12px">Tạo mã</button></div>
   <div class="card"><div class="scroll" tabindex="0"><table class="tbl"><thead><tr><th>Mã</th><th>Điều kiện</th><th class="r">Đã dùng</th><th>Bật</th><th></th></tr></thead><tbody>
   ${P.map((p,i)=>`<tr><td><b>${esc(p.code)}</b><div class="small">${esc(p.d||'')}</div></td><td class="small">${p.t==='pct'?p.v+'%':fmt(p.v)}${p.max?' · tối đa '+fmt(p.max):''}${p.min?' · đơn từ '+fmt(p.min):''}${p.veh?' · '+(p.veh==='bike'?'xe máy':'xe van, tải'):''}${p.first?' · đơn đầu':''}${p.per?` · ${p.per} lượt/khách`:''}${p.from?' · từ '+esc(p.from):''}${p.to?' · hạn '+esc(p.to):''}${p.dow&&p.dow.length?`<div>chỉ ${p.dow.map(d=>VC.DOWN[d]).join(', ')}</div>`:''}<div>${pst(p)}</div></td>
    <td class="r">${O.filter(o=>o.promo===p.code&&!o.cancel).length}</td><td><input type="checkbox" data-pon="${i}"${p.on!==false?' checked':''} aria-label="Bật mã ${esc(p.code)}"></td><td><button class="btn b3 sm" data-pdel="${i}">Xoá</button></td></tr>`).join('')}</tbody></table></div></div>`;
}
$('pPro').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.id==='padd'){const c=$('pc').value.trim().toUpperCase(),v=+$('pv').value,P=promos();
    if(!/^[A-Z0-9]{3,15}$/.test(c)){$('pe2').textContent='Mã gồm 3–15 chữ cái không dấu hoặc số.';return}if(P.some(p=>p.code===c)){$('pe2').textContent='Mã đã tồn tại.';return}
    if(!(v>0)||($('pt').value==='pct'&&v>100)){$('pe2').textContent='Mức giảm chưa đúng.';return}
    if($('pfr').value&&$('pto').value&&$('pfr').value>$('pto').value){$('pe2').textContent='Ngày bắt đầu phải trước ngày hết hạn.';return}
    P.unshift({code:c,t:$('pt').value,v,max:+$('pm').value||0,min:+$('pmin').value||0,veh:$('pvh').value,per:+$('pper').value||0,to:$('pto').value,from:$('pfr').value,dow:[...document.querySelectorAll('[data-pdow]:checked')].map(x=>+x.dataset.pdow),first:$('pf').checked,push:$('ppush').checked,on:true,d:$('pd').value.trim()||`Giảm ${$('pt').value==='pct'?v+'%':fmt(v)}`});
    savePromos(P);VC.audit('Tạo mã khuyến mãi',c,'',P[0].d);toast('Đã tạo mã '+c);pro()}
  if(b.dataset.pdel){const P=promos();if(!confirm('Xoá mã '+P[+b.dataset.pdel].code+'?'))return;const X=P[+b.dataset.pdel],i=+b.dataset.pdel;VC.audit('Xoá mã khuyến mãi',X.code,X.d||'','Đã xoá');P.splice(i,1);savePromos(P);pro();VC.qk&&VC.qk.undo('Đã xoá mã '+X.code,null,()=>{const L=promos();if(L.some(y=>y.code===X.code))return;L.splice(i,0,X);savePromos(L);VC.audit('Hoàn tác xoá mã khuyến mãi',X.code,'Đã xoá','Khôi phục')})}});
$('pPro').addEventListener('change',e=>{const i=e.target.dataset.pon;if(i==null)return;const P=promos();P[+i].on=e.target.checked;savePromos(P);VC.audit(e.target.checked?'Bật mã khuyến mãi':'Tắt mã khuyến mãi',P[+i].code,e.target.checked?'Tắt':'Bật',e.target.checked?'Bật':'Tắt')});
VC.km={pro};
})();
