// Mục 19. Ảnh lưu riêng (IndexedDB), danh sách dài ở trang quản trị, dán thông tin người nhận, ghi chú cho tài xế, chế độ lái xe, cảnh báo bất thường
// Chạy qua tests/e2e.js (ONLY=19 để chạy riêng mục này).
module.exports=async({b,nc,page,phone,ok,see,until,shot,seed,T,U,SH,ERR})=>{
  console.log('19. Ảnh lưu riêng, danh sách dài, dán người nhận, chế độ lái xe, cảnh báo bất thường');
  const {layout}=require('../layout.js');
  const now=Date.now(),M=6e4,D1=['Minh','59-X1 234.56','0901000001','D1'];
  const mk=(id,t,x)=>({id,t,uid:'0909123456',sn:'Nguyễn Văn A',sp:'0909123456',from:'12 Lê Lợi, Quận 1',to:'5 Trần Phú, Quận 5',drops:['5 Trần Phú, Quận 5'],rcv:[{n:'Trần B',p:'0912345678'}],otp:['1234'],what:'Tài liệu',vid:'bike',veh:'Xe máy',km:5,total:40000,sub:40000,lines:[['Cước',40000]],pay:'Tiền mặt',manual:true,s:0,...x});
  const admin=async(ctx,w=1280)=>{const a=await ctx.newPage();await a.setViewportSize({width:w,height:900});a.on('pageerror',e=>ERR.push('admin.html: '+e.message));
    await a.goto(U+'admin.html');await a.waitForSelector('#pw');await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForSelector('#tabs:not(.hide)');return a};
  const driver=async(ctx,w=390)=>{const d=await ctx.newPage();d.on('pageerror',e=>ERR.push('driver.html: '+e.message));await d.setViewportSize({width:w,height:800});await d.goto(U+'driver.html');await d.waitForSelector('#ph');
    for(let i=0;i<3&&!(await d.locator('#demoOtp').count());i++){await d.fill('#ph','0901000001');await d.click('#go');await d.waitForTimeout(500)}await d.fill('#otp',await d.textContent('#demoOtp'));await d.waitForSelector('nav [data-t="run"]');return d};

  // --- Dán thông tin người nhận, ghi chú nhanh cho tài xế
  {const ctx=await nc(phone),c=await page(ctx,'index.html');
   await c.evaluate(()=>{localStorage.vc_settings=JSON.stringify({sim:false})});await c.reload();await c.waitForTimeout(1500);
   await c.click('[data-paste="0"]');await c.waitForSelector('#pasteT');
   await c.fill('#pasteT','Người nhận: Trần Thị B\nSĐT: 0987.654.321\nĐịa chỉ: 12/3 Lê Văn Sỹ, P.13, Q.3, TP.HCM');
   ok(await see(c.locator('#pasteP'),/Trần Thị B[\s\S]*0987[\s\S]*12\/3 Lê Văn Sỹ, Phường 13, Quận 3/),'dán tin nhắn: xem trước tên, số điện thoại, địa chỉ đã tách',await c.locator('#pasteP').innerText());
   await c.waitForTimeout(500);if(SH)await c.screenshot({path:SH+'/72-dan-nguoi-nhan.png'});
   await c.click('#pasteGo');await c.waitForTimeout(400);
   const f=await c.evaluate(()=>({n:document.getElementById('rn0').value,p:document.getElementById('rp0').value,to:document.getElementById('to').value}));
   ok(f.n==='Trần Thị B'&&f.p.replace(/\D/g,'')==='0987654321'&&f.to==='12/3 Lê Văn Sỹ, Phường 13, Quận 3, TP.HCM','bấm Điền: tự điền tên, số điện thoại người nhận và địa chỉ giao',f);
   ok(await see(c.locator('.toast'),/Đã điền tên, số điện thoại, địa chỉ/),'báo đã điền, nhắc xem lại');
   await c.click('[data-qn="0"][data-t="Gọi trước khi đến"]');await c.click('[data-qn="0"][data-t="Hàng dễ vỡ"]');await c.waitForTimeout(200);
   const nt=await c.evaluate(()=>({v:document.getElementById('rnote0').value,p:document.querySelector('[data-qn="0"][data-t="Hàng dễ vỡ"]').getAttribute('aria-pressed')}));
   ok(nt.v==='Gọi trước khi đến · Hàng dễ vỡ'&&nt.p==='true','chạm ghi chú nhanh: thêm vào ô Ghi chú cho tài xế',nt);
   await c.click('[data-qn="0"][data-t="Gọi trước khi đến"]');await c.waitForTimeout(150);
   ok(await c.evaluate(()=>document.getElementById('rnote0').value)==='Hàng dễ vỡ','chạm lần nữa: bỏ ghi chú đó');
   {const L=await layout(c);ok(!L.length,'bố cục ô người nhận có nút Dán và ghi chú',L)}
   if(SH)await c.locator('#rbox0').screenshot({path:SH+'/73-ghi-chu-tai-xe.png'});
   await c.click('#go');await c.waitForTimeout(400);
   await c.fill('#lgPh','0909123456');await c.click('#lgGo');await c.waitForTimeout(300);await c.fill('#otpIn',await c.locator('#demoOtp').textContent());await c.waitForTimeout(300);
   if(await c.locator('#suN').count()){await c.fill('#suN','Nguyễn Văn A');await c.click('#suGo')}await c.waitForTimeout(1200);
   const o=await c.evaluate(()=>VC.orders()[0]);
   ok(o&&o.rcv[0].n==='Trần Thị B'&&o.rcv[0].note==='Hàng dễ vỡ'&&/Lê Văn Sỹ/.test(o.to),'đơn đặt xong giữ người nhận và ghi chú cho tài xế',o&&{rcv:o.rcv,to:o.to});

   // --- Ghi chú hiện ở thẻ chuyến của tài xế; chế độ lái xe
   await c.evaluate(([o,M])=>{const D1=['Minh','59-X1 234.56','0901000001','D1'];VC.updOrder(o.id,x=>{x.dId='D1';x.drv=D1;x.s=1;x.ts=[Date.now()-2*M,Date.now()-M];x.otp=['1234']})},[o,M]);
   const d=await driver(ctx);await d.click('nav [data-t="run"]');await d.waitForSelector('#tr_'+o.id);
   ok(await see(d.locator('#tr_'+o.id),/📝 Hàng dễ vỡ/),'thẻ chuyến của tài xế hiện ghi chú của khách');
   await d.click('#driveB');await d.waitForSelector('#drive:not(.hide) #dvT');
   const dv=T(await d.locator('#drive').innerText());
   ok(/Chế độ lái xe/.test(dv)&&/Đến lấy hàng/.test(dv)&&dv.includes(o.from)&&/Đã lấy hàng/.test(dv),'chế độ lái xe: việc tiếp theo, địa chỉ, nút to',[dv.slice(0,200),o.from]);
   ok(await until(d,()=>/Đến lấy hàng/.test(window.__spoke||'')),'đọc to việc tiếp theo bằng giọng nói');
   ok(await d.evaluate(()=>{const e=document.getElementById('drive'),r=e.getBoundingClientRect();return e.getAttribute('role')==='dialog'&&r.width>=innerWidth-1&&r.height>=innerHeight-1}),'chế độ lái xe phủ toàn màn hình, là hộp thoại');
   ok(await d.evaluate(()=>[...document.querySelectorAll('#drive .dvb')].every(b=>b.getBoundingClientRect().height>=56)),'nút chính cao ít nhất 56 px, dễ bấm khi đang lái');
   {const L=await layout(d);ok(!L.length,'bố cục chế độ lái xe màn 390px',L)}
   if(SH)await d.screenshot({path:SH+'/74-che-do-lai-xe.png'});
   const stg=()=>c.evaluate(id=>VC.stage(VC.orders().find(x=>x.id===id)),o.id);
   await d.click('[data-dv="step"]');ok(await until(d,id=>VC.stage(VC.orders().find(x=>x.id===id))===2,o.id)&&await see(d.locator('#dvT'),/Bắt đầu giao/),'bấm nút to: đã lấy hàng, chuyển sang bước Bắt đầu giao');
   await d.click('[data-dv="step"]');ok(await see(d.locator('#drive'),/Giao hàng[\s\S]*Trần Thị B[\s\S]*Hàng dễ vỡ/),'bước giao: tên người nhận, ghi chú, ô nhập mã');
   ok(await until(d,()=>/Ghi chú: Hàng dễ vỡ/.test(window.__spoke||'')),'đọc to cả ghi chú của khách');
   await d.fill('#dvCode','0000');await d.click('[data-dv="code"]');ok(await see(d.locator('#dvErr'),/Mã chưa đúng/),'sai mã: báo hỏi lại người nhận');
   await d.fill('#dvCode','1234');await d.press('#dvCode','Enter');
   ok(await until(d,id=>(VC.orders().find(x=>x.id===id).okd||[])[0],o.id)&&await see(d.locator('#dvT'),/Hoàn tất đơn/),'đúng mã: điểm giao xong, việc tiếp theo là Hoàn tất đơn');
   await d.click('[data-dv="step"]');ok(await stg()===4||await until(c,id=>VC.stage(VC.orders().find(x=>x.id===id))===4,o.id),'hoàn tất đơn từ chế độ lái xe');
   ok(await see(d.locator('#dvT'),/Không còn chuyến đang chạy/),'hết chuyến: báo không còn chuyến đang chạy');
   await d.click('[data-dv="voice"]');ok(await d.evaluate(()=>VC.settings().drvVoice===false&&document.querySelector('[data-dv="voice"]').getAttribute('aria-pressed')==='false'),'tắt đọc to, lưu trong cài đặt');
   await d.keyboard.press('Escape');ok(await until(d,()=>document.getElementById('drive').classList.contains('hide')&&document.body.style.overflow===''),'phím Esc thoát chế độ lái xe');
   await ctx.close()}

  // --- Ảnh lưu riêng trong IndexedDB
  {const ctx=await nc(phone),c=await page(ctx,'index.html');await c.evaluate(seed);await c.reload();await c.waitForTimeout(800);
   const r=await c.evaluate(async()=>{const cv=document.createElement('canvas');cv.width=cv.height=160;const g=cv.getContext('2d');for(let i=0;i<400;i++){g.fillStyle=`hsl(${i*37%360},70%,50%)`;g.fillRect(i*13%160,i*7%160,9,9)}
     const big=cv.toDataURL('image/png');VC.updOrder('VC400001',o=>{o.pics=[big]});const raw=localStorage.vc_orders,o=VC.orders().find(x=>x.id==='VC400001');
     await new Promise(r=>setTimeout(r,300));const img=new Image();img.src=o.pics[0];document.body.append(img);await new Promise(r=>setTimeout(r,300));
     return {len:big.length,inRaw:raw.includes(big.slice(0,200)),ref:VC.media.isRef(o.pics[0]),img:img.getAttribute('src')===big,load:(await VC.media.load(o.pics[0]))===big,big}});
   ok(r.len>1500&&!r.inRaw&&r.ref,'ảnh lớn không nằm trong localStorage, dữ liệu đơn chỉ giữ mã ảnh',{len:r.len,inRaw:r.inRaw,ref:r.ref});
   ok(r.img&&r.load,'thẻ ảnh tự hiện ảnh thật từ IndexedDB');
   const d=await page(ctx,'track.html?id=VC400001');
   ok(await d.evaluate(async big=>{const o=VC.orders().find(x=>x.id==='VC400001');return (await VC.media.load(o.pics[0]))===big},r.big),'trang khác (cùng trình duyệt) đọc được ảnh đã lưu');
   const g=await c.evaluate(async()=>{const cv=document.createElement('canvas');cv.width=cv.height=120;const x=cv.getContext('2d');for(let i=0;i<300;i++){x.fillStyle=`hsl(${i*53%360},60%,40%)`;x.fillRect(i*11%120,i*5%120,7,7)}
     const ref=VC.media.put(cv.toDataURL('image/png'));await new Promise(r=>setTimeout(r,200));const s0=await VC.media.stats(),n=await VC.media.gc(),s1=await VC.media.stats();
     const o=VC.orders().find(x=>x.id==='VC400001');return {s0:s0.n,n,s1:s1.n,keep:!!(await VC.media.load(o.pics[0])),gone:!(await VC.media.load(ref))}});
   ok(g.s0===2&&g.n===1&&g.s1===1&&g.keep&&g.gone,'dọn ảnh: xoá ảnh không đơn nào dùng, giữ ảnh của đơn',g);
   await ctx.close()}

  // --- Sao lưu kèm ảnh, danh sách dài, cảnh báo bất thường ở trang quản trị
  {const ctx=await nc(phone),a=await admin(ctx);
   await a.evaluate(([now,M])=>{const D1=['Minh','59-X1 234.56','0901000001','D1'],mk=(id,t,x)=>({id,t,uid:'0909123456',sn:'Nguyễn Văn A',sp:'0909123456',from:'12 Lê Lợi, Quận 1',to:'5 Trần Phú, Quận 5',drops:['5 Trần Phú, Quận 5'],rcv:[{n:'Trần B',p:'0912345678'}],what:'Tài liệu',vid:'bike',veh:'Xe máy',km:5,total:40000,sub:40000,lines:[['Cước',40000]],pay:'Tiền mặt',manual:true,s:0,...x});
     const done=(id,t,del)=>mk(id,t,{s:4,dId:'D1',drv:D1,ts:[t,t+2*M,t+5*M,t+6*M,t+del*M]}),L=[];
     for(let i=1;i<=120;i++)L.push(done('VC97'+String(i).padStart(4,'0'),now-(i+30)*36e5,30));         // 5 ngày trước: 30 phút
     for(let i=1;i<=4;i++)L.push(done('VC9680'+i,now-i*36e5,75));                                      // 24 giờ qua: 75 phút
     for(let i=1;i<=4;i++)L.push(mk('VC9690'+i,now-i*36e5,{cancel:{t:now,by:'Khách',why:'Đổi ý'}}));
     L.push(mk('VC969999',now-25*M));
     const cv=document.createElement('canvas');cv.width=cv.height=120;const g=cv.getContext('2d');for(let i=0;i<300;i++){g.fillStyle=`hsl(${i*41%360},60%,45%)`;g.fillRect(i*11%120,i*7%120,8,8)}
     L[0].pics=[cv.toDataURL('image/png')];window.__big=L[0].pics[0];
     VC.saveOrders(L);const DR=VC.drivers(),d=DR.find(x=>x.id==='D1');d.miss=[1,2,3,4].map(i=>({t:now-i*36e5}));d.drops=[{t:now-36e5},{t:now-2*36e5}];VC.saveDrivers(DR)},[now,M]);
   // Danh sách đơn: 50 đơn đầu, bấm Xem thêm
   await a.click('[data-tab="ord"]');await a.waitForTimeout(300);
   ok(await see(a.locator('#pOrd'),/Đang hiện 50 \/ 129 đơn/),'tab Đơn hàng: 129 đơn chỉ vẽ 50 đơn đầu, có dòng Đang hiện 50 / 129');
   await a.click('[data-omore]');ok(await see(a.locator('#pOrd'),/Đang hiện 100 \/ 129 đơn/),'bấm Xem thêm 50 đơn');
   await a.click('[data-omore]');ok(await until(a,()=>!document.querySelector('[data-omore]')),'đủ đơn thì hết nút Xem thêm');
   // Cảnh báo bất thường trên Tổng quan
   await a.click('[data-tab="dash"]');await a.waitForSelector('#anomCard');const ac=T(await a.locator('#anomCard').innerText());
   ok(/Quận 1 giao chậm hơn thường lệ 150%/.test(ac)&&/Đơn huỷ tăng: 44%/.test(ac)&&/Minh bỏ qua hoặc trả 6 đơn/.test(ac)&&/1 đơn chờ tài xế quá 10 phút/.test(ac),'Tổng quan: thẻ Bất thường (khu vực chậm, huỷ tăng, tài xế bỏ đơn, đơn chờ lâu)',ac.slice(0,500));
   {const L=await layout(a);ok(!L.length,'bố cục thẻ Bất thường',L)}
   if(SH)await a.locator('#anomCard').screenshot({path:SH+'/75-bat-thuong.png'});
   await a.click('#anomCard [data-go="wait"]');ok(await until(a,()=>!document.getElementById('pOrd').classList.contains('hide')&&/VC969999/.test(document.getElementById('pOrd').innerText)&&!/VC968001/.test(document.getElementById('pOrd').innerText)),'nút Xem đơn chờ: mở tab Đơn hàng lọc đơn chờ tài xế');
   await a.click('[data-tab="dash"]');await a.click('#anomCard [data-go="rep"]');ok(await until(a,()=>!document.getElementById('pRep').classList.contains('hide')&&!!document.getElementById('opsCard')),'nút Xem báo cáo: mở báo cáo vận hành');
   // Thông báo: mỗi cảnh báo một lần mỗi ngày, tóm tắt hôm qua buổi sáng
   await a.evaluate(()=>{localStorage.removeItem('vc_anom_seen');localStorage.removeItem('vc_sum_day')});
   await until(a,()=>JSON.parse(localStorage.vc_adm_inbox||'[]').filter(x=>/^⚠️/.test(x.ti)).length>=4);await a.waitForTimeout(2500);
   const nb=await a.evaluate(()=>{const L=JSON.parse(localStorage.vc_adm_inbox||'[]');return {anom:L.filter(x=>/^⚠️/.test(x.ti)).map(x=>x.ti+'|'+x.go),sum:L.find(x=>/Tóm tắt hôm qua/.test(x.ti)),h:new Date().getHours()}});
   ok(nb.anom.length===5&&nb.anom.some(x=>/đi cùng nhau/.test(x))&&nb.anom.some(x=>/\|wait$/.test(x)),'chuông thông báo: 5 cảnh báo, mỗi việc một lần',nb);
   ok(nb.h<7?!nb.sum:!!(nb.sum&&/Hôm qua: \d+ đơn/.test(nb.sum.b)&&nb.sum.go==='rep'),'sau 7 giờ sáng: thông báo tóm tắt hôm qua (một lần mỗi ngày)',nb.sum);
   // Ngưỡng trong Bảng giá
   await a.click('[data-tab="price"]');ok(await see(a.locator('#pPrice'),/Cảnh báo bất thường[\s\S]*Khu vực giao chậm hơn thường lệ/),'Bảng giá có mục Cảnh báo bất thường để đổi ngưỡng');
   // Sao lưu có cả ảnh; khôi phục trên máy khác đọc được ảnh
   await a.click('[data-tab="bak"]');ok(await see(a.locator('#mediaUse'),/Ảnh lưu riêng \(IndexedDB[^)]*\): 1 ảnh/),'tab Sao lưu: số ảnh lưu riêng trong IndexedDB');
   const [dl]=await Promise.all([a.waitForEvent('download'),a.click('#bkDl')]);const j=JSON.parse(require('fs').readFileSync(await dl.path(),'utf8'));const big=await a.evaluate(()=>window.__big);
   ok(j.media&&Object.values(j.media).includes(big),'file sao lưu kèm ảnh (ảnh lưu riêng không bị mất khi chuyển máy)',j.media&&Object.keys(j.media));
   const ctx2=await nc(phone),c2=await page(ctx2,'index.html');
   const back=await c2.evaluate(async j=>{await VC.media.restore(j.media);for(const [k,v] of Object.entries(j.data||{}))localStorage.setItem(k,v);const o=VC.orders().find(x=>x.pics&&x.pics.length);return o&&await VC.media.load(o.pics[0])},j);
   ok(back===big,'khôi phục trên trình duyệt khác: ảnh của đơn hiện lại đúng');
   await ctx2.close();await ctx.close()}
};
