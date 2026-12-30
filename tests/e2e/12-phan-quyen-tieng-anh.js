// Mục 12. Phân quyền quản trị, đặt đơn hàng loạt, giữ chân khách, sắp xếp điểm giao, tiếng Anh
// Chạy qua tests/e2e.js (ONLY=12 để chạy riêng mục này).
module.exports=async({b,nc,page,phone,ok,see,until,shot,seed,T,U,SH,ERR})=>{
  console.log('12. Phân quyền quản trị, đặt đơn hàng loạt, giữ chân khách, sắp xếp điểm giao, tiếng Anh');
  {const ctx=await nc(phone),c=await page(ctx,'index.html');await c.evaluate(seed);
   // Giữ chân khách: khách vắng 31 ngày nhận mã QUAYLAI, đúng ngày sinh nhận mã SINHNHAT, không gửi lặp
   await c.evaluate(()=>{const U=VC.users(),u=U['0909123456'];u.dob='';localStorage.vc_users=JSON.stringify(U);const O=VC.orders().map(o=>({...o,t:o.t-31*864e5,ts:(o.ts||[]).map(x=>x-31*864e5)}));VC.saveOrders(O)});
   const r1=await c.evaluate(()=>{VC.retainSweep();VC.retainSweep();const u=VC.users()['0909123456'];return {v:u.vouchers.filter(v=>v.code==='QUAYLAI').length,ib:(u.inbox||[]).filter(x=>/QUAYLAI/.test(x.ti||x.t||JSON.stringify(x))).length,amt:(u.vouchers.find(v=>v.code==='QUAYLAI')||{}).v}});
   ok(r1.v===1&&r1.ib===1&&r1.amt===30000,'khách vắng 31 ngày nhận 1 mã QUAYLAI giảm 30.000 đ và 1 thông báo (quét lại không gửi lặp)',r1);
   await c.evaluate(()=>{show('vMe');pg(pgProfile)});await c.waitForSelector('#pfB');
   const today=await c.evaluate(()=>{const d=new Date();return (d.getFullYear()-30)+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')});
   await c.fill('#pfB',today);await c.click('[data-p="save"]');
   ok(await until(c,()=>{const u=VC.users()['0909123456'];return u.dob&&u.vouchers.some(v=>v.code==='SINHNHAT'&&v.v===50000)}),'lưu ngày sinh trong hồ sơ: đúng ngày sinh nhật nhận mã SINHNHAT giảm 50.000 đ');
   const r2=await c.evaluate(()=>{VC.retainSweep();return VC.users()['0909123456'].vouchers.filter(v=>v.code==='SINHNHAT').length});ok(r2===1,'mã sinh nhật chỉ tặng 1 lần mỗi năm',r2);
   // Đặt đơn hàng loạt bằng file CSV (doanh nghiệp đã duyệt)
   await c.evaluate(()=>{const U=VC.users();U['0909123456'].biz={st:'ok',name:'Công ty Mẫu',mst:'0312345678',addr:'12 Lê Lợi',email:'a@b.vn',contact:'A',mem:[]};localStorage.vc_users=JSON.stringify(U);show('vMe');pg(pgBiz)});
   ok(await see(c.locator('#bulk'),/Đặt đơn hàng loạt/),'tài khoản doanh nghiệp có mục Đặt đơn hàng loạt');
   const [dl]=await Promise.all([c.waitForEvent('download'),c.click('#bulkTpl')]);const tpl=require('fs').readFileSync(await dl.path(),'utf8');
   ok(/^\ufeff?Điểm lấy hàng,Điểm giao,Người nhận,SĐT người nhận/.test(tpl)&&tpl.split('\n').length===3,'tải file mẫu CSV có tiêu đề cột và 2 dòng ví dụ',tpl.slice(0,80));
   const csv='Điểm lấy hàng;Điểm giao;Người nhận;SĐT người nhận;Loại xe;Hàng hoá;Thu hộ (đ);Ghi chú\nChợ Bến Thành, Quận 1;Landmark 81, Bình Thạnh;Trần B;0912345678;Xe máy;Tài liệu;;\n"Chợ Bến Thành; Quận 1";Thảo Điền, Thủ Đức;Lê C;0987654321;xe van;Thùng hàng;;"giao giờ ""hành chính"""\nChợ Bến Thành;Quận 7;Phạm D;12345;Máy bay;;;\n';
   await c.setInputFiles('#bulkF',{name:'don.csv',mimeType:'text/csv',buffer:Buffer.from(csv,'utf8')});
   ok(await see(c.locator('#bulkPv'),/2\/3 dòng hợp lệ/),'đọc file (dấu chấm phẩy, ngoặc kép): 2/3 dòng hợp lệ');
   const pv=T(await c.locator('#bulkPv').innerText());ok(/Dòng 4/.test(pv)&&/SĐT người nhận chưa đúng/.test(pv)&&/loại xe chưa đúng/.test(pv),'dòng lỗi ghi rõ lý do: SĐT sai, loại xe sai',pv.slice(0,300));
   const tot=+((pv.match(/Tổng cước ([\d.]+) đ/)||[])[1]||'0').replace(/\./g,'');ok(tot>0,'hiện tổng cước trước khi đặt',{tot});
   if(SH)await c.locator('#bulk').screenshot({path:SH+'/40-dat-hang-loat.png'});
   const n0=await c.evaluate(()=>VC.orders().length);await c.click('#bulkGo');await c.click('#cfY');
   ok(await until(c,n=>VC.orders().length===n+2,n0),'bấm Đặt: tạo 2 đơn một lần');
   const bo=await c.evaluate(()=>VC.orders().filter(o=>o.bulk));ok(bo.length===2&&bo.every(o=>o.pay==='Công nợ doanh nghiệp'&&o.biz==='0909123456'&&o.gp&&o.gp.length===2)&&new Set(bo.map(o=>o.id)).size===2&&bo.some(o=>o.vid==='van'&&o.note==='giao giờ "hành chính"'&&o.from==='Chợ Bến Thành; Quận 1')&&bo.reduce((x,o)=>x+o.total,0)===tot,'các đơn tính vào công nợ doanh nghiệp, mã đơn không trùng, đúng loại xe và ghi chú',bo.map(o=>[o.id,o.vid,o.pay,o.note,o.from]));
   // Sắp xếp điểm giao: đơn 3 điểm, thứ tự khách nhập chưa ngắn nhất
   await c.evaluate(()=>{const now=Date.now(),P={b:[10.7725,106.698],x:[10.85,106.77],y:[10.78,106.70],z:[10.80,106.72]};
     VC.saveOrders([{id:'VC600001',t:now-6e5,uid:'0909123456',sn:'Nguyễn Văn A',sp:'0909123456',from:'Chợ Bến Thành',to:'Điểm X',drops:['Điểm X','Điểm Y','Điểm Z'],rcv:[{n:'X',p:'0911111111'},{n:'Y',p:'0922222222'},{n:'Z',p:'0933333333'}],otp:['1111','2222','3333'],gp:[P.b,P.x,P.y,P.z],
       what:'Tài liệu',vid:'bike',veh:'Xe máy',km:12,lines:[['Cước',60000]],sub:60000,total:60000,pay:'Tiền mặt',cod:100000,codFee:30000,manual:true,s:1,ts:[now-6e5,now-5e5],drv:['Khoa','51K-450.27','0901000010','D10'],dId:'D10',chat:[],pics:[],eta:now+3600e3},...VC.orders()])});
   const ro=await c.evaluate(()=>{const o=VC.orders().find(x=>x.id==='VC600001');return {opt:VC.routeOpt(o),eta:VC.stopEta(o).map(e=>e.k)}});
   ok(ro.opt&&ro.opt.seq.join()==='1,2,0'&&ro.opt.save>1&&ro.eta.join()==='0,1,2','gợi ý thứ tự ngắn nhất Y → Z → X, ngắn hơn thứ tự khách nhập',ro);
   const d=await ctx.newPage();d.on('pageerror',e=>ERR.push('driver.html: '+e.message));await d.goto(U+'driver.html');await d.waitForSelector('#ph');
   for(let i=0;i<3&&!(await d.locator('#demoOtp').count());i++){await d.fill('#ph','0901000010');await d.click('#go');await d.waitForTimeout(500)}await d.fill('#otp',await d.textContent('#demoOtp'));
   await d.waitForSelector('nav [data-t="run"]');await d.click('nav [data-t="run"]');
   ok(await see(d.locator('#rt_VC600001'),/Thứ tự giao \(3 điểm\)/,8000),'tài xế thấy mục Thứ tự giao cho đơn nhiều điểm');
   ok(/Gợi ý thứ tự ngắn hơn/.test(await d.locator('#rt_VC600001').innerText()),'tài xế thấy gợi ý thứ tự ngắn hơn');
   const href0=await d.getAttribute('#rl_VC600001','href');ok(/origin=/.test(href0)&&/waypoints=/.test(href0)&&/destination=%C4%90i%E1%BB%83m%20Z/.test(href0),'Chỉ đường cả tuyến: từ điểm lấy qua các điểm giao theo thứ tự',href0);
   if(SH)await d.locator('#rt_VC600001').screenshot({path:SH+'/41-thu-tu-giao.png'});
   await d.click('[data-ropt="VC600001"]');ok(await until(d,()=>(VC.orders().find(o=>o.id==='VC600001').seq||[]).join()==='1,2,0'),'bấm Dùng thứ tự này: lưu thứ tự mới');
   ok(/Đang là thứ tự ngắn nhất/.test(await d.locator('#rt_VC600001').innerText()),'sau khi đổi: báo đang là thứ tự ngắn nhất');
   ok(/destination=%C4%90i%E1%BB%83m%20X/.test(await d.getAttribute('#rl_VC600001','href')),'link chỉ đường đổi theo thứ tự mới (điểm cuối là X)');
   await d.locator('[data-mv="VC600001"][data-k="2"][data-d="-1"]').click();ok(await until(d,()=>VC.orders().find(o=>o.id==='VC600001').seq.join()==='2,1,0'),'tài xế tự đưa điểm Z lên trước');
   ok(await d.locator('[data-mv="VC600001"][data-k="2"][data-d="-1"]').isDisabled(),'điểm đầu tiên không đưa lên được nữa');
   await c.evaluate(()=>track('VC600001','vOrders'));const ob=T(await c.locator('#otpBox').innerText());
   ok(/Tài xế đã sắp xếp thứ tự giao/.test(ob)&&ob.indexOf('Điểm Z')<ob.indexOf('Điểm Y')&&ob.indexOf('Điểm Y')<ob.indexOf('Điểm X')&&!/Dự kiến khoảng/.test(ob),'khách thấy thứ tự giao mới, chưa lấy hàng nên chưa có giờ',ob.slice(0,300));
   {const u=await c.evaluate(()=>{const o=structuredClone(VC.orders().find(o=>o.id==='VC600001'));VC.updOrder(o.id,x=>{x.manual=true;x.s=2;x.ts=[x.t,x.t,Date.now()]});track(o.id,'vOrders');const s=document.getElementById('otpBox').innerText;VC.updOrder(o.id,x=>{x.manual=o.manual;x.s=o.s;x.ts=o.ts});track(o.id,'vOrders');return s});ok((u.match(/Dự kiến khoảng \d\d:\d\d/g)||[]).length===3,'lấy hàng rồi: có giờ dự kiến từng điểm',u.slice(0,300))}
   ok(await c.evaluate(()=>{const b=document.querySelector('#otpBox');return document.querySelector('#vTrack').firstElementChild===b&&!b.classList.contains('hide')&&/Mã nhận hàng/.test(b.textContent)}),'mã nhận hàng nằm trên cùng trang theo dõi đơn');
   const tp=await ctx.newPage();await tp.goto(U+'track.html?id=VC600001&d=0');ok(await see(tp.locator('#stopPos'),/Bạn là điểm giao thứ 3\/3 \(còn 2 điểm trước bạn\)$/),'người nhận X thấy mình là điểm giao thứ 3/3, chưa lấy hàng nên chưa có giờ');
   await tp.close();await d.close();
   // Phân quyền quản trị
   const a=await ctx.newPage();await a.setViewportSize({width:1280,height:900});a.on('pageerror',e=>ERR.push('admin.html: '+e.message));a.on('dialog',x=>x.accept(x.defaultValue()));
   await a.goto(U+'admin.html');await a.waitForSelector('#pw');
   await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForSelector('#tabs:not(.hide)');
   ok(/Chủ tài khoản/.test(await a.locator('#whoAmI').innerText()),'chủ tài khoản đăng nhập: góc trên ghi Chủ tài khoản');
   await a.click('[data-tab="rep"]');ok(await see(a.locator('#retc'),/Giữ chân khách \(30 ngày\)/),'báo cáo có mục Giữ chân khách');
   const rc=T(await a.locator('#retc').innerText());ok(/Mã QUAYLAI 1 0 0%/.test(rc)&&/Mã SINHNHAT 1 0 0%/.test(rc),'báo cáo đếm 1 mã QUAYLAI và 1 mã SINHNHAT đã gửi',rc.slice(0,300));
   await a.click('[data-tab="sec"]');await a.waitForSelector('#stGo');
   await a.fill('#stN','Lan');await a.fill('#stU','x');await a.fill('#stP','matkhau9');await a.click('#stGo');ok(/Tên đăng nhập 3–20 ký tự/.test(await a.locator('#stE').innerText()),'tên đăng nhập sai quy tắc bị báo lỗi');
   await a.fill('#stU','lan.kt');await a.selectOption('#stR','kt');await a.click('#stGo');ok(await until(a,()=>(JSON.parse(localStorage.vc_admin).staff||[]).length===1),'thêm nhân viên Lan, vai trò Kế toán');
   if(SH)await a.locator('#staff').screenshot({path:SH+'/42-nhan-vien.png'});
   await a.click('#logout');await a.waitForSelector('#pu');ok(true,'có nhân viên: màn đăng nhập hỏi tên đăng nhập nhân viên');
   await a.fill('#pu','lan.kt');await a.fill('#pw','sai12345');await a.click('#pgo');ok(await see(a.locator('#pe'),/Tên đăng nhập hoặc mật khẩu chưa đúng/),'nhân viên nhập sai mật khẩu bị từ chối');
   await a.fill('#pw','matkhau9');await a.click('#pgo');await a.waitForSelector('#tabs:not(.hide)');
   const tabs=await a.evaluate(()=>[...document.querySelectorAll('#tabs [data-tab]')].filter(b=>!b.classList.contains('hide')).map(b=>b.dataset.tab).join());
   ok(tabs==='dash,drv,cus,quan,rep,log','Kế toán chỉ thấy tab Tổng quan, Tài xế, Khách, Quán ăn, Báo cáo, Nhật ký',tabs);
   ok(/Lan · Kế toán/.test(await a.locator('#whoAmI').innerText()),'góc trên ghi tên và vai trò nhân viên');
   await a.evaluate(()=>show('price'));ok(await a.evaluate(()=>document.querySelector('#tabs button.on')?.dataset.tab==='dash'&&!document.querySelector('#tabs [data-tab="price"]:not(.hide)')),'Kế toán không mở được Bảng giá (chuyển về Tổng quan)');
   await a.click('[data-tab="drv"]');await a.locator('[data-lock="D5"]').first().click();await until(a,()=>VC.drivers().find(d=>d.id==='D5').lock);
   const lg=await a.evaluate(()=>VC.auditLog().slice(0,5).map(r=>[r.k,r.who]));ok(lg.some(r=>r[0]==='Khoá tài xế'&&r[1]==='Lan (Kế toán)')&&lg.some(r=>r[0]==='Nhân viên đăng nhập'),'nhật ký ghi đúng người làm: Lan (Kế toán)',lg);
   await a.click('#logout');await a.waitForSelector('#pw');await a.fill('#pw','matkhau1');await a.click('#pgo');await a.waitForSelector('#tabs:not(.hide)');
   await a.click('[data-tab="sec"]');await a.waitForSelector('[data-stoff]');await a.click('[data-stoff]');ok(await until(a,()=>JSON.parse(localStorage.vc_admin).staff[0].off),'chủ tài khoản khoá nhân viên');
   await a.click('#logout');await a.waitForSelector('#pu');await a.fill('#pu','lan.kt');await a.fill('#pw','matkhau9');await a.click('#pgo');ok(await see(a.locator('#pe'),/đang bị khoá/),'nhân viên bị khoá không đăng nhập được');
   await a.close();await ctx.close()}
  // Tiếng Anh: mọi màn hình chính không còn chữ tiếng Việt (trừ dữ liệu của khách như địa chỉ, tên, và tên ngôn ngữ "Tiếng Việt")
  {const {seedEn,scanPage,SCREENS}=require('../en-scan.js');const ctx=await nc(phone),c=await page(ctx,'index.html');await c.evaluate(seedEn);await c.reload();await c.waitForTimeout(1000);const left={},miss=[];c.setDefaultTimeout(5000);
   for(const [n,f] of SCREENS){await f(c).catch(e=>miss.push(n+': '+String(e.message).split('\n')[0].slice(0,80)));await c.waitForTimeout(350);for(const s of await scanPage(c))if(s!=='Tiếng Việt')(left[s]=left[s]||[]).push(n);
     if(n==='Giá giao hàng')await shot(c,'43-tieng-anh-dat-don');if(n==='pgSettings')await shot(c,'44-tieng-anh-cai-dat');if(!/Hướng dẫn [123]/.test(n))await c.evaluate(()=>document.getElementById('tour')?.remove())}
   c.setDefaultTimeout(30000);ok(miss.length===0,`tiếng Anh: đi được cả ${SCREENS.length} màn hình của bộ quét (màn nào không tới được là bỏ sót)`,miss);
   ok(await c.evaluate(()=>document.documentElement.lang)==='en','chọn English: trang đặt lang="en"');
   const t=await ctx.newPage();await t.goto(U+'track.html?id=VC500001&d=1');await t.waitForTimeout(1200);for(const s of await scanPage(t))(left[s]=left[s]||[]).push('track');await shot(t,'45-tieng-anh-theo-doi');
   ok(Object.keys(left).length===0,'tiếng Anh: app khách (đặt đơn, đơn hàng, tài khoản, 14 trang con, hướng dẫn), trang theo dõi không còn chữ tiếng Việt',left);
   ok(/You are stop 2\/2/.test(await t.locator('#stopPos').innerText()),'trang theo dõi tiếng Anh: vị trí điểm giao');
   const nf=await c.evaluate(()=>[VCEN.t('−1.250.000 đ'),VCEN.t('Cước xe máy (4,9 km)'),VCEN.t('Còn 89 điểm nữa lên hạng Bạc')]);ok(nf[0]==='−1,250,000 ₫'&&nf[1]==='Motorbike fare (4.9 km)'&&nf[2]==='89 more points to reach Silver','đổi số sang cách viết tiếng Anh, dịch theo mẫu',nf);
   const vi=await ctx.newPage();await vi.goto(U+'track.html?id=VC500001&d=1&lang=vi');await vi.waitForTimeout(800);ok(/Mã nhận hàng của bạn/.test(await vi.locator('body').innerText()),'link có lang=vi vẫn hiện tiếng Việt');
   await ctx.close()}

};
