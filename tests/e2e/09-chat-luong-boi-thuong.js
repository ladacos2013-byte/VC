// Mục 9. Điểm chất lượng, chặn và báo cáo, bồi thường, hội viên
// Chạy qua tests/e2e.js (ONLY=9 để chạy riêng mục này).
module.exports=async({b,nc,page,phone,ok,see,until,shot,seed,T,U,SH,ERR})=>{
  console.log('9. Điểm chất lượng, chặn và báo cáo, bồi thường, hội viên');
  {const ctx=await nc(phone),c=await page(ctx,'index.html');await c.evaluate(seed);const A='0909123456';
   await c.evaluate(()=>{const O=VC.orders(),o0=O.find(o=>o.id==='VC400001'),t=Date.now()-3600e3;
     O.push({...o0,id:'VC403001',kind:'',what:'Hộp gốm sứ',pax:0,vid:'van',veh:'Xe van',ins:true,val:500000,t,ts:[0,1,2,3,4].map(k=>t+k*6e5),rate:null,eta:t+20*6e5});VC.saveOrders(O)});
   const r=await c.evaluate(A=>{const o=VC.orders(),q=VC.qScore(VC.drivers().find(d=>d.id==='D10'),o),L=[1,2,3,4].map(i=>VC.drvLog('D5','drops',{id:'X'+i})),d5=VC.drivers().find(d=>d.id==='D5');
     const pool={id:'P1',vid:'c4',uid:A,manual:true,s:0};
     const lk={L,locked:VC.qLocked(d5),see:VC.canSee(d5,pool),pick:VC.pickList('c4').map(p=>p.d.id)};
     VC.updUser(A,u=>u.blk=['D10']);const bl={see:VC.canSee(VC.drivers().find(d=>d.id==='D10'),pool),pick:VC.pickList('c4').map(p=>p.d.id)};VC.updUser(A,u=>u.blk=[]);
     const rn=VC.repCust(A,'D9','Thái độ xấu, xúc phạm','VC400001'),d9=VC.drivers().find(d=>d.id==='D9');
     const dl=o.find(x=>x.id==='VC403001');
     return {q,lk,bl,rn,blkU:d9.blkU,cap1:VC.claimCap(dl,3000000),cap2:VC.claimCap({...dl,ins:false}),open:VC.claimOpen(dl),openRide:VC.claimOpen(o.find(x=>x.id==='VC400009'))}},A);
   ok(r.q.score>0&&r.q.score<=100&&r.q.done>=4&&typeof r.q.acc==='number','điểm chất lượng tài xế 0–100 tính từ sao, nhận đơn, trả đơn, đúng giờ',r.q);
   ok(JSON.stringify(r.lk.L)==='[null,"warn","warn","lock"]'&&r.lk.locked&&!r.lk.see&&!r.lk.pick.includes('D5'),'trả đơn lần 2 nhắc, lần 4 tạm khoá nhận đơn',r.lk);
   ok(!r.bl.see&&!r.bl.pick.includes('D10'),'khách chặn tài xế: tài xế không thấy đơn, không hiện khi chọn',r.bl);
   ok(r.rn===1&&r.blkU.includes(A),'tài xế báo khách: không nhận đơn của khách đó nữa',r);
   ok(r.cap1===500000&&r.cap2===1000000&&r.open&&!r.openRide,'mức bồi thường tối đa theo bảo hiểm, không bảo hiểm thì 1.000.000 đ',r);
   // Gói hội viên
   const m=await c.evaluate(A=>{const e=VC.memBuy(A),u=VC.users()[A];return {e,on:VC.memOn(u),w:u.pays.wallet,d1:VC.memDisc(300000,u),d2:VC.memDisc(100000,u)}},A);
   ok(m.e===''&&m.on&&m.w===1901000&&m.d1===20000&&m.d2===10000,'mua gói hội viên 99.000 đ: giảm 10% mỗi đơn, tối đa 20.000 đ',m);
   const sw=await c.evaluate(A=>{VC.updUser(A,u=>{u.mem.to=Date.now()-1000});VC.memSweep();const u1=VC.users()[A];const r1={on:VC.memOn(u1),w:u1.pays.wallet};
     VC.updUser(A,u=>{u.mem.to=Date.now()-1000;u.pays.wallet=0});VC.memSweep();const u2=VC.users()[A];const r2={on:VC.memOn(u2),auto:u2.mem.auto,ib:u2.inbox[0].ti};
     VC.updUser(A,u=>{u.pays.wallet=2000000});VC.memBuy(A);return {r1,r2}},A);
   ok(sw.r1.on&&sw.r1.w===1802000&&!sw.r2.on&&sw.r2.auto===false&&/hết hạn/.test(sw.r2.ib),'tự gia hạn khi ví đủ tiền, ví không đủ thì dừng và báo khách',sw);
   await c.evaluate(()=>{VC.setEx({gioVang:{khung:'3-4'},phuPhi:{demPhanTram:0,lePhanTram:0}});try{render()}catch(e){}});await c.waitForTimeout(400);
   ok(/Hội viên NVC \(−10%\)/.test(T(await c.locator('#bill').innerText())),'hội viên thấy dòng giảm giá trong bảng giá');
   await c.evaluate(()=>pg(pgMem));await c.waitForTimeout(300);ok(/Đang dùng tới/.test(await c.locator('#vSub').innerText()),'trang Hội viên NVC hiện gói đang dùng');await shot(c,'25-hoi-vien');
   // Bồi thường
   await c.evaluate(()=>track('VC403001'));await c.waitForTimeout(900);
   ok(await c.locator('[data-act="claim"]').count()===1,'đơn giao hàng đã xong có nút Bồi thường');
   await c.click('[data-act="claim"]');await c.waitForTimeout(300);await c.fill('#clV','400000');await c.fill('#clX','Hộp gốm bị vỡ một góc khi nhận');
   await c.click('#clGo');await c.waitForTimeout(200);ok(/Thêm ảnh/.test(await c.locator('#clE').innerText()),'hư hỏng phải kèm ảnh');
   await c.setInputFiles('#clP',require('path').join(__dirname,'..','..','icon-192.png'));await c.waitForTimeout(600);await shot(c,'26-yeu-cau-boi-thuong');await c.click('#clGo');await c.waitForTimeout(500);
   ok(await c.evaluate(()=>{const x=VC.orders().find(o=>o.id==='VC403001').claim;return x&&x.st==='Chờ duyệt'&&x.val===400000&&x.cap===500000&&!!x.pic}),'khách gửi yêu cầu bồi thường kèm ảnh');
   // Chặn tài xế
   await c.evaluate(()=>track('VC400002'));await c.waitForTimeout(900);await c.click('[data-act="blk"]');await c.click('#cfY');await c.waitForTimeout(400);
   ok(await c.evaluate(A=>(VC.users()[A].blk||[]).includes('D10'),A),'khách chặn tài xế từ đơn đã xong');
   await c.evaluate(()=>pg(pgSafe));await c.waitForTimeout(300);ok(/Tài xế đã chặn \(1\)/.test(await c.locator('#vSub').innerText()),'trang An toàn có danh sách tài xế đã chặn');
   await c.click('[data-unblk="D10"]');await c.waitForTimeout(300);ok(await c.evaluate(A=>!(VC.users()[A].blk||[]).length,A),'bỏ chặn tài xế');
   // Tài xế
   const d=await page(ctx,'driver.html');for(let i=0;i<3&&!(await d.locator('#demoOtp').count());i++){await d.fill('#ph','0901000010');await d.click('#go');await d.waitForTimeout(500)}await d.fill('#otp',await d.textContent('#demoOtp'));await d.waitForTimeout(1500);
   await d.click('[data-t="me"]');await d.waitForTimeout(400);const qc=T(await d.locator('#qual').innerText().catch(()=>''));
   ok(/Điểm chất lượng/.test(qc)&&/Nhận đơn/.test(qc)&&/Đúng giờ/.test(qc),'tài xế xem điểm chất lượng ở tab Tôi',qc.slice(0,200));
   if(SH)await d.locator('#qual').screenshot({path:SH+'/27-diem-chat-luong.png'});
   await d.click('[data-t="run"]');await d.waitForTimeout(400);await d.locator('[data-repc="VC400008"]').click();await d.locator('[data-w]').nth(1).click();await d.waitForTimeout(300);
   ok(await c.evaluate(A=>VC.repN(VC.users()[A]),A)===2,'tài xế báo khách có vấn đề từ chuyến đang chạy');
   await d.evaluate(()=>localStorage.setItem(VC.K.dsess,JSON.stringify('D5')));await d.reload();await d.waitForTimeout(1500);await d.click('[data-t="new"]').catch(()=>{});await d.waitForTimeout(300);
   ok(/Tạm khoá nhận đơn tới/.test(await d.locator('#main').innerText()),'tài xế trả nhiều đơn thấy bị tạm khoá');
   // Quản trị
   const a=await ctx.newPage();await a.setViewportSize({width:1280,height:900});a.on('pageerror',e=>ERR.push('admin.html: '+e.message));a.on('dialog',x=>x.accept(x.defaultValue()));
   await a.goto(U+'admin.html');await a.waitForTimeout(1500);
   await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForTimeout(2500);
   await a.click('[data-tab="drv"]');await a.waitForTimeout(600);const qa=T(await a.locator('#pDrv .card',{hasText:'Điểm chất lượng tài xế'}).first().innerText());
   ok(/Điểm chất lượng tài xế/.test(qa)&&/Cần chú ý/.test(qa)&&/Quang/.test(qa)&&/Khoá tới/.test(qa),'quản trị thấy bảng điểm và tài xế bị tạm khoá',qa.slice(0,240));
   if(SH)await a.locator('#pDrv .card',{hasText:'Điểm chất lượng tài xế'}).first().screenshot({path:SH+'/28-xep-hang.png'});
   await a.click('[data-qun="D5"]');await a.waitForTimeout(300);ok(await a.evaluate(()=>!VC.qLocked(VC.drivers().find(d=>d.id==='D5'))),'quản trị mở khoá sớm cho tài xế');
   await a.click('[data-tab="cus"]');await a.waitForTimeout(500);const rc=T(await a.locator('#pCus .card').first().innerText());
   ok(/Khách bị tài xế báo/.test(rc)&&/Nguyễn Văn A/.test(rc)&&/2 tài xế báo/.test(rc),'quản trị thấy khách bị nhiều tài xế báo',rc.slice(0,200));
   await a.click('[data-tab="tk"]');await a.waitForTimeout(500);const cl=T(await a.locator('#pTk .card').first().innerText());
   ok(/Yêu cầu bồi thường \(1 chờ duyệt\)/.test(cl)&&/Hộp gốm bị vỡ/.test(cl),'quản trị thấy yêu cầu bồi thường',cl.slice(0,200));
   if(SH)await a.locator('#pTk .card').first().screenshot({path:SH+'/29-duyet-boi-thuong.png'});
   const w0=await a.evaluate(A=>VC.users()[A].pays.wallet,A);await a.fill('#ca_VC403001','300000');await a.check('#cf_VC403001');await a.click('[data-clok="VC403001"]');await a.waitForTimeout(400);
   const cr=await a.evaluate(A=>{const o=VC.orders().find(x=>x.id==='VC403001'),m=VC.money(o),W=VC.weekStmt('D10',VC.weekOf(Date.now()));return {st:o.claim.st,a:o.claim.a,drv:o.claim.drv,w:VC.users()[A].pays.wallet,cl:m.cl,wc:W.claim,csv:VC.stmtCsv([W]).split('\n')[0]}},A);
   ok(cr.st==='Đã bồi thường'&&cr.a===300000&&cr.w-w0===300000&&cr.drv===90000&&cr.cl===90000&&cr.wc===90000&&/Trừ bồi thường hàng/.test(cr.csv),'bồi thường 300.000 đ vào ví khách, trừ tài xế 30% trong bảng kê tuần',{...cr,csv:undefined,d:cr.w-w0});
   await a.click('[data-tab="rep"]');await a.waitForTimeout(500);ok(/Hội viên NVC 1 người/.test(T(await a.locator('#pRep').innerText())),'báo cáo có số hội viên, tiền thu và tiền giảm');
   await a.click('[data-tab="price"]');await a.waitForTimeout(1000);const pf=T(await a.locator('#form').innerText());
   ok(/Hội viên NVC \(gói tháng\)/.test(pf)&&/Chất lượng tài xế/.test(pf)&&/Bồi thường hàng/.test(pf),'Bảng giá có hội viên, chất lượng tài xế, bồi thường');
   await a.fill('[data-p="hoiVien.gia"]','79000');await a.fill('[data-p="chatLuong.huyKhoa"]','5');await a.click('#saveBtn');await a.waitForTimeout(400);
   const J=JSON.parse(await a.inputValue('#json'));ok(J.hoiVien.gia===79000&&J.chatLuong.huyKhoa===5&&J.boiThuong.taiXePhanTram===30,'sửa Bảng giá lưu hội viên và chất lượng',{h:J.hoiVien,c:J.chatLuong});
   await ctx.close()}

};
