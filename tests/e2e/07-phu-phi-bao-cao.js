// Mục 7. Phụ phí, phí chờ, thưởng tuần, báo cáo, sao lưu
// Chạy qua tests/e2e.js (ONLY=7 để chạy riêng mục này).
module.exports=async({b,nc,page,phone,ok,see,until,shot,seed,T,U,SH,ERR})=>{
  console.log('7. Phụ phí, phí chờ, thưởng tuần, báo cáo, sao lưu');
  {const ctx=await nc({...phone,acceptDownloads:true}),c=await page(ctx,'index.html');await c.evaluate(seed);
   const r=await c.evaluate(()=>{const p=n=>String(n).padStart(2,'0'),d=new Date(),md=p(d.getMonth()+1)+'-'+p(d.getDate());
     VC.setEx({phuPhi:{ngayLe:'01-01, '+md,lePhanTram:30,demPhanTram:20,demTu:22,demDen:5}});
     const at=h=>{const x=new Date(2026,6,15,h,30);return VC.surOf(+x)};const now=Date.now();
     return {hol:VC.surOf(now).ph,n23:at(23).pn,n3:at(3).pn,n12:at(12).pn,w:VC.waitFee({arr:now-25*60e3,vid:'c4'},now),wb:VC.waitFee({arr:now-12*60e3,vid:'bike'},now),w5:VC.waitFee({arr:now-8*60e3,vid:'c4'},now),
       b:[29,30,49,50,80].map(VC.bonusFor),nx:VC.bonusNext(12)}});
   ok(r.hol===30,'hôm nay là ngày lễ trong cấu hình: phụ phí 30%',r.hol);
   ok(r.n23===20&&r.n3===20&&r.n12===0,'phụ phí ban đêm từ 22 giờ tới 5 giờ sáng',r);
   ok(r.w.fee===15000&&r.w.m===15&&r.w.blocks===3,'chờ 25 phút ô tô: miễn 10 phút, 15 phút còn lại 15.000 đ',r.w);
   ok(r.wb.fee===3000&&r.w5.fee===0,'xe máy chờ 12 phút: 3.000 đ; chờ 8 phút: miễn phí',{wb:r.wb.fee,w5:r.w5.fee});
   ok(JSON.stringify(r.b)==='[0,300000,300000,600000,600000]'&&r.nx.need===18&&r.nx.a===300000,'thưởng tuần: 30 chuyến 300.000 đ, 50 chuyến 600.000 đ',r);
   await c.evaluate(()=>{try{render()}catch(e){}});await c.waitForTimeout(400);
   const bill=T(await c.locator('#bill').innerText());ok(/Phụ phí ngày lễ, Tết \(\+30%\)/.test(bill),'khách thấy dòng phụ phí ngày lễ trong bảng giá',bill.slice(0,300));
   if(SH)await c.locator('#bill').screenshot({path:SH+'/12-phu-phi.png'});
   // Tài xế Khoa đến điểm đón chuyến VC400008, chờ 25 phút
   const d=await page(ctx,'driver.html');await d.fill('#ph','0901000010');await d.click('#go');await d.waitForTimeout(300);await d.fill('#otp',await d.textContent('#demoOtp'));await d.waitForTimeout(1500);
   await d.click('[data-t="run"]').catch(()=>{});await d.waitForTimeout(400);
   const ab=d.locator('[data-arr="VC400008"]');ok(await ab.count()===1,'tài xế có nút Đã đến điểm đón');
   if(await ab.count()){await ab.click();await d.waitForTimeout(400)}
   ok(!!(await d.evaluate(()=>VC.orders().find(x=>x.id==='VC400008').arr)),'bấm Đã đến ghi giờ đến');
   await d.evaluate(()=>VC.updOrder('VC400008',o=>{o.arr=Date.now()-23*60e3}));await d.click('[data-t="new"]').catch(()=>{});await d.click('[data-t="run"]').catch(()=>{});await d.waitForTimeout(500);
   const wn=T(await d.locator('#main').innerText());ok(/15\.000/.test(wn),'tài xế thấy phí chờ đang tính',wn.match(/.{0,60}chờ.{0,80}/)?.[0]);
   await d.locator('[data-step="VC400008"]').first().scrollIntoViewIfNeeded().catch(()=>{});await shot(d,'13-phi-cho-tai-xe');
   // Trang theo dõi thấy tài xế đã đến
   const l=await c.evaluate(()=>VC.trackLink(VC.orders().find(x=>x.id==='VC400008'),0));const t=await page(ctx,l.startsWith('http')?l.replace(U,''):l.replace(/^\//,''));
   const tt=T(await t.locator('#m').innerText());ok(/Tài xế đã đến điểm đón/.test(tt)&&/15\.000/.test(tt),'trang theo dõi hiện tài xế đã đến và phí chờ',tt.match(/Tài xế đã đến.{0,80}/)?.[0]);
   if(await d.locator('[data-step="VC400008"]').count())await d.click('[data-step="VC400008"]');else await d.evaluate(()=>stepOrder('VC400008'));await d.waitForTimeout(500);
   const w=await d.evaluate(()=>{const o=VC.orders().find(x=>x.id==='VC400008');return {st:VC.stage(o),wait:o.wait,wal:VC.users()['0909123456'].pays.wallet,m:VC.money(o)}});
   ok(w.st===2&&w.wait&&w.wait.fee===15000&&!w.wait.cash&&w.wal===1985000,'đón khách sau 23 phút: chốt phí chờ 15.000 đ, trừ Ví NVC của khách',{st:w.st,wait:w.wait,wal:w.wal});
   ok(w.m.wf>0&&w.m.wf<15000,'tài xế hưởng phí chờ sau hoa hồng',w.m.wf);
   // Thưởng tuần
   await d.click('[data-t="earn"]');await d.waitForTimeout(500);const bc=T(await d.locator('.card.bonus').innerText().catch(()=>''));
   ok(/Thưởng tuần này/.test(bc)&&/Mốc thưởng: 30 chuyến 300\.000/.test(bc),'tab Tiền có thẻ thưởng tuần, thanh tiến độ',bc.slice(0,200));
   if(SH)await d.locator('.card.bonus').screenshot({path:SH+'/14-thuong-tuan.png'});
   const ws=await d.evaluate(()=>{VC.setEx({thuongTuan:{moc1:1,thuong1:100000,moc2:50,thuong2:600000}});const W=[0,1].map(i=>VC.weekStmt('D10',VC.weekOf(Date.now())-i*7*864e5)).find(r=>r.trips);return W&&{b:W.bonus,inc:W.inc,trips:W.trips,csv:VC.stmtCsv([W]).split('\n')[0]}});
   ok(ws&&ws.b===100000&&/Thưởng tuần/.test(ws.csv),'bảng kê tuần cộng thưởng, CSV có cột Thưởng tuần',ws);
   await ctx.close()}
  {const ctx=await nc({viewport:{width:1280,height:900},acceptDownloads:true}),a=await page(ctx,'admin.html');await a.evaluate(seed);
   await a.evaluate(()=>{const O=VC.orders();for(let i=0;i<6;i++)O.push({...O[0],id:'VC40100'+i,t:Date.now()-i*864e5-3*3600e3,ts:[0,1,2,3,4].map(k=>Date.now()-i*864e5-3*3600e3+k*6e5),total:200000+i*50000});
     O.push({...O[0],id:'VC401099',s:-2,cancel:{t:Date.now(),why:'Đổi ý: đi sau',by:'Khách'}});localStorage.vc_orders=JSON.stringify(O)});await a.reload();await a.waitForTimeout(1500);
   await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForTimeout(2500);
   ok(await a.locator('#nBak:not(.hide)').count()===1,'nhắc sao lưu khi chưa sao lưu lần nào');
   await a.click('[data-tab="rep"]');await a.waitForTimeout(800);
   {const nb=await a.locator('#pRep .chart .bar').count()-await a.locator('#opsCard .chart .bar').count()-await a.locator('#pfCard .chart .bar').count();ok(nb===54,'báo cáo có biểu đồ 30 ngày và 24 giờ',nb)}
   const rp=T(await a.locator('#pRep').innerText());ok(/Doanh thu 30 ngày/.test(rp)&&/Tỉ lệ huỷ/.test(rp)&&/Đổi ý/.test(rp)&&/Bến Thành|Quận 1 → Vũng Tàu/.test(rp)&&/Khoa/.test(rp),'báo cáo có doanh thu, tỉ lệ huỷ, lý do huỷ, tuyến, tài xế',rp.slice(0,300));
   await a.locator('#pRep .chart').first().locator('.bar').last().hover();await a.waitForTimeout(200);
   ok(await a.locator('#rtip:not(.hide)').count()===1&&/đơn xong/.test(await a.locator('#rtip').innerText()),'rê chuột lên cột hiện số liệu',await a.locator('#rtip').innerText());
   await shot(a,'15-bao-cao');
   await a.click('[data-rsvc="goods"]');await a.waitForTimeout(400);ok(/0 đơn huỷ|Chưa có đơn/.test(T(await a.locator('#pRep').innerText())),'lọc theo dịch vụ giao hàng');
   await a.click('[data-rsvc="all"]');await a.waitForTimeout(300);
   {const [dl]=await Promise.all([a.waitForEvent('download'),a.click('#repCsv')]);const csv=require('fs').readFileSync(await dl.path(),'utf8');
    ok(/^\ufeffNgày,Đơn xong,Đơn huỷ,Doanh thu/.test(csv)&&csv.trim().split('\n').length===31,'xuất CSV báo cáo 30 ngày',csv.slice(0,80))}
   await a.click('[data-tab="bak"]');await a.waitForTimeout(500);
   const [dl]=await Promise.all([a.waitForEvent('download'),a.click('#bkDl')]);const fp=await dl.path(),J=JSON.parse(require('fs').readFileSync(fp,'utf8'));
   ok(J.app==='NVC'&&JSON.parse(J.data.vc_orders).length===16&&!J.data.vc_admin&&/^nvc-sao-luu-\d{4}-\d{2}-\d{2}\.json$/.test(dl.suggestedFilename()),'tải bản sao lưu đủ đơn, không gồm mật khẩu quản trị',{f:dl.suggestedFilename(),k:Object.keys(J.data)});
   ok(await a.locator('#nBak.hide').count()===1,'sao lưu xong thì tắt nhắc');
   await a.evaluate(()=>{localStorage.vc_orders='[]'});
   await a.setInputFiles('#bkIn',fp);await a.waitForTimeout(500);const pv=T(await a.locator('#bkPrev').innerText());ok(/16 đơn/.test(pv),'xem trước bản sao lưu trước khi khôi phục',pv);
   await shot(a,'16-sao-luu');
   a.once('dialog',x=>x.accept());await a.click('#bkGo');await a.waitForTimeout(500);
   ok(await a.evaluate(()=>VC.orders().length)===16,'khôi phục lại đủ 16 đơn');
   await a.setInputFiles('#bkIn',{name:'x.json',mimeType:'application/json',buffer:Buffer.from('{"a":1}')});await a.waitForTimeout(400);
   ok(/không phải bản sao lưu NVC/.test(await a.locator('#bkPrev').innerText()),'từ chối file không phải bản sao lưu');
   await a.click('[data-tab="price"]');await a.waitForTimeout(1000);const pf=T(await a.locator('#form').innerText());
   ok(/Phụ phí ban đêm và ngày lễ/.test(pf)&&/Phí chờ/.test(pf)&&/Thưởng tài xế theo tuần/.test(pf),'Bảng giá có phụ phí, phí chờ, thưởng tuần');
   await a.fill('[data-p="thuongTuan.moc1"]','25');await a.fill('[data-p="phuPhi.ngayLe"]','01-01, 09-02');await a.click('#saveBtn');await a.waitForTimeout(400);
   const J2=JSON.parse(await a.inputValue('#json'));ok(J2.thuongTuan.moc1===25&&J2.phuPhi.ngayLe==='01-01, 09-02'&&J2.phiCho.mienPhut===10,'sửa Bảng giá lưu phụ phí, thưởng tuần',{t:J2.thuongTuan,p:J2.phuPhi});
   await ctx.close()}

};
