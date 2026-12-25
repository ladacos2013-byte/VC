// Mục 3. App tài xế
// Chạy qua tests/e2e.js (ONLY=3 để chạy riêng mục này).
module.exports=async({b,nc,page,phone,ok,see,until,shot,seed,T,U,SH,ERR})=>{
  console.log('3. App tài xế');
  {const ctx=await nc(phone),a=await page(ctx,'index.html');await a.evaluate(seed);
   const d=await page(ctx,'driver.html');await d.fill('#ph','0901000010');await d.click('#go');await d.waitForTimeout(300);await d.fill('#otp',await d.textContent('#demoOtp'));await d.waitForTimeout(1500);
   await d.click('[data-t="new"]');await d.waitForTimeout(300);
   const job=T(await d.locator('.job',{has:d.locator('[data-take="VC400007"]')}).first().innerText().catch(()=>''));
   await d.locator('.job',{has:d.locator('[data-take="VC400007"]')}).first().evaluate(e=>e.scrollIntoView({block:'center'}));await shot(d,'3-xac-nhan-lich');ok(/Khách đặt lịch/.test(job)&&/Xác nhận lịch/.test(job),'đơn đặt trước có nút Xác nhận lịch',job.slice(0,160));
   ok(/Khách quen/.test(T(await d.locator('.job').first().innerText())),'nhãn khách quen');
   await d.click('[data-nowant="VC400005"]');await d.waitForTimeout(300);await d.click('#shBody [data-why="0"]');await d.waitForTimeout(500);
   const o5=await d.evaluate(()=>VC.orders().find(x=>x.id==='VC400005'));
   ok(o5.wantWhy==='Đang chạy chuyến khác'&&o5.pickRef&&o5.total===954000,'không nhận có lý do, đơn tiền mặt bỏ phí chọn',{w:o5.wantWhy,t:o5.total});
   await d.click('[data-take="VC400007"]');await d.waitForTimeout(500);
   ok(await d.evaluate(()=>VC.orders().find(x=>x.id==='VC400007').dId)==='D10','xác nhận lịch chuyến đặt trước');
   await d.click('[data-t="me"]');await d.waitForTimeout(400);
   await d.click('[data-reply="VC400006"]');await d.waitForTimeout(300);await d.fill('#rpTx','Em xin lỗi anh, hôm đó kẹt xe cao tốc.');await shot(d,'4-tra-loi');await d.click('#rpGo');await d.waitForTimeout(400);
   ok(await d.evaluate(()=>VC.orders().find(x=>x.id==='VC400006').rate.reply?.st)==='Hiện','tài xế trả lời đánh giá');
   await a.evaluate(()=>VC.updOrder('VC400006',o=>{o.pkRf={why:'Trễ 40 phút',t:Date.now(),st:'Chờ duyệt'}}));await d.waitForTimeout(500);
   await d.evaluate(()=>app());await d.waitForTimeout(300);
   await d.click('[data-pkexp="VC400006"]');await d.waitForTimeout(300);await d.fill('#rpTx','Kẹt xe, em đã nhắn khách báo trễ.');await d.click('#rpGo');await d.waitForTimeout(400);
   ok(!!(await d.evaluate(()=>VC.orders().find(x=>x.id==='VC400006').pkRf.drv)),'tài xế giải trình yêu cầu hoàn phí');
   // Thông báo khách chọn chấm thấp dùng biểu tượng cảnh báo
   await a.evaluate(()=>VC.updOrder('VC400008',o=>{o.s=4;o.ts=[...o.ts,Date.now(),Date.now(),Date.now()];o.want='D10';o.rate={star:2,tags:[],tip:0,msg:''}}));await d.waitForTimeout(5000);
   const bn=await d.locator('.nbn').count()?T(await d.locator('.nbn').innerText()):'';
   ok(/⚠️/.test(bn)&&/chấm 2 sao/.test(bn),'thông báo chấm thấp có biểu tượng ⚠️',bn);
   await d.click('[data-t="earn"]');await d.waitForTimeout(300);await d.click('[data-per="week"]');await d.waitForTimeout(300);
   ok(/Phí khách chọn bạn/.test(await d.locator('.box').first().innerText()),'tab Tiền tách dòng phí khách chọn');
   ok(/Bảng kê tuần/.test(await d.locator('#main').innerText()),'tab Tiền có bảng kê tuần');
   {const [dl]=await Promise.all([d.waitForEvent('download'),d.click('#myCsv')]);const csv=require('fs').readFileSync(await dl.path(),'utf8');
    ok(/Tuần,Mã tài xế,Tài xế/.test(csv)&&/D10,Khoa/.test(csv),'tài xế tải bảng kê CSV',csv.slice(0,160))}
   await d.click('[data-t="me"]');await d.waitForTimeout(300);await d.uncheck('#pkOn');await d.waitForTimeout(400);
   ok(await d.evaluate(()=>VC.drivers().find(x=>x.id==='D10').pkOff&&!VC.pickList('c4').some(p=>p.d.id==='D10')),'tài xế tắt nhận khách chọn: không còn trong danh sách chọn');
   {await d.evaluate(()=>{const D=VC.drivers();D.find(x=>x.id==='D10').avS='data:image/gif;base64,R0lGODlhAQABAAAAACw=';VC.saveDrivers(D)});await d.click('[data-t="earn"]');await d.click('[data-t="me"]');await d.waitForTimeout(300);
    await d.uncheck('#avOn');await d.waitForTimeout(300);const off=await d.evaluate(()=>VC.drivers().find(x=>x.id==='D10').avOff);await d.check('#avOn');await d.waitForTimeout(300);
    ok(off===true&&await d.evaluate(()=>!VC.drivers().find(x=>x.id==='D10').avOff),'tài xế tắt / bật "hiện ảnh của tôi cho khách" ở tab Tôi')}
   await d.fill('#pkAreas','Vũng Tàu; Phan Thiết');await d.click('#pkSave');await d.waitForTimeout(400);
   ok(await d.evaluate(()=>VC.drivers().find(x=>x.id==='D10').areas)==='Vũng Tàu, Phan Thiết','lưu khu vực hay chạy');
   await d.locator('.pkset').evaluate(e=>e.scrollIntoView({block:'center'}));await shot(d,'10-tat-nhan');
   await d.check('#pkOn');await d.waitForTimeout(300);
   ok(await d.evaluate(()=>!VC.drivers().find(x=>x.id==='D10').pkOff),'bật lại nhận khách chọn');
   await ctx.close()}

};
