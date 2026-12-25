// Mục 4. Trang quản trị
// Chạy qua tests/e2e.js (ONLY=4 để chạy riêng mục này).
module.exports=async({b,nc,page,phone,ok,see,until,shot,seed,T,U,SH,ERR})=>{
  console.log('4. Trang quản trị');
  {const ctx=await nc({viewport:{width:1280,height:900}}),a=await page(ctx,'admin.html');
   await a.evaluate(seed);await a.evaluate(()=>{VC.updOrder('VC400006',o=>{o.pkRf={why:'Trễ 40 phút',t:Date.now(),st:'Chờ duyệt'};o.rate.reply={x:'Em xin lỗi',t:Date.now(),st:'Hiện'}});const D=VC.drivers();D.find(x=>x.id==='D5').pkOff=true;VC.saveDrivers(D)});await a.reload();await a.waitForTimeout(1500);
   await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForTimeout(2500);
   const dash=T(await a.locator('#pDash .card',{hasText:'Khách chọn tài xế'}).first().innerText());
   if(SH)await a.locator('#pDash .card',{hasText:'Khách chọn tài xế'}).first().screenshot({path:SH+'/5-quan-tri.png'});ok(/Trùng lịch/.test(dash),'cảnh báo trùng lịch chuyến đặt trước');
   ok(/Chuyến đặt trước đã chọn tài xế/.test(dash),'lịch chuyến đặt trước');
   ok(/Ưu đãi khách quen/.test(dash)&&/NVC chịu 200.000/.test(dash),'báo cáo ưu đãi khách quen',dash.match(/Ưu đãi khách quen.{0,80}/)?.[0]);
   ok(/Lý do tài xế không nhận/.test(dash),'thống kê lý do không nhận');
   ok(/Tài xế đang tắt nhận khách chọn riêng \(1\)/.test(dash)&&/Quang \(D5/.test(dash),'danh sách tài xế tắt nhận khách chọn',dash.match(/Tài xế đang tắt.{0,80}/)?.[0]);
   await a.click('[data-tab="drv"]');await a.waitForTimeout(400);
   await a.locator('[data-pkrf="VC400006"]').first().evaluate(e=>e.scrollIntoView({block:'center'}));await shot(a,'6-duyet-hoan');ok(await a.locator('[data-rph="VC400006"]').count()===1,'danh sách câu trả lời của tài xế');
   await a.click('[data-rph="VC400006"]');await a.waitForTimeout(300);
   ok(await a.evaluate(()=>VC.orders().find(x=>x.id==='VC400006').rate.reply.st)==='Đã ẩn','ẩn câu trả lời');
   a.once('dialog',dl=>dl.accept('NVC xin lỗi'));await a.click('[data-pkrf="VC400006"][data-v="1"]');await a.waitForTimeout(400);
   const r=await a.evaluate(()=>{const o=VC.orders().find(x=>x.id==='VC400006');return {st:o.pkRf.st,share:VC.pickShare(o),w:VC.users()['0909123456'].pays.wallet}});
   ok(r.st==='Đã hoàn'&&r.share===0&&r.w===2300000,'duyệt hoàn phí: ví khách +300.000 đ, tài xế không nhận phí chọn',r);
   const sc=T(await a.locator('#pDrv .card',{hasText:'Bảng kê tuần cho tài xế'}).innerText());ok(/Khoa/.test(sc),'bảng kê tuần có tài xế Khoa',sc.slice(0,200));
   {const [dl]=await Promise.all([a.waitForEvent('download'),a.click('#wkCsv')]);const csv=require('fs').readFileSync(await dl.path(),'utf8');
    ok(/^\ufeffTuần,Mã tài xế/.test(csv)&&/D10,Khoa/.test(csv),'quản trị xuất CSV bảng kê',csv.slice(0,160))}
   a.once('dialog',dl=>dl.accept());await a.click('[data-wkpay="D10"]');await a.waitForTimeout(400);
   const wp=await a.evaluate(()=>{const r=VC.weekStmt('D10',VC.weekOf(Date.now()));return {done:r.done,S:VC.drivers().find(x=>x.id==='D10').settle.filter(x=>x.wk).length}});
   ok(wp.done&&wp.S===1,'bấm Đã thanh toán ghi khoản đối soát của tuần',wp);
   if(SH)await a.locator('#pDrv .card',{hasText:'Bảng kê tuần cho tài xế'}).screenshot({path:SH+'/11-bang-ke.png'});
   await a.click('[data-tab="price"]');await a.waitForTimeout(1200);
   const pr=T(await a.locator('#form .card',{hasText:'Chọn tài xế (chuyến xa)'}).first().innerText());
   ok(/Ưu đãi khách quen/.test(pr)&&/Chuyến đặt trước/.test(pr)&&/Huy hiệu/.test(pr),'Bảng giá có ô cấu hình mới');
   ok(/Khách huỷ sau khi tài xế được chọn đã nhận/.test(pr),'Bảng giá có ô % hoàn khi khách huỷ');
   ok(!/theo giờ/i.test(await a.locator('#pPrice, main').first().innerText())&&await a.locator('[data-p*="goiGio"],[data-p*="thueGio"]').count()===0,'Bảng giá không còn ô thuê theo giờ');
   await a.fill('[data-p="chonTaiXe.phi"]','600000');await a.click('#saveBtn');await a.waitForTimeout(400);
   const J=JSON.parse(await a.inputValue('#json'));ok(J.chonTaiXe.phi===600000&&J.chonTaiXe.huyHoanPhanTram===50&&J.xe&&!J.thueGio&&!JSON.stringify(J).includes('goiGio'),'sửa Bảng giá tạo đúng nội dung gia-cuoc.json',J.chonTaiXe);
   await ctx.close()}

};
