// Mục 18. Lớp dữ liệu (phiên bản đơn, hai tab cùng sửa, dữ liệu dạng bảng), trợ năng (chữ to, giảm chuyển động, đọc to trạng thái), báo cáo vận hành
// Chạy qua tests/e2e.js (ONLY=18 để chạy riêng mục này).
module.exports=async({b,nc,page,phone,ok,see,until,shot,seed,T,U,SH,ERR})=>{
  console.log('18. Lớp dữ liệu (phiên bản đơn, hai tab cùng sửa, dữ liệu dạng bảng), trợ năng (chữ to, giảm chuyển động, đọc to trạng thái), báo cáo vận hành');
  const {layout}=require('../layout.js'),fs=require('fs');
  const now=Date.now(),M=6e4;
  // Đơn mẫu có mốc thời gian thật để tính thời gian nhận, giao
  const mk=(id,t,x)=>({id,t,uid:'0909123456',sn:'Nguyễn Văn A',sp:'0909123456',from:'12 Lê Lợi, Quận 1',to:'5 Trần Phú, Quận 5',drops:['5 Trần Phú, Quận 5'],rcv:[{n:'Trần B',p:'0912345678'}],otp:['1234'],what:'Tài liệu',vid:'bike',veh:'Xe máy',km:5,total:40000,sub:40000,lines:[['Cước',40000]],pay:'Tiền mặt',manual:true,s:0,...x});
  const seedOps=([now,M])=>{const D1=['Minh','59-X1 234.56','0901000001','D1'],mk=(id,t,x)=>({id,t,uid:'0909123456',sn:'Nguyễn Văn A',sp:'0909123456',from:'12 Lê Lợi, Quận 1',to:'5 Trần Phú, Quận 5',drops:['5 Trần Phú, Quận 5'],rcv:[{n:'Trần B',p:'0912345678'}],what:'Tài liệu',vid:'bike',veh:'Xe máy',km:5,total:40000,sub:40000,lines:[['Cước',40000]],pay:'Tiền mặt',manual:true,s:0,...x});
    const done=(id,t,acc,del)=>mk(id,t,{s:4,dId:'D1',drv:D1,ts:[t,t+acc*M,t+(acc+5)*M,t+(acc+6)*M,t+del*M]});
    VC.saveOrders([done('VC981001',now-3*36e5,2,30),done('VC981002',now-4*36e5,4,40),done('VC981003',now-5*36e5,6,50),mk('VC981004',now-36e5,{s:1,dId:'D1',drv:D1,ts:[now-36e5,now-36e5+10*M]}),
      mk('VC981005',now-100*864e5,{uid:'0905555555',s:4}),mk('VC981006',now-80*864e5,{uid:'0905555555',s:4}),mk('VC981007',now-100*864e5,{uid:'0906666666',s:4})]);
    const DR=VC.drivers();const d=DR.find(x=>x.id==='D1');d.miss=[{t:now-36e5},{t:now-2*36e5}];d.drops=[{t:now-3*36e5}];VC.saveDrivers(DR)};
  const admin=async(ctx,w=1280)=>{const a=await ctx.newPage();await a.setViewportSize({width:w,height:900});a.on('pageerror',e=>ERR.push('admin.html: '+e.message));
    await a.goto(U+'admin.html');await a.waitForSelector('#pw');await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForSelector('#tabs:not(.hide)');return a};
  // Nút, ô nhập không có tên đọc được (chỉ có biểu tượng như ✕, ‹, 🔔) thì trình đọc màn hình đọc sai hoặc im lặng
  const noName=p=>p.evaluate(()=>{const out=[];for(const el of document.querySelectorAll('button,a[href],[role=button],input:not([type=hidden]),select,textarea')){if(!el.getClientRects().length||getComputedStyle(el).visibility==='hidden')continue;
    const by=el.getAttribute('aria-labelledby'),lab=el.getAttribute('aria-label')||(by&&document.getElementById(by)?.textContent)||(el.id&&document.querySelector(`label[for="${el.id}"]`)?.textContent)||el.closest('label')?.textContent||el.textContent||el.value||el.placeholder||el.title||'';
    if(!/[\p{L}\p{N}]/u.test(lab))out.push(el.outerHTML.slice(0,100))}return [...new Set(out)]});

  // --- Hai tab cùng sửa một đơn: tab giữ bản cũ không đè thay đổi của tab kia
  {const ctx=await nc(phone),c=await page(ctx,'index.html');await c.evaluate(seed);await c.reload();await c.waitForTimeout(800);
   await c.evaluate(o=>VC.saveOrders([o,...VC.orders()]),mk('VC982001',now-6e4,{s:1,dId:'D10',drv:['Khoa','51K-450.27','0901000010','D10'],ts:[now-6e4,now-3e4]}));
   const c2=await page(ctx,'index.html');
   const v=await c.evaluate(()=>{window.__A=VC.orders();return window.__A.find(o=>o.id==='VC982001').v});
   await c2.evaluate(()=>VC.updOrder('VC982001',o=>{o.note2='Tab 2 sửa'}));
   const r=await c.evaluate(()=>{const o=window.__A.find(o=>o.id==='VC982001');o.note2='Tab 1 sửa bản cũ';let st=null;addEventListener('vc-stale',e=>st=e.detail.ids,{once:true});VC.saveOrders(window.__A);
     const n=VC.orders().find(o=>o.id==='VC982001');return {note:n.note2,v:n.v,st}});
   ok(v===1&&r.note==='Tab 2 sửa'&&r.v===2&&r.st&&r.st[0]==='VC982001','hai tab cùng sửa một đơn: tab giữ bản cũ không ghi đè, đơn giữ phiên bản mới nhất',{v,...r});
   ok(await see(c.locator('.toast'),/VC982001 vừa được sửa ở nơi khác/),'báo cho người dùng: đơn vừa được sửa ở nơi khác, thử lại thao tác');
   await c2.close();
   // --- Đọc to trạng thái đơn cho trình đọc màn hình
   await c.evaluate(()=>show('vOrders'));await c.waitForTimeout(1700);
   await c.evaluate(()=>VC.updOrder('VC982001',o=>{o.s=2;o.ts=[...o.ts,Date.now()]}));
   ok(await see(c.locator('#srLive'),/Đơn VC982001: Đã lấy hàng/),'trạng thái đơn đổi: vùng đọc to (aria-live) báo "Đơn …: Đã lấy hàng"',await c.locator('#srLive').innerText().catch(()=>''));
   ok(await c.evaluate(()=>{const r=document.getElementById('srLive');return r.getAttribute('aria-live')==='polite'&&r.getBoundingClientRect().width<=1.25}),'vùng đọc to ẩn trên màn hình, chỉ trình đọc màn hình nghe thấy');
   // --- Chữ to, giảm chuyển động
   await c.evaluate(()=>{show('vMe');pg(pgSettings)});await c.waitForSelector('[data-set="big"]');
   ok(await c.locator('[data-set="big"]').isChecked(),'chữ to bật sẵn');await c.locator('[data-set="big"]').uncheck();ok(await c.evaluate(()=>!document.documentElement.classList.contains('vc-big')&&VC.settings().big===false),'tắt Chữ to: về cỡ chữ cũ, lưu lại');await c.locator('[data-set="big"]').check();await c.locator('[data-set="still"]').check();
   const a1=await c.evaluate(()=>({big:document.documentElement.classList.contains('vc-big'),still:document.documentElement.classList.contains('vc-still'),z:getComputedStyle(document.body).zoom,
     tr:getComputedStyle(document.querySelector('.btn1,.btn2,button')).transitionDuration,S:VC.settings()}));
   ok(a1.big&&a1.z==='1.25'&&a1.S.big===true,'bật Chữ to: cả app phóng 125%, lưu trong cài đặt',a1);
   ok(a1.still&&a1.S.still===true&&/^0s/.test(a1.tr),'bật Giảm chuyển động: tắt hiệu ứng chuyển cảnh',a1);
   await c.reload();await c.waitForTimeout(800);ok(await c.evaluate(()=>document.documentElement.classList.contains('vc-big')),'mở lại app vẫn giữ chữ to');
   if(SH)await c.screenshot({path:SH+'/69-chu-to.png'});
   for(const w of [390,320]){await c.setViewportSize({width:w,height:780});for(const v of ['vHome','vOrders','vMe']){await c.evaluate(v=>show(v),v);await c.waitForTimeout(250);const L=await layout(c);ok(!L.length,`chữ to, màn ${w}px: bố cục app khách (${v})`,L)}}
   await c.evaluate(()=>{show('vMe');pg(pgSettings)});await c.waitForTimeout(250);{const L=await layout(c);ok(!L.length,'chữ to, màn 320px: bố cục trang Cài đặt',L)}
   const t=await page(ctx,'track.html?id=VC982001');ok(await t.evaluate(()=>document.documentElement.classList.contains('vc-big')),'trang theo dõi đơn cũng theo cài đặt chữ to');
   await t.setViewportSize({width:320,height:700});{const L=await layout(t);ok(!L.length,'chữ to, màn 320px: bố cục trang theo dõi đơn',L)}
   // App tài xế: công tắc chữ to trong tab Tôi; bố cục các tab ở 320px
   const d=await ctx.newPage();d.on('pageerror',e=>ERR.push('driver.html: '+e.message));await d.setViewportSize({width:320,height:700});await d.goto(U+'driver.html');await d.waitForSelector('#ph');
   for(let i=0;i<3&&!(await d.locator('#demoOtp').count());i++){await d.fill('#ph','0901000001');await d.click('#go');await d.waitForTimeout(500)}await d.fill('#otp',await d.textContent('#demoOtp'));await d.waitForSelector('nav [data-t="me"]');
   ok(await d.evaluate(()=>document.documentElement.classList.contains('vc-big')),'app tài xế theo cài đặt chữ to');
   for(const tb of ['new','run','earn','me']){await d.click(`nav [data-t="${tb}"]`);await d.waitForTimeout(300);const L=await layout(d);ok(!L.length,`chữ to, màn 320px: bố cục app tài xế (tab ${tb})`,L)}
   await d.locator('[data-dset="big"]').uncheck();ok(await until(d,()=>!document.documentElement.classList.contains('vc-big')),'app tài xế: tắt Chữ to trong tab Tôi');
   // Nút chỉ có biểu tượng phải có tên đọc được
   const nn=[];for(const tb of ['new','run','earn','me']){await d.click(`nav [data-t="${tb}"]`);await d.waitForTimeout(200);nn.push(...await noName(d))}
   await c.setViewportSize({width:390,height:844});for(const v of ['vHome','vOrders','vMe']){await c.evaluate(v=>show(v),v);await c.waitForTimeout(200);nn.push(...await noName(c))}
   ok(!nn.length,'app khách, app tài xế: mọi nút, ô nhập có tên đọc được (không chỉ có biểu tượng)',nn);
   await ctx.close()}

  // --- Trang quản trị: báo cáo vận hành, dữ liệu dạng bảng
  {const ctx=await nc(phone),a=await admin(ctx);await a.evaluate(seedOps,[now,M]);
   const R=await a.evaluate(()=>{const R=VC.opsStats();return {d:R.drv.find(r=>r.id==='D1'),all:R.all,r90:R.ret.find(r=>r.N===90)}});
   ok(R.d&&R.d.offers===7&&R.d.accRate===57.1&&R.d.dropRate===20,'vận hành: tài xế Minh 7 lượt mời, nhận 57,1%, trả đơn 20%',R.d);
   ok(R.all.accMed===5&&R.all.delMed===40&&R.r90.back===1&&R.r90.el===2,'vận hành: nhận sau 5 phút, giao xong sau 40 phút (số giữa); 1/2 khách mới quay lại trong 90 ngày',R);
   await a.click('[data-tab="rep"]');await a.waitForSelector('#opsCard');const oc=T(await a.locator('#opsCard').innerText());
   ok(/Vận hành 30 ngày/.test(oc)&&/Đến lúc tài xế nhận\s*5 phút/.test(oc)&&/Đến lúc giao xong\s*40 phút/.test(oc)&&/Minh D1 7 4 2 1 57,1% 20%/.test(oc)&&/Quận 1/.test(oc)&&/50%/.test(oc),'tab Báo cáo có thẻ Vận hành 30 ngày: thời gian nhận, giao, tài xế, khu vực, khách quay lại',oc.slice(0,400));
   ok(await a.locator('#opsCard svg .bar').count()===12,'biểu đồ 12 tuần đơn giao xong');
   {const L=await layout(a);ok(!L.length,'bố cục tab Báo cáo có thẻ Vận hành',L)}
   if(SH)await a.locator('#opsCard').screenshot({path:SH+'/70-van-hanh.png'});
   const [dl]=await Promise.all([a.waitForEvent('download'),a.click('#opsCsv')]);const csv=fs.readFileSync(await dl.path(),'utf8');
   ok(/^\ufeff?Báo cáo vận hành NVC/.test(csv)&&/Minh,D1,7,4,2,1,3,0,"57,1%",20%/.test(csv)&&/Khách quay lại trong/.test(csv),'tải báo cáo vận hành (.csv) cho Excel',csv.slice(0,300));
   // Dữ liệu dạng bảng: tải, sửa, nhập lại
   await a.click('[data-tab="bak"]');await a.waitForSelector('#dbDl');
   ok(/Đang lưu ở: bộ nhớ trình duyệt này/.test(await a.locator('#dbCard').innerText()),'thẻ dữ liệu dạng bảng ghi rõ đang lưu ở đâu');
   const [d2]=await Promise.all([a.waitForEvent('download'),a.click('#dbDl')]);const J=JSON.parse(fs.readFileSync(await d2.path(),'utf8'));
   ok(J.schema==='nvc-db'&&J.counts.orders===7&&J.tables.orders.every(o=>o.v>=1)&&J.keys.orders==='id'&&Array.isArray(J.tables.users),'tải dữ liệu dạng bảng: mỗi loại một bảng, mỗi đơn có số phiên bản',J.counts);
   if(SH)await a.locator('#dbCard').screenshot({path:SH+'/71-du-lieu-bang.png'});
   const bad={...J,tables:{...J.tables,orders:[J.tables.orders[0],J.tables.orders[0]]}};
   await a.setInputFiles('#bkIn',{name:'loi.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(bad))});
   ok(await see(a.locator('#bkPrev'),/bị trùng/),'nhập file dạng bảng có mã đơn trùng: báo lỗi, không nhập');
   const good={...J,tables:{...J.tables,orders:J.tables.orders.slice(0,3)}};
   await a.setInputFiles('#bkIn',{name:'bang.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(good))});
   ok(await see(a.locator('#bkPrev'),/3 đơn/),'nhập file dạng bảng: xem trước số đơn, khách, tài xế');
   a.once('dialog',x=>x.accept());await a.click('#bkGo');
   ok(await until(a,()=>VC.orders().length===3&&VC.orders().every(o=>o.v>=1)),'nhập file dạng bảng: thay dữ liệu bằng 3 đơn trong file',await a.evaluate(()=>[VC.orders().length,Object.keys(VC.users()).length,document.getElementById('bkPrev').innerText]));
   await ctx.close()}
};
