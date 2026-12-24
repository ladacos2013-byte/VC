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
  {const ds=s=>c.locator(s).evaluateAll(E=>E.map(x=>x.dataset.rv||x.dataset.id).join());ok(await ds('#rqv button')==='xm,c4,c5,c7'&&await ds('#veh .v')==='xm,c4,c5,c7','Đặt xe đi lại: ẩn xe 16 và 29 chỗ');
   await c.click('[data-svc="lich"]');const l=await ds('#veh .v');await c.click('#veh [data-id="c16"]');await c.click('[data-svc="ride"]');ok(l==='xm,c4,c5,c7,c16,c29'&&['xm','c4','c5','c7'].includes(await c.locator('#veh .v.on').getAttribute('data-id')),'Đặt xe dài ngày: vẫn đủ xe; quay lại đi lại không giữ xe 16 chỗ',l);
   const F=await c.inputValue('#from'),T=await c.inputValue('#to');await c.evaluate(([F,T])=>again({id:'X',kind:'ride',from:F,to:T,vid:'c16',drv:['A'],rcv:[]}),[F,T]);const z=[await c.getAttribute('#svc .on','data-svc'),await c.getAttribute('#veh .v.on','data-id')];
   ok(z.join()==='lich,c16','đặt lại chuyến cũ xe 16 chỗ: sang Đặt xe dài ngày, giữ đúng xe',z);await c.click('[data-svc="ride"]')}
  await c.click('#rqv [data-rv="c7"]');ok(await c.locator('#veh .v.on').getAttribute('data-id')==='c7','bấm loại xe: chọn đúng xe');if(SH)await c.screenshot({path:SH+'/55-di-xe.png',fullPage:true});
  // Bỏ mục Chuyến đi, 3 tuỳ chọn thêm; ẩn gợi ý đi giá rẻ (VC.goiRe)
  const h=await c.locator('#vBook h2.st:visible').allInnerTexts();ok(h.map(x=>x.split('\n')[0].trim()).join('|')==='Đón và đến|Chọn xe|Tuỳ chọn thêm|Chi phí|Thanh toán','đi xe: không còn mục Chuyến đi',h);
  ok((await c.locator('#opts [data-o]').evaluateAll(L=>L.map(x=>x.dataset.o).join()))==='rt'&&!/thú cưng|trẻ em|bảng tên/i.test(await c.locator('#vBook').innerText()),'đi xe: tuỳ chọn thêm chỉ còn Khứ hồi');ok(await c.locator('#veh .v:disabled').count()===0&&!await vis('#veh .tag'),'chọn được mọi loại xe, không gắn nhãn gợi ý');
  const gc=require('../../gia-cuoc.json').gioCaoDiem;await c.evaluate(g=>{const d=new Date(Date.now()+864e5);while([0,6].includes(d.getDay()))d.setDate(d.getDate()+1);d.setHours(g,30,0,0);setWhen('later',d.getTime());render()},gc.chieuTu);
  ok(await see(c.locator('#peak'),/giá cao hơn \d+%/)&&await c.locator('.waitbtn').count()===0&&!/rẻ hơn|tiết kiệm|Không gấp/.test(await c.locator('#vBook').innerText()),'giờ cao điểm: vẫn báo giá cao, không gợi ý giờ rẻ',await c.locator('#peak').innerText());
  await c.evaluate(()=>{VC.goiRe=true;render()});ok(await see(c.locator('#peak .waitbtn'),/rẻ hơn/),'bật lại VC.goiRe: gợi ý hiện lại');await c.evaluate(()=>{VC.goiRe=false;render()});if(SH)await c.screenshot({path:SH+'/55-di-xe-gon.png',fullPage:true});
  await c.click('[data-svc="goods"]');ok(await c.evaluate(()=>VC.custWhen())==='now'&&!await vis('#whG'),'quay về giao hàng: không giữ giờ hẹn của chuyến xe');
  await c.click('[data-svc="tow"]');ok(!await vis('#rideQ')&&await vis('#when')&&!await vis('#khSwap'),'cứu hộ: chọn giờ như cũ');
  // Đến trễ hơn 1 giờ: vẫn ghi số phút trễ, không tự tặng mã; mã xin lỗi đã có từ trước vẫn dùng được
  {const c2=await nc({viewport:{width:390,height:844}}),q=await page(c2,'index.html');await q.evaluate(()=>{const n=Date.now(),us=VC.users();us['0901234567']={ph:'0901234567',n:'Khách Trễ',t:n,saved:[],pays:{wallet:0,links:[],cards:[],def:'Tiền mặt',tx:[]},ptsUsed:0,vouchers:[{code:'XINLOI20K',t:'amt',v:20000,min:0,d:'Mã cũ'}]};VC.save(VC.K.users,us);VC.save(VC.K.sess,'0901234567');
    VC.saveOrders([...VC.orders(),{id:'VCTRE1',uid:'0901234567',kind:'ride',manual:true,t:n-3*36e5,s:4,ts:[n-3*36e5,n-3*36e5,n-2*36e5,n-2*36e5,n-6e4],eta:n-80*6e4,from:'Chợ Bến Thành, Quận 1',to:'Landmark 81, Bình Thạnh',drops:['Landmark 81, Bình Thạnh'],rcv:[],chat:[],otp:['1234'],pics:[],what:'Chở khách',veh:'Ô tô 4 chỗ',total:59000,km:5,pay:'Tiền mặt'}])});
   await q.reload();await until(q,()=>!!(window.VC&&VC.kh&&VC.tk));await q.waitForTimeout(3000);
   const r=await q.evaluate(()=>{const u=VC.users()['0901234567'],o=VC.orders().find(x=>x.id==='VCTRE1');return [u.vouchers.length,!!o.lateGift,/Xin lỗi vì chuyến/.test(JSON.stringify(u.notis||u.noti||[])),VC.etaNote(o).txt]});ok(r[0]===1&&!r[1]&&!r[2]&&/trễ 79 phút/.test(r[3]),'đến trễ: vẫn ghi số phút trễ, không tự tặng mã',r);
   ok(await q.locator('#saved button').count()===0&&!/Cửa hàng/.test(await q.locator('#addrCard').innerText()),'bỏ nút Nhà, Cửa hàng');
   const gy=()=>q.evaluate(()=>{document.activeElement.blur();document.getElementById('from').focus();return [...document.querySelectorAll('#places option')].map(x=>x.value)});await q.evaluate(()=>{const o=VC.orders().find(x=>x.id==='VCTRE1');VC.saveOrders([...VC.orders(),{...o,id:'VCGY1',from:'7 Hẻm Đang Chạy',s:3,ts:o.ts.slice(0,4),eta:0},{...o,id:'VCGY2',t:o.t+1e3,from:'9 Hẻm Đã Xong "A"',eta:0},{...o,id:'VCGY3',uid:'0900000009',from:'5 Nhà Người Khác',eta:0}])});
   await q.reload();await until(q,()=>!!(window.VC&&VC.kh&&VC.tk));const G=await gy();ok(G[0]==='9 Hẻm Đã Xong "A"'&&G.filter(x=>x==='Landmark 81, Bình Thạnh').length===1&&!G.includes('7 Hẻm Đang Chạy')&&!G.includes('5 Nhà Người Khác'),'tự nhớ địa chỉ chuyến đã hoàn tất, không lấy chuyến đang chạy hay của người khác',G.slice(0,5));
   await q.fill('#promo','XINLOI20K');await q.click('#promoGo');ok(await until(q,()=>/20\.000/.test(document.querySelector('#bill .disc')?.textContent||'')),'mã xin lỗi khách nhận trước đây vẫn dùng được',await q.locator('#bill').innerText());await c2.close()}
  await ctx.close();
};
