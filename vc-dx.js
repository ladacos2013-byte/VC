// NVC – các bảng ít dùng của app tài xế (rút tiền, mục tiêu, trả lời đánh giá, kháng cáo, xoá tài khoản, cài app iPhone).
// Tách khỏi driver.html cho nhẹ; driver.html tải file này khi tài xế bấm tới (VC.need), truyền các hàm của trang qua X.
(function(){VC.dx={
wd(X,d){const {sheet,closeSheet,toast,esc,fmt,app,drivers,saveDrivers,updOrder}=X;const S=VC.debtState(d),C=VC.EX.taiKhoan,B=d.bank||{};
  sheet(`<h2>Rút tiền về ngân hàng</h2><p class="mute" style="margin:0">Có thể rút <b>${fmt(S.avail)}</b>${S.wd?` (đang chờ duyệt ${fmt(S.wd)})`:''}. NVC duyệt rồi chuyển khoản, thường trong ngày làm việc.</p>
   <label for="wdA">Số tiền rút</label><input id="wdA" inputmode="numeric" value="${S.avail}">
   <label for="wdB">Ngân hàng</label><input id="wdB" value="${esc(B.ten||'')}" placeholder="Ví dụ: Vietcombank">
   <label for="wdN">Số tài khoản</label><input id="wdN" inputmode="numeric" value="${esc(B.soTk||'')}">
   <label for="wdC">Tên chủ tài khoản</label><input id="wdC" value="${esc(B.chuTk||d.n)}" style="text-transform:uppercase">
   <div class="err" id="wdE"></div><button class="btn1" id="wdGo" style="margin-top:8px">Gửi yêu cầu rút</button>
   <p class="mute" style="font-size:13px;margin:6px 0 0">Rút tối thiểu ${fmt(C.rutToiThieu)}. Tài khoản phải đứng tên bạn.</p>`,r=>{
    r.querySelector('#wdGo').onclick=()=>{const v=+String(r.querySelector('#wdA').value).replace(/\D/g,''),err=VC.wdReq(d.id,v,{ten:r.querySelector('#wdB').value.trim(),soTk:r.querySelector('#wdN').value.replace(/\D/g,''),chuTk:r.querySelector('#wdC').value.trim()});
      if(err){r.querySelector('#wdE').textContent=err;return}closeSheet();toast('Đã gửi yêu cầu rút '+fmt(v)+', chờ NVC duyệt',4000);app()}})},
del(X,d){const {sheet,closeSheet,toast,esc,fmt,app,drivers,saveDrivers,updOrder}=X;const why=VC.drvDelBlock(d.id);sheet(`<h2>Yêu cầu xoá tài khoản?</h2><p class="mute">NVC đối soát tiền và giữ hồ sơ thuế theo luật, rồi xoá tên, số điện thoại, biển số và giấy tờ của bạn. Tài khoản bị khoá khi xoá xong.</p>${why?`<div class="note">${esc(why)} <span>NVC sẽ liên hệ để xử lý.</span></div>`:''}
    <div class="g3" style="margin-top:12px"><button class="btn2" id="daN">Giữ tài khoản</button><button class="btnx" id="daY">Gửi yêu cầu</button></div>`,r=>{r.querySelector('#daN').onclick=closeSheet;
    r.querySelector('#daY').onclick=()=>{const A=drivers(),z=A.find(y=>y.id===d.id);z.delReq={t:Date.now()};saveDrivers(A);VC.audit('Tài xế yêu cầu xoá tài khoản',d.id,'','');closeSheet();toast('Đã gửi yêu cầu xoá');app()}});},
goal(X,d){const {sheet,closeSheet,toast,esc,fmt,app,drivers,saveDrivers,updOrder}=X;const g=d.goal||500000;sheet(`<h2>Mục tiêu thu nhập hôm nay</h2><p class="mute">Đặt mục tiêu vừa sức để theo dõi tiến độ mỗi chuyến.</p>
    <div class="chips">${[300000,500000,800000,1000000,1500000].map(v=>`<button class="chip${v===g?' on':''}" data-g="${v}">${fmt(v)}</button>`).join('')}</div>
    <h3 style="margin:14px 0 6px;font-size:15px">Mục tiêu tuần</h3><div class="chips">${[2000000,3000000,5000000,7000000,10000000].map(v=>`<button class="chip${v===(d.goalW||g*6)?' on':''}" data-gw="${v}">${fmt(v)}</button>`).join('')}</div>`,r=>{
     r.onclick=e=>{const b=e.target.closest('[data-g],[data-gw]');if(!b)return;const a=drivers(),z=a.find(y=>y.id===d.id),w=!!b.dataset.gw;if(w)z.goalW=+b.dataset.gw;else z.goal=+b.dataset.g;saveDrivers(a);closeSheet();toast(`Đã đặt mục tiêu ${w?'tuần':'ngày'} `+fmt(w?z.goalW:z.goal));app()}});},
reply(X,id,rp){const {sheet,closeSheet,toast,esc,fmt,app,drivers,saveDrivers,updOrder}=X;sheet(`<h2>${rp?'Trả lời đánh giá đơn '+esc(id):'Giải trình yêu cầu hoàn phí đơn '+esc(id)}</h2><p class="mute">${rp?'Câu trả lời hiện công khai cho khách khác khi xem đánh giá của bạn. Lịch sự, ngắn gọn; NVC có thể ẩn câu trả lời không phù hợp.':'NVC đọc giải trình của bạn trước khi quyết định có hoàn phí chọn tài xế cho khách hay không.'}</p><textarea id="rpTx" style="min-height:90px;width:100%" placeholder="${rp?'Ví dụ: Cảm ơn anh chị, lần sau em sẽ gọi báo trước khi đến.':'Ví dụ: Kẹt xe trên cao tốc, em đã nhắn khách báo trễ 20 phút.'}"></textarea><button class="btn1" id="rpGo" style="margin-top:10px;width:100%">Gửi</button>`,
      r=>r.querySelector('#rpGo').onclick=()=>{const v=r.querySelector('#rpTx').value.trim();if(v.length<3){toast('Nhập nội dung');return}updOrder(id,o=>{if(rp)o.rate.reply={x:v,t:Date.now(),st:'Hiện'};else if(o.pkRf)o.pkRf.drv=v});closeSheet();toast(rp?'Đã đăng câu trả lời':'Đã gửi giải trình');app()});},
appeal(X,id){const {sheet,closeSheet,toast,esc,fmt,app,drivers,saveDrivers,updOrder}=X;const R=['Khách đánh giá nhầm tài xế','Đã giao đúng, có ảnh lúc giao','Trễ do khách bắt chờ lâu','Hàng đã hỏng từ trước khi lấy','Khác'];let why=R[0];
    sheet(`<h2>Kháng cáo đánh giá đơn ${esc(id)}</h2><p class="mute">NVC xem xét trong 48 giờ. Đánh giá được gỡ sẽ không tính vào điểm của bạn.</p>
     <div class="chips" id="apR">${R.map((t,i)=>`<button class="chip${i===0?' on':''}" data-r="${esc(t)}">${esc(t)}</button>`).join('')}</div>
     <label for="apT">Giải thích thêm</label><textarea id="apT" style="min-height:80px" placeholder="Ví dụ: khách nhận hàng đủ, có ảnh lúc giao"></textarea>
     <div class="err" id="apE"></div><button class="btn1" id="apGo" style="margin-top:10px">Gửi kháng cáo</button>`,r=>{
      r.querySelector('#apR').onclick=e=>{const b=e.target.closest('[data-r]');if(!b)return;why=b.dataset.r;r.querySelectorAll('#apR .chip').forEach(c=>c.classList.toggle('on',c===b))};
      r.querySelector('#apGo').onclick=()=>{const t=r.querySelector('#apT').value.trim();if(t.length<5){r.querySelector('#apE').textContent='Giải thích ngắn gọn để NVC xử lý nhanh hơn.';return}
        updOrder(id,o=>{o.appeal={t:Date.now(),why:why+': '+t,st:'Chờ duyệt'}});closeSheet();toast('Đã gửi kháng cáo');app()}});},
inst(X){const {sheet,closeSheet,toast,esc,fmt,app,drivers,saveDrivers,updOrder}=X;VC.pwa.install.go().then(r=>{if(r==='ios')sheet(`<h2>Cài app trên iPhone, iPad</h2><ol style="padding-left:20px;line-height:1.6"><li>Bấm nút Chia sẻ ở thanh dưới của Safari</li><li>Chọn <b>Thêm vào MH chính</b></li><li>Bấm <b>Thêm</b></li></ol><button class="btn2" id="iosX" style="width:100%">Đã hiểu</button>`,r=>{r.querySelector('#iosX').onclick=closeSheet});else if(r==='accepted')toast('Đã cài app');app()});}
}})();
