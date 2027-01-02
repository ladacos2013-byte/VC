// NVC – app khách, các trang ít mở: doanh nghiệp, đặt hàng loạt, đơn định kỳ, hội viên, điểm của bạn, dữ liệu của bạn, trợ giúp, điều khoản, thẻ, đổi số, xoá tài khoản.
// index.html đưa sẵn các hằng qua VC.tkx và đặt hàm chờ cùng tên; tệp này tải xong thì thay bằng hàm thật.
// --- Doanh nghiệp
(function(){const X=VC.tkx,{esc,fmt,BIZST,pad,users,showPh,TH,normPh,validPh,vnd,codFee,when,tatOn,tatMsg,toast,settings,drivers,RETP,saveOrders,updUser,day,$,khoNo,rePg,tickets,CTY,save,K,saveTickets}=X;
function pgBiz(){const u=me(),b=u.biz,boss=!b||b.st!=='ok'?VC.bizOf(u.ph):null;
  const form=(v={})=>`<label for="bN">Tên công ty</label><input id="bN" value="${esc(v.name||'')}"><label for="bM">Mã số thuế</label><input id="bM" inputmode="numeric" value="${esc(v.mst||'')}">
   <label for="bA">Địa chỉ trên hoá đơn</label><input id="bA" value="${esc(v.addr||'')}"><label for="bE">Email nhận hoá đơn</label><input id="bE" type="email" value="${esc(v.email||u.email||'')}">
   <label for="bC">Người liên hệ</label><input id="bC" value="${esc(v.contact||u.n)}"><div class="err" id="bErr"></div><button class="btn1" data-p="bizsend" style="margin-top:12px">Gửi đăng ký</button>`;
  const now=Date.now(),mk=VC.mKey(now),mine=VC.orders().filter(o=>o.uid===u.ph&&o.pay==='Công nợ doanh nghiệp'&&!o.cancel&&VC.mKey(o.t)===mk);
  if(boss)return ['Tài khoản doanh nghiệp',`<div class="card"><h2>🏢 ${esc(boss.biz.name)}</h2><p class="mute" style="margin:0">Bạn là nhân viên được ${esc(boss.n)} thêm vào tài khoản doanh nghiệp. Chọn "Công nợ doanh nghiệp" khi thanh toán, phí giao cộng vào công nợ cuối tháng của công ty.</p>${bizLeft(u)<Infinity?`<div class="row" style="margin-top:8px"><span class="mute">Hạn mức còn lại tháng này</span><b>${fmt(bizLeft(u))}</b></div>`:''}
    <div class="row" style="margin-top:10px"><span class="mute">Đơn của bạn tháng này</span><b>${mine.length} đơn · ${fmt(mine.reduce((s,o)=>s+o.total,0))}</b></div></div>${bulkCard()}${lotsCard()}`];
  if(!b)return ['Tài khoản doanh nghiệp',`<div class="card"><h2>Dành cho shop và công ty</h2><ul class="mute" style="padding-left:20px;margin:0">
    <li>Hoá đơn VAT điện tử tự gửi sau mỗi đơn</li><li>Trả sau: gom phí giao cả tháng, thanh toán trước ngày 10 tháng sau</li><li>Nhiều nhân viên cùng đặt, chung một công nợ</li><li>Bảng kê chi tiết theo tháng</li></ul></div><div class="card">${form()}</div>`];
  if(b.st==='ok')setTimeout(()=>VC.need('vc-dn.js').then(()=>VC.dn.draw()).catch(()=>{}));const M=b.st==='ok'?VC.bizMonths(u.ph):[],cur=M.find(m=>m.k===mk),nx=new Date();nx.setMonth(nx.getMonth()+1);
  return ['Tài khoản doanh nghiệp',`<div class="card"><h2>${esc(b.name)} <span class="pill ${BIZST[b.st][1]}">${BIZST[b.st][0]}</span></h2>
   <div class="row"><span class="mute">Mã số thuế</span><span>${esc(b.mst)}</span></div><div class="row"><span class="mute">Địa chỉ</span><span>${esc(b.addr)}</span></div>
   <div class="row"><span class="mute">Email hoá đơn</span><span>${esc(b.email)}</span></div><div class="row"><span class="mute">Liên hệ</span><span>${esc(b.contact)}</span></div>
   ${b.st==='pending'?'<div class="note">NVC đang xét duyệt, thường trong 1 ngày làm việc.</div>':''}
   ${b.st==='no'?`<div class="note" style="color:var(--bad)">Lý do: ${esc(b.why||'Thông tin chưa khớp với mã số thuế')}. Sửa thông tin và gửi lại.</div>`:''}</div>
   ${b.st==='ok'?`${bizDueNote(u.ph)}<div class="card"><h2>Công nợ tháng ${new Date().getMonth()+1}</h2><div class="big">${fmt(cur?cur.v:0)}</div><p class="mute" style="margin:4px 0 0">${cur?cur.n:0} đơn trả sau của cả công ty · hạn thanh toán ngày 10/${pad(nx.getMonth()+1)}</p></div>
   ${bulkCard()}${lotsCard()}<div class="card"><h2>Nhân viên dùng chung (${(b.mem||[]).length})</h2><p class="mute" style="margin:0 0 8px">Nhân viên đăng nhập app NVC bằng số điện thoại dưới đây sẽ thấy "Công nợ doanh nghiệp" khi thanh toán.</p>
    ${(b.mem||[]).map(ph=>{const x=users()[ph],n=VC.orders().filter(o=>o.biz===u.ph&&o.uid===ph&&!o.cancel&&VC.mKey(o.t)===mk).length;return `<div class="opt"><span>${esc(x?x.n:'Chưa đăng ký app')}<small>${esc(showPh(ph))} · ${n} đơn tháng này</small></span><button class="btn2" data-bizrm="${esc(ph)}">Xoá</button></div>`}).join('')}
    <label for="bMem">Thêm số điện thoại nhân viên</label><div class="g2"><input id="bMem" inputmode="tel" placeholder="09xx xxx xxx"><button class="btn1" data-p="bizadd">Thêm</button></div><div class="err" id="bMErr"></div></div>
   <div id="dnBox"></div><div class="card"><h2>Bảng kê theo tháng</h2>${M.map(m=>`<div class="opt"><span>Tháng ${esc(m.k.slice(5))}/${esc(m.k.slice(0,4))}<small>${m.n} đơn · ${fmt(m.v)} · ${m.paid?'<b class="ok">Đã thanh toán</b>':m.due?'<b style="color:var(--bad)">Chưa thanh toán</b>':'Đang cộng dồn'}</small></span><span style="display:flex;gap:6px;flex-shrink:0"><button class="btn2" data-bizprint="${esc(m.k)}" aria-label="In bảng kê tháng ${esc(m.k.slice(5))}/${esc(m.k.slice(0,4))}">🖨️ In</button><button class="btn2" data-bizcsv="${esc(m.k)}">⬇️ CSV</button></span></div>`).join('')||'<p class="mute" style="margin:0">Chưa có đơn trả sau.</p>'}</div>`:''}
   ${b.st!=='ok'?`<div class="card"><h2>Sửa thông tin</h2>${form(b)}</div>`:''}
   <button class="btnx" data-p="bizdel">Huỷ tài khoản doanh nghiệp</button>`]}
// --- Đặt đơn hàng loạt (doanh nghiệp đã duyệt): tải file CSV (Excel lưu thành CSV), kiểm tra từng dòng, đặt tất cả một lần, tính vào công nợ
const BULK_COLS=['Điểm lấy hàng','Điểm giao','Người nhận','SĐT người nhận','Loại xe','Hàng hoá','Thu hộ (đ)','Ghi chú'],BULK_MAX=200;
let BULK=null;
function bulkCard(){return `<div class="card" id="bulk"><h2>📥 Đặt đơn hàng loạt</h2><p class="mute" style="margin:0 0 8px">Tải file mẫu, điền mỗi dòng một đơn (tối đa ${BULK_MAX} đơn), lưu thành CSV rồi chọn file. App kiểm tra từng dòng và tính cước trước khi đặt. Các đơn tính vào công nợ doanh nghiệp.</p>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn2" id="bulkTpl" style="margin:0">⬇️ Tải file mẫu</button><span style="display:flex"><input id="bulkF" class="sr" type="file" accept=".csv,text/csv"><label for="bulkF" class="btn2" style="flex:1;margin:0;display:flex;align-items:center;justify-content:center;cursor:pointer">📄 Chọn file CSV</label></span></div><div id="bulkPv">${BULK?bulkPv():''}</div></div>`}
// Đọc CSV: dấu phẩy hoặc chấm phẩy, có ngoặc kép, bỏ BOM và dòng trống
function csvRows(txt){txt=String(txt).replace(/^\ufeff/,'');const first=txt.split(/\r?\n/)[0]||'',sep=(first.match(/;/g)||[]).length>(first.match(/,/g)||[]).length?';':',',R=[];let row=[],f='',q=false;
  for(let i=0;i<txt.length;i++){const c=txt[i];if(q){if(c==='"'){if(txt[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
    else if(c==='"')q=true;else if(c===sep){row.push(f);f=''}else if(c==='\n'||c==='\r'){if(c==='\r'&&txt[i+1]==='\n')i++;row.push(f);f='';if(row.some(x=>x.trim()))R.push(row);row=[]}else f+=c}
  row.push(f);if(row.some(x=>x.trim()))R.push(row);return R}
const VEH_ALIAS={bike:'bike','xe máy':'bike','xe may':'bike',van:'van','xe van':'van',t1:'t1','xe tải 1 tấn':'t1','tải 1 tấn':'t1','1 tấn':'t1',t2:'t2','xe tải 2 tấn':'t2','tải 2 tấn':'t2','2 tấn':'t2'};
function bulkParse(txt){const rows=csvRows(txt);if(!rows.length)return {err:'File trống.'};const h=rows[0].map(x=>x.trim().toLowerCase());
  if(!h[0]||!/điểm lấy|diem lay|from/.test(h[0]))return {err:'Dòng đầu phải là tiêu đề cột như file mẫu (Điểm lấy hàng, Điểm giao, …).'};
  const L=rows.slice(1);if(L.length>BULK_MAX)return {err:`Tối đa ${BULK_MAX} đơn một lần, file có ${L.length} dòng.`};
  const q=codOk(),T=TH();
  return {rows:L.map((r,i)=>{let [from,to,rn,rp,vs,what,cods,note]=BULK_COLS.map((_,k)=>String(r[k]||'').trim());const E=[],K=VC.cuh&&VC.cuh.by(from),at=K&&VC.cuh.slot(K)||null,sr=VC.surOf(at||Date.now());if(K)from=K.a;
    if(!from)E.push('thiếu điểm lấy');if(!to)E.push('thiếu điểm giao');if(!rn)E.push('thiếu người nhận');
    const ph=normPh(rp);if(!validPh(ph))E.push('SĐT người nhận chưa đúng');
    const vid=VEH_ALIAS[vs.toLowerCase()]||(vs?'':'bike'),v=X.VEH.find(x=>x.id===vid);if(!v)E.push('loại xe chưa đúng (xe máy, xe van, xe tải 1 tấn, xe tải 2 tấn)');
    const cod=Math.round(+String(cods).replace(/[^\d]/g,'')||0);if(cod&&!q.ok)E.push(`thu hộ chỉ mở khi đã giao ${q.need} đơn`);if(cod>T.toiDa)E.push('thu hộ tối đa '+fmt(T.toiDa));
    let k=null,lines=[],total=0;const a=place(from),b=place(to),gm=[];if(from&&!a){E.push('chưa ghim vị trí điểm lấy');gm.push(from)}if(to&&!b){E.push('chưa ghim vị trí điểm giao');gm.push(to)}if(a&&b&&v){k=Math.max(1,Math.round(leg(a,b,v.id)*10)/10);const ship=vnd(v.base+kmCost(v,k));
      lines=[[`Cước ${v.n.toLowerCase()} (${String(k).replace('.',',')} km)`,ship]];const cf=cod&&!E.length?codFee(cod):0;if(cf)lines.push([`Phí thu hộ (${fmt(cod)})`,cf]);
      if(sr.pn)lines.push([`Phụ phí ban đêm (+${sr.pn}%)`,vnd(ship*sr.pn/100)]);if(sr.ph)lines.push([`Phụ phí ngày lễ, Tết (+${sr.ph}%)`,vnd(ship*sr.ph/100)]);total=lines.reduce((s,l)=>s+l[1],0)}
    return {n:i+2,from,to,rn,rp:ph,vid,v,what:what||'Hàng hoá',cod,note,km:k,lines,total,E,K,at,gm}})}}
const bGm=()=>[...new Set(((BULK&&BULK.rows)||[]).flatMap(r=>r.gm))];
// Ghim lần lượt từng địa chỉ chưa có vị trí, mỗi lần xong thì tính lại cả file
const bGhim=()=>{const a=bGm()[0];if(a&&VC.gv)VC.gv.ask(a,()=>{const {f,tx}=BULK;BULK=Object.assign(bulkParse(tx),{f,tx});bVe();bGhim()})};
// Bật tính theo đường thật: hỏi km của cả file một lần rồi tính lại, chưa xong thì chưa cho đặt
function bVe(){const e=$('bulkPv');if(!e)return;const {f,tx}=BULK;if(BULK.rows&&VC.dg&&VC.dg.doi(()=>{if(BULK&&BULK.tx===tx){BULK=Object.assign(bulkParse(tx),{f,tx});VC.dg.doi(()=>{});if($('bulkPv'))$('bulkPv').innerHTML=bulkPv()}}))e.innerHTML='<p class="mute" role="status">Đang tính đường…</p>';else e.innerHTML=bulkPv()}
function bulkPv(){const B=BULK;if(B.err)return `<div class="err" style="margin-top:8px">${esc(B.err)}</div>`;const okR=B.rows.filter(r=>!r.E.length),bad=B.rows.length-okR.length,sum=okR.reduce((s,r)=>s+r.total,0);
  return `<p style="margin:10px 0 6px" role="status"><b>${okR.length}/${B.rows.length} dòng hợp lệ</b>${bad?` · <span style="color:var(--bad)">${bad} dòng lỗi (sửa trong file rồi chọn lại, hoặc đặt trước các dòng hợp lệ)</span>`:''} · Tổng cước <b>${fmt(sum)}</b></p>${(n=>n?`<button class="btn2" id="bulkGm" style="width:100%;margin-bottom:8px">📍 <span>Ghim ${n} địa chỉ chưa có vị trí</span></button>`:'')(bGm().length)}
   <div style="max-height:320px;overflow:auto;border:1px solid var(--line);border-radius:10px">${B.rows.map(r=>`<div class="opt" style="padding:8px 10px;${r.E.length?'background:light-dark(#fdecea,#3a1414)':''}"><span style="flex:1;min-width:0">Dòng ${r.n}: ${esc(r.from||'?')} → ${esc(r.to||'?')}<small>${esc(r.rn||'')}${r.v?' · '+esc(r.v.n):''}${r.km?' · '+String(r.km).replace('.',',')+' km':''}${r.cod?' · thu hộ '+fmt(r.cod):''}${r.at?` · <span>Lấy lúc ${esc(when(r.at))}</span>`:''}${r.E.length?` · <b style="color:var(--bad)">${esc(r.E.join('; '))}</b>`:''}</small></span><b style="white-space:nowrap;flex-shrink:0">${r.E.length?'✗':fmt(r.total)}</b></div>`).join('')}</div>
   ${okR.length?`<button class="btn1" id="bulkGo" style="width:100%;margin-top:10px">Đặt ${okR.length} đơn · ${fmt(sum)} vào công nợ</button>`:''}`}
function bulkPlace(){for(const k of ['goods','bulk'])if(tatOn()[k]){tatMsg(k);return 0}const u=me();if(!u||!BULK||!BULK.rows)return 0;if(u.lock){toast('Tài khoản đang bị tạm khoá. Liên hệ hỗ trợ NVC.');return 0}const own=VC.bizOf(u.ph);if(!own){toast('Chỉ tài khoản doanh nghiệp đã duyệt mới đặt hàng loạt');return 0}
  if(VC.bizLock(own.ph)){toast('Công nợ doanh nghiệp đang quá hạn nên chưa đặt hàng loạt được. Thanh toán ở Tài khoản › Doanh nghiệp rồi đặt lại.',5000);return 0}const sum=BULK.rows.filter(r=>!r.E.length).reduce((s,r)=>s+r.total,0);if(sum>bizLeft(u)){toast(`Hạn mức công nợ tháng này của bạn còn ${fmt(bizLeft(u))}.`,4000);return 0}const lot='LO'+Date.now().toString(36).toUpperCase().slice(-6);
  const S=settings(),manual=!S.sim,dv=drivers().filter(d=>!d.lock),A=VC.orders(),ids=new Set(A.map(o=>o.id)),now=Date.now(),made=[];let n=0;
  for(const r of BULK.rows.filter(r=>!r.E.length)){let id;do{id='VC'+String(now+n++).slice(-6)}while(ids.has(id));ids.add(id);
    const pick=dv.find(d=>VC.canTake(d,{vid:r.vid}))||dv[0]||{n:'Minh',plate:'59-X1 234.56',ph:'0901000001',id:'D1'},a=place(r.from),b=place(r.to),cf=(r.lines.find(l=>/^Phí thu hộ/.test(l[0]))||[0,0])[1];
    const o={id,t:now,at:r.at,uid:u.ph,sn:r.K&&r.K.cn||u.n,sp:r.K&&r.K.cp||u.ph,...(r.K?{kid:r.K.id}:{}),from:r.from,to:r.to,drops:[r.to],rcv:[{n:r.rn,p:r.rp}],otp:[String(1000+Math.floor(Math.random()*9000))],pics:[],val:0,ins:false,what:r.what,
      vid:r.vid,veh:r.v.n,km:r.km,lines:r.lines,sub:r.total,disc:0,promo:'',off:0,memD:0,biz:own.ph,total:r.total,retFee:vnd(r.lines[0][1]*RETP()/100),cod:cf?r.cod:0,codFee:cf,codDrv:vnd(cf*TH().taiXeHuongPhanTram/100),note:r.note,pay:'Công nợ doanh nghiệp',
      pool:'',bv:'',geo:{a:[a.lat,a.lng],b:[b.lat,b.lng]},gp:[[a.lat,a.lng],[b.lat,b.lng]],gk:1,gx:1,eta:(r.at||now)+Math.ceil(((r.v.eta||10)+VC.phutDi(r.km,r.v.id==='bike',0,2.4)+10)*1.2/5)*5*60000,manual,want:'',wantN:'',pickFee:0,s:0,ts:[now],drv:manual?null:[pick.n,pick.plate,pick.ph,pick.id],chat:[],bulk:now,lot};
    made.push(o)}
  saveOrders([...made.reverse(),...A]);updUser(u.ph,x=>{x.lots=[{id:lot,t:now,n:made.length,f:BULK.f||''},...(x.lots||[])].slice(0,50)});X.orders=VC.orders();BULK=null;return made.length}
// Nhắc hạn công nợ trên trang doanh nghiệp: sắp đến hạn hoặc đã quá hạn (quá hạn thì tạm dừng đặt trả sau)
function bizDueNote(owner){const D=VC.bizDue(owner),mm=k=>k.slice(5)+'/'+k.slice(0,4);
  if(D.over.length)return `<div class="card" id="bizDue" role="alert" style="border:2px solid var(--bad)"><b style="color:var(--bad)">⚠️ Công nợ quá hạn ${fmt(D.overAmt)}</b><p class="mute" style="margin:4px 0 0">Tháng ${D.over.map(m=>mm(m.k)).join(', ')} chưa thanh toán (hạn ngày ${day(D.over[0].at)}). Đặt trả sau và đặt hàng loạt tạm dừng tới khi NVC nhận được tiền.</p></div>`;
  if(D.soon.length)return `<div class="card" id="bizDue" role="status" style="border:2px solid #d97706"><b>⏰ Sắp đến hạn thanh toán ${fmt(D.soon.reduce((s,m)=>s+m.v,0))}</b><p class="mute" style="margin:4px 0 0">Công nợ tháng ${D.soon.map(m=>mm(m.k)).join(', ')} hạn ngày ${day(D.soon[0].at)}.</p></div>`;return ''}
// Các lô đơn hàng loạt: tiến độ, tải file kết quả, gửi link theo dõi cho người nhận
function lotsCard(){const u=me(),L=(u&&u.lots)||[];if(!L.length)return '';
  return `<div class="card" id="lots"><h2>📦 Lô đã đặt (${L.length})</h2>${L.slice(0,10).map(l=>{const S=VC.lotStats(l.id,VC.orders()),pc=S.n?Math.round((S.done+S.fail+S.cx)/S.n*100):0;
    return `<div style="padding:10px 0;border-bottom:1px solid var(--line)" data-lot="${esc(l.id)}"><div class="row" style="align-items:center"><b>Lô ${esc(l.id)}</b><span class="mute" style="font-size:13px">${esc(when(l.t))}</span></div>
     <div class="mute" style="font-size:13px">${S.n} đơn${l.f?' · '+esc(l.f):''}</div>
     <div role="progressbar" aria-label="Tiến độ lô ${esc(l.id)}" aria-valuenow="${pc}" aria-valuemin="0" aria-valuemax="100" style="height:8px;border-radius:4px;background:var(--line);margin:6px 0;overflow:hidden"><i style="display:block;height:100%;width:${pc}%;background:var(--ok)"></i></div>
     <div style="font-size:13px">✅ Đã giao ${S.done} · 🚚 Đang giao ${S.run} · ⏳ Chờ tài xế ${S.wait}${S.fail?` · <b style="color:var(--bad)">✗ Không nhận ${S.fail}</b>`:''}${S.cx?` · Đã huỷ ${S.cx}`:''}</div>
     <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px"><button class="btn2" style="margin:0" data-lotcsv="${esc(l.id)}">⬇️ File kết quả</button><button class="btn2" style="margin:0" data-lotshare="${esc(l.id)}">🔗 Link người nhận</button></div><button class="btn2" style="margin:8px 0 0;width:100%" data-lotlbl="${esc(l.id)}">🏷️ In nhãn cả lô</button><button class="btn2" style="margin:8px 0 0;width:100%" data-lotqr="${esc(l.id)}">Mã bàn giao cho tài xế</button></div>`}).join('')}</div>`}
$('vSub').addEventListener('click',e=>{const t=e.target.closest('[data-lotcsv],[data-lotshare],[data-lotlbl],[data-lotqr]');if(!t)return;if(t.dataset.lotqr){khoLd().then(()=>VC.cuh.qr('LOT',t.dataset.lotqr),khoNo);return}const id=t.dataset.lotcsv||t.dataset.lotshare||t.dataset.lotlbl;
  if(t.dataset.lotlbl){const L=VC.lotStats(id,VC.orders()).O.filter(o=>!o.cancel&&VC.stage(o)<4);if(!L.length){toast('Lô không còn đơn nào cần in nhãn');return}VC.printDoc('labelHtml',L);return}
  if(t.dataset.lotcsv){dlFile(`lo-${id}.csv`,VC.lotCsv(id,VC.orders()),'text/csv;charset=utf-8');toast('Đã tải file kết quả lô '+id);return}
  const S=VC.lotStats(id,VC.orders()),txt=S.O.filter(o=>!o.cancel).map(o=>`${o.rcv?.[0]?.n||''} (${showPh(o.rcv?.[0]?.p||'')}): ${VC.trackLink(o,0)} · mã nhận hàng ${o.otp?.[0]||''}`).join('\n');
  sheet(`<h2>Link theo dõi lô ${esc(id)}</h2><p class="mute">Mỗi dòng là một người nhận: link theo dõi đơn và mã nhận hàng. Sao chép rồi gửi qua Zalo, SMS hoặc email.</p><textarea id="lotTxt" readonly rows="8" style="width:100%;font-size:13px">${esc(txt)}</textarea><button class="btn1" id="lotCp" style="width:100%;margin-top:8px">Sao chép tất cả</button>`,r=>{
    r.querySelector('#lotCp').onclick=async()=>{try{await navigator.clipboard.writeText(txt);toast('Đã sao chép '+S.O.length+' link')}catch(e){r.querySelector('#lotTxt').select();toast('Chọn sẵn rồi, bấm giữ để sao chép')}}})});
// --- Đơn định kỳ: đặt một lần, lặp lại hằng ngày, theo thứ hoặc hằng tháng; app tự tạo đơn trước giờ lấy hàng và báo khách
function recurPays(tpl){const u=me(),one=(tpl.drops||[]).length===1,b=u&&VC.bizOf(u.ph);return ['Tiền mặt',...(one?['Người nhận trả']:[]),...(b&&!VC.bizLock(b.ph)?['Công nợ doanh nghiệp']:[])]}
function recurForm(){const u=me(),r=X.RC.edit?(u.recur||[]).find(x=>x.id===X.RC.edit):null,tpl=r?r.tpl:X.RC.tpl,v=r||{f:'week',days:[1,3,5],dom:1,at:'08:00',from:VC.dKey(Date.now()),pay:recurPays(tpl)[0]};
  return `<div class="card" id="rcForm"><h2>${r?'Sửa đơn định kỳ':'Tạo đơn định kỳ'}</h2><p class="mute" style="margin:0 0 6px">${esc(tpl.from)} → ${esc((tpl.drops||[tpl.to]).join(', '))}<br>${esc(tpl.what||'')} · ${esc(tpl.veh||'')} · ${fmt(tpl.total||0)} mỗi lần</p>
   <label for="rcF">Lặp lại</label><select id="rcF">${Object.entries(VC.RECUR_F).map(([k,t])=>`<option value="${k}"${v.f===k?' selected':''}>${t}</option>`).join('')}</select>
   <fieldset id="rcW" class="${v.f==='week'?'':'hide'}" style="border:0;padding:0;margin:8px 0 0"><legend style="font-weight:600;margin-bottom:6px">Các thứ trong tuần</legend><div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px">${[1,2,3,4,5,6,0].map(d=>`<label style="display:flex;flex-direction:column;align-items:center;gap:2px;margin:0;font-size:14px"><input type="checkbox" class="rcD" value="${d}"${(v.days||[]).includes(d)?' checked':''} style="width:22px;height:22px">${VC.DOW_VI[d]}</label>`).join('')}</div></fieldset>
   <div id="rcMw" class="${v.f==='month'?'':'hide'}"><label for="rcM">Ngày trong tháng (1–28)</label><input id="rcM" type="number" min="1" max="28" value="${v.dom||1}"></div>
   <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><div><label for="rcT">Giờ lấy hàng</label><input id="rcT" type="time" value="${esc(v.at)}"></div><div><label for="rcS">Bắt đầu từ</label><input id="rcS" type="date" value="${esc(v.from)}" min="${VC.dKey(Date.now())}"></div></div>
   <label for="rcP">Thanh toán</label><select id="rcP">${recurPays(tpl).map(x=>`<option${x===v.pay?' selected':''}>${x}</option>`).join('')}</select>
   <p class="mute" style="font-size:13px;margin:6px 0 0">App tự tạo đơn trước giờ lấy hàng ${VC.EX.dinhKy.taoTruocGio} tiếng và báo bạn. Đơn định kỳ trả bằng tiền mặt, người nhận trả hoặc công nợ doanh nghiệp.</p>
   <div class="err" id="rcE"></div><div style="display:grid;grid-template-columns:1fr 2fr;gap:8px;margin-top:10px"><button class="btn2" id="rcX" style="margin:0">Huỷ</button><button class="btn1" id="rcGo" style="margin:0">${r?'Lưu thay đổi':'Bắt đầu lặp lại'}</button></div></div>`}
function pgRecur(){const u=me(),L=u.recur||[],now=Date.now();
  return ['Đơn định kỳ',`${X.RC?recurForm():''}${L.length?L.map(r=>{const nx=r.on?VC.recurNext(r,Math.max(now,r.last||0)):null;return `<div class="card" data-rc="${esc(r.id)}"><div class="row" style="align-items:center"><b>🔁 ${esc(VC.recurTxt(r))}</b><span class="pill ${r.on?'ok':''}">${r.on?'Đang chạy':'Tạm dừng'}</span></div>
    <p class="mute" style="margin:4px 0">${esc(r.tpl.from)} → ${esc((r.tpl.drops||[]).join(', '))}<br>${esc(r.tpl.what||'')} · ${esc(r.tpl.veh||'')} · ${fmt(r.tpl.total||0)} · ${esc(r.pay)}</p>
    <div style="font-size:14px">${nx?`Lần tới: <b>${esc(when(nx))}</b>`:'Không có lần tới'} · đã tạo ${r.n||0} đơn</div>
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-top:8px"><button class="btn2" style="margin:0" data-rcp="${esc(r.id)}">${r.on?'⏸ Tạm dừng':'▶️ Chạy lại'}</button><button class="btn2" style="margin:0" data-rce="${esc(r.id)}">✏️ Sửa</button><button class="btnx" style="margin:0" data-rcd="${esc(r.id)}">Xoá</button></div></div>`}).join('')
    :(X.RC?'':'<div class="card"><p class="mute" style="margin:0">Chưa có đơn định kỳ. Mở một đơn đã giao trong tab Đơn hàng, bấm "Đặt định kỳ" để lặp lại đơn đó hằng ngày, theo thứ hoặc hằng tháng.</p></div>')}`]}
$('vSub').addEventListener('change',e=>{if(e.target.id!=='rcF')return;const f=e.target.value;$('rcW').classList.toggle('hide',f!=='week');$('rcMw').classList.toggle('hide',f!=='month')});
$('vSub').addEventListener('click',e=>{const t=e.target.closest('#rcGo,#rcX,[data-rcp],[data-rce],[data-rcd]');if(!t)return;const u=me();if(!u)return;
  if(t.id==='rcX'){X.RC=null;rePg();return}
  if(t.dataset.rcp){updUser(u.ph,x=>{const r=x.recur.find(z=>z.id===t.dataset.rcp);r.on=!r.on;if(r.on)r.last=Math.max(r.last||0,Date.now())});toast('Đã cập nhật');rePg();return}
  if(t.dataset.rce){X.RC={edit:t.dataset.rce};rePg();scrollTo(0,0);return}
  if(t.dataset.rcd){const id=t.dataset.rcd;confirmBox('Xoá đơn định kỳ?','Các đơn đã tạo vẫn giữ nguyên. App không tạo thêm đơn mới cho lịch này.','Xoá',()=>{updUser(u.ph,x=>{x.recur=(x.recur||[]).filter(z=>z.id!==id)});toast('Đã xoá đơn định kỳ');rePg()},true);return}
  const f=$('rcF').value,days=[...document.querySelectorAll('.rcD:checked')].map(x=>+x.value),dom=+$('rcM').value,at=$('rcT').value,from=$('rcS').value,pay=$('rcP').value,E=$('rcE');
  if(f==='week'&&!days.length){E.textContent='Chọn ít nhất 1 thứ trong tuần.';return}if(f==='month'&&!(dom>=1&&dom<=28)){E.textContent='Ngày trong tháng từ 1 đến 28.';return}
  if(!/^\d{2}:\d{2}$/.test(at)){E.textContent='Chọn giờ lấy hàng.';return}if(!/^\d{4}-\d{2}-\d{2}$/.test(from)){E.textContent='Chọn ngày bắt đầu.';return}
  const val={f,days:f==='week'?days:[],dom:f==='month'?dom:1,at,from,pay};
  if(X.RC.edit){updUser(u.ph,x=>{const r=x.recur.find(z=>z.id===X.RC.edit);Object.assign(r,val);r.last=Math.max(r.last||0,Date.now())});toast('Đã lưu đơn định kỳ')}
  else{const r={id:'DK'+Date.now().toString(36).toUpperCase().slice(-6),on:true,...val,tpl:X.RC.tpl,src:X.RC.src,made:Date.now(),n:0};updUser(u.ph,x=>{x.recur=[r,...(x.recur||[])]});const nx=VC.recurNext(r,Date.now());toast(`Đã tạo đơn định kỳ. Lần đầu: ${nx?when(nx):'chưa có'}`,4000)}
  X.RC=null;VC.recurSweep();X.orders=VC.orders();rePg()});
// --- Gói hội viên tháng
function pgMem(){const u=me(),H=VC.EX.hoiVien,on=VC.memOn(u),m=u.mem,M=VC.orders().filter(o=>o.uid===u.ph&&o.memD&&!o.cancel),sv=M.reduce((s,o)=>s+o.memD,0);
  return ['Hội viên NVC',`<div class="card memc"><h2>👑 Hội viên NVC</h2><div class="big">${fmt(H.gia)}<span class="mute" style="font-size:15px;font-weight:600"> / 30 ngày</span></div>
   <ul style="padding-left:20px;margin:8px 0"><li>Giảm <b>${H.giamPhanTram}%</b> cước mỗi đơn, tối đa ${fmt(H.giamToiDa)} một đơn</li><li>Dùng cho cả giao hàng và đi xe, không giới hạn số đơn</li><li>Dùng chung được với mã khuyến mãi</li></ul>
   ${on?`<div class="row"><span class="mute">Trạng thái</span><b class="ok">Đang dùng tới ${esc(day(m.to))}</b></div>
     <div class="opt"><span>Tự gia hạn<small>${m.auto?`Ngày ${esc(day(m.to))} trừ ${fmt(H.gia)} từ Ví NVC`:'Tắt: gói hết hạn sẽ dừng'}</small></span><button class="btn2" data-mauto>${m.auto?'Tắt':'Bật'}</button></div>
     <button class="btn2" data-mbuy style="width:100%;margin-top:8px">Mua thêm 30 ngày</button>`
    :`<button class="btn1" data-mbuy style="width:100%">Mua gói bằng Ví NVC (số dư ${fmt(u.pays.wallet||0)})</button>${m?`<p class="mute" style="margin:8px 0 0">Gói trước đã hết hạn ngày ${esc(day(m.to))}.</p>`:''}`}</div>
   ${M.length?`<div class="card"><h2>Bạn đã tiết kiệm</h2><div class="big ok">${fmt(sv)}</div><p class="mute" style="margin:4px 0 0">${M.length} đơn được giảm giá hội viên${m&&m.pays?` · đã trả ${fmt(m.pays.reduce((s,x)=>s+x.a,0))} phí gói`:''}</p></div>`:''}`]}
function pgCScore(){const u=me();if(!u)return ['Điểm của bạn từ tài xế','<div class="card"><p class="mute" style="margin:0">Đăng nhập để xem điểm của bạn.</p></div>'];const c=VC.custScore(u.ph),G=VC.EX.danhGiaKhach,L=VC.orders().filter(o=>o.uid===u.ph&&o.cRate).sort((a,b)=>b.cRate.t-a.cRate.t).slice(0,10);
  return ['Điểm của bạn từ tài xế',`<div class="card" style="text-align:center"><h2 style="margin:0">Điểm khách hàng của bạn</h2>
   ${c.n?`<div class="big" style="font-size:40px;margin:6px 0 0">★ ${c.txt}</div><p class="mute" style="margin:0">${c.n} lượt tài xế chấm sau chuyến</p>`:'<p class="mute">Chưa có tài xế nào chấm. Sau mỗi chuyến hoàn tất, tài xế có thể chấm bạn 1–5 sao.</p>'}
   ${c.low?`<div class="note" style="text-align:left;color:var(--bad);margin-top:10px">Điểm của bạn đang dưới ${String(G.thap).replace('.',',')}. Tài xế thấy điểm này trước khi nhận đơn nên đơn có thể lâu có người nhận hơn.</div>`:''}</div>
   ${c.top.length?`<div class="card"><h2>Tài xế hay nhắc tới</h2>${c.top.map(([t,n])=>`<div class="row"><span>${esc(t)}</span><b>${n} lần</b></div>`).join('')}</div>`:''}
   <div class="card"><h2>Giữ điểm cao</h2><ul style="padding-left:20px;margin:0"><li>Có mặt đúng giờ ở điểm đón hoặc điểm lấy hàng</li><li>Ghi địa chỉ, số điện thoại người nhận chính xác</li><li>Đóng gói hàng chắc chắn, khai đúng loại hàng</li><li>Lịch sự với tài xế; tài xế không biết ai chấm ai</li></ul></div>
   ${L.length?`<div class="card"><h2>Lượt chấm gần đây</h2>${L.map(o=>`<div class="row"><span>${esc(o.id)}<small class="mute" style="display:block">${esc(day(o.cRate.t))}</small></span><b>${'★'.repeat(o.cRate.star)}<span class="mute">${'★'.repeat(5-o.cRate.star)}</span></b></div>`).join('')}</div>`:''}`]}
// --- NVC lưu gì về bạn: loại dữ liệu, lưu bao lâu (theo Bảng giá › Thời hạn lưu trữ), để làm gì
function pgMyData(){const C=VC.EX.luuTru,u=me();
  const R=[['Hồ sơ: tên, số điện thoại, email, ngày sinh, ảnh đại diện','Đến khi bạn xoá tài khoản'+(C.ngungThang>0?`, hoặc sau ${C.ngungThang} tháng không dùng app (NVC nhắc trước ${C.nhacNgay} ngày)`:''),'Đăng nhập, liên lạc khi giao hàng'],
   ['Địa chỉ hay dùng, cách thanh toán đã lưu','Đến khi bạn xoá','Đặt đơn nhanh hơn'],
   ['Đơn hàng: địa chỉ, người nhận, số tiền',C.chungTuNam>0?`${C.chungTuNam} năm, sau đó chỉ còn quận/thành phố và số tiền`:'Đến khi bạn xoá tài khoản','Hoá đơn, đối soát và thuế theo quy định kế toán'],
   ['Ảnh hàng, ảnh lúc giao, tin nhắn với tài xế',C.anhThang>0?`${C.anhThang} tháng sau khi đơn xong (giữ lâu hơn nếu đang khiếu nại)`:'Như đơn hàng','Làm bằng chứng khi có khiếu nại'],
   ['Yêu cầu hỗ trợ, khiếu nại','Như đơn hàng','Giải quyết khiếu nại, bồi thường'],
   ['Vị trí của bạn','Không lưu, chỉ dùng lúc bạn bấm Vị trí của tôi','Điền nhanh điểm lấy hàng'],
   ['Cài đặt (ngôn ngữ, giao diện, thông báo)','Trên máy này, đến khi xoá dữ liệu trình duyệt','Giữ lựa chọn của bạn']];
  return ['NVC lưu gì về bạn',`<div class="card"><p class="mute" style="margin:0;font-size:14px">Bản chạy thử lưu mọi dữ liệu trong trình duyệt này, chưa gửi lên máy chủ. Dưới đây là từng loại dữ liệu, lưu bao lâu và để làm gì.</p></div>
   <div class="card" id="mdL">${R.map(([a,b,c])=>`<div class="mdI"><h3>${a}</h3><p><span class="mute">Lưu:</span> ${b}</p><p><span class="mute">Để:</span> ${c}</p></div>`).join('')}</div>
   ${u?`<div class="card"><h2>Bạn có thể</h2><div class="g3"><button class="btn2" data-p="myexport">Tải dữ liệu của tôi</button><button class="btnx" data-p="delacc">Xoá tài khoản</button></div></div>`:''}
   <div class="card"><button class="link" data-doc2="privacy">Đọc Chính sách bảo mật đầy đủ ›</button></div>`]}
// --- Hỗ trợ
const FAQ=[
 ['Huỷ đơn có mất phí không?','Huỷ miễn phí trước khi tài xế lấy hàng. Vào đơn đang giao, bấm Huỷ đơn và chọn lý do. Trả bằng Ví NVC thì tiền được hoàn ngay.',/huỷ|hủy|huy/i],
 ['Phí giao được tính thế nào?','Giá mở cửa đã gồm vài km đầu, cộng tiền mỗi km tiếp theo theo loại xe. Giờ cao điểm tăng thêm, ghép đơn rẻ hơn. Giá luôn hiện rõ trước khi đặt.',/giá|gia|phí|phi|cước|cuoc|tiền/i],
 ['Hàng hư hỏng hoặc thất lạc thì sao?','Vào Lịch sử đơn, bấm Khiếu nại, đính kèm ảnh. Đơn có mua bảo hiểm được đền theo giá trị khai báo; không mua bảo hiểm được hỗ trợ tối đa 4 lần phí giao.',/hư|hỏng|vỡ|mất|thất lạc|đền|bồi thường/i],
 ['Mã nhận hàng dùng để làm gì?','Mỗi điểm giao có 1 mã 4 số. Tài xế chỉ hoàn tất đơn khi người nhận đọc đúng mã, tránh giao nhầm người.',/mã nhận|otp|mã giao/i],
 ['Làm sao xuất hoá đơn VAT?','Trong hoá đơn của đơn đã giao, bấm Xuất hoá đơn VAT. Đăng ký Tài khoản doanh nghiệp để hoá đơn tự gửi sau mỗi đơn.',/hoá đơn|hóa đơn|vat|thuế/i],
 ['Thu hộ (COD) hoạt động thế nào?','Tài xế ứng trước tiền hàng (tiền mặt) cho bạn ngay khi lấy hàng, rồi thu lại của người nhận. Phí thu hộ: đến 1.000.000 đ là 30.000 đ, trên 1.000.000 đ đến 2.000.000 đ là 50.000 đ. Tối đa 2.000.000 đ mỗi đơn. Dịch vụ dành cho tài khoản đã giao thành công từ 20 đơn.',/cod|thu hộ/i],
 ['Người nhận không nhận hàng thì sao?','Tài xế mang hàng về trả lại người gửi. Người gửi trả cước chiều về (bằng cước chính của đơn) bằng tiền mặt cho tài xế. Đơn nhiều điểm: tài xế giao tiếp các điểm còn lại rồi mang gói không giao được về, cước chiều về tính theo km từ điểm giao cuối về điểm lấy, một lần cho cả đơn. Nếu đơn chọn Người nhận trả thì người gửi trả luôn cước chiều đi. Đơn có thu hộ: người gửi trả lại tài xế số tiền đã ứng.',/không nhận|hoàn hàng|trả hàng|boom/i],
 ['Những hàng nào không nhận chở?','Hàng cấm theo pháp luật, chất cháy nổ, vũ khí, động vật sống nguy hiểm, tiền mặt và vàng bạc giá trị lớn. Xem Quy định hàng cấm trong Điều khoản.',/cấm|cháy|nổ/i],
 ['Liên lạc với tài xế thế nào?','Trong màn hình theo dõi đơn có nút Gọi và Nhắn. Nút Gọi dùng số điện thoại thật của hai bên.',/tài xế|tai xe|liên lạc|gọi/i]];
function pgHelp(){const u=me(),my=u?tickets().filter(t=>t.uid===u.ph):[];
  return ['Trung tâm hỗ trợ',`<div class="card">${(({hotline:h,gio})=>h?`<div class="g3"><a class="btn1" href="tel:${esc(h.replace(/[^\d+]/g,''))}" style="display:grid;place-items:center;text-decoration:none">Gọi hotline</a><button class="btn2" data-p="support">Chat với NVC</button></div><p class="mute" style="margin:8px 0 0;font-size:13px">Hotline <span data-raw>${esc(h)}</span> · <span>${esc(gio)}</span></p>`:`<button class="btn1" data-p="support" style="width:100%">Chat với NVC</button>`)(VC.EX.lienHe)}</div>
  ${u?`<div class="card"><h2>Yêu cầu của tôi</h2>${my.map(t=>`<div class="inbox"><b>${esc(t.type)}</b> <span class="pill ${t.st==='Đã giải quyết'?'ok':t.st==='Mới'?'wait':''}">${esc(t.st)}</span>
     <div class="mute">${esc(t.id)} · đơn ${esc(t.oid)} · ${when(t.t)}</div><div>${esc(t.text)}</div>${t.reply?`<div class="note"><b>NVC trả lời:</b> ${esc(t.reply)}</div>`:''}</div>`).join('')||'<p class="mute" style="margin:0">Chưa có yêu cầu nào. Gửi khiếu nại từ màn hình đơn hàng.</p>'}</div>`:''}
  <div class="card"><h2>Xem thêm</h2><div class="chips"><button class="chip" data-tu="*">Giải thích từ khó</button><a class="chip" href="bao-gia.html" style="text-decoration:none">Báo giá nhanh</a><a class="chip" href="hoi-dap.html" style="text-decoration:none">Hỏi đáp</a><a class="chip" href="tinh-trang.html" style="text-decoration:none">Tình trạng dịch vụ</a><a class="chip" href="tai-xe.html" style="text-decoration:none">Đăng ký tài xế</a></div></div>
  <div class="card"><h2>Câu hỏi thường gặp</h2>${FAQ.map(f=>`<details><summary>${esc(f[0])}</summary><p>${esc(f[1])}</p></details>`).join('')}</div>`]}
function supportSheet(){
  auth(u=>{
    const draw=()=>{const box=$('shBody').querySelector('.chat');if(!box)return;const c=me().chat||[];
      box.innerHTML=c.length?c.map(m=>`<div class="msg${m.me?' me':''}">${esc(m.x)}<small>${when(m.t).slice(0,5)}</small></div>`).join(''):'<p class="mute" style="text-align:center">Chào bạn, NVC có thể giúp gì?</p>';box.scrollTop=box.scrollHeight};
    sheet(`<h2 id="shT">Chat với NVC</h2><div class="chat"></div><div class="inrow"><input id="spIn" placeholder="Nhập câu hỏi" autocomplete="off"><button class="btn2" id="spGo">Gửi</button></div>`,r=>{
      const send=()=>{const x=r.querySelector('#spIn').value.trim();if(!x)return;r.querySelector('#spIn').value='';
        updUser(u.ph,z=>{z.chat=[...(z.chat||[]),{me:1,x,t:Date.now()}]});draw();
        setTimeout(()=>{const f=FAQ.find(f=>f[2].test(x));updUser(u.ph,z=>{z.chat=[...z.chat,{x:f?f[1]+'\n\nCần thêm hỗ trợ, bạn cứ nhắn tiếp nhé.':'Cảm ơn bạn. Nhân viên NVC sẽ trả lời trong ít phút (7:00–22:00).'+(VC.EX.lienHe.hotline?' Việc gấp xin gọi hotline '+VC.EX.lienHe.hotline+'.':''),t:Date.now()}]});draw()},1200)};
      r.querySelector('#spGo').onclick=send;r.querySelector('#spIn').onkeydown=e=>{if(e.key==='Enter')send()};draw()});
  });
}
// --- Điều khoản (bản nháp)
const DOCS={
 terms:['Điều khoản sử dụng',`<h3>1. Dịch vụ</h3><p>NVC là nền tảng kết nối người gửi hàng với tài xế vận chuyển độc lập. NVC hỗ trợ đặt đơn, báo giá, theo dõi và thanh toán.</p>
  <h3>2. Tài khoản</h3><p>Bạn đăng ký bằng số điện thoại chính chủ và chịu trách nhiệm về mọi đơn đặt từ tài khoản của mình. Không chia sẻ mã xác nhận cho người khác.</p>
  <h3>3. Đặt và huỷ đơn</h3><p>Giá hiện trước khi đặt là giá cuối cùng, trừ khi bạn thay đổi điểm giao hoặc thêm dịch vụ. Huỷ miễn phí trước khi tài xế lấy hàng.</p>
  <h3>4. Trách nhiệm của người gửi</h3><p>Khai báo đúng loại hàng, khối lượng và giá trị. Không gửi hàng cấm. Đóng gói phù hợp với hàng dễ vỡ.</p>
  <h3>5. Thanh toán</h3><p>Khách trả thẳng cho tài xế bằng tiền mặt hoặc chuyển khoản vào tài khoản của tài xế. NVC không thu tiền của khách. Riêng khách doanh nghiệp có hợp đồng trả theo hoá đơn tháng. Tiền thu hộ được chuyển trong 24 giờ sau khi giao.</p>
  <h3>6. Khiếu nại</h3><p>Gửi khiếu nại trong 7 ngày kể từ khi giao. NVC phản hồi trong 24 giờ và giải quyết trong 7 ngày làm việc.</p>`],
 privacy:['Chính sách bảo mật',`<h3>Dữ liệu NVC thu thập</h3><p>Số điện thoại, tên, email, địa chỉ lấy và giao, thông tin người nhận, ảnh hàng, vị trí khi bạn cho phép, lịch sử đơn và thanh toán.</p>
  <h3>Mục đích</h3><p>Thực hiện đơn hàng, liên lạc giữa bạn và tài xế, xuất hoá đơn, chăm sóc khách hàng, phòng chống gian lận. NVC không bán dữ liệu cá nhân.</p>
  <h3>Chia sẻ</h3><p>Tài xế chỉ thấy thông tin cần cho đơn. Khi bạn đặt bằng giọng nói, trình duyệt chuyển lời nói thành chữ, có thể qua dịch vụ của Google hoặc Apple; NVC chỉ dùng phần chữ để điền phiếu, không ghi âm. Khi NVC bật AI hỗ trợ, câu nào app chưa hiểu thì phần chữ (đã che số điện thoại) được gửi tới Anthropic (Claude) hoặc Groq để hiểu ý, NVC không lưu câu đó. Khi bạn dùng trợ lý NVC68 AI, giọng nói, tên gọi và thông tin chuyến đang đặt được gửi tới OpenAI để nhận ra lời nói và trả lời; NVC không ghi âm; địa chỉ đã lưu và chuyến cũ chỉ được dùng khi bạn cho phép. Bạn và tài xế thấy số điện thoại của nhau để gọi khi giao nhận. Vị trí xe trong lúc chạy đơn được lưu 7 ngày, đơn có sự cố lưu 90 ngày. Đối tác thanh toán chỉ nhận dữ liệu cần để xử lý giao dịch.</p>
  <h3>Quyền của bạn</h3><p>Xem, sửa, tải về hoặc xoá dữ liệu bất cứ lúc nào. Xoá tài khoản ở cuối tab Tài khoản.</p>
  <h3>Lưu trữ</h3><p>Hoá đơn được lưu theo quy định về kế toán. Dữ liệu khác bị xoá sau khi bạn xoá tài khoản.</p>`],
 comp:['Chính sách bồi thường',`<h3>Có mua bảo hiểm</h3><p>Đền theo giá trị khai báo khi hàng hư hỏng hoặc mất do lỗi vận chuyển, tối đa theo mức bảo hiểm.</p>
  <h3>Không mua bảo hiểm</h3><p>Hỗ trợ tối đa 4 lần phí giao của đơn đó.</p><h3>Không bồi thường</h3><p>Hàng cấm, khai sai giá trị, đóng gói không đúng, hư hỏng do bản chất hàng (hàng tươi sống quá hạn…).</p>`],
 company:['Thông tin công ty',`<ul><li>Tên công ty: ${esc(CTY().ten)}</li><li>Mã số thuế: ${esc(CTY().mst)}</li><li>Địa chỉ trụ sở: ${esc(CTY().diaChi)}</li><li>Email: ${esc(CTY().email)}</li><li>Tài khoản công ty (dành cho tài xế và khách doanh nghiệp): ${esc(CTY().nganHang.soTk)} – ${esc(CTY().nganHang.ten)}</li>${VC.EX.lienHe.hotline?`<li>Hotline: ${esc(VC.EX.lienHe.hotline)}</li>`:''}</ul>`],
 ban:['Quy định hàng cấm',`<ul><li>Ma tuý, chất cấm, vũ khí, đạn dược</li><li>Chất cháy nổ, hoá chất độc hại, bình gas</li><li>Động vật hoang dã, động vật sống nguy hiểm</li><li>Tiền mặt, vàng bạc, đá quý giá trị lớn</li><li>Hàng giả, hàng lậu, hàng không rõ nguồn gốc</li><li>Văn hoá phẩm đồi truỵ, phản động</li></ul>`]};
function docs(k,fromLogin){
  pg(()=>['Điều khoản & Chính sách',`<div class="seg" style="grid-auto-flow:row;grid-template-columns:1fr 1fr">${Object.entries(DOCS).map(([id,d])=>`<button data-doc2="${id}" class="${id===k?'on':''}">${d[0]}</button>`).join('')}</div>
   <div class="card doc"><h2>${DOCS[k][0]}</h2>${DOCS[k][1]}${k==='company'?'':'<p class="note">Bản nháp để chạy thử. Cần luật sư rà soát trước khi phát hành chính thức.</p>'}</div>
   ${fromLogin?'<button class="btn1" data-p="backlogin">Quay lại đăng nhập</button>':''}`]);
}
$('vSub').addEventListener('change',async e=>{if(e.target.id!=='bulkF'||!e.target.files[0])return;const f=e.target.files[0];if((me()?.kho||[]).length)try{await khoLd()}catch(x){return khoNo()}
  const tx=f.size>2e6?'':await f.text();BULK=f.size>2e6?{err:'File quá lớn (tối đa 2 MB).'}:bulkParse(tx);BULK.f=f.name;BULK.tx=tx;bVe()});
$('vSub').addEventListener('click',e=>{const t=e.target.closest('#bulkTpl,#bulkGo,#bulkGm');if(!t)return;if(t.id==='bulkGm'){bGhim();return}
  if(t.id==='bulkTpl'){dlFile('nvc-dat-don-hang-loat.csv','\ufeff'+[BULK_COLS,['Hồ Hoàn Kiếm, Hoàn Kiếm','Keangnam Landmark 72, Nam Từ Liêm','Nguyễn Văn B','0912345678','Xe máy','Tài liệu','0','Giao giờ hành chính'],['Hồ Hoàn Kiếm, Hoàn Kiếm','Royal City, Thanh Xuân','Trần Thị C','0987654321','Xe van','Thùng hàng 50 kg','','']].map(r=>r.map(x=>/[",;\n]/.test(x)?'"'+x.replace(/"/g,'""')+'"':x).join(',')).join('\n'),'text/csv;charset=utf-8');toast('Đã tải file mẫu');return}
  const ok=BULK.rows.filter(r=>!r.E.length),sum=ok.reduce((s,r)=>s+r.total,0);
  confirmBox(`Đặt ${ok.length} đơn?`,`Tổng cước ${fmt(sum)} tính vào công nợ doanh nghiệp tháng này. ${BULK.rows.length-ok.length?`${BULK.rows.length-ok.length} dòng lỗi sẽ không được đặt.`:''}`,'Đặt tất cả',()=>{const n=bulkPlace();if(n){toast(`Đã đặt ${n} đơn. Xem ở tab Đơn hàng.`,4000);rePg()}})});
function cardSheet(){
  sheet(`<h2 id="shT">Thêm thẻ</h2><div class="note" style="margin-top:0">Bản thật sẽ mở trang của cổng thanh toán (VNPay, OnePay…) để bạn nhập thẻ. NVC không lưu số thẻ. Bản chạy thử chỉ ghi loại thẻ và 4 số cuối.</div>
   <label for="cdT">Loại thẻ</label><select id="cdT"><option>Visa</option><option>Mastercard</option><option>JCB</option><option>ATM nội địa</option></select>
   <label for="cdL">4 số cuối</label><input id="cdL" inputmode="numeric" maxlength="4" placeholder="1234"><div class="err" id="cdE"></div>
   <button class="btn1" id="cdGo" style="margin-top:12px">Thêm thẻ</button>`,r=>{
    r.querySelector('#cdGo').onclick=()=>{const l=r.querySelector('#cdL').value.trim();if(!/^\d{4}$/.test(l)){r.querySelector('#cdE').textContent='Nhập đúng 4 số.';return}
      updUser(me().ph,x=>x.pays.cards=[...(x.pays.cards||[]),{n:`${r.querySelector('#cdT').value} •••• ${l}`,t:Date.now()}]);closeSheet(true);payOpts();rePg();toast('Đã thêm thẻ')}});
}
function changePhone(){
  const u=me();
  if(VC.srv&&VC.srv.on){sheet(`<h2 id="shT">Đổi số điện thoại</h2><p class="mute">Số hiện tại: ${esc(showPh(u.ph))}. Để giữ nguyên đơn hàng và ưu đãi, NVC đổi số giúp bạn. Nhắn Hỗ trợ trong app hoặc gọi tổng đài, nhân viên sẽ xác minh rồi đổi sang số mới.</p><button class="btn1" id="cpOk" style="margin-top:12px">Đã hiểu</button>`,r=>{r.querySelector('#cpOk').onclick=()=>closeSheet()});return}
  sheet(`<h2 id="shT">Đổi số điện thoại</h2><p class="mute" style="margin:0">Số hiện tại: ${esc(showPh(u.ph))}. NVC gửi mã xác nhận tới số mới.</p>
   <label for="cpN">Số mới</label><input id="cpN" type="tel" inputmode="tel"><div class="err" id="cpE"></div><button class="btn1" id="cpGo" style="margin-top:12px">Gửi mã</button>`,r=>{
    r.querySelector('#cpGo').onclick=()=>{const n=normPh(r.querySelector('#cpN').value);
      if(!validPh(n)){r.querySelector('#cpE').textContent='Số điện thoại chưa đúng.';return}
      if(n===u.ph){r.querySelector('#cpE').textContent='Đây là số đang dùng.';return}
      if(users()[n]){r.querySelector('#cpE').textContent='Số này đã có tài khoản NVC khác.';return}
      otpStep(n,'Xác nhận số mới',()=>{
        const a=users(),x=a[u.ph];delete a[u.ph];x.ph=n;a[n]=x;save(K.users,a);save(K.sess,n);
        const os=VC.orders();os.forEach(o=>{if(o.uid===u.ph)o.uid=n;if(o.sp===u.ph)o.sp=n});saveOrders(os);X.orders=os;
        const ts=tickets();ts.forEach(t=>{if(t.uid===u.ph)t.uid=n});saveTickets(ts);
        closeSheet(true);refreshAll();rePg();toast('Đã đổi sang số '+showPh(n))},()=>changePhone())}});
}
function delAccount(){
  const u=me();if(!u)return;const why=VC.userDelBlock(u.ph);
  sheet(`<h2 id="shT">Xoá tài khoản?</h2><p class="mute">Hồ sơ, địa chỉ, mã ưu đãi và điểm thưởng bị xoá vĩnh viễn, không khôi phục được. Đơn cũ chỉ còn quận, thành phố và số tiền để đối soát kế toán, không gắn với tên hay số điện thoại của bạn.</p>
   ${why?`<div class="note" id="daWhy" role="alert" style="color:var(--bad)">${esc(why)}</div><button class="btn2" id="daN" style="width:100%;margin-top:12px">Đóng</button>`:`
   <button class="link" id="daX" style="margin:0 0 6px">Tải dữ liệu của tôi trước khi xoá</button>
   <label for="daT">Gõ chữ XOÁ để xác nhận</label><input id="daT" autocomplete="off"><div class="g3" style="margin-top:12px"><button class="btn2" id="daN">Giữ tài khoản</button><button class="btnx" id="daY">Xoá vĩnh viễn</button></div>`}`,r=>{
    r.querySelector('#daN').onclick=()=>closeSheet();const x=r.querySelector('#daX');
    if(x)x.onclick=()=>{dlFile(`nvc-du-lieu-${VC.dKey(Date.now())}.json`,JSON.stringify(VC.userExport(u.ph),null,2),'application/json');toast('Đã tải dữ liệu của bạn')};
    if(!r.querySelector('#daY'))return;
    r.querySelector('#daY').onclick=()=>{if(r.querySelector('#daT').value.trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')!=='XOA'){toast('Gõ XOÁ để xác nhận');return}
      const e=VC.userDelete(u.ph);if(e){toast(e,4000);return}
      X.orders=VC.orders();localStorage.removeItem(K.sess);X.pinClr();closeSheet(true);refreshAll();show('vMe');toast('Đã xoá tài khoản');
      if(VC.srv&&VC.srv.on)VC.srv.logout('c').then(()=>{X.orders=VC.orders();refreshAll()})}});
}
VC.hoiDap=FAQ;Object.assign(window,{pgBiz,bulkCard,csvRows,bulkParse,bulkPv,bulkPlace,bizDueNote,lotsCard,recurPays,recurForm,pgRecur,pgMem,pgCScore,pgMyData,pgHelp,supportSheet,docs,cardSheet,changePhone,delAccount});
})();
