// Mục 33. Đơn nhập dở, đổi chiều, giọng nói, điểm trùng, hàng cấm, lọc lịch sử + CSV, chiều ngược lại, lịch hẹn. Tài xế: app chỉ đường, tạm nghỉ, thu hộ lớn.
// Chạy qua tests/e2e.js (ONLY=33 để chạy riêng mục này).
module.exports=async({nc,page,phone,ok,until,see,T,U})=>{
  console.log('33. Đặt đơn nhanh, lịch sử đơn, tiện ích tài xế');
  const ctx=await nc({...phone,acceptDownloads:true}),ph='0909123456',V=(p,i)=>p.locator('#'+i).inputValue();
  await ctx.addInitScript(()=>{window.webkitSpeechRecognition=window.SpeechRecognition=class{start(){setTimeout(()=>this.onresult({results:[[{transcript:'12 lý tự trọng quận 1.'}]]}),50)}}});
  const c=await page(ctx,'index.html'),read=async d=>{const f=[];for await(const x of await d.createReadStream())f.push(x);return Buffer.concat(f).toString('utf8')};
  await c.evaluate(ph=>{const Z=JSON.parse(localStorage.vc_users||'{}');Z[ph]={ph,n:'Khách',t:Date.now(),ref:'VC1',saved:[],pays:{wallet:0,links:[],cards:[],def:'Tiền mặt',tx:[]},vouchers:[],inbox:[],chat:[]};localStorage.vc_users=JSON.stringify(Z);localStorage.setItem(VC.K.sess,JSON.stringify(ph));
    const L=VC.orders(),n=Date.now(),b={uid:ph,sn:'Khách',sp:ph,vid:'bike',veh:'Xe máy',km:5,lines:[],pay:'Tiền mặt',manual:true,dId:'D1',drv:['Minh','59','0901000001','D1'],s:4,ts:[n,n,n,n,n],what:'Tài liệu',from:'Chợ Bến Thành, Quận 1'};
    L.unshift({...b,id:'KH1',t:n,to:'Thảo Điền, Thủ Đức',drops:['Thảo Điền, Thủ Đức'],rcv:[{n:'=Trần Bình',p:'0912000001'}],total:50000,sub:50000},{...b,id:'KH2',t:n-1000,to:'Landmark 81, Bình Thạnh',drops:['Landmark 81, Bình Thạnh'],rcv:[{n:'Lê Hoa',p:'0912000002'}],total:30000,sub:30000},
      {...b,id:'KH3',t:n-70*864e5,to:'x',drops:['x'],rcv:[{n:'Cũ',p:'0912000003'}],total:20000,sub:20000},{...b,id:'KH4',t:n,s:0,ts:[n],dId:'',drv:null,at:n+5*36e5,to:'Quận 7',drops:['Quận 7'],rcv:[{n:'D',p:'0912000004'}],total:70000});VC.saveOrders(L)},ph);
  await c.reload();await c.waitForSelector('#khTools');
  ok(await c.locator('#khDraft').count()===0,'chưa nhập gì: không hỏi đơn dở');
  await c.click('[data-hear="from"]');ok(await until(c,()=>document.getElementById('from').value==='12 lý tự trọng quận 1'),'nói địa chỉ: điền vào ô lấy hàng');
  await c.fill('#to','Thảo Điền, Thủ Đức');await c.fill('#rn0','Trần Bình');await c.fill('#rp0','0912000001');await c.fill('#what','Hoa');await c.waitForTimeout(600);
  await c.reload();await c.waitForSelector('#khDraft');ok(/lý tự trọng.*Thảo Điền/.test(await c.locator('#khDraft').innerText()),'mở lại app: hỏi nhập tiếp đơn dở');
  await c.click('#khYes');ok(await V(c,'to')==='Thảo Điền, Thủ Đức'&&await V(c,'rn0')==='Trần Bình'&&await V(c,'what')==='Hoa'&&await c.locator('#khDraft').count()===0,'nhập tiếp: đủ địa chỉ, người nhận, loại hàng');
  await c.click('#khSwap');ok(await V(c,'from')==='Thảo Điền, Thủ Đức'&&await V(c,'to')==='12 lý tự trọng quận 1'&&await V(c,'rn0')==='Khách'&&await V(c,'sn')==='Trần Bình','đổi chiều: người nhận thành người gửi',[await V(c,'rn0')]);
  await c.click('#khSwap');ok(await V(c,'to')==='Thảo Điền, Thủ Đức'&&await V(c,'rn0')==='Trần Bình'&&await c.locator('#sn').count()===0,'đổi lần nữa: về như cũ');
  await c.fill('#from','thảo điền, thủ đức');ok(await see(c.locator('#khNear'),/trùng địa chỉ/,1500),'hai điểm trùng: nhắc ngay');
  await c.click('#go');ok(await see(c.locator('.sheet, #sh').last(),/Hai điểm trùng địa chỉ/,1500),'bấm đặt khi trùng điểm: hỏi lại');await c.evaluate(()=>closeSheet());await c.waitForTimeout(400);
  await c.fill('#from','Chợ Bến Thành, Quận 1');ok(await c.locator('#khNear').isHidden(),'sửa xong thì hết nhắc');
  await c.fill('#what','Bình ga mini');ok(await see(c.locator('#khBan'),/hàng cấm gửi: chất cháy nổ/,1500),'mô tả giống hàng cấm: nhắc');
  await c.fill('#what','Xăm hình, súng nước');await c.fill('#what','Bánh xăm');ok(await c.locator('#khBan').innerText()==='','chữ gần giống thì không nhắc nhầm');
  await c.fill('#what','Bình ga mini');const n0=await c.evaluate(()=>VC.orders().length);await c.click('#go');await c.waitForTimeout(400);ok(await c.evaluate(()=>VC.orders().length)===n0,'hàng cấm: chưa đặt khi chưa xác nhận');
  await c.click('#cfY');ok(await until(c,n=>VC.orders().length===n+1&&VC.orders()[0].banOk>0,n0),'xác nhận không phải hàng cấm: đặt được, đơn có ghi lại');
  await c.waitForTimeout(500);ok(await c.evaluate(()=>!localStorage.getItem('vc_draft')),'đặt xong: xoá đơn dở');
  // Lịch sử
  await c.click('nav [data-v="vOrders"]');await c.click('[data-seg="his"]');await c.waitForSelector('#khBar');
  ok(/80\.000/.test(await c.locator('#khMon').innerText())&&/3 đơn/.test(await c.locator('#khSum').innerText()),'tổng chi tháng này, số đơn',await c.locator('#khBar').innerText());
  await c.selectOption('#khM',{index:1});ok(await until(c,()=>document.querySelectorAll('#list .order').length===2),'lọc theo tháng');
  await c.fill('#khQ','tran binh');ok(await until(c,()=>document.querySelectorAll('#list .order').length===1&&document.activeElement.id==='khQ'),'tìm người nhận không cần dấu, giữ con trỏ');
  {const [d]=await Promise.all([c.waitForEvent('download'),c.click('#khCsv')]),t=await read(d);ok(/^\ufeffMã đơn/.test(t)&&t.trim().split('\r\n').length===2&&/KH1/.test(t)&&t.includes("'=Trần Bình"),'CSV đúng phần đang lọc, chặn công thức',t)}
  await c.fill('#khQ','khongco');ok(await until(c,()=>!!document.getElementById('khBar')&&document.querySelectorAll('#list .order').length===0),'không có kết quả: vẫn còn ô lọc');
  // Chiều ngược, lịch
  await c.evaluate(()=>track('KH4'));await c.waitForTimeout(600);{const [d]=await Promise.all([c.waitForEvent('download'),c.click('[data-act="cal"]')]),t=await read(d);ok(/DTSTART:\d{8}T\d{6}Z/.test(t)&&/TRIGGER:-PT30M/.test(t)&&/LOCATION:Chợ Bến Thành\\, Quận 1/.test(t),'đơn hẹn giờ: tạo lịch nhắc trước 30 phút',t)}
  await c.evaluate(()=>track('KH2'));await c.waitForTimeout(600);await c.click('[data-act="back"]');ok(await V(c,'from')==='Landmark 81, Bình Thạnh'&&await V(c,'to')==='Chợ Bến Thành, Quận 1'&&await V(c,'sn')==='Lê Hoa'&&await V(c,'rn0')==='Khách','đặt chiều ngược lại: điền sẵn đủ');
  await c.close();
  // Tài xế
  const d=await page(ctx,'driver.html');d.on('dialog',x=>x.dismiss());
  await d.fill('#ph','0901000001');await d.click('#go');await d.waitForTimeout(300);await d.fill('#otp',await d.textContent('#demoOtp'));await d.waitForTimeout(1200);
  await d.evaluate(()=>{const s=VC.drivers();s.find(x=>x.ph==='0901000001').on=true;VC.saveDrivers(s);const n=Date.now();VC.saveOrders([{id:'CO1',t:n,uid:'0909123456',sn:'K',sp:'0909123456',from:'Chợ Bến Thành, Quận 1',to:'b',drops:['b'],rcv:[{n:'B',p:'0912000000'}],vid:'bike',veh:'Xe máy',km:3,manual:true,s:0,ts:[n],lines:[],total:30000,sub:30000,cod:1500000,codFee:50000,codDrv:50000,what:'Hộp',pay:'Tiền mặt',otp:['1'],chat:[]}]);const u=VC.settings();VC.setSetting('sim',false)});
  await d.reload();await d.waitForTimeout(1200);
  ok(await see(d.locator('#main'),/Thu hộ lớn\./,2000),'đơn thu hộ lớn: nhắc mang đủ tiền',T(await d.locator('#main').innerText()).slice(0,200));
  if(await d.locator('[data-take="CO1"]').count()){await d.click('[data-take="CO1"]');await d.waitForTimeout(300);ok(await d.evaluate(()=>!VC.orders().find(o=>o.id==='CO1').dId),'không đủ tiền ứng: chưa nhận đơn')}else ok(false,'có nút nhận đơn');
  await d.click('#txRest [data-rest="30"]');ok(await until(d,()=>{const x=VC.drivers().find(z=>z.ph==='0901000001');return !x.on&&Math.round((x.rest.until-x.rest.t)/6e4)===30}),'tạm nghỉ 30 phút');
  await d.click('[data-t="me"]');await d.selectOption('#txNav','w');ok(await d.evaluate(()=>/^https:\/\/waze\.com\/ul\?ll=10\.5,106\.7&/.test(VC.tx.nav('a',[10.5,106.7]))&&/^https:\/\/waze\.com\/ul\?q=/.test(VC.tx.nav('a b'))),'chọn Waze: nút chỉ đường mở Waze');
  await d.evaluate(()=>VC.save('vc_nav','a'));ok(await d.evaluate(()=>/maps\.apple\.com\/\?daddr=10\.5,106\.7/.test(VC.tx.nav('a',[10.5,106.7]))),'Apple Maps');
  await ctx.close()};
