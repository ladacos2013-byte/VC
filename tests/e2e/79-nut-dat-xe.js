// Mục 79: giao hàng, nút đặt ghi đúng loại xe khách chọn
module.exports=async T=>{const {nc,page,ok,until,SH}=T;console.log('79. Nút đặt ghi loại xe');
  const x=await nc({viewport:{width:320,height:740}}),c=await page(x,'index.html');await until(c,()=>!!(window.VC&&VC.gv&&VC.kh));
  await c.fill('#from','Chợ Bến Thành, Quận 1');await c.fill('#to','Bãi Sau, Vũng Tàu');await c.locator('#to').blur();await until(c,()=>!document.getElementById('go').disabled);
  const nut=()=>c.evaluate(()=>{const g=document.getElementById('go'),t=g.firstElementChild;return {t:t.textContent,gon:g.scrollWidth<=g.clientWidth&&t.getClientRects().length===1&&t.offsetHeight<30}});
  for(const [id,ten] of [['van','Đặt xe van'],['t1','Đặt xe tải 1 tấn'],['t2','Đặt xe tải 2 tấn'],['bike','Đặt xe máy']]){await c.click(`#veh [data-id="${id}"]`);const n=await nut();ok(n.t===ten&&n.gon,`chọn ${id}: nút ghi "${ten}", gọn một dòng ở máy nhỏ`,n);if(SH&&id==='t2')await c.screenshot({path:SH+'/79.png'})}
  await c.click('[data-svc="ride"]');ok((await nut()).t==='Đặt xe','đặt xe đi lại: vẫn ghi Đặt xe',await nut());
  const e=await page(x,'index.html?lang=en');await until(e,()=>!!(window.VC&&VC.gv&&VC.kh));await e.click('[data-svc="goods"]');await e.fill('#from','Chợ Bến Thành, Quận 1');await e.fill('#to','Landmark 81, Bình Thạnh');await e.locator('#to').blur();await until(e,()=>!document.getElementById('go').disabled);await e.click('#veh [data-id="t1"]');ok(await until(e,()=>document.getElementById('go').firstElementChild.textContent==='Book 1-ton truck'),'tiếng Anh: Book 1-ton truck',await e.locator('#go').innerText());
  await x.close()};
