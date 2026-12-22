// Mục 26. Tài xế đăng nhập bằng vân tay / Face ID (passkey). Dùng máy quét vân tay ảo của Chrome (WebAuthn qua CDP).
// Chạy qua tests/e2e.js (ONLY=26 để chạy riêng mục này).
module.exports=async({nc,page,phone,ok,until,seed,T})=>{
  console.log('26. Đăng nhập bằng vân tay');
  const ctx=await nc(phone),d=await page(ctx,'driver.html');await d.evaluate(seed);await d.reload();await d.waitForTimeout(1000);
  const cdp=await ctx.newCDPSession(d);await cdp.send('WebAuthn.enable');
  const {authenticatorId:AU}=await cdp.send('WebAuthn.addVirtualAuthenticator',{options:{protocol:'ctap2',transport:'internal',hasResidentKey:true,hasUserVerification:true,isUserVerified:true,automaticPresenceSimulation:true}});
  ok(await d.evaluate(()=>VC.pk.can()),'điện thoại có vân tay: app dùng được');
  ok(await d.locator('#vtGo').count()===0,'chưa bật vân tay: màn đăng nhập chỉ có nút gửi mã');
  // Đăng nhập bằng mã → mời bật vân tay
  await d.fill('#ph','0901000001');await d.click('#go');await d.waitForTimeout(300);await d.fill('#otp',await d.textContent('#demoOtp'));
  ok(await until(d,()=>!!document.getElementById('vtAsk')),'đăng nhập bằng mã xong: mời bật vân tay cho lần sau');
  await d.click('#vtYes');
  ok(await until(d,()=>localStorage.getItem('vc_pk_ph')==='"0901000001"'),'bật vân tay: máy này nhớ số tài xế');
  ok((await cdp.send('WebAuthn.getCredentials',{authenticatorId:AU})).credentials.length===1,'điện thoại tạo khoá riêng cho NVC');
  // Thẻ trong tab Tôi
  await d.click('[data-t="me"]');await d.waitForTimeout(300);
  ok(/Đã bật trên máy này/.test(await d.locator('#vtCard').innerText())&&await d.locator('#vtOff').count()===1,'tab Tôi: báo đã bật, có nút tắt');
  // Đăng xuất rồi đăng nhập bằng vân tay
  await d.evaluate(()=>{localStorage.removeItem('vc_driver_session')});await d.reload();await d.waitForTimeout(900);
  ok(await until(d,()=>!!document.getElementById('vtGo')),'màn đăng nhập có nút "Đăng nhập bằng vân tay / Face ID"');
  ok((await d.inputValue('#ph')).replace(/\D/g,'')==='0901000001','điền sẵn số điện thoại');
  await d.click('#vtGo');
  ok(await until(d,()=>!document.getElementById('vtGo')&&!document.getElementById('nav').classList.contains('hide')),'bấm vân tay: vào app ngay, không cần mã');
  // Tài xế bị khoá thì vân tay cũng không vào được
  await d.evaluate(()=>{const D=VC.drivers();D.find(x=>x.id==='D1').lock=true;VC.saveDrivers(D);localStorage.removeItem('vc_driver_session')});await d.reload();await d.waitForTimeout(900);
  await until(d,()=>!!document.getElementById('vtGo'));await d.click('#vtGo');
  ok(await until(d,()=>/khoá/.test(document.getElementById('er').textContent)),'tài xế bị khoá: không vào được, báo lý do');
  await d.evaluate(()=>{const D=VC.drivers();D.find(x=>x.id==='D1').lock=false;VC.saveDrivers(D)});
  // Huỷ quét vân tay: báo, vẫn dùng mã được
  await cdp.send('WebAuthn.setUserVerified',{authenticatorId:AU,isUserVerified:false});
  await d.click('#vtGo');ok(await until(d,()=>/huỷ|chưa dùng/i.test(document.getElementById('er').textContent),null,15000)&&await d.locator('#go').isVisible(),'vân tay không khớp: báo, vẫn còn nút gửi mã');
  await cdp.send('WebAuthn.setUserVerified',{authenticatorId:AU,isUserVerified:true});
  // Tắt
  await d.click('#vtGo');await until(d,()=>!document.getElementById('vtGo'));await d.click('[data-t="me"]');await d.waitForTimeout(300);
  d.once('dialog',x=>x.accept());await d.click('#vtOff');
  ok(await until(d,()=>!!document.getElementById('vtOn'))&&await d.evaluate(()=>!localStorage.getItem('vc_pk_ph')),'tắt vân tay trên máy này');
  await d.evaluate(()=>{localStorage.removeItem('vc_driver_session')});await d.reload();await d.waitForTimeout(900);
  ok(await d.locator('#vtGo').count()===0,'đã tắt: màn đăng nhập trở lại dùng mã');
  await ctx.close()};
