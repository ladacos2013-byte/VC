// Mục 29. Bảng giá: giá cuối tuần, cảnh báo giá/km thấp hơn chi phí, xuất / nhập file, so sánh hai bảng giá; app khách: cách tính giá, đặt hẹn giờ trước khi tăng cước.
// Chạy qua tests/e2e.js (ONLY=29 để chạy riêng mục này).
module.exports=async({nc,page,phone,ok,until,see,T,U})=>{
  console.log('29. Bảng giá, cách tính giá');
  const ctx=await nc({acceptDownloads:true}),a=await ctx.newPage();
  await a.goto(U+'admin.html');await a.waitForSelector('#pw');await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForSelector('#tabs:not(.hide)');
  await a.click('[data-tab="price"]');await a.waitForSelector('[data-p="xe.bike.giaMoiKm"]');
  // Giá cuối tuần: xem thử ngay dưới bảng xem giá
  await a.fill('[data-p="cuoiTuan.t7PhanTram"]','20');await a.fill('[data-p="cuoiTuan.cnPhanTram"]','30');
  ok(await see(a.locator('#wkPrev'),/^Cuối tuần: thứ 7 \+20%, Chủ nhật \+30%\. Xe máy 5 km giờ thường: thứ 7 .+ đ, Chủ nhật .+ đ\.$/),'Bảng giá: giá thứ 7, Chủ nhật hiện ngay ở phần xem thử giá',await a.locator('#wkPrev').innerText());
  // Giá mỗi km thấp hơn chi phí xăng, khấu hao: cảnh báo khi lưu
  await a.fill('[data-p="xe.bike.giaMoiKm"]','1000');await a.click('#saveBtn');
  ok(await see(a.locator('#costWarn'),/Giá mỗi km thấp hơn chi phí xăng, khấu hao: Xe máy: 1\.000 đ\/km < 1\.500 đ\/km/),'lưu bảng giá: cảnh báo loại xe có giá mỗi km thấp hơn chi phí');
  await a.fill('[data-p="xe.bike.giaMoiKm"]','5000');await a.click('#saveBtn');ok(!(await a.locator('#costWarn').count()),'giá đủ cao: hết cảnh báo');
  // Xuất ra file
  const [dl]=await Promise.all([a.waitForEvent('download'),a.click('#cfgExp')]),J=JSON.parse(require('fs').readFileSync(await dl.path(),'utf8'));
  ok(/^gia-cuoc-\d{4}-\d\d-\d\d\.json$/.test(dl.suggestedFilename())&&J.xe.bike.giaMoiKm===5000&&J.cuoiTuan.t7PhanTram===20,'Xuất ra file: tải file JSON bảng giá đang sửa',dl.suggestedFilename());
  // Nhập từ file: file hỏng, file sai giá thì không nạp; file đúng thì xem trước rồi mới dùng
  const put=(n,s)=>a.setInputFiles('#cfgImpF',{name:n,mimeType:'application/json',buffer:Buffer.from(s)});
  await put('hong.json','{khong phai json');ok(await see(a.locator('#cfgImpBad'),/File không đọc được/),'Nhập từ file: file không phải JSON thì báo, không nạp');
  {const B=structuredClone(J);B.xe.bike.giaMoCua=-5;await put('sai.json',JSON.stringify(B));ok(await see(a.locator('#cfgImpBad'),/File có 1 chỗ chưa đúng, chưa nạp:[\s\S]*xe\.bike\.giaMoCua/),'file có giá âm: liệt kê chỗ sai, không nạp')}
  {const B=structuredClone(J);B.xe.bike.giaMoiKm=7000;await put('moi.json',JSON.stringify(B));
   ok(await see(a.locator('#cfgImpOk'),/Xem trước file moi\.json[\s\S]*Cước 5 km \(giờ thường\): Xe máy[\s\S]*1 mục khác nhau[\s\S]*Giá mỗi km tiếp theo \(đ\)[\s\S]*5\.000\s+7\.000/),'file đúng: xem trước khác gì bảng đang sửa',T(await a.locator('#cfgImp').innerText()));
   ok(await a.inputValue('[data-p="xe.bike.giaMoiKm"]')==='5000','chưa bấm Dùng: các ô chưa đổi');
   await a.click('#cfgImpGo');ok(await a.inputValue('[data-p="xe.bike.giaMoiKm"]')==='7000'&&/thay đổi chưa lưu/.test(await a.textContent('#stat')),'bấm Dùng bảng giá này: nạp vào các ô, chờ bấm Lưu')}
  // So sánh hai bảng giá: đang dùng với đang sửa
  await a.click('#cfgCmpB');await a.selectOption('#cmpA','1');await a.selectOption('#cmpB','0');
  ok(await see(a.locator('#cmpOut'),/Xe máy [\d.]+ đ → [\d.]+ đ[\s\S]*mục khác nhau[\s\S]*Giá mỗi km tiếp theo \(đ\)[\s\S]*Thứ 7 tăng thêm/),'So sánh hai bảng giá: liệt kê mục khác nhau, cước 5 km',T(await a.locator('#cmpOut').innerText()));
  await a.selectOption('#cmpB','1');ok(await see(a.locator('#cmpOut'),/Hai bảng giá giống nhau/),'cùng một bảng giá: báo giống nhau');
  await a.close();
  // App khách: bấm Cách tính giá
  const c=await page(ctx,'index.html');
  await c.fill('#from','Chợ Bến Thành, Quận 1');await c.fill('#to','Landmark 81, Bình Thạnh');await c.locator('#to').blur();await c.waitForTimeout(400);await c.click('#go');
  await c.click('#howB');
  const H=await c.evaluate(()=>{const x=VC.custPrice();return {t:document.getElementById('howT').innerText,p:VC.fmt(x.p),b:VC.fmt(x.b),k:x.k}});
  ok(new RegExp(`Giá mở cửa \\(gồm ${H.k} km đầu\\)\\s+${H.b.replace(/\./g,'\\.')}`).test(H.t)&&/km tiếp theo/.test(H.t)&&new RegExp(`Cước\\s+${H.p.replace(/\./g,'\\.')}$`).test(H.t.trim()),'app khách: Cách tính giá hiện giá mở cửa, km tiếp theo, tổng bằng giá xe',H);
  ok(await c.getAttribute('#howB','aria-expanded')==='true','nút Cách tính giá báo đang mở (trợ năng)');
  // Thứ 7: cước tăng thêm, có dòng riêng trong cách tính
  {const r=await c.evaluate(()=>{const CFG=VC.custCfg();CFG.cuoiTuan={t7PhanTram:10,cnPhanTram:0};document.querySelector('#when [data-w="later"]').click();const t=new Date(Date.now()+864e5);while(t.getDay()!==6)t.setDate(t.getDate()+1);t.setHours(10,30,0,0);
     const z=new Date(t-t.getTimezoneOffset()*6e4).toISOString().slice(0,16),i=document.getElementById('at');i.value=z;i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}));VC.custRender();
     const p=VC.custPrice().p,tx=document.getElementById("howT").innerText;CFG.cuoiTuan={t7PhanTram:0,cnPhanTram:0};const q=VC.custPrice().p;VC.custRender();return {t:tx,p,q}});
   ok(/Thứ 7 \+10%\s+\+[\d.]+ đ/.test(r.t)&&Math.abs(r.p/r.q-1.1)<1e-9,'đặt hẹn vào thứ 7: cước +10%, cách tính có dòng Thứ 7',r)}
  // Sắp tăng cước: nút Đặt chuyến hẹn giờ ngay
  await c.evaluate(()=>{document.querySelector('#when [data-w="now"]').click();VC.srv=VC.srv||{};VC.srv.cfgNext=()=>({at:Date.now()+3*36e5,pct:8});VC.custSoon()});
  ok(await see(c.locator('#cfgSoon'),/cước tăng khoảng 8%/)&&!(await c.locator('#soonGo').count()),'giao hàng không có mục chọn giờ: chỉ báo sắp tăng cước');
  await c.evaluate(()=>{setSvc('ride');VC.custSoon()});
  ok(await see(c.locator('#cfgSoon'),/cước tăng khoảng 8%\. Đặt trước giờ đó vẫn tính giá hiện tại\. Đặt chuyến hẹn giờ ngay/),'sắp tăng cước: có nút Đặt chuyến hẹn giờ ngay');
  await c.click('#soonGo');ok(await until(c,()=>VC.custWhen()==='later'&&document.activeElement&&document.activeElement.id==='at'),'bấm: chuyển sang hẹn giờ, con trỏ ở ô chọn giờ');
  ok(!(await c.locator('#soonGo').count()),'đang hẹn giờ: không hiện nút nữa');
  await ctx.close();
};
