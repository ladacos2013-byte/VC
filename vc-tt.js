// NVC – tab Tiền của app tài xế: thu nhập, đối soát, bảng kê, thuế tạm tính, trả nợ, cách tính.
// Tách khỏi driver.html cho nhẹ: driver.html gọi VC.tt(X) khi mở tab Tiền (tải sẵn lúc rảnh). X.per, X.mk, X.cty đọc giá trị đang chọn.
if(window.VCEN){Object.assign(VCEN.D,{'Khoản mục':'Item','Số tiền':'Amount','Khách hàng thanh toán':'Customer pays','VAT nằm trong giá':'VAT included in the price','NVC68 hưởng':'NVC68 share','Tài xế hưởng':'Driver share','Trước thuế TNCN và các nghĩa vụ khác':'Before personal income tax and other obligations','Giá chuyến':'Trip price','NVC68 giảm cho khách':'NVC68 discount to customer','Ngày trước':'Previous day','Ngày sau':'Next day','Ngày':'Date','Hôm nay bạn kiếm được':'You earned today','Ngày này bạn kiếm được':'You earned that day','Tổng chia tiền cả ngày ▾':'Split for the whole day ▾','Chưa có chuyến nào xong trong ngày này.':'No completed trips on this day.','Chi tiết chuyến':'Trip details','⭐ Khách chọn bạn':'⭐ Customer chose you','NVC68 chịu phần giảm giá. Bạn vẫn hưởng theo giá chưa giảm.':'NVC68 covers the discount. Your share is based on the full price.','Trong đó phí thu hộ, BOT bạn nhận đủ':'Including COD fee and tolls, all yours','Trừ bồi thường hàng':'Goods compensation deducted','Tổng bạn nhận':'You receive in total','Chuyến đặt trước khi có cách chia mới: bạn hưởng 80%, không tách VAT.':'Booked before the new split: you get 80%, VAT not separated.','Từng ngày':'Day by day','Cước, phí giao':'Fares','(sau VAT và phần NVC68)':'(after VAT and NVC68 share)','(sau VAT)':'(after VAT)','Bù khách huỷ đơn đã chọn bạn':'Compensation: customer cancelled after choosing you','Kết quả: tiền cầm − thu nhập':'Result: cash held − income','Thu nhập: phần bạn hưởng của 150.000 đ + phí thu hộ 30.000 đ':'Income: your share of 150,000 ₫ + COD fee 30,000 ₫'});
 VCEN.P.unshift([/^VAT (\d+)% nằm trong giá$/,'VAT $1% included'],[/^NVC68 hưởng (\d+)%$/,'NVC68 share $1%'],[/^(\d+) chuyến đã xong$/,'$1 trips completed'],[/^công ty trả bạn (.+)$/,'the company pays you $1'],[/^Khách trả bao nhiêu thì tách VAT (\d+)% đã nằm trong giá, NVC68 hưởng (\d+)% tổng tiền, .+$/,'From what the customer pays, VAT $1% (already in the price) is set aside, NVC68 takes $2% of the total, and the rest is yours. Based on the original price even when the customer uses a promo code. Tips and COD fees are 100% yours.'])}
if(window.VCEN)VCEN.P.unshift([/^([▲▼]) (\d+)% so với tháng trước \((.*)\)$/,'$1 $2% vs last month ($3)']);
VC.tt=X=>{const {$,esc,fmt,FEE,when,day,money,isCash,ledger,addSettle,qrPay,doneAt}=VC,{sheet,closeSheet,toast,app,etaTag,shCard}=X;let per,mk,CTY;const sync=()=>{per=X.per();mk=X.mk();CTY=X.cty()};
function cfgSoonD(d,H){const n=VC.srv&&VC.srv.cfgNext&&VC.srv.cfgNext(),now=Date.now();if(!n||!(n.at>now)||n.at-now>7*864e5)return '';
  const L=H.filter(o=>o.dId===d.id&&!o.cancel&&o.s===4&&o.t>now-14*864e5),pct=n.pct,av=L.length?L.reduce((s,o)=>s+(+(o.sub||o.total)||0),0)/L.length:0,e=pct!=null&&av?Math.round(NV(av)*pct/100/500)*500:0;
  const l=n.at-now,lt=l<36e5?Math.max(1,Math.round(l/6e4))+' phút':l<864e5?Math.round(l/36e5)+' giờ':Math.round(l/864e5)+' ngày';
  return `<div class="note" id="cfgSoonD" role="status" style="margin:0 0 12px">⏰ Giá cước mới từ ${when(n.at)} (còn ${lt})${pct!=null?`: cước ${pct>=0?'tăng':'giảm'} khoảng ${String(Math.abs(pct)).replace('.',',')}%`:''}${e?`, thu nhập dự kiến ${e>0?'+':'−'}${fmt(Math.abs(e))}/cuốc`:''}.</div>`}
function invMine(d,H){const z=VC.drivers().find(x=>x.id===d.id),now=Date.now(),L=((z&&z.idleLog)||[]).filter(e=>e.inv&&e.t>now-7*864e5&&Array.isArray(e.p));if(!L.length)return '';
  const hit=e=>H.some(o=>o.dId===d.id&&!o.cancel&&o.ts&&o.ts[1]>=e.t&&o.ts[1]<=e.t+18e5&&VC.geoOk(o)&&VC.hav(o.gp[0],e.p)<=1.5),yes=L.filter(e=>e.ans==='go'),hy=yes.filter(hit).length;
  return `<div class="note" id="invMine" style="margin:0 0 12px">📍 7 ngày qua NVC mời bạn tới khu đông <b>${L.length}</b> lần, bạn nhận lời <b>${yes.length}</b> lần${yes.length?`, có đơn sau khi tới <b>${hy}</b> lần`:''}. Tổng cộng có đơn ở khu được mời ${L.filter(hit).length}/${L.length} lần.</div>`}
// Phần tài xế hưởng của x đồng theo cách chia đang áp dụng
const VT=()=>VC.EX.chiaTien.vatPhanTram,TH=()=>VC.thue.la(VC.thue.toi()),NV=x=>VC.chia({vt:VT(),thue:TH()},x); // TH: tài xế thuê xe NVC68
function claimCard(d,all){const L=all.filter(o=>o.drv&&o.drv[3]===d.id&&o.claim&&VC.CLAIM_OPEN.includes(o.claim.st));if(!L.length)return '';
  return `<div class="card" id="clDrv" style="border:2px solid #d97706"><h2 style="margin:0 0 6px">⚠️ Khách yêu cầu bồi thường (${L.length})</h2><p class="mute" style="margin:0 0 6px;font-size:13px">NVC đọc giải trình của bạn trước khi quyết định. Có lỗi của tài xế thì NVC có thể trừ ${VC.EX.boiThuong.taiXePhanTram}% số tiền bồi thường vào bảng kê tuần.</p>
   ${L.map(o=>{const c=o.claim;return `<div style="padding:8px 0;border-top:1px solid var(--line)"><b>${esc(o.id)} · ${esc(c.kind)}</b> <span class="mute">· khai ${fmt(c.val)}</span><div style="font-size:14px">“${esc(c.why)}”</div>
    ${c.pic?`<div class="thumbs"><img src="${esc(c.pic)}" alt="Ảnh khách gửi"></div>`:''}
    ${c.dx?`<div class="note" style="margin-top:6px">✓ Bạn đã giải trình: ${esc(c.dx.x)}</div>`:`<textarea id="cx_${esc(o.id)}" style="width:100%;min-height:70px;margin-top:6px" placeholder="Ví dụ: Hàng đã đóng gói kỹ, lúc giao người nhận kiểm tra và không báo gì" aria-label="Giải trình đơn ${esc(o.id)}"></textarea><button class="btn1" data-cx="${esc(o.id)}" style="width:100%;margin-top:6px">Gửi giải trình</button>`}</div>`}).join('')}</div>`}
// Thu nhập theo tháng, so với tháng trước, thuế tạm tính, in bảng kê
function monthCard(d,all){const r=VC.drvMonth(d.id,mk,all),p=VC.drvMonth(d.id,VC.monthPrev(mk),all),x=VC.drvTax(d.id,mk,all),ch=p.inc?Math.round((r.inc-p.inc)/p.inc*100):null,n1=v=>String(v).replace('.',',');
  const M=[...Array(12).keys()].map(i=>{const t=new Date();t.setDate(1);t.setMonth(t.getMonth()-i);return VC.monthKey(t.getTime())});
  return `<div class="card" id="mInc"><h2 style="margin:0 0 8px">📅 Thu nhập theo tháng</h2><label for="mSel" class="sr">Chọn tháng</label><select id="mSel" style="width:100%">${M.map(k=>`<option value="${k}"${k===mk?' selected':''}>Tháng ${k.slice(5)}/${k.slice(0,4)}</option>`).join('')}</select>
   <div class="row" style="margin-top:10px;align-items:baseline"><span>Tổng thu nhập</span><b style="font-size:24px">${fmt(r.inc)}</b></div>
   <div class="mute" style="font-size:14px">${ch==null?(p.trips?'':'Tháng trước chưa có thu nhập.'):`${ch>=0?'▲':'▼'} ${Math.abs(ch)}% so với tháng trước (${fmt(p.inc)})`}</div>
   ${VC.MONTH_ROWS(r).map(([a,b])=>`<div class="row"><span class="mute">${a}</span><span>${b}</span></div>`).join('')}
   <div class="note" style="margin-top:8px"><b>🧾 Thuế tạm tính</b><br>Thu nhập từ đầu năm: ${fmt(x.ytd)} · ngưỡng ${fmt(x.lim)}/năm.<br>${x.over?`GTGT ${n1(x.pg)}% ${fmt(x.gtgt)} + TNCN ${n1(x.pp)}% ${fmt(x.tncn)} = <b>${fmt(x.due)}</b>`:'Chưa tới ngưỡng chịu thuế.'}<div class="mute" style="font-size:12px;margin-top:4px">Số tạm tính để tham khảo, không thay cho tờ khai thuế.</div></div>
   ${(()=>{const n=VC.taxNear(d.id,VC.monthKey(Date.now()),all),c=VC.monthKey(Date.now()),y=c.slice(0,4),q=y+'-Q'+Math.ceil(+c.slice(5)/3),Q=VC.drvPeriod(d.id,q,all),Y=VC.drvPeriod(d.id,y,all);
     return `${n.near?`<div class="note" id="taxNear" style="margin-top:8px;border-left:4px solid #d97706">⚠️ Thu nhập năm đã đạt ${n.pc}% ngưỡng chịu thuế (${fmt(n.lim)}). Vượt ngưỡng thì NVC tạm tính thuế GTGT và TNCN, hãy khai mã số thuế bên dưới.</div>`:''}
     <div class="row" style="margin-top:8px"><span class="mute">${esc(VC.periodName(q))}</span><span>${fmt(Q.inc)}${Q.due?' · thuế '+fmt(Q.due):''}</span></div><div class="row"><span class="mute">${esc(VC.periodName(y))}</span><span>${fmt(Y.inc)}${Y.due?' · thuế '+fmt(Y.due):''}</span></div>`})()}
   <div style="margin-top:10px"><label for="mstIn">Mã số thuế cá nhân</label><div class="inrow"><input id="mstIn" inputmode="numeric" autocomplete="off" value="${esc(d.mst||'')}" placeholder="10 hoặc 12 chữ số"><button class="btn2" id="mstGo" style="width:auto">Lưu</button></div><div class="mute" style="font-size:13px" id="mstSt">${d.mst?(d.mstSt==='ok'?'✓ NVC đã duyệt mã số thuế.':'Đang chờ NVC duyệt.'):'Dùng khi NVC kê khai thuế thay bạn.'}</div></div>
   <button class="btn2" id="mPrint" style="width:100%;margin-top:8px">🖨️ In bảng kê tháng</button></div>`}
// ===== Tab Tiền: thu nhập + đối soát với công ty =====
const PER={today:'Hôm nay',yest:'Hôm qua',week:'7 ngày',month:'Tháng này',all:'Tất cả'};
function range(p){const t=new Date().setHours(0,0,0,0),n=new Date();
  return p==='today'?[t,Infinity]:p==='yest'?[t-864e5,t]:p==='week'?[t-6*864e5,Infinity]:p==='month'?[new Date(n.getFullYear(),n.getMonth(),1).getTime(),Infinity]:[0,Infinity]}
const tDone=o=>doneAt(o)||o.t;
const plus=n=>(n>0?'+':'')+fmt(n);
function moneyTab(d,H){H=H||VC.ordersAll();
  const L=ledger(d.id,H),[a,b]=range(per),P=L.done.filter(o=>{const t=tDone(o);return t>=a&&t<b}).sort((x,y)=>tDone(y)-tDone(x));
  const M=P.map(money),S=k=>M.reduce((s,x)=>s+x[k],0);
  const rf=S('rf'),nRet=P.filter(o=>o.ret).length,fee=S('fee'),pks=P.reduce((a,o)=>a+VC.pickShare(o),0),wfs=S('wf'),tip=S('tip'),cd=S('cd'),KC=(L.kc||[]).filter(o=>o.cancel.t>=a&&o.cancel.t<b),kcs=KC.reduce((s,o)=>s+VC.pkKeepShare(o),0),inc=fee+tip+cd+kcs,cash=S('cash'),cod=S('cod'),hold=cash,rent=VC.thue.ky(d,a||1,b),net=hold-inc+rent;
  const nCash=P.filter(isCash).length,nCod=P.filter(o=>o.cod).length,km=P.reduce((s,o)=>s+(o.km||0),0);
  const bal=L.bal,left=bal-L.wait; // số còn lại sau khi trừ khoản đang chờ xác nhận
  const DS=VC.debtState(d,undefined,H);
  const hero=bal>0?`<div class="hero owe"><div class="lb">Bạn đang nợ NVC</div><div class="amt">${fmt(bal)}</div>
      <p>${TH()?'Tiền thuê xe và VAT các chuyến bạn cầm tiền':'Phí dịch vụ và VAT các chuyến bạn đã thu tiền khách'}, đã trừ các khoản NVC trả bạn. ${DS.lim>0?`Hạn mức nợ ${fmt(DS.lim)}. `:''}Vượt hạn mức${VC.EX.taiKhoan.khoaQuaNgay?' hoặc sang ngày mới còn nợ':''} thì tạm dừng nhận đơn tới khi NVC nhận được tiền.</p>
      ${L.wait>0?`<p style="margin-top:6px">⏳ Đang chờ công ty xác nhận ${fmt(L.wait)} bạn đã nộp.${left>0?` Còn phải nộp ${fmt(left)}.`:''}</p>`:''}
      <div class="hb">${left>0?`<button class="w" data-pay="1">Chuyển khoản trả nợ</button>`:''}<button data-how="1">Cách tính</button></div></div>`
   :bal<0?`<div class="hero get"><div class="lb">Số dư tài khoản</div><div class="amt">${fmt(-bal)}</div>
      <p>Thưởng và các khoản NVC trả bạn, đã trừ phí dịch vụ, VAT. Rút về ngân hàng, NVC duyệt rồi chuyển.</p>
      ${DS.wd?`<p style="margin-top:6px">⏳ Đang chờ NVC duyệt rút ${fmt(DS.wd)}.</p>`:''}
      ${L.wait<0?`<p style="margin-top:6px">⏳ Công ty đã ghi nhận chuyển ${fmt(-L.wait)}, chờ bạn kiểm tra.</p>`:''}
      <div class="hb">${DS.avail>=VC.EX.taiKhoan.rutToiThieu?'<button class="w" data-wd="1">Rút về ngân hàng</button>':''}<button data-how="1">Cách tính</button></div></div>`
   :`<div class="hero even"><div class="lb">Đối soát với công ty</div><div class="amt">Đã xong ✓</div><p>Bạn và công ty không còn nợ nhau đồng nào.</p><div class="hb"><button data-how="1">Cách tính</button></div></div>`;
  const chips=`<div class="chips" style="margin-bottom:10px">${Object.entries(PER).map(([k,v])=>`<button class="chip${k===per?' on':''}" data-per="${k}">${v}</button>`).join('')}</div>`;
  const sum=`<div class="card"><div class="row" style="align-items:baseline"><h2 style="margin:0">${PER[per]}</h2><span class="mute">${P.length} chuyến${km?` · ${String(Math.round(km*10)/10).replace('.',',')} km · ${fmt(inc/Math.max(1,km))}/km`:''}</span></div>
    <div class="box"><h3><i style="background:var(--ok)"></i>① Thu nhập của bạn</h3>
     <div class="row"><span>Cước, phí giao <span class="mute">(${TH()?'sau VAT':'sau VAT và phần NVC68'})</span></span><span>${fmt(fee-pks-wfs)}</span></div>${wfs?`
     <div class="row"><span>Phí chờ khách <span class="mute">(${TH()?'sau VAT':'sau VAT và phần NVC68'})</span></span><span>${fmt(wfs)}</span></div>`:''}${pks?`
     <div class="row"><span>Phí khách chọn bạn <span class="mute">(${TH()?'sau VAT':'sau VAT và phần NVC68'})</span></span><span>${fmt(pks)}</span></div>`:''}
     ${kcs?`<div class="row"><span>Bù khách huỷ đơn đã chọn bạn <span class="mute">(${KC.length} đơn)</span></span><span>${fmt(kcs)}</span></div>`:''}
     <div class="row"><span>Tiền bo của khách</span><span>${fmt(tip)}</span></div>
     <div class="row"><span>Phí thu hộ <span class="mute">(${nCod} đơn)</span></span><span>${fmt(cd)}</span></div>
     <div class="row tot"><span>Tổng thu nhập</span><span class="c-in">${fmt(inc)}</span></div></div>
    <div class="box"><h3><i style="background:#d9480f"></i>② Tiền cước bạn đã thu của khách</h3>
     <div class="row"><span>Cước khách trả thẳng cho bạn <span class="mute">(${nCash} đơn)</span></span><span>${fmt(cash-rf)}</span></div>
     
     ${rf?`<div class="row"><span>Cước chiều về hoàn hàng <span class="mute">(${nRet} đơn)</span></span><span>${fmt(rf)}</span></div>`:''}
     <div class="row tot"><span>Tổng tiền đang cầm</span><span class="c-hold">${fmt(hold)}</span></div></div>
    ${cod?`<div class="box"><h3><i style="background:var(--mute)"></i>Thu hộ (không qua công ty)</h3><div class="row"><span>Bạn ứng cho người gửi rồi thu lại của người nhận <span class="mute">(${nCod} đơn)</span></span><span>${fmt(cod)}</span></div><p class="mute" style="margin:2px 0 0;font-size:13px">Tiền này đi thẳng từ người nhận về bạn, không tính vào đối soát.</p></div>`:''}
    ${rent?`<div class="box"><div class="row tot"><span>Tiền thuê xe NVC68</span><span class="c-hold">${fmt(rent)}</span></div></div>`:''}
    <div class="box res"><div class="row" style="align-items:center"><span><b>③ Kết quả ${PER[per].toLowerCase()}</b><br><span class="mute">② tiền đang cầm − ① thu nhập${rent?' + tiền thuê xe':''}</span></span>
     <span style="text-align:right">${net>0?`<span class="mute">Nộp công ty</span><br><span class="amt2 c-hold">${fmt(net)}</span>`:net<0?`<span class="mute">Công ty trả bạn</span><br><span class="amt2 c-in">${fmt(-net)}</span>`:`<span class="amt2">0 đ</span>`}</span></div></div>
    ${per!=='all'?`<p class="mute" style="margin:8px 0 0;font-size:13px">Số ở khung màu phía trên là tổng tất cả các ngày, đã trừ các lần nộp/nhận tiền.</p>`:''}</div>`;
  // Danh sách ngày trong khoảng đang chọn: bấm ngày nào thì thẻ trên cùng mở ngày đó, liệt kê từng chuyến
  const G=new Map();P.forEach(o=>{const k=d0(tDone(o)),g=G.get(k)||[0,0];g[0]++;g[1]+=money(o).inc;G.set(k,g)});
  const list=G.size&&per!=='today'&&per!=='yest'?`<div class="card" id="dyL"><h2>Từng ngày</h2>${[...G].map(([k,g])=>`<button class="ctr" data-dy="${k}"><span class="ctm"><b>${dm(k)}</b><small>${g[0]} chuyến</small></span><b class="ok">+${fmt(g[1])}</b><i>›</i></button>`).join('')}</div>`:'';
  const ST={'Chờ xác nhận':'st-wait','Chờ duyệt rút':'st-wait','Đã xác nhận':'st-ok','Từ chối':'st-no'};
  const hist=`<div class="card"><h2>Lịch sử nộp / nhận tiền</h2>${L.S.map(x=>`<div class="stl"><span><b>${x.a>0?'Bạn trả NVC':x.how==='Rút về ngân hàng'?'Rút về ngân hàng':x.a<0?'NVC trả bạn':'Chốt bảng kê'}</b><br><span class="mute">${when(x.t)} · ${esc(x.how||'')}${x.note?' · '+esc(x.note):''}</span></span>
     <span style="text-align:right"><b>${fmt(Math.abs(x.a))}</b><br><span class="${ST[x.st]||''}" style="font-size:13px;font-weight:700">${esc(x.st)}</span></span></div>`).join('')||'<p class="mute" style="margin:0">Chưa có lần nộp hoặc nhận tiền nào.</p>'}</div>`;
  const WK=[0,1,2,3,4,5].map(i=>VC.weekStmt(d.id,VC.weekOf(Date.now())-i*7*864e5,H)).filter(r=>r.trips||r.keep||r.shift||r.rent);
  const stm=`<div class="card"><div class="row" style="align-items:center"><h2 style="margin:0">🧾 Bảng kê tuần</h2>${WK.length?'<span style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn2" id="myCsv" style="min-height:36px">⬇️ Tải CSV</button><button class="btn2" id="myCsvM" style="min-height:36px">⬇️ CSV theo tháng</button></span>':''}</div>
   ${WK.map(r=>`<div class="stl"><span><b>Tuần ${esc(VC.weekTxt(r.wk))}</b><br><span class="mute">${r.trips} chuyến · cước ${fmt(r.cuoc+r.other)}${r.pick?' · khách chọn '+fmt(r.pick):''}${r.keep?' · bù huỷ '+fmt(r.keep):''}${r.wait?' · phí chờ '+fmt(r.wait):''}${r.bonus?' · thưởng '+fmt(r.bonus):''}${r.shift?' · thưởng ca '+fmt(r.shift):''}${r.claim?' · trừ bồi thường −'+fmt(r.claim):''}${r.lost?' · bị hoàn −'+fmt(r.lost):''}${r.tip?' · bo '+fmt(r.tip):''}${r.rent?' · tiền thuê xe '+fmt(r.rent):''}</span></span>
     <span style="text-align:right"><b>${fmt(r.inc)}</b><br><span class="${r.done?'st-ok':'st-wait'}" style="font-size:13px;font-weight:700">${r.done?'✅ NVC đã thanh toán':r.net>=0?'Chưa đối soát':'⏳ Chờ NVC trả'}</span></span></div>`).join('')||'<p class="mute" style="margin:0">Chưa có tuần nào có chuyến.</p>'}</div>`;
  const wk=VC.weekOf(Date.now()),nw=L.done.filter(o=>VC.weekOf(tDone(o))===wk).length,bn=VC.bonusFor(nw),nx=VC.bonusNext(nw),T=VC.EX.thuongTuan,goal=nx?nx.at:T.moc2,pct=Math.min(100,Math.round(nw/Math.max(1,goal)*100));
  const bonus=`<div class="card bonus"><h2>🏆 Thưởng tuần này</h2>
   <div class="bbar" role="progressbar" aria-valuemin="0" aria-valuemax="${goal}" aria-valuenow="${nw}" aria-label="Số chuyến tuần này"><i style="width:${pct}%"></i><span class="bm" style="left:${Math.round(T.moc1/Math.max(1,T.moc2)*100)}%"></span></div>
   <div class="row" style="margin-top:6px"><span><b>${nw} chuyến</b> · tuần ${esc(VC.weekTxt(wk))}</span><span>${bn?`<b class="ok">Đã đạt ${fmt(bn)}</b>`:''}</span></div>
   <p class="mute" style="margin:4px 0 0">${nx?`Còn <b>${nx.need} chuyến</b> nữa đạt mốc ${nx.at} chuyến, thưởng <b>${fmt(nx.a)}</b>.`:`Bạn đã đạt mốc cao nhất tuần này.`} Mốc thưởng: ${T.moc1} chuyến ${fmt(T.thuong1)} · ${T.moc2} chuyến ${fmt(T.thuong2)}. Thưởng cộng vào bảng kê tuần, NVC trả khi đối soát.</p>
   ${L.bonus?`<p class="mute" style="margin:4px 0 0">Tổng thưởng tuần${L.shift?' và thưởng ca trực':''} đã đạt từ trước tới nay: <b>${fmt(L.bonus)}</b>.</p>`:''}</div>`;
  return hero+(TH()?'':bonus+shCard(d))+chips+sum+stm+list+hist;
}
// ===== Thu nhập theo ngày: trên cùng là tổng, dưới là từng chuyến, bấm vào chuyến thì xem bảng chia tiền =====
let dy=0; // 0 = hôm nay
const d0=t=>new Date(t).setHours(0,0,0,0),p2=n=>String(n).padStart(2,'0'),dm=t=>{const x=new Date(t);return p2(x.getDate())+'/'+p2(x.getMonth()+1)+'/'+x.getFullYear()},hm=t=>{const x=new Date(t);return p2(x.getHours())+':'+p2(x.getMinutes())},dAdd=(t,n)=>{const x=new Date(t);x.setDate(x.getDate()+n);return d0(x)};
// P khách trả · dis NVC giảm cho khách (NVC chịu) · vat nằm trong giá · nvc phần NVC68 · drv phần tài xế (chưa kể tiền bo)
function split(o){const x=money(o),rfd=o.pkRf&&o.pkRf.st==='Đã hoàn',pk=o.pickFee&&!o.pickRef&&o.dId===o.want,P=o.total+x.rf+((o.wait&&o.wait.fee)||0)-(rfd&&pk?o.pickFee:0),dis=(o.disc||0)-(o.hmTx||0)+(pk&&!rfd?o.pickDisc||0:0),drv=x.fee+x.cd,nvc=P+dis-x.vat-drv;
  return {...x,P,dis,drv,nvc,own:x.cd+(o.bot||0),p20:Math.abs(nvc-(P+dis-(o.codFee||0)-(o.bot||0))*FEE)<=600}}
const tb=(a,b,c)=>`<div class="ctl${c?' '+c:''}"><span>${a}</span><b>${b}</b></div>`;
const cutTb=(z,vt)=>`<div class="ctb"><div class="ctl cth"><span>Khoản mục</span><span>Số tiền</span></div>${z.dis?tb('Giá chuyến',fmt(z.P+z.dis))+tb('NVC68 giảm cho khách','−'+fmt(z.dis)):''}${tb('Khách hàng thanh toán',fmt(z.P))}${z.vat?tb(vt?`VAT ${vt}% nằm trong giá`:'VAT nằm trong giá',fmt(z.vat)):''}${Math.abs(z.nvc)<2?'':tb(z.p20?`NVC68 hưởng ${Math.round(FEE*100)}%`:'NVC68 hưởng',fmt(z.nvc),'ctn')}<div class="ctl ctd"><span><b>Tài xế hưởng</b><small>Trước thuế TNCN và các nghĩa vụ khác</small></span><b>${fmt(z.drv)}</b></div></div>`;
function dayCard(d,H){H=H||VC.ordersAll();const t0=d0(Date.now()),a=dy&&dy<t0?dy:t0,b=dAdd(a,1),L=VC.drvDone(d.id,H).filter(o=>tDone(o)>=a&&tDone(o)<b).sort((x,y)=>tDone(y)-tDone(x)),Z=L.map(split),S=k=>Z.reduce((s,x)=>s+x[k],0),
    kc=H.filter(o=>o.cancel&&o.pkKeep&&o.dId===d.id&&o.cancel.t>=a&&o.cancel.t<b).reduce((s,o)=>s+VC.pkKeepShare(o),0),inc=S('inc')+kc,now=a===t0;
  return `<div class="card" id="dyC"><style>.dyh{display:flex;align-items:center;gap:8px}.dyh>div{flex:1;text-align:center}.dyh button{width:44px;min-height:44px;padding:0;font-size:22px}.dyt{text-align:center;margin:8px 0}.dyt b{display:block;font-size:34px;line-height:1.2;color:var(--ok);white-space:nowrap}.ctr{display:flex;align-items:center;gap:10px;width:100%;min-height:56px;padding:8px 0;border:0;border-top:1px solid var(--line);background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}.ctr>.ok{white-space:nowrap}.ctr>i{font-style:normal;font-size:20px;color:var(--mute)}.ctm{flex:1;min-width:0}.ctm b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.ctm small{display:block}.ctm small{color:var(--mute);font-size:13px}.ctl{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 4px;border-top:1px solid var(--line)}.ctl>:last-child{white-space:nowrap;flex:none}.ctl>span:first-child{min-width:0}.cth{border:0;padding:4px;font-size:13px;font-weight:700;color:var(--mute)}.ctn>b{color:var(--brand)}.ctd{background:light-dark(#dcf7ea,#123d2b);color:light-dark(#065f46,#8ff0c4);border:0;border-radius:12px;padding:12px}.ctd small{display:block;font-size:13px}.ctd>b{font-size:22px}</style>
   <div class="dyh"><button class="btn2" data-dy="${dAdd(a,-1)}" aria-label="Ngày trước">‹</button><div><b>${now?'Hôm nay':a===dAdd(t0,-1)?'Hôm qua':'Ngày'}</b> <span>${dm(a)}</span></div><button class="btn2" data-dy="${b}" aria-label="Ngày sau"${now?' disabled':''}>›</button></div>
   <div class="dyt"><span class="mute">${now?'Hôm nay bạn kiếm được':'Ngày này bạn kiếm được'}</span><b id="dyI">${fmt(inc)}</b><span class="mute">${L.length} chuyến đã xong</span></div>
   ${L.length?`<details><summary style="cursor:pointer;font-weight:700;min-height:44px;display:flex;align-items:center">Tổng chia tiền cả ngày ▾</summary>${cutTb({P:S('P'),dis:S('dis'),vat:S('vat'),nvc:S('nvc'),drv:S('drv'),p20:0})}${S('tip')?tb('Tiền bo của khách','+'+fmt(S('tip'))):''}${S('cl')?tb('Trừ bồi thường hàng','−'+fmt(S('cl'))):''}</details>`:''}${kc?tb('Bù khách huỷ đơn đã chọn bạn','+'+fmt(kc)):''}
   ${L.map((o,i)=>`<button class="ctr" data-ct="${esc(o.id)}"><span class="ctm"><b>${L.length-i}. <span data-raw>${esc(o.from)}</span> → <span data-raw>${esc(o.to)}</span></b><small>${hm(tDone(o))} · ${esc(o.id)}</small></span><b class="ok">+${fmt(Z[i].inc)}</b><i>›</i></button>`).join('')||'<p class="mute" style="margin:0;text-align:center">Chưa có chuyến nào xong trong ngày này.</p>'}</div>`}
function tripSheet(id){const o=VC.ordersAll().find(x=>x.id===id);if(!o)return;const z=split(o),km=String(o.km||0).replace('.',',');
  sheet(`<h2 style="margin:0">Chi tiết chuyến</h2><p class="mute" style="margin:2px 0 8px"><span>${esc(o.id)} · ${hm(tDone(o))} ${dm(tDone(o))} · ${km} km</span><br><span data-raw>${esc(o.from)} → ${esc(o.to)}</span></p>
   ${o.want===o.dId&&o.pickFee&&!o.pickRef?'<p style="margin:0 0 6px">⭐ Khách chọn bạn</p>':''}<div id="ctT">${cutTb(z,o.vt)}</div>
   ${z.dis?'<p class="mute" style="font-size:13px;margin:8px 0 0">NVC68 chịu phần giảm giá. Bạn vẫn hưởng theo giá chưa giảm.</p>':''}${z.own?tb('Trong đó phí thu hộ, BOT bạn nhận đủ',fmt(z.own)):''}${z.tip?tb('Tiền bo của khách','+'+fmt(z.tip)):''}${z.cl?tb('Trừ bồi thường hàng','−'+fmt(z.cl)):''}${z.tip||z.cl?tb('<b>Tổng bạn nhận</b>',fmt(z.inc)):''}
   ${o.vt||o.thue?'':'<p class="mute" style="font-size:13px;margin:8px 0 0">Chuyến đặt trước khi có cách chia mới: bạn hưởng 80%, không tách VAT.</p>'}
   <div class="mline" style="margin-top:12px"><div>Bạn thu<b class="c-hold">${fmt(z.hold)}</b></div><div>Bạn được<b class="c-in">${fmt(z.inc)}</b></div><div>${z.net>0?'Nộp công ty':z.net<0?'Công ty trả':'Chênh lệch'}<b>${fmt(Math.abs(z.net))}</b></div></div>
   <button class="btn2" id="ctX" style="width:100%;margin-top:12px">Đóng</button>`,r=>{r.querySelector('#ctX').onclick=()=>closeSheet()})}
document.addEventListener('click',e=>{const b=e.target.closest('[data-dy],[data-ct]');if(!b||b.disabled)return;if(b.dataset.ct){tripSheet(b.dataset.ct);return}
  dy=+b.dataset.dy;if(dy>=d0(Date.now()))dy=0;app();if(b.closest('#dyL')){const c=$('dyC');if(c)c.scrollIntoView({block:'start'})}});
function howSheet(){sheet(`<h2>Tiền được tính thế nào?</h2>
  <div class="box"><h3><i style="background:var(--ok)"></i>Bạn được hưởng</h3><p style="margin:0">Khách trả bao nhiêu thì tách VAT ${VT()}% đã nằm trong giá, ${TH()?'phần còn lại là của bạn, không trừ hoa hồng':`NVC68 hưởng ${Math.round(FEE*100)}% tổng tiền, phần còn lại là của bạn`}. Tính trên giá gốc, kể cả khi khách dùng mã giảm giá. Tiền bo và phí thu hộ bạn hưởng 100%.</p>${cutTb({P:1e5,dis:0,vat:1e5-NV(1e5)-(TH()?0:2e4),nvc:TH()?0:2e4,drv:NV(1e5),p20:1},VT())}</div>
  <div class="box"><h3><i style="background:#d9480f"></i>Tiền bạn cầm</h3><p style="margin:0">Khi khách trả <b>tiền mặt</b> hoặc <b>chuyển khoản cho bạn</b>, bạn giữ tiền cước.<br>Công ty không giữ tiền của khách. Riêng khách doanh nghiệp có hợp đồng trả công ty theo tháng, công ty trả lại phần của bạn.</p></div>
  <div class="box"><h3><i style="background:var(--mute)"></i>Thu hộ (COD)</h3><p style="margin:0">Công ty không giữ tiền hàng. Bạn <b>ứng trước</b> tiền hàng cho người gửi lúc lấy hàng, rồi <b>thu lại</b> của người nhận. Bạn được hưởng phí thu hộ: đến 1.000.000 đ là 30.000 đ, đến 2.000.000 đ là 50.000 đ.<br></p></div>
  <div class="box"><h3><i style="background:#b45309"></i>Người nhận không nhận hàng</h3><p style="margin:0">Bấm <b>Người nhận không nhận hàng</b>, mang hàng về người gửi. Người gửi trả bạn <b>cước chiều về</b> (bằng cước chính của đơn) bằng tiền mặt, cộng cước chiều đi nếu đơn là Người nhận trả, và trả lại tiền thu hộ bạn đã ứng. Cước chiều về chia như cước thường.</p></div>
  <div class="box res"><h3>Đối soát</h3><p style="margin:0">Tiền bạn cầm − thu nhập của bạn${TH()?' + tiền thuê xe':''}:<br>• Ra số <b>dương</b> → bạn nộp phần đó cho công ty.<br>• Ra số <b>âm</b> → công ty chuyển phần đó cho bạn.</p></div>
  <h3 style="margin:14px 0 4px">Ví dụ một ngày</h3>
  <div class="row"><span>Đơn 1: khách trả tiền mặt 100.000 đ</span><span>cầm 100.000 đ</span></div>
  <div class="row"><span>Đơn 2: khách chuyển khoản cho bạn 80.000 đ (cước 50.000 đ + phí thu hộ 30.000 đ), thu hộ 300.000 đ</span><span>cầm 80.000 đ</span></div>
  <div class="row"><span>Thu nhập: phần bạn hưởng của 150.000 đ + phí thu hộ 30.000 đ</span><span>${fmt(NV(15e4)+3e4)}</span></div>
  <div class="row" style="font-weight:800"><span>Kết quả: tiền cầm − thu nhập</span><span>bạn nộp công ty ${fmt(15e4-NV(15e4))}</span></div>
  <p class="mute" style="font-size:13px">300.000 đ thu hộ: bạn đưa người gửi lúc lấy hàng, thu lại của người nhận, không tính vào đây.</p>`)}
function paySheet(d){const L=ledger(d.id),left=Math.max(0,L.bal-L.wait),b=CTY.nganHang,info=`TX ${d.id} ${d.ph}`;
  sheet(`<h2>Trả nợ cho NVC68</h2><p class="mute" style="margin:0">Còn nợ <b>${fmt(left)}</b></p>
   <div class="box"><h3>Chuyển khoản vào tài khoản công ty</h3>
    <label for="payAmt" style="margin-top:0">Số tiền chuyển</label><input id="payAmt" inputmode="numeric" value="${left}">
    <img class="qr" id="payQr" src="${esc(qrPay(b,left,info))}" alt="Mã QR chuyển khoản trả nợ cho NVC68">
    <div class="row"><span class="mute">Ngân hàng</span><span style="white-space:normal;text-align:right">${esc(b.ten)}</span></div>
    <div class="row"><span class="mute">Số tài khoản</span><span><b>${esc(b.soTk)}</b></span></div>
    <div class="row"><span class="mute">Chủ tài khoản</span><span style="white-space:normal;text-align:right">${esc(b.chuTk)}</span></div>
    <div class="row"><span class="mute">Nội dung</span><span><b>${esc(info)}</b></span></div>
    <div class="err" id="payE"></div><button class="btn1" id="payDone" style="margin-top:8px">Tôi đã chuyển khoản</button>
    <p class="mute" style="margin:6px 0 0;font-size:13px">NVC kiểm tra tài khoản rồi xác nhận. Trong lúc chờ, khoản này hiện là "Chờ xác nhận". Đang tạm dừng nhận đơn vì nợ thì NVC xác nhận xong là nhận đơn lại được.</p></div>`,r=>{
    const amt=()=>+String(r.querySelector('#payAmt').value).replace(/\D/g,'')||0;
    r.querySelector('#payAmt').oninput=()=>{r.querySelector('#payQr').src=qrPay(b,amt(),info)};
    r.querySelector('#payDone').onclick=()=>{const v=amt();if(v<1000){r.querySelector('#payE').textContent='Nhập số tiền đã chuyển.';return}
      const co=ledger(d.id).S.some(x=>x.bk&&!x.rp&&x.a===v&&Date.now()-x.t<1728e5);addSettle(d.id,{a:v,how:'Chuyển khoản',st:'Chờ xác nhận',note:'Nội dung: '+info});closeSheet();toast(co?`NVC đã nhận được ${fmt(v)}, đã trừ vào nợ`:'Đã gửi, chờ công ty xác nhận '+fmt(v),co?4000:2500);app()}})}
const S=f=>(...a)=>{sync();return f(...a)};
return {day:S(dayCard),claim:S(claimCard),soon:S(cfgSoonD),inv:S(invMine),money:S(moneyTab),month:S(monthCard),how:S(howSheet),pay:S(paySheet)}};
