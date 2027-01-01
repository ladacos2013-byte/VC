// Mục 24. Chở người: khách 1 chuyến chưa xong, cảnh báo đừng huỷ chuyến, tài xế đang chở khách không nhận cuốc mới,
// đã đến điểm đón không trả chuyến được.
// Chạy qua tests/e2e.js (ONLY=24 để chạy riêng mục này).
module.exports=async({b,nc,page,phone,ok,see,until,shot,T})=>{
  console.log('24. Một chuyến chở người mỗi lần');
  const ctx=await nc(phone),c=await page(ctx,'index.html');
  const A='0909123456',SAFE=/Vì sự an toàn của bạn đừng hủy chuyến, cảm ơn\./;
  await c.evaluate(A=>{localStorage.vc_settings=JSON.stringify({sim:false});
    localStorage.vc_users=JSON.stringify({[A]:{ph:A,n:'Nguyễn Văn A',t:Date.now(),ref:'VC123456',saved:[],pays:{wallet:0,links:[],cards:[],def:'Tiền mặt',tx:[]},vouchers:[],inbox:[],chat:[],fav:[]}});
    localStorage.setItem(VC.K.sess,JSON.stringify(A));
    const mk=(id,o)=>({id,t:Date.now()-6e5,uid:A,sn:'Nguyễn Văn A',sp:A,rn:'Nguyễn Văn A',rp:A,from:'Chợ Bến Thành, Quận 1',to:'Nhà thờ Đức Bà, Quận 1',drops:['Nhà thờ Đức Bà, Quận 1'],
      kind:'ride',pax:1,what:'1 người',vid:'xm',veh:'Xe máy',km:2.1,pay:'Tiền mặt',manual:true,s:0,ts:[Date.now()-6e5],chat:[],otp:['4321'],total:25000,sub:25000,lines:[['Cước xe máy',25000]],...o});
    localStorage.vc_orders=JSON.stringify([mk('VC500001',{}),mk('VC500002',{uid:'0912000000',sp:'0912000000',sn:'Khách B',otp:['1111']})])},A);
  await c.reload();await c.waitForTimeout(1500);
  // Đang chờ tài xế: mọi trang luôn hiện mã lên xe kèm lời nhắc đừng huỷ
  const rb=async()=>(await c.locator('#rideBar').isVisible())?T(await c.locator('#rideBar').innerText()):'';
  ok(!(await rb()),'đang tìm tài xế: chưa hiện thanh nhắc');
  await c.evaluate(()=>track('VC500001'));await c.waitForTimeout(600);
  ok(!SAFE.test(await c.locator('#otpBox').innerText())&&/4321/.test(await c.locator('#otpBox').innerText()),'đang tìm tài xế: trang chuyến có mã lên xe, chưa có câu nhắc');
  ok(await c.evaluate(()=>document.querySelector('#vTrack').firstElementChild.id==='otpBox'),'mã lên xe nằm trên cùng trang theo dõi chuyến');
  await c.click('[data-act="cancel"]');await c.waitForTimeout(300);ok(!SAFE.test(await c.locator('#shBody').innerText()),'đang tìm tài xế: bấm Huỷ chưa có câu nhắc');
  await c.click('#crN');await c.waitForTimeout(300);await c.click('nav [data-v="vBook"]');await c.waitForTimeout(300);ok(await c.locator('#bar').isVisible(),'đang tìm tài xế: tab đầu vẫn là trang đặt');
  await c.evaluate(()=>VC.updOrder('VC500001',o=>{o.s=1;o.dId='D2';o.drv=['Hùng','59-X2','0901000002','D2']}));
  const xe=()=>until(c,()=>!document.querySelector('#vTrack').classList.contains('hide')&&/VC500001/.test(document.querySelector('#tCode').textContent)&&document.querySelector('#bar').classList.contains('hide')&&/Xe của bạn/.test(document.querySelector('nav button.on').textContent),null,5000);
  ok(await xe(),'đang ở trang đặt xe mà tài xế nhận: tự chuyển sang bản đồ xe đang tới');
  await c.click('nav [data-v="vOrders"]');await c.click('nav [data-v="vBook"]');ok(await xe(),'bấm tab đầu: vào thẳng chuyến, không hiện nút Đặt xe');await c.reload();ok(await xe(),'mở lại app: vào thẳng chuyến');
  await c.click('#gapN');await c.waitForTimeout(1500);ok(await c.evaluate(()=>!document.querySelector('#vBook').classList.contains('hide')&&document.querySelector('#svc [data-svc=goods]').classList.contains('on')),'cần gửi hàng: sang được trang Giao hàng và không bị kéo về');await c.locator('#svc [data-svc=ride]').click();ok(await xe(),'bấm Đặt xe đi lại lúc đang có chuyến: về bản đồ xe');await c.click('#gapN');await c.waitForTimeout(1800);
  let t=await rb();ok(SAFE.test(t)&&/Mã lên xe/.test(t)&&/4321/.test(t),'tài xế đã nhận chuyến: trang đặt xe luôn hiện mã lên xe 4321 và "Vì sự an toàn của bạn đừng hủy chuyến, cảm ơn."',t);
  await c.click('nav [data-v="vOrders"]');await c.waitForTimeout(300);ok(/4321/.test(await rb()),'trang Đơn hàng: vẫn hiện');
  await c.click('nav [data-v="vMe"]');await c.waitForTimeout(300);ok(/4321/.test(await rb()),'trang Tài khoản: vẫn hiện');
  await c.click('#rideBar');await c.waitForTimeout(600);ok(await c.evaluate(()=>!document.querySelector('#vTrack').classList.contains('hide')&&/VC500001/.test(document.querySelector('#vTrack').textContent))&&!(await rb()),'bấm vào thanh nhắc: mở chuyến (trang chuyến đã có mã, không lặp lại)');
  await c.click('nav [data-v="vBook"]');await c.waitForTimeout(300);
  await c.evaluate(()=>VC.updOrder('VC500001',o=>{o.s=0;delete o.dId;delete o.drv}));await c.waitForTimeout(1800);ok(!(await rb()),'tài xế trả chuyến, đang tìm lại tài xế: thanh nhắc ẩn');
  // Đặt chuyến thứ hai: bị chặn
  await c.click('nav [data-v="vBook"]');
  await c.locator('[data-svc="ride"]').first().click();await c.waitForTimeout(400);
  await c.fill('#from','Chợ Bến Thành, Quận 1');await c.fill('#to','Nhà thờ Đức Bà, Quận 1');await c.locator('#to').blur();await c.waitForTimeout(300);
  for(let i=0;i<3;i++)await c.click('#go'); // Đi đâu, Chọn xe, Xác nhận
  await c.waitForTimeout(600);
  const sh=T(await c.locator('#shBody').innerText().catch(()=>''));
  ok(/Bạn đang có 1 chuyến chưa xong/.test(sh)&&/VC500001/.test(sh),'đã có 1 chuyến chưa xong: không đặt được chuyến chở người thứ hai',sh.slice(0,120));
  ok(await c.evaluate(A=>VC.orders().filter(o=>o.uid===A&&VC.rideOpen(o)).length,A)===1,'vẫn chỉ có 1 chuyến');
  await c.click('#orY');await c.waitForTimeout(500);ok(/VC500001/.test(await c.locator('body').innerText()),'bấm Xem chuyến mở đúng chuyến đang có');
  // Tài xế đã nhận chuyến, khách đang chờ: cảnh báo đừng huỷ
  await c.evaluate(()=>VC.updOrder('VC500001',o=>{o.s=1;o.dId='D2';o.drv=['Hùng','59-X2','0901000002','D2']}));await c.waitForTimeout(1800);
  ok(await until(c,()=>/Vì sự an toàn của bạn đừng hủy chuyến/.test(document.querySelector('#otpBox').textContent),null,6000),'tài xế đã nhận chuyến: trang chuyến hiện "Vì sự an toàn của bạn đừng hủy chuyến, cảm ơn."');
  await c.click('[data-act="cancel"]');await c.waitForTimeout(300);
  ok(SAFE.test(await c.locator('#shBody').innerText())&&await c.locator('#crY').count()===1,'bấm Huỷ: nhắc lại cảnh báo, khách vẫn huỷ được nếu muốn');
  await c.click('#crN');await c.waitForTimeout(300);
  await c.evaluate(()=>VC.updOrder('VC500001',o=>{o.s=0;delete o.dId;delete o.drv}));
  ok(await c.evaluate(A=>{const o={id:'X',uid:A,kind:'ride',manual:true,s:0,at:Date.now()+5*3600e3};return !VC.rideOpen({...o,cancel:{t:1}})&&VC.rideOpen(o)},A),'chuyến hẹn giờ cũng tính là chưa xong, chuyến đã huỷ thì không');
  // Tài xế Minh (D1, xe máy) nhận chuyến
  const d=await page(ctx,'driver.html');await d.fill('#ph','0901000001');await d.click('#go');await d.waitForTimeout(300);await d.fill('#otp',await d.textContent('#demoOtp'));await d.waitForTimeout(1500);
  await d.click('[data-t="new"]');await d.waitForTimeout(300);
  {const pm=await d.evaluate(()=>Notification.permission);
   if(pm==='denied')ok(/Thông báo đang bị chặn/.test(await d.locator('#main').innerText()),'thông báo bị chặn: tab Đơn mới chỉ cách mở lại ngay đầu trang');
   else ok(await d.locator('#permGo').count()===1&&/Bật thông báo để không lỡ đơn/.test(await d.locator('#main').innerText()),'chưa cho phép thông báo: tab Đơn mới nhắc bật ngay đầu trang');
   await ctx.grantPermissions(['notifications']);await d.evaluate(()=>app());await d.waitForTimeout(200);
   ok(await d.locator('#permGo').count()===0,'đã cho phép thông báo: hết nhắc')}
  ok(await d.evaluate(()=>{const j=document.querySelector('#main .job'),g=document.querySelector('#main .goal');return !!j&&!!g&&(!!(j.compareDocumentPosition(g)&Node.DOCUMENT_POSITION_FOLLOWING))}),'tab Đơn mới: đơn mới nằm trên thẻ mục tiêu');
  await d.click('[data-take="VC500001"]');await d.waitForTimeout(600);
  ok(await d.evaluate(()=>VC.orders().find(o=>o.id==='VC500001').dId)==='D1','tài xế nhận chuyến');
  await d.click('[data-t="new"]');await d.waitForTimeout(400);
  const nw=T(await d.locator('#main').innerText());
  ok(/Bạn đang chạy chuyến VC500001/.test(nw)&&/Cuốc mới chỉ hiện để bạn biết/.test(nw),'đang chạy chuyến: cuốc mới chỉ hiện thông báo',nw.slice(0,160));
  ok(await d.locator('[data-take="VC500002"]').count()===0&&/Đang chở khách/.test(nw),'không có nút nhận cuốc mới');
  await d.evaluate(()=>{const b=document.createElement('button');b.dataset.take='VC500002';document.getElementById('main').append(b);b.click();b.remove()});await d.waitForTimeout(400);
  ok(!(await d.evaluate(()=>VC.orders().find(o=>o.id==='VC500002').dId)),'bấm nhận bằng cách khác cũng bị chặn');
  // Trả chuyến: được trước khi đến điểm đón, không được sau khi bấm Đã đến điểm đón
  await d.click('[data-t="run"]');await d.waitForTimeout(400);
  ok(await d.locator('[data-drop="VC500001"]').count()===1,'chưa đến điểm đón: còn nút Trả chuyến');
  ok(await d.evaluate(()=>{const c=document.querySelector('#tr_VC500001'),b=c&&c.querySelector('.board');return !!b&&/Hỏi khách mã lên xe/.test(b.textContent)&&!!(b.compareDocumentPosition(c.querySelector('.steps'))&Node.DOCUMENT_POSITION_FOLLOWING)}),'ô hỏi mã lên xe nằm trên cùng thẻ chuyến');
  await d.click('[data-arr="VC500001"]');await d.waitForTimeout(500);
  ok(await d.locator('[data-drop="VC500001"]').count()===0&&/không trả chuyến được/.test(await d.locator('#main').innerText()),'đã đến điểm đón: hết nút Trả chuyến');
  await d.evaluate(()=>{const b=document.createElement('button');b.dataset.drop='VC500001';document.getElementById('main').append(b);b.click();b.remove()});await d.waitForTimeout(400);
  ok(await d.evaluate(()=>VC.orders().find(o=>o.id==='VC500001').dId)==='D1','bấm trả chuyến bằng cách khác cũng bị chặn');
  // Khách lên xe (nhập mã), chở xong thì nhận được cuốc mới
  await d.evaluate(()=>VC.updOrder('VC500001',o=>{o.s=2;o.ts=[...o.ts,Date.now()]}));await d.evaluate(()=>app());await d.waitForTimeout(300);
  ok(await d.locator('[data-drop="VC500001"]').count()===0&&!!(await d.evaluate(()=>VC.drvBusy('D1'))),'khách đã lên xe: vẫn đang bận, không trả chuyến');
  ok(await d.evaluate(()=>{const c=document.querySelector('#tr_VC500001'),b=c&&c.querySelector('.startb');return !!b&&/Bắt đầu chuyến đi/.test(b.textContent)&&!!(b.compareDocumentPosition(c.querySelector('.steps'))&Node.DOCUMENT_POSITION_FOLLOWING)}),'khách đã lên xe: nút Bắt đầu chuyến đi nằm trên cùng thẻ chuyến');
  await d.evaluate(()=>VC.updOrder('VC500001',o=>{o.s=3;o.ts=[...o.ts,Date.now()]}));await d.evaluate(()=>app());await d.waitForTimeout(300);
  ok(await d.evaluate(()=>{const c=document.querySelector('#tr_VC500001'),b=c&&c.querySelectorAll('[data-step]');return b.length===1&&b[0].classList.contains('endb')&&/Kết thúc chuyến, khách đã xuống xe/.test(b[0].textContent)&&!!(b[0].compareDocumentPosition(c.querySelector('.steps'))&Node.DOCUMENT_POSITION_FOLLOWING)}),'đang chở: nút Kết thúc chuyến nằm trên cùng thẻ chuyến (chỉ một nút)');
  await d.evaluate(()=>VC.updOrder('VC500001',o=>{o.s=4;o.ts=[...o.ts,Date.now()]}));await d.waitForTimeout(400);
  ok(!(await d.evaluate(()=>VC.drvBusy('D1'))),'kết thúc chuyến: hết bận');
  await d.click('[data-t="run"]');await d.waitForTimeout(400);
  ok(await d.evaluate(()=>{const m=document.querySelector('#main');return !!document.querySelector('#crCard')&&m.lastElementChild.id==='crCard'}),'thẻ Chấm điểm khách nằm dưới cùng tab Chuyến đang chạy');
  // Chuyến hẹn còn xa không làm tài xế bận
  ok(!(await d.evaluate(()=>VC.drvBusy('D1',[{id:'Y',dId:'D1',kind:'ride',manual:true,s:1,at:Date.now()+5*3600e3}]))),'nhận trước chuyến hẹn còn xa: vẫn nhận được cuốc khác');
  // Thông báo đơn mới có nút Nhận / Bỏ qua
  const mk=(id)=>d.evaluate(id=>{const L=VC.orders();L.unshift({...L.find(o=>o.id==='VC500002'),id,t:Date.now(),uid:'0913000000',sp:'0913000000'});VC.saveOrders(L)},id);
  await d.evaluate(()=>VC.cashOkSet('VC500001','Tài xế'));
  await mk('VC500003');
  ok(await until(d,()=>!!document.querySelector('.nbn [data-na="take"]'),null,8000),'thông báo chuyến mới có nút Nhận chuyến và Bỏ qua');
  ok(await d.evaluate(()=>VC.ring.on),'có chuyến mới: chuông kêu lặp lại tới khi tài xế bấm');
  ok(/Nhận chuyến/.test(await d.locator('.nbn').innerText())&&await d.locator('.nbn [data-na="skip"]').count()===1,'nút ghi "Nhận chuyến", "Bỏ qua"');
  await d.click('.nbn [data-na="take"]');await d.waitForTimeout(600);
  ok(await d.evaluate(()=>VC.orders().find(o=>o.id==='VC500003').dId)==='D1','bấm Nhận chuyến ngay trên thông báo: nhận được chuyến');
  ok(!(await d.evaluate(()=>VC.ring.on)),'bấm Nhận: tắt chuông');
  await mk('VC500004');
  ok(await until(d,()=>/đang chở khách/.test(document.querySelector('.nbn')?.textContent||''),null,8000)&&await d.locator('.nbn [data-na]').count()===0,'đang chở khách: thông báo chỉ để biết, không có nút nhận');
  await d.evaluate(()=>{VC.updOrder('VC500003',o=>{o.s=4});VC.cashOkSet('VC500003','Tài xế')});
  await d.goto(d.url().replace(/driver\.html.*/,'driver.html')+'?go=new&oid=VC500004&act=take');await d.waitForTimeout(1500);
  ok(await d.evaluate(()=>VC.orders().find(o=>o.id==='VC500004').dId)==='D1'&&!(await d.evaluate(()=>/act=/.test(location.search))),'bấm Nhận trên thông báo điện thoại: mở app và nhận luôn');
  await d.evaluate(()=>VC.updOrder('VC500004',o=>{o.s=4}));
  await c.waitForTimeout(1800);ok(!(await rb()),'khách đã lên xe / chuyến xong: thanh nhắc tự ẩn');
  // Khách: chuyến xong thì đặt được chuyến mới
  ok(await c.evaluate(A=>!VC.custRide(A),A),'chuyến cũ xong: khách đặt được chuyến mới');
  await ctx.close()};
