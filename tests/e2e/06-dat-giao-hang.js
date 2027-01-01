// Mục 6. Đặt giao hàng từ đầu đến cuối
// Chạy qua tests/e2e.js (ONLY=6 để chạy riêng mục này).
module.exports=async({b,nc,page,phone,ok,see,until,shot,seed,T,U,SH,ERR})=>{
  console.log('6. Đặt giao hàng từ đầu đến cuối');
  {const ctx=await nc(phone),c=await page(ctx,'index.html');
   await c.evaluate(()=>{localStorage.vc_settings=JSON.stringify({sim:false})});await c.reload();await c.waitForTimeout(1500);
   // Bảng giá xe van: 110.000 đ gồm 2 km đầu, km 3–7 11.000 đ, km 8–14 9.000 đ, từ km 15 8.000 đ
   {const g=await c.evaluate(async()=>{const x=(await (await fetch('gia-cuoc.json')).json()).xe.van,v={base:x.giaMoCua,bkm:x.kmMoCua,km:x.giaMoiKm,tiers:x.bacKm};return [1,2,3,7,8,14,15,20].map(d=>v.base+kmCost(v,d))});ok(JSON.stringify(g)===JSON.stringify([110000,110000,121000,165000,174000,228000,236000,276000]),'giá xe van đúng từng bậc km',g)}
   await c.click('#go');await c.click('#go');await c.fill('#rn0','Trần B');await c.fill('#rp0','0912345678');await c.click('#go');await c.waitForTimeout(400);
   await c.fill('#lgPh','0909123456');await c.click('#lgGo');await c.waitForTimeout(300);await c.fill('#otpIn',await c.locator('#demoOtp').textContent());await c.waitForTimeout(300);
   if(await c.locator('#suN').count()){await c.fill('#suN','Nguyễn Văn A');await c.click('#suGo')}await c.waitForTimeout(1200);
   const o=await c.evaluate(()=>{const o=VC.orders()[0];return o&&{...o,st:VC.stage(o)}});ok(o&&o.uid==='0909123456'&&o.st===0,'khách đặt đơn giao hàng',o&&{id:o.id,s:o.s});
   const d=await page(ctx,'driver.html');await d.fill('#ph','0901000001');await d.click('#go');await d.waitForTimeout(300);await d.fill('#otp',await d.textContent('#demoOtp'));await d.waitForTimeout(1500);
   await d.click('[data-t="new"]').catch(()=>{});await d.waitForTimeout(300);
   await d.click(`[data-take="${o.id}"]`);await d.waitForTimeout(500);await d.click('[data-t="run"]').catch(()=>{});await d.waitForTimeout(300);
   const st=async()=>c.evaluate(id=>VC.stage(VC.orders().find(x=>x.id===id)),o.id);
   ok(await st()===1,'tài xế nhận đơn');
   await d.click(`[data-step="${o.id}"]`);await d.waitForTimeout(400);ok(await st()===2,'tài xế lấy hàng');
   await d.click(`[data-step="${o.id}"]`);await d.waitForTimeout(400);ok(await st()===3,'tài xế đang giao');
   await d.fill(`#c_${o.id}_0`,'0000');await d.click('[data-chk]');await d.waitForTimeout(300);
   ok(await st()===3,'sai mã nhận hàng thì chưa giao xong');
   await d.fill(`#c_${o.id}_0`,o.otp[0]);await d.click('[data-chk]');await d.waitForTimeout(300);await d.click(`[data-step="${o.id}"]`).catch(()=>{});await d.waitForTimeout(600);
   ok(await st()===4,'giao xong với đúng mã nhận hàng');
   await c.bringToFront();await c.waitForTimeout(2000);
   await c.click('[data-star="5"]');await c.click('#rateGo');await c.waitForTimeout(800);
   ok(await c.evaluate(id=>VC.orders().find(x=>x.id===id).rate?.star,o.id)===5,'khách chấm 5 sao');
   const m=await d.evaluate(id=>VC.money(VC.orders().find(x=>x.id===id)),o.id);ok(m.inc>0,'tài xế có thu nhập từ đơn',m);
   await ctx.close()}

};
