// Mục 17. Lõi gọn (vc-ops.js), thời hạn lưu trữ, tài xế mất mạng, phiên bản mới, cài app, phím Tab trong hộp thoại, bố cục tiếng Anh và chế độ tối
// Chạy qua tests/e2e.js (ONLY=17 để chạy riêng mục này).
module.exports=async({b,nc,page,phone,ok,see,until,shot,seed,T,U,SH,ERR})=>{
  console.log('17. Lõi gọn (vc-ops.js), thời hạn lưu trữ, tài xế mất mạng, phiên bản mới, cài app, phím Tab trong hộp thoại, bố cục tiếng Anh và chế độ tối');
  const {layout}=require('../layout.js'),A='0909123456';
  {const ctx=await nc(phone),c=await page(ctx,'index.html');await c.evaluate(seed);await c.reload();await c.waitForTimeout(800);
   ok(await c.evaluate(()=>!VC.drvTax&&!VC.userDelete&&!document.querySelector('script[src*="vc-ops"]')),'app khách không tải phần dành cho tài xế, quản trị (vc-ops.js)');
   // NVC lưu gì về bạn: thời hạn lấy theo cấu hình
   await c.evaluate(()=>{show('vMe');pg(pgSettings)});await c.click('[data-p="mydata"]');
   ok(await see(c.locator('#mdL'),/24 tháng không dùng app[\s\S]*5 năm, sau đó chỉ còn quận\/thành phố[\s\S]*6 tháng sau khi đơn xong/),'trang "NVC lưu gì về bạn" ghi thời hạn lưu từng loại dữ liệu theo cấu hình');
   {const L=await layout(c);ok(!L.length,'bố cục trang NVC lưu gì về bạn',L)}if(SH)await c.screenshot({path:SH+'/65-nvc-luu-gi.png'});
   // Cài app: trình duyệt báo có thể cài → hiện nút, bấm thì hỏi cài
   await c.evaluate(()=>{const e=new Event('beforeinstallprompt');e.prompt=()=>{window.__ask=1};e.userChoice=Promise.resolve({outcome:'accepted'});dispatchEvent(e);pg(pgSettings)});
   await c.waitForSelector('#instB');await c.click('#instB');ok(await until(c,()=>window.__ask===1&&!document.getElementById('instB')),'nút Cài app lên màn hình chính: mở hộp cài của trình duyệt, cài xong thì ẩn nút');
   // Phiên bản mới: hiện thanh, bấm Tải lại thì báo service worker chuyển sang bản mới
   await c.evaluate(()=>VC.pwa.upd({postMessage:m=>{window.__sw=m}}));await c.waitForSelector('#pwaUpd');if(SH)await c.screenshot({path:SH+'/66-ban-moi.png'});
   await c.locator('#pwaUpd button',{hasText:'Tải lại'}).click();ok(await c.evaluate(()=>window.__sw&&window.__sw.t==='skip'&&!document.getElementById('pwaUpd')),'có bản mới: thanh "Có phiên bản mới", bấm Tải lại thì chuyển bản');
   const sw=await c.evaluate(()=>fetch('sw.js').then(r=>r.text()));ok(!/install[\s\S]{0,200}skipWaiting\(\);\s*\}\);/.test(sw)&&/e\.data\.t === 'skip'/.test(sw)&&/vc-ops\.js/.test(sw)&&/vc-pwa\.js/.test(sw),'sw.js: bản mới chờ người dùng bấm Tải lại, lưu sẵn vc-ops.js và vc-pwa.js');
   // Phím Tab trong hộp thoại: không ra ngoài, Esc đóng và trả focus về nút đã mở
   await c.evaluate(()=>{closeSheet();show('vMe')});await c.waitForTimeout(200);const lo=c.locator('[data-act="logout"]');await lo.focus();await c.keyboard.press('Enter');await c.waitForSelector('#sheet:not(.hide)');
   let inside=true;for(let i=0;i<7;i++){await c.keyboard.press('Tab');inside=inside&&await c.evaluate(()=>document.getElementById('sheet').contains(document.activeElement))}
   for(let i=0;i<7;i++){await c.keyboard.press('Shift+Tab');inside=inside&&await c.evaluate(()=>document.getElementById('sheet').contains(document.activeElement))}
   ok(inside,'app khách: Tab và Shift+Tab chỉ đi trong hộp thoại đang mở');
   await c.keyboard.press('Escape');ok(await c.evaluate(()=>document.getElementById('sheet').classList.contains('hide')&&document.activeElement?.dataset?.act==='logout'),'Esc đóng hộp thoại, focus quay về nút đã mở');
   await ctx.close()}
  {const ctx=await nc(phone),a=await ctx.newPage();await a.setViewportSize({width:1280,height:900});a.on('pageerror',e=>ERR.push('admin.html: '+e.message));
   await a.goto(U+'admin.html');await a.waitForSelector('#pw');await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForSelector('#tabs:not(.hide)');
   ok(await a.evaluate(()=>typeof VC.drvTax==='function'&&typeof VC.retSweep==='function'),'trang quản trị nạp sẵn vc-ops.js');
   // Thời hạn lưu trữ: đơn xong 7 tháng còn ảnh, tin nhắn; đơn 6 năm; khách 25 tháng không dùng (chưa nhắc / đã nhắc 31 ngày / còn tiền ví)
   const rt=await a.evaluate(()=>{const now=Date.now(),M=30.44*864e5,mk=(id,uid,t,x)=>({id,t,uid,sn:'Khách '+id,sp:uid,from:'12 Lê Lợi, Quận 1',to:'5 Trần Phú, Quận 5',drops:['5 Trần Phú, Quận 5'],rcv:[{n:'Trần B',p:'0912345678'}],what:'Tài liệu',vid:'bike',veh:'Xe máy',km:5,total:40000,sub:40000,lines:[['Cước',40000]],pay:'Tiền mặt',s:4,ts:[0,1,2,3,4].map(k=>t+k*6e5),...x});
     const U={'0901111111':{ph:'0901111111',n:'Khách A',t:now-25*M,pays:{wallet:0}},'0902222222':{ph:'0902222222',n:'Khách B',t:now-26*M,retWarn:now-31*864e5,pays:{wallet:0}},'0903333333':{ph:'0903333333',n:'Khách C',t:now-26*M,retWarn:now-40*864e5,pays:{wallet:50000}},'0904444444':{ph:'0904444444',n:'Khách D',t:now-3*M,pays:{wallet:0}}};
     localStorage.vc_users=JSON.stringify(U);
     VC.saveOrders([mk('VC980001','0904444444',now-7*M,{pics:['data:x'],chat:[{by:'c',x:'Gọi tôi'}]}),mk('VC980002','0904444444',now-6*365*864e5,{}),mk('VC980003','0904444444',now-864e5,{pics:['data:y']}),
       mk('VC980004','0904444444',now-8*M,{pics:['data:z'],claim:{st:'Chờ duyệt',t:now-864e5,kind:'Hàng bị hư hỏng',val:1}})]);
     const P=VC.retPlan(now),R=VC.retSweep(now),O=VC.orders(),o=id=>O.find(x=>x.id===id),U2=VC.users(),L=JSON.parse(localStorage.getItem('vc_audit')||'[]');
     return {P:{media:P.media,old:P.old,warn:P.warn,gone:P.gone,keep:P.keep},R,o1:[o('VC980001').pics.length,o('VC980001').chat.length,!!o('VC980001').medT,o('VC980001').total],
       o2:[o('VC980002').from,o('VC980002').rcv[0].n,o('VC980002').uid,o('VC980002').total],o3:o('VC980003').pics.length,o4:o('VC980004').pics.length,
       A:U2['0901111111']&&U2['0901111111'].retWarn>0&&/sắp được xoá/.test(U2['0901111111'].inbox[0].ti),B:!U2['0902222222'],C:!!U2['0903333333'],D:!!U2['0904444444']&&!U2['0904444444'].retWarn,
       aud:L.some(x=>/Dọn dữ liệu theo thời hạn/.test(JSON.stringify(x))),again:VC.retSweep(now)}});
   ok(rt.P.media.join()==='VC980001'&&rt.P.old.join()==='VC980002'&&rt.P.warn.join()==='0901111111'&&rt.P.gone.join()==='0902222222'&&rt.P.keep.join()==='0903333333','thời hạn lưu trữ: chọn đúng đơn cần xoá ảnh, đơn cũ cần ẩn, khách cần nhắc, khách cần ẩn (khách còn tiền ví thì giữ)',rt.P);
   ok(rt.o1.join()==='0,0,true,40000'&&rt.o2.join()==='Quận 1,(đã ẩn),old,40000'&&rt.o3===1&&rt.o4===1,'dọn: xoá ảnh, tin nhắn đơn quá 6 tháng (giữ đơn mới và đơn đang khiếu nại); đơn quá 5 năm chỉ còn quận và số tiền',rt);
   ok(rt.A&&rt.B&&rt.C&&rt.D&&rt.aud&&!(rt.again.media+rt.again.old+rt.again.warn+rt.again.gone),'khách lâu không dùng: nhắc trước vào hộp thư, quá hạn thì ẩn thông tin; ghi nhật ký; chạy lại không dọn trùng',rt);
   await a.click('[data-tab="bak"]');ok(await see(a.locator('#keepCard, #pBak'),/Thời hạn lưu trữ dữ liệu[\s\S]*Dọn ngay/),'tab Sao lưu có thẻ Thời hạn lưu trữ, nút Dọn ngay');
   if(SH)await a.locator('#retGo').locator('xpath=..').screenshot({path:SH+'/67-thoi-han-luu-tru.png'});
   await a.click('#retGo');ok(await see(a.locator('.toast'),/Không có gì cần dọn/),'Dọn ngay khi không còn gì: báo không có gì cần dọn');
   // Tài xế mất mạng: thao tác vẫn lưu, đánh dấu chờ gửi; có mạng lại thì gửi
   const d=await ctx.newPage();d.on('pageerror',e=>ERR.push('driver.html: '+e.message));await d.goto(U+'driver.html');await d.waitForSelector('#ph');
   await d.evaluate(()=>{const now=Date.now();VC.saveOrders([{id:'VC990001',t:now-6e4,uid:'0904444444',sn:'Khách D',sp:'0904444444',from:'Chợ Bến Thành, Quận 1',to:'Landmark 81, Bình Thạnh',drops:['Landmark 81, Bình Thạnh'],rcv:[{n:'Trần B',p:'0912345678'}],otp:['1234'],what:'Tài liệu',vid:'bike',veh:'Xe máy',km:5,total:40000,sub:40000,lines:[['Cước',40000]],pay:'Ví NVC',manual:true,s:1,ts:[now-6e4,now-3e4],dId:'D1',drv:['Minh','59-X1 234.56','0901000001','D1']}])});
   ok(await d.evaluate(()=>typeof VC.drvTax==='function'&&!!VC.pwa),'app tài xế nạp sẵn vc-ops.js và vc-pwa.js');
   for(let i=0;i<3&&!(await d.locator('#demoOtp').count());i++){await d.fill('#ph','0901000001');await d.click('#go');await d.waitForTimeout(500)}await d.fill('#otp',await d.textContent('#demoOtp'));await d.waitForSelector('nav [data-t="run"]');
   await d.click('nav [data-t="run"]');await d.waitForSelector('#tr_VC990001 [data-step]');
   await ctx.setOffline(true);ok(await see(d.locator('#pwaNet'),/Đang mất mạng/),'mất mạng: thanh báo trên cùng');
   await d.click('#tr_VC990001 [data-step]');
   const pd=await d.evaluate(()=>{const o=VC.orders().find(x=>x.id==='VC990001');return {s:VC.stage(o),pend:(o.pend||[]).length}});
   ok(pd.s===2&&pd.pend===1&&await d.locator('[data-pend="VC990001"]').count()===1,'mất mạng vẫn bấm Đã lấy hàng được: lưu trên máy, hiện ⏳ Chờ gửi',pd);if(SH)await d.screenshot({path:SH+'/68-tai-xe-mat-mang.png'});
   await ctx.setOffline(false);ok(await until(d,()=>{const o=VC.orders().find(x=>x.id==='VC990001');return !o.pend&&o.sent&&o.sent.length===1&&!document.getElementById('pwaNet')}),'có mạng lại: tự gửi thao tác đang chờ, ẩn thanh mất mạng');
   ok(await see(d.locator('.toast'),/đã gửi 1 thao tác/),'báo số thao tác đã gửi');
   // Tài xế: Tab trong hộp thoại, Esc trả focus
   await d.click('nav [data-t="me"]');const da=d.locator('#delAsk');await da.focus();await d.keyboard.press('Enter');await d.waitForSelector('#sheet:not(.hide)');
   let ins=true;for(let i=0;i<6;i++){await d.keyboard.press('Tab');ins=ins&&await d.evaluate(()=>document.getElementById('sheet').contains(document.activeElement))}
   await d.keyboard.press('Escape');ok(ins&&await d.evaluate(()=>document.getElementById('sheet').classList.contains('hide')&&document.activeElement?.id==='delAsk'),'app tài xế: Tab chỉ đi trong hộp thoại, Esc đóng và trả focus');
   ok(await d.evaluate(()=>{document.getElementById('delAsk').focus();app();return document.activeElement?.id==='delAsk'}),'app tài xế tự vẽ lại màn hình (có dữ liệu mới): nút đang chọn không bị mất');
   await da.focus();await d.keyboard.press('Enter');await d.waitForSelector('#sheet:not(.hide)');await d.evaluate(()=>app());await d.keyboard.press('Escape');ok(await d.evaluate(()=>document.activeElement?.id==='delAsk'),'dữ liệu về, trang vẽ lại lúc hộp thoại đang mở: đóng xong vẫn trả focus về đúng nút');
   await d.close();await a.close();await ctx.close()}
  // Bố cục app tài xế và quản trị bằng tiếng Anh, chế độ tối
  {const ctx=await nc({...phone,colorScheme:'dark'});await ctx.addInitScript(()=>{try{localStorage.setItem('vc_set',JSON.stringify({...JSON.parse(localStorage.getItem('vc_set')||'{}'),lang:'en'}))}catch(e){}});
   const d=await ctx.newPage();d.on('pageerror',e=>ERR.push('driver.html: '+e.message));await d.goto(U+'driver.html?lang=en');await d.waitForSelector('#ph');
   for(let i=0;i<3&&!(await d.locator('#demoOtp').count());i++){await d.fill('#ph','0901000001');await d.click('#go');await d.waitForTimeout(500)}await d.fill('#otp',await d.textContent('#demoOtp'));await d.waitForSelector('nav [data-t="me"]');
   ok(await d.evaluate(()=>document.documentElement.lang==='en'),'app tài xế đang ở tiếng Anh');
   for(const t of ['run','earn','me']){await d.click(`nav [data-t="${t}"]`);await d.waitForTimeout(400);const L=await layout(d);ok(!L.length,`bố cục app tài xế tiếng Anh, chế độ tối (tab ${t})`,L)}
   const a=await ctx.newPage();await a.setViewportSize({width:1280,height:900});a.on('pageerror',e=>ERR.push('admin.html: '+e.message));
   await a.goto(U+'admin.html?lang=en');await a.waitForSelector('#pw');await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForSelector('#tabs:not(.hide)');
   ok(await a.evaluate(()=>document.documentElement.lang==='en'),'trang quản trị đang ở tiếng Anh');
   for(const t of ['dash','ord','drv','cus','rep','bak']){await a.click(`[data-tab="${t}"]`);await a.waitForTimeout(400);const L=await layout(a);ok(!L.length,`bố cục quản trị tiếng Anh, chế độ tối (tab ${t})`,L)}
   await a.setViewportSize({width:390,height:844});for(const t of ['dash','ord']){await a.click(`[data-tab="${t}"]`);await a.waitForTimeout(400);const L=await layout(a);ok(!L.length,`bố cục quản trị trên điện thoại, tiếng Anh (tab ${t})`,L)}
   await ctx.close()}
};
