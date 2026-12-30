// Mục 81: hai loại tài xế (xe chính chủ, thuê xe NVC68): đăng ký, duyệt kèm hợp đồng, khách chuyển khoản thẳng cho tài xế, tiền thuê mỗi ngày, quản lý tách hai mục
module.exports=async D=>{const {nc,page,phone,ok,until,shot,ERR,T}=D;console.log('81. Hai loại tài xế');
  const IMG=require('path').join(__dirname,'..','..','icon-512.png'),x=await nc(phone),d=await page(x,'driver.html?reg=1');
  // Đăng ký thuê xe
  if(!await d.locator('#regCard').isVisible())await d.click('#reg').catch(()=>{});
  ok(await d.isChecked('[name=rloai][value=chu]')&&await d.isVisible('#rpl')&&await d.isHidden('#rth'),'đăng ký: có ô chọn loại tài xế, đánh dấu sẵn Xe chính chủ');
  await d.check('[name=rloai][value=thue]');await d.selectOption('#rveh','c7');
  ok(await d.isHidden('#rpl')&&await d.locator('#rp_dk').evaluate(e=>!e.closest('label').getClientRects().length)&&/600\.000 đ mỗi ngày/.test(T(await d.innerText('#rgia')))&&(await d.locator('#rth option').allInnerTexts()).join()==='3 tháng,6 tháng,9 tháng,12 tháng','chọn thuê xe: hiện giá mỗi ngày, thời hạn 3, 6, 9, 12 tháng, không hỏi biển số và cà vẹt',await d.innerText('#rgia'));
  ok(await d.evaluate(()=>[...document.querySelector('#rveh').options].filter(o=>o.disabled).map(o=>o.value).join())==='c29,tow','loại xe chưa có giá thuê thì không chọn được');
  await shot(d,'81-dang-ky');
  await d.selectOption('#rth','6');await d.fill('#rn','Lê Thuê');await d.fill('#rph','0908888888');await d.fill('#ryr','2015');await d.fill('#rar','Quận 1');for(const k of ['av','cf','cb','bl'])await d.setInputFiles('#rp_'+k,IMG);await d.waitForTimeout(500);await d.check('#rok');
  await d.click('#rgo');ok(/ngân hàng/.test(await d.innerText('#er')),'thiếu tài khoản nhận tiền: nhắc nhập');
  await d.selectOption('#tkB','970436');await d.fill('#tkS','0071 0001 234');await d.fill('#tkC','le thue');await d.click('#rgo');await d.waitForSelector('#demoOtp');
  await d.click('#back');ok(await d.isChecked('[name=rloai][value=thue]')&&await d.inputValue('#rth')==='6'&&await d.inputValue('#tkS')==='00710001234','quay lại sửa: giữ loại tài xế, thời hạn, tài khoản');
  for(const k of ['av','cf','cb','bl'])if(!await d.locator('#rp_'+k).evaluate(e=>e.closest('label').classList.contains('on')))await d.setInputFiles('#rp_'+k,IMG);await d.waitForTimeout(400);if(!await d.isChecked('#rok'))await d.check('#rok');
  await d.click('#rgo');await d.fill('#otp',await d.innerText('#demoOtp'));await d.waitForSelector('#regDone');
  const r=await d.evaluate(()=>VC.drivers().find(z=>z.ph==='0908888888'));ok(r&&r.pend&&r.thue.th===6&&!r.thue.hd.length&&r.tkn.soTk==='00710001234'&&r.own.loai==='cty'&&!r.plate,'hồ sơ ghi loại thuê xe, thời hạn, tài khoản',{...r,regPic:0});
  // Quản lý duyệt, ký hợp đồng
  await d.evaluate(()=>{localStorage.vc_admin=JSON.stringify({ph:'0911111111'});VC.updOrder;const n=VC.thue.nay();const L=VC.drivers();L.push({id:'D70',n:'Tài xế chủ',ph:'0907070707',veh:'c7',plate:'51K-700.70',on:true,lock:false,own:{loai:'canhan'}});VC.saveDrivers(L)});
  const a=await x.newPage();await a.setViewportSize({width:1280,height:900});a.on('pageerror',e=>ERR.push('admin.html: '+e.message));a.on('dialog',z=>z.accept());
  await a.goto(d.url().replace(/driver\.html.*/,'admin.html'));await a.evaluate(()=>localStorage.removeItem('vc_admin'));await a.reload();await a.waitForTimeout(1000);
  await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForTimeout(1500);await a.click('[data-tab="drv"]');
  ok(await until(a,()=>!!document.querySelector('#regCard [data-loai=thue]'))&&/6 tháng/.test(await a.innerText('#regCard')),'hồ sơ chờ duyệt ghi rõ Thuê xe NVC68');
  await a.click(`[data-rgok="${r.id}"]`);ok(/biển số/.test(await a.innerText(`#hs_${r.id}_e`)),'chưa ghi biển số xe giao: chưa duyệt được');
  ok(await a.inputValue(`#hs_${r.id}_g`)==='600000','giá thuê điền sẵn theo Bảng giá');await a.fill(`#hs_${r.id}_b`,'51K-777.77');await a.click(`[data-rgok="${r.id}"]`);
  ok(await until(a,id=>!!document.getElementById('dr_'+id)&&!document.getElementById('dr_D70'),r.id),'duyệt xong: mở mục Thuê xe NVC68, chỉ có tài xế thuê xe');if(await a.locator('#rsX').count())await a.click('#rsX');
  ok(/600\.000 đ\/ngày/.test(await a.innerText('#hdL'))&&/Đang thuê/.test(await a.innerText('#hdL')),'thẻ hợp đồng: giá, thời hạn, trạng thái',await a.innerText('#hdL'));
  await shot(a,'81-quan-ly');
  await a.click('[data-dk=chu]');ok(await a.locator('#dr_D70').count()===1&&await a.locator('#dr_'+r.id).count()===0&&await a.locator('#dow').count()===1,'mục Xe chính chủ: tách riêng');
  // Khách chuyển khoản, tài xế thuê xe nhận
  await d.evaluate(id=>{const L=VC.drivers(),z=L.find(q=>q.id===id);z.on=true;const h=z.thue.hd[0],n=VC.thue.nay();h.tu=VC.thue.chu(n-2);h.gias[0].tu=h.tu;VC.saveDrivers(L);
    localStorage.vc_users=JSON.stringify({'0904444444':{ph:'0904444444',n:'Khách D',t:Date.now(),saved:[],pays:{wallet:0,links:[],cards:[],tx:[]},vouchers:[],inbox:[],chat:[],fav:[]}});localStorage.setItem(VC.K.sess,JSON.stringify('0904444444'));
    VC.saveOrders([{id:'VC810001',t:Date.now(),uid:'0904444444',sn:'Khách D',sp:'0904444444',rn:'Khách D',rp:'0904444444',from:'Chợ Bến Thành, Quận 1',to:'Landmark 81, Bình Thạnh',drops:['Landmark 81, Bình Thạnh'],kind:'ride',pax:1,what:'1 người',vid:'c7',veh:'Ô tô 7 chỗ',km:6,pay:'Chuyển khoản',manual:true,s:0,ts:[Date.now()],chat:[],otp:['1234'],vt:10,total:100000,sub:100000,lines:[['Cước',100000]]}])},r.id);
  const c=await page(x,'index.html');await c.evaluate(()=>track('VC810001'));
  ok(await until(c,()=>/Có tài xế nhận chuyến thì app hiện mã QR/.test((document.querySelector('#qrCho')||{}).textContent))&&await c.locator('#qrBox img').count()===0,'khách chọn chuyển khoản: chưa có tài xế thì chưa hiện mã');await shot(c,'81-khach-cho');
  await d.evaluate(id=>{VC.save(VC.K.dsess,id)},r.id);await d.goto(d.url().replace(/driver\.html.*/,'driver.html'));await d.waitForTimeout(1500);
  ok(/Khách chuyển khoản cho bạn 100\.000 đ/.test(T(await d.innerText('#main'))),'cuốc chờ: ghi khách chuyển khoản cho bạn',T(await d.innerText('#main')).slice(0,500));
  ok(/90\.909 đ/.test(await d.innerText('#main')),'cuốc chờ: thu nhập 90.909 (100% trừ VAT 9.091)');await shot(d,'81-cuoc-cho');
  await d.evaluate(id=>VC.updOrder('VC810001',o=>{const z=VC.drivers().find(q=>q.id===id);o.dId=id;o.drv=[z.n,z.plate,z.ph,id];o.s=1;o.ts=[o.t,Date.now()]}),r.id);
  await c.reload();await c.waitForTimeout(900);await c.evaluate(()=>track('VC810001'));
  ok(await until(c,()=>/00710001234/.test((document.querySelector('#qrBox')||{}).textContent)&&/970436-00710001234/.test(document.querySelector('#qrBox img').src)),'tài xế nhận: mã QR là tài khoản riêng của tài xế',await c.locator('#qrBox').innerText());
  ok(await c.locator('#ckB3').count()===0,'chưa lên xe: chưa có nút Tôi đã chuyển');
  await d.evaluate(()=>VC.updOrder('VC810001',o=>{o.s=3;o.ts=[...o.ts,Date.now(),Date.now()]}));await c.waitForTimeout(500);await c.evaluate(()=>{orders=VC.orders();track('VC810001')});await c.waitForSelector('#ckB3');await c.locator('#qrBox').scrollIntoViewIfNeeded();await shot(c,'81-khach-qr');
  await c.click('#ckB3');ok(await until(c,()=>/Tài xế đang kiểm tra/.test(document.querySelector('#qrBox').textContent))&&await c.evaluate(()=>{const o=VC.orders()[0];return o.ckBao&&/Tôi đã chuyển khoản/.test(o.chat[0].x)}),'bấm Tôi đã chuyển: báo tài xế qua tin nhắn');
  // Xong chuyến: tài xế xác nhận, tiền thuê vào nợ
  await d.evaluate(()=>{VC.updOrder('VC810001',o=>{o.s=4;o.ts=[...o.ts,Date.now()]});VC.cashMark('VC810001')});await d.reload();await d.waitForTimeout(1500);
  ok(await d.locator('#cq_VC810001').count()===1&&/00710001234/.test(await d.innerText('#cq_VC810001')),'xong chuyến: hỏi đã nhận đủ tiền trong tài khoản chưa');await shot(d,'81-da-nhan');
  await d.click('#cq_VC810001 [data-tkqr]');ok(await until(d,()=>!!document.querySelector('#shBody img[alt*="VC810001"]')),'đưa mã QR cho khách quét');await d.click('#shX');
  await d.click('[data-cashok="VC810001"]');await d.click('#nav [data-t=earn]');await until(d,()=>!!document.querySelector('.hero'));
  const M=T(await d.innerText('#main'));ok(/1\.209\.091 đ/.test(await d.innerText('.hero'))&&/600\.000 đ mỗi ngày/.test(M)&&!/Thưởng tuần này/.test(M)&&!/NVC68 hưởng 20%/.test(M),'tab Tiền: nợ = 2 ngày thuê + VAT 9.091; có thẻ hợp đồng, không có thưởng tuần',M.slice(0,900));
  await d.screenshot({path:(D.SH||'/tmp')+'/81-tien.png',fullPage:true}).catch(()=>{});
  await d.click('[data-ct="VC810001"]');ok(/90\.909 đ/.test(await d.innerText('#ctT'))&&!/NVC68 hưởng/.test(await d.innerText('#ctT')),'bảng chia chuyến: VAT 9.091, tài xế 90.909',await d.innerText('#ctT'));await d.click('#ctX');
  // Miễn ngày, đổi giá, gia hạn, kết thúc
  await a.reload();await a.waitForTimeout(1500);if(await a.locator('#pw').count()&&await a.locator('#pw').isVisible()){await a.fill('#pw','matkhau1');await a.click('#pgo');await a.waitForTimeout(1200)}await a.click('[data-tab="drv"]');await a.click('[data-dk=thue]');
  const mo=k=>a.click(`#hdL [data-hdm=${k}]`),luu=async()=>{await a.click('[data-hdy]');await a.waitForTimeout(200);return await a.locator('#hm').count()===0},no=()=>a.evaluate(id=>VC.ledger(id).rent,r.id),h=()=>a.evaluate(id=>VC.drivers().find(z=>z.id===id).thue,r.id);
  await mo('mien');await a.fill('#hm_t',await a.evaluate(()=>VC.thue.chu(VC.thue.nay()-1)));await a.click('[data-hdy]');ok(/lý do/.test(await a.innerText('#hm_er')),'miễn tiền: phải ghi lý do');await a.fill('#hm_w','Xe hỏng');ok(await luu()&&await no()===600000,'miễn 1 ngày: bớt một ngày tiền thuê',await no());
  await mo('gia');await a.fill('#hm_g','650000');ok(await luu()&&(await h()).hd[0].gias.length===2&&await no()===600000,'đổi giá từ mai: tiền các ngày cũ không đổi',await h());
  await mo('han');await a.selectOption('#hm_k','12');ok(await luu()&&(await h()).hd.length===2,'gia hạn: thêm hợp đồng 12 tháng nối sau',await a.locator('#hm').innerText().catch(()=>''));
  await mo('ket');await a.fill('#hm_t',await a.evaluate(()=>VC.thue.chu(VC.thue.nay()-1)));ok(await luu()&&/Hết hợp đồng/.test(await a.innerText('#hdL')),'kết thúc: hết hợp đồng');
  await d.reload();await d.waitForTimeout(1500);await d.click('#nav [data-t=new]');ok(await d.locator('#hdChan').count()===1,'hết hợp đồng: tài xế không nhận đơn mới');await shot(d,'81-het-han');
  // Bảng giá có ô giá thuê; cho tài xế xe chính chủ thuê xe
  await a.click('[data-dk=chu]');await a.click('#dr_D70 [data-hdm=ky]');await a.fill('#hm_b','51K-888.88');ok(await luu()&&await until(a,()=>!!document.getElementById('dr_D70'))&&await a.evaluate(()=>{const z=VC.drivers().find(q=>q.id==='D70');return VC.thue.la(z)&&z.plate==='51K-888.88'&&z.own.loai==='cty'}),'tài xế xe chính chủ chuyển sang thuê xe');
  await a.click('[data-tab="price"]');ok(await until(a,()=>/Giá thuê xe của NVC68/.test(document.body.innerText)),'tab Bảng giá có mục Giá thuê xe của NVC68');
  // Tiếng Anh
  const e=await page(x,'driver.html?lang=en');await until(e,()=>!!window.VCEN);await e.click('#nav [data-t=earn]');await e.waitForTimeout(1200);const E=T(await e.innerText('#hdCard')+' '+await e.innerText('#tkCard'));ok(/Your NVC68 rental/.test(E)&&/Account for customer payments/.test(E)&&!/[ăắằặơưđạếệ]/.test(E.replace(/đ/g,'')),'tiếng Anh: thẻ hợp đồng, tài khoản',E);
  await x.close()};
