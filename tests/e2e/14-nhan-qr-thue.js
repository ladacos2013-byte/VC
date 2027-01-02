// Mục 14. Nhãn QR, quét mã, bản đồ thật, khiếu nại mở rộng, thu nhập tháng và thuế, thông báo, tiếng Anh tài xế và quản trị
// Chạy qua tests/e2e.js (ONLY=14 để chạy riêng mục này).
module.exports=async({b,nc,page,phone,ok,see,until,shot,seed,T,U,SH,ERR})=>{
  console.log('14. Nhãn QR, quét mã, bản đồ thật, khiếu nại mở rộng, thu nhập tháng và thuế, thông báo, tiếng Anh tài xế và quản trị');
  {const ctx=await nc(phone),c=await page(ctx,'index.html');await c.evaluate(seed);
   await c.evaluate(()=>{const now=Date.now(),A='0909123456',M=['Minh','59-X1 234.56','0901000001','D1'],G=[[10.7725,106.698],[10.795,106.722],[10.80,106.73]],g={uid:A,sn:'Nguyễn Văn A',sp:A,from:'Chợ Bến Thành',what:'Tài liệu',vid:'bike',veh:'Xe máy',km:5,lines:[['Cước',40000]],sub:40000,disc:0,total:40000,pay:'Tiền mặt',chat:[],pics:[],manual:true};
     const O=VC.orders().map(o=>o.dId==='D1'&&VC.stage(o)<4?{...o,dId:'D9',drv:['Phúc','x','0901000009','D9']}:o);
     VC.saveOrders([{...g,id:'VC800001',t:now-6e5,to:'Thảo Điền',drops:['Landmark 81','Thảo Điền'],rcv:[{n:'Trần B',p:'0912345678'},{n:'Lê C',p:'0987654321'}],otp:['4321','8765'],gp:G,s:2,ts:[now-6e5,now-5e5,now-4e5],drv:M,dId:'D1',cod:200000},
       {...g,id:'VC800002',t:now-2*864e5,to:'Quận 7',drops:['Quận 7'],rcv:[{n:'Trần B',p:'0912345678'}],otp:['3333'],s:4,ts:[0,1,2,3,4].map(k=>now-2*864e5+k*6e5),drv:M,dId:'D1',claim:{t:now-864e5,kind:'Hàng bị hư hỏng',val:300000,why:'Vỡ ly',pic:null,cap:1000000,st:'Chờ duyệt'}},
      {...g,id:'VC800009',t:now-4,to:'Quận 7',drops:['Quận 7'],rcv:[{n:'Trần B',p:'0912345678'}],otp:['3333'],s:4,ts:[4,3,2,1,0].map(k=>now-k),drv:M,dId:'D1'},...O])});
   // Mã QR: đúng kích thước, có 3 ô định vị; link trên nhãn đọc ra mã đơn, không kèm mã nhận hàng
   ok(!(await c.evaluate(()=>!!window.VC.qrMatrix)),'mã QR, nhãn, bảng kê không tải sẵn khi mở app (tải khi bấm In)');await c.evaluate(()=>VC.need('vc-print.js'));
   const qr=await c.evaluate(()=>{const m=VC.qrMatrix('VC800001'),L=VC.qrMatrix('x'.repeat(300)),fin=(m,r,c)=>[0,1,2,3,4,5,6].every(i=>m[r][c+i]&&m[r+6][c+i]&&m[r+i][c]&&m[r+i][c+6]);
     const o=VC.orders().find(x=>x.id==='VC800001'),l=VC.trackLink(o,0,true);return {n:m.length,big:L.length,f:fin(m,0,0)&&fin(m,0,m.length-7)&&fin(m,m.length-7,0),id:VC.qrOrderId(l),id2:VC.qrOrderId(' vc800001 '),otp:/4321/.test(decodeURIComponent(l))}});
   ok(qr.n===21&&qr.big>21&&(qr.big-17)%4===0&&qr.f,'mã QR: phiên bản đúng theo độ dài, đủ 3 ô định vị',qr);ok(qr.id==='VC800001'&&qr.id2==='VC800001'&&!qr.otp,'quét link trên nhãn ra mã đơn, nhãn không lộ mã nhận hàng',qr);
   // Chi tiết đơn: bản đồ thật, in nhãn mỗi điểm giao một nhãn
   await c.evaluate(()=>track('VC800001','vOrders'));await c.waitForSelector('#rmap svg.map');ok(/VC800001/.test(await c.getAttribute('#rmap svg.map','aria-label'))&&await c.locator('#rmap svg.map image.vn[data-f]').count()===1&&await c.locator('#rmap svg.map polyline').count()>0&&!/openstreetmap\.org/.test(await c.locator('#rmap').innerHTML()),'chi tiết đơn: bản đồ có tuyến, có chỗ cho nền VIETMAP, không tải ảnh OpenStreetMap');
   ok(await c.locator('#rmap ul.mapL li').count()>=2,'bản đồ chi tiết đơn kèm danh sách điểm cho trình đọc màn hình');
   if(SH)await c.locator('#rmap').screenshot({path:SH+'/52-ban-do.png'});
   const [lp]=await Promise.all([c.waitForEvent('popup'),c.click('[data-act="label"]')]);await lp.waitForSelector('section.lb');const lt=T(await lp.locator('body').innerText());
   ok(await lp.locator('svg').count()===2&&/VC800001/.test(lt)&&/Landmark 81/.test(lt)&&/Thảo Điền/.test(lt)&&/Trần B/.test(lt)&&/Lê C/.test(lt),'In nhãn: 2 nhãn cho 2 điểm giao, mỗi nhãn có mã QR, mã đơn, người nhận',lt.slice(0,200));
   if(SH){await lp.setViewportSize({width:420,height:640});await lp.screenshot({path:SH+'/51-nhan-qr.png'})}await lp.close();
   // Link từ thông báo mở thẳng đơn; trang theo dõi có bản đồ
   const dl=await page(ctx,'index.html?o=VC800001');ok(await dl.locator('#rmap svg.map').count()===1,'link index.html?o=… mở thẳng chi tiết đơn');await dl.close();
   const tl=await c.evaluate(()=>VC.trackLink(VC.orders().find(x=>x.id==='VC800001'),1));const tp=await ctx.newPage();await tp.goto(new URL(tl,U).href);await tp.waitForSelector('#mapC svg.map');
   ok(await tp.locator('#mapC svg.map circle, #mapC svg.map g').count()>0,'trang theo dõi của người nhận có bản đồ');await tp.close();
   // Thông báo: giờ yên lặng, gửi thử
   const qn=await c.evaluate(()=>{const h=new Date().getHours(),S=VC.settings();localStorage.setItem(VC.K.set,JSON.stringify({...S,quiet:h+'-'+((h+1)%24)}));const a=VC.quietNow();localStorage.setItem(VC.K.set,JSON.stringify({...S,quiet:((h+1)%24)+'-'+((h+2)%24)}));const b=VC.quietNow();localStorage.setItem(VC.K.set,JSON.stringify({...S,quiet:''}));return [a,b,VC.quietNow()]});
   ok(qn[0]===true&&qn[1]===false&&qn[2]===false,'giờ yên lặng: trong khung thì im, ngoài khung và khi tắt thì báo',qn);
   await c.evaluate(()=>{show('vMe');pg(pgSettings)});await c.waitForSelector('#sQuiet');await c.selectOption('#sQuiet','22-6');ok(await until(c,()=>VC.settings().quiet==='22-6'),'cài đặt: chọn giờ yên lặng 22:00 – 6:00');
   if(SH)await c.locator('#sQuiet').locator('xpath=..').screenshot({path:SH+'/55-thong-bao.png'});
   ok(/notificationclick/.test(await (await ctx.request.get(U+'sw.js')).text()),'bấm thông báo trên máy mở đúng trang (service worker)');
   // Khiếu nại: quản trị hỏi thêm → khách bổ sung → tài xế giải trình → từ chối → khách khiếu nại lại một lần
   const a=await ctx.newPage();await a.setViewportSize({width:1280,height:900});a.on('pageerror',e=>ERR.push('admin.html: '+e.message));let ans='Gửi hoá đơn mua hàng';a.on('dialog',x=>x.accept(ans));
   await a.goto(U+'admin.html');await a.waitForSelector('#pw');await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForSelector('#tabs:not(.hide)');
   await a.click('[data-tab="tk"]');await a.locator('[data-clask="VC800002"]').first().click();
   ok(await until(a,()=>{const o=VC.orders().find(x=>x.id==='VC800002');return o.claim.st==='Cần bổ sung'&&/hoá đơn/.test(o.claim.ask.x)&&VC.users()['0909123456'].inbox.some(m=>/thêm thông tin bồi thường/.test(m.ti))}),'quản trị hỏi thêm: khiếu nại chuyển Cần bổ sung, khách có tin trong hộp thư');
   await c.evaluate(()=>{orders=VC.orders();track('VC800002','vOrders')});await c.click('[data-act="clAdd"]');await c.fill('#caX','Hoá đơn 300.000 đ đã gửi qua email');await c.click('#caGo');
   ok(await until(c,()=>{const x=VC.orders().find(o=>o.id==='VC800002').claim;return x.st==='Chờ duyệt'&&x.add.length===1}),'khách gửi thêm thông tin: khiếu nại quay lại Chờ duyệt');
   const d=await ctx.newPage();d.on('pageerror',e=>ERR.push('driver.html: '+e.message));await d.goto(U+'driver.html');await d.waitForSelector('#ph');
   for(let i=0;i<3&&!(await d.locator('#demoOtp').count());i++){await d.fill('#ph','0901000001');await d.click('#go');await d.waitForTimeout(500)}await d.fill('#otp',await d.textContent('#demoOtp'));await d.waitForSelector('nav [data-t="earn"]');
   await d.click('nav [data-t="earn"]');await d.waitForSelector('#cx_VC800002');await d.fill('#cx_VC800002','Hàng đã đóng gói kỹ, khách ký nhận đủ');await d.click('[data-cx="VC800002"]');
   ok(await until(d,()=>/đóng gói kỹ/.test(VC.orders().find(o=>o.id==='VC800002').claim.dx?.x||'')),'tài xế giải trình khiếu nại trong app');
   await a.click('[data-tab="dash"]');await a.click('[data-tab="tk"]');ok(await see(a.locator('#pTk'),/Tài xế giải trình[\s\S]*đóng gói kỹ/)&&/Hoá đơn 300\.000/.test(await a.locator('#pTk').innerText()),'quản trị thấy phần khách bổ sung và tài xế giải trình');
   if(SH)await a.locator('[data-clno="VC800002"]').first().locator('xpath=ancestor::div[contains(@class,"card")][1]').screenshot({path:SH+'/53-khieu-nai.png'}).catch(()=>{});
   ans='Ảnh chưa rõ';await a.locator('[data-clno="VC800002"]').first().click();ok(await until(a,()=>VC.orders().find(o=>o.id==='VC800002').claim.st==='Từ chối'),'quản trị từ chối bồi thường');
   await c.evaluate(()=>{orders=VC.orders();track('VC800002','vOrders')});await c.click('[data-act="clAp"]');await c.fill('#apX','Ảnh thứ hai cho thấy ly vỡ ngay khi mở hộp');await c.click('#apGo');
   ok(await until(c,()=>{const o=VC.orders().find(o=>o.id==='VC800002');return o.claim.st==='Chờ duyệt'&&o.claim.ap&&o.claim.ap.prev==='Ảnh chưa rõ'&&!VC.claimCanAppeal(o)}),'khách khiếu nại lại: NVC xem lại, chỉ được khiếu nại lại 1 lần');
   const cs=await c.evaluate(()=>VC.claimStats());ok(cs.n>=1&&cs.pend>=1,'báo cáo khiếu nại đếm đúng',cs);
   await a.click('[data-tab="rep"]');ok(await see(a.locator('#clRep'),/Hàng bị hư hỏng/),'báo cáo có thẻ khiếu nại bồi thường theo loại');
   // Thu nhập tháng và thuế tạm tính
   const mt=await d.evaluate(()=>{const k=VC.monthKey(Date.now()),r=VC.drvMonth('D1',k),old=VC.EX.thue.nguongNam;VC.EX.thue.nguongNam=1000;const x=VC.drvTax('D1',k);VC.EX.thue.nguongNam=old;const y=VC.drvTax('D1',k);return {k,trips:r.trips,inc:r.inc,sum:r.fee+r.tip+r.cod-r.claim+r.bonus+r.shift+r.keep,x,y}});
   ok(mt.trips>=1&&mt.inc===mt.sum,'thu nhập tháng của tài xế: đếm chuyến, cộng đủ các khoản',mt);
   ok(mt.x.over&&mt.x.gtgt===Math.round(mt.x.base*mt.x.pg/100)&&mt.x.due===mt.x.gtgt+mt.x.tncn&&!mt.y.over&&mt.y.due===0,'thuế tạm tính: vượt ngưỡng thì tính GTGT + TNCN theo tỉ lệ cấu hình, dưới ngưỡng thì 0',mt.x);
   await d.click('nav [data-t="run"]');await d.click('nav [data-t="earn"]');ok(await see(d.locator('#mInc'),/Tổng thu nhập/),'tab Thu nhập có thẻ thu nhập theo tháng');if(SH)for(let i=0;i<3;i++){try{await d.locator('#mInc').screenshot({path:SH+'/54-thu-nhap-thang.png'});break}catch(e){await d.waitForTimeout(500)}}
   const [mp]=await Promise.all([d.waitForEvent('popup'),d.click('#mPrint')]);await mp.waitForSelector('h1');ok(/Bảng kê thu nhập tháng/.test(await mp.locator('body').innerText())&&/Thuế tạm tính/.test(await mp.locator('body').innerText()),'in bảng kê thu nhập tháng có phần thuế tạm tính');await mp.close();
   const [td]=await Promise.all([a.waitForEvent('download'),a.click('#taxCsv')]);const tc=require('fs').readFileSync(await td.path(),'utf8').replace(/^\ufeff/,'').split('\n');
   ok(/^Kỳ,Mã tài xế,Tài xế,Mã số thuế/.test(tc[0])&&tc.some(r=>/,D1,Minh,/.test(r)),'quản trị tải file thu nhập và thuế tháng của tài xế',tc.slice(0,2));
   // Quét mã trên gói hàng: gõ mã thì mở đúng đơn của tài xế
   await d.click('nav [data-t="run"]');await d.click('#scanBtn');await d.fill('#scIn',tl);await d.click('#scGo');ok(await until(d,()=>!!document.getElementById('tr_VC800001')?.dataset.scan,null,10000),'tài xế quét/gõ mã trên nhãn: mở đúng chuyến đang chạy');
   await d.click('[data-map="VC800001"]');ok(await d.locator('#tr_VC800001 svg.map').count()===1,'tài xế mở bản đồ của chuyến');
   await a.click('[data-tab="disp"]');ok(await a.locator('#dMap svg.map').count()===1,'quản trị: bản đồ điều phối');
   await d.click('nav [data-t="run"]');await d.click('[data-step="VC800001"]');ok(await see(d.locator('#tr_VC800001'),/Điểm 1/)&&await d.locator('#tr_VC800001 a[href*="destination=10.795%2C106.722"]').count()===1,'chỉ đường tới điểm giao dùng toạ độ đã ghim/tìm được');
   await d.click('nav [data-t="me"]');ok(await see(d.locator('#dNoti'),/Giờ yên lặng/)&&await d.locator('#dNoti [data-dset="dNotiNew"]').count()===1,'tài xế: bật tắt từng loại thông báo, giờ yên lặng');
   await d.close();await a.close();await ctx.close()}
};
