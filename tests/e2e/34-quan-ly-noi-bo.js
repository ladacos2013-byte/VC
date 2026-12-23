// Mục 34. Trang quản lý: ghi chú nội bộ, dòng thời gian đơn, câu trả lời mẫu, giao khiếu nại, gợi ý tài xế, cước mất. App tài xế: sổ chi phí. Ảnh xem trước khi gửi link.
// Chạy qua tests/e2e.js (ONLY=34 để chạy riêng mục này).
module.exports=async({nc,page,phone,ok,until,see,T,U})=>{
  console.log('34. Ghi chú nội bộ, khiếu nại, gợi ý tài xế, sổ chi phí');
  const ctx=await nc({viewport:{width:1280,height:900}}),a=await page(ctx,'admin.html');a.on('dialog',x=>x.accept(x.defaultValue()));await a.waitForSelector('#pw');
  await a.evaluate(()=>{const n=Date.now(),ph='0909123456',Z=VC.users();Z[ph]={ph,n:'Khách Quen',t:n,ref:'VC1',saved:[],pays:{wallet:0,links:[],cards:[],def:'Tiền mặt',tx:[]},vouchers:[],inbox:[],chat:[]};localStorage.vc_users=JSON.stringify(Z);
    const b={uid:ph,sn:'Khách Quen',sp:ph,vid:'bike',veh:'Xe máy',km:5,lines:[],pay:'Tiền mặt',manual:true,what:'Hộp',from:'Chợ Bến Thành, Quận 1',to:'b',drops:['b'],rcv:[{n:'B',p:'0912000001'}],chat:[]},p=[10.7725,106.698],q=[10.78,106.70];
    VC.saveOrders([{...b,id:'NB1',t:n-3e6,s:0,ts:[n-3e6],total:40000,sub:40000,gp:[p,q]},{...b,id:'NB2',t:n-864e5,s:1,ts:[n-864e5,n-864e5+6e4],total:70000,sub:70000,dId:'D1',drv:['Minh','59','0901000001','D1'],cancel:{t:n-864e5+12e4,by:'Khách',why:'Đổi ý: bận'}},
      ...[1,2,3].map(i=>({...b,id:'NC'+i,t:n-i*864e5,s:4,ts:[0,1,2,3,4].map(k=>n-i*864e5+k*6e5),total:100000,sub:100000,dId:'D1',drv:['Minh','59','0901000001','D1'],rate:{star:5,t:n-i*864e5+4e6},gp:[p,q]}))]);
    localStorage.vc_tickets=JSON.stringify([{id:'KN1',t:n,uid:ph,oid:'NC1',type:'Hàng hỏng',text:'Vỡ ly',st:'Mới'},{id:'KN2',t:n,uid:ph,oid:'NC2',type:'Giao trễ',text:'Trễ',st:'Mới'}]);
    const D=VC.drivers();D.forEach(d=>{d.on=d.id==='D1'});VC.saveDrivers(D)});
  await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForSelector('#tabs:not(.hide)');
  await a.click('[data-tab="ord"]');await a.click('[data-nb="o:NB2"]');const L=T(await a.locator('.qtL').innerText());
  ok(/Khách đặt đơn.*Tài xế đang đến lấy hàng.*Minh.*Huỷ đơn.*Khách: Đổi ý/.test(L),'dòng thời gian đơn đúng thứ tự',L);
  await a.click('#qtS');ok(await a.evaluate(()=>!VC.qt.data().n['o:NB2']),'ghi chú trống: không lưu');
  await a.fill('#qtX','Gọi lại <b>chiều</b>');await a.click('#qtS');ok(await see(a.locator('#qtB'),/Gọi lại <b>chiều<\/b>/,2000),'lưu ghi chú, chữ có thẻ HTML hiện nguyên');
  ok(!(await a.evaluate(()=>localStorage.vc_orders)).includes('Gọi lại'),'ghi chú không nằm trong đơn');
  await a.keyboard.press('Escape');ok(await until(a,()=>!document.getElementById('qtD').open)&&/\(1\)/.test(await a.locator('[data-nb="o:NB2"]').innerText()),'phím Esc đóng, nút hiện số ghi chú');
  await a.click('[data-tab="cus"]');await a.click('[data-nb="u:0909123456"]');ok(/Khách Quen/.test(await a.locator('#qtH').innerText()),'ghi chú khách');await a.click('#qtC');
  await a.click('[data-tab="drv"]');ok(await a.locator('[data-nb="d:D1"]').count()===1,'nút ghi chú tài xế');
  // Khiếu nại
  await a.click('[data-tab="tk"]');await a.fill('#rp1','đang gõ dở');await a.selectOption('#qm0','s0');ok(/đang kiểm tra với tài xế/.test(await a.locator('#rp0').inputValue()),'chọn câu mẫu: điền vào ô trả lời');
  await a.click('[data-qmau]');await a.fill('#qtX','Chào bạn, NVC đây');await a.click('#qtS');await a.click('#qtC');ok(await a.locator('#qm0 option',{hasText:'Chào bạn'}).count()===1,'thêm câu mẫu riêng');
  await a.selectOption('#qu_KN1','chu');await a.click('[data-qgv="KN1"]');ok(await see(a.locator('[data-qtg="KN1"]'),/Đã giao.*chu.*hạn/s,2000),'giao khiếu nại kèm hạn');
  ok(await a.locator('#rp1').inputValue()==='đang gõ dở','giao việc không làm mất chữ đang gõ ở khiếu nại khác');
  await a.click('[data-qtf="me"]');ok(await a.locator('#pTk .tk:visible').count()===1,'lọc Giao cho tôi');
  await a.evaluate(()=>{const x=JSON.parse(localStorage.vc_noibo);x.g['t:KN1'].due=1;localStorage.vc_noibo=JSON.stringify(x)});await a.reload();await a.waitForSelector('#tabs:not(.hide)');await a.click('[data-tab="tk"]');
  ok(/Quá hạn \(1\)/.test(await a.locator('#qtBar').innerText()),'đếm khiếu nại quá hạn');
  // Điều phối, báo cáo
  await a.click('[data-tab="disp"]');const W=T(await a.locator('[data-drow="NB1"] .qtW').innerText());ok(/^Minh: đang bật nhận đơn · .*đã giao 3 đơn cho khách này · ★ 5,0/.test(W),'gợi ý tài xế kèm lý do, khách quen lên đầu',W);
  await a.click('[data-tab="rep"]');ok(await see(a.locator('#pRep'),/Cước mất vì đơn huỷ trong 30 ngày: 70\.000 đ/,4000),'báo cáo: cước mất theo lý do huỷ');
  await ctx.close();
  // Tài xế
  const c2=await nc(phone),d=await page(c2,'driver.html');d.on('dialog',x=>x.accept());
  await d.fill('#ph','0901000001');await d.click('#go');await d.waitForTimeout(300);await d.fill('#otp',await d.textContent('#demoOtp'));await d.waitForTimeout(1200);
  await d.click('[data-t="earn"]');const inc=await d.evaluate(()=>VC.drvMonth('D1',VC.monthKey(Date.now())).inc);
  await d.click('#txAdd');ok(await d.evaluate(()=>!(VC.drivers().find(x=>x.id==='D1').cost||[]).length),'chưa nhập số tiền: không ghi');
  await d.fill('#txA','50.000');await d.click('#txAdd');ok(await until(d,()=>(VC.drivers().find(x=>x.id==='D1').cost||[])[0]?.a===50000),'ghi 50.000 đ tiền xăng');
  const want=await d.evaluate(v=>(v<0?'−':'')+VC.fmt(Math.abs(v)),inc-50000);ok(await d.locator('#txNet').innerText()===want,'còn lại = thu nhập trừ chi phí',[want,await d.locator('#txNet').innerText()]);
  await d.click('#txCost summary');await d.click('[data-txdel]');ok(await until(d,()=>!VC.drivers().find(x=>x.id==='D1').cost.length),'xoá khoản ghi nhầm');
  // Ảnh xem trước khi gửi link
  for(const f of ['index.html','track.html']){await d.goto(U+f);const u=await d.getAttribute('meta[property="og:image"]','content'),r=await d.request.get(U+u.split('/').pop());ok(u.startsWith('https://nvc68.com/')&&r.ok()&&(await r.body()).length<3e5,f+': có ảnh, mô tả khi gửi link')}
  await c2.close()};
