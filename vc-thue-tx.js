// NVC – app tài xế: hai loại tài xế (xe chính chủ / thuê xe NVC68), tài khoản riêng nhận chuyển khoản, thẻ hợp đồng thuê xe.
// Cách tính nằm ở vc-thue.js. Nạp ngay trước phần mã của driver.html.
(function(){const VC=window.VC,T=VC&&VC.thue;if(!T||T.tx)return;const {esc,fmt,when,money}=VC;let X={};
// Ngân hàng nhận được mã VietQR (cùng danh sách với phần chia tiền ở app khách, vc-tk.js)
const BK=[['970436','Vietcombank'],['970415','VietinBank'],['970418','BIDV'],['970405','Agribank'],['970422','MB Bank'],['970407','Techcombank'],['970416','ACB'],['970432','VPBank'],['970423','TPBank'],['970403','Sacombank'],['970441','VIB'],['970437','HDBank'],['970443','SHB']];
// Đơn chưa ai nhận: tài xế thuê xe thấy số tiền mình sẽ hưởng (100% sau VAT)
{const cu=VC.debtBlocked;VC.debtBlocked=d=>cu(d)||T.chan(d)} // hết hợp đồng thuê xe: chỗ nào chặn vì nợ cũng chặn
VC.earn=o=>{const d=!o.dId&&!o.thue&&T.toi();return money(d&&T.la(d)?{...o,thue:1}:o).inc};
const tuTK=d=>T.tkOk(d&&d.tkn),thang=n=>n+' tháng';
// ---- Ba ô tài khoản ngân hàng, dùng ở màn đăng ký và bảng đổi tài khoản
const o3=(k,ten)=>{k=k||{};return `<label for="tkB">Ngân hàng</label><select id="tkB"><option value="">Chọn ngân hàng</option>${BK.map(([v,t])=>`<option value="${v}"${v===k.maBin?' selected':''}>${t}</option>`).join('')}</select>
   <label for="tkS">Số tài khoản</label><input id="tkS" inputmode="numeric" autocomplete="off" maxlength="24" value="${esc(k.soTk||'')}">
   <label for="tkC">Tên chủ tài khoản</label><input id="tkC" autocomplete="off" maxlength="60" style="text-transform:uppercase" value="${esc(k.chuTk||ten||'')}">`};
const doc=r=>{const g=i=>r.querySelector(i).value,b=BK.find(x=>x[0]===g('#tkB'));return T.sach({maBin:g('#tkB'),ten:b?b[1]:'',soTk:g('#tkS').replace(/\D/g,''),chuTk:g('#tkC').trim()})};
const TKE='Chọn ngân hàng, nhập đúng số tài khoản và tên chủ tài khoản.';
function doiTk(d){X.sheet(`<h2>Tài khoản nhận tiền của khách</h2><p class="mute" style="margin:0">Khách chọn chuyển khoản thì tiền vào thẳng tài khoản này. Tài khoản phải đứng tên bạn.</p>${o3(d.tkn,d.n)}<div class="err" id="tkE" role="alert"></div><button class="btn1" id="tkY" style="width:100%;margin-top:10px">Lưu tài khoản</button><p class="mute" style="font-size:13px;margin:8px 0 0">Chuyến đang chạy giữ tài khoản cũ. Chuyến nhận sau dùng tài khoản mới.</p>`,r=>{
  r.querySelector('#tkY').onclick=()=>{const k=doc(r);if(!k){r.querySelector('#tkE').textContent=TKE;return}const A=VC.drivers(),z=A.find(y=>y.id===d.id);if(!z)return;z.tkn=k;VC.saveDrivers(A);X.closeSheet();VC.toast('Đã lưu tài khoản nhận tiền');X.app()}})}
const tkCard=d=>`<div class="card" id="tkCard"><h2>🏦 Tài khoản nhận tiền của khách</h2>${tuTK(d)?`<div class="row"><span class="mute">${esc(d.tkn.ten)}</span><span><b data-raw>${esc(d.tkn.soTk)}</b></span></div><div class="row"><span class="mute">Chủ tài khoản</span><span data-raw>${esc(d.tkn.chuTk)}</span></div>`:'<p class="mute" style="margin:0 0 8px">Chưa có tài khoản nên khách chỉ trả được tiền mặt cho bạn.</p>'}<button class="btn${tuTK(d)?2:1}" data-tkn="1" style="width:100%;margin-top:8px">${tuTK(d)?'Đổi tài khoản':'Thêm tài khoản'}</button></div>`;
// ---- Hợp đồng thuê xe
const VN=v=>VC.VEHN[v]||v;
function hdCard(d){const t=T.tinh(d);if(!t)return '';const c=t.c,vt=VC.EX.chiaTien.vatPhanTram;
  return `<div class="card" id="hdCard"><h2>🔑 Xe thuê của NVC68</h2>${!c?`<p class="mute" style="margin:0">NVC đang chuẩn bị hợp đồng ${d.thue.th?thang(d.thue.th):''}.</p>`:`<div class="row"><span class="mute">Xe</span><span>${esc(VN(c.xe))} · <span data-raw>${esc(d.plate)}</span></span></div>
   <div class="row"><span class="mute">Tiền thuê</span><span><b>${fmt(t.gia)}</b> <span>mỗi ngày</span></span></div><div class="row"><span class="mute">Hợp đồng ${thang(c.th)}</span><span>${T.hien(c.tu)} – ${T.hien(c.ket||c.den)}</span></div>
   ${t.st==='chay'?`<div class="row"><span class="mute">Còn lại</span><span>${t.con} ngày</span></div>`:''}${t.nghi?`<div class="note" style="margin-top:8px">Hôm nay NVC68 miễn tiền thuê: <span data-raw>${esc(t.nghi)}</span></div>`:''}${t.sap?`<div class="note warn" style="margin-top:8px">Hợp đồng sắp hết hạn. Gọi NVC để gia hạn.</div>`:''}
   <p class="mute" style="margin:8px 0 0;font-size:14px">Bạn nhận 100% tiền khách trả sau VAT ${vt}%, không trừ hoa hồng. Tiền thuê tính mọi ngày trong hợp đồng, cộng vào số nợ lúc 0h, trả trong ngày hôm sau.</p>`}</div>`}
// Màn chặn nhận đơn khi không còn hợp đồng
function chanCard(d){const t=T.tinh(d);if(!t||t.st==='chay')return '';
  return `<div class="card" id="hdChan" style="text-align:center"><h2>${t.st==='het'?'⛔ Hợp đồng thuê xe đã hết hạn':'⏳ Chưa tới ngày nhận xe'}</h2><p class="mute">${t.st==='het'?`Hợp đồng hết ngày ${T.hien(t.c.ket||t.c.den)}. Gọi NVC gia hạn rồi nhận đơn tiếp.`:t.st==='sap'?`Hợp đồng bắt đầu ngày ${T.hien(t.c.tu)}. Từ ngày này bạn nhận đơn được.`:'NVC đang làm hợp đồng thuê xe. Ký xong là bạn nhận đơn được.'}</p>${VC.EX.lienHe.hotline?`<a class="btn1" href="tel:${esc(VC.EX.lienHe.hotline.replace(/[^\d+]/g,''))}">Gọi tổng đài NVC</a>`:''}</div>`}
// Nhắc ở đầu tab Đơn mới
function nhac(d){const t=T.tinh(d);return (t&&t.sap?`<div class="note warn" id="hdSap" role="status" style="margin:0 0 12px">🔑 Hợp đồng thuê xe còn ${t.con} ngày. Gọi NVC để gia hạn.</div>`:'')+(tuTK(d)?'':`<div class="note" id="tkNhac" role="status" style="margin:0 0 12px">🏦 Thêm tài khoản để khách chuyển tiền thẳng cho bạn. <button class="btn2" data-tkn="1">Thêm tài khoản</button></div>`)}
// ---- Tiền của chuyến khách chuyển khoản cho tài xế
const tag=(o,d)=>o.pay===T.TX||(T.cho(o)&&tuTK(d))?'🏦 Khách chuyển khoản cho bạn '+fmt(VC.due(o)):T.cho(o)?'💵 Thu tiền mặt '+fmt(VC.due(o)):'🏦 Khách chuyển khoản cho NVC';
const box=(o,s)=>`<div class="cash in" data-txb="${esc(o.id)}"><span class="ci" aria-hidden="true">🏦</span><span><span class="cl">Khách chuyển khoản cho bạn</span><span class="ca">${fmt(VC.due(o))}</span><span class="cs">${o.ckBao?`Khách báo đã chuyển lúc ${esc(when(o.ckBao).slice(0,5))}. Mở app ngân hàng kiểm tra.`:'Khách trả tiền mặt cũng được, bạn giữ tiền.'}</span></span></div>${s>=1&&!o.ckBao?`<button class="btn2" data-tkqr="${esc(o.id)}" style="width:100%;margin-top:8px">Đưa mã QR cho khách quét</button>`:''}`;
function qrSheet(id){const o=VC.orders().find(x=>x.id===id);if(!o||!o.tkTx)return;const b=o.tkTx,a=VC.due(o);
  X.sheet(`<h2 style="text-align:center">Khách quét để trả ${fmt(a)}</h2><img src="${esc(VC.qrPay(b,a,o.id))}" alt="Mã QR chuyển khoản đơn ${esc(o.id)}" style="display:block;width:100%;max-width:320px;margin:8px auto;border-radius:12px;background:#fff"><p style="text-align:center;margin:0" data-raw>${esc(b.ten)} · ${esc(b.soTk)}<br>${esc(b.chuTk)}</p>`)}
function card(o,su){const x=money(o),W=o.wait&&o.wait.cash&&o.wait.fee||0,L=[['Tiền món',VC.traQuan(o)],[VC.isRide(o)?'Tiền chuyến':'Tiền cước',x.cash-W-(x.rf||0)-VC.traQuan(o)],['Phí chờ',W],['Cước chiều về hoàn hàng',x.rf||0]].filter(l=>l[1]>0);
  return `<div class="card cashq" id="cq_${esc(o.id)}" style="border:2px solid var(--ok)"><h2 style="text-align:center;margin:0 0 4px">🏦 Đã nhận đủ tiền?</h2>
   <p class="mute" style="text-align:center;margin:0">${VC.isTow(o)?'Đơn cứu hộ':VC.isRide(o)?'Chuyến':'Đơn'} ${esc(o.id)} · ${esc(o.rn||o.sn||'')}</p><div style="text-align:center;font-size:34px;font-weight:800;margin:8px 0" class="ok">${fmt(x.cash)}</div>
   ${L.length>1?L.map(l=>`<div class="row"><span class="mute">${l[0]}</span><span>${fmt(l[1])}</span></div>`).join(''):''}
   <p class="mute" style="font-size:13px;margin:6px 0 10px">Xem tiền đã vào tài khoản <b data-raw>${esc(o.tkTx?o.tkTx.soTk:'')}</b> hoặc khách đưa tiền mặt đủ rồi bấm <b>Đã nhận</b>.</p>
   <button class="btn1" data-cashok="${esc(o.id)}" style="width:100%">Đã nhận</button><button class="btn2" data-tkqr="${esc(o.id)}" style="width:100%;margin-top:8px">Đưa mã QR cho khách quét</button>${su||''}</div>`}
// ---- Màn đăng ký: chọn loại tài xế, xe thuê, thời hạn, tài khoản
const loai=()=>{const e=document.querySelector('[name=rloai]:checked');return e&&e.value==='thue'?'thue':'chu'};
const regTop=k=>`<fieldset id="rloai" style="border:0;padding:0;margin:14px 0 0"><legend style="font-weight:700;margin-bottom:6px;padding:0">Bạn chạy xe nào?</legend><style>.rlo{display:flex;gap:12px;align-items:flex-start;padding:12px;margin:0 0 8px;border:2px solid var(--line);border-radius:12px;cursor:pointer;color:inherit}.rlo:has(:checked){border-color:var(--brand,#0b5cad)}.rlo input{width:24px;height:24px;min-height:0;padding:0;flex:none;margin:0}.rlo span span{display:block;font-weight:400;font-size:14px;color:var(--mute)}</style>
   ${[['chu','Xe chính chủ','Xe của bạn. NVC68 hưởng 20% tiền khách trả.'],['thue','Thuê xe công ty NVC68','Trả tiền thuê xe mỗi ngày. Bạn nhận 100% tiền khách trả sau VAT.']].map(([v,a,b])=>`<label class="rlo"><input type="radio" name="rloai" value="${v}"${v===(k||'chu')?' checked':''}><span><b>${a}</b><span>${b}</span></span></label>`).join('')}</fieldset>`;
const regHan=th=>`<div id="rthue" class="hide"><div class="note" id="rgia" role="status" style="margin-top:10px"></div><label for="rth">Thời gian thuê</label><select id="rth">${T.KY.map(n=>`<option value="${n}"${n===+th?' selected':''}>${thang(n)}</option>`).join('')}</select></div>`;
const regTk=(k,n)=>`<div id="rtk"><label style="margin-top:14px">Tài khoản nhận tiền của khách</label><p class="mute" style="margin:0;font-size:14px">Khách chuyển khoản thẳng vào tài khoản này. Tài khoản phải đứng tên bạn.</p>${o3(k,n)}</div>`;
// Đổi loại tài xế: xe thuê không cần biển số, cà vẹt; chỉ hiện loại xe NVC68 cho thuê
function regVe(PL){const th=loai()==='thue',$=i=>document.getElementById(i),v=$('rveh');if(!v)return;
  [...v.options].forEach(o=>{o.hidden=o.disabled=th&&!T.gia(o.value)});if(v.selectedOptions[0]&&v.selectedOptions[0].disabled)v.value=([...v.options].find(o=>!o.disabled)||{}).value||'';
  $('rthue').classList.toggle('hide',!th);PL.forEach(e=>e&&e.classList.toggle('hide',th));const g=T.gia(v.value);$('rgia').innerHTML=g?`<span>Tiền thuê ${esc(VN(v.value))}</span>: <b>${fmt(g)}</b> <span>mỗi ngày</span>`:'NVC68 chưa có xe cho thuê.'}
document.addEventListener('click',e=>{const b=e.target.closest('[data-tkn],[data-tkqr]');if(!b||!X.sheet)return;if(b.dataset.tkqr){qrSheet(b.dataset.tkqr);return}const d=T.toi();if(d)doiTk(d)});
T.tx={init:x=>{X=x},tkCard,hdCard,chanCard,nhac,tag,box,card,loai,regTop,regHan,regTk,regVe,doc,TKE};
})();
