// Mục 5. Trang theo dõi đơn
// Chạy qua tests/e2e.js (ONLY=5 để chạy riêng mục này).
module.exports=async({b,nc,page,phone,ok,see,until,shot,seed,T,U,SH,ERR})=>{
  console.log('5. Trang theo dõi đơn');
  {const ctx=await nc(phone),c=await page(ctx,'index.html');await c.evaluate(seed);
   await c.evaluate(()=>VC.updOrder('VC400007',o=>{o.dId='D10';o.drv=['Khoa','51K-450.27','0901000010','D10'];o.s=1;o.ts=[o.t,Date.now()]}));
   const go=async id=>{const l=await c.evaluate(id=>VC.trackLink(VC.orders().find(x=>x.id===id),0),id);await c.goto(l.startsWith('http')?l:U+l.replace(/^\//,''));await c.waitForTimeout(1200);return T(await c.locator('#m').innerText())};
   const t7=await go('VC400007');await shot(c,'7-theo-doi');ok(/đã xác nhận lịch/.test(t7),'chuyến đặt trước: tài xế đã xác nhận lịch');
   ok(/Đến trễ 40 phút/.test(t7),'hồ sơ tài xế có đánh giá gần nhất',t7.slice(0,300));
   await c.evaluate(()=>VC.updOrder('VC400007',o=>{o.cancel={t:Date.now(),why:'Đổi ý',by:'Khách'};o.pkKeep=250000}));
   ok(/NVC giữ 250.000/.test(await go('VC400007')),'đơn huỷ hiện khoản giữ lại bù tài xế');
   const t4=await go('VC400005');ok(/Khoa/.test(t4),'trang theo dõi mở được đơn khách chọn tài xế');
   await ctx.close()}

};
