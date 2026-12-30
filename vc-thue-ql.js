// NVC – trang quản lý, tab Tài xế: tách tài xế xe chính chủ và tài xế thuê xe NVC68; ký, gia hạn, đổi giá, miễn ngày, kết thúc hợp đồng thuê.
// Cách tính nằm ở vc-thue.js. admin.html gọi init rồi dùng nut, loc, the, bam.
(function(){const VC=window.VC,T=VC&&VC.thue;if(!T||T.ql)return;const {esc,fmt,toast}=VC;let X={},kind='chu',mo=null; // mo: {id, k} bảng đang mở của một tài xế
const VN=v=>(VC.VEHN||{})[v]||v,$=i=>document.getElementById(i),hnay=()=>T.chu(T.nay()),loai=()=>kind,cua=d=>T.la(d)?'thue':'chu',loc=D=>D.filter(d=>cua(d)===kind);
const xeO=v=>Object.keys(T.GIA0).filter(k=>VN(k)!==k).map(k=>`<option value="${k}"${k===v?' selected':''}>${esc(VN(k))}</option>`).join(''),kyO=th=>T.KY.map(n=>`<option value="${n}"${n===+th?' selected':''}>${n} tháng</option>`).join('');
const nut=D=>{const n=k=>D.filter(d=>cua(d)===k).length;return `<div class="chips" id="dkL" role="group" aria-label="Loại tài xế" style="margin:12px 0">${[['chu','🚗 Xe chính chủ'],['thue','🔑 Thuê xe NVC68']].map(([k,t])=>`<button class="btn ${k===kind?'b1':'b2'}" style="flex:1;min-height:56px;font-size:17px" data-dk="${k}" aria-pressed="${k===kind}"><span>${t}</span> (${n(k)})</button>`).join('')}</div>`};
// Bốn ô của hợp đồng: biển số, ngày bắt đầu, thời hạn, giá mỗi ngày. p: chữ đầu của mã ô
const oHD=(p,d,tu)=>`<div class="grid" style="align-items:end;margin-top:8px"><div><label for="${p}v">Loại xe</label><select id="${p}v" data-hgia="${p}">${xeO(d.veh)}</select></div><div><label for="${p}b">Biển số xe NVC68</label><input id="${p}b" placeholder="59-X1 123.45" value="${esc(d.plate||'')}"></div>
   <div><label for="${p}t">Ngày bắt đầu thuê</label><input id="${p}t" type="date" value="${tu||hnay()}"></div><div><label for="${p}k">Thời hạn</label><select id="${p}k">${kyO(d.thue&&d.thue.th||3)}</select></div><div><label for="${p}g">Giá thuê mỗi ngày (đ)</label><input id="${p}g" inputmode="numeric" value="${T.gia(d.veh)||''}"></div></div><div class="err" id="${p}e" role="alert"></div>`;
const so=v=>+String(v).replace(/\D/g,'')||0;
// Đọc bốn ô và ký vào hồ sơ d; trả về lỗi hoặc ''
function kyO4(p,d,D){const v=$(p+'v').value,b=$(p+'b').value.trim().toUpperCase();if(!b)return 'Nhập biển số xe giao cho tài xế.';
  const K=D.filter(x=>x.id!==d.id&&!x.pend),lo=VC.vehAddErr(b,'cty',K);if(lo)return lo;const same=K.find(x=>!x.del&&VC.plateK(x.plate)===VC.plateK(b));if(same&&same.veh!==v)return `Xe ${b} đã đăng ký là ${VN(same.veh)}.`;
  const e=T.ky1(d,{xe:v,tu:$(p+'t').value,th:$(p+'k').value,gia:so($(p+'g').value)});if(e)return e;d.veh=v;d.plate=b;d.own={loai:'cty'};return ''}
const nk=(v,d,a,b,n)=>VC.audit(v,`${d.n} (${d.id})`,a||'',b||'',n),tomHD=c=>`${VN(c.xe)}, ${c.th} tháng, ${T.hien(c.tu)} – ${T.hien(c.den)}, ${fmt(c.gias[c.gias.length-1].gia)}/ngày`;
// ---- Hồ sơ đăng ký: loại tài xế, tài khoản nhận tiền, ô hợp đồng
const hoSo=d=>(d.tkn?`<div class="small">🏦 <span data-raw>${esc(d.tkn.ten)} · ${esc(d.tkn.soTk)} · ${esc(d.tkn.chuTk)}</span></div>`:'')+(T.la(d)?`<div class="note" style="margin-top:8px"><b>Hợp đồng thuê xe</b> · <span>muốn thuê ${d.thue.th} tháng</span>${oHD('hs_'+esc(d.id)+'_',d)}</div>`:'');
function duyet(d,D){if(!T.la(d)){kind='chu';return ''}const p='hs_'+d.id+'_',e=kyO4(p,d,D);if($(p+'e'))$(p+'e').textContent=e;if(!e){kind='thue';nk('Ký hợp đồng thuê xe',d,'',tomHD(T.HD(d)[0]))}return e}
// ---- Thêm tài xế thuê xe
const them=()=>`<div class="card" id="addDrv"><h2>Thêm tài xế thuê xe NVC68</h2><div class="grid" style="align-items:end;margin-top:8px"><div><label for="dn">Tên</label><input id="dn"></div><div><label for="dp">Số điện thoại</label><input id="dp" type="tel"></div></div>${oHD('ht_',{veh:'c4'})}<button class="btn b1" id="dadd" style="margin-top:8px">Thêm</button></div>`;
function luuMoi(){const n=$('dn').value.trim(),p=VC.normPh($('dp').value),D=VC.drivers(),er=t=>{$('ht_e').textContent=t};if(!n||!VC.validPh(p))return er('Nhập tên và số điện thoại đúng.');if(D.some(d=>d.ph===p))return er('Số này đã là tài xế.');
  const d={id:'D'+(Math.max(0,...D.map(d=>+d.id.slice(1)||0))+1),n,ph:p,on:false,lock:false},e=kyO4('ht_',d,D);if(e)return er(e);D.push(d);VC.saveDrivers(D);nk('Thêm tài xế thuê xe',d,'',tomHD(T.HD(d)[0]));toast('Đã thêm '+n);X.ve()}
// ---- Bảng nhập của từng việc
const NUT={gia:'Đổi giá',mien:'Miễn tiền 1 ngày',han:'Gia hạn',ket:'Kết thúc hợp đồng',chu:'Chuyển về xe chính chủ',ky:'Ký hợp đồng thuê xe'};
function bang(d){const k=mo.k,t=T.tinh(d),L=T.HD(d),l=L[L.length-1],ngay=(v,a,b)=>`<label for="hm_t">${v}</label><input id="hm_t" type="date" value="${a||hnay()}"${b?` min="${b}"`:''}>`,sau=T.chu(Math.max(T.nay(),l?T.cuoi(l)+1:0));
  return `<div class="note" id="hm" style="margin-top:8px"><b>${NUT[k]}</b>${k==='gia'?`<p class="small" style="margin:4px 0">Đang tính ${fmt(t.gia)} mỗi ngày. Các ngày đã qua giữ giá cũ.</p><label for="hm_g">Giá mới mỗi ngày (đ)</label><input id="hm_g" inputmode="numeric" value="${T.gia(t.c.xe)||t.gia}">${ngay('Áp dụng từ ngày',T.chu(T.nay()+1),hnay())}`
   :k==='mien'?`<p class="small" style="margin:4px 0">Ngày này tài xế không phải trả tiền thuê, ví dụ xe hỏng.</p>${ngay('Ngày miễn')}<label for="hm_w">Lý do (tài xế sẽ thấy)</label><input id="hm_w" maxlength="80">`
   :k==='ket'?`<p class="small" style="margin:4px 0">Tính tiền thuê tới hết ngày này. Sau đó tài xế không nhận đơn mới được.</p>${ngay('Ngày thuê cuối cùng')}`
   :k==='chu'?`<p class="small" style="margin:4px 0">Hợp đồng dừng sau hôm nay. Chuyến nhận từ bây giờ chia như xe chính chủ: NVC68 hưởng 20%.</p><label for="hm_v">Loại xe</label><select id="hm_v">${xeO(d.veh)}</select><label for="hm_b">Biển số xe của tài xế</label><input id="hm_b" placeholder="59-X1 123.45">`
   :oHD('hm_',{...d,plate:k==='ky'?'':d.plate,thue:{th:l?l.th:3}},sau)}<div class="err" id="hm_er" role="alert"></div><div class="chips" style="margin-top:8px"><button class="btn b1 sm" data-hdy="${esc(d.id)}">Lưu</button><button class="btn b2 sm" data-hdx="1">Đóng</button></div></div>`}
function luu(id){const D=VC.drivers(),d=D.find(x=>x.id===id),k=mo&&mo.k,v=i=>{const e=$('hm_'+i);return e?e.value:''},er=t=>{$('hm_er').textContent=t};if(!d||!k)return;const L=T.HD(d),c=(T.tinh(d)||{}).c||L[L.length-1];
  if(k==='gia'){const cu=T.tinh(d).gia,n=T.so(v('t'));if(!(n>=T.nay()))return er('Chọn từ hôm nay trở đi.');if(n>T.cuoi(c))return er('Ngày này đã hết hợp đồng.');const e=T.doiGia(c,so(v('g')),v('t'));if(e)return er(e);nk('Đổi giá thuê xe',d,fmt(cu),fmt(so(v('g'))),'Từ '+T.hien(v('t')))}
  else if(k==='mien'){const n=T.so(v('t')),h=L.find(x=>T.so(x.tu)<=n&&T.cuoi(x)>=n),w=v('w').trim();if(!h)return er('Ngày này không nằm trong hợp đồng.');if(w.length<2)return er('Ghi lý do miễn.');if((h.nghi||{})[v('t')])return er('Ngày này đã được miễn rồi.');h.nghi={...h.nghi,[v('t')]:w.replace(/[<>]/g,'')};nk('Miễn tiền thuê xe',d,fmt(T.giaNgay(h,n)),'0 đ',T.hien(v('t'))+': '+w)}
  else if(k==='ket'){const n=T.so(v('t'));if(!(n>=T.nay()-1))return er('Chọn từ hôm qua trở đi.');if(n>T.so(c.den))return er('Hợp đồng đã hết trước ngày này.');nk('Kết thúc hợp đồng thuê xe',d,T.hien(c.ket||c.den),T.hien(v('t')));d.thue.hd=L.filter(x=>T.so(x.tu)<=n);d.thue.hd.forEach(x=>{if(T.cuoi(x)>n)x.ket=v('t')})}
  else if(k==='chu'){const b=v('b').trim().toUpperCase(),n=T.nay();if(!b)return er('Nhập biển số xe của tài xế.');const e=VC.vehAddErr(b,'canhan',D.filter(x=>x.id!==id));if(e)return er(e);d.thue.hd=L.filter(x=>T.so(x.tu)<=n);d.thue.hd.forEach(x=>{if(T.cuoi(x)>n)x.ket=T.chu(n)});d.thue.off=1;d.veh=v('v');d.plate=b;d.own={loai:'canhan'};nk('Chuyển về xe chính chủ',d,'Thuê xe NVC68',b);kind='chu'}
  else{const e=kyO4('hm_',d,D);if(e)return er(e);nk(k==='han'?'Gia hạn hợp đồng thuê xe':'Ký hợp đồng thuê xe',d,'',tomHD(d.thue.hd[d.thue.hd.length-1]));kind='thue'}
  VC.saveDrivers(D);mo=null;toast('Đã lưu');X.ve()}
// ---- Thẻ hợp đồng, hiện ở mục Thuê xe NVC68
const ST={chay:['ok','Đang thuê'],sap:['wait','Chưa tới ngày'],het:['bad','Hết hợp đồng'],cho:['wait','Chưa ký hợp đồng']};
function the(D){if(kind==='chu'){const d=mo&&mo.k==='ky'&&D.find(x=>x.id===mo.id);return d?`<div class="card" id="hdL"><h2>🔑 <span data-raw>${esc(d.n)}</span></h2>${bang(d)}</div>`:''}
  const L=loc(D).map(d=>({d,t:T.tinh(d)})).sort((a,b)=>(a.t.st==='chay'?a.t.con:-1)-(b.t.st==='chay'?b.t.con:-1));
  return `<div class="card" id="hdL"><h2>🔑 Hợp đồng thuê xe (${L.length})</h2><p class="hint">Tài xế nhận 100% tiền khách trả sau VAT ${VC.EX.chiaTien.vatPhanTram}%. Tiền thuê tính mọi ngày trong hợp đồng, cộng vào nợ lúc 0h ngày hôm sau. Giá thuê cho hợp đồng mới sửa ở tab Bảng giá; hợp đồng đã ký giữ giá cũ tới khi bấm Đổi giá.</p>
   ${L.map(({d,t})=>{const c=t.c,m=c&&Object.keys(c.nghi||{}).length;return `<div class="tk" data-hd="${esc(d.id)}"><b data-raw>${esc(d.n)}</b> <span class="small">${esc(d.id)} · ${esc(VN(d.veh))} · ${esc(d.plate||'')}</span> <span class="pill ${ST[t.st][0]}">${ST[t.st][1]}</span>${t.sap?` <span class="pill wait">Còn ${t.con} ngày</span>`:''}
    ${c?`<div class="small"><b>${fmt(t.gia)}/ngày</b> · ${c.th} tháng · ${T.hien(c.tu)} – ${T.hien(c.ket||c.den)}${t.st==='chay'&&!t.sap?` · còn ${t.con} ngày`:''}</div><div class="small"><span>Tiền thuê đã tính: ${fmt(T.no(d))}</span>${m?` · <span>miễn ${m} ngày</span>`:''}</div>`:''}
    <div class="chips" style="margin-top:6px">${(t.st==='chay'||t.st==='sap'?['gia','mien','han','ket','chu']:c?['han','mien','chu']:['ky','chu']).map(k=>`<button class="btn b2 sm" data-hdm="${k}" data-id="${esc(d.id)}">${NUT[k]}</button>`).join('')}</div>${mo&&mo.id===d.id?bang(d):''}</div>`}).join('')||'<p class="small" style="margin:0">Chưa có tài xế nào thuê xe.</p>'}</div>`}
const nutKy=d=>T.la(d)?'':` <button class="btn b2 sm" data-hdm="ky" data-id="${esc(d.id)}">🔑 Cho thuê xe</button>`;
// Trả về true khi nút bấm thuộc phần này
function bam(b){const q=b.dataset;if(q.dk){kind=q.dk;mo=null;X.ve();$('dkL').scrollIntoView({block:'start'});return true}
  if(q.hdm){mo=mo&&mo.id===q.id&&mo.k===q.hdm?null:{id:q.id,k:q.hdm};X.ve();const h=$('hm');if(h){h.scrollIntoView({block:'center'});const f=h.querySelector('input,select');if(f)f.focus({preventScroll:true})}return true}
  if(q.hdx){mo=null;X.ve();return true}if(q.hdy){luu(q.hdy);return true}
  if(b.id==='dadd'&&kind==='thue'){luuMoi();return true}return false}
// Đổi loại xe thì điền giá trong Bảng giá
document.addEventListener('change',e=>{const p=e.target.dataset&&e.target.dataset.hgia;if(p)$(p+'g').value=T.gia(e.target.value)||''});
T.ql={init:x=>{X=x},loai,dat:d=>{kind=cua(d)},nut,loc,the,them,hoSo,duyet,bam,nutKy};
})();
