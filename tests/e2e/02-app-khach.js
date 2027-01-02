// Mục 2. App khách
// Chạy qua tests/e2e.js (ONLY=2 để chạy riêng mục này).
module.exports=async({b,nc,page,phone,ok,see,until,shot,seed,T,U,SH,ERR})=>{
  console.log('2. App khách');
  {const ctx=await nc(phone),c=await page(ctx,'index.html');await c.evaluate(seed);await c.reload();await c.waitForTimeout(1500);
   await c.locator('[data-svc="ride"]').first().click();await c.waitForTimeout(300);
   await c.fill('#from','Chợ Bến Thành, Quận 1');await c.fill('#to','Bãi Sau, Vũng Tàu');await c.locator('#to').blur();await c.waitForTimeout(300);await c.click('#go');await c.click('#veh .v[data-id="c4"]');await c.waitForTimeout(300);
   ok(await c.locator('[data-m="hour"],#hourBox,#hrs').count()===0&&!/theo giờ/i.test(await c.locator('body').innerText()),'không còn mục đặt xe theo giờ');
   const t0=await c.evaluate(()=>calc().total);await c.click('#pickCard [data-want="D5"]');await c.waitForTimeout(300);const t1=await c.evaluate(()=>calc().total);
   ok(t1-t0===500000,'chọn tài xế Quang cộng 500.000 đ',t1-t0);
   ok(await c.innerText('#pickCard [data-want="D5"] .cn')==='✓ Đã chọn'&&await c.innerText('#pickCard [data-want="D10"] .cn')==='Chọn'&&await c.innerText('#pickCard .pk.auto .cn')==='Chọn','mỗi tài xế có nút Chọn, người đang chọn ghi Đã chọn');
   {const r=await c.evaluate(()=>{const W=document.getElementById('pickCard'),E=[...W.querySelectorAll('*')].map(e=>[e,parseFloat(getComputedStyle(e).fontSize)*1.25]);E.forEach(([e,f])=>{e.style.fontSize=f+'px'});
     const x=[...W.querySelectorAll('.pk')].map(p=>{const P=p.getBoundingClientRect(),t=p.children[1].getBoundingClientRect(),n=p.querySelector('.cn').getBoundingClientRect();return [t.width/P.width,n.top>=t.bottom-1,n.right<=P.right+1]});E.forEach(([e])=>{e.style.fontSize=''});return x});
     ok(r.length>2&&r.every(x=>x[0]>.65&&x[1]&&x[2]),'máy bật chữ to: chữ trong thẻ tài xế dùng hết bề ngang, nút Chọn nằm dưới',r)}
   await c.click('#pickCard .pk.auto .cn');await c.waitForTimeout(300);ok(await c.evaluate(()=>calc().total)===t0,'bấm Chọn ở dòng NVC tự chọn: bỏ phí chọn tài xế');
   {const dat=on=>c.evaluate(on=>{const L=VC.drivers();L.find(d=>d.id==='D5').on=on;VC.store.set('vc_drivers',L);render()},on),nut=()=>c.innerText('#pickCard [data-want="D5"] .cn'),xem=()=>c.evaluate(()=>[calc().total,document.querySelectorAll('#pickCard .pk.on').length,document.querySelector('#pickCard .pk.auto').classList.contains('on')]);
    await c.click('#pickCard [data-want="D5"]');await dat(false);await c.waitForTimeout(300);let x=await xem();
    ok(x[0]===t0&&x[2]&&/Hẹn giờ mới chọn được/.test(await nut()),'đang chọn mà tài xế chuyển sang nghỉ: bỏ chọn, bỏ phí, khoá nút',x);
    await c.evaluate(()=>document.querySelector('#pickCard [data-want="D5"]').click());await c.waitForTimeout(300);x=await xem();
    ok(x[0]===t0&&x[2]&&/đang nghỉ/.test(await c.locator('body').innerText()),'đi ngay: bấm tài xế đang nghỉ không chọn được, có báo lý do',x);
    await c.evaluate(()=>{const t=new Date(Date.now()+864e5);t.setHours(10,0,0,0);setWhen('later',t.getTime());render()});await c.waitForTimeout(300);
    ok(await nut()==='Chọn','hẹn giờ: tài xế đang nghỉ vẫn có nút Chọn');await c.click('#pickCard [data-want="D5"]');await c.waitForTimeout(300);ok(await nut()==='✓ Đã chọn','hẹn giờ: chọn được tài xế đang nghỉ');
    await c.evaluate(()=>{setWhen('now');render()});await c.waitForTimeout(300);x=await xem();ok(x[0]===t0&&x[2],'đổi từ hẹn giờ về đi ngay: bỏ chọn tài xế đang nghỉ',x);await dat(true)}
   {const r=await c.evaluate(()=>{const g=VC.pickList;VC.pickList=()=>[];render();const e=document.getElementById('pickCard'),x=[e.innerText,!!e.querySelector('.pkfee'),e.querySelectorAll('.pk').length];VC.pickList=g;render();return x});ok(/Hiện chưa có tài xế .+ nào để bạn tự chọn/.test(r[0])&&!r[1]&&r[2]===1,'chưa có tài xế loại xe này: báo rõ, không hiện phí chọn',r)}
   await c.click('#pickCard [data-want="D10"]');await c.waitForTimeout(300);const t2=await c.evaluate(()=>calc().total);
   ok(t2-t0===300000,'chọn Khoa (khách quen, yêu thích) chỉ cộng 300.000 đ',t2-t0);
   ok(await c.locator('#pickCard .pk[data-want]:not([data-want=""])').first().getAttribute('data-want')==='D10','tài xế yêu thích đứng đầu danh sách');
   ok(/Đã đi 5 chuyến cùng bạn/.test(await c.locator('#pickCard .pk[data-want="D10"]').innerText()),'thẻ ghi số chuyến đã đi cùng');
   await c.click('#pickCard [data-rvs="D10"]');await c.waitForTimeout(300);await shot(c,'1-danh-gia');const rv=T(await c.locator('#shBody').innerText());
   ok(/Đánh giá tài xế Khoa/.test(rv)&&/Anh Khoa lái êm/.test(rv),'xem đánh giá của tài xế trước khi chọn',rv.slice(0,120));
   await c.evaluate(()=>closeSheet(true));
   ok(/Hay chạy tuyến này \(Vũng Tàu\)/.test(await c.locator('#pickCard .pk[data-want="D5"]').innerText()),'tài xế hay chạy tuyến này được đánh dấu');
   // Chọn lại tài xế khác khi Khoa không nhận
   await c.evaluate(()=>track('VC400004'));await c.waitForTimeout(800);
   ok(/quá xa điểm đón/.test(await c.locator('#drv').innerText()),'thấy lý do tài xế không nhận');
   await c.click('#drv [data-act="repick"]');await c.waitForTimeout(400);await c.click('#shBody [data-rp="D5"]');await c.waitForTimeout(600);
   const o4=await c.evaluate(()=>{const o=VC.orders().find(x=>x.id==='VC400004');return {want:o.want,total:o.total,w:VC.users()['0909123456'].pays.wallet,h:(o.wantHist||[]).length}});
   ok(o4.want==='D5'&&o4.total===1454000&&o4.w===1500000&&o4.h===1,'chọn lại Quang: trừ ví 500.000 đ, cộng lại phí vào cước',o4);
   // Yêu cầu hoàn phí khi chấm 2★
   await c.evaluate(()=>track('VC400006'));await c.waitForTimeout(800);
   await c.click('#pkRfGo');await c.waitForTimeout(300);await c.fill('#rfWhy','Tài xế đến trễ 40 phút, không gọi báo');await shot(c,'2-hoan-phi');await c.click('#rfSend');await c.waitForTimeout(400);
   ok(await c.evaluate(()=>VC.orders().find(x=>x.id==='VC400006').pkRf?.st)==='Chờ duyệt','gửi yêu cầu hoàn phí chọn tài xế');
   // Lưu / bỏ yêu thích
   await c.evaluate(()=>track('VC400002'));await c.waitForTimeout(800);await c.click('#drv [data-act="fav"]');await c.waitForTimeout(300);
   ok(await c.evaluate(()=>(VC.users()['0909123456'].fav||[]).length)===0,'bỏ lưu tài xế yêu thích');
   await c.click('#drv [data-act="fav"]');await c.waitForTimeout(300);
   ok(await c.evaluate(()=>(VC.users()['0909123456'].fav||[]).includes('D10')),'lưu lại tài xế yêu thích');
   ok(/Đặt lại với Khoa/.test(await c.locator('[data-act="again"]').first().innerText()),'nút Đặt lại với tài xế cũ');
   // Thông báo cho khách
   await c.evaluate(()=>{VC.pickRefund('VC400006',true,'NVC xin lỗi bạn.');VC.updOrder('VC400002',o=>{o.rate.reply={x:'Cảm ơn anh đã đi cùng em',t:Date.now(),st:'Hiện'}})});await c.waitForTimeout(2500);
   const IB=await c.evaluate(()=>VC.users()['0909123456'].inbox.map(x=>x.ti));
   ok(IB.some(t=>/Khoa không nhận chuyến VC400004/.test(t)),'thông báo: tài xế được chọn không nhận',IB);
   ok(IB.some(t=>/đã hoàn 300.000/.test(t)),'thông báo: NVC đã hoàn phí chọn tài xế',IB);
   ok(IB.some(t=>/đã trả lời đánh giá/.test(t)),'thông báo: tài xế trả lời đánh giá',IB);
   await c.click('#bell');await c.waitForTimeout(500);await shot(c,'8-thong-bao');
   ok(await c.locator('.inbox.new').count()>=3,'hộp thư hiện tin mới chưa đọc');
   // Huỷ chuyến có chọn tài xế sau khi tài xế đã xác nhận lịch
   await c.evaluate(()=>VC.updOrder('VC400007',o=>{o.dId='D10';o.drv=['Khoa','51K-450.27','0901000010','D10'];o.s=1;o.ts=[o.t,Date.now()]}));
   const w0=await c.evaluate(()=>VC.users()['0909123456'].pays.wallet);
   await c.evaluate(()=>track('VC400007'));await c.waitForTimeout(800);await c.click('[data-act="cancel"]');await c.waitForTimeout(300);
   const cs=T(await c.locator('#shBody').innerText());await shot(c,'9-huy-don');
   ok(/giữ lại 250.000/.test(cs),'huỷ sau khi tài xế xác nhận lịch: giữ lại 50% phí chọn',cs.slice(0,240));
   await c.click('#crY');await c.waitForTimeout(500);
   const cr=await c.evaluate(()=>{const o=VC.orders().find(x=>x.id==='VC400007');return {k:o.pkKeep,w:VC.users()['0909123456'].pays.wallet,sh:VC.pkKeepShare(o),kc:VC.ledger('D10').kc.length}});
   ok(cr.k===250000&&cr.w-w0===1204000&&cr.sh===200000&&cr.kc===1,'hoàn 1.204.000 đ vào ví, tài xế được bù 200.000 đ',{...cr,d:cr.w-w0});
   ok(await c.evaluate(()=>VC.pickCancel(VC.orders().find(x=>x.id==='VC400005')).keep)===0,'tài xế chưa nhận thì hoàn đủ phí chọn');
   await ctx.close()}

};
