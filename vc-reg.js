// App tài xế (driver.html): màn đăng ký làm tài xế. driver.html gọi VC.drvReg({...}) và nhận lại hàm reg() mở màn đăng ký.
VC.drvReg=({$,esc,VN,login,drivers,saveDrivers,otp6,showPh,normPh,validPh})=>{
// ---- Đăng ký làm tài xế: điền hồ sơ, xác nhận số bằng mã OTP, chờ NVC duyệt (gọi hẹn xem giấy tờ) rồi mới đăng nhập được
function reg(){
  if(location.search)history.replaceState(null,'','driver.html');
  $('nav').classList.add('hide');$('onWrap').classList.add('hide');$('who').textContent='Đăng ký làm tài xế đối tác NVC';
  const Y=new Date().getFullYear();
  $('main').innerHTML=`<div class="card regv" id="regCard"><h2>Đăng ký làm tài xế</h2><p class="mute" style="margin:0">Điền thông tin bên dưới. NVC gọi lại trong 24 giờ để hẹn xem giấy tờ: CCCD, bằng lái, đăng ký xe.</p>
   <label for="rn">Họ và tên</label><input id="rn" autocomplete="name" maxlength="60" placeholder="Nguyễn Văn A">
   <label for="rph">Số điện thoại</label><input id="rph" type="tel" inputmode="tel" autocomplete="tel" placeholder="09xx xxx xxx">
   <label for="rveh">Loại xe</label><select id="rveh">${Object.entries(VN).filter(([k])=>k!=='xm').map(([k,v])=>`<option value="${k}">${esc(v)}</option>`).join('')}</select>
   <label for="rpl">Biển số xe</label><input id="rpl" maxlength="20" placeholder="59-X1 123.45" autocapitalize="characters">
   <label for="ryr">Lái xe từ năm <span class="mute">(không bắt buộc)</span></label><input id="ryr" type="number" inputmode="numeric" min="1970" max="${Y}" placeholder="2015">
   <label for="rar">Khu vực muốn chạy <span class="mute">(không bắt buộc)</span></label><input id="rar" maxlength="80" placeholder="Quận 1, Bình Thạnh…">
   <label class="chk" style="display:flex;gap:8px;align-items:flex-start;margin-top:12px"><input type="checkbox" id="rok" style="margin-top:2px"><span>Tôi cam kết thông tin đúng sự thật và đồng ý cho NVC kiểm tra giấy tờ, lý lịch lái xe.</span></label>
   <div class="err" id="er"></div>
   <button class="btn1" id="rgo" style="margin-top:12px">Gửi mã xác nhận</button>
   <p class="mute" style="margin:14px 0 0;text-align:center">Đã có tài khoản? <button class="link" id="toLogin">Đăng nhập</button></p></div>`;
  $('toLogin').onclick=login;
  $('rgo').onclick=async()=>{const er=$('er'),f={n:$('rn').value.trim(),ph:normPh($('rph').value),veh:$('rveh').value,plate:$('rpl').value.trim().toUpperCase(),yr:+$('ryr').value||0,area:$('rar').value.trim()};
    if(f.n.length<2){er.textContent='Nhập họ và tên.';return}
    if(!validPh(f.ph)){er.textContent='Số điện thoại chưa đúng.';return}
    if(!f.plate){er.textContent='Nhập biển số xe.';return}
    if(f.yr&&(f.yr<1970||f.yr>Y)){er.textContent='Năm bắt đầu lái xe chưa đúng.';return}
    if(!$('rok').checked){er.textContent='Đánh dấu đồng ý điều khoản để tiếp tục.';return}
    if(VC.srv&&VC.srv.on){$('rgo').disabled=true;const x=await VC.srv.otp(f.ph,'r');if(!document.body.contains($('rgo')))return;$('rgo').disabled=false;
      if(x.err){er.textContent=x.msg;return}regOtp(f,x.demo);return}
    const D=drivers();if(D.some(d=>d.ph===f.ph)){er.textContent='Số này đã đăng ký làm tài xế. Bấm Đăng nhập.';return}
    const ve=VC.vehAddErr(f.plate,'canhan',D);if(ve){er.textContent=ve;return}
    regOtp(f,null)};
}
function regOtp(f,demo){
  const SV=demo!==null,o={code:SV?'':otp6(),exp:Date.now()+5*60000,tries:0};
  $('main').innerHTML=`<div class="card regv" id="regOtp"><h2>Xác nhận số điện thoại</h2><p class="mute" style="margin:0">Nhập mã 6 số gửi tới <b>${esc(showPh(f.ph))}</b>. <button class="link" id="back">Sửa thông tin</button></p>
   ${SV?(demo?`<div class="note">Máy chủ chạy thử chưa gửi SMS thật. Mã của bạn là <b id="demoOtp">${esc(demo)}</b></div>`:''):`<div class="note">Bản chạy thử chưa gửi SMS thật. Mã của bạn là <b id="demoOtp">${o.code}</b></div>`}
   <label for="otp">Mã 6 số</label><input id="otp" class="otpin" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="······"><div class="err" id="er"></div>
   <button class="btn1" id="ok" style="margin-top:12px">Gửi hồ sơ đăng ký</button></div>`;
  $('back').onclick=()=>{reg();$('rn').value=f.n;$('rph').value=showPh(f.ph);$('rveh').value=f.veh;$('rpl').value=f.plate;$('ryr').value=f.yr||'';$('rar').value=f.area};
  const er=$('er'),inp=$('otp');let wait=false;
  const ok=async()=>{const v=inp.value.replace(/\D/g,'');if(v.length!==6){er.textContent='Nhập đủ 6 số.';return}
    if(SV){if(wait)return;wait=true;const x=await VC.srv.apply({...f,code:v});wait=false;if(x.err){er.textContent=x.msg;return}}
    else{if(Date.now()>o.exp){er.textContent='Mã đã hết hạn. Bấm Sửa thông tin rồi gửi lại.';return}
      if(o.tries>=5){er.textContent='Nhập sai quá 5 lần. Bấm Sửa thông tin rồi gửi lại.';return}
      if(v!==o.code){o.tries++;er.textContent=`Mã chưa đúng, còn ${5-o.tries} lần thử.`;return}
      const D=drivers();if(D.some(d=>d.ph===f.ph)){er.textContent='Số này đã đăng ký làm tài xế.';return}
      D.push({id:'D'+(Math.max(0,...D.map(d=>+d.id.slice(1)||0))+1),n:f.n,ph:f.ph,plate:f.plate,veh:f.veh,on:false,lock:true,pend:true,reg:{t:Date.now(),...(f.area?{area:f.area}:{})},own:{loai:'canhan'},...(f.yr?{yr:f.yr}:{})});saveDrivers(D)}
    regDone(f)};
  $('ok').onclick=ok;inp.oninput=()=>{er.textContent='';if(inp.value.replace(/\D/g,'').length===6)ok()};
}
function regDone(f){
  $('main').innerHTML=`<div class="card regv" id="regDone"><h2>✅ Đã gửi hồ sơ</h2><p>Cảm ơn ${esc(f.n)}. NVC sẽ gọi tới <b>${esc(showPh(f.ph))}</b> trong 24 giờ để hẹn xem giấy tờ.</p>
   <div class="note">Chuẩn bị bản gốc: <b>CCCD</b>, <b>bằng lái</b> đúng loại xe, <b>đăng ký xe</b> (cà vẹt) và bảo hiểm xe còn hạn.</div>
   <p class="mute">Hồ sơ được duyệt thì bạn đăng nhập bằng số điện thoại này và bắt đầu nhận đơn.</p>
   <button class="btn1" id="toLogin">Về màn đăng nhập</button></div>`;
  $('toLogin').onclick=login;
}
return reg};
