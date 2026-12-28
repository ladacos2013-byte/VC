// Mục 27. Tài xế nhận chuyến về nhà: đặt điểm về (nhà), bật "Đang về nhà" thì cuốc trả khách gần nhà hoặc cùng đường lên đầu, hoặc chỉ hiện cuốc đó.
// Chạy qua tests/e2e.js (ONLY=27 để chạy riêng mục này).
module.exports=async({nc,page,phone,ok,until,see,T,U})=>{
  console.log('27. Nhận chuyến về nhà');
  const ctx=await nc(phone),d=await page(ctx,'driver.html');
  await ctx.grantPermissions(['geolocation']);await ctx.setGeolocation({latitude:10.803,longitude:106.735}); // đứng ở nhà (Thảo Điền) lúc đặt điểm về
  await d.evaluate(()=>{localStorage.vc_settings=JSON.stringify({sim:false});const now=Date.now();
    const mk=(id,to,gb)=>({id,t:now,uid:'0909123456',sn:'A',sp:'0909123456',rn:'B',rp:'0912345678',from:'Chợ Bến Thành, Quận 1',to,drops:[to],vid:'bike',veh:'Xe máy',km:5,lines:[['Cước',40000]],sub:40000,total:40000,disc:0,pay:'Tiền mặt',what:'Tài liệu',s:0,ts:[now],manual:true,gp:[[10.7725,106.698],gb],drv:null});
    localStorage.vc_orders=JSON.stringify([mk('VN1','Phú Mỹ Hưng, Quận 7',[10.729,106.719]),mk('VN2','Landmark 81, Bình Thạnh',[10.795,106.7218]),mk('VN3','Thảo Điền, Thủ Đức',[10.803,106.735])])});
  await d.reload();
  await d.fill('#ph','0901000001');await d.click('#go');await d.waitForTimeout(300);await d.fill('#otp',await d.textContent('#demoOtp'));await d.waitForTimeout(1200);
  const ids=()=>d.evaluate(()=>[...document.querySelectorAll('.job [data-take]')].map(b=>b.dataset.take));
  ok((await ids()).join()==='VN1,VN2,VN3'&&await d.locator('#homeBar').count()===0,'chưa đặt điểm về: thứ tự cuốc như cũ',await ids());
  await d.click('[data-t="me"]');
  ok(await see(d.locator('#homeCard'),/Nhận chuyến về nhà/)&&await d.locator('#homeOn').count()===0,'tab Tôi có thẻ "Nhận chuyến về nhà", chưa có điểm về thì chưa bật được');
  await d.click('#homeSet');await d.fill('#homeN','Nhà ở Thảo Điền');await d.click('#homeGps');
  ok(await see(d.locator('#homeT'),/Đã chọn 10\.8030, 106\.7350/),'lấy chỗ đang đứng làm điểm về');
  await d.click('#homeSave');
  ok(await until(d,()=>{const x=VC.drivers().find(y=>y.id==='D1').home;return x&&x.pts.length===1&&x.pts[0].n==='Nhà ở Thảo Điền'&&x.pts[0].p[0]===10.803&&!x.on}),'lưu điểm về vào hồ sơ tài xế, chưa bật');
  ok(await see(d.locator('#homeLeft'),/Hôm nay còn 2\/2 lần bật/),'thấy số lần bật còn lại trong ngày (quản trị đặt, mặc định 2)');
  await d.click('#homeOn');await d.click('[data-t="new"]');
  ok(await see(d.locator('#homeBar'),/Đang về nhà: Nhà ở Thảo Điền/),'bật "Đang về nhà": tab Cuốc mới báo đang về nhà');
  ok((await ids()).join()==='VN3,VN2,VN1','cuốc trả khách gần nhà lên đầu (gần nhất trước), cuốc khác hướng xuống cuối',await ids());
  ok(await see(d.locator('.job').first(),/Trả khách gần nhà · còn 0 km/)&&!/🏠/.test(await d.locator('.job').last().innerText()),'cuốc hợp đường có nhãn 🏠 và quãng còn lại tới nhà');
  await d.click('[data-t="me"]');await d.check('#homeOnly');await d.click('[data-t="new"]');
  ok((await ids()).join()==='VN3,VN2'&&await see(d.locator('#homeBar'),/Đang ẩn 1 cuốc khác hướng/),'chỉ hiện cuốc về nhà: ẩn cuốc đi Quận 7',await ids());
  await d.click('[data-t="me"]');await d.selectOption('#homeR','3');await d.click('[data-t="new"]');
  ok((await ids()).join()==='VN3,VN2','bán kính 3 km: cuốc Landmark (cách nhà 2,3 km) vẫn hiện',await ids());
  await d.click('[data-t="me"]');await d.selectOption('#homeR','3');await d.uncheck('#homeOnly');await d.click('[data-t="new"]');
  // Cùng đường: GPS đang ở Bến Thành, nhà xa ở phía Thủ Đức (cách hơn 3 km); cuốc trả khách giữa đường thì hợp, cuốc đi Quận 7 thì không
  await ctx.setGeolocation({latitude:10.7725,longitude:106.698});
  const m=await until(d,()=>{const x=VC.drivers().find(y=>y.id==='D1'),h={...x,home:{n:'Nhà',p:[10.85,106.77],on:true,r:3}},o=g=>({gp:[[10.7725,106.698],g],drops:['x']});
    const a=VC.home.match(h,o([10.82,106.74]),[]);return a&&!a.near&&!VC.home.match(h,o([10.729,106.719]),[])},null,8000);
  ok(m,'cuốc trả khách trên đường về nhà (theo vị trí GPS) được tính là cùng đường; cuốc ngược hướng thì không');
  // Cuốc mới hợp đường khi đang về nhà: thông báo riêng "🏠 Có cuốc về nhà", chuông riêng
  await d.evaluate(()=>{const L=VC.orders(),o=L.find(x=>x.id==='VN2');L.unshift({...o,id:'VN4',t:Date.now(),ts:[Date.now()]});VC.saveOrders(L)});
  ok(await until(d,()=>/🏠 Có cuốc về nhà \+/.test((document.querySelector('.nbn')||{}).textContent||'')&&VC.ring.kind==='home',null,8000),'cuốc mới cùng đường về nhà: thông báo "🏠 Có cuốc về nhà" và chuông riêng',await d.evaluate(()=>[(document.querySelector('.nbn')||{}).textContent,VC.ring.kind]));
  const e0=await d.evaluate(()=>{VC.EX.veNha.giamPhanTram=10;const o=VC.orders().find(x=>x.id==='VN4');return [o.total,VC.earn(o),o.pay]});
  await d.click('.nbn [data-na="take"]');
  ok(await until(d,()=>{const o=VC.orders().find(x=>x.id==='VN4');return o.dId==='D1'&&o.hm!=null}),'nhận cuốc về nhà: đơn ghi lại để báo cáo chạy xe không');
  {const o=await d.evaluate(()=>{const o=VC.orders().find(x=>x.id==='VN4');return {t:o.total,off:o.hmOff,e:VC.earn(o),l:(o.lines||[]).some(l=>/thuận đường/.test(l[0]))}});
   ok(o.off===4000&&o.t===e0[0]-4000&&o.l,'giảm cuốc thuận đường 10%: khách trả ít hơn, hoá đơn ghi dòng giảm',[e0,o]);
   ok(o.e===e0[1],'NVC chịu phần giảm (mặc định): thu nhập tài xế không đổi',[e0,o]);
   const tx=await d.evaluate(()=>{VC.EX.veNha.taiXeChiuPhanTram=50;const o={id:'Z',pay:'Tiền mặt',total:100000,lines:[]},e1=VC.earn(o);VC.home.disc(o);const r=[o.total,o.hmOff,e1-VC.earn(o)];
     const c={id:'Z2',pay:'Ví NVC',total:100000};r.push(VC.home.disc(c),c.total);VC.EX.veNha.taiXeChiuPhanTram=0;VC.EX.veNha.giamPhanTram=0;return r});
   ok(tx[0]===90000&&tx[1]===10000&&tx[2]===4000,'tài xế chịu 50% phần giảm: thu nhập bớt đúng phần đó (sau hoa hồng)',tx);
   ok(tx[3]===10000&&tx[4]===90000,'cuốc đã trả trước (ví, thẻ): cũng được giảm (hoàn vào ví)',tx)}
  await d.evaluate(()=>{VC.updOrder('VN4',o=>{o.dId='';o.drv=null;o.s=0;o.cancel=true})});await d.click('[data-t="new"]');
  await d.click('#homeOff');
  ok(await until(d,()=>!document.getElementById('homeBar')&&!VC.drivers().find(y=>y.id==='D1').home.on),'tắt chế độ về nhà ngay trên tab Cuốc mới');
  ok((await ids()).join()==='VN1,VN2,VN3','tắt rồi: hiện lại đủ cuốc, thứ tự như cũ',await ids());
  // Giới hạn số lần bật mỗi ngày (mặc định 2)
  await d.click('[data-t="me"]');await d.click('#homeOn');await d.click('#homeOff');
  ok(await see(d.locator('#homeLeft'),/đã bật đủ 2 lần/)&&await d.locator('#homeOn').isDisabled(),'bật đủ 2 lần trong ngày: nút bật bị khoá tới mai');
  // Nhiều điểm về
  await d.click('#homeAdd');await d.fill('#homeN','Bãi xe');await d.click('#homeGps');await see(d.locator('#homeT'),/Đã chọn 10\.7725/);
  await d.evaluate(()=>{const D=VC.drivers();D[D.length-1].zz=Date.now();VC.saveDrivers(D)});await d.waitForTimeout(1800);ok(await d.locator('#homeSave').count()===1&&await d.inputValue('#homeN')==='Bãi xe','đang đặt điểm về mà có dữ liệu mới: ô đang điền không bị xoá');await d.click('#homeSave');
  ok(await until(d,()=>{const h=VC.drivers().find(y=>y.id==='D1').home;return h.pts.length===2&&h.cur===1&&h.pts[1].n==='Bãi xe'})&&await d.locator('[data-hpt]').count()===2,'thêm điểm về thứ hai (Bãi xe): chọn nhanh giữa các điểm');
  await d.click('[data-hpt="0"]');ok(await until(d,()=>VC.drivers().find(y=>y.id==='D1').home.cur===0),'chọn lại điểm Nhà ở Thảo Điền');
  // Hẹn giờ tự bật (bỏ giới hạn để thử)
  await d.evaluate(()=>{VC.EX.veNha.lanNgay=0});
  const hm=await d.evaluate(()=>{const t=new Date(Date.now()-6e4);return String(t.getHours()).padStart(2,'0')+':'+String(t.getMinutes()).padStart(2,'0')});
  await d.fill('#homeAuto',hm);
  ok(await until(d,()=>{const h=VC.drivers().find(y=>y.id==='D1').home;return h.on&&h.auto&&h.autoDay}),'hẹn giờ tự bật: tới giờ thì tự bật chế độ về nhà (mỗi ngày một lần)',hm);
  // Về tới nhà: tự tắt
  await ctx.setGeolocation({latitude:10.7725,longitude:106.698});await d.waitForTimeout(1500); // đang ở xa (Bến Thành)
  await ctx.setGeolocation({latitude:10.8031,longitude:106.7351});
  ok(await until(d,()=>!VC.drivers().find(y=>y.id==='D1').home.on,null,10000),'về tới gần điểm về (dưới 0,7 km): tự tắt chế độ về nhà');
  await d.evaluate(()=>VC.home.tick());ok(!(await d.evaluate(()=>VC.drivers().find(y=>y.id==='D1').home.on)),'đã tự bật hôm nay rồi: không tự bật lại');
  // Gợi ý khu đông cho tài xế rảnh: ghi lần hiện (không ghi lặp trong 30 phút) và lần bấm Chỉ đường; đơn nhận ở khu đó trong 30 phút tính là có ích
  {const r=await d.evaluate(()=>{const now=Date.now(),D=VC.drivers(),z=D.find(y=>y.id==='D2');z.on=true;z.onLog=[[now-20*6e4]];delete z.idleLog;VC.saveDrivers(D);
     const L=VC.orders();for(let k=1;k<=8;k++)L.unshift({id:'IL'+k,t:now-k*864e5,s:4,from:k+' Lê Lợi, Phú Mỹ Hưng',to:'x',drops:['x'],total:30000,gp:[[10.7295,106.7212],[10.74,106.73]],ts:[now-k*864e5]});VC.saveOrders(L);
     const P0=VC.drvPos;VC.drvPos=()=>[10.7725,106.698];const me=VC.drivers().find(y=>y.id==='D2');
     const w=document.createElement('div');w.innerHTML=VC.home.idleTxt(me,VC.orders())+VC.home.idleTxt(me,VC.orders());document.body.append(w);VC.drvPos=P0;
     const A=w.querySelector('#idleSpot a');A.addEventListener('click',e=>e.preventDefault());A.click();w.remove();
     const g=VC.drivers().find(y=>y.id==='D2').idleLog||[];L.unshift({id:'IL9',t:now,s:4,dId:'D2',from:'9 Lê Lợi, Phú Mỹ Hưng',to:'y',drops:['y'],total:30000,gp:[[10.7301,106.7215],[10.75,106.73]],ts:[now,now+3e5,now+4e5,now+5e5,now+6e5]});VC.saveOrders(L);return g});
   ok(r.length===1&&r[0].a==='Phú Mỹ Hưng'&&r[0].go>0,'gợi ý khi rảnh: ghi một lần hiện (không lặp) và lần bấm Chỉ đường',r)}
  // Trang quản lý: điều phối gợi ý tài xế đang về nhà trước; báo cáo chạy xe không
  {const a=await ctx.newPage();await a.setViewportSize({width:1280,height:900});a.on('dialog',x=>x.accept());
   await a.goto(U+'admin.html');await a.waitForSelector('#pw');await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForSelector('#tabs:not(.hide)');
   const F=await a.evaluate(()=>{const D=VC.drivers();for(const x of D){x.on=x.id==='D1'||x.id==='D2';if(x.id==='D1')x.home={pts:[{n:'Nhà',p:[10.803,106.735]}],cur:0,on:true,r:5}}VC.saveDrivers(D);
     const o=VC.orders().find(x=>x.id==='VN2');return VC.freeNear(o,VC.orders(),3).map(x=>[x.d.id,x.hm])});
   ok(F[0][0]==='D1'&&F[0][1]!=null,'điều phối: tài xế đang về nhà mà cuốc cùng đường được gợi ý trước',F);
   await a.evaluate(()=>{const now=Date.now(),L=VC.orders(),mk=(id,h,ga,gb,hm)=>{const t=now-h*36e5;return {...L.find(x=>x.id==='VN1'),id,t,s:4,dId:'D1',drv:['Minh','59X','0901000001','D1'],manual:false,ts:[t,t+6e4,t+12e4,t+18e4,t+24e4],gp:[ga,gb],...(hm!=null?{hm}:{})}};
     L.unshift(mk('EK1',3,[10.7725,106.698],[10.729,106.719]),mk('EK2',2,[10.75,106.70],[10.795,106.7218]),{...mk('EK3',1,[10.79,106.72],[10.803,106.735],0.0),hmOff:4000,hmTx:2000});VC.saveOrders(L)});
   await a.evaluate(()=>{const now=Date.now(),L=VC.orders();for(let k=1;k<=6;k++){const t=now-k*36e5;L.unshift({...L.find(x=>x.id==='VN1'),id:'BZ'+k,t,s:4,from:k+' Lê Lợi, Bến Thành',dId:'',drv:null,manual:false,ts:[t],gp:[[10.7726,106.6981],[10.78,106.70]]})}
     L.unshift({...L.find(x=>x.id==='VN1'),id:'BZ9',t:now-2*36e5,s:4,cancel:{by:'Khách',why:'x'},from:'9 Lê Lợi, Bến Thành',ts:[now],gp:[[10.7726,106.6981],[10.78,106.70]]});VC.saveOrders(L)});
   await a.click('[data-tab="rep"]');
   {
    ok(await see(a.locator('#busyT'),/1\.\s*Bến Thành/)&&await a.locator('#busyCard svg.map').count()===1,'tab Báo cáo: thẻ khu đông khách theo giờ, kèm bản đồ đánh số khu',T(await a.locator('#busyCard').innerText()).slice(0,400));
    const row=T(await a.locator('#busyT tbody tr').first().innerText()),exp=await a.evaluate(()=>VC.ordersAll().filter(o=>!o.cancel&&o.t>Date.now()-14*864e5&&VC.geoOk(o)&&Math.round(o.gp[0][0]*100)===1077&&Math.round(o.gp[0][1]*100)===10670).length);
    ok(exp>=7&&new RegExp('\\s'+exp+'$').test(row),`khu Bến Thành: đủ ${exp} đơn cùng ô khoảng 1 km, không tính đơn huỷ`,row);
    ok(await a.locator('#busyT th[aria-current="time"]').count()===1,'đánh dấu khung giờ hiện tại')
    ok(await see(a.locator('#idleStat'),/Gợi ý cho tài xế rảnh \(14 ngày\): hiện 1 lần, tài xế bấm Chỉ đường 1 lần \(100%\), nhận được đơn ở khu đó trong 30 phút 1 lần \(100%\)/),'tab Báo cáo: đo gợi ý cho tài xế rảnh (hiện, bấm chỉ đường, có đơn sau 30 phút)',T(await a.locator('#idleStat').innerText().catch(()=>'')))
    // Điều phối: khu giờ tới thường đông mà không có tài xế rảnh trong 3 km
    {await a.evaluate(()=>{const now=Date.now(),L=VC.ordersAll(),h=new Date(now+36e5);for(let k=1;k<=4;k++){const t=new Date(now-k*864e5);t.setHours(h.getHours(),10,0,0);L.unshift({id:'BS'+k,t:+t,s:4,from:k+' Đường Thử, Khu Xa Tít',to:'x',drops:['x'],total:30000,gp:[[10.955,106.842],[10.96,106.85]],ts:[+t]})}VC.saveOrders(L)});
     await a.click('[data-tab="disp"]');
     ok(await see(a.locator('#busySoon'),/Khu Xa Tít · thường có 4 đơn lúc \d+h/)&&/Tài xế rảnh gần nhất: .+ \([\d,]+ km\) Gọi|Chưa có tài xế nào đang bật nhận đơn/.test(await a.locator('#busySoon').innerText()),'tab Điều phối: khu sắp đông chưa có tài xế rảnh trong 3 km, kèm tài xế rảnh gần nhất để gọi',T(await a.locator('#busySoon').innerText().catch(()=>'')));
     // Mời tài xế rảnh gần nhất tới khu: ghi lời mời, app tài xế hiện lời mời kèm chỉ đường, báo cáo đếm riêng
     const iv=a.locator('#busySoon [data-inv]').first();ok(await iv.count()===1,'thẻ khu sắp đông: có nút Mời tới khu này cạnh tài xế rảnh gần nhất');const id=await iv.getAttribute('data-inv');await iv.click();
     ok(await see(a.locator('#busySoon [data-inv]').first(),/Đã mời/)&&await a.evaluate(id=>{const l=(VC.drivers().find(x=>x.id===id).idleLog||[]).slice(-1)[0];return !!(l&&l.inv&&l.a==='Khu Xa Tít'&&l.p.length===2)},id),'bấm Mời tới khu này: ghi lời mời cho tài xế đó');
     ok(await d.evaluate(id=>{const t=VC.home.idleTxt({id,on:true,onLog:[[Date.now()-6e5]]},VC.orders());return /📍 NVC mời bạn tới khu <b>Khu Xa Tít<\/b>/.test(t)&&/maps\/dir\/\?api=1&destination=10\.95/.test(t)},id),'app tài xế được mời: hiện lời mời tới khu đó, kèm Chỉ đường (thay cho gợi ý tự động)');
     // Tài xế trả lời lời mời: Tôi đang tới / Không tiện
     await d.evaluate(id=>{const w=document.createElement('div');w.id='invT';w.innerHTML=VC.home.idleTxt({id,on:true,onLog:[[Date.now()-6e5]]},VC.orders());document.body.prepend(w)},id);
     ok(await d.locator('#invT [data-ans]').count()===2,'lời mời có nút Tôi đang tới và Không tiện');await d.click('#invT [data-ans="go"]');
     ok(await d.evaluate(id=>{const l=VC.drivers().find(x=>x.id===id).idleLog.slice(-1)[0];return l.ans==='go'&&l.go>0&&/Đã báo NVC: bạn đang tới/.test(document.getElementById('invT').textContent)&&!document.querySelector('#invT [data-ans]')},id)
       &&/Đã báo NVC: bạn đang tới/.test(await d.evaluate(id=>VC.home.idleTxt({id,on:true,onLog:[[Date.now()-6e5]]},VC.orders()),id)),'bấm Tôi đang tới: ghi trả lời, thay nút bằng dòng đã báo');
     await d.evaluate(()=>document.getElementById('invT').remove());
     // Tab Điều phối: thẻ lời mời 2 giờ qua; app tài xế: dòng lời mời 7 ngày qua, đếm ngược bảng giá hẹn giờ
     await a.click('[data-tab="ord"]');await a.click('[data-tab="disp"]');
     ok(await see(a.locator('#invNow'),/1 lời mời · 1 tài xế báo đang tới · 0 đã có đơn ở khu được mời\..*Khu Xa Tít.*Điều phối.*🚗 Đang tới/s),'tab Điều phối: thẻ lời mời 2 giờ qua (mời ai, khu nào, ai mời, kết quả)',T(await a.locator('#invNow').innerText().catch(()=>'')));
     ok(/^📍 7 ngày qua NVC mời bạn tới khu đông 1 lần, bạn nhận lời 1 lần, có đơn sau khi tới 0 lần\. Tổng cộng có đơn ở khu được mời 0\/1 lần\.$/.test(await d.evaluate(id=>{const w=document.createElement('div');w.innerHTML=VC.ttx.inv({id},VC.ordersAll());return w.textContent},id)),'app tài xế, tab Thu nhập: lời mời 7 ngày qua, nhận lời, có đơn sau khi tới');
     // Huỷ lời mời ở tab Điều phối: app tài xế báo đã huỷ, vào chuông; lời mời quá 30 phút: báo hết hạn
     await a.click('#invNow [data-ivx]');ok(await see(a.locator('#invNow'),/✖ Đã huỷ/)&&!(await a.locator('#invNow [data-ivx]').count()),'tab Điều phối: bấm Huỷ mời, dòng đổi thành Đã huỷ');
     ok(await d.evaluate(id=>{const t=VC.home.idleTxt({id,on:true,onLog:[[Date.now()-6e5]]},VC.orders());dwatch();const ib=JSON.parse(localStorage.getItem('vc_drv_inbox_'+id)||'[]');return /✖ NVC đã huỷ lời mời tới khu <b>Khu Xa Tít<\/b>/.test(t)&&ib.some(x=>/✖ NVC đã huỷ lời mời tới khu Khu Xa Tít/.test(x.ti))},id),'app tài xế: lời mời bị huỷ thì báo rõ và vào chuông');
     ok(await d.evaluate(id=>{const D=VC.drivers(),z=D.find(x=>x.id===id),l=z.idleLog.slice(-1)[0],k={...l};delete l.cancel;delete l.ans;l.t=Date.now()-40*6e4;VC.saveDrivers(D);const t=VC.home.idleTxt({id,on:true,onLog:[[Date.now()-6e5]]},VC.orders());
       Object.assign(l,k);VC.saveDrivers(D);return /⌛ Lời mời tới khu <b>Khu Xa Tít<\/b> đã hết hạn \(quá 30 phút\)\./.test(t)&&!/NVC mời bạn/.test(t)},id),'app tài xế: lời mời quá 30 phút chưa trả lời thì báo đã hết hạn');
     // Khu không mời; tài xế tắt nhận lời mời thì không có nút mời
     await a.evaluate(()=>{const now=Date.now(),L=VC.ordersAll(),h=new Date(now+36e5);for(let k=1;k<=4;k++){const t=new Date(now-k*864e5);t.setHours(h.getHours(),10,0,0);L.unshift({id:'BS'+k,t:+t,s:4,from:k+' Đường Thử, Khu Xa Tít',to:'x',drops:['x'],total:30000,gp:[[10.955,106.842],[10.96,106.85]],ts:[+t]})}VC.saveOrders(L)});
     await a.click('[data-tab="ord"]');await a.click('[data-tab="disp"]');await a.click('#busySoon [data-noinv]');
     ok(await see(a.locator('#noInvBox'),/Khu Xa Tít/)&&/🚫 Khu không mời/.test(await a.locator('#busySoon').innerText())&&!(await a.locator('#busySoon [data-inv]').count()),'Không mời khu này: khu vào danh sách không mời, thẻ khu sắp đông thôi hiện nút mời');
     await a.click('#noInvBox [data-noinvx]');ok(!(await a.locator('#noInvBox').count())&&await a.locator('#busySoon [data-inv]').count()>0,'bỏ đánh dấu: lại mời được');
     await a.evaluate(id=>{const D=VC.drivers();D.find(x=>x.id===id).noInv=true;VC.saveDrivers(D)},id);await a.click('[data-tab="ord"]');await a.click('[data-tab="disp"]');
     ok(/\(tắt nhận lời mời\)/.test(await a.locator('#busySoon').innerText())&&!(await a.locator(`#busySoon [data-inv="${id}"]`).count()),'tài xế đã tắt nhận lời mời: không có nút mời người đó');
     await a.evaluate(id=>{const D=VC.drivers();delete D.find(x=>x.id===id).noInv;VC.saveDrivers(D);VC.saveOrders(VC.ordersAll().filter(o=>!/^BS\d$/.test(o.id)))},id);
     {await d.click('[data-t="me"]');await d.uncheck('#noInvT');const off=await d.evaluate(id=>VC.drivers().find(x=>x.id===id).noInv===true,id);await d.check('#noInvT');
      ok(off&&await d.evaluate(id=>!VC.drivers().find(x=>x.id===id).noInv,id),'app tài xế, tab Tôi: tắt/bật "Nhận lời mời tới khu đông"');await d.click('[data-t="new"]')}
     ok(await d.evaluate(id=>{const o=VC.srv.cfgNext;VC.srv.cfgNext=()=>({at:Date.now()+3*36e5+6e4,pct:10});const w=document.createElement('div');w.innerHTML=VC.ttx.soon({id},VC.ordersAll());VC.srv.cfgNext=o;return /^⏰ Giá cước mới từ .+ \(còn 3 giờ\): cước tăng khoảng 10%(, thu nhập dự kiến \+[\d.]+ đ\/cuốc)?\.$/.test(w.textContent)},id),'app tài xế, tab Thu nhập: đếm ngược bảng giá hẹn giờ, mức tăng cước, thu nhập dự kiến');
     await a.evaluate(()=>VC.saveOrders(VC.ordersAll().filter(o=>!/^BS\d$/.test(o.id))));await a.click('[data-tab="rep"]');
     ok(await see(a.locator('#invStat'),/Điều phối mời tài xế tới khu \(14 ngày\): 1 lần, tài xế bấm Chỉ đường 1 lần.*Tài xế trả lời 1 lời mời: nhận lời 1 \(100%\), không tiện 0\./s),'tab Báo cáo: đếm lời mời của điều phối riêng với gợi ý tự động, kèm tỉ lệ tài xế nhận lời');
     ok(await a.evaluate(()=>{const D=[{id:'X',idleLog:[{t:new Date().setHours(8,5),p:[1,1],inv:1},{t:new Date().setHours(17,5),p:[1,1],inv:'auto'},{t:new Date().setHours(17,9),p:[1,1],inv:'auto'}]}],L=[{dId:'X',ts:[0,new Date().setHours(17,20)],gp:[[1,1],[1,1]],drops:['x']}],H=VC.repM().invHours(D,L,new Date().setHours(23,0));return H.length===2&&H[0].h===8&&H[0].n===1&&H[0].hit===0&&H[1].h===17&&H[1].n===2&&H[1].hit===2}),'báo cáo lời mời theo giờ: mỗi giờ mời bao nhiêu, có đơn bao nhiêu',T(await a.locator('#invStat').innerText().catch(()=>'')));
     await a.evaluate(id=>{const D=VC.drivers(),z=D.find(x=>x.id===id);z.idleLog=z.idleLog.filter(e=>!e.inv);VC.saveDrivers(D)},id)}
    // Dự đoán khu đông có đúng không (7 ngày qua)
    {const r=await a.evaluate(()=>{const D0=new Date();D0.setHours(0,0,0,0);const d0=+D0,L=[],mk=(dd,h,g)=>({id:'PA'+L.length,t:d0-dd*864e5+h*36e5+6e5,s:4,drops:['x'],gp:[g,g]});
       for(let dd=1;dd<=21;dd++)L.push(mk(dd,10,[10.70,106.60]));for(let dd=5;dd<=9;dd++)L.push(mk(dd,15,[10.90,106.90]));for(let dd=8;dd<=14;dd++)L.push({...mk(dd,20,[10.60,106.50]),from:'1 Đường X, Khu Hay Sai'});return VC.repM().predAcc(L)});
     ok(r.n===20&&r.ok===9,'dự đoán khu đông: khu ngày nào cũng đông đoán đúng 7/7; khu chỉ đông vài ngày đúng 2/6; khu tuần này vắng sai 7/7 → tổng 9/20',r);
     ok(r.A[0].name==='Khu Hay Sai'&&r.A[0].mute&&r.A.filter(x=>x.mute).length===1,'theo từng khu: khu báo đông từ 5 lần mà đúng dưới 30% thì thôi báo (khu đúng 2/6 vẫn báo)',r.A);
     const A=await a.evaluate(()=>VC.repM().predAcc(VC.ordersAll()));ok(A.n?await see(a.locator('#predAcc'),/Dự đoán khu đông \(7 ngày qua\): đúng \d+%/):!(await a.locator('#predAcc').count()),'tab Báo cáo: dòng dự đoán đúng bao nhiêu phần trăm',A)}}
   ok(await see(a.locator('#emptyCard'),/Chạy xe không \(14 ngày\)/)&&await see(a.locator('#emptyT'),/Minh\s+3\s/),'tab Báo cáo: thẻ chạy xe không, mỗi tài xế số chuyến, km chở, km chạy không',T(await a.locator('#emptyCard').innerText()).slice(0,300));
   ok(await see(a.locator('#emptyDisc'),/Giảm cuốc thuận đường\s*4\.000 đ\s*(Hôm nay NVC chịu [\d.]+ đ · )?1 cuốc · NVC chịu 2\.000 đ, tài xế chịu 2\.000 đ/),'thẻ chạy xe không: tổng tiền giảm cuốc thuận đường, phần NVC và tài xế chịu',T(await a.locator('#emptyCard').innerText()).slice(0,400));
   {const h=await a.evaluate(()=>{VC.EX.veNha.giamPhanTram=10;VC.EX.veNha.ngayToiDa=4000;return VC.hmToday()});await a.click('[data-tab="dash"]');
    const fm=v=>v.toLocaleString('vi-VN'),p=Math.min(100,Math.round(h.a/4000*100));
    ok(h.n>=1&&await see(a.locator('#hmToday'),new RegExp(`NVC đã chịu ${fm(h.a).replace('.','\\.')} đ / mức 4\\.000 đ \\(${p}%\\) trên ${h.n} cuốc`))&&await a.locator('#hmToday [role="progressbar"]').getAttribute('aria-valuenow')===String(p),'Tổng quan: tiền giảm thuận đường NVC đã chịu hôm nay so với mức, kèm thanh tiến độ',[h,T(await a.locator('#hmToday').innerText().catch(()=>''))]);
    ok(p<80||/Sắp chạm mức|Đã chạm mức/.test(await a.locator('#hmToday').innerText()),'gần hoặc đã chạm mức thì ghi rõ');
    await a.evaluate(()=>{VC.EX.veNha.giamPhanTram=0;VC.EX.veNha.ngayToiDa=0});await a.click('[data-tab="dash"]');ok(await a.locator('#hmToday').count()===0,'tắt giảm thuận đường: không hiện thẻ');await a.click('[data-tab="rep"]')}
   const X=await a.evaluate(()=>VC.emptyKm(VC.ordersAll()));const r=X.R.find(x=>x.id==='D1');
   ok(r.n===3&&r.empty>2&&r.hm===1&&r.hmLeft===0&&X.home!=null,'km chạy không = quãng từ điểm trả tới điểm lấy chuyến sau; đếm cuốc nhận khi về nhà',r);
   await a.close()}
  await d.click('[data-t="earn"]');ok(await see(d.locator('#emptyMe'),/7 ngày qua bạn chạy không [\d,]+ km/),'tab Thu nhập: tài xế thấy km chạy không 7 ngày qua',await d.locator('#emptyMe').count());
  // Gợi ý khu hay có đơn giờ này nằm gần đường về (khi chưa có cuốc hợp đường)
  {const sp=await d.evaluate(()=>{const n=Date.now(),L=VC.orders(),b=L.find(o=>o.id==='VN1'),mk=(id,g,a)=>({...b,id,t:n-864e5,s:4,cancel:undefined,from:'1 Lê Lợi, '+a,gp:[g,[10.80,106.73]]});
     for(let i=0;i<3;i++)L.unshift(mk('SP'+i,[10.79,106.716],'Bình Thạnh'));for(let i=0;i<5;i++)L.unshift(mk('SQ'+i,[10.73,106.72],'Quận 7'));VC.saveOrders(L);
     const D=VC.drivers(),x=D.find(y=>y.id==='D1');x.home={pts:[{n:'Nhà',p:[10.803,106.735]}],cur:0,on:true,r:5};VC.saveDrivers(D);VC.home.sort.P=[10.7725,106.698];return VC.home.spot(VC.drivers().find(y=>y.id==='D1'))});
   ok(sp&&sp.name==='Bình Thạnh'&&sp.n>=3&&sp.km<2,'gợi ý khu Bình Thạnh (gần đường về, 3 đơn giờ này); bỏ qua Quận 7 dù nhiều đơn hơn vì ngược hướng',sp);
   await d.evaluate(()=>{const L=VC.orders().filter(o=>!/^VN/.test(o.id)||o.dId);VC.saveOrders(L)});await ctx.setGeolocation({latitude:10.7725,longitude:106.698});await d.evaluate(()=>{const D=VC.drivers();D.find(y=>y.id==='D1').home.on=false;VC.saveDrivers(D)});await d.click('[data-t="me"]');await d.click('#homeOn');await d.waitForTimeout(1500);await d.click('[data-t="new"]');
   ok(await see(d.locator('#homeSpot'),/Chưa có cuốc hợp đường\. Khu Bình Thạnh thường có \d+ đơn vào giờ này \(14 ngày qua\), gần như nằm trên đường về/)&&await d.locator('#homeSpot a[href*="maps"]').count()===1,'tab Cuốc mới: gợi ý khu đông khách kèm nút chỉ đường',await d.locator('#homeBar').innerText().catch(()=>''))}
  // Tài xế rảnh từ 10 phút (không bật về nhà, không chạy chuyến): gợi ý khu gần hay có đơn giờ này và giờ tới
  {const r=await d.evaluate(()=>{const now=Date.now(),L=VC.orders().filter(o=>!/^IL\d$/.test(o.id));for(let k=1;k<=8;k++)L.unshift({id:'ID'+k,t:now-k*864e5,s:4,from:k+' Nguyễn Huệ, Thảo Điền Mới',to:'x',drops:['x'],total:30000,gp:[[10.8031,106.7351],[10.81,106.74]],ts:[now-k*864e5]});VC.saveOrders(L);
     const P0=VC.drvPos;VC.drvPos=()=>[10.7725,106.698];const me={id:'DZ',on:true,onLog:[[now-15*6e4]]},A=VC.orders(),x=VC.home.idle(me,A),t=VC.home.idleTxt(me,A);
     const y1=VC.home.idle({...me,onLog:[[now-5*6e4]]},A),y2=VC.home.idle({...me,home:{on:true,pts:[{n:'Nhà',p:[10.8,106.7]}],cur:0}},A),y3=VC.home.idle({...me,on:false},A);
     // Hai tài xế khác vừa được gợi ý Thảo Điền Mới: tài xế này được gợi ý khu khác
     const D=VC.drivers(),D0=JSON.stringify(D);D.slice(0,2).forEach(z=>z.idleLog=[{t:now-5*6e4,a:'Thảo Điền Mới',p:[10.8031,106.7351]}]);VC.saveDrivers(D);
     const L2=VC.orders();for(let k=1;k<=3;k++)L2.unshift({id:'IE'+k,t:now-k*864e5,s:4,from:k+' Phố Thử, Khu Khác',to:'x',drops:['x'],total:30000,gp:[[10.7905,106.7105],[10.8,106.72]],ts:[now-k*864e5]});VC.saveOrders(L2);
     const sp=VC.home.idle(me,VC.orders());localStorage.setItem('vc_drivers',D0);VC.saveOrders(VC.orders().filter(o=>!/^IE\d$/.test(o.id)));
     A.unshift({id:'IDR',t:now,s:2,dId:'DZ',manual:true,ts:[now,now,now],total:1});const y4=VC.home.idle(me,A);VC.drvPos=P0;VC.saveOrders(VC.orders().filter(o=>!/^ID\d$/.test(o.id)));return {x,t,y:[y1,y2,y3,y4],sp}});
   ok(r.x&&r.x.name==='Thảo Điền Mới'&&r.x.n>=8&&r.x.min===15&&r.x.km>4&&r.x.km<8,'tài xế rảnh 15 phút: gợi ý khu Thảo Điền Mới hay có đơn giờ này, cách khoảng 4–5 km',r.x);
   ok(/💡 Rảnh 15 phút rồi\? Khu <b>Thảo Điền Mới<\/b> thường có \d+ đơn vào giờ này và giờ tới \(14 ngày qua\), cách bạn khoảng [\d,]+ km\./.test(r.t)&&/maps\/dir/.test(r.t),'gợi ý kèm nút Chỉ đường',r.t.slice(0,200));
   ok(r.sp&&r.sp.name!=='Thảo Điền Mới'&&!r.sp.full,'2 tài xế khác vừa được gợi ý Thảo Điền Mới: tài xế này được gợi ý khu khác (không dồn về một chỗ)',r.sp);
   ok(r.y.every(v=>v===null),'không gợi ý khi mới rảnh 5 phút, đang bật về nhà, đang tắt nhận đơn hoặc đang chạy chuyến',r.y)}
  // Cuốc đã trả trước: phần giảm hoàn vào ví khách; khách nhận thông báo
  {const c=await d.evaluate(()=>{const X=VC.EX.veNha,t=Date.now(),L=VC.orders();X.giamPhanTram=10;X.ngayToiDa=5000;L.unshift({id:'CP1',t,total:40000,hmOff:6000,hmTx:0,hmT:t,s:4});VC.saveOrders(L);
     const o={id:'CP2',pay:'Tiền mặt',total:50000,lines:[]},r=[VC.home.disc(o),VC.home.capOut(),VC.home.spent()];X.ngayToiDa=0;const o2={id:'CP3',pay:'Tiền mặt',total:50000,lines:[]};r.push(VC.home.disc(o2),typeof o2.hmT);
     X.giamPhanTram=0;VC.saveOrders(VC.orders().filter(x=>x.id!=='CP1'));return r});
   ok(c[0]===0&&c[1]===true&&c[2]>=6000&&c[3]===5000&&c[4]==='number','bản chạy thử: NVC đã chịu đủ mức trong ngày thì ngưng giảm; mức 0 thì giảm như thường, ghi giờ giảm',c)}
  {const w=await d.evaluate(()=>{VC.EX.veNha.giamPhanTram=10;const o={id:'W1',pay:'Ví NVC',total:50000,lines:[]};VC.home.disc(o);VC.EX.veNha.giamPhanTram=0;return [o.total,o.hmOff,o.hmWal]});
   ok(w[0]===45000&&w[1]===5000&&w[2]===5000,'cuốc trả bằng ví: giảm 10%, ghi khoản chờ hoàn vào ví',w);
   const c=await page(ctx,'index.html');await c.evaluate(()=>{const ph='0909123456';VC.updUser&&0;const U=JSON.parse(localStorage.vc_users||'{}');U[ph]=U[ph]||{ph,n:'Khách',t:Date.now(),ref:'VC1',saved:[],pays:{wallet:0,links:[],cards:[],def:'Tiền mặt',tx:[]},vouchers:[],inbox:[]};U[ph].pays.wallet=10000;localStorage.vc_users=JSON.stringify(U);
     localStorage.setItem(VC.K.sess,JSON.stringify(ph));const L=VC.orders();L.unshift({uid:ph,sn:'Khách',sp:ph,from:'Chợ Bến Thành, Quận 1',to:'Thảo Điền',drops:['Thảo Điền'],vid:'xm',kind:'ride',lines:[],id:'VW1',t:Date.now(),pay:'Ví NVC',total:45000,s:1,dId:'D1',drv:['Minh','59X','0901000001','D1'],ts:[Date.now()-6e4,Date.now()],hmOff:5000,hmWal:5000});VC.saveOrders(L)});
   await c.reload();
   ok(await until(c,()=>{const u=VC.users()['0909123456'],o=VC.orders().find(x=>x.id==='VW1');return u.pays.wallet===15000&&o.hmWalT&&u.pays.tx[0].x==='Hoàn giảm cuốc thuận đường VW1'},null,8000),'app khách: cộng 5.000 đ vào ví, ghi lịch sử ví',await c.evaluate(()=>VC.users()['0909123456'].pays));
   ok(await until(c,()=>(VC.users()['0909123456'].inbox||[]).some(m=>/^🏠 Bạn được giảm 5\.000 đ · .* VW1/.test(m.ti)&&/Đã hoàn 5\.000 đ vào ví NVC/.test(m.b))),'khách nhận thông báo "🏠 Bạn được giảm…"');
   await c.reload();await c.waitForTimeout(2500);ok(await c.evaluate(()=>VC.users()['0909123456'].pays.wallet)===15000,'mở lại app: không cộng ví lần nữa')}
  await ctx.close();
};
