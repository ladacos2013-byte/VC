// Mục 13. Công nợ quá hạn, theo dõi lô, đơn định kỳ, bảng điều phối, nhận đơn dọc đường, tải tiếng Anh khi cần
// Chạy qua tests/e2e.js (ONLY=13 để chạy riêng mục này).
module.exports=async({b,nc,page,phone,ok,see,until,shot,seed,T,U,SH,ERR})=>{
  console.log('13. Công nợ quá hạn, theo dõi lô, đơn định kỳ, bảng điều phối, nhận đơn dọc đường, tải tiếng Anh khi cần');
  {const ctx=await nc(phone),c=await page(ctx,'index.html');await c.evaluate(seed);
   const P={b:[10.7725,106.698],l:[10.795,106.722],x:[10.78,106.705],y:[10.79,106.716],far:[10.95,106.95],t:[10.80,106.73]};
   // Công nợ: tháng cách đây 2 tháng chưa thanh toán → quá hạn, khoá trả sau
   await c.evaluate(P=>{const now=Date.now(),A='0909123456',U=VC.users();U[A].biz={st:'ok',name:'Công ty Mẫu',mst:'0312345678',addr:'12 Lê Lợi',email:'a@b.vn',contact:'A',mem:[],paid:{}};localStorage.vc_users=JSON.stringify(U);
     const g={uid:A,sn:'Nguyễn Văn A',sp:A,from:'Chợ Bến Thành',what:'Tài liệu',vid:'bike',veh:'Xe máy',km:5,lines:[['Cước',40000]],sub:40000,disc:0,total:40000,chat:[],pics:[],manual:true};
     VC.saveOrders([{...g,id:'VC700001',t:now-62*864e5,to:'Quận 7',drops:['Quận 7'],rcv:[{n:'B',p:'0912345678'}],otp:['1111'],s:4,ts:[0,1,2,3,4].map(k=>now-62*864e5+k*6e5),drv:['Minh','59-X1 234.56','0901000001','D1'],dId:'D1',pay:'Công nợ doanh nghiệp',biz:A,gp:[P.b,P.l]},...VC.orders()])},P);
   const b1=await c.evaluate(()=>{const D=VC.bizDue('0909123456');return {over:D.over.length,amt:D.overAmt,lock:VC.bizLock('0909123456'),n1:VC.bizRemind(),n2:VC.bizRemind(),ib:VC.users()['0909123456'].inbox.filter(x=>/quá hạn/.test(x.ti)).length}});
   ok(b1.over===1&&b1.amt===40000&&b1.lock,'tháng chưa thanh toán quá ngày 10 tháng sau: quá hạn, khoá trả sau',b1);ok(b1.n1===1&&b1.n2===0&&b1.ib===1,'nhắc công nợ quá hạn 1 lần, không nhắc lặp',b1);
   await c.reload();await c.waitForTimeout(800);ok(!(await c.evaluate(()=>[...document.querySelectorAll('#pay option')].map(o=>o.value))).includes('Công nợ doanh nghiệp'),'quá hạn: bỏ "Công nợ doanh nghiệp" khỏi cách thanh toán khi đặt');
   await c.evaluate(()=>{show('vMe');pg(pgBiz)});ok(await see(c.locator('#bizDue'),/Công nợ quá hạn 40\.000 đ/),'trang doanh nghiệp cảnh báo công nợ quá hạn');
   const [pp]=await Promise.all([c.waitForEvent('popup'),c.locator('[data-bizprint]').last().click()]);await pp.waitForSelector('h1');const ptx=T(await pp.locator('body').innerText());
   ok(/Bảng kê công nợ tháng/.test(ptx)&&/Công ty Mẫu/.test(ptx)&&/VC700001/.test(ptx)&&/Tổng 1 đơn/.test(ptx)&&/Chưa thanh toán/.test(ptx),'bấm In: mở bảng kê in được (tên công ty, từng đơn, tổng, trạng thái)',ptx.slice(0,200));await pp.close();
   // Quản trị: thấy quá hạn, báo cáo công nợ phải thu, bấm Đã thu thì mở khoá
   const a=await ctx.newPage();await a.setViewportSize({width:1280,height:900});a.on('pageerror',e=>ERR.push('admin.html: '+e.message));a.on('dialog',x=>x.accept(x.defaultValue()));
   await a.goto(U+'admin.html');await a.waitForSelector('#pw');
   await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForSelector('#tabs:not(.hide)');
   await a.click('[data-tab="rep"]');ok(await see(a.locator('#arc'),/Công nợ phải thu/)&&/Đã quá hạn 40\.000 đ/.test(T(await a.locator('#arc').innerText()))&&/bị khoá trả sau 1/.test(T(await a.locator('#arc').innerText())),'báo cáo: công nợ phải thu, quá hạn 40.000 đ, 1 doanh nghiệp bị khoá',T(await a.locator('#arc').innerText()).slice(0,200));
   await a.click('[data-tab="cus"]');ok(await see(a.locator('#pCus'),/Quá hạn · khoá trả sau/),'tab Khách hàng ghi Quá hạn · khoá trả sau');
   await a.locator('[data-bzpaid="0909123456"]').first().click();ok(await until(a,()=>!VC.bizLock('0909123456')),'kế toán bấm Đã thu: mở khoá trả sau');
   // Lô đơn hàng loạt
   await c.evaluate(()=>{show('vMe');pg(pgBiz)});await c.waitForSelector('#bulkF',{state:'attached'});
   await c.setInputFiles('#bulkF',{name:'lo-thu.csv',mimeType:'text/csv',buffer:Buffer.from('Điểm lấy hàng,Điểm giao,Người nhận,SĐT người nhận,Loại xe,Hàng hoá,Thu hộ (đ),Ghi chú\nChợ Bến Thành,Landmark 81,Trần B,0912345678,Xe máy,Tài liệu,,\nChợ Bến Thành,Thảo Điền,Lê C,0987654321,Xe máy,Hồ sơ,,\n')});
   await see(c.locator('#bulkPv'),/2\/2 dòng hợp lệ/);await c.click('#bulkGo');await c.click('#cfY');
   ok(await until(c,()=>(VC.users()['0909123456'].lots||[]).length===1),'đặt hàng loạt tạo 1 lô');
   const lot=await c.evaluate(()=>{const l=VC.users()['0909123456'].lots[0];return {l,o:VC.orders().filter(o=>o.lot===l.id).map(o=>o.id)}});ok(lot.o.length===2&&lot.l.f==='lo-thu.csv'&&lot.l.n===2,'lô ghi tên file, 2 đơn mang mã lô',lot);
   await c.evaluate(id=>VC.updOrder(id,o=>{o.manual=true;o.s=4;o.ts=[o.t,o.t+1,o.t+2,o.t+3,Date.now()]}),lot.o[0]);await c.evaluate(()=>pg(pgBiz));
   ok(await see(c.locator('#lots'),new RegExp('Lô '+lot.l.id))&&/Đã giao 1/.test(T(await c.locator('#lots').innerText())),'thẻ Lô đã đặt hiện tiến độ: đã giao 1',T(await c.locator('#lots').innerText()).slice(0,200));
   if(SH)await c.locator('#lots').screenshot({path:SH+'/46-theo-doi-lo.png'});
   const [ld]=await Promise.all([c.waitForEvent('download'),c.click(`[data-lotcsv="${lot.l.id}"]`)]);const lc=require('fs').readFileSync(await ld.path(),'utf8').replace(/^\ufeff/,'').split('\n');
   ok(/^Mã lô,Mã đơn,Điểm lấy hàng/.test(lc[0])&&lc.length===3&&lc.some(r=>/Đã giao/.test(r))&&lc.every((r,i)=>!i||/track\.html\?id=VC/.test(r)),'file kết quả lô: trạng thái, mã nhận hàng, link theo dõi từng đơn',lc);
   await c.click(`[data-lotshare="${lot.l.id}"]`);const lt=await c.inputValue('#lotTxt');ok(lt.split('\n').length===2&&/Trần B/.test(lt)&&/track\.html/.test(lt),'gửi link người nhận: mỗi người nhận một dòng có link theo dõi và mã',lt.slice(0,200));await c.evaluate(()=>closeSheet());
   // Đơn định kỳ từ một đơn đã giao
   const rid=await c.evaluate(()=>{const o=VC.orders().find(x=>x.id==='VC700001');return o.id});await c.evaluate(id=>track(id,'vOrders'),rid);
   await c.click('[data-act="recur"]');await c.waitForSelector('#rcForm');ok(/Chợ Bến Thành → Quận 7/.test(await c.locator('#rcForm').innerText()),'bấm Đặt định kỳ trên đơn cũ: mở form với tuyến của đơn đó');
   await c.selectOption('#rcF','week');await c.evaluate(()=>document.querySelectorAll('.rcD').forEach(x=>x.checked=false));await c.click('#rcGo');ok(/Chọn ít nhất 1 thứ/.test(await c.locator('#rcE').innerText()),'chưa chọn thứ nào thì báo lỗi');
   await c.selectOption('#rcF','day');const at=await c.evaluate(()=>{const d=new Date(Date.now()+2*3600e3);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')});await c.fill('#rcT',at);await c.selectOption('#rcP','Tiền mặt');
   if(SH)await c.locator('#rcForm').screenshot({path:SH+'/47-don-dinh-ky.png'});
   await c.click('#rcGo');ok(await until(c,()=>VC.orders().some(o=>o.recur)),'lưu đơn định kỳ hằng ngày: app tạo ngay đơn cho lần lấy hàng trong 12 tiếng tới');
   const rc=await c.evaluate(()=>{VC.recurSweep();VC.recurSweep();const u=VC.users()['0909123456'],r=u.recur[0],O=VC.orders().filter(o=>o.recur===r.id);return {n:O.length,at:O[0]&&O[0].at,pay:O[0]&&O[0].pay,manual:O[0]&&O[0].manual,s:O[0]&&VC.stage(O[0]),to:O[0]&&O[0].drops[0],rn:r.n,txt:VC.recurTxt(r),ib:u.inbox.filter(x=>/Đã tạo đơn định kỳ/.test(x.ti)).length,nx:VC.recurNext(r,r.last)-r.last}});
   ok(rc.n===1&&rc.rn===1&&rc.ib===1&&rc.pay==='Tiền mặt'&&rc.manual&&rc.to==='Quận 7'&&rc.at>Date.now()&&rc.at-Date.now()<=2.1*3600e3,'đúng 1 đơn cho lần tới (quét lại không tạo trùng), báo khách 1 lần',rc);ok(rc.nx===864e5&&rc.txt==='Hằng ngày lúc '+at,'lần kế tiếp đúng 1 ngày sau, cùng giờ',rc);
   ok(await see(c.locator('#vSub'),new RegExp('Hằng ngày lúc '+at)),'trang Đơn định kỳ hiện lịch và lần tới');
   await c.click('[data-rcp]');ok(await until(c,()=>VC.users()['0909123456'].recur[0].on===false),'tạm dừng đơn định kỳ');await c.click('[data-rcp]');await until(c,()=>VC.users()['0909123456'].recur[0].on);
   const wk=await c.evaluate(()=>{const sun=new Date(2026,11,20,9,0).getTime();return [VC.recurNext({f:'week',days:[1,4],at:'08:00'},sun),VC.recurNext({f:'month',dom:5,at:'07:30'},sun)].map(t=>new Date(t).toString().slice(0,21))});
   ok(wk[0].startsWith('Mon Dec 21 2026 08:00')&&wk[1].startsWith('Tue Jan 05 2027 07:30'),'tính lần tới: theo thứ (T2, T5) và hằng tháng (ngày 5)',wk);
   // Bảng điều phối: đơn chờ 10 phút, đơn trễ, tài xế rảnh gần điểm lấy
   await c.evaluate(P=>{const now=Date.now(),A='0909123456',g={uid:A,sn:'Nguyễn Văn A',sp:A,from:'Chợ Bến Thành',what:'Tài liệu',vid:'bike',veh:'Xe máy',km:5,lines:[['Cước',40000]],sub:40000,disc:0,total:40000,pay:'Tiền mặt',chat:[],pics:[],manual:true,rcv:[{n:'B',p:'0912345678'}],otp:['1111']};
     VC.saveOrders([{...g,id:'VC700010',t:now-10*6e4,to:'Quận 1',drops:['Quận 1'],s:0,ts:[now-10*6e4],drv:null,gp:[P.x,P.y],eta:now+30*6e4},
       {...g,id:'VC700011',t:now-50*6e4,to:'Quận 3',drops:['Quận 3'],s:1,ts:[now-50*6e4,now-45*6e4],drv:['Minh','59-X1 234.56','0901000001','D1'],dId:'D1',gp:[P.b,P.l],eta:now-5*6e4},...VC.orders()])},P);
   // Trang khách vừa ghi; trình duyệt đưa dữ liệu sang trang quản trị trễ vài chục ms khi máy bận
   await until(a,()=>VC.orders().some(o=>o.id==='VC700011'));
   const db=await a.evaluate(()=>{const B=VC.dispatchBoard();return {w:B.wait.map(x=>x.o.id),l:B.late.map(x=>x.o.id+':'+x.kind)}});ok(db.w.includes('VC700010')&&db.l.includes('VC700011:late'),'bảng điều phối: đơn chờ 10 phút và đơn đã trễ',db);
   await a.click('[data-tab="disp"]');ok(await see(a.locator('#dWait'),/VC700010/)&&/Chờ 10 phút/.test(T(await a.locator('#dWait').innerText())),'tab Điều phối có đơn chờ tài xế');ok(/Trễ 5 phút/.test(T(await a.locator('#dLate').innerText())),'tab Điều phối có đơn trễ 5 phút');
   ok(/Hằng ngày lúc/.test(T(await a.locator('#dRec').innerText())),'tab Điều phối có đơn định kỳ 48 giờ tới');ok(!(await a.locator('#nDisp').isHidden()),'tab Điều phối có số đơn cần xử lý');
   if(SH)await a.locator('#pDisp').screenshot({path:SH+'/48-dieu-phoi.png'});
   const fd=await a.evaluate(()=>VC.freeNear(VC.orders().find(o=>o.id==='VC700010')).map(x=>x.d.id+':'+x.d.veh));ok(fd.length>0&&!fd.some(x=>x.startsWith('D1:'))&&fd.every(x=>x.endsWith(':bike')),'tài xế rảnh gợi ý: đúng loại xe, không gồm tài xế đang bận',fd);
   await a.locator('[data-dsg="VC700011"]').first().click();ok(await until(a,()=>{const o=VC.orders().find(x=>x.id==='VC700011');return o.dId!=='D1'&&(o.reasg||[]).length===1}),'đổi tài xế cho đơn trễ chưa lấy hàng');
   await a.locator('[data-dsg="VC700010"]').first().click();ok(await until(a,()=>!!VC.orders().find(o=>o.id==='VC700010').dId),'gán tài xế cho đơn chờ');
   const al=await a.evaluate(()=>VC.auditLog().slice(0,3).map(r=>r.k));ok(al.includes('Gán tài xế')&&al.includes('Đổi tài xế'),'nhật ký ghi Gán tài xế và Đổi tài xế',al);
   ok(await a.evaluate(()=>VC.assignDrv('VC700001','D1'))!=='','không đổi tài xế khi đơn đã giao xong');
   // Nhận đơn dọc đường: Minh đang chở đơn từ Bến Thành đi Landmark, đơn mới nằm gần tuyến
   await c.evaluate(P=>{const now=Date.now(),A='0909123456',g={uid:A,sn:'Nguyễn Văn A',sp:A,what:'Tài liệu',vid:'bike',veh:'Xe máy',km:5,lines:[['Cước',40000]],sub:40000,disc:0,total:40000,pay:'Tiền mặt',chat:[],pics:[],manual:true,rcv:[{n:'B',p:'0912345678'}],otp:['1111'],drv:null,s:0};
     const O=VC.orders().map(o=>o.dId==='D1'&&VC.stage(o)<4?{...o,dId:'D9',drv:['Phúc','x','0901000009','D9']}:o);
     VC.saveOrders([{...g,id:'VC700020',t:now-6e5,from:'Chợ Bến Thành',to:'Landmark 81',drops:['Landmark 81'],s:2,ts:[now-6e5,now-5e5,now-4e5],drv:['Minh','59-X1 234.56','0901000001','D1'],dId:'D1',gp:[P.b,P.l]},
       {...g,id:'VC700021',t:now-6e4,from:'Nguyễn Huệ',to:'Thị Nghè',drops:['Thị Nghè'],ts:[now-6e4],gp:[P.x,P.y]},{...g,id:'VC700022',t:now-6e4,from:'Thủ Đức xa',to:'Bình Dương',drops:['Bình Dương'],ts:[now-6e4],gp:[P.far,P.t]},...O])},P);
   await c.evaluate(()=>VC.need('vc-ops.js'));const of=await c.evaluate(()=>VC.alongOffers(VC.drivers().find(d=>d.id==='D1')).map(x=>x.o.id+':'+x.extra));ok(of.length===1&&/^VC700021:/.test(of[0])&&+of[0].split(':')[1]<=4,'gợi ý đơn dọc đường: đơn gần tuyến, đi thêm không quá 4 km; đơn xa không gợi ý',of);
   const d=await ctx.newPage();d.on('pageerror',e=>ERR.push('driver.html: '+e.message));await d.goto(U+'driver.html');await d.waitForSelector('#ph');
   for(let i=0;i<3&&!(await d.locator('#demoOtp').count());i++){await d.fill('#ph','0901000001');await d.click('#go');await d.waitForTimeout(500)}await d.fill('#otp',await d.textContent('#demoOtp'));
   await d.waitForSelector('nav [data-t="run"]');await d.click('nav [data-t="run"]');ok(await see(d.locator('#along'),/Nhận thêm đơn dọc đường[\s\S]*VC700021[\s\S]*đi thêm khoảng/),'tài xế thấy đơn dọc đường kèm số km đi thêm và tiền được thêm');
   if(SH)await d.locator('#along').screenshot({path:SH+'/49-don-doc-duong.png'});
   await d.click('#along [data-take="VC700021"]');ok(await until(d,()=>VC.orders().find(o=>o.id==='VC700021').dId==='D1'),'nhận thêm đơn dọc đường');
   await d.click('nav [data-t="run"]');ok(await see(d.locator('#stops'),/Tuyến chung · 2 đơn, 3 điểm/),'ghép vào tuyến chung: 2 đơn, 3 điểm dừng');
   const so=await d.evaluate(()=>VC.drvStops(VC.drivers().find(x=>x.id==='D1')).map(x=>x.id+(x.k<0?':lấy':':giao')));ok(so.indexOf('VC700021:lấy')<so.indexOf('VC700021:giao')&&so.length===3,'thứ tự tuyến chung: lấy hàng trước khi giao đơn đó',so);
   ok(/waypoints=/.test(await d.getAttribute('#stopsGo','href')),'chỉ đường cả tuyến chung');if(SH)await d.locator('#stops').screenshot({path:SH+'/50-tuyen-chung.png'});
   await d.close();await a.close();await ctx.close()}
};
