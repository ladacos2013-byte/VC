// Mục 16. Quyền riêng tư (tải dữ liệu, xoá tài khoản), tìm nhanh trong quản trị, bản đồ tải khi cần, kiểm tra bố cục
// Chạy qua tests/e2e.js (ONLY=16 để chạy riêng mục này).
module.exports=async({b,nc,page,phone,ok,see,until,shot,seed,T,U,SH,ERR})=>{
  console.log('16. Quyền riêng tư (tải dữ liệu, xoá tài khoản), tìm nhanh trong quản trị, bản đồ tải khi cần, kiểm tra bố cục');
  const {layout}=require('../layout.js'),A='0909123456';
  {const ctx=await nc(phone),c=await page(ctx,'index.html');await c.evaluate(seed);await c.reload();await c.waitForTimeout(800);
   ok(await c.evaluate(()=>!window.VC.mapPick&&!document.querySelector('script[src*="vc-map"]')),'mở app chưa tải bản đồ chọn điểm (vc-map.js)');
   await c.click('#mapPickB');await c.waitForSelector('#mpM svg.mpk');ok(await c.evaluate(()=>typeof VC.mapPick==='function'&&!!document.querySelector('script[src*="vc-map"]')&&document.getElementById('mpT').getAttribute('role')==='status'),'bấm Chọn trên bản đồ mới tải vc-map.js; dòng trạng thái đọc được bằng trình đọc màn hình');
   const zb=await c.locator('#mpM button').first().boundingBox();ok(zb&&zb.width>=44&&zb.height>=44,'nút phóng to bản đồ đủ lớn để chạm (44px)',zb);await c.evaluate(()=>closeSheet());
   const ml=await c.evaluate(()=>{const h=VC.mapSvg([{p:[10.77,106.70],title:'Lấy hàng: Chợ Bến Thành'},{p:[10.79,106.72],title:'Giao 1: Landmark 81'}],{label:'Bản đồ thử'}),d=document.createElement('div');d.innerHTML=h;const u=d.querySelector('ul.mapL');return u&&{lab:u.getAttribute('aria-label'),li:[...u.querySelectorAll('li')].map(x=>x.textContent)}});
   ok(ml&&ml.lab==='Bản đồ thử: các điểm'&&ml.li.join('|')==='Lấy hàng: Chợ Bến Thành|Giao 1: Landmark 81','mỗi bản đồ kèm danh sách các điểm cho trình đọc màn hình',ml);
   // Bố cục các màn chính trên điện thoại
   for(const v of ['vBook','vOrders','vMe']){await c.evaluate(v=>show(v),v);await c.waitForTimeout(250);const L=await layout(c);ok(!L.length,`bố cục app khách (${v}): không tràn, không chữ bị cắt, không nút chồng nhau, nút ≥ 24px`,L)}
   // Tải dữ liệu của tôi
   await c.evaluate(()=>{show('vMe');pg(pgSettings)});await c.waitForSelector('[data-p="myexport"]');{const L=await layout(c);ok(!L.length,'bố cục trang Cài đặt',L)}
   const [dl]=await Promise.all([c.waitForEvent('download'),c.click('[data-p="myexport"]')]);const J=JSON.parse(require('fs').readFileSync(await dl.path(),'utf8'));
   ok(/^nvc-du-lieu-\d{4}-\d\d-\d\d\.json$/.test(dl.suggestedFilename())&&J.taiKhoan.ph===A&&J.donHang.length===9&&J.donHang.every(o=>o.uid===A),'Tải dữ liệu của tôi: file JSON có hồ sơ và mọi đơn của khách',[dl.suggestedFilename(),J.donHang&&J.donHang.length]);
   // Xoá tài khoản: còn đơn đang chạy và tiền trong ví thì chưa xoá được
   await c.click('[data-p="delacc"]');ok(await see(c.locator('#daWhy'),/Còn đơn chưa xong/)&&!(await c.locator('#daY').count()),'xoá tài khoản: còn đơn chưa xong thì báo lý do, không cho xoá');
   await c.evaluate(()=>{const O=VC.orders().map(o=>({...o,s:4,at:null,ts:[0,1,2,3,4].map(k=>o.t+k*6e5),rcv:[{n:'Trần Thị B',p:'0912345678'}],chat:[{by:'c',x:'Gọi tôi nhé'}]}));VC.saveOrders(O);orders=O;closeSheet()});
   await c.click('[data-p="delacc"]');ok(await see(c.locator('#daWhy'),/Ví NVC còn 2\.000\.000/),'xoá tài khoản: Ví NVC còn tiền thì nhắc rút trước');
   await c.evaluate(A=>{VC.updUser(A,u=>u.pays.wallet=0);closeSheet()},A);await c.click('[data-p="delacc"]');await c.waitForSelector('#daY');if(SH)await c.locator('#sheet, .sheet').first().screenshot({path:SH+'/63-xoa-tai-khoan.png'}).catch(()=>{});
   await c.fill('#daT','xoa');await c.click('#daY');
   const z=await c.evaluate(A=>{const O=VC.orders(),L=JSON.parse(localStorage.getItem('vc_audit')||'[]');return {u:!!VC.users()[A],sess:localStorage.getItem(VC.K.sess),n:O.length,
     anon:O.every(o=>/^del_/.test(o.uid)&&o.sn==='Khách đã xoá tài khoản'&&!o.sp&&!o.rp&&o.from==='Quận 1'&&o.to==='Vũng Tàu'&&o.rcv.every(r=>r.n==='(đã ẩn)'&&!r.p)&&!o.chat.length&&o.total>0),
     left:JSON.stringify(O).includes(A)||JSON.stringify(O).includes('0912345678'),aud:L.some(x=>JSON.stringify(x).includes('Khách xoá tài khoản')&&JSON.stringify(x).includes('090****456'))}},A);
   ok(!z.u&&(z.sess==null||z.sess==='null')&&z.n===9&&z.anon&&!z.left,'xoá tài khoản: xoá hồ sơ, đăng xuất; đơn cũ chỉ còn quận/thành phố và số tiền, không còn SĐT, tên người nhận, tin nhắn',z);
   ok(z.aud,'xoá tài khoản ghi vào nhật ký quản trị (SĐT đã che)',z);
   await ctx.close()}
  {const ctx=await nc(phone);
   // Tài xế: tải dữ liệu và yêu cầu xoá
   const d=await page(ctx,'driver.html');await d.evaluate(()=>VC.saveOrders([]));await d.waitForSelector('#ph');
   for(let i=0;i<3&&!(await d.locator('#demoOtp').count());i++){await d.fill('#ph','0901000001');await d.click('#go');await d.waitForTimeout(500)}await d.fill('#otp',await d.textContent('#demoOtp'));await d.waitForSelector('nav [data-t="me"]');
   for(const t of ['run','earn','me']){await d.click(`nav [data-t="${t}"]`);await d.waitForTimeout(250);const L=await layout(d);ok(!L.length,`bố cục app tài xế (tab ${t})`,L)}
   const [dj]=await Promise.all([d.waitForEvent('download'),d.click('#myExp')]);const DJ=JSON.parse(require('fs').readFileSync(await dj.path(),'utf8'));
   ok(dj.suggestedFilename()==='nvc-tai-xe-D1.json'&&DJ.taiXe.id==='D1'&&Array.isArray(DJ.chuyen),'tài xế tải dữ liệu của mình (JSON)');
   await d.click('#delAsk');await d.click('#daY');ok(await until(d,()=>!!VC.drivers().find(x=>x.id==='D1').delReq)&&await see(d.locator('#delSt'),/Đã gửi yêu cầu xoá/),'tài xế gửi yêu cầu xoá tài khoản');
   if(SH)await d.locator('#delSt').locator('xpath=..').screenshot({path:SH+'/64-du-lieu-tai-xe.png'});
   // Quản trị: tìm nhanh và xử lý yêu cầu xoá
   const a=await ctx.newPage();await a.setViewportSize({width:1280,height:900});a.on('pageerror',e=>ERR.push('admin.html: '+e.message));a.on('dialog',x=>x.accept());
   await a.goto(U+'admin.html');await a.waitForSelector('#pw');await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForSelector('#tabs:not(.hide)');
   await a.evaluate(seed);await a.evaluate(()=>{const D=VC.drivers(),x=D.find(z=>z.id==='D1');x.delReq={t:Date.now()};VC.saveDrivers(D);show('dash')});
   for(const t of ['dash','ord','drv','cus']){await a.click(`[data-tab="${t}"]`);await a.waitForTimeout(250);const L=await layout(a);ok(!L.length,`bố cục quản trị (tab ${t})`,L)}
   await a.click('h1');await a.keyboard.press('/');ok(await a.evaluate(()=>document.activeElement.id==='qs'),'phím / mở ô tìm nhanh');
   await a.keyboard.type('VC4000');await a.waitForSelector('#qsL:not(.hide) [role=option]');const n0=await a.locator('#qsL [role=option]').count();await a.keyboard.press('ArrowDown');
   ok(n0>=2&&await a.getAttribute('#qs','aria-activedescendant')==='qso1'&&await a.getAttribute('#qs','aria-expanded')==='true','gõ mã đơn: hiện danh sách, mũi tên xuống chọn kết quả kế tiếp');
   await a.fill('#qs','VC400005');await a.waitForTimeout(150);await a.keyboard.press('Enter');
   ok(await until(a,()=>!document.getElementById('pOrd').classList.contains('hide')&&document.getElementById('oq').value==='VC400005'&&/VC400005/.test(document.getElementById('pOrd').innerText)),'Enter mở tab Đơn hàng đúng đơn');
   await a.click('h1');await a.keyboard.press('/');await a.keyboard.type('nguyen van a');await a.waitForSelector('#qsL:not(.hide) [role=option]');if(SH)await a.locator('header').screenshot({path:SH+'/62-tim-nhanh.png'});
   {const j=await a.evaluate(()=>[...document.querySelectorAll('#qsL [role=option]')].findIndex(li=>/Khách/.test(li.innerText)));for(let i=0;i<j;i++)await a.keyboard.press('ArrowDown');await a.keyboard.press('Enter')}ok(await until(a,ph=>!document.getElementById('pCus').classList.contains('hide')&&document.getElementById('cu_'+ph)?.classList.contains('hl'),A),'tìm tên khách không dấu, bấm kết quả mở đúng dòng khách');
   await a.click('h1');await a.keyboard.press('/');await a.keyboard.type('450.27');await a.waitForSelector('#qsL:not(.hide) [role=option]');await a.keyboard.press('Enter');
   ok(await until(a,()=>!document.getElementById('pDrv').classList.contains('hide')&&document.getElementById('dr_D10')?.classList.contains('hl')),'tìm theo biển số: mở đúng dòng tài xế');
   await a.click('h1');await a.keyboard.press('/');await a.keyboard.type('Minh');await a.keyboard.press('Escape');ok(await a.evaluate(()=>document.getElementById('qs').value===''&&document.getElementById('qsL').classList.contains('hide')),'Esc xoá ô tìm và đóng danh sách');
   await a.click('[data-tab="drv"]');ok(await see(a.locator('#delCard'),/Yêu cầu xoá tài khoản \(1\)[\s\S]*Minh/),'quản trị thấy yêu cầu xoá tài khoản tài xế');
   await a.evaluate(()=>VC.saveOrders([]));await a.click('[data-tab="dash"]');await a.click('[data-tab="drv"]');await a.click('[data-ddel="D1"]');
   const dd=await a.evaluate(()=>{const x=VC.drivers().find(z=>z.id==='D1'),L=JSON.parse(localStorage.getItem('vc_audit')||'[]');return {n:x.n,ph:x.ph,plate:x.plate,lock:x.lock,req:x.delReq,aud:L.some(y=>JSON.stringify(y).includes('Xoá tài khoản tài xế'))}});
   ok(dd.n==='Tài xế đã xoá'&&!dd.ph&&!dd.plate&&dd.lock&&!dd.req&&dd.aud,'quản trị xoá tài khoản tài xế: ẩn tên, SĐT, biển số, khoá, ghi nhật ký',dd);
   await d.close();await a.close();await ctx.close()}
  // Bố cục trang theo dõi đơn và bản tiếng Anh (chữ dài hơn dễ bị cắt)
  {const ctx=await nc(phone),c=await page(ctx,'index.html');await c.evaluate(seed);await c.evaluate(()=>localStorage.setItem(VC.K.set,JSON.stringify({...VC.settings(),lang:'en'})));await c.reload();await c.waitForTimeout(1200);
   ok(await c.evaluate(()=>!!document.querySelector('script[src*="en-c"]')&&/Delivery/.test(document.body.innerText)),'English: app khách tải thêm từ điển riêng en-c.js');
   for(const v of ['vBook','vOrders','vMe']){await c.evaluate(v=>show(v),v);await c.waitForTimeout(300);const L=await layout(c);ok(!L.length,`bố cục app khách bằng tiếng Anh (${v})`,L)}
   const t=await page(ctx,'track.html');const L=await layout(t);ok(!L.length,'bố cục trang theo dõi đơn',L);await ctx.close()}
};
