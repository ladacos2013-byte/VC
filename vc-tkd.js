// NVC – app tài xế, tab Tài khoản: hồ sơ, điểm chất lượng, giấy tờ, đánh giá, thông báo. Tải sẵn sau khi trang đã mở xong.
// driver.html đưa sẵn các hằng qua VC.tkx.
(function(){const X=VC.tkx,{esc,showPh,VN,meD,when,$,toast,applyTheme,drivers,saveDrivers,dmy,stage,fmt,settings}=X;
function meTab(d,all,mine,ds,m){
    m.innerHTML=`<div class="card"><h2>${esc(d.n)}</h2><div class="row"><span class="mute">Số điện thoại</span><span>${esc(showPh(d.ph))}</span></div>
     <div class="row"><span class="mute">Xe</span><span>${esc(VN[d.veh]||d.veh)} · ${esc(d.plate)}</span></div><div class="row"><span class="mute">Loại tài xế</span><span>${VC.thue.la(d)?'Thuê xe NVC68':'Xe chính chủ'}</span></div><div class="row"><span class="mute">Đánh giá</span><span>★ ${String(ds.rate).replace('.',',')} · ${ds.trips} chuyến</span></div></div>
     ${pickCard(d,all)}${VC.dw.miss(d)}${VC.home?VC.home.card(d):''}${VC.tn?VC.tn.me(d,VC.ordersAll()):''}${VC.tx.navCard()}${VC.ch.glove()}
     <div class="card" id="noInvC"><label style="display:flex;gap:10px;align-items:center;margin:0"><input type="checkbox" id="noInvT"${d.noInv?'':' checked'} style="width:22px;height:22px"><span><b>Nhận lời mời tới khu đông</b><br><span class="mute" style="font-size:14px">NVC mời bạn tới khu giờ tới thường đông đơn. Tắt nếu bạn chỉ muốn chạy quanh khu quen.</span></span></label></div>
     ${qCard(d,all)}
     ${docsCard(d)}
     ${reviews(d,mine)}
     ${VC.pk?VC.pk.card(meD()):''}${VC.avCard(d)}${notiCard()}${VC.moi?VC.moi.card('d'):''}${VC.tb?VC.tb.card('d'):''}${VC.lh?VC.lh.card(X.cty(),1):''}
     <div class="card">${(h=>h?`<a class="btn2" href="tel:${esc(h.replace(/[^\d+]/g,''))}" style="width:100%">Gọi tổng đài NVC</a>`:'')(VC.EX.lienHe.hotline)}<a class="btn2" href="index.html" style="width:100%;margin-top:8px">Mở app khách</a></div>
     ${VC.pwa&&VC.pwa.install.can()?'<div class="card"><button class="btn1" id="instB" style="width:100%">📲 Cài app tài xế lên màn hình chính</button><p class="mute" style="font-size:13px;margin:6px 0 0">Mở nhanh hơn, chạy cả khi mạng yếu.</p></div>':''}
     <div class="card"><h2>Dữ liệu của bạn</h2><p class="mute" style="font-size:13px;margin:0 0 8px">Tải hồ sơ và lịch sử chuyến ở dạng tệp JSON. Xoá tài khoản cần NVC xử lý vì còn đối soát và hồ sơ thuế.</p>
${d.delNo&&!d.delReq?`<div class="note" style="margin-bottom:8px">NVC chưa xoá tài khoản: <span>${esc(d.delNo.why)}</span></div>`:''}
      <button class="btn2" id="myExp" style="width:100%">Tải dữ liệu của tôi</button>
      ${d.delReq?`<div class="note" id="delSt" style="margin-top:8px">Đã gửi yêu cầu xoá tài khoản lúc ${when(d.delReq.t)}. NVC sẽ đối soát rồi xoá.</div><button class="btn2" id="delUn" style="width:100%;margin-top:8px">Rút lại yêu cầu xoá</button>`:'<button class="btn2" id="delAsk" style="width:100%;margin-top:8px;color:var(--bad)">Yêu cầu xoá tài khoản</button>'}</div>
     <button class="btnx" id="out" style="width:100%">Đăng xuất</button>`;
    $('out').onclick=()=>{if(VC.faceOut(d.id)){sessionStorage.vc_fv_lo=1;X.tab='new';app();scrollTo(0,0);toast('Chụp ảnh kết thúc ca để đăng xuất',4000);return}logOut()};
    m.querySelectorAll('[data-dset]').forEach(el=>el.onchange=()=>{const k=el.dataset.dset;VC.setSetting(k,el.type==='checkbox'?el.checked:el.value);if(k==='lang'){location.reload();return}if(k==='big'||k==='still')applyTheme();toast('Đã lưu')});
    $('tuB')&&($('tuB').onclick=()=>VC.need('vc-de.js').then(()=>{VC.de.init({sheet});VC.de.tu('*')},()=>toast('Không tải được. Kiểm tra mạng rồi thử lại.')));
    $('dPerm')&&($('dPerm').onclick=askPerm);
    $('dTest')&&($('dTest').onclick=()=>VC.need('vc-tb.js').then(()=>VC.tb.thu('d')));
    const setD=fn=>{const A=drivers(),x=A.find(y=>y.id===d.id);if(x){fn(x);saveDrivers(A)}};
    $('pkOn').onchange=e=>{const on=e.target.checked;setD(x=>{x.pkOff=!on;x.pkOffT=Date.now()});toast(on?'Đã bật nhận khách chọn riêng':'Đã tắt: khách không chọn bạn được nữa');app()};
    $('pkSave').onclick=()=>{const v=$('pkAreas').value.split(/[,;]/).map(x=>x.trim()).filter(Boolean).join(', ');setD(x=>{x.areas=v});toast(v?'Đã lưu khu vực hay chạy':'Đã xoá khu vực hay chạy');app()};
}
function qCard(d,all){const q=VC.qScore(d,all),pc=x=>Math.round(x*100)+'%',C=VC.EX.chatLuong,cls=q.score>=90?'ok':q.score>=75?'ok':q.score>=60?'soon':'exp';
  const bar=(t,v,good)=>`<div class="qrow"><span>${t}</span><span class="qb" aria-hidden="true"><i style="width:${Math.round(v*100)}%" class="${v>=good?'ok':'bad'}"></i></span><b>${pc(v)}</b></div>`;
  return `<div class="card" id="qual"><div class="row" style="align-items:center"><h2 style="margin:0">📈 Điểm chất lượng</h2><span class="dst ${cls}">${esc(q.tier)}</span></div>
   <div class="qsc"><b>${q.score}</b><span class="mute">/ 100 · 30 ngày gần nhất</span></div>
   <div class="qrow"><span>Điểm sao</span><span class="qb" aria-hidden="true"><i style="width:${Math.round(q.rate/5*100)}%" class="${q.rate>=4.7?'ok':'bad'}"></i></span><b>★ ${String(q.rate).replace('.',',')}</b></div>
   ${bar('Nhận đơn',q.acc,.8)}${bar('Không trả đơn',1-q.can,.9)}${bar('Đúng giờ',q.ont,.9)}
   <p class="mute" style="margin:6px 0 0;font-size:13px">${q.got} đơn đã nhận · ${q.miss} lần bỏ qua · ${q.drops} lần trả đơn · ${q.done} đơn xong. Điểm = sao 40% + nhận đơn 20% + không trả đơn 20% + đúng giờ 20%.</p>
   ${q.tips.length?`<div class="note" style="margin-top:8px"><b>Cách tăng điểm</b><ul style="margin:4px 0 0;padding-left:18px">${q.tips.map(t=>`<li>${esc(t)}</li>`).join('')}</ul></div>`:'<p class="ok" style="margin:8px 0 0">Bạn đang làm rất tốt, giữ vững nhé!</p>'}
   <p class="mute" style="margin:8px 0 0;font-size:13px">Trả đơn ${q.n7} lần trong 7 ngày qua. Từ ${C.huyNhac} lần NVC nhắc, từ ${C.huyKhoa} lần tạm khoá nhận đơn ${C.khoaGio} giờ.</p></div>`}
function docsCard(d){const S=VC.docState(d),bl=VC.docBlocked(d);
  return `<div class="card" id="docs"><h2>🪪 Giấy tờ xe</h2>${bl?'<div class="note dbad">Có giấy tờ đã hết hạn nên bạn đang <b>tạm khoá nhận đơn</b>. Gửi giấy tờ mới, NVC duyệt xong là nhận đơn lại được.</div>':''}
   ${S.map(x=>`<div class="doc"><div class="row" style="align-items:center"><span><b>${esc(x.n)}</b><small class="mute" style="display:block">${x.no?'Số '+esc(x.no):'Chưa có số'}${x.exp?' · hết hạn '+esc(dmy(x.exp)):''}</small></span><span class="dst ${x.st}">${esc(VC.docTxt(x))}</span></div>
     ${x.req?`<p class="mute" style="margin:4px 0 0">⏳ Đã gửi giấy tờ mới (hạn ${esc(dmy(x.req.exp))}), NVC đang duyệt.</p>`:x.why?`<p class="dbad" style="margin:4px 0 0">NVC chưa duyệt lần gửi trước: ${esc(x.why)}</p>`:''}
     ${x.req?'':`<button class="btn2" data-doc="${x.k}" style="width:100%;margin-top:6px">${x.st==='none'?'Khai báo':'Gửi giấy tờ mới'}</button>`}</div>`).join('')}
   <p class="mute" style="margin:8px 0 0;font-size:13px">NVC nhắc bạn trước ${VC.DOC_WARN.join(' ngày và ')} ngày khi giấy tờ sắp hết hạn.</p></div>`}
function docSheet(d,k){const x=VC.docState(d).find(y=>y.k===k);let pic='';
  sheet(`<h2>${esc(x.n)}</h2><label for="dNo">Số giấy tờ</label><input id="dNo" value="${esc(x.no)}" autocomplete="off"><label for="dExp">Ngày hết hạn</label><input id="dExp" type="date" value="">
   <input id="dPic" class="sr" type="file" accept="image/*" capture="environment"><label for="dPic" class="btn2" style="width:100%;margin-top:10px;cursor:pointer">📷 Chụp ảnh giấy tờ</label><div id="dPv"></div>
   <div class="err" id="dErr" style="color:var(--bad);margin-top:6px"></div><button class="btn1" id="dGo" style="margin-top:10px">Gửi NVC duyệt</button>`,r=>{
   r.querySelector('#dPic').onchange=async e=>{const f=e.target.files[0];if(!f)return;pic=await VC.shrink(f,720)||'';r.querySelector('#dPv').innerHTML=pic?`<div class="thumbs"><img src="${pic}" alt="Ảnh giấy tờ"></div>`:''};
   r.querySelector('#dGo').onclick=()=>{const no=r.querySelector('#dNo').value.trim(),exp=r.querySelector('#dExp').value,err=r.querySelector('#dErr');
     if(no.length<4){err.textContent='Nhập số giấy tờ.';return}if(!/^\d{4}-\d{2}-\d{2}$/.test(exp)||new Date(exp+'T23:59:59').getTime()<Date.now()){err.textContent='Ngày hết hạn phải từ hôm nay trở đi.';return}
     VC.docReq(d.id,k,{no,exp,pic});closeSheet();toast('Đã gửi, NVC duyệt trong 1 ngày làm việc');app()}})}
function pickCard(d,all){const p=VC.drvProfile(d,all),n1=x=>String(x).replace('.',','),Y=new Date().getFullYear();
  const A=all.filter(o=>o.want===d.id&&!o.cancel),miss=A.filter(o=>o.pickRef&&o.dId!==d.id).length,C=A.filter(o=>o.dId===d.id),paid=C.filter(o=>!o.pickRef&&o.pickFee),inc=paid.filter(o=>stage(o)===4).reduce((s,o)=>s+VC.pickShare(o),0),V=VC.pickRv(d.id,all),P=VC.pickCfg(),ms=String(P.mocSao).replace('.',','),cut=Math.round((1-VC.pickCut())*100),rq=(()=>{const L=all.filter(o=>o.dId===d.id&&stage(o)===4),U={};L.forEach(o=>o.uid&&(U[o.uid]=(U[o.uid]||0)+1));return Object.values(U).filter(n=>n>=2).length})(),fv=Object.values(VC.users()).filter(u=>(u.fav||[]).includes(d.id)).length;
  const tips=[miss&&`Bạn đã không nhận ${miss} đơn khách chọn riêng. Nhận đơn khách chọn trong ${VC.PICK_MIN} phút để giữ uy tín.`,!d.yr&&'Báo NVC năm bạn bắt đầu lái xe để hồ sơ hiện số năm kinh nghiệm.',p.nrev<5&&'Chạy thêm chuyến và nhận đánh giá để khách tin chọn bạn.',V.n&&V.r<P.mocSao&&`Khách chọn riêng chấm bạn ★ ${V.txt}. Khách trả thêm tiền nên mong được phục vụ chu đáo hơn, cố giữ từ ${ms} trở lên.`,p.nrev&&p.rate<P.mocSao&&'Điểm sao từ '+ms+' trở lên giúp bạn đứng đầu mục "Phù hợp nhất".',p.far<3&&`Nhận chuyến xa từ ${VC.PICK_KM} km để có thêm "chuyến xa" trong hồ sơ.`,'Đúng giờ, chủ động gọi khách, nhiệt tình hỗ trợ để được khen "Nhiệt tình".'].filter(Boolean);
  return `<div class="card pkme"><h2>⭐ Hồ sơ khi khách chọn tài xế</h2>
   <p class="mute" style="margin:0 0 10px">Chuyến xa từ ${VC.PICK_KM} km, khách được xem hồ sơ này và trả thêm phí để chọn bạn. Đơn khách chọn giữ riêng cho bạn ${VC.PICK_MIN} phút.</p>
   <div class="pkset"><label class="pksw"><input type="checkbox" id="pkOn"${d.pkOff?'':' checked'}><span><b>Nhận khách chọn riêng</b><small>${d.pkOff?'Đang tắt: khách không thấy bạn trong danh sách chọn tài xế. Đơn thường vẫn nhận bình thường.':'Đang bật: khách đi xa thấy hồ sơ của bạn và trả thêm phí để chọn bạn.'}</small></span></label>
    <label for="pkAreas" style="display:block;margin-top:10px;font-weight:700;font-size:14px">Khu vực hay chạy (cách nhau dấu phẩy)</label>
    <div style="display:flex;gap:8px;margin-top:4px"><input id="pkAreas" value="${esc(d.areas||'')}" placeholder="VD: Vũng Tàu, Biên Hoà, Đà Lạt" style="flex:1"><button class="btn2" id="pkSave">Lưu</button></div>
    <div class="mute" style="margin-top:4px;font-size:13px">Khách đi tới khu vực này thấy "📍 Hay chạy tuyến này" trên thẻ của bạn.</div></div>
   <div class="pkst"><div><b>${p.nrev?'★ '+n1(p.rate):'–'}</b><small>${p.nrev?p.nrev+' đánh giá':'Chưa có đánh giá'}</small></div><div><b>${p.five}</b><small>lần 5★</small></div>
    <div><b>${d.yr?Y-d.yr+' năm':'–'}</b><small>${d.yr?'lái xe từ '+d.yr:'chưa có năm lái xe'}</small></div><div><b>${p.trips}</b><small>chuyến · ${p.far} chuyến xa</small></div>
    <div><b>${p.warm}</b><small>lần khen nhiệt tình</small></div><div><b>${A.length}</b><small>lần khách chọn bạn · ${C.length} nhận${miss?` · <span style="color:var(--red,#c42b1c);font-weight:700">${miss} không nhận</span>`:''}</small></div></div>
   <div class="row" style="margin-top:10px"><span class="mute">⭐ Khách chọn riêng chấm</span><b style="white-space:nowrap">${V.n?`<span style="color:#f5a623">★ ${V.txt}</span> (${V.n})`:'Chưa có'}</b></div>
   <div class="row" style="margin-top:6px"><span class="mute">🔁 Khách quay lại đi với bạn</span><b>${rq} khách${fv?` · ❤️ ${fv} lưu yêu thích`:''}</b></div>
   ${d.pkWarn&&!V.hi?`<div class="note" style="margin:8px 0 0">⚠️ NVC nhắc ${esc(when(d.pkWarn.t))}: ${esc(d.pkWarn.msg)}</div>`:''}
   ${V.hi?`<div style="margin-top:4px"><span class="tag pk">🏅 Đánh giá cao</span> <span class="mute" style="font-size:13px">khách thấy huy hiệu này trên thẻ của bạn</span></div>`:`<p class="mute" style="margin:2px 0 0;font-size:13px">Khách khác thấy dòng này trên thẻ của bạn khi chọn tài xế. Đạt ${VC.pickHiTxt()} để có huy hiệu 🏅 Đánh giá cao.</p>`}
   ${p.top.length?`<div style="margin-top:8px">${p.top.map(([t,c])=>`<span class="tg">${esc(t)} · ${c}</span>`).join('')}</div>`:''}
   ${inc?`<div class="row" style="margin-top:10px;gap:8px"><span class="mute" style="flex:1;min-width:0">Thu nhập từ phí khách chọn bạn (bạn hưởng ${cut}%)</span><b class="ok" style="white-space:nowrap">+${fmt(inc)}</b></div>`:''}
   <h3 style="margin:12px 0 4px">Để được chọn nhiều hơn</h3><ul class="mute" style="margin:0;padding-left:20px">${tips.slice(0,3).map(t=>`<li>${t}</li>`).join('')}</ul></div>`}
function reviews(d,mine){
  const R=mine.filter(o=>o.rate&&stage(o)===4).sort((a,b)=>b.t-a.t),cnt={};
  R.filter(o=>!VC.rateRemoved(o)).forEach(o=>(o.rate.tags||[]).forEach(t=>cnt[t]=(cnt[t]||0)+1));
  const AP={'Chờ duyệt':'Đang chờ NVC xem xét','Đã gỡ':'Đã gỡ, không tính vào điểm','Từ chối':'NVC giữ nguyên đánh giá'};
  const PV=VC.pickRv(d.id,mine),PK={length:PV.n},pkr=PV.r;
  return `<div class="card"><h2>Khách nói gì về bạn</h2>
   ${PK.length?`<div class="pickb" style="margin:0 0 8px">⭐ <b>Khách chọn bạn chấm ★ ${pkr.toFixed(1).replace(".",",")}</b><small>${PK.length} đánh giá từ chuyến khách chọn riêng bạn. Khách khác xem kỹ các đánh giá này khi chọn tài xế.</small></div>`:''}
   ${Object.keys(cnt).length?`<div class="chips" style="margin-bottom:6px">${Object.entries(cnt).sort((a,b)=>b[1]-a[1]).map(([t,n])=>`<span class="praise">${esc(t)} × ${n}</span>`).join('')}</div>`:''}
   ${R.map(o=>`<div class="rv"><div class="row"><span class="st">${'★'.repeat(o.rate.star)}<span style="color:var(--line)">${'★'.repeat(5-o.rate.star)}</span></span><span class="mute">${esc(o.id)} · ${when(o.t)}</span></div>
     ${o.want===d.id?`<div><span class="tag pk">⭐ Khách chọn bạn</span></div>${o.rate.star<=3?'<div class="note" style="margin:6px 0">Khách đã trả thêm tiền để chọn bạn nên NVC xem kỹ đánh giá này. Kháng cáo nếu chưa đúng.</div>':''}`:o.want?`<div class="mute">🔄 Nhận thay tài xế ${esc(o.wantN||'khác')}</div>`:''}${o.rate.tags?.length?`<div class="mute">${o.rate.tags.map(esc).join(' · ')}</div>`:''}${o.rate.msg?`<div>“${esc(o.rate.msg)}”</div>`:''}${o.rate.tip?`<div class="ok">Khách bo ${fmt(o.rate.tip)}</div>`:''}
     ${o.rate.reply?`<div style="margin:6px 0 0 10px;padding-left:10px;border-left:3px solid var(--blue);font-size:14px"><b>Bạn trả lời:</b> ${esc(o.rate.reply.x)}${o.rate.reply.st==='Đã ẩn'?' <span class="pill bad">NVC đã ẩn</span>':''}</div>`:`<button class="btn2" data-reply="${esc(o.id)}" style="margin-top:6px">💬 Trả lời công khai</button>`}
     ${o.pkRf?`<div class="note" style="margin-top:6px">${o.pkRf.st==='Chờ duyệt'?`⏳ Khách yêu cầu hoàn ${fmt(o.pickFee)} phí chọn tài xế: “${esc(o.pkRf.why)}”.${o.pkRf.drv?` Bạn đã giải trình: “${esc(o.pkRf.drv)}”`:''}`:o.pkRf.st==='Đã hoàn'?`NVC đã hoàn phí chọn tài xế cho khách, bạn không nhận ${fmt(VC.vnd((o.pickFee+(o.pickDisc||0))*(1-VC.pickCut(o))))} phí chọn của đơn này.${o.pkRf.reply?' '+esc(o.pkRf.reply):''}`:`NVC giữ nguyên phí chọn tài xế, bạn vẫn nhận đủ.${o.pkRf.reply?' '+esc(o.pkRf.reply):''}`}</div>${o.pkRf.st==='Chờ duyệt'&&!o.pkRf.drv?`<button class="btn2" data-pkexp="${esc(o.id)}" style="margin-top:6px">Giải trình với NVC</button>`:''}`:''}
     ${o.appeal?`<div class="note" style="margin-top:6px">Kháng cáo: ${esc(AP[o.appeal.st]||o.appeal.st)}${o.appeal.reply?' · '+esc(o.appeal.reply):''}</div>`:o.rate.star<=3?`<button class="btn2" data-appeal="${esc(o.id)}" style="margin-top:6px">Kháng cáo đánh giá này</button>`:''}</div>`).join('')||'<p class="mute" style="margin:0">Chưa có đánh giá nào.</p>'}</div>`;
}
function notiCard(){const S={...settings(),lite:VC.lite()},np=('Notification' in window)?Notification.permission:'unsupported',sw=(k,t,sub)=>`<label class="row" style="align-items:center;gap:10px;cursor:pointer"><span>${t}${sub?`<br><small class="mute">${sub}</small>`:''}</span><input type="checkbox" data-dset="${k}"${S[k]!==false?' checked':''} style="width:22px;height:22px"></label>`;
  return `<div class="card" id="dNoti"><h2 style="margin:0 0 6px">🔔 Thông báo</h2>${sw('dNotiNew','Đơn mới','Khi có đơn hợp loại xe của bạn')}${sw('dNotiMsg','Tin nhắn của khách')}${sw('sound','Âm thanh và rung')}${sw('ring','Chuông báo đơn mới','Kêu to, lặp lại tới khi bạn bấm Nhận hoặc Bỏ qua (tối đa 30 giây)')}<button class="btn2" id="dRing" style="width:100%;margin:6px 0">🔔 Nghe thử chuông</button>${VC.tbm?'<button class="btn2" data-tbm="mo" style="width:100%;margin:0 0 6px">🎮 Để chuông kêu khi chơi game, lướt web</button>':''}
   <div class="row" style="align-items:center"><span>Thông báo trên máy<br><small class="mute">${{granted:'Đã cho phép',denied:'Đã chặn, mở lại trong cài đặt trình duyệt',default:'Chưa cho phép',unsupported:'Trình duyệt này không hỗ trợ'}[np]}</small></span>${np==='default'?'<button class="btn2" id="dPerm">Cho phép</button>':''}</div>
   <label for="dQuiet">Giờ yên lặng</label><select id="dQuiet" data-dset="quiet" style="width:100%">${[['','Tắt'],['22-6','22:00 – 6:00'],['23-6','23:00 – 6:00'],['0-6','0:00 – 6:00']].map(([v,t])=>`<option value="${v}"${(S.quiet||'')===v?' selected':''}>${t}</option>`).join('')}</select>
   <p class="mute" style="font-size:13px;margin:4px 0 0">Trong giờ yên lặng app không kêu, không rung, không hiện thông báo trên máy. Tin vẫn vào chuông 🔔.</p>
   <button class="btn2" data-tbm="mo" style="width:100%;margin-top:8px">Cách bật thông báo theo từng hãng máy</button>${np==='granted'?'<button class="btn2" id="dTest" style="width:100%;margin-top:8px">Gửi thử thông báo</button>':''}
   ${sw('lite','Tiết kiệm dữ liệu','Không tải ảnh nền bản đồ, gửi ảnh nhỏ hơn')}<button class="btn2" style="width:100%;margin:8px 0" id="tuB">Giải thích từ khó</button>${sw('big','Chữ to','Đang bật sẵn. Tắt đi nếu muốn chữ nhỏ như trước')}${sw('still','Giảm chuyển động','Tắt hiệu ứng trượt, nhấp nháy')}
   <label for="dLang">Ngôn ngữ</label><select id="dLang" data-dset="lang" style="width:100%"><option value="vi"${S.lang!=='en'?' selected':''}>Tiếng Việt</option><option value="en"${S.lang==='en'?' selected':''}>English</option></select></div>`}
Object.assign(window,{meTab,qCard,docsCard,docSheet,pickCard,reviews,notiCard});
})();
