// NVC – tab Tiền của app tài xế: thu nhập, đối soát, bảng kê, thuế tạm tính, trả nợ, cách tính.
// Tách khỏi driver.html cho nhẹ: driver.html gọi VC.tt(X) khi mở tab Tiền (tải sẵn lúc rảnh). X.per, X.mk, X.cty đọc giá trị đang chọn.
if(window.VCEN)VCEN.P.unshift([/^([▲▼]) (\d+)% so với tháng trước \((.*)\)$/,'$1 $2% vs last month ($3)']);
VC.tt=X=>{const {$,esc,fmt,FEE,when,day,money,isCash,ledger,addSettle,qrPay,doneAt}=VC,{sheet,closeSheet,toast,app,etaTag,shCard}=X;let per,mk,CTY;const sync=()=>{per=X.per();mk=X.mk();CTY=X.cty()};
function cfgSoonD(d,H){const n=VC.srv&&VC.srv.cfgNext&&VC.srv.cfgNext(),now=Date.now();if(!n||!(n.at>now)||n.at-now>7*864e5)return '';
  const L=H.filter(o=>o.dId===d.id&&!o.cancel&&o.s===4&&o.t>now-14*864e5),pct=n.pct,av=L.length?L.reduce((s,o)=>s+(+(o.sub||o.total)||0),0)/L.length:0,e=pct!=null&&av?Math.round(av*0.8*pct/100/500)*500:0;
  const l=n.at-now,lt=l<36e5?Math.max(1,Math.round(l/6e4))+' phút':l<864e5?Math.round(l/36e5)+' giờ':Math.round(l/864e5)+' ngày';
  return `<div class="note" id="cfgSoonD" role="status" style="margin:0 0 12px">⏰ Giá cước mới từ ${when(n.at)} (còn ${lt})${pct!=null?`: cước ${pct>=0?'tăng':'giảm'} khoảng ${String(Math.abs(pct)).replace('.',',')}%`:''}${e?`, thu nhập dự kiến ${e>0?'+':'−'}${fmt(Math.abs(e))}/cuốc`:''}.</div>`}
function invMine(d,H){const z=VC.drivers().find(x=>x.id===d.id),now=Date.now(),L=((z&&z.idleLog)||[]).filter(e=>e.inv&&e.t>now-7*864e5&&Array.isArray(e.p));if(!L.length)return '';
  const hit=e=>H.some(o=>o.dId===d.id&&!o.cancel&&o.ts&&o.ts[1]>=e.t&&o.ts[1]<=e.t+18e5&&VC.geoOk(o)&&VC.hav(o.gp[0],e.p)<=1.5),yes=L.filter(e=>e.ans==='go'),hy=yes.filter(hit).length;
  return `<div class="note" id="invMine" style="margin:0 0 12px">📍 7 ngày qua NVC mời bạn tới khu đông <b>${L.length}</b> lần, bạn nhận lời <b>${yes.length}</b> lần${yes.length?`, có đơn sau khi tới <b>${hy}</b> lần`:''}. Tổng cộng có đơn ở khu được mời ${L.filter(hit).length}/${L.length} lần.</div>`}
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
  const rf=S('rf'),nRet=P.filter(o=>o.ret).length,fee=S('fee'),pks=P.reduce((a,o)=>a+VC.pickShare(o),0),wfs=S('wf'),tip=S('tip'),cd=S('cd'),KC=(L.kc||[]).filter(o=>o.cancel.t>=a&&o.cancel.t<b),kcs=KC.reduce((s,o)=>s+VC.pkKeepShare(o),0),inc=fee+tip+cd+kcs,cash=S('cash'),cod=S('cod'),hold=cash,net=hold-inc;
  const nCash=P.filter(isCash).length,nCod=P.filter(o=>o.cod).length,km=P.reduce((s,o)=>s+(o.km||0),0);
  const bal=L.bal,left=bal-L.wait; // số còn lại sau khi trừ khoản đang chờ xác nhận
  const DS=VC.debtState(d,undefined,H);
  const hero=bal>0?`<div class="hero owe"><div class="lb">Bạn đang nợ NVC</div><div class="amt">${fmt(bal)}</div>
      <p>Hoa hồng của các chuyến khách trả tiền mặt, đã tự trừ thu nhập từ chuyến khách trả qua app. ${DS.lim>0?`Hạn mức nợ ${fmt(DS.lim)}. `:''}Vượt hạn mức${VC.EX.taiKhoan.khoaQuaNgay?' hoặc sang ngày mới còn nợ':''} thì tạm dừng nhận đơn tới khi NVC nhận được tiền.</p>
      ${L.wait>0?`<p style="margin-top:6px">⏳ Đang chờ công ty xác nhận ${fmt(L.wait)} bạn đã nộp.${left>0?` Còn phải nộp ${fmt(left)}.`:''}</p>`:''}
      <div class="hb">${left>0?`<button class="w" data-pay="1">Chuyển khoản trả nợ</button>`:''}<button data-how="1">Cách tính</button></div></div>`
   :bal<0?`<div class="hero get"><div class="lb">Số dư tài khoản</div><div class="amt">${fmt(-bal)}</div>
      <p>Thu nhập từ các chuyến khách trả qua app (ví, chuyển khoản, thẻ) và tiền bo, đã trừ hoa hồng chuyến tiền mặt. Rút về ngân hàng, NVC duyệt rồi chuyển.</p>
      ${DS.wd?`<p style="margin-top:6px">⏳ Đang chờ NVC duyệt rút ${fmt(DS.wd)}.</p>`:''}
      ${L.wait<0?`<p style="margin-top:6px">⏳ Công ty đã ghi nhận chuyển ${fmt(-L.wait)}, chờ bạn kiểm tra.</p>`:''}
      <div class="hb">${DS.avail>=VC.EX.taiKhoan.rutToiThieu?'<button class="w" data-wd="1">Rút về ngân hàng</button>':''}<button data-how="1">Cách tính</button></div></div>`
   :`<div class="hero even"><div class="lb">Đối soát với công ty</div><div class="amt">Đã xong ✓</div><p>Bạn và công ty không còn nợ nhau đồng nào.</p><div class="hb"><button data-how="1">Cách tính</button></div></div>`;
  const chips=`<div class="chips" style="margin-bottom:10px">${Object.entries(PER).map(([k,v])=>`<button class="chip${k===per?' on':''}" data-per="${k}">${v}</button>`).join('')}</div>`;
  const sum=`<div class="card"><div class="row" style="align-items:baseline"><h2 style="margin:0">${PER[per]}</h2><span class="mute">${P.length} chuyến${km?` · ${String(Math.round(km*10)/10).replace('.',',')} km · ${fmt(inc/Math.max(1,km))}/km`:''}</span></div>
    <div class="box"><h3><i style="background:var(--ok)"></i>① Thu nhập của bạn</h3>
     <div class="row"><span>Phí giao (bạn hưởng ${Math.round((1-FEE)*100)}%)</span><span>${fmt(fee-pks-wfs)}</span></div>${wfs?`
     <div class="row"><span>Phí chờ khách <span class="mute">(sau hoa hồng)</span></span><span>${fmt(wfs)}</span></div>`:''}${pks?`
     <div class="row"><span>Phí khách chọn bạn <span class="mute">(sau hoa hồng)</span></span><span>${fmt(pks)}</span></div>`:''}
     ${kcs?`<div class="row"><span>Bù khách huỷ đơn đã chọn bạn <span class="mute">(${KC.length} đơn)</span></span><span>${fmt(kcs)}</span></div>`:''}
     <div class="row"><span>Tiền bo của khách</span><span>${fmt(tip)}</span></div>
     <div class="row"><span>Phí thu hộ <span class="mute">(${nCod} đơn)</span></span><span>${fmt(cd)}</span></div>
     <div class="row tot"><span>Tổng thu nhập</span><span class="c-in">${fmt(inc)}</span></div></div>
    <div class="box"><h3><i style="background:#d9480f"></i>② Tiền cước bạn đã thu của khách</h3>
     <div class="row"><span>Cước khách trả tiền mặt <span class="mute">(${nCash} đơn)</span></span><span>${fmt(cash-rf)}</span></div>
     
     ${rf?`<div class="row"><span>Cước chiều về hoàn hàng <span class="mute">(${nRet} đơn)</span></span><span>${fmt(rf)}</span></div>`:''}
     <div class="row tot"><span>Tổng tiền đang cầm</span><span class="c-hold">${fmt(hold)}</span></div></div>
    ${cod?`<div class="box"><h3><i style="background:var(--mute)"></i>Thu hộ (không qua công ty)</h3><div class="row"><span>Bạn ứng cho người gửi rồi thu lại của người nhận <span class="mute">(${nCod} đơn)</span></span><span>${fmt(cod)}</span></div><p class="mute" style="margin:2px 0 0;font-size:13px">Tiền này đi thẳng từ người nhận về bạn, không tính vào đối soát.</p></div>`:''}
    <div class="box res"><div class="row" style="align-items:center"><span><b>③ Kết quả ${PER[per].toLowerCase()}</b><br><span class="mute">② tiền đang cầm − ① thu nhập</span></span>
     <span style="text-align:right">${net>0?`<span class="mute">Nộp công ty</span><br><span class="amt2 c-hold">${fmt(net)}</span>`:net<0?`<span class="mute">Công ty trả bạn</span><br><span class="amt2 c-in">${fmt(-net)}</span>`:`<span class="amt2">0 đ</span>`}</span></div></div>
    ${per!=='all'?`<p class="mute" style="margin:8px 0 0;font-size:13px">Số ở khung màu phía trên là tổng tất cả các ngày, đã trừ các lần nộp/nhận tiền.</p>`:''}</div>`;
  // Danh sách chuyến, nhóm theo ngày
  const G={};P.forEach(o=>{const k=day(tDone(o));(G[k]=G[k]||[]).push(o)});
  const list=`<div class="card"><h2>Từng chuyến</h2>${Object.entries(G).map(([k,a])=>{const n=a.reduce((s,o)=>s+money(o).net,0),e=a.reduce((s,o)=>s+money(o).inc,0);
    return `<div class="dayh"><span>${k}</span><span>Thu nhập ${fmt(e)} · ${n>0?'nộp '+fmt(n):n<0?'nhận '+fmt(-n):'cân bằng'}</span></div>`+a.map(o=>{const x=money(o);
     return `<div class="trip"><div class="row" style="flex-wrap:wrap;gap:4px 8px"><b>${esc(o.id)} ${o.ret?'<span class="tag cash">Hoàn hàng</span> ':''}<span class="tag ${isCash(o)?'cash':'online'}">${isCash(o)?(o.pay==='Người nhận trả'?'Người nhận trả tiền mặt':'Tiền mặt'):'Khách trả qua app'}</span>${etaTag(o)}${o.want===d.id&&!o.pickRef?' <span class="tag pk">⭐ Khách chọn bạn</span>':''}</b><b class="ok">+${fmt(x.inc)}</b></div>
      <div class="mute">${when(tDone(o))} · ${esc(o.from)} → ${esc(o.to)}</div>
      <div class="mline"><div>Bạn thu<b class="c-hold">${fmt(x.hold)}</b></div><div>Bạn được<b class="c-in">${fmt(x.inc)}</b></div><div>${x.net>0?'Nộp công ty':x.net<0?'Công ty trả':'Chênh lệch'}<b>${fmt(Math.abs(x.net))}</b></div></div>
      <div class="mute" style="font-size:13px;margin-top:4px">Phí giao ${fmt(o.total+(o.disc||0)-(o.codFee||0))}${o.disc?` (khách được giảm ${fmt(o.disc)}, công ty chịu)`:''} · bạn hưởng ${fmt(x.fee)}${x.tip?` · bo ${fmt(x.tip)}`:''}${x.cod?` · thu hộ ${fmt(x.cod)} (phí +${fmt(x.cd)} cho bạn)`:''}${x.rf?` · cước chiều về ${fmt(x.rf)} (người gửi trả tiền mặt)`:''}${o.want===d.id&&!o.pickRef&&o.pickFee?` · gồm phí khách chọn bạn ${fmt(o.pickFee)} (bạn hưởng ${fmt(VC.pickShare(o))})`:''}${o.rate?` · ★${o.rate.star}`:''}</div></div>`}).join('')}).join('')||'<p class="mute" style="margin:0">Chưa có chuyến nào trong khoảng này.</p>'}</div>`;
  const ST={'Chờ xác nhận':'st-wait','Chờ duyệt rút':'st-wait','Đã xác nhận':'st-ok','Từ chối':'st-no'};
  const hist=`<div class="card"><h2>Lịch sử nộp / nhận tiền</h2>${L.S.map(x=>`<div class="stl"><span><b>${x.a>0?'Bạn trả NVC':x.how==='Rút về ngân hàng'?'Rút về ngân hàng':x.a<0?'NVC trả bạn':'Chốt bảng kê'}</b><br><span class="mute">${when(x.t)} · ${esc(x.how||'')}${x.note?' · '+esc(x.note):''}</span></span>
     <span style="text-align:right"><b>${fmt(Math.abs(x.a))}</b><br><span class="${ST[x.st]||''}" style="font-size:13px;font-weight:700">${esc(x.st)}</span></span></div>`).join('')||'<p class="mute" style="margin:0">Chưa có lần nộp hoặc nhận tiền nào.</p>'}</div>`;
  const WK=[0,1,2,3,4,5].map(i=>VC.weekStmt(d.id,VC.weekOf(Date.now())-i*7*864e5,H)).filter(r=>r.trips||r.keep||r.shift);
  const stm=`<div class="card"><div class="row" style="align-items:center"><h2 style="margin:0">🧾 Bảng kê tuần</h2>${WK.length?'<span style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn2" id="myCsv" style="min-height:36px">⬇️ Tải CSV</button><button class="btn2" id="myCsvM" style="min-height:36px">⬇️ CSV theo tháng</button></span>':''}</div>
   ${WK.map(r=>`<div class="stl"><span><b>Tuần ${esc(VC.weekTxt(r.wk))}</b><br><span class="mute">${r.trips} chuyến · cước ${fmt(r.cuoc+r.other)}${r.pick?' · khách chọn '+fmt(r.pick):''}${r.keep?' · bù huỷ '+fmt(r.keep):''}${r.wait?' · phí chờ '+fmt(r.wait):''}${r.bonus?' · thưởng '+fmt(r.bonus):''}${r.shift?' · thưởng ca '+fmt(r.shift):''}${r.claim?' · trừ bồi thường −'+fmt(r.claim):''}${r.lost?' · bị hoàn −'+fmt(r.lost):''}${r.tip?' · bo '+fmt(r.tip):''}</span></span>
     <span style="text-align:right"><b>${fmt(r.inc)}</b><br><span class="${r.done?'st-ok':'st-wait'}" style="font-size:13px;font-weight:700">${r.done?'✅ NVC đã thanh toán':r.net>=0?'Chưa đối soát':'⏳ Chờ NVC trả'}</span></span></div>`).join('')||'<p class="mute" style="margin:0">Chưa có tuần nào có chuyến.</p>'}</div>`;
  const wk=VC.weekOf(Date.now()),nw=L.done.filter(o=>VC.weekOf(tDone(o))===wk).length,bn=VC.bonusFor(nw),nx=VC.bonusNext(nw),T=VC.EX.thuongTuan,goal=nx?nx.at:T.moc2,pct=Math.min(100,Math.round(nw/Math.max(1,goal)*100));
  const bonus=`<div class="card bonus"><h2>🏆 Thưởng tuần này</h2>
   <div class="bbar" role="progressbar" aria-valuemin="0" aria-valuemax="${goal}" aria-valuenow="${nw}" aria-label="Số chuyến tuần này"><i style="width:${pct}%"></i><span class="bm" style="left:${Math.round(T.moc1/Math.max(1,T.moc2)*100)}%"></span></div>
   <div class="row" style="margin-top:6px"><span><b>${nw} chuyến</b> · tuần ${esc(VC.weekTxt(wk))}</span><span>${bn?`<b class="ok">Đã đạt ${fmt(bn)}</b>`:''}</span></div>
   <p class="mute" style="margin:4px 0 0">${nx?`Còn <b>${nx.need} chuyến</b> nữa đạt mốc ${nx.at} chuyến, thưởng <b>${fmt(nx.a)}</b>.`:`Bạn đã đạt mốc cao nhất tuần này.`} Mốc thưởng: ${T.moc1} chuyến ${fmt(T.thuong1)} · ${T.moc2} chuyến ${fmt(T.thuong2)}. Thưởng cộng vào bảng kê tuần, NVC trả khi đối soát.</p>
   ${L.bonus?`<p class="mute" style="margin:4px 0 0">Tổng thưởng tuần${L.shift?' và thưởng ca trực':''} đã đạt từ trước tới nay: <b>${fmt(L.bonus)}</b>.</p>`:''}</div>`;
  return hero+bonus+shCard(d)+chips+sum+stm+list+hist;
}
function howSheet(){sheet(`<h2>Tiền được tính thế nào?</h2>
  <div class="box"><h3><i style="background:var(--ok)"></i>Bạn được hưởng</h3><p style="margin:0">${Math.round((1-FEE)*100)}% phí giao của mỗi đơn (tính trên giá gốc, kể cả khi khách dùng mã giảm giá), 100% tiền bo và 100% phí thu hộ.</p></div>
  <div class="box"><h3><i style="background:#d9480f"></i>Tiền bạn cầm</h3><p style="margin:0">Khi khách hoặc người nhận trả <b>tiền mặt</b>, bạn giữ tiền cước.<br>Khi khách trả qua <b>Ví NVC, chuyển khoản, thẻ</b>, tiền về tài khoản công ty, bạn không cầm gì.</p></div>
  <div class="box"><h3><i style="background:var(--mute)"></i>Thu hộ (COD)</h3><p style="margin:0">Công ty không giữ tiền hàng. Bạn <b>ứng trước</b> tiền hàng cho người gửi lúc lấy hàng, rồi <b>thu lại</b> của người nhận. Bạn được hưởng phí thu hộ: đến 1.000.000 đ là 30.000 đ, đến 2.000.000 đ là 50.000 đ.<br></p></div>
  <div class="box"><h3><i style="background:#b45309"></i>Người nhận không nhận hàng</h3><p style="margin:0">Bấm <b>Người nhận không nhận hàng</b>, mang hàng về người gửi. Người gửi trả bạn <b>cước chiều về</b> (bằng cước chính của đơn) bằng tiền mặt, cộng cước chiều đi nếu đơn là Người nhận trả, và trả lại tiền thu hộ bạn đã ứng. Cước chiều về tính như cước thường: bạn hưởng ${Math.round((1-FEE)*100)}%.</p></div>
  <div class="box res"><h3>Đối soát</h3><p style="margin:0">Tiền bạn cầm − thu nhập của bạn:<br>• Ra số <b>dương</b> → bạn nộp phần đó cho công ty.<br>• Ra số <b>âm</b> → công ty chuyển phần đó cho bạn.</p></div>
  <h3 style="margin:14px 0 4px">Ví dụ một ngày</h3>
  <div class="row"><span>Đơn 1: khách trả tiền mặt 100.000 đ</span><span>cầm 100.000 đ</span></div>
  <div class="row"><span>Đơn 2: chuyển khoản 80.000 đ (cước 50.000 đ + phí thu hộ 30.000 đ), thu hộ 300.000 đ</span><span>cầm 0 đ</span></div>
  <div class="row"><span>Thu nhập: 80% × 150.000 đ + phí thu hộ 30.000 đ</span><span>150.000 đ</span></div>
  <div class="row" style="font-weight:800"><span>Kết quả: 100.000 − 150.000</span><span>công ty trả bạn 50.000 đ</span></div>
  <p class="mute" style="font-size:13px">300.000 đ thu hộ: bạn đưa người gửi lúc lấy hàng, thu lại của người nhận, không tính vào đây.</p>`)}
function paySheet(d){const L=ledger(d.id),left=Math.max(0,L.bal-L.wait),b=CTY.nganHang,info=`TX ${d.id} ${d.ph}`;
  sheet(`<h2>Trả nợ cho NVC68</h2><p class="mute" style="margin:0">Còn nợ <b>${fmt(left)}</b>. Chọn một cách:</p>
   <div class="box"><h3>Cách 1 · Chuyển khoản (khuyên dùng)</h3>
    <label for="payAmt" style="margin-top:0">Số tiền chuyển</label><input id="payAmt" inputmode="numeric" value="${left}">
    <img class="qr" id="payQr" src="${esc(qrPay(b,left,info))}" alt="Mã QR chuyển khoản trả nợ cho NVC68">
    <div class="row"><span class="mute">Ngân hàng</span><span>${esc(b.ten)}</span></div>
    <div class="row"><span class="mute">Số tài khoản</span><span><b>${esc(b.soTk)}</b></span></div>
    <div class="row"><span class="mute">Chủ tài khoản</span><span>${esc(b.chuTk)}</span></div>
    <div class="row"><span class="mute">Nội dung</span><span><b>${esc(info)}</b></span></div>
    <div class="err" id="payE"></div><button class="btn1" id="payDone" style="margin-top:8px">Tôi đã chuyển khoản</button>
    <p class="mute" style="margin:6px 0 0;font-size:13px">NVC kiểm tra tài khoản rồi xác nhận. Trong lúc chờ, khoản này hiện là "Chờ xác nhận". Đang tạm dừng nhận đơn vì nợ thì NVC xác nhận xong là nhận đơn lại được.</p></div>
   <div class="box"><h3>Cách 2 · Trả tiền mặt tại văn phòng</h3><p style="margin:0">${esc(CTY.diaChi)}</p><p class="mute" style="margin:4px 0 0">Nhân viên nhận tiền sẽ ghi nhận trên hệ thống, bạn thấy ngay trong Lịch sử.</p></div>`,r=>{
    const amt=()=>+String(r.querySelector('#payAmt').value).replace(/\D/g,'')||0;
    r.querySelector('#payAmt').oninput=()=>{r.querySelector('#payQr').src=qrPay(b,amt(),info)};
    r.querySelector('#payDone').onclick=()=>{const v=amt();if(v<1000){r.querySelector('#payE').textContent='Nhập số tiền đã chuyển.';return}
      addSettle(d.id,{a:v,how:'Chuyển khoản',st:'Chờ xác nhận',note:'Nội dung: '+info});closeSheet();toast('Đã gửi, chờ công ty xác nhận '+fmt(v));app()}})}
const S=f=>(...a)=>{sync();return f(...a)};
return {claim:S(claimCard),soon:S(cfgSoonD),inv:S(invMine),money:S(moneyTab),month:S(monthCard),how:S(howSheet),pay:S(paySheet)}};
