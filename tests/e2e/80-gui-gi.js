// Mục 80: Bạn gửi gì, 3 ô bắt buộc (loại hàng, khối lượng, ảnh hàng); mục hay dùng nằm ngoài Thêm chi tiết
module.exports=async T=>{const {nc,page,ok,until,see,SH}=T;console.log('80. Bạn gửi gì: ô bắt buộc');
  const PNG={name:'h.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGO4/+IOAAVNAqRW9JQaAAAAAElFTkSuQmCC','base64')};
  const x=await nc({viewport:{width:360,height:780}});await x.addInitScript(()=>localStorage.setItem('vc_test_bb','1'));
  const c=await page(x,'index.html');await until(c,()=>!!(window.VC&&VC.gv&&VC.kh&&VC.tk));await c.click('[data-svc="goods"]');const vis=s=>c.locator(s).isVisible();
  await c.evaluate(()=>{const p='0909100080';VC.putUser({ph:p,n:'An',t:Date.now(),saved:[],pays:{wallet:0,links:[],cards:[],def:'Tiền mặt',tx:[]},vouchers:[],ptsUsed:0});VC.save(VC.K.sess,p)});
  const ngoai=['#what','#kg','[for=picC]','[for=pics]','#opts [data-o=fast]','#opts [data-o=fragile]','#val','#cod','#pcs','#bv','#ctB'],trong=['#ins','#tkL','#opts2'];
  await c.evaluate(()=>VC.buoc.di(3));ok((await Promise.all(ngoai.map(vis))).every(Boolean)&&!(await Promise.all(trong.map(vis))).some(Boolean),'mục hay dùng hiện sẵn, còn lại nằm trong Thêm chi tiết');
  {const h=(await c.locator('#vBook h2.st:visible').allInnerTexts()).map(t=>t.split('\n')[0].split('·')[0].trim());ok(h.join('|')==='Xem lại đơn hàng|Bạn gửi gì?'&&await c.evaluate(()=>{const y=i=>document.getElementById(i).getBoundingClientRect().top;return y('bxX')<y('rbox0')&&y('rbox0')<y('what')&&y('what')<y('bxY')&&y('bxY')<y('bxT')}),'bước xác nhận: địa chỉ và xe, người nhận, bạn gửi gì, cách trả, tổng tiền',h);if(SH)await c.screenshot({path:SH+'/80-thu-tu.png',fullPage:true})}
  if(SH)await c.locator('#what').evaluate(e=>e.closest('.card').scrollIntoView());if(SH)await c.locator('.card:has(#what)').screenshot({path:SH+'/80.png'});
  await c.fill('#val','500000');await c.check('#opts [data-o=fragile]');await c.fill('#pcs','2');ok(await vis('#ctB')&&!await vis('#tkL'),'điền mục ở ngoài: Thêm chi tiết vẫn gọn');
  await c.click('#ctB');ok((await Promise.all(trong.map(vis))).every(Boolean),'mở Thêm chi tiết: có kích thước, bảo hiểm, quay về');await c.check('#opts2 [data-o=back]');ok(/Hàng dễ vỡ[\s\S]*Quay về điểm lấy/.test(await c.locator('#bill').textContent()),'tuỳ chọn trong và ngoài đều tính tiền');await c.uncheck('#opts2 [data-o=back]');
  await c.fill('#rn0','Lan');await c.fill('#rp0','0912345678');
  const chan=async(re,id)=>{await c.click('#go');return await see(c.locator('.toast').last(),re)&&await c.evaluate(i=>document.activeElement.id===i,id)&&!await c.evaluate(()=>VC.orders().length)};
  await c.fill('#what','');ok(await chan(/loại hàng/,'what'),'thiếu loại hàng: chặn, chỉ đúng ô');await c.fill('#what','Quần áo');
  ok(await chan(/khối lượng/,'kg'),'thiếu khối lượng: chặn, chỉ đúng ô');await c.fill('#kg','3');
  ok(await chan(/Chụp ảnh hàng/,'picC'),'thiếu ảnh hàng: chặn, chỉ đúng nút chụp');
  await c.setInputFiles('#picC',{...PNG,mimeType:'text/plain',name:'x.txt',buffer:Buffer.from('x')});ok(await see(c.locator('.toast').last(),/Không mở được ảnh/)&&!await c.locator('#thumbs img').count(),'tệp không phải ảnh: báo, không nhận');
  await c.setInputFiles('#picC',PNG);ok(await until(c,()=>document.querySelectorAll('#thumbs img').length===1),'chụp xong: hiện ảnh');await c.setInputFiles('#pics',PNG);await until(c,()=>document.querySelectorAll('#thumbs img').length===2);
  await c.click('#go');ok(await until(c,()=>VC.orders().length===1&&VC.orders()[0].pics.length===2),'đủ 3 ô: đặt được, đơn có ảnh',await c.evaluate(()=>VC.orders().length));
  await x.close()};
