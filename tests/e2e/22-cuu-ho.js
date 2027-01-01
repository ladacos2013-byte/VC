// Mục 22. Cứu hộ ô tô: khách đặt xe sàn trượt, giá mở cửa + km, phụ phí đêm; chỉ tài xế xe cứu hộ nhận; phí BOT theo vé
// Chạy qua tests/e2e.js (ONLY=22 để chạy riêng mục này).
module.exports=async({nc,page,phone,ok,see,until,T,SH})=>{
  console.log('22. Cứu hộ ô tô');
  {const ctx=await nc(phone),c=await page(ctx,'index.html');
   await c.evaluate(()=>{localStorage.vc_settings=JSON.stringify({sim:false})});await c.reload();await c.waitForTimeout(1500);
   await c.click('[data-svc="tow"]');await c.waitForTimeout(300);
   const bk=T(await c.locator('#vBook').innerText());
   ok(/Xe đang hỏng ở/.test(bk)&&await c.getAttribute('#to','placeholder')==='Chở xe về gara nào?'&&!await c.locator('#towCard').isVisible(),'chọn Cứu hộ ô tô: bước 1 hỏi vị trí xe hỏng và gara');
   ok(!(await c.locator('#rider').isVisible())&&!(await c.locator('#addStop').isVisible()),'cứu hộ không có người đi và thêm điểm đến');
   await c.fill('#from','Chợ Bến Thành, Quận 1');await c.fill('#to','Bãi Sau, Vũng Tàu');await c.locator('#to').blur();await c.waitForTimeout(400);
   const p=await c.evaluate(()=>({r:calc(),veh:document.querySelector('#veh .v.on')?.dataset.id}));
   ok(p.r.lines[0][1]>900000,'giá cứu hộ: mở cửa 900.000 đ gồm 10 km đầu, cộng tiền km tiếp theo',{veh:p.veh,l:p.r.lines.slice(0,3)});
   await c.click('#go');ok(await c.evaluate(()=>VC.buoc.b())===2&&await c.locator('#towCard').isVisible(),'bước 2: thông tin xe cần cứu hộ');
   await c.click('#go');await c.waitForTimeout(300);
   ok(/biển số/i.test(T(await c.locator('.toast').innerText().catch(()=>''))),'chưa nhập biển số thì nhắc nhập');
   await c.fill('#carP','51h-123.45');await c.selectOption('#carS',{index:2});await c.click('#go');await c.waitForTimeout(400);
   const n0=await c.evaluate(()=>VC.orders().length),chan=async re=>await see(c.locator('.toast'),re)&&!await c.isVisible('#sheet')&&await c.evaluate(()=>VC.orders().length)===n0;
   ok(await chan(/Chụp ảnh xe để đặt/)&&await c.locator('#tp .tpi').count()===2,'chưa có ảnh: không đặt được, nhắc chụp ảnh xe');
   const anh=async m=>Buffer.from((await c.evaluate(m=>{const v=document.createElement('canvas');v.width=1600;v.height=1200;const x=v.getContext('2d');for(let i=0;i<48;i++){x.fillStyle=`hsl(${m+i*7} 70% ${30+i}%)`;x.fillRect(i%8*200,(i/8|0)*200,200,200)}return v.toDataURL('image/jpeg')},m)).split(',')[1],'base64');
   await c.setInputFiles('#tq_x',{name:'loi.jpg',mimeType:'image/jpeg',buffer:Buffer.from('x')});ok(await see(c.locator('.toast'),/Không mở được ảnh/)&&await c.locator('#tp img').count()===0,'file không phải ảnh: báo rõ');
   ok(await c.getAttribute('#tp_x','capture')==='environment'&&await c.getAttribute('#tq_x','capture')===null,'một nút mở máy ảnh, một nút chọn ảnh có sẵn');
   await c.setInputFiles('#tp_x',{name:'xe.jpg',mimeType:'image/jpeg',buffer:await anh(10)});await c.setInputFiles('#tq_b',{name:'bien.jpg',mimeType:'image/jpeg',buffer:await anh(200)});ok(await until(c,()=>document.querySelectorAll('#tp img').length===2),'hiện ảnh xe và ảnh biển số đã chọn');
   await c.click('[data-tpx=b]');ok(await c.locator('#tp img').count()===1,'xoá được ảnh chụp hỏng');await c.click('#go');ok(await chan(/Chụp ảnh biển số để đặt/),'mới có ảnh xe: vẫn không đặt được, nhắc ảnh biển số');await c.setInputFiles('#tp_b',{name:'bien.jpg',mimeType:'image/jpeg',buffer:await anh(200)});await until(c,()=>document.querySelectorAll('#tp img').length===2);if(SH)await c.locator('#towCard').screenshot({path:SH+'/22-chup-anh.png'});
   await c.click('#go');ok(await c.evaluate(()=>VC.buoc.b())===3&&/51H-123\.45/.test(await c.innerText('#bxX'))&&await c.evaluate(()=>VC.orders().length)===n0,'đủ thông tin: sang bước xem lại, chưa đặt');await c.click('#go');await c.waitForTimeout(400);
   if(await c.locator('#lgPh').count()&&await c.locator('#lgPh').isVisible()){await c.fill('#lgPh','0909123456');await c.click('#lgGo');await c.waitForTimeout(300);await c.fill('#otpIn',await c.locator('#demoOtp').textContent());await c.waitForTimeout(300);
     if(await c.locator('#suN').count()){await c.fill('#suN','Nguyễn Văn A');await c.click('#suGo')}await c.waitForTimeout(1200)}
   const o=await c.evaluate(()=>VC.orders()[0]);
   ok(o&&o.tow&&o.vid==='tow'&&o.car&&o.car.p==='51H-123.45'&&o.drops.length===1,'khách gọi xe cứu hộ: đơn lưu loại xe, biển số, tình trạng',o&&{tow:o.tow,vid:o.vid,car:o.car});
   ok(await see(c.locator('body'),/Đang tìm xe cứu hộ/),'khách thấy trạng thái "Đang tìm xe cứu hộ"');
   {const g=await c.evaluate(()=>{const o=VC.orders()[0];return [o.picN.join('|'),o.pics.length,o.pics.every(p=>/^data:image/.test(p)),document.querySelectorAll('#tInfo .thumbs img').length,document.querySelectorAll('#tp img').length]});ok(g.join()==='Ảnh xe|Ảnh biển số,2,true,2,0','đơn lưu đủ 2 ảnh, khách xem lại được, ô ảnh trống cho lần sau',g)}
   // Tài xế ô tô thường không thấy đơn cứu hộ; tài xế xe cứu hộ (Trung, D15) nhận được
   const d=await page(ctx,'driver.html');await d.fill('#ph','0901000005');await d.click('#go');await d.waitForTimeout(300);await d.fill('#otp',await d.textContent('#demoOtp'));await d.waitForTimeout(1500);
   await d.click('[data-t="new"]').catch(()=>{});await d.waitForTimeout(300);
   ok(await d.locator(`[data-take="${o.id}"]`).count()===0,'tài xế ô tô thường không nhận được đơn cứu hộ');
   await d.evaluate(()=>{localStorage.removeItem(VC.K.dsess)});await d.reload();await d.waitForTimeout(800);
   await d.fill('#ph','0901000015');await d.click('#go');await d.waitForTimeout(300);await d.fill('#otp',await d.textContent('#demoOtp'));await d.waitForTimeout(1500);
   await d.click('[data-t="new"]').catch(()=>{});await d.waitForTimeout(300);
   ok(/Cứu hộ ô tô/.test(T(await d.locator('.job',{has:d.locator(`[data-take="${o.id}"]`)}).first().innerText().catch(()=>''))),'tài xế xe cứu hộ thấy đơn, ghi rõ Cứu hộ ô tô');
   {const J=d.locator('.job',{has:d.locator(`[data-take="${o.id}"]`)}).first();ok(await J.locator('.tpic img').count()===2&&/Ảnh biển số/.test(await J.locator('.tpic').innerText()),'đơn mới: tài xế thấy ảnh xe và biển số trước khi nhận');if(SH)await J.screenshot({path:SH+'/22-tai-xe.png'});
    await J.locator('[data-tpic="1"]').click();ok(await d.evaluate(()=>{const i=document.querySelector('#shBody img');return i&&i.naturalWidth>=800&&/Ảnh biển số/.test(document.querySelector('#shBody h2').textContent)}),'bấm ảnh: xem to, đủ nét đọc biển số');await d.click('#shX')}
   await d.click(`[data-take="${o.id}"]`);await d.waitForTimeout(500);await d.click('[data-t="run"]').catch(()=>{});await d.waitForTimeout(300);
   const st=()=>d.evaluate(id=>VC.stage(VC.orders().find(x=>x.id===id)),o.id);
   ok(await st()===1&&/Bắt đầu cứu hộ/.test(await d.locator(`[data-board="${o.id}"]`).innerText()),'tài xế nhận đơn, hỏi mã khách để bắt đầu cứu hộ');
   ok(await d.locator(`#tr_${o.id} .tpic img`).count()===2,'đang chạy: thẻ chuyến vẫn có ảnh');
   const otp=await d.evaluate(id=>VC.orders().find(x=>x.id===id).otp[0],o.id);
   await d.fill(`#bd_${o.id}`,otp);await d.waitForTimeout(1300);
   ok(await st()===2&&/Đã đưa xe lên sàn/.test(await d.locator(`[data-step="${o.id}"]`).innerText()),'đúng mã: bước đưa xe lên sàn');
   const t0=await d.evaluate(id=>VC.orders().find(x=>x.id===id).total,o.id),m0=await d.evaluate(id=>VC.money(VC.orders().find(x=>x.id===id)).inc,o.id);
   await d.fill(`#bt_${o.id}`,'35.000');await d.click(`[data-bot="${o.id}"]`);await d.waitForTimeout(400);
   const b1=await d.evaluate(id=>{const o=VC.orders().find(x=>x.id===id);return {t:o.total,bot:o.bot,inc:VC.money(o).inc,l:o.lines.some(l=>/BOT/.test(l[0])),ch:(o.chat||[]).some(m=>/BOT/.test(m.x))}},o.id);
   ok(b1.bot===35000&&b1.t===t0+35000&&b1.inc===m0+35000&&b1.l&&b1.ch,'nhập phí BOT theo vé: cộng vào tiền khách trả, tài xế hưởng đủ, khách được nhắn',b1);
   await d.click(`[data-step="${o.id}"]`);await d.waitForTimeout(400);ok(await st()===3,'đang chở xe về gara');
   ok(/Đã giao xe tại gara/.test(await d.locator(`[data-step="${o.id}"]`).innerText()),'nút kết thúc ghi "Đã giao xe tại gara"');
   await d.click(`[data-step="${o.id}"]`);await d.waitForTimeout(600);ok(await st()===4,'giao xe tại gara xong');
   // "Đã nhận đủ tiền?": khách trả tiền mặt → hỏi tài xế, chưa bấm thì chưa nhận chuyến tiếp, mở lại app vẫn hỏi
   const tot=await d.evaluate(id=>VC.orders().find(x=>x.id===id).total,o.id);
   ok(await see(d.locator(`#cq_${o.id}`),/Đã nhận đủ tiền\?/)&&T(await d.locator(`#cq_${o.id}`).innerText()).includes(T(await d.evaluate(v=>VC.fmt(v),tot))),'kết thúc chuyến: hỏi đã nhận đủ tiền, kèm số tiền (gồm phí BOT)');
   ok(await d.locator(`#cq_${o.id} button`).filter({hasText:/Khách chuyển khoản cho NVC/}).count()===0&&await d.locator(`[data-cashok="${o.id}"]`).count()===1&&!/chưa trả/i.test(await d.locator(`#cq_${o.id}`).innerText()),'tài xế chưa có tài khoản: thu tiền mặt, không còn lựa chọn chuyển cho NVC');
   await d.reload();await d.waitForTimeout(1200);ok(await d.locator(`#cq_${o.id}`).count()===1&&await d.locator('[data-take]').count()===0,'mở lại app vẫn hỏi, chưa thấy đơn mới');
   await d.click(`[data-cashrep="${o.id}"]`);await d.fill('#crW','Khách hẹn chuyển khoản sau');await d.click('#crGo');await d.waitForTimeout(300);
   ok(await see(d.locator(`#cq_${o.id}`),/Đã báo NVC/),'báo sự cố về tiền: NVC nhận được, tài xế chờ NVC');
   ok(await d.evaluate(id=>VC.orders().find(x=>x.id===id).cashRep.why==='Khách hẹn chuyển khoản sau',o.id),'lưu nội dung sự cố cho quản trị');
   {const ls=()=>d.evaluate(id=>{const o=VC.orders().find(x=>x.id===id),l=VC.ledger(o.dId);return {bal:l.bal,pay:o.pay,cash:VC.money(o).cash,tot:o.total}},o.id),A=await ls();await d.click(`[data-cashok="${o.id}"]`);await d.waitForTimeout(400);const B=await ls();ok(A.pay==='Tiền mặt'&&A.cash===A.tot&&B.cash===B.tot&&B.bal===A.bal,'xác nhận tiền mặt: tài xế cầm đủ tiền gồm phí BOT, công nợ tính một lần',[A,B])}
   ok(await d.locator(`#cq_${o.id}`).count()===0&&await d.evaluate(id=>VC.orders().find(x=>x.id===id).cashOk.by==='Tài xế',o.id),'bấm Đã nhận: hết hỏi, nhận chuyến tiếp được');
   // Đơn trả qua app không hỏi
   await d.evaluate(id=>{VC.updOrder(id,x=>{delete x.cashAsk;delete x.cashOk;x.pay='Ví NVC'});},o.id);ok(await d.evaluate(id=>!VC.cashMark(id)||VC.cashDue(VC.orders().find(x=>x.id===id))>0,o.id),'đơn trả qua app không hỏi (chỉ hỏi phần tiền mặt như phí BOT)');
   await ctx.close()}
};
