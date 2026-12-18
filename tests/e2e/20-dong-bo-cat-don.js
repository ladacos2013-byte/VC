// Mục 20. Đồng bộ với máy chủ (máy chủ giả tests/mock-server.js): hai máy, mất mạng, hai nơi cùng sửa; cất đơn cũ vào IndexedDB
// Chạy qua tests/e2e.js (ONLY=20 để chạy riêng mục này).
module.exports=async({b,nc,page,phone,ok,see,until,shot,seed,T,U,SH,ERR})=>{
  console.log('20. Đồng bộ với máy chủ, mất mạng, hai nơi cùng sửa; cất đơn cũ');
  const {layout}=require('../layout.js'),fs=require('fs'),PORT=8766,SRV='http://localhost:'+PORT;
  const M=require('../mock-server.js'),srv=await M.listen(PORT);
  try{
  const now=Date.now(),MON=30.44*864e5,D1=['Minh','59-X1 234.56','0901000001','D1'];
  const mk=(id,t,x)=>({id,t,uid:'0909123456',sn:'Nguyễn Văn A',sp:'0909123456',from:'12 Lê Lợi, Quận 1',to:'5 Trần Phú, Quận 5',drops:['5 Trần Phú, Quận 5'],rcv:[{n:'Trần B',p:'0912345678'}],otp:['1234'],what:'Tài liệu',vid:'bike',veh:'Xe máy',km:5,total:40000,sub:40000,lines:[['Cước',40000]],pay:'Tiền mặt',manual:true,s:0,...x});
  const admin=async(ctx,w=1280)=>{const a=await ctx.newPage();await a.setViewportSize({width:w,height:900});a.on('pageerror',e=>ERR.push('admin.html: '+e.message));a.on('dialog',x=>x.accept());
    await a.goto(U+'admin.html');await a.waitForSelector('#pw');await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForSelector('#tabs:not(.hide)');return a};
  const dump=()=>fetch(SRV+'/dump').then(r=>r.json());
  const ord=(p,id)=>p.evaluate(id=>VC.orders().find(o=>o.id===id)||null,id);

  // --- Máy 1 (trang quản trị) bật đồng bộ ở tab Sao lưu
  const c1=await nc(phone),a=await admin(c1);
  await a.evaluate(([o1,o2])=>VC.saveOrders([o1,o2,...VC.orders()]),[mk('VC990001',now-36e5),mk('VC990002',now-2*36e5)]);
  await a.click('[data-tab="bak"]');await a.waitForSelector('#syncCard');
  ok(/Đang tắt/.test(await a.locator('#syncSt').innerText()),'tab Sao lưu có thẻ Đồng bộ với máy chủ, mặc định đang tắt');
  await a.fill('#syncUrl','may-chu');await a.click('#syncOn');ok(await see(a.locator('.toast'),/http:\/\/ hoặc https:\/\//),'địa chỉ máy chủ sai thì báo, không bật');
  await a.fill('#syncUrl',SRV);await a.click('#syncOn');
  ok(await see(a.locator('#syncSt'),/Đã đồng bộ lúc \d\d:\d\d · không còn thay đổi chờ gửi/,10000),'bật đồng bộ: gửi hết dữ liệu, báo đã đồng bộ',await a.locator('#syncSt').innerText());
  let d=await dump();ok(d.tables.orders.VC990001&&d.tables.orders.VC990002&&Object.keys(d.tables.users).length>=0,'máy chủ có đơn của máy 1',Object.keys(d.tables.orders).length);
  {const L=await layout(a);ok(!L.length,'bố cục thẻ Đồng bộ',L)}
  if(SH)await a.locator('#syncCard').screenshot({path:SH+'/76-dong-bo.png'});
  // Sửa ở máy 1: tự gửi lên (không cần bấm)
  await a.evaluate(()=>VC.updOrder('VC990001',o=>{o.adminNote='Gọi lại khách'}));
  ok(await until(a,()=>VC.sync.status().pending===0,null,9000)&&(await dump()).tables.orders.VC990001.adminNote==='Gọi lại khách','sửa đơn ở máy 1: tự gửi lên máy chủ sau vài giây');

  // --- Máy 2 (app khách trên máy khác) bật đồng bộ: nhận dữ liệu máy 1
  const c2=await nc(phone),k=await page(c2,'index.html');await k.evaluate(seed);
  await k.evaluate(u=>VC.sync.enable(u),SRV);
  ok(await until(k,()=>!!VC.orders().find(o=>o.id==='VC990001'&&o.adminNote==='Gọi lại khách'),null,9000),'máy thứ hai bật đồng bộ: thấy đơn và ghi chú của máy 1');
  ok(await until(a,()=>VC.orders().some(o=>o.id==='VC400001'),null,12000),'máy 1 nhận các đơn có sẵn ở máy 2');

  // --- Mất mạng ở cả hai máy, cùng sửa một đơn (hai trường khác nhau và một trường chung)
  await c1.setOffline(true);await c2.setOffline(true);
  await a.evaluate(()=>VC.updOrder('VC990002',o=>{o.adminNote='Khách đổi giờ';o.what='Hồ sơ'}));
  await k.evaluate(()=>{VC.updOrder('VC990002',o=>{o.what='Tài liệu gấp'});VC.updOrder('VC990002',o=>{o.rate={star:5,tags:[],tip:0,msg:'Nhanh'}})});
  await a.click('#syncNow');ok(await see(a.locator('#syncSt'),/Mất mạng: \d+ thay đổi đang chờ gửi/,8000),'mất mạng: báo số thay đổi đang chờ gửi',await a.locator('#syncSt').innerText());
  ok(await k.evaluate(()=>VC.sync.status().pending>=1),'máy 2 mất mạng: thay đổi nằm chờ trong hàng đợi');
  ok(await a.evaluate(()=>{const n=Object.keys(JSON.parse(localStorage.vc_sync_q||'{}')).length;return n>0&&n===VC.sync.status().pending}),'hàng đợi lưu trong bộ nhớ trình duyệt: đóng app lúc mất mạng không mất thay đổi');
  await c2.setOffline(false);await k.evaluate(()=>VC.sync.now());await c1.setOffline(false);
  await a.click('#syncNow');
  ok(await until(a,()=>VC.sync.status().pending===0&&!VC.sync.status().err,null,12000)&&await until(k,()=>VC.sync.status().pending===0,null,12000),'có mạng lại: hai máy gửi hết hàng đợi');
  await k.evaluate(()=>VC.sync.now());await a.evaluate(()=>VC.sync.now());
  const x1=await ord(a,'VC990002'),x2=await ord(k,'VC990002'),xs=(await dump()).tables.orders.VC990002;
  ok(x1.adminNote==='Khách đổi giờ'&&x1.rate&&x1.rate.star===5&&x2.adminNote==='Khách đổi giờ'&&x2.rate.star===5&&xs.adminNote&&xs.rate,'hai máy sửa cùng đơn lúc mất mạng: gộp được ghi chú (máy 1) và đánh giá (máy 2) ở cả hai máy và máy chủ',{x1:[x1.adminNote,x1.rate],x2:[x2.adminNote,x2.rate]});
  ok(x1.what==='Tài liệu gấp'&&x2.what==='Tài liệu gấp','cùng sửa một mục: giữ bản có số phiên bản lớn hơn (máy 2 sửa 2 lần)',[x1.what,x2.what]);
  await a.click('[data-tab="dash"]');await a.click('[data-tab="bak"]');await a.locator('#syncCard summary').click();
  ok(await see(a.locator('#syncCard'),/Đơn VC990002 sửa ở hai nơi: đã gộp cả hai bản/),'nhật ký đồng bộ ghi lần gộp, nói rõ mục nào lấy từ đâu',T(await a.locator('#syncCard').innerText()).slice(0,600));
  {const L=await a.locator('#syncCard .slog li').allInnerTexts();ok(L.length===1&&/Máy này: ghi chú quản trị\. Máy khác: đánh giá\. Cùng sửa hàng gửi: lấy bản máy chủ\./.test(L[0]),'nhật ký chỉ ghi bản ghi thật sự khác nhau, tên mục dễ hiểu',L)}
  if(SH)await a.locator('#syncCard').screenshot({path:SH+'/77-nhat-ky-dong-bo.png'});
  // Tắt đồng bộ
  await a.click('#syncOff');ok(await see(a.locator('#syncSt'),/Đang tắt/)&&await a.evaluate(()=>{VC.updOrder('VC990001',o=>{o.x=1});return !VC.sync.status().pending}),'tắt đồng bộ: không ghi hàng đợi nữa');
  await c2.close();await c1.close();

  // --- Cất đơn cũ vào IndexedDB
  {const ctx=await nc(phone),a=await admin(ctx);
   const r0=await a.evaluate(([now,MON])=>{const D1=['Minh','59-X1 234.56','0901000001','D1'],mk=(id,t,x)=>({id,t,uid:'0909123456',sn:'Nguyễn Văn A',sp:'0909123456',from:'12 Lê Lợi, Quận 1',to:'5 Trần Phú, Quận 5',drops:['5 Trần Phú, Quận 5'],rcv:[{n:'Trần B',p:'0912345678'}],what:'Tài liệu',vid:'bike',veh:'Xe máy',km:5,total:40000,sub:40000,lines:[['Cước',40000]],pay:'Tiền mặt',manual:true,s:0,...x});
     const done=(id,t)=>mk(id,t,{s:4,dId:'D1',drv:D1,ts:[0,1,2,3,4].map(k=>t+k*6e5)}),L=[];
     for(let i=0;i<30;i++)L.push(done('VC98'+String(i).padStart(4,'0'),now-(8*MON+i*864e5)));L.push(mk('VC989998',now-9*MON,{s:4,dId:'D1',drv:D1,ts:[0,1,2,3,4].map(k=>now-9*MON+k*6e5),claim:{st:'Chờ duyệt',t:now}}));L.push(done('VC989999',now-864e5));
     VC.saveOrders(L);return {bal:VC.ledger('D1').bal,inc:VC.drvMonth('D1',VC.monthKey(now-8*MON)).inc,kb:localStorage.vc_orders.length}},[now,MON]);
   await a.click('[data-tab="bak"]');await a.waitForSelector('#khoCard');
   ok(await see(a.locator('#khoGo'),/Cất ngay 30 đơn/),'thẻ Đơn cũ đã cất: 30 đơn xong quá 6 tháng (đơn còn khiếu nại không cất)',await a.locator('#khoGo').innerText());
   await a.click('#khoGo');ok(await see(a.locator('.toast'),/Đã cất 30 đơn cũ/),'bấm Cất ngay: cất 30 đơn');
   const r1=await a.evaluate(([now,MON])=>({live:VC.orders().map(o=>o.id),kho:VC.kho.cache.length,bal:VC.ledger('D1').bal,inc:VC.drvMonth('D1',VC.monthKey(now-8*MON)).inc,kb:localStorage.vc_orders.length}),[now,MON]);
   ok(r1.live.length===2&&r1.kho===30&&r1.kb<r0.kb/5,'đơn cũ rời bộ nhớ chính (còn 2 đơn), nằm trong IndexedDB',{live:r1.live,kho:r1.kho,kb:[r0.kb,r1.kb]});
   ok(r1.bal===r0.bal&&r1.inc===r0.inc&&r0.inc>0,'đối soát và thu nhập tháng của tài xế không đổi sau khi cất',{r0,r1});
   ok(await see(a.locator('#khoN'),/Đã cất 30 đơn/),'thẻ báo số đơn đã cất');
   await a.reload();await a.waitForSelector('#tabs:not(.hide)');
   ok(await a.evaluate(async()=>{await VC.kho.ready();return VC.kho.cache.length===30&&VC.ordersAll().length===32}),'mở lại trang: đơn đã cất vẫn đọc được (VC.ordersAll)');
   // Tìm đơn đã cất
   await a.click('h1');await a.keyboard.press('/');await a.keyboard.type('VC980005');await a.waitForSelector('#qsL:not(.hide) [role=option]');await a.keyboard.press('Enter');
   ok(await until(a,()=>!document.getElementById('pOrd').classList.contains('hide')&&/VC980005[\s\S]*Đã cất/.test(document.getElementById('pOrd').innerText)),'tìm nhanh ra đơn đã cất, tab Đơn hàng ghi "Đã cất"');
   // Sao lưu có đơn đã cất
   await a.click('[data-tab="bak"]');const [dl]=await Promise.all([a.waitForEvent('download'),a.click('#bkDl')]);const j=JSON.parse(fs.readFileSync(await dl.path(),'utf8'));
   ok(Array.isArray(j.kho)&&j.kho.length===30,'file sao lưu kèm 30 đơn đã cất',j.kho&&j.kho.length);
   // App khách: xem đơn cũ
   const c=await page(ctx,'index.html');await c.evaluate(()=>{localStorage.setItem(VC.K.sess,JSON.stringify('0909123456'));if(!VC.users()['0909123456']){const U=VC.users();U['0909123456']={ph:'0909123456',n:'Nguyễn Văn A',t:Date.now(),saved:[],pays:{wallet:0,links:[],cards:[],def:'Tiền mặt',tx:[]},vouchers:[],inbox:[],chat:[]};localStorage.vc_users=JSON.stringify(U)}});
   await c.reload();await c.waitForTimeout(800);await c.evaluate(()=>show('vOrders'));await c.click('[data-seg="his"]');
   ok(await see(c.locator('#khoT'),/Xem 30 đơn cũ hơn 6 tháng/),'app khách: tab Đơn hàng có nút xem 30 đơn cũ');
   await c.click('#khoT');ok(await c.locator('.order.old').count()===30&&await c.getAttribute('#khoT','aria-expanded')==='true','bấm để xem danh sách đơn cũ');
   {const L=await layout(c);ok(!L.length,'bố cục danh sách đơn cũ',L)}
   if(SH)await c.screenshot({path:SH+'/78-don-cu.png'});
   await ctx.close()}
  }finally{await srv.close()}
};
