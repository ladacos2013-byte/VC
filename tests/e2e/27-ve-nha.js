// Mục 27. Tài xế nhận chuyến về nhà: đặt điểm về (nhà), bật "Đang về nhà" thì cuốc trả khách gần nhà hoặc cùng đường lên đầu, hoặc chỉ hiện cuốc đó.
// Chạy qua tests/e2e.js (ONLY=27 để chạy riêng mục này).
module.exports=async({nc,page,phone,ok,until,see,T})=>{
  console.log('27. Nhận chuyến về nhà');
  const ctx=await nc(phone),d=await page(ctx,'driver.html');
  await ctx.grantPermissions(['geolocation']);await ctx.setGeolocation({latitude:10.803,longitude:106.735}); // đứng ở nhà (Thảo Điền) lúc đặt điểm về
  await d.evaluate(()=>{localStorage.vc_settings=JSON.stringify({sim:false});const now=Date.now();
    const mk=(id,to,gb)=>({id,t:now,uid:'0909123456',sn:'A',sp:'0909123456',rn:'B',rp:'0912345678',from:'Chợ Bến Thành, Quận 1',to,drops:[to],vid:'bike',veh:'Xe máy',km:5,lines:[['Cước',40000]],sub:40000,total:40000,disc:0,pay:'cash',what:'Tài liệu',s:0,ts:[now],manual:true,gp:[[10.7725,106.698],gb],drv:null});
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
  ok(await until(d,()=>{const x=VC.drivers().find(y=>y.id==='D1').home;return x&&x.n==='Nhà ở Thảo Điền'&&x.p[0]===10.803&&!x.on}),'lưu điểm về vào hồ sơ tài xế, chưa bật');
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
  await d.click('#homeOff');
  ok(await until(d,()=>!document.getElementById('homeBar')&&!VC.drivers().find(y=>y.id==='D1').home.on),'tắt chế độ về nhà ngay trên tab Cuốc mới');
  ok((await ids()).join()==='VN1,VN2,VN3','tắt rồi: hiện lại đủ cuốc, thứ tự như cũ',await ids());
  await ctx.close();
};
