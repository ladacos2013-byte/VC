// Mục 37. App tài xế: lọc đơn, kiểm tra trước khi lấy, giao cho ai, giao không thành, ghi chú địa chỉ, báo đường, nút lớn.
// Chạy qua tests/e2e.js (ONLY=37 để chạy riêng mục này).
module.exports=async({nc,page,phone,ok,until,see,T,SH})=>{
  console.log('37. Lọc đơn, giao không thành, ghi chú địa chỉ, báo đường');
  const c=await nc({...phone,geolocation:{latitude:10.775,longitude:106.70},permissions:['geolocation']}),d=await page(c,'driver.html');d.on('dialog',x=>x.accept());
  await d.evaluate(()=>{const n=Date.now(),f=(id,x)=>({id,t:n-6e4,uid:'0909123456',sn:'Hoa',sp:'0909123456',vid:'bike',veh:'Xe máy',km:5,lines:[],pay:'Tiền mặt',manual:true,s:0,ts:[n-6e4],what:'Hộp',from:'12 Lê Lợi, Quận 1',to:'99 Hẻm Xanh',drops:['99 Hẻm Xanh'],rcv:[{n:'Lan',p:'0912000001'}],chat:[],total:100000,sub:100000,gp:[[10.7725,106.698],[10.80,106.72]],otp:['1234'],...x}),me={dId:'D1',drv:['Minh','59','0901000001','D1']};
    VC.saveOrders([f('L1',{total:20000}),f('L2',{cod:200000}),f('L3',{gp:[[11.2,107],[11.3,107]]}),f('R1',{...me,s:1,ts:[n,n],cod:2e6}),f('R2',{...me,s:3,ts:[n,n,n,n],okd:[true]}),f('R3',{...me,s:3,ts:[n,n,n,n]})]);const D=VC.drivers();D.find(x=>x.id==='D1').on=true;VC.saveDrivers(D);VC.setSetting('sim',false);localStorage.setItem(VC.K.dsess,JSON.stringify('D1'))});await d.reload();await d.waitForSelector('#nav:not(.hide)');
  await d.click('[data-t="new"]');const n=()=>d.locator('.job').count();ok(await n()===3&&!await d.locator('#chF').evaluate(e=>e.open),'chưa lọc: đủ 3 đơn');
  await d.click('#chF summary');await d.selectOption('[data-chf="min"]','30000');ok(await until(d,()=>document.querySelectorAll('.job').length===2)&&/đang ẩn 1 đơn/.test(await d.locator('#chF').innerText()),'lọc theo tiền: ẩn 1 đơn');
  await d.selectOption('[data-chf="k"]','nocod');ok(await until(d,()=>document.querySelectorAll('.job').length===1),'không ứng thu hộ');if(SH)await d.locator('#chF').screenshot({path:SH+'/37-loc.png'});
  await d.reload();await d.waitForSelector('#chF');ok(await n()===1,'mở lại app: giữ bộ lọc');await d.click('[data-ch="fx"]');ok(await until(d,()=>document.querySelectorAll('.job').length===3),'bỏ lọc');
  // Báo đường
  await d.click('[data-ch="ra"]');await d.fill('#rdX','Cầu <b>Sài Gòn</b>');await d.click('#rdY');ok(await see(d.locator('#chR'),/Ngập · Cầu <b>Sài Gòn<\/b>.*vừa xong/s,4000),'báo ngập: hiện trong thẻ, chữ có thẻ HTML hiện nguyên');if(SH)await d.locator('#chR').screenshot({path:SH+'/37-duong.png'});
  ok(await d.evaluate(()=>VC.ch.segKm([10.775,106.70],[10.7725,106.698],[10.80,106.72])<.7&&VC.ch.segKm([10.9,106.70],[10.7725,106.698],[10.80,106.72])>5),'khoảng cách tới đường đi');
  await d.click('[data-t="run"]');ok(/Ngập gần đường đi/.test(T(await d.locator('#tr_R1').innerText())),'thẻ chuyến: cảnh báo ngập gần đường đi');
  // Kiểm tra trước khi lấy
  const st=id=>d.evaluate(i=>VC.orders().find(o=>o.id===i).s,id);await d.click('#tr_R1 [data-step]');ok(await st('R1')===1,'đơn thu hộ lớn chưa kiểm tra đủ: không lấy hàng được');for(const i of [0,1,2])await d.check(`#ck_R1 [data-i="${i}"]`);await d.click('#tr_R1 [data-step]');ok(await st('R1')===1,'còn thiếu ảnh hàng');
  if(SH)await d.locator('#tr_R1').screenshot({path:SH+'/37-kiem-tra.png'});const png={name:'a.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGO4/+IOAAVNAqRW9JQaAAAAAElFTkSuQmCC','base64')};
  await d.setInputFiles('#pp_R1',png);await d.waitForSelector('#tr_R1 img[alt="Ảnh lúc lấy"]');await d.click('#tr_R1 [data-step]');ok(await st('R1')===2,'đủ 4 mục: lấy hàng được');
  // Giao cho ai
  await d.selectOption('#to_R2','2');await d.click('#tr_R2 [data-step]');ok(await st('R2')===3&&/chụp ảnh gói hàng/.test(await d.locator('#tr_R2').innerText()),'gửi bảo vệ mà chưa có ảnh: chưa hoàn tất được');
  await d.setInputFiles('#dp_R2',png);await d.waitForSelector('#tr_R2 img[alt="Ảnh lúc giao"]');await d.click('#tr_R2 [data-step]');ok(await st('R2')===4&&await d.evaluate(()=>VC.orders().find(o=>o.id==='R2').dto==='Bảo vệ, lễ tân'),'có ảnh: hoàn tất, lưu giao cho ai');
  // Giao không thành
  await d.click('[data-t="run"]');await d.click('[data-refuse="R3"]');ok(await d.locator('#rfY').isDisabled(),'chưa làm đủ bước: chưa hoàn hàng được');await d.evaluate(()=>document.addEventListener('click',e=>{if(e.target.closest('a[href^="tel:"]'))e.preventDefault()},true));
  await d.click('[data-fs="call"]');await d.click('[data-fs="msg"]');ok(await until(d,()=>{const o=VC.orders().find(o=>o.id==='R3');return o.fail[0].c.length===1&&/chưa liên lạc được/.test(o.chat[0].x)}),'gọi, nhắn người gửi: ghi lại');if(SH)await d.screenshot({path:SH+'/37-khong-thanh.png'});
  await d.evaluate(()=>{VC.updOrder('R3',o=>{o.fail[0].c=[Date.now()-4e5,Date.now()-3e5]})});await d.setInputFiles('#fsP',png);ok(await until(d,()=>!document.getElementById('rfY').disabled),'đủ 2 cuộc gọi, 5 phút, ảnh: mở nút hoàn hàng');
  await d.click('#rfY');ok(await until(d,()=>{const o=VC.orders().find(o=>o.id==='R3');return o.ret&&o.ret.why==='Không liên lạc được người nhận'&&!!o.dp}),'chuyển sang hoàn hàng');
  // Ghi chú địa chỉ
  await d.click('#tr_R1 [data-ch="an"]');await d.fill('#anX','gọi 0912 345 678');await d.click('#anY');ok(await d.locator('#anX').isVisible(),'không cho ghi số điện thoại');await d.fill('#anX','Hẻm trái <i>quán</i>');await d.click('#anY');ok(await see(d.locator('#tr_R1'),/Điểm giao: Hẻm trái <i>quán<\/i>/,3000),'ghi chú hiện ở thẻ chuyến');
  // Nút lớn
  await d.click('[data-t="me"]');await d.check('#glT');await d.click('[data-t="run"]');const h=await d.evaluate(()=>[Math.min(...[...document.querySelectorAll('#main .btn1,#main .btn2')].filter(e=>e.offsetHeight).map(e=>e.offsetHeight)),document.documentElement.scrollWidth-innerWidth]);ok(h[0]>=64&&h[1]<=0,'nút lớn: cao từ 64 px, không tràn ngang',h);if(SH)await d.screenshot({path:SH+'/37-gang.png'});await c.close()};
