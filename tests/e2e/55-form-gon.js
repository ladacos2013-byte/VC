// Mục 55: màn đặt đơn gọn. Đặt xe đi lại nằm ở thẻ Đi xe, nút mũi tên đổi chiều, giao hàng không có mục chọn giờ
module.exports=async T=>{const {nc,page,ok,phone,until,see,SH}=T;
  console.log('55. Màn đặt đơn gọn');
  const ctx=await nc(phone),c=await page(ctx,'index.html');await until(c,()=>!!(window.VC&&VC.kh&&VC.tk&&document.getElementById('khNear')));
  const vis=s=>c.isVisible(s),val=s=>c.inputValue(s),box=s=>c.locator(s).boundingBox();
  await c.evaluate(()=>setSvc('goods'));
  ok(!await vis('#rideQ')&&!await vis('#when')&&!await vis('#at')&&!await vis('#whG'),'giao hàng: không có mục Đặt xe đi lại và Thời gian lấy hàng');
  ok(await val('#what')==='Tài liệu'&&!await vis('#tip')&&await c.locator('#tkT,#quick').count()===0,'Bạn gửi gì: chỉ có chữ Tài liệu, không có gợi ý');
  await c.fill('#kg','300');ok(await see(c.locator('#tip'),/300 kg/)&&await c.locator('#veh .v.on').getAttribute('data-id')==='van','nhập cân nặng: vẫn tự chọn xe đủ tải');await c.fill('#kg','');
  const a=await box('#from'),s=await box('#khSwap'),b=await box('#to');const da=await box('#addrCard .dot.a'),dn=await box('#khSwap .dn'),up=await box('#khSwap .up'),dB=await box('#addrCard .dot.b'),giua=(x,y)=>Math.abs(x.x+x.width/2-y.x-y.width/2)<2;
  ok(dn.y>=da.y+da.height&&up.y>dn.y+dn.height&&up.y+up.height<=dB.y&&dB.y-up.y-up.height<8&&dn.y-da.y-da.height<8&&giua(dn,da)&&giua(up,dB)&&s.width>=44&&s.height>=44&&s.x+s.width<=a.x+6&&b.y>a.y,'mũi tên xuống ngay dưới chấm xanh, mũi tên lên ngay trên chấm đỏ, đủ to để bấm',[da,dn,up,dB,s]);
  const f=await val('#from'),t=await val('#to');await c.click('#khSwap');ok(await val('#from')===t&&await val('#to')===f,'bấm nút: đổi chiều');if(SH)await c.screenshot({path:SH+'/55-giao-hang.png',fullPage:true});
  await c.click('#addStop');ok(!await vis('#khSwap'),'nhiều điểm giao: ẩn nút đổi chiều');await c.click('#stops [data-rm]');ok(await vis('#khSwap'),'bỏ điểm thêm: nút hiện lại');
  // Có giờ hẹn (từ kho, chờ giờ rẻ): ghi rõ và bỏ được
  await c.evaluate(()=>{setWhen('later',Date.now()+3*36e5);render()});ok(await see(c.locator('#whG'),/Hẹn lấy hàng lúc \d\d:\d\d/),'đơn giao có giờ hẹn: ghi rõ giờ');await c.click('#whN');ok(!await vis('#whG')&&await c.evaluate(()=>VC.custWhen())==='now','bấm Lấy ngay: bỏ hẹn');
  // Đi xe
  await c.click('[data-svc="ride"]');ok((await box('#addrCard')).height<=380&&/Đến nơi trước\s*\d\d:\d\d/.test(await c.locator('#bill .etab').innerText())&&!await c.locator('#bill .etab .sub').count()&&!/trễ|tặng/i.test(await c.locator('#bill').innerText()),'khung Đón và đến thấp gọn; ô Đến nơi trước chỉ hiện giờ',[await box('#addrCard'),await c.locator('#bill .etab').innerText()]);ok(await vis('#rideQ')&&!await vis('#when')&&!await vis('#at')&&!/Thời gian đón|Ngay bây giờ/.test(await c.locator('#addrCard').innerText())&&await vis('#khSwap'),'đi xe: chỉ đi ngay, không còn mục Thời gian đón');
  await c.click('#rqv [data-rv="c7"]');ok(await c.locator('#veh .v.on').getAttribute('data-id')==='c7','bấm loại xe: chọn đúng xe');if(SH)await c.screenshot({path:SH+'/55-di-xe.png',fullPage:true});
  // Bỏ mục Chuyến đi, 3 tuỳ chọn thêm; ẩn gợi ý đi giá rẻ (VC.goiRe)
  const h=await c.locator('#vBook h2.st:visible').allInnerTexts();ok(h.map(x=>x.split('\n')[0].trim()).join('|')==='Đón và đến|Chọn xe|Tuỳ chọn thêm|Chi phí|Thanh toán','đi xe: không còn mục Chuyến đi',h);
  ok((await c.locator('#opts [data-o]').evaluateAll(L=>L.map(x=>x.dataset.o).join()))==='rt'&&!/thú cưng|trẻ em|bảng tên/i.test(await c.locator('#vBook').innerText()),'đi xe: tuỳ chọn thêm chỉ còn Khứ hồi');ok(await c.locator('#veh .v:disabled').count()===0&&!await vis('#veh .tag'),'chọn được mọi loại xe, không gắn nhãn gợi ý');
  const gc=require('../../gia-cuoc.json').gioCaoDiem;await c.evaluate(g=>{const d=new Date(Date.now()+864e5);while([0,6].includes(d.getDay()))d.setDate(d.getDate()+1);d.setHours(g,30,0,0);setWhen('later',d.getTime());render()},gc.chieuTu);
  ok(await see(c.locator('#peak'),/giá cao hơn \d+%/)&&await c.locator('.waitbtn').count()===0&&!/rẻ hơn|tiết kiệm|Không gấp/.test(await c.locator('#vBook').innerText()),'giờ cao điểm: vẫn báo giá cao, không gợi ý giờ rẻ',await c.locator('#peak').innerText());
  await c.evaluate(()=>{VC.goiRe=true;render()});ok(await see(c.locator('#peak .waitbtn'),/rẻ hơn/),'bật lại VC.goiRe: gợi ý hiện lại');await c.evaluate(()=>{VC.goiRe=false;render()});if(SH)await c.screenshot({path:SH+'/55-di-xe-gon.png',fullPage:true});
  await c.click('[data-svc="goods"]');ok(await c.evaluate(()=>VC.custWhen())==='now'&&!await vis('#whG'),'quay về giao hàng: không giữ giờ hẹn của chuyến xe');
  await c.click('[data-svc="tow"]');ok(!await vis('#rideQ')&&await vis('#when')&&!await vis('#khSwap'),'cứu hộ: chọn giờ như cũ');
  await ctx.close();
};
