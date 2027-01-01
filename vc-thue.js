// NVC – hai loại tài xế: xe chính chủ (NVC68 hưởng 20%) và thuê xe NVC68 (trả tiền thuê mỗi ngày, hưởng 100% sau VAT).
// Dùng chung cho app khách, tài xế, quản lý và máy chủ (server/nvc-server.js gọi gan() khi lưu đơn).
//   d.thue = {hd:[hợp đồng], th?: thời hạn muốn thuê lúc đăng ký, off?: 1 khi đã chuyển về xe chính chủ}
//   hợp đồng = {id, xe, tu, den: 'YYYY-MM-DD' (tính cả hai ngày), th: số tháng, gias: [{tu, gia}], nghi: {ngày: lý do miễn}, ket?: ngày kết thúc sớm}
//   d.tkn = {maBin, ten, soTk, chuTk}: tài khoản riêng nhận chuyển khoản của khách
//   o.thue = 1: chuyến của tài xế thuê xe · o.tkTx: tài khoản tài xế khách chuyển vào · o.pay = TX: tiền chuyển khoản tài xế cầm
(function(){
const W=typeof window!=='undefined'?window:null,VC=W&&W.VC;
const CK='Chuyển khoản',TX='Chuyển khoản cho tài xế',KY=[3,6,9,12],DAY=864e5;
// Giá thuê mặc định mỗi ngày; sửa ở tab Bảng giá (gia-cuoc.json › thueXe). 0 = chưa cho thuê
const GIA0={bike:55000,c4:400000,c5:500000,c7:600000,c16:1200000,c29:0,van:500000,t1:600000,t2:800000,tow:0};
const p2=n=>String(n).padStart(2,'0');
// Ngày lịch ↔ số ngày, không phụ thuộc múi giờ
const so=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s||'');if(!m)return NaN;const t=Date.UTC(+m[1],m[2]-1,+m[3]);return new Date(t).getUTCDate()===+m[3]?t/DAY:NaN};
const chu=n=>new Date(n*DAY).toISOString().slice(0,10),hien=s=>s?s.slice(8)+'/'+s.slice(5,7)+'/'+s.slice(0,4):'';
const nay=t=>{const d=new Date(t==null?Date.now():t);return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/DAY};
// Ngày cuối của hợp đồng th tháng bắt đầu từ tu: 01/01 + 3 tháng → 31/03
const denNgay=(tu,th)=>{const [y,m,d]=tu.split('-').map(Number),cuoi=new Date(Date.UTC(y,m+th,0)).getUTCDate();return chu(Date.UTC(y,m-1+th,d>cuoi?cuoi:d-1)/DAY)};
const la=d=>!!(d&&d.thue&&!d.thue.off),HD=d=>(d&&d.thue&&d.thue.hd)||[],cuoi=c=>so(c.ket||c.den);
const giaNgay=(c,n)=>{let g=0;for(const x of c.gias)if(so(x.tu)<=n)g=x.gia;return g};
// Tiền thuê của các ngày trong [a, b): mọi ngày trong hợp đồng, trừ ngày NVC68 miễn
function tien(d,a,b){let s=0;for(const c of HD(d)){const f=Math.max(a,so(c.tu)),z=Math.min(b,cuoi(c)+1);if(!(z>f))continue;
    c.gias.forEach((g,i)=>{const x=Math.max(f,i?so(g.tu):f),y=Math.min(z,i+1<c.gias.length?so(c.gias[i+1].tu):z);if(y>x)s+=(y-x)*g.gia});
    for(const k in c.nghi||{}){const n=so(k);if(n>=f&&n<z)s-=giaNgay(c,n)}}
  return s}
// Đã tính vào nợ tới lúc t: tiền thuê của ngày nào ghi nợ khi hết ngày đó
const no=(d,t)=>la(d)||HD(d).length?tien(d,-1e9,nay(t)):0;
// Tiền thuê của các ngày trong kỳ từ lúc t0 tới trước lúc t1, chỉ những ngày đã qua
const ky=(d,t0,t1,now)=>HD(d).length?tien(d,nay(t0),Math.min(isFinite(t1)?nay(t1):1e9,nay(now))):0;
// Hợp đồng lúc này: st 'chay' | 'sap' (chưa tới ngày) | 'het' | 'cho' (chưa ký); con = số ngày còn lại kể cả hôm nay
function tinh(d,now){if(!la(d))return null;const n=nay(now),L=HD(d),c=L.find(x=>so(x.tu)<=n&&cuoi(x)>=n),nx=L.find(x=>so(x.tu)>n&&cuoi(x)>=so(x.tu)),l=L[L.length-1];
  if(c){const con=cuoi(c)-n+1;return {st:'chay',c,con,nx,gia:giaNgay(c,n),nghi:(c.nghi||{})[chu(n)],sap:con<=7&&!nx}}
  return nx?{st:'sap',c:nx,gia:giaNgay(nx,so(nx.tu))}:l?{st:'het',c:l,gia:giaNgay(l,cuoi(l))}:{st:'cho'}}
const chan=(d,now)=>{const t=tinh(d,now);return !!t&&t.st!=='chay'}; // không còn hợp đồng: dừng nhận đơn mới
// Ký hợp đồng mới hoặc gia hạn. Trả về lỗi dạng chữ hoặc '' khi xong
function ky1(d,{xe,tu,th,gia},now){th=+th;gia=Math.round(+gia||0);if(!KY.includes(th))return 'Chọn thời hạn thuê 3, 6, 9 hoặc 12 tháng.';if(!(so(tu)>0))return 'Chọn ngày bắt đầu thuê.';if(gia<1000)return 'Nhập giá thuê mỗi ngày.';
  const L=HD(d),l=L[L.length-1];if(l&&so(tu)<=cuoi(l)&&cuoi(l)>=so(l.tu))return `Hợp đồng trước tới hết ngày ${hien(l.ket||l.den)}. Chọn ngày bắt đầu sau ngày này.`;
  const {off,th:q,...r}=d.thue||{};d.thue={...r,hd:[...L,{id:'H'+(L.length+1),xe:xe||d.veh,tu,den:denNgay(tu,th),th,gias:[{tu,gia}],nghi:{},kt:now||Date.now()}]};return ''}
// Đổi giá từ ngày tu (ngày đã qua giữ giá cũ)
function doiGia(c,gia,tu){gia=Math.round(+gia||0);if(gia<1000)return 'Nhập giá thuê mỗi ngày.';const n=Math.max(so(tu),so(c.tu)),k=chu(n);c.gias=c.gias.filter(x=>so(x.tu)<n).concat({tu:k,gia});return ''}
// ---- Tài khoản riêng của tài xế
const tkOk=k=>!!k&&/^\d{6}$/.test(k.maBin||'')&&/^\d{6,19}$/.test(k.soTk||'')&&typeof k.chuTk==='string'&&k.chuTk.trim().length>1;
const sach=k=>tkOk(k)?{maBin:k.maBin,ten:String(k.ten||'').replace(/[<>]/g,'').slice(0,40),soTk:k.soTk,chuTk:k.chuTk.replace(/[<>]/g,'').trim().toUpperCase().slice(0,60)}:null;
// ---- Ghi loại tài xế và tài khoản nhận tiền lên đơn. x: đơn sắp lưu, c: bản đang lưu, lay(id) → hồ sơ tài xế, ad: quản trị sửa
const NN='Người nhận trả',TM='Tiền mặt';
// o.hetCk = 1: khách chọn chuyển khoản nhưng tài xế chưa khai tài khoản → trả tiền mặt. Tiền của khách không vào tài khoản công ty.
function gan(x,c,lay,ad){const fq=!!(x.fd&&(x.fd.tq||x.fd.tr)),tra=()=>{if(x.pay===TX)x.pay=fq?NN:CK;if(x.hetCk){if(x.pay===TM)x.pay=CK;delete x.hetCk}delete x.tkTx};
  if(!x.dId){delete x.thue;tra();return x}
  if(c&&c.dId===x.dId){if(!c.hetCk)delete x.hetCk;if(c.thue)x.thue=c.thue;else delete x.thue;if(!ad&&x.pay!==c.pay&&(x.pay===TX||c.pay===TX))x.pay=c.pay;if(c.tkTx&&x.pay===TX)x.tkTx=c.tkTx;else if(c.hetCk&&x.pay===TM)x.hetCk=1;else tra();return x}
  const d=lay(x.dId)||{},s=x.s|0,ride=x.kind==='ride';if(la(d))x.thue=1;else delete x.thue;
  if(c&&c.pay===TX&&c.tkTx&&(c.ckBao||(s>=2&&!ride&&!fq))){x.pay=TX;x.tkTx=c.tkTx;return x} // khách đã trả tài xế trước: hai tài xế đưa lại cho nhau lúc giao hàng
  if(c&&c.hetCk&&s>=2&&!ride){x.pay=TM;x.hetCk=1;return x}
  tra();const k=sach(d.tkn);if((fq?x.pay===NN:x.pay===CK&&!x.fd)&&!x.pre&&!x.paid&&!x.ckBao&&!x.cancel&&s<4){if(k){x.pay=TX;x.tkTx=k}else if(!fq){x.pay=TM;x.hetCk=1}}
  return x}
const cho=o=>o.pay===CK&&!o.pre&&!o.paid&&!o.fd&&!o.dId&&!!o.manual&&!(o.s>0); // chờ tài xế nhận rồi mới hiện mã chuyển khoản
const API={CK,TX,KY,GIA0,so,chu,hien,nay,denNgay,la,HD,cuoi,giaNgay,tien,no,ky,tinh,chan,ky1,doiGia,tkOk,sach,gan,cho};
if(typeof module!=='undefined'&&module.exports){module.exports=API;return}
if(!VC||VC.thue)return;
VC.EX.thueXe={...GIA0};
const {esc,fmt,stage}=VC;
API.gia=v=>VC.EX.thueXe[v==='xm'?'bike':v]||0;
// Tài xế đang đăng nhập trên máy này
API.toi=()=>{const id=VC.load(VC.K.dsess,null);return id?VC.drivers().find(d=>d.id===id)||null:null};
API.luu=(o,c)=>{if(!(VC.srv&&VC.srv.on))gan(o,c,id=>(VC.load(VC.K.drivers,null)||[]).find(d=>d.id===id))}; // có máy chủ thì máy chủ ghi; đọc thẳng bộ nhớ để không tạo tài xế mẫu
// ---- App khách: ô chuyển khoản ở trang theo dõi đơn. X = {b: ngân hàng công ty, no: còn hỏi "Tôi đã chuyển", bao(id), toast}
API.qr=(o,s,qb,X)=>{const tx=o.pay===TX&&!!o.tkTx,w=cho(o),F=!!o.fd;
  if(o.hetCk&&o.pay===TM&&s!==-2&&!o.cashOk&&!o.cashIn){qb.classList.remove('hide');qb._k='';qb.innerHTML=`<h2>Trả tiền mặt ${fmt(VC.due(o))}</h2><p class="mute" id="qrTm" style="margin:0">Tài xế này chưa có tài khoản nhận tiền. Bạn trả tiền mặt cho tài xế.</p>`;return}
  if(s===-2||o.paid||(o.fd&&(o.fd.st==='cho'||o.fd.tr&&!o.fd.tm))||!(tx?!o.cashOk:o.pay===CK)){qb.classList.add('hide');return}
  qb.classList.remove('hide');const due=VC.due(o),R=o.kind==='ride';
  if(w){qb._k='';qb.innerHTML=`<h2>${CK} ${fmt(due)}</h2><p class="mute" id="qrCho" style="margin:0">Có tài xế nhận ${R?'chuyến':'đơn'} thì app hiện mã QR của tài xế. Chưa cần chuyển lúc này.</p>`;return}
  const b=tx?o.tkTx:X.b,k=o.id+'|'+s+(tx?'t':''),qd=qb.querySelector('#qrD'),mo=qd&&qb._k===k?qd.open:!!o.pre||s===4||(tx&&(R||F?s>=3:!!o.arr||s>=2));qb._k=k; // khách mở ra thì giữ nguyên
  const row=(a,v,c)=>`<div class="row"><span class="mute">${a}</span><span>${c?`<b>${esc(v)}</b> <button class="link" data-copy="${esc(v)}">Sao chép</button>`:v}</span></div>`;
  qb.innerHTML=`<details id="qrD"${mo?' open':''}><summary><h2>${CK} ${fmt(due)}</h2></summary>${o.pre&&(o.fd||s<1)?'<div class="note">'+(o.fd?'Quán chỉ làm món khi NVC đã nhận được tiền.':'NVC nhận được tiền rồi mới tìm tài xế cho đơn này.')+'</div>':''}
    <p class="mute" style="margin:0 0 8px">${tx?`Quét mã bằng app ngân hàng. Tiền chuyển thẳng cho <b>tài xế</b>. ${R?'Chuyển khi tới nơi.':F?o.fd.ch?'Chuyển khi nhận hàng.':'Chuyển khi nhận món.':'Chuyển khi tài xế tới lấy hàng.'}`:'Quét mã bằng app ngân hàng. Tiền chuyển vào tài khoản <b>công ty</b>, không chuyển cho tài xế.'}</p>
    <img src="${esc(VC.qrPay(b,due,o.id))}" alt="Mã QR chuyển khoản đơn ${esc(o.id)}" style="display:block;width:100%;max-width:280px;margin:0 auto 8px;border-radius:12px;background:#fff">
    ${row('Ngân hàng',esc(b.ten))}${row('Số tài khoản',b.soTk,1)}${row('Chủ tài khoản',`<span data-raw>${esc(b.chuTk)}</span>`)}${row('Số tiền',`<b>${fmt(due)}</b>`)}${row('Nội dung',o.id,1)}
    ${tx?'':`<p class="mute" style="margin:8px 0 0">Ghi đúng nội dung <b>${esc(o.id)}</b> để hệ thống khớp tiền với đơn.</p>`}${o.pre?'':'<p class="note" style="margin:8px 0 0">💵 Muốn trả tiền mặt thì đưa tài xế, tài xế xác nhận đã nhận là xong.</p>'}${o.ckBao?`<p class="note" style="margin:8px 0 0">${tx?'✓ Bạn đã báo chuyển khoản. Tài xế đang kiểm tra.':'✓ Bạn đã báo chuyển khoản. NVC đang đối chiếu với sao kê.'}</p>`:(tx?F?s>=3:s>=2||o.arr:X.no)?'<button class="btn2" id="ckB3" style="width:100%;margin-top:8px">Tôi đã chuyển</button>':''}</details>`;
  const z=qb.querySelector('#ckB3');if(z)z.onclick=()=>X.bao(o.id);
  qb.querySelectorAll('[data-copy]').forEach(x=>x.onclick=async()=>{try{await navigator.clipboard.writeText(x.dataset.copy);X.toast('Đã sao chép '+x.dataset.copy)}catch(e){X.toast(x.dataset.copy)}})};
VC.thue=API;
})();
