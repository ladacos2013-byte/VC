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
  // 0. Lần nhấn Tab đầu tiên tới đường tắt "Bỏ qua tới nội dung chính", có viền và nằm trong màn hình; Enter thì vào phần nội dung
  // Đưa điểm bắt đầu của phím Tab về đầu trang (blur thôi thì Chrome vẫn đi tiếp từ ô vừa rời)
  const top=p=>p.evaluate(()=>{let z=document.getElementById('kbTop');if(!z){z=document.createElement('span');z.id='kbTop';z.tabIndex=-1;document.body.prepend(z)}z.focus();window.scrollTo(0,0)});
  const skip=async(p,nm)=>{await top(p);await p.keyboard.press('Tab');
    const a=await p.evaluate(()=>{const a=document.activeElement,r=a.getBoundingClientRect();return {c:a.className,t:a.textContent,v:r.top>=0&&r.bottom<=innerHeight}});
    const r1=await ring(p);await p.keyboard.press('Enter');const m=await p.evaluate(()=>document.activeElement.tagName==='MAIN'&&document.activeElement.getClientRects().length>0);
    ok(a.c==='skip'&&a.t==='Bỏ qua tới nội dung chính'&&a.v&&r1&&m,nm+': phím Tab đầu tiên tới "Bỏ qua tới nội dung chính" (thấy rõ, có viền), Enter vào phần nội dung đang mở',[a,r1,m])};
  await skip(c,'khách');
  // Esc đóng hộp thoại, ô đang chọn trở lại đúng nút đã mở hộp thoại
  const esc=async(p,opener,nm)=>{const n=await tabTo(p,opener,400);if(!n){ok(false,nm+': Tab tới nút mở hộp thoại',opener);return}await p.keyboard.press('Enter');
     const op=await until(p,()=>[...document.querySelectorAll('[role=dialog]')].some(x=>x.getClientRects().length));await p.keyboard.press('Escape');
     const r=await until(p,s=>![...document.querySelectorAll('[role=dialog]')].some(x=>x.getClientRects().length)&&document.activeElement.matches(s),opener);ok(op&&r,nm+': Enter mở hộp thoại, Esc đóng, ô đang chọn trở về nút đã mở',await p.evaluate(()=>document.activeElement.outerHTML.slice(0,120)))};
  await top(c);await esc(c,'#mapPickB','khách (hộp Chọn điểm trên bản đồ)');
  // 1. Khách đặt đơn
  ok(await tabTo(c,'#go')&&(await c.keyboard.press('Enter'),await until(c,()=>VC.buoc.b()===2))&&await tabTo(c,'#veh .v')&&await tabTo(c,'#go')&&(await c.keyboard.press('Enter'),await until(c,()=>VC.buoc.b()===3)),'khách: qua bước chọn xe, bước xác nhận chỉ bằng bàn phím');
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
  const d=await page(ctx,'driver.html');await d.waitForTimeout(800);await skip(d,'tài xế');
  ok(await type(d,'#ph','0901000001')&&await tabTo(d,'#go'),'tài xế: Tab tới ô số điện thoại và nút đăng nhập');await d.keyboard.press('Enter');
  ok(await until(d,()=>!!document.querySelector('#demoOtp'))&&await type(d,'#otp',await d.textContent('#demoOtp')),'tài xế: gõ mã OTP bằng bàn phím');
  await until(d,()=>!document.querySelector('nav').classList.contains('hide'));await d.evaluate(()=>{localStorage.setItem('vc_tour_d','1');document.getElementById('tour')?.remove()});
  ok(await tabTo(d,'nav [data-t="new"]')&&await ring(d),'tài xế: Tab tới tab Đơn mới, có viền khi đang chọn');
  {const f=()=>d.evaluate(()=>document.activeElement.dataset.t);await d.keyboard.press('ArrowRight');const r1=await f();await d.keyboard.press('ArrowLeft');await d.keyboard.press('ArrowLeft');const r2=await f();await d.keyboard.press('ArrowRight');
   ok(r1==='run'&&r2==='me'&&await f()==='new','tài xế: ← → đi giữa các nút thanh tab dưới (vòng quanh)',[r1,r2])}
  await d.keyboard.press('Enter');
  ok(await until(d,id=>!!document.querySelector(`[data-take="${id}"]`),id)&&await tabTo(d,`[data-take="${id}"]`,400),'tài xế: Tab tới nút Nhận đơn của đơn vừa đặt');
  ok(await d.evaluate(id=>{app();return document.activeElement.dataset.take===id},id),'tài xế: danh sách đơn vẽ lại, nút Nhận đơn vẫn đang được chọn');await d.keyboard.press('Enter');
  ok(await until(c,id=>VC.stage(VC.orders().find(x=>x.id===id))===1,id),'tài xế: nhận đơn bằng phím Enter');
  // Tài xế làm trọn đơn bằng bàn phím: đã lấy hàng → bắt đầu giao → gõ mã người nhận → hoàn tất
  {const st=()=>d.evaluate(id=>VC.stage(VC.orders().find(x=>x.id===id)),id),go=async(n,want,msg)=>{let k=0,w=false;for(let t=0;t<3&&!w;t++){ // trang có thể vẽ lại đúng lúc nhấn Enter (đồng bộ, đồng hồ): thử lại
       k=await until(d,id=>{const b=document.querySelector(`[data-step="${id}"]`);return !!b&&!b.disabled},id)&&await tabTo(d,`[data-step="${id}"]`,400);if(k)await d.keyboard.press('Enter');
       w=!!k&&await until(d,([id,w])=>VC.stage(VC.orders().find(x=>x.id===id))===w,[id,want],3000)}
      ok(w,msg,await st())};

   if(!await d.locator(`[data-step="${id}"]`).count()){await d.evaluate(()=>document.activeElement.blur());if(await tabTo(d,'nav [data-t="run"]'))await d.keyboard.press('Enter')}
   await go(1,2,'tài xế: Tab tới "Đã lấy hàng", Enter');await go(2,3,'tài xế: Tab tới "Bắt đầu giao", Enter');
   const code=await d.evaluate(id=>{const o=VC.orders().find(x=>x.id===id);return String((o.otp||[])[0]||'')},id);
   ok(await type(d,`#c_${id}_0`,'12')&&await tabTo(d,`[data-chk="${id}"]`)&&await d.evaluate(id=>{app();const e=document.getElementById(`c_${id}_0`),v=e.value,a=document.activeElement;e.value='';return v==='12'&&a.dataset.chk===id},id),'tài xế: trang vẽ lại giữa chừng không mất mã đang gõ, không mất nút đang chọn');
   await d.evaluate(()=>document.activeElement.blur());
   ok(code.length===4&&await type(d,`#c_${id}_0`,code)&&await tabTo(d,`[data-chk="${id}"]`)&&(await d.keyboard.press('Enter'),await until(d,id=>(VC.orders().find(x=>x.id===id).okd||[])[0],id)),'tài xế: gõ mã 4 số của người nhận, Tab tới Kiểm tra, Enter: mã đúng',code);
   await go(3,4,'tài xế: Tab tới "Hoàn tất đơn", Enter: đơn xong, không cần chuột')}
   await top(d);await esc(d,'#help','tài xế (nút Hướng dẫn)');
  // 3. Quản trị duyệt hồ sơ tài xế mới
  await d.evaluate(()=>{const D=VC.drivers();D.push({id:'D90',n:'Lê Bàn Phím',ph:'0907770001',plate:'59-K1 111.11',veh:'bike',on:false,lock:true,pend:true,reg:{t:Date.now()},own:{loai:'canhan'}});VC.saveDrivers(D)});
  const a=await ctx.newPage();await a.setViewportSize({width:1280,height:900});a.on('dialog',x=>x.accept());await a.goto(d.url().replace(/driver\.html.*/,'admin.html'));await a.waitForSelector('#pw');
  let g=1;for(const [s,v] of [['#pw','matkhau1'],['#pw2','matkhau1'],['#ra','abc'],['#rpin','123456'],['#rph','0912345678'],['#rem','a@b.vn']])if(!await type(a,s,v))g=0;
  ok(g&&await tabTo(a,'#pgo'),'quản trị: Tab qua các ô tạo mật khẩu, tới nút vào trang');await a.keyboard.press('Enter');
  ok(await until(a,()=>!document.querySelector('#tabs').classList.contains('hide'))&&(await skip(a,'quản trị'),true)&&await tabTo(a,'#tabs [role=tab]')&&await ring(a),'quản trị: vào trang, Tab tới hàng tab, có viền khi đang chọn');
  {const st=()=>a.evaluate(()=>({f:document.activeElement.dataset.tab,on:document.querySelector('#tabs [aria-selected=true]')?.dataset.tab,n:[...document.querySelectorAll('#tabs [role=tab]')].filter(b=>b.tabIndex===0).length}));
   const s0=await st();await a.keyboard.press('ArrowRight');const s1=await st();await a.keyboard.press('End');const s2=await st();await a.keyboard.press('Home');const s3=await st();
   ok(s0.n===1&&s1.f===s1.on&&s1.f!==s0.f&&s2.f===s2.on&&s3.f===s3.on&&s3.f==='dash'&&s3.n===1,'quản trị: → mở tab kế, End tab cuối, Home tab đầu; chỉ tab đang mở nằm trong thứ tự phím Tab',[s0,s1,s2,s3]);
   let k=0;while(k++<15&&(await st()).on!=='drv')await a.keyboard.press('ArrowRight');ok((await st()).on==='drv','quản trị: chuyển tới tab Tài xế bằng phím →');
   await a.keyboard.press('Tab');ok(await a.evaluate(()=>!document.activeElement.closest('#tabs')),'quản trị: Tab từ hàng tab đi thẳng vào nội dung (không phải đi qua 12 tab)')}
  ok(await until(a,()=>!!document.querySelector('[data-rgok="D90"]'))&&await tabTo(a,'[data-rgok="D90"]',400),'quản trị: Tab tới nút Duyệt hồ sơ tài xế mới');await a.keyboard.press('Enter');
  ok(await until(a,()=>{const x=VC.drivers().find(z=>z.id==='D90');return x&&!x.pend&&!x.lock}),'quản trị: duyệt hồ sơ bằng phím Enter');
  await ctx.close()};
