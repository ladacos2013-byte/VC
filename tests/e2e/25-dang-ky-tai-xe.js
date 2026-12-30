// Mục 25. Đăng ký làm tài xế: lối vào ở thanh dưới app khách, điền hồ sơ, xác nhận số, chờ duyệt, quản trị duyệt rồi đăng nhập được.
// Chạy qua tests/e2e.js (ONLY=25 để chạy riêng mục này).
module.exports=async({b,nc,page,phone,ok,see,until,shot,seed,T,ERR})=>{
  console.log('25. Đăng ký làm tài xế');
  const ctx=await nc(phone),c=await page(ctx,'index.html');await c.evaluate(seed);await c.reload();await c.waitForTimeout(1200);
  const nav=T(await c.locator('nav').innerText());
  ok(/Đặt xe/.test(nav)&&/Đơn hàng/.test(nav)&&/Tài khoản/.test(nav)&&/Làm tài xế/.test(nav),'thanh dưới app khách: Đặt xe, Đơn hàng, Tài khoản, Làm tài xế',nav);
  await c.click('#navDrv');await c.waitForURL(/driver\.html/);await c.waitForTimeout(800);
  const d=c;ok(await d.locator('#regCard').isVisible(),'bấm Làm tài xế: mở ngay màn đăng ký tài xế');
  ok(await d.evaluate(()=>location.search==='')&&await d.locator('#nav').isHidden(),'địa chỉ gọn lại, chưa hiện các tab của tài xế');
  await d.click('#rgo');ok(/họ và tên/i.test(await d.locator('#er').innerText()),'bỏ trống: nhắc nhập họ tên');
  await d.fill('#rn','Trần Văn Bình');await d.fill('#rph','0907777777');await d.selectOption('#rveh','c4');await d.fill('#rpl','51a-123.45');await d.fill('#ryr','2015');await d.fill('#rar','Bình Thạnh');await d.selectOption('#tkB','970436');await d.fill('#tkS','0071000999');await d.fill('#tkC','Tran Van Binh');
  await d.click('#rgo');ok(/Chụp thêm: Ảnh chân dung, CCCD mặt trước, CCCD mặt sau, Bằng lái xe, Đăng ký xe/.test(await d.locator('#er').innerText()),'chưa chụp: nhắc chụp chân dung và đủ giấy tờ');
  ok(await d.getAttribute('#rp_av','capture')==='user','ảnh chân dung mở camera trước (chụp kiểu ảnh thẻ)');
  const IMG=require('path').join(__dirname,'..','..','icon-512.png');
  for(const k of ['av','cf','cb','bl','dk'])await d.setInputFiles('#rp_'+k,IMG);await d.waitForTimeout(500);
  ok(await d.locator('.rpic.on img').count()===5,'chụp xong: hiện 5 ảnh xem trước');
  await d.click('#rgo');ok(/đồng ý/.test(await d.locator('#er').innerText()),'chưa đánh dấu cam kết: nhắc đồng ý');
  await d.check('#rok');await d.click('#rgo');await d.waitForTimeout(300);
  const code=await d.locator('#demoOtp').innerText();ok(/^\d{6}$/.test(code),'xác nhận số điện thoại bằng mã 6 số');
  await d.fill('#otp','000000'===code?'111111':'000000');await d.click('#ok');ok(/chưa đúng/.test(await d.locator('#er').innerText()),'sai mã: báo chưa đúng');
  await d.fill('#otp',code);await d.waitForTimeout(400);
  ok(await d.locator('#regDone').isVisible()&&/CCCD/.test(await d.locator('#regDone').innerText()),'gửi xong: báo NVC gọi lại, dặn mang giấy tờ');
  const r=await d.evaluate(()=>VC.drivers().find(x=>x.ph==='0907777777'));
  ok(r&&r.pend&&r.lock&&!r.on&&r.veh==='c4'&&r.plate==='51A-123.45'&&r.yr===2015&&r.reg.area==='Bình Thạnh'&&['av','cf','cb','bl','dk'].every(k=>/^data:image\/jpeg/.test(r.regPic[k])),'lưu hồ sơ chờ duyệt kèm ảnh chân dung và 4 ảnh giấy tờ (đang khoá, chưa nhận đơn)',{...r,regPic:Object.keys(r.regPic||{})});
  ok(await d.evaluate(()=>!VC.pickList('c4').some(p=>p.d.ph==='0907777777')),'chưa duyệt: khách không chọn được tài xế này');
  await d.click('#toSt');ok(await until(d,()=>document.querySelector('#rsRes')&&document.querySelector('#rsRes').dataset.st==='cho'),'gửi xong bấm Kiểm tra hồ sơ: báo đang chờ NVC duyệt');
  await d.fill('#rsPh','0904444444');await d.click('#rsGo');ok(await until(d,()=>document.querySelector('#rsRes').dataset.st==='none')&&await d.locator('#rsReg').count()===1,'số chưa đăng ký: báo chưa có hồ sơ, có nút đăng ký');
  await d.click('#rsBack');await d.fill('#ph','0907777777');await d.click('#go');
  ok(/chờ NVC duyệt/.test(await d.locator('#er').innerText()),'chưa duyệt: đăng nhập báo hồ sơ đang chờ duyệt');
  await d.fill('#ph','0906666666');await d.click('#go');await d.click('#erReg');
  ok(await d.locator('#regCard').isVisible()&&(await d.inputValue('#rph')).replace(/\D/g,'')==='0906666666','số chưa đăng ký: nút Đăng ký ngay điền sẵn số');
  // Quản trị duyệt
  const a=await ctx.newPage();await a.setViewportSize({width:1280,height:900});a.on('pageerror',e=>ERR.push('admin.html: '+e.message));a.on('dialog',x=>x.accept());
  await a.goto(d.url().replace(/driver\.html.*/,'admin.html'));await a.waitForTimeout(1200);
  await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForTimeout(2000);
  ok(await a.locator('#nAp').isVisible(),'tab Tài xế có số hồ sơ chờ duyệt');
  await a.click('[data-tab="drv"]');await a.waitForTimeout(400);
  const rc=T(await a.locator('#regCard').innerText());ok(/Hồ sơ đăng ký tài xế \(1\)/.test(rc)&&/Trần Văn Bình/.test(rc)&&/51A-123\.45/.test(rc)&&/Bình Thạnh/.test(rc),'quản trị thấy hồ sơ đăng ký',rc);
  ok(await a.locator('#regCard img.rgpic').count()===5&&/Chân dung/.test(await a.locator('#regCard .rgpics').innerText()),'quản trị xem trước ảnh chân dung và 4 ảnh giấy tờ');
  await a.locator('#regCard img.rgpic').first().click();ok(await a.locator('#regCard img.rgpic.big').count()===1,'bấm ảnh: phóng to để đọc');
  ok(await a.locator('#dr_'+r.id).count()===0,'hồ sơ chưa duyệt chưa nằm trong bảng tài xế');
  await shot(a,'25-duyet-tai-xe');
  await a.click(`#regCard [data-rgpdf="${r.id}"]`);await a.waitForTimeout(800);
  {const w=a.frameLocator('#hsPrint');ok(/Hồ sơ tài xế Trần Văn Bình/.test(await w.locator('title').textContent())&&await w.locator('img[alt="Ảnh chân dung"]').count()===1&&await w.locator('.pics img').count()===4&&/51A-123\.45/.test(await w.locator('body').innerText()),'in hồ sơ (PDF): ảnh chân dung, thông tin xe, 4 ảnh giấy tờ')}
  await a.click(`[data-rgok="${r.id}"]`);await a.waitForTimeout(400);
  ok(await a.evaluate(id=>{const x=VC.drivers().find(z=>z.id===id);return !x.pend&&!x.lock},r.id)&&await a.locator('#dr_'+r.id).count()===1,'duyệt: tài xế vào danh sách, hết khoá');
  ok(await until(a,()=>!!document.querySelector('#rsBox'))&&/đã được duyệt/.test(await a.inputValue('#rsMsg'))&&/driver\.html/.test(await a.inputValue('#rsMsg')),'duyệt xong: soạn sẵn tin báo tài xế qua Zalo, kèm link app');
  ok(await a.locator('#rsBox a[href="tel:0907777777"]').count()===1,'có nút gọi đúng số tài xế');await a.click('#rsX');
  ok(await a.locator(`[data-rgpdf="${r.id}"]`).count()===1,'bảng tài xế có nút in hồ sơ');
  await d.reload();await d.waitForTimeout(800);if(await d.locator('#toLogin').count())await d.click('#toLogin');
  await d.fill('#ph','0907777777');await d.click('#go');await d.waitForTimeout(300);await d.fill('#otp',await d.locator('#demoOtp').innerText());await d.waitForTimeout(1200);
  ok(await d.locator('#nav').isVisible(),'đã duyệt: tài xế đăng nhập được app');
  // Từ chối hồ sơ khác
  await a.evaluate(()=>{const D=VC.drivers();D.push({id:'D99',n:'Lê C',ph:'0905555555',plate:'59X1-111.11',veh:'bike',on:false,lock:true,pend:true,reg:{t:Date.now()}});VC.saveDrivers(D)});
  await a.click('[data-tab="dash"]');await a.click('[data-tab="drv"]');await a.waitForTimeout(300);await a.click('[data-rgno="D99"]');await a.waitForTimeout(300);
  ok(await a.evaluate(()=>!VC.drivers().some(x=>x.id==='D99')),'từ chối: xoá hồ sơ');
  ok(await until(a,()=>!!document.querySelector('#rsBox'))&&/chưa được duyệt\. Lý do: …/.test(await a.inputValue('#rsMsg'))&&/reg=1/.test(await a.inputValue('#rsMsg')),'từ chối xong: soạn sẵn tin báo lý do và link đăng ký lại');await a.click('#rsX');
  // Biểu tượng riêng cho app tài xế (khác app khách)
  {const fs=require('fs'),path=require('path'),R=path.join(__dirname,'..','..'),M=JSON.parse(fs.readFileSync(path.join(R,'manifest-driver.webmanifest'),'utf8')),C=JSON.parse(fs.readFileSync(path.join(R,'manifest.webmanifest'),'utf8'));
   const own=M.icons.every(i=>/^icon-d-/.test(i.src)&&fs.existsSync(path.join(R,i.src)))&&M.icons.some(i=>i.purpose==='maskable')&&!M.icons.some(i=>C.icons.some(j=>j.src===i.src));
   ok(own&&await d.evaluate(()=>document.querySelector('link[rel="apple-touch-icon"]').getAttribute('href')==='apple-touch-icon-d.png'&&document.querySelector('link[rel="icon"]').getAttribute('href')==='icon-d-192.png'),'app tài xế có biểu tượng riêng (màn hình chính, iPhone, tab trình duyệt)')}
  await ctx.close()};
