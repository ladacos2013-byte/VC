// Mục 10. Giao diện điện thoại không tràn ngang
// Chạy qua tests/e2e.js (ONLY=10 để chạy riêng mục này).
module.exports=async({b,nc,page,phone,ok,see,until,shot,seed,T,U,SH,ERR})=>{
  console.log('10. Giao diện điện thoại không tràn ngang');
  {const ctx=await nc(phone),c=await page(ctx,'index.html');await c.evaluate(seed);
   const wide=async(p,n)=>{const w=await p.evaluate(()=>{const r=[],t=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let x;while((x=t.nextNode())){const g=document.createRange();g.selectNodeContents(x);if(g.getBoundingClientRect().right>innerWidth+1)r.push(x.textContent.trim().slice(0,40))}
     return {px:document.documentElement.scrollWidth-innerWidth,chữ:r.slice(0,3)}});ok(w.px<=1,n+' vừa màn hình 390 px',w)};
   await c.reload();await c.waitForTimeout(1500);await wide(c,'app khách: trang đặt');
   await c.evaluate(()=>track('VC400006'));await c.waitForTimeout(800);await wide(c,'app khách: theo dõi đơn');
   const d=await page(ctx,'driver.html');await d.fill('#ph','0901000010');await d.click('#go');await d.waitForTimeout(300);await d.fill('#otp',await d.textContent('#demoOtp'));await d.waitForTimeout(1500);
   for(const t of ['new','run','earn','me']){await d.click(`[data-t="${t}"]`);await d.waitForTimeout(400);await wide(d,'app tài xế: tab '+t)}
   const a=await page(ctx,'admin.html');await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForTimeout(2000);
   for(const t of ['dash','ord','drv','cus','tk','price','rep','bak','log']){if(await a.locator(`[data-tab="${t}"]`).count()){await a.click(`[data-tab="${t}"]`);await a.waitForTimeout(700);await wide(a,'quản trị: tab '+t)}}
   const l=await c.evaluate(()=>VC.trackLink(VC.orders().find(x=>x.id==='VC400008'),0));const t=await page(ctx,l.startsWith('http')?l.replace(U,''):l.replace(/^\//,''));await wide(t,'trang theo dõi');
   await ctx.close()}

};
