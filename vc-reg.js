// App tài xế (driver.html): màn đăng ký làm tài xế. driver.html gọi VC.drvReg({...}) và nhận lại hàm reg() mở màn đăng ký.
VC.drvReg=({$,esc,VN,login,drivers,saveDrivers,otp6,showPh,normPh,validPh,shrink,toast})=>{
// Ảnh giấy tờ chụp lúc đăng ký: NVC xem trước trên trang quản lý (chỉ quản trị và chính tài xế thấy)
const PICS=[['av','Ảnh chân dung'],['cf','CCCD mặt trước'],['cb','CCCD mặt sau'],['bl','Bằng lái xe'],['dk','Đăng ký xe (cà vẹt)']];
let pics={};
const picBox=([k,n])=>`<label class="rpic${pics[k]?' on':''}" for="rp_${k}">${pics[k]?`<img src="${esc(pics[k])}" alt="${esc(n)}">`:'<span class="rpi" aria-hidden="true">📷</span>'}<b>${esc(n)}</b><small>${pics[k]?'Bấm để chụp lại':'Bấm để chụp'}</small><input type="file" accept="image/*"${k==='av'?' capture="user"':''} id="rp_${k}" data-rp="${k}" class="hide"></label>`;
// ---- Đăng ký làm tài xế: điền hồ sơ, xác nhận số bằng mã OTP, chờ NVC duyệt (gọi hẹn xem giấy tờ) rồi mới đăng nhập được
function reg(){
  if(location.search)history.replaceState(null,'','driver.html');
  $('nav').classList.add('hide');$('onWrap').classList.add('hide');$('who').textContent='Đăng ký làm tài xế đối tác NVC';
  const Y=new Date().getFullYear();
  $('main').innerHTML=`<div class="card regv" id="regCard"><h2>Đăng ký làm tài xế</h2><p class="mute" style="margin:0">Điền thông tin bên dưới. Chụp ảnh CCCD, bằng lái, đăng ký xe ngay tại đây. NVC xem hồ sơ và gọi lại trong 24 giờ.</p>
   <label for="rn">Họ và tên</label><input id="rn" autocomplete="name" maxlength="60" placeholder="Nguyễn Văn A">
   <label for="rph">Số điện thoại</label><input id="rph" type="tel" inputmode="tel" autocomplete="tel" placeholder="09xx xxx xxx">
   <label for="rveh">Loại xe</label><select id="rveh">${Object.entries(VN).filter(([k])=>k!=='xm').map(([k,v])=>`<option value="${k}">${esc(v)}</option>`).join('')}</select>
   <label for="rpl">Biển số xe</label><input id="rpl" maxlength="20" placeholder="59-X1 123.45" autocapitalize="characters">
   <label for="ryr">Lái xe từ năm <span class="mute">(không bắt buộc)</span></label><input id="ryr" type="number" inputmode="numeric" min="1970" max="${Y}" placeholder="2015">
   <label for="rar">Khu vực muốn chạy <span class="mute">(không bắt buộc)</span></label><input id="rar" maxlength="80" placeholder="Quận 1, Bình Thạnh…">
   <label style="margin-top:14px">Ảnh giấy tờ</label><p class="mute" style="margin:0 0 8px;font-size:14px"><b>Ảnh chân dung</b> chụp như ảnh thẻ: nhìn thẳng, rõ mặt, không đeo kính râm, khẩu trang, mũ; đứng trước nền sáng. Giấy tờ chụp rõ, đủ 4 góc, không loá. Chỉ NVC thấy các ảnh này.</p>
   <div class="rpics" id="rpics">${PICS.map(picBox).join('')}</div>
   <label class="chk" style="display:flex;gap:8px;align-items:flex-start;margin-top:12px"><input type="checkbox" id="rok" style="margin-top:2px"><span>Tôi cam kết thông tin đúng sự thật và đồng ý cho NVC kiểm tra giấy tờ, lý lịch lái xe.</span></label>
   <div class="err" id="er"></div>
   <button class="btn1" id="rgo" style="margin-top:12px">Gửi mã xác nhận</button>
   <p class="mute" style="margin:14px 0 0;text-align:center">Đã có tài khoản? <button class="link" id="toLogin">Đăng nhập</button></p></div>`;
  $('toLogin').onclick=login;
  $('rpics').onchange=async e=>{const t=e.target,k=t.dataset.rp;if(!k||!t.files[0])return;const u=await shrink(t.files[0],1280);if(!u){toast('Không đọc được ảnh, chụp lại giúp NVC');return}
    if(u.length>1.4e6){toast('Ảnh quá lớn, chụp lại gần hơn');return}pics[k]=u;const L=t.closest('label');L.outerHTML=picBox(PICS.find(x=>x[0]===k));$('er').textContent=''};
  $('rgo').onclick=async()=>{const er=$('er'),f={n:$('rn').value.trim(),ph:normPh($('rph').value),veh:$('rveh').value,plate:$('rpl').value.trim().toUpperCase(),yr:+$('ryr').value||0,area:$('rar').value.trim()};
    if(f.n.length<2){er.textContent='Nhập họ và tên.';return}
    if(!validPh(f.ph)){er.textContent='Số điện thoại chưa đúng.';return}
    if(!f.plate){er.textContent='Nhập biển số xe.';return}
    if(f.yr&&(f.yr<1970||f.yr>Y)){er.textContent='Năm bắt đầu lái xe chưa đúng.';return}
    const miss=PICS.filter(([k])=>!pics[k]);if(miss.length){er.textContent='Chụp thêm: '+miss.map(x=>x[1]).join(', ')+'.';return}
    f.pics={...pics};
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
   ${SV?(demo?`<div class="note">Máy chủ chạy thử chưa gửi SMS thật. Mã của bạn là <b id="demoOtp">${esc(demo)}</b></div>`:`<div class="note">${VC.srv.waitTxt(f.ph)}</div>`):`<div class="note">Bản chạy thử chưa gửi SMS thật. Mã của bạn là <b id="demoOtp">${o.code}</b></div>`}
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
      D.push({id:'D'+(Math.max(0,...D.map(d=>+d.id.slice(1)||0))+1),n:f.n,ph:f.ph,plate:f.plate,veh:f.veh,on:false,lock:true,pend:true,reg:{t:Date.now(),...(f.area?{area:f.area}:{})},regPic:f.pics,own:{loai:'canhan'},...(f.yr?{yr:f.yr}:{})});saveDrivers(D)}
    pics={};regDone(f)};
  $('ok').onclick=ok;inp.oninput=()=>{er.textContent='';if(inp.value.replace(/\D/g,'').length===6)ok()};
}
function regDone(f){
  $('main').innerHTML=`<div class="card regv" id="regDone"><h2>✅ Đã gửi hồ sơ</h2><p>Cảm ơn ${esc(f.n)}. NVC sẽ gọi tới <b>${esc(showPh(f.ph))}</b> trong 24 giờ để hẹn xem giấy tờ.</p>
   <div class="note">NVC đã nhận ảnh giấy tờ của bạn. Nếu ảnh chưa rõ, NVC sẽ hẹn xem bản gốc: <b>CCCD</b>, <b>bằng lái</b> đúng loại xe, <b>đăng ký xe</b> (cà vẹt) và bảo hiểm xe còn hạn.</div>
   <p class="mute">Hồ sơ được duyệt thì bạn đăng nhập bằng số điện thoại này và bắt đầu nhận đơn.</p>
   <button class="btn1" id="toLogin">Về màn đăng nhập</button></div>`;
  $('toLogin').onclick=login;
}
return reg};

// Hồ sơ tài xế tự đăng ký (app tài xế › Đăng ký làm tài xế): gọi hẹn xem giấy tờ rồi duyệt hoặc từ chối
VC.regCard=(R,{esc,showPh,when,VN})=>R.length?`<div class="card" id="regCard"><h2>🆕 Hồ sơ đăng ký tài xế (${R.length})</h2><p class="hint">Bấm ảnh để phóng to. Kiểm tra tên, hạng bằng lái, biển số khớp hồ sơ; ảnh chưa rõ thì hẹn xem bản gốc. Duyệt xong tài xế đăng nhập được.</p>
  ${R.sort((a,b)=>((b.reg||{}).t||0)-((a.reg||{}).t||0)).map(d=>`<div class="tk"><b>${esc(d.n)}</b> · <a href="tel:${esc(d.ph)}">${esc(showPh(d.ph))}</a> · ${esc(VN[d.veh]||d.veh)} · ${esc(d.plate)}
   <div class="small">${d.reg&&d.reg.t?'Đăng ký '+esc(when(d.reg.t)):''}${d.yr?` · lái xe từ ${d.yr}`:''}${d.reg&&d.reg.area?' · khu vực: '+esc(d.reg.area):''}</div>
   ${(P=>P.some(([k])=>(d.regPic||{})[k])?`<div class="rgpics">${P.map(([k,n])=>(d.regPic||{})[k]?`<figure><img class="rgpic" src="${esc(d.regPic[k])}" alt="${n} của ${esc(d.n)}"><figcaption class="small">${n}</figcaption></figure>`:`<figure><div class="small rgno">Thiếu ảnh</div>${n}</figure>`).join('')}</div>`:'<div class="small">Không kèm ảnh, hẹn xem bản gốc.</div>')([['av','Chân dung'],['cf','CCCD mặt trước'],['cb','CCCD mặt sau'],['bl','Bằng lái'],['dk','Cà vẹt xe']])}
   <div class="chips" style="margin-top:8px"><button class="btn b1 sm" data-rgok="${esc(d.id)}">Duyệt, cho nhận đơn</button><button class="btn b3 sm" data-rgno="${esc(d.id)}">Từ chối, xoá hồ sơ</button></div></div>`).join('')}</div>`:'';
// Trang quản lý: thấy hồ sơ tài xế mới (đồng bộ từ máy chủ hoặc cùng trình duyệt) thì báo ngay
VC.regWatch=fn=>{let seen=null;setInterval(()=>{const L=VC.drivers().filter(d=>d.pend).map(d=>d.id);if(seen){const nw=L.filter(x=>!seen.includes(x));if(nw.length)fn(nw)}seen=L},4000)};
// Máy chủ thật: quản trị bật thông báo đẩy trên máy này để biết có tài xế đăng ký cả khi đã đóng trang
VC.admPush=()=>{const V=VC.srv;if(!V||!V.on||!V.has('a')||!V.canPush()||V.pushFor('a'))return '';const no=Notification.permission==='denied';
  return `<div class="card" id="apNote"><b>🔔 Thông báo cho quản trị</b><p class="hint">${no?'Trình duyệt đang chặn thông báo. Mở cài đặt trang web, cho phép Thông báo.':'Bật để máy này báo ngay khi có tài xế mới đăng ký, kể cả khi đã đóng trang.'}</p>${no?'':'<button class="btn b1 sm" id="apGo">Bật thông báo</button>'}</div>`};
document.addEventListener('click',async e=>{if(!e.target.closest('#apGo'))return;const p=await Notification.requestPermission();if(p!=='granted')return;
  const ok=await VC.srv.pushSub();if(ok){const n=document.getElementById('apNote');if(n)n.remove()}VC.toast(ok?'Đã bật thông báo quản trị':'Chưa bật được, thử lại sau')});
// Trang quản lý: mã đăng nhập đang chờ (máy chủ không gửi mã về app). Nhân viên nhắn Zalo / gọi đọc mã cho đúng số điện thoại.
(()=>{if(!/admin\.html/.test(location.pathname))return;let last='';const RL={c:'Khách',d:'Tài xế',r:'Đăng ký tài xế'};
  async function tick(){const V=VC.srv,P=document.getElementById('pDash');if(!V||!V.on||!V.has('a')||V.showOtp||!P||document.hidden)return;
    const L=await V.desk();if(!L)return;const h=L.length?`<div class="card" id="otpDesk"><b>🔑 Mã đăng nhập đang chờ (${L.length})</b><p class="hint">Chưa có SMS: nhắn Zalo hoặc gọi đúng số điện thoại để đọc mã. Không đọc mã cho số khác.</p>${L.map(x=>`<div class="row" style="align-items:center;gap:8px"><span>${RL[x.role]||''} <b>${VC.showPh(x.ph)}</b> · còn ${Math.max(1,Math.ceil((x.exp-Date.now())/6e4))} phút</span><b style="font-size:22px;letter-spacing:3px">${x.code}</b><a class="btn2" href="https://zalo.me/${x.ph}" target="_blank" rel="noopener">Zalo</a><a class="btn2" href="tel:${x.ph}">Gọi</a></div>`).join('')}</div>`:'';
    let el=document.getElementById('otpDesk');if(h===last&&(el||!h))return;last=h;
    if(!h){el&&el.remove();return}if(el)el.outerHTML=h;else P.insertAdjacentHTML('afterbegin',h)}
  setInterval(tick,5000);setTimeout(tick,800)})();
