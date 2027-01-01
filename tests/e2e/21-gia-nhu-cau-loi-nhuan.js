// Mục 21. Giá theo nhu cầu (tự động và quản trị bật tay), tài xế: mục tiêu tuần, nghỉ giữa ca, mất mạng; báo cáo lợi nhuận
// Chạy qua tests/e2e.js (ONLY=21 để chạy riêng mục này).
module.exports=async({b,nc,page,phone,ok,see,until,shot,seed,T,U,SH,ERR})=>{
  console.log('21. Giá theo nhu cầu, mục tiêu và nghỉ giữa ca của tài xế, mất mạng, báo cáo lợi nhuận');
  const {layout}=require('../layout.js'),fs=require('fs');
  const admin=async(ctx,w=1280)=>{const a=await ctx.newPage();await a.setViewportSize({width:w,height:900});a.on('pageerror',e=>ERR.push('admin.html: '+e.message));a.on('dialog',x=>x.accept());
    await a.goto(U+'admin.html');await a.waitForSelector('#pw');await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForSelector('#tabs:not(.hide)');return a};
  const driver=async(ctx,w=390)=>{const d=await ctx.newPage();d.on('pageerror',e=>ERR.push('driver.html: '+e.message));await d.setViewportSize({width:w,height:800});await d.goto(U+'driver.html');await d.waitForSelector('#ph');
    for(let i=0;i<3&&!(await d.locator('#demoOtp').count());i++){await d.fill('#ph','0901000001');await d.click('#go');await d.waitForTimeout(500)}await d.fill('#otp',await d.textContent('#demoOtp'));await d.waitForSelector('nav [data-t="run"]');return d};
  // 3 đơn chờ tài xế, chỉ tài xế D1 đang nhận đơn (đã chạy liên tục 4 giờ 30 phút), các đơn D1 đã giao 3 ngày gần nhất
  const prep=()=>{const now=Date.now(),m=6e4,h=36e5,A='0909123456',D=VC.drivers().map(d=>({...d,on:false}));const d1=D.find(d=>d.id==='D1');d1.on=true;d1.onLog=[[now-4.5*h,0]];d1.goal=50000;VC.saveDrivers(D);
    const g={uid:A,sn:'Nguyễn Văn A',sp:A,from:'12 Lê Lợi, Quận 1',to:'5 Trần Phú, Quận 5',drops:['5 Trần Phú, Quận 5'],rcv:[{n:'Trần B',p:'0912345678'}],otp:['1234'],what:'Tài liệu',vid:'bike',veh:'Xe máy',km:5,total:100000,sub:100000,lines:[['Cước',100000]],pay:'Tiền mặt',manual:true,s:0,chat:[]};
    const dn=(id,t,x)=>({...g,id,t,s:4,dId:'D1',drv:[d1.n,d1.plate,d1.ph,'D1'],ts:[0,1,2,3,4].map(k=>t+k*m),...x});
    VC.saveOrders([{...g,id:'VC770001',t:now-9*m,ts:[now-9*m]},{...g,id:'VC770002',t:now-6*m,ts:[now-6*m]},{...g,id:'VC770003',t:now-3*m,ts:[now-3*m]},
      dn('VC770010',now-2*h),dn('VC770011',now-26*h,{total:180000,sub:200000,disc:20000,promo:'GIAM20K',veh:'Xe van',vid:'van'}),dn('VC770012',now-50*h,{from:'8 Võ Văn Tần, Quận 3'})])};

  // --- Giá theo nhu cầu: app khách thấy giá tăng và lý do
  const ctx=await nc(phone),c=await page(ctx,'index.html');await c.evaluate(seed);await c.evaluate(prep);await c.reload();await c.waitForTimeout(1200);
  ok(await c.evaluate(()=>{const S=VC.surge();return S.w===3&&S.f===1&&S.p===20}),'3 đơn chờ, 1 tài xế rảnh: giá tăng 20%');
  await c.fill('#from','Chợ Bến Thành, Quận 1');await c.fill('#to','Landmark 81, Bình Thạnh');await c.locator('#to').blur();await c.waitForTimeout(400);
  const q1=await c.evaluate(()=>{const x=calc();return {ship:x.lines[0][1],l:x.lines[0][0]}});
  ok(await see(c.locator('#surgeN'),/Đang nhiều người đặt, ít tài xế rảnh: giá cao hơn 20%/)&&/nhiều đơn \+20%/.test(q1.l),'app khách: báo đang nhiều đơn, giá cao hơn 20%, ghi rõ trong dòng cước',q1);
  {const L=await layout(c);ok(!L.length,'bố cục báo giá tăng',L)}
  if(SH)await c.locator('#surgeN').screenshot({path:SH+'/79-gia-nhu-cau-khach.png'});
  // Trang khác (cùng trình duyệt) bật nhận đơn cho mọi tài xế: app khách nhận sự kiện storage và tính lại giá
  const x=await ctx.newPage();await x.goto(U+'track.html');await x.evaluate(()=>{const S=VC.drivers();S.forEach(d=>d.on=true);VC.saveDrivers(S)});
  ok(await until(c,()=>document.getElementById('surgeN').classList.contains('hide')),'nhiều tài xế rảnh: app khách tự ẩn báo giá tăng');
  const q0=await c.evaluate(()=>calc().lines[0][1]);
  ok(Math.abs(q1.ship/q0-1.2)<0.01,'nhiều tài xế rảnh: về giá thường (giá lúc nãy cao hơn đúng 20%)',{q1:q1.ship,q0});
  await x.evaluate(prep);

  // --- Quản trị: thẻ giá theo nhu cầu, bật tay khi trời mưa
  const a=await admin(ctx);
  ok(await see(a.locator('#sgCard'),/Đang tăng\s*\+20%[\s\S]*Tự động theo nhu cầu[\s\S]*3 \/ 1/),'Tổng quan: thẻ giá theo nhu cầu (đang +20%, 3 đơn chờ / 1 tài xế rảnh)',T(await a.locator('#sgCard').innerText().catch(()=>'')));
  await a.selectOption('#sgPct','30');await a.selectOption('#sgH','1');await a.click('[data-sgon]');
  ok(await see(a.locator('#sgCard'),/\+30%[\s\S]*Bật tay: Trời mưa tới \d\d:\d\d/)&&await a.locator('[data-sgoff]').count()===1,'bật tay +30% vì trời mưa trong 1 giờ');
  ok(await a.evaluate(()=>VC.auditLog().some(x=>/Bật tăng giá theo nhu cầu/.test(JSON.stringify(x)))),'nhật ký quản trị ghi lần bật tay');
  if(SH)await a.locator('#sgCard').screenshot({path:SH+'/80-gia-nhu-cau-quan-tri.png'});
  ok(await see(c.locator('#surgeN'),/Trời mưa: giá cao hơn 30%/),'app khách thấy lý do quản trị bật tay',await c.locator('#surgeN').innerText());
  await c.evaluate(()=>VC.buoc.di(2));await c.click('[data-m="pool"]');await c.waitForTimeout(300);
  ok(await c.locator('#surgeN.hide').count()===1&&!/nhiều đơn/.test(await c.evaluate(()=>calc().lines[0][0])),'ghép đơn không tính giá tăng');
  await a.click('[data-sgoff]');ok(await see(a.locator('#sgCard'),/Tự động theo nhu cầu/)&&await a.locator('[data-sgon]').count()===1,'tắt bật tay: về tự động');

  // --- Tài xế: giá tăng, nhắc nghỉ giữa ca, mục tiêu tuần, mất mạng
  const d=await driver(ctx);await d.click('nav [data-t="new"]');
  ok(await see(d.locator('#surgeD'),/cước tăng 20%/),'app tài xế: báo đang nhiều đơn, cước tăng 20%');
  ok(await see(d.locator('#restN'),/chạy liên tục 4 giờ 3\d phút/),'chạy liên tục hơn 4 giờ: nhắc nghỉ 20 phút',T(await d.locator('#restN').innerText().catch(()=>'')));
  const gc=T(await d.locator('.goal').innerText());
  ok(/🔥 2 ngày liên tiếp|🔥 3 ngày liên tiếp/.test(gc)&&/Tuần này/.test(gc)&&/Đã nhận đơn \d+ giờ \d+ phút hôm nay/.test(gc),'thẻ mục tiêu: chuỗi ngày đạt, tiến độ tuần, số giờ nhận đơn hôm nay',gc);
  {const L=await layout(d);ok(!L.length,'bố cục tab Đơn mới (nhắc nghỉ, giá tăng, mục tiêu)',L)}
  if(SH)await d.screenshot({path:SH+'/81-tai-xe-nghi-muc-tieu.png'});
  await d.click('.goal [data-goal]');await d.click('[data-gw="3000000"]');
  ok(await see(d.locator('.goal'),/Tuần này: .* \/ 3\.000\.000/),'đặt mục tiêu tuần 3.000.000 đ');
  // Mất mạng: không nhận đơn mới được, có thông báo
  await ctx.setOffline(true);
  ok(await see(d.locator('#netN'),/Mất mạng: chưa nhận được đơn mới/)&&await d.locator('[data-take][disabled]').count()>=3,'mất mạng: báo chưa nhận được đơn mới, khoá nút Nhận đơn');
  await ctx.setOffline(false);ok(await until(d,()=>!document.getElementById('netN')&&!document.querySelector('[data-take][disabled]')),'có mạng lại: nhận đơn bình thường');
  // Nghỉ giữa ca
  await d.click('#restN [data-rest]');
  ok(await see(d.locator('#offCard'),/Đang nghỉ giữa ca[\s\S]*Nghỉ tới \d\d:\d\d \(còn 20 phút\)/)&&await d.locator('#onTxt').innerText()==='Nghỉ giữa ca','bấm Nghỉ 20 phút: tắt nhận đơn, đếm ngược giờ nghỉ');
  ok(await d.evaluate(()=>{const z=VC.drivers().find(x=>x.id==='D1');return !z.on&&z.rest&&z.onLog.every(x=>x[1])}),'giờ chạy được ghi lại, không còn phiên đang bật');
  await a.click('[data-tab="drv"]');ok(await see(a.locator('#pDrv'),/☕ Nghỉ tới \d\d:\d\d/),'trang quản trị: tài xế đang nghỉ giữa ca');
  // 25 phút sau: hết giờ nghỉ, bật lại thì không còn nhắc nghỉ (đã nghỉ đủ 20 phút)
  await d.evaluate(()=>{const A=VC.drivers(),z=A.find(x=>x.id==='D1'),k=25*6e4;z.onLog.forEach(x=>{x[0]-=k;x[1]-=k});z.rest.t-=k;z.rest.until-=k;VC.saveDrivers(A)});
  ok(await see(d.locator('#offCard'),/Hết giờ nghỉ/),'hết 20 phút: báo hết giờ nghỉ');
  await d.click('#turnOn');ok(await see(d.locator('#onTxt'),/Đang nhận đơn/)&&!(await d.locator('#restN').count()),'bật lại sau khi nghỉ đủ: hết nhắc nghỉ');

  // --- Báo cáo lợi nhuận
  await a.click('[data-tab="rep"]');await a.waitForSelector('#pfCard');
  const R=await a.evaluate(()=>{const n=Date.now(),z=new Date(n).setHours(0,0,0,0);return VC.profit(z-29*864e5,n,VC.ordersAll(),VC.users())});
  const pf=T(await a.locator('#pfCard').innerText()),F=await a.evaluate(R=>[VC.fmt(R.gross),VC.fmt(Math.abs(R.net))],R);
  ok(R.n===3&&R.rev===380000&&pf.includes('Lợi nhuận gộp')&&pf.includes('Lợi nhuận gộp '+F[0]),'thẻ Lợi nhuận: 3 đơn xong, doanh thu 380.000 đ, lợi nhuận gộp khớp',{n:R.n,rev:R.rev,gross:R.gross});
  ok(R.fixed>0&&R.net===R.gross-R.fixed&&pf.includes('Lợi nhuận ròng −'+F[1]),'trừ chi phí cố định theo ngày, ra lợi nhuận ròng',{fixed:R.fixed,net:R.net});
  ok(/Xe van[\s\S]*Xe máy|Xe máy[\s\S]*Xe van/.test(pf)&&/Quận 1/.test(pf)&&/Quận 3/.test(pf),'chia theo khu vực lấy hàng và loại xe');
  await a.click('[data-pf="7"]');ok(await see(a.locator('#pfCard [data-pf="7"][aria-pressed="true"]'),/7 ngày/)&&await a.evaluate(()=>document.activeElement.dataset.pf==='7'),'đổi kỳ 7 ngày, giữ chỗ con trỏ');
  {const [dl]=await Promise.all([a.waitForEvent('download'),a.click('#pfCsv')]);const t=fs.readFileSync(await dl.path(),'utf8');
   ok(/Lợi nhuận ròng,/.test(t)&&/Khách trả,380000/.test(t)&&t.split('\n').filter(l=>/^\d{4}-\d\d-\d\d,/.test(l)).length===3,'xuất CSV lợi nhuận: các khoản và từng ngày',t.slice(0,300))}
  {const L=await layout(a);ok(!L.length,'bố cục thẻ Lợi nhuận',L)}
  if(SH){await a.setViewportSize({width:1280,height:2000});await a.locator('#pfCard').screenshot({path:SH+'/82-loi-nhuan.png'})}
  await ctx.close();
};
