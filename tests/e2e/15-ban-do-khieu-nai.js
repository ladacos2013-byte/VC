// Mục 15. Chọn điểm trên bản đồ, hạn xử lý khiếu nại, thuế theo quý/năm và mã số thuế, trang in tiếng Anh, tải phần in khi cần
// Chạy qua tests/e2e.js (ONLY=15 để chạy riêng mục này).
module.exports=async({b,nc,page,phone,ok,see,until,shot,seed,T,U,SH,ERR})=>{
  console.log('15. Chọn điểm trên bản đồ, hạn xử lý khiếu nại, thuế theo quý/năm và mã số thuế, trang in tiếng Anh, tải phần in khi cần');
  {const ctx=await nc(phone),R=[];ctx.on('request',r=>R.push(r.url()));const c=await page(ctx,'index.html');await c.evaluate(seed);await c.reload();await c.waitForTimeout(800);
   ok(await c.evaluate(()=>!document.querySelector('script[src*="vc-print"]')&&!window.VC.labelHtml),'mở app không chạy phần in (vc-print.js chỉ nạp khi bấm In)');
   // Ghim điểm đến trên bản đồ: ô trống thì điền toạ độ, giá tính theo vị trí đã ghim
   await c.fill('#to','');await c.click('#mapPickB');await c.waitForSelector('#mpM svg.mpk');await c.selectOption('#mpF','to');await c.waitForSelector('#mpM svg.mpk');
   const bx=await c.locator('#mpM svg.mpk').boundingBox();await c.mouse.click(bx.x+bx.width*0.75,bx.y+bx.height*0.3);ok(/Đã ghim 10\.\d{5}, 106\.\d{5}/.test(await c.locator('#mpT').innerText()),'chạm bản đồ: ghim toạ độ');
   if(SH)await c.locator('.sheet, #sheet').first().screenshot({path:SH+'/58-chon-diem-ban-do.png'}).catch(()=>{});
   await c.click('#mpOk');const to=await c.inputValue('#to');const pl=await c.evaluate(v=>place(v),to);
   ok(/^📍 10\.\d{5}, 106\.\d{5}$/.test(to)&&pl&&pl.known&&Math.abs(pl.lat-+to.slice(3).split(',')[0])<1e-6,'Dùng vị trí này: ô Giao đến điền toạ độ, app dùng đúng điểm đã ghim',[to,pl]);
   await c.click('#mapPickB');await c.waitForSelector('#mpM svg.mpk');await c.focus('#mpM svg.mpk');await c.keyboard.press('ArrowRight');await c.keyboard.press('+');await c.keyboard.press('Enter');
   ok(/Đã ghim/.test(await c.locator('#mpT').innerText())&&!(await c.locator('#mpOk').isDisabled()),'bản đồ chọn điểm dùng được bằng bàn phím (mũi tên, +, Enter)');await c.evaluate(()=>closeSheet());
   // Hạn xử lý khiếu nại, tự đóng khi khách không bổ sung
   const cl=await c.evaluate(()=>{const now=Date.now(),A='0909123456',M=['Minh','59-X1 234.56','0901000001','D1'],g={uid:A,sn:'Nguyễn Văn A',sp:A,from:'Chợ Bến Thành',what:'Tài liệu',vid:'bike',veh:'Xe máy',km:5,lines:[['Cước',40000]],sub:40000,disc:0,total:40000,pay:'Tiền mặt',chat:[],pics:[],manual:true,to:'Quận 7',drops:['Quận 7'],rcv:[{n:'B',p:'0912345678'}],otp:['3333'],s:4,drv:M,dId:'D1'};
     const mk=(id,d,claim)=>({...g,id,t:now-d*864e5,ts:[0,1,2,3,4].map(k=>now-d*864e5+k*6e5),claim:{kind:'Hàng bị hư hỏng',val:100000,why:'Vỡ',pic:null,cap:1000000,...claim}});
     VC.saveOrders([mk('VC900001',12,{t:now-10*864e5,st:'Chờ duyệt'}),mk('VC900002',12,{t:now-11*864e5,st:'Cần bổ sung',ask:{t:now-9*864e5,x:'Gửi ảnh'}}),mk('VC900003',3,{t:now-3600e3,st:'Chờ duyệt'}),mk('VC900004',20,{t:now-20*864e5,st:'Từ chối',done:now-16*864e5}),{...g,id:'VC900009',t:now-4,ts:[4,3,2,1,0].map(k=>now-k)},...VC.orders()]); // chuyến xong hôm nay: mồng 1 vẫn có thu nhập tháng
     const fri=new Date(2026,11,18,10).getTime(),mon=new Date(2026,11,21,9).getTime(),c1=VC.orders().find(o=>o.id==='VC900001').claim,c3=VC.orders().find(o=>o.id==='VC900003').claim;
     const ids=VC.claimSweep(),again=VC.claimSweep(),o2=VC.orders().find(o=>o.id==='VC900002'),S=VC.claimStats();
     return {wd:VC.workDays(fri,mon),late1:VC.claimLate(c1),late3:VC.claimLate(c3),ids,again,st:o2.claim.st,ib:VC.users()[A].inbox.filter(m=>/Đã đóng yêu cầu bồi thường đơn VC900002/.test(m.ti)).length,S}});
   ok(cl.wd===1&&cl.late1&&!cl.late3,'đếm ngày làm việc (thứ Sáu → thứ Hai = 1), khiếu nại chờ quá 3 ngày làm việc là quá hạn',cl);
   ok(cl.ids.join()==='VC900002'&&!cl.again.length&&cl.st==='Đã đóng'&&cl.ib===1,'khách không bổ sung sau 7 ngày: tự đóng 1 lần và báo khách',cl);
   ok(cl.S.late>=1&&cl.S.closed>=1&&cl.S.avg>0,'báo cáo: số khiếu nại quá hạn, tự đóng, thời gian xử lý trung bình',cl.S);
   await c.evaluate(()=>{orders=VC.orders();track('VC900002','vOrders')});ok(await see(c.locator('#clNote'),/đã đóng vì NVC chưa nhận được/),'khách thấy yêu cầu đã đóng và lý do');
   // Thuế theo kỳ, sắp vượt ngưỡng, mã số thuế
   await c.evaluate(()=>VC.need('vc-ops.js'));const tx=await c.evaluate(()=>{const k=VC.monthKey(Date.now()),y=k.slice(0,4),q=y+'-Q'+Math.ceil(+k.slice(5)/3),Q=VC.periodMonths(q),Y=VC.periodMonths(y),P=VC.drvPeriod('D1',q),sum=Q.reduce((s,m)=>s+VC.drvMonth('D1',m).inc,0);
     const old=VC.EX.thue.nguongNam,yi=VC.drvTax('D1',k).ytd;VC.EX.thue.nguongNam=Math.round(yi/0.9);const n=VC.taxNear('D1',k);VC.EX.thue.nguongNam=old;
     return {Q,Y,k,inc:P.inc,sum,n:[n.near,n.pc],m:[VC.mstOk('0312345678'),VC.mstOk('079 123 456 789'),VC.mstOk('12345')],nm:[VC.periodName(q),VC.periodName(y)]}});
   ok(tx.Q.length>=1&&tx.Q.length<=3&&tx.Q.includes(tx.k)&&tx.Y.length===+tx.k.slice(5)&&tx.inc===tx.sum,'kỳ quý, năm: chỉ tính các tháng đã qua, cộng đúng thu nhập các tháng',tx);
   ok(tx.n[0]&&tx.n[1]>=80&&tx.m.join()==='true,true,false','nhắc khi thu nhập năm đạt 80% ngưỡng; kiểm tra mã số thuế 10 hoặc 12 số',tx);
   const d=await ctx.newPage();d.on('pageerror',e=>ERR.push('driver.html: '+e.message));await d.goto(U+'driver.html');await d.waitForSelector('#ph');
   for(let i=0;i<3&&!(await d.locator('#demoOtp').count());i++){await d.fill('#ph','0901000001');await d.click('#go');await d.waitForTimeout(500)}await d.fill('#otp',await d.textContent('#demoOtp'));await d.waitForSelector('nav [data-t="earn"]');
   await d.evaluate(()=>{VC.EX.thue.nguongNam=Math.max(1000,Math.round(VC.drvTax('D1',VC.monthKey(Date.now())).ytd/0.85))});await d.click('nav [data-t="earn"]');ok(await see(d.locator('#taxNear'),/ngưỡng chịu thuế/),'tài xế thấy nhắc sắp vượt ngưỡng chịu thuế');
   ok(/Quý \d\/\d{4}/.test(await d.locator('#mInc').innerText())&&/Năm \d{4}/.test(await d.locator('#mInc').innerText()),'thẻ thu nhập có tổng theo quý và năm');
   await d.fill('#mstIn','123');await d.click('#mstGo');ok(await d.evaluate(()=>!VC.drivers().find(x=>x.id==='D1').mst),'mã số thuế sai thì không lưu');
   await d.fill('#mstIn','079 123 456 789');await d.click('#mstGo');ok(await until(d,()=>{const x=VC.drivers().find(y=>y.id==='D1');return x.mst==='079123456789'&&x.mstSt==='wait'}),'tài xế khai mã số thuế, chờ NVC duyệt');
   if(SH)await d.locator('#mInc').screenshot({path:SH+'/59-thue-quy-mst.png'});
   const a=await ctx.newPage();await a.setViewportSize({width:1280,height:900});a.on('pageerror',e=>ERR.push('admin.html: '+e.message));
   await a.goto(U+'admin.html');await a.waitForSelector('#pw');await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForSelector('#tabs:not(.hide)');
   await a.click('[data-tab="rep"]');await a.locator('[data-mstok="D1"]').click();ok(await until(a,()=>VC.drivers().find(x=>x.id==='D1').mstSt==='ok'),'quản trị duyệt mã số thuế');
   const qv=tx.k.slice(0,4)+'-Q'+Math.ceil(+tx.k.slice(5)/3);await a.selectOption('#taxSel',qv);ok(await see(a.locator('#taxC'),/Thu nhập kỳ/i),'chọn kỳ theo quý');if(SH)await a.locator('#taxC').screenshot({path:SH+'/60-thue-theo-ky.png'}).catch(async()=>{await a.waitForTimeout(500);await a.locator('#taxC').screenshot({path:SH+'/60-thue-theo-ky.png'})}); // thẻ có thể vừa được vẽ lại
   const [td]=await Promise.all([a.waitForEvent('download'),a.click('#taxCsv')]);const tc=require('fs').readFileSync(await td.path(),'utf8').replace(/^\ufeff/,'').split('\n');
   ok(td.suggestedFilename()===`thu-nhap-thue-tai-xe-${qv}.csv`&&/^Kỳ,Mã tài xế,Tài xế,Mã số thuế/.test(tc[0])&&tc.some(r=>r.startsWith(qv+',D1,Minh,079123456789,')),'file thuế theo quý có mã số thuế đã duyệt',tc.slice(0,2));
   await a.click('[data-tab="tk"]');ok(await see(a.locator('#pTk'),/⏱ Chờ \d+ ngày làm việc · quá hạn/),'thẻ khiếu nại ghi số ngày chờ, đánh dấu quá hạn');
   await a.click('[data-tab="rep"]');ok(await see(a.locator('#clRep'),/Xử lý trung bình[\s\S]*quá hạn/),'báo cáo khiếu nại có thời gian xử lý và số quá hạn');
   // Trang in bằng tiếng Anh khi chọn English
   await c.evaluate(()=>localStorage.setItem(VC.K.set,JSON.stringify({...VC.settings(),lang:'en'})));await c.reload();await c.waitForTimeout(1200);
   await c.evaluate(()=>{orders=VC.orders();track('VC900001','vOrders')});R.length=0;
   const [ep]=await Promise.all([c.waitForEvent('popup'),c.evaluate(()=>VC.printDoc('labelHtml',[VC.orders().find(o=>o.id==='VC900001')]))]);await ep.waitForSelector('body[data-en]');
   const {scanPage}=require('../en-scan.js');const left=(await scanPage(ep)).filter(x=>!/Nguyễn Văn A|Chợ Bến Thành|Quận 7/.test(x));
   ok(left.length===0&&/RECIPIENT|Recipient/.test(await ep.locator('body').innerText())&&await ep.evaluate(()=>document.documentElement.lang)==='en','English: nhãn in bằng tiếng Anh',left);
   ok(await c.evaluate(()=>!!document.querySelector('script[src*="vc-print"]')&&!!document.querySelector('script[src*="en-p"]')),'bấm In mới nạp vc-print.js và từ điển trang in');if(SH){await ep.setViewportSize({width:420,height:640});await ep.screenshot({path:SH+'/61-nhan-tieng-anh.png'})}await ep.close();
   const [ed]=await Promise.all([d.waitForEvent('popup'),d.click('#mPrint')]);
   await d.evaluate(()=>localStorage.setItem(VC.K.set,JSON.stringify({...VC.settings(),lang:'en'})));await ed.waitForSelector('h1');await ed.close();
   await d.reload();await d.waitForSelector('nav [data-t="earn"]');await d.click('nav [data-t="earn"]');const [ed2]=await Promise.all([d.waitForEvent('popup'),d.click('#mPrint')]);await ed2.waitForSelector('body[data-en]');
   const l2=(await scanPage(ed2)).filter(x=>!/Minh/.test(x));ok(l2.length===0&&/Earnings statement/.test(await ed2.locator('body').innerText()),'English: bảng kê thu nhập tháng in bằng tiếng Anh',l2);await ed2.close();
   await d.close();await a.close();await ctx.close()}
  // Tiếng Anh cho app tài xế và trang quản trị
  {const {scanDA}=require('../en-scan-da.js');const L=await scanDA(b,U,shot);ok(Object.keys(L).length===0,'tiếng Anh: app tài xế (4 tab, trang con, đăng nhập) và mọi tab quản trị không còn chữ tiếng Việt',L)}
  // Tiếng Anh chỉ tải khi chọn English
  {const ctx=await nc(phone),c=await ctx.newPage(),R=[];c.on('request',r=>R.push(r.url()));await c.goto(U+'index.html');await c.waitForTimeout(800);
   ok(!R.some(u=>/\/en\.js/.test(u)),'tiếng Việt: không tải en.js');
   await c.evaluate(()=>localStorage.setItem(VC.K.set,JSON.stringify({...VC.settings(),lang:'en'})));R.length=0;await c.reload();await c.waitForTimeout(1000);
   ok(R.some(u=>/\/en\.js/.test(u))&&await c.evaluate(()=>document.documentElement.lang==='en'&&document.documentElement.style.visibility===''&&/Delivery/.test(document.body.innerText)),'English: tải en.js, dịch xong thì hiện trang');
   await ctx.close()}

};
