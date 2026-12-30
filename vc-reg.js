// App tài xế (driver.html): màn đăng ký làm tài xế. driver.html gọi VC.drvReg({...}) và nhận lại hàm reg() mở màn đăng ký.
VC.drvReg=({$,esc,VN,login,drivers,saveDrivers,otp6,showPh,normPh,validPh,shrink,toast})=>{
// Ảnh giấy tờ chụp lúc đăng ký: NVC xem trước trên trang quản lý (chỉ quản trị và chính tài xế thấy)
const PICS=[['av','Ảnh chân dung'],['cf','CCCD mặt trước'],['cb','CCCD mặt sau'],['bl','Bằng lái xe'],['dk','Đăng ký xe (cà vẹt)']];
let pics={};
const picBox=([k,n])=>`<label class="rpic${pics[k]?' on':''}" for="rp_${k}">${pics[k]?`<img src="${esc(pics[k])}" alt="${esc(n)}">`:'<span class="rpi" aria-hidden="true">📷</span>'}<b>${esc(n)}</b><small>${pics[k]?'Bấm để chụp lại':'Bấm để chụp'}</small><input type="file" accept="image/*"${k==='av'?' capture="user"':''} id="rp_${k}" data-rp="${k}" class="hide"></label>`;
// ---- Đăng ký làm tài xế: điền hồ sơ, xác nhận số bằng mã OTP, chờ NVC duyệt (gọi hẹn xem giấy tờ) rồi mới đăng nhập được
let gtC='',cu={}; // cu: loại tài xế, thời hạn thuê, tài khoản đã nhập khi quay lại sửa
function reg(){
  const gm=(new URLSearchParams(location.search).get('gt')||'').toUpperCase();if(/^TX\d{1,6}$/.test(gm))gtC=gm;
  if(location.search)history.replaceState(null,'','driver.html');
  const TX=VC.thue.tx;$('nav').classList.add('hide');$('onWrap').classList.add('hide');$('who').textContent='Đăng ký làm tài xế đối tác NVC';
  const Y=new Date().getFullYear();
  $('main').innerHTML=`<div class="card regv" id="regCard"><h2>Đăng ký làm tài xế</h2><p class="mute" style="margin:0">Điền thông tin bên dưới. Chụp ảnh CCCD, bằng lái, đăng ký xe ngay tại đây. NVC xem hồ sơ và gọi lại trong 24 giờ.</p>${TX.regTop(cu.loai)}
   <label for="rn">Họ và tên</label><input id="rn" autocomplete="name" maxlength="60" placeholder="Nguyễn Văn A">
   <label for="rph">Số điện thoại</label><input id="rph" type="tel" inputmode="tel" autocomplete="tel" placeholder="09xx xxx xxx">
   <label for="rveh">Loại xe</label><select id="rveh">${Object.entries(VN).filter(([k])=>k!=='xm').map(([k,v])=>`<option value="${k}">${esc(v)}</option>`).join('')}</select>
   ${TX.regHan(cu.th)}<div id="rplB"><label for="rpl">Biển số xe</label><input id="rpl" maxlength="20" placeholder="59-X1 123.45" autocapitalize="characters"></div>
   <label for="ryr">Lái xe từ năm <span class="mute">(không bắt buộc)</span></label><input id="ryr" type="number" inputmode="numeric" min="1970" max="${Y}" placeholder="2015">
   <label for="rar">Khu vực muốn chạy <span class="mute">(không bắt buộc)</span></label><input id="rar" maxlength="80" placeholder="Quận 1, Bình Thạnh…">
   <label for="rgt">Mã người giới thiệu <span class="mute">(không bắt buộc)</span></label><input id="rgt" maxlength="8" placeholder="TX12" autocapitalize="characters" value="${esc(gtC)}">
   ${TX.regTk(cu.tkn)}
   <label style="margin-top:14px">Ảnh giấy tờ</label><p class="mute" style="margin:0 0 8px;font-size:14px"><b>Ảnh chân dung</b> chụp như ảnh thẻ: nhìn thẳng, rõ mặt, không đeo kính râm, khẩu trang, mũ; đứng trước nền sáng. Giấy tờ chụp rõ, đủ 4 góc, không loá. Chỉ NVC thấy các ảnh này.</p>
   <div class="rpics" id="rpics">${PICS.map(picBox).join('')}</div><p class="hint" id="avNote">Ảnh chân dung (thu nhỏ) hiện cho khách khi bạn nhận chuyến, để khách nhận đúng tài xế. Ảnh giấy tờ chỉ NVC xem.</p>
   <label class="chk" style="display:flex;gap:8px;align-items:flex-start;margin-top:12px"><input type="checkbox" id="rok" style="margin-top:2px"><span>Tôi cam kết thông tin đúng sự thật và đồng ý cho NVC kiểm tra giấy tờ, lý lịch lái xe.</span></label>
   <div class="err" id="er"></div>
   <button class="btn1" id="rgo" style="margin-top:12px">Gửi mã xác nhận</button>
   <p class="mute" style="margin:14px 0 0;text-align:center">Đã có tài khoản? <button class="link" id="toLogin">Đăng nhập</button> · <button class="link" id="toSt">Kiểm tra hồ sơ đã gửi</button></p></div>`;
  $('toLogin').onclick=login;$('toSt').onclick=()=>VC.regStatus(login,reg);
  const ve=()=>TX.regVe([$('rplB'),$('rp_dk').closest('label')]);$('rloai').onchange=$('rveh').onchange=ve;ve();
  $('rpics').onchange=async e=>{const t=e.target,k=t.dataset.rp;if(!k||!t.files[0])return;const u=await shrink(t.files[0],k==='av'?480:1280);if(!u){toast('Không đọc được ảnh, chụp lại giúp NVC');return}
    if(u.length>1.4e6){toast('Ảnh quá lớn, chụp lại gần hơn');return}pics[k]=u;const L=t.closest('label');L.outerHTML=picBox(PICS.find(x=>x[0]===k));ve();$('er').textContent=''};
  $('rgo').onclick=async()=>{const er=$('er'),th=TX.loai()==='thue',f={n:$('rn').value.trim(),ph:normPh($('rph').value),veh:$('rveh').value,plate:$('rpl').value.trim().toUpperCase(),yr:+$('ryr').value||0,area:$('rar').value.trim(),gt:$('rgt').value.trim().toUpperCase(),tkn:TX.doc($('main')),...(th?{plate:'',thue:{th:+$('rth').value}}:{})};if(f.gt&&!/^TX\d{1,6}$/.test(f.gt)){$('er').textContent='Mã giới thiệu có dạng TX12. Không có mã thì để trống.';return}
    if(f.n.length<2){er.textContent='Nhập họ và tên.';return}
    if(!validPh(f.ph)){er.textContent='Số điện thoại chưa đúng.';return}
    if(th&&!VC.thue.gia(f.veh)){er.textContent='NVC68 chưa có xe loại này cho thuê.';return}
    if(!f.plate&&!th){er.textContent='Nhập biển số xe.';return}
    if(f.yr&&(f.yr<1970||f.yr>Y)){er.textContent='Năm bắt đầu lái xe chưa đúng.';return}
    if(!f.tkn){er.textContent=TX.TKE;return}
    const miss=PICS.filter(([k])=>!pics[k]&&!(th&&k==='dk'));if(miss.length){er.textContent='Chụp thêm: '+miss.map(x=>x[1]).join(', ')+'.';return}
    f.pics={...pics};if(th)delete f.pics.dk;
    if(!$('rok').checked){er.textContent='Đánh dấu đồng ý điều khoản để tiếp tục.';return}
    if(VC.srv&&VC.srv.on){$('rgo').disabled=true;const x=await VC.srv.otp(f.ph,'r');if(!document.body.contains($('rgo')))return;$('rgo').disabled=false;
      if(x.err){er.textContent=x.msg;return}regOtp(f,x.demo);return}
    const D=drivers();if(D.some(d=>d.ph===f.ph)){er.textContent='Số này đã đăng ký làm tài xế. Bấm Đăng nhập.';return}
    const loi=th?'':VC.vehAddErr(f.plate,'canhan',D);if(loi){er.textContent=loi;return}
    regOtp(f,null)};
}
function regOtp(f,demo){
  const SV=demo!==null,o={code:SV?'':otp6(),exp:Date.now()+5*60000,tries:0};
  $('main').innerHTML=`<div class="card regv" id="regOtp"><h2>Xác nhận số điện thoại</h2><p class="mute" style="margin:0">Nhập mã 6 số gửi tới <b>${esc(showPh(f.ph))}</b>. <button class="link" id="back">Sửa thông tin</button></p>
   ${SV?(demo?`<div class="note">Máy chủ chạy thử chưa gửi SMS thật. Mã của bạn là <b id="demoOtp">${esc(demo)}</b></div>`:`<div class="note">${VC.srv.waitTxt(f.ph)}</div>`):`<div class="note">Bản chạy thử chưa gửi SMS thật. Mã của bạn là <b id="demoOtp">${o.code}</b></div>`}
   <label for="otp">Mã 6 số</label><input id="otp" class="otpin" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="······"><div class="err" id="er"></div>
   <button class="btn1" id="ok" style="margin-top:12px">Gửi hồ sơ đăng ký</button></div>`;
  $('back').onclick=()=>{cu={loai:f.thue?'thue':'chu',th:f.thue&&f.thue.th,tkn:f.tkn};reg();cu={};$('rn').value=f.n;$('rph').value=showPh(f.ph);$('rveh').value=f.veh;$('rpl').value=f.plate;$('ryr').value=f.yr||'';$('rar').value=f.area;$('rgt').value=f.gt||'';$('rveh').onchange()};
  const er=$('er'),inp=$('otp');let wait=false;
  const ok=async()=>{const v=inp.value.replace(/\D/g,'');if(v.length!==6){er.textContent='Nhập đủ 6 số.';return}
    if(SV){if(wait)return;wait=true;const x=await VC.srv.apply({...f,code:v});wait=false;if(x.err){er.textContent=x.msg;return}}
    else{if(Date.now()>o.exp){er.textContent='Mã đã hết hạn. Bấm Sửa thông tin rồi gửi lại.';return}
      if(o.tries>=5){er.textContent='Nhập sai quá 5 lần. Bấm Sửa thông tin rồi gửi lại.';return}
      if(v!==o.code){o.tries++;er.textContent=`Mã chưa đúng, còn ${5-o.tries} lần thử.`;return}
      const D=drivers();if(D.some(d=>d.ph===f.ph)){er.textContent='Số này đã đăng ký làm tài xế.';return}
      D.push({id:'D'+(Math.max(0,...D.map(d=>+d.id.slice(1)||0))+1),n:f.n,ph:f.ph,plate:f.plate,veh:f.veh,on:false,lock:true,pend:true,reg:{t:Date.now(),...(f.area?{area:f.area}:{}),...(f.gt&&D.some(d=>d.id==='D'+f.gt.slice(2)&&!d.pend)?{ref:'D'+f.gt.slice(2)}:{})},regPic:f.pics,own:{loai:f.thue?'cty':'canhan'},...(f.thue?{thue:{hd:[],th:f.thue.th}}:{}),tkn:f.tkn,...(f.yr?{yr:f.yr}:{})});saveDrivers(D)}
    pics={};regDone(f)};
  $('ok').onclick=ok;inp.oninput=()=>{er.textContent='';if(inp.value.replace(/\D/g,'').length===6)ok()};
}
function regDone(f){
  $('main').innerHTML=`<div class="card regv" id="regDone"><h2>✅ Đã gửi hồ sơ</h2><p>Cảm ơn ${esc(f.n)}. NVC sẽ gọi tới <b>${esc(showPh(f.ph))}</b> trong 24 giờ để hẹn xem giấy tờ.</p>
   <div class="note">NVC đã nhận ảnh giấy tờ của bạn. Nếu ảnh chưa rõ, NVC sẽ hẹn xem bản gốc: <b>CCCD</b>, <b>bằng lái</b> đúng loại xe, <b>đăng ký xe</b> (cà vẹt) và bảo hiểm xe còn hạn.</div>${f.thue?'<div class="note" style="margin-top:8px">NVC hẹn bạn ký hợp đồng thuê xe và nhận xe.</div>':''}
   <p class="mute">Hồ sơ được duyệt thì bạn đăng nhập bằng số điện thoại này và bắt đầu nhận đơn.</p>
   <button class="btn1" id="toLogin">Về màn đăng nhập</button><button class="btn2" id="toSt" style="width:100%;margin-top:8px">Kiểm tra hồ sơ sau</button></div>`;
  $('toLogin').onclick=login;$('toSt').onclick=()=>VC.regStatus(login,reg,f.ph);
}
return reg};

// Hồ sơ tài xế tự đăng ký (app tài xế › Đăng ký làm tài xế): gọi hẹn xem giấy tờ rồi duyệt hoặc từ chối
VC.regCard=(R,{esc,showPh,when,VN,ageTag})=>R.length?`<div class="card" id="regCard"><h2>🆕 Hồ sơ đăng ký tài xế (${R.length})</h2><p class="hint">Bấm ảnh để phóng to. Kiểm tra tên, hạng bằng lái, biển số khớp hồ sơ; ảnh chưa rõ thì hẹn xem bản gốc. Duyệt xong tài xế đăng nhập được.</p>
  ${R.sort((a,b)=>((a.reg||{}).t||0)-((b.reg||{}).t||0)).map(d=>`<div class="tk"><b>${esc(d.n)}</b> · <a href="tel:${esc(d.ph)}">${esc(showPh(d.ph))}</a> · ${esc(VN[d.veh]||d.veh)}${d.plate?' · '+esc(d.plate):''} <span class="pill" data-loai="${VC.thue.la(d)?'thue':'chu'}">${VC.thue.la(d)?'🔑 Thuê xe NVC68':'🚗 Xe chính chủ'}</span>${d.reg&&d.reg.t?' '+ageTag(d.reg.t,1440):''}
   <div class="small">${d.reg&&d.reg.t?'Đăng ký '+esc(when(d.reg.t)):''}${d.yr?` · lái xe từ ${d.yr}`:''}${d.reg&&d.reg.area?' · khu vực: '+esc(d.reg.area):''}</div>
   ${(P=>P.some(([k])=>(d.regPic||{})[k])?`<div class="rgpics">${P.map(([k,n])=>(d.regPic||{})[k]?`<figure><img class="rgpic" src="${esc(d.regPic[k])}" alt="${n} của ${esc(d.n)}"><figcaption class="small">${n}</figcaption></figure>`:`<figure><div class="small rgno">Thiếu ảnh</div>${n}</figure>`).join('')}</div>`:'<div class="small">Không kèm ảnh, hẹn xem bản gốc.</div>')([['av','Chân dung'],['cf','CCCD mặt trước'],['cb','CCCD mặt sau'],['bl','Bằng lái'],...(VC.thue.la(d)?[]:[['dk','Cà vẹt xe']])])}${VC.thue.ql?VC.thue.ql.hoSo(d):''}
   <div class="chips" style="margin-top:8px"><button class="btn b1 sm" data-rgok="${esc(d.id)}">Duyệt, cho nhận đơn</button><button class="btn b3 sm" data-rgno="${esc(d.id)}">Từ chối, xoá hồ sơ</button><button class="btn b2 sm" data-rgpdf="${esc(d.id)}">🖨️ In hồ sơ (PDF)</button></div></div>`).join('')}</div>`:'<div class="card"><h2>🆕 Hồ sơ đăng ký tài xế (0)</h2><p class="small" style="margin:0">✅ Không có hồ sơ chờ duyệt.</p></div>';
// Trang quản lý: thấy hồ sơ tài xế mới (đồng bộ từ máy chủ hoặc cùng trình duyệt) thì báo ngay
VC.regWatch=fn=>{let seen=null;setInterval(()=>{const L=VC.drivers().filter(d=>d.pend).map(d=>d.id);if(seen){const nw=L.filter(x=>!seen.includes(x));if(nw.length)fn(nw)}seen=L},4000)};
// Máy chủ thật: quản trị bật thông báo đẩy trên máy này để biết có tài xế đăng ký cả khi đã đóng trang
VC.admPush=()=>{const V=VC.srv;if(!V||!V.on||!V.has('a')||!V.canPush()||V.pushFor('a'))return '';const no=Notification.permission==='denied';
  return `<div class="card" id="apNote"><b>🔔 Thông báo cho quản trị</b><p class="hint">${no?'Trình duyệt đang chặn thông báo. Mở cài đặt trang web, cho phép Thông báo.':'Bật để máy này báo ngay khi có tài xế mới đăng ký, kể cả khi đã đóng trang.'}</p>${no?'':'<button class="btn b1 sm" id="apGo">Bật thông báo</button>'}</div>`};
document.addEventListener('click',async e=>{if(!e.target.closest('#apGo'))return;const p=await Notification.requestPermission();if(p!=='granted')return;
  const ok=await VC.srv.pushSub();if(ok){const n=document.getElementById('apNote');if(n)n.remove()}VC.toast(ok?'Đã bật thông báo quản trị':'Chưa bật được, thử lại sau')});
