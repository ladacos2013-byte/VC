// Mục 28. Dùng hoàn toàn bằng bàn phím: chỉ phím Tab, gõ chữ và Enter (không chuột, không chạm).
// Khách đặt đơn → tài xế nhận đơn → quản trị duyệt hồ sơ tài xế mới. Chỗ nào Tab không tới được là lỗi trợ năng.
// Chạy qua tests/e2e.js (ONLY=28 để chạy riêng mục này).
module.exports=async({nc,page,phone,ok,until,T})=>{
  console.log('28. Dùng hoàn toàn bằng bàn phím');
  // Nhấn Tab tới khi ô đang chọn khớp sel (tối đa max lần). Trả về số lần nhấn, không tới được thì 0
  const tabTo=async(p,sel,max=300)=>{for(let i=1;i<=max;i++){await p.keyboard.press('Tab');if(await p.evaluate(s=>{const a=document.activeElement;return !!a&&a!==document.body&&a.matches(s)},sel))return i}return 0};
  const type=async(p,sel,txt)=>{const n=await tabTo(p,sel);if(n)await p.keyboard.type(txt);return n};
  // Ô đang chọn phải có viền nhìn thấy được (outline hoặc box-shadow), không thì người dùng bàn phím không biết mình đang ở đâu
  const ring=p=>p.evaluate(()=>{const a=document.activeElement,s=getComputedStyle(a);return (s.outlineStyle!=='none'&&parseFloat(s.outlineWidth)>0)||(s.boxShadow&&s.boxShadow!=='none')});
  const ctx=await nc(phone),c=await page(ctx,'index.html');
  await c.evaluate(()=>{localStorage.vc_settings=JSON.stringify({sim:false})});await c.reload();await c.waitForTimeout(1500);
  // 1. Khách đặt đơn
  ok(await type(c,'#rn0','Trần Phím')&&await type(c,'#rp0','0912345678'),'khách: Tab tới ô tên và số người nhận, gõ được');
  ok(await tabTo(c,'#go')&&await ring(c),'khách: Tab tới nút Đặt giao hàng, nút có viền khi đang chọn');
  await c.keyboard.press('Enter');
  ok(await until(c,()=>!!document.querySelector('#lgPh'))&&await type(c,'#lgPh','0909123456')&&await tabTo(c,'#lgGo'),'khách: hộp đăng nhập mở, Tab tới ô số điện thoại và nút gửi mã');
  await c.keyboard.press('Enter');
  ok(await until(c,()=>!!document.querySelector('#demoOtp'))&&await type(c,'#otpIn',await c.locator('#demoOtp').textContent()),'khách: gõ mã OTP bằng bàn phím');
  if(await until(c,()=>!!document.querySelector('#suN'),null,2500)){ok(await type(c,'#suN','Nguyễn Phím')&&await tabTo(c,'#suGo'),'khách mới: gõ tên, Tab tới nút xong');await c.keyboard.press('Enter')}
  ok(await until(c,()=>VC.orders().some(o=>o.uid==='0909123456'&&o.rcv&&o.rcv[0]&&o.rcv[0].n==='Trần Phím')),'khách: đặt xong đơn chỉ bằng bàn phím');
  const id=await c.evaluate(()=>VC.orders().find(o=>o.rcv&&o.rcv[0]&&o.rcv[0].n==='Trần Phím').id);
  // 2. Tài xế nhận đơn
  const d=await page(ctx,'driver.html');await d.waitForTimeout(800);
  ok(await type(d,'#ph','0901000001')&&await tabTo(d,'#go'),'tài xế: Tab tới ô số điện thoại và nút đăng nhập');await d.keyboard.press('Enter');
  ok(await until(d,()=>!!document.querySelector('#demoOtp'))&&await type(d,'#otp',await d.textContent('#demoOtp')),'tài xế: gõ mã OTP bằng bàn phím');
  await until(d,()=>!document.querySelector('nav').classList.contains('hide'));await d.evaluate(()=>{localStorage.setItem('vc_tour_d','1');document.getElementById('tour')?.remove()});
  ok(await tabTo(d,'nav [data-t="new"]')&&await ring(d),'tài xế: Tab tới tab Đơn mới, có viền khi đang chọn');await d.keyboard.press('Enter');
  ok(await until(d,id=>!!document.querySelector(`[data-take="${id}"]`),id)&&await tabTo(d,`[data-take="${id}"]`,400),'tài xế: Tab tới nút Nhận đơn của đơn vừa đặt');await d.keyboard.press('Enter');
  ok(await until(c,id=>VC.stage(VC.orders().find(x=>x.id===id))===1,id),'tài xế: nhận đơn bằng phím Enter');
  // 3. Quản trị duyệt hồ sơ tài xế mới
  await d.evaluate(()=>{const D=VC.drivers();D.push({id:'D90',n:'Lê Bàn Phím',ph:'0907770001',plate:'59-K1 111.11',veh:'bike',on:false,lock:true,pend:true,reg:{t:Date.now()},own:{loai:'canhan'}});VC.saveDrivers(D)});
  const a=await ctx.newPage();await a.setViewportSize({width:1280,height:900});a.on('dialog',x=>x.accept());await a.goto(d.url().replace(/driver\.html.*/,'admin.html'));await a.waitForSelector('#pw');
  let g=1;for(const [s,v] of [['#pw','matkhau1'],['#pw2','matkhau1'],['#ra','abc'],['#rpin','123456'],['#rph','0912345678'],['#rem','a@b.vn']])if(!await type(a,s,v))g=0;
  ok(g&&await tabTo(a,'#pgo'),'quản trị: Tab qua các ô tạo mật khẩu, tới nút vào trang');await a.keyboard.press('Enter');
  ok(await until(a,()=>!document.querySelector('#tabs').classList.contains('hide'))&&await tabTo(a,'[data-tab="drv"]')&&await ring(a),'quản trị: vào trang, Tab tới tab Tài xế, có viền khi đang chọn');await a.keyboard.press('Enter');
  ok(await until(a,()=>!!document.querySelector('[data-rgok="D90"]'))&&await tabTo(a,'[data-rgok="D90"]',400),'quản trị: Tab tới nút Duyệt hồ sơ tài xế mới');await a.keyboard.press('Enter');
  ok(await until(a,()=>{const x=VC.drivers().find(z=>z.id==='D90');return x&&!x.pend&&!x.lock}),'quản trị: duyệt hồ sơ bằng phím Enter');
  await ctx.close()};
