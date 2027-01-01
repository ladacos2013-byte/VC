// Mục 11. Ca trực, tài xế chấm khách, nhật ký quản trị, hướng dẫn lần đầu
// Chạy qua tests/e2e.js (ONLY=11 để chạy riêng mục này).
module.exports=async({b,nc,page,phone,ok,see,until,shot,seed,T,U,SH,ERR})=>{
  console.log('11. Ca trực, tài xế chấm khách, nhật ký quản trị, hướng dẫn lần đầu');
  {const ctx=await nc(phone),c=await page(ctx,'index.html');await c.evaluate(seed);const A='0909123456';
   // Dữ liệu 4 tuần: nhiều đơn thứ Sáu 18–22h để có giờ cao điểm
   await c.evaluate(()=>VC.need('vc-ops.js'));const r=await c.evaluate(A=>{const O=VC.orders(),o0=O.find(o=>o.id==='VC400001'),now=Date.now(),z=new Date(now);z.setHours(0,0,0,0);
     const fri=z.getTime()-((z.getDay()+2)%7||7)*864e5; // thứ Sáu gần nhất trước hôm nay; tính tới hết thứ Bảy đó để chạy vào tối thứ Sáu vẫn đủ 4 tuần trong 28 ngày
     for(let w=0;w<4;w++)for(let k=0;k<6;k++){const t=fri-w*7*864e5+19*3600e3+k*60e3;O.push({...o0,id:'VD'+w+k,t,ts:[0,1,2,3,4].map(i=>t+i*6e5),dId:'D5',drv:['Quang','51K-205.18','0901000005','D5'],rate:null})}
     VC.saveOrders(O);const D=VC.demand(O,Math.min(now,fri+2*864e5)),fw=(new Date(fri).getDay()+6)%7;
     const tmr=VC.dKey(now+864e5),e1=VC.shReg('D10',tmr,'18-22',true),e2=VC.shReg('D10',VC.dKey(now-864e5),'18-22',true),e3=VC.shReg('D10',tmr,'7-9',true),e4=VC.shReg('D10',VC.dKey(now+9*864e5),'6-10',true);
     // Ca hôm qua 18–22h đã chạy 2 chuyến (ghi thẳng vào dữ liệu vì không đăng ký được ca đã qua)
     const y=VC.dKey(now-864e5),[ya]=VC.shT(y,'18-22'),DR=VC.drivers(),d10=DR.find(d=>d.id==='D10');d10.shifts=[...(d10.shifts||[]),{dt:y,b:'18-22',t:now-3*864e5}];VC.saveDrivers(DR);
     const O2=VC.orders();[1,2].forEach(i=>{const t=ya+i*3600e3;O2.push({...o0,id:'VS'+i,t,ts:[0,1,2,3,4].map(k=>t+k*6e5),rate:null})});VC.saveOrders(O2);
     const st=VC.shState('D10',{dt:y,b:'18-22'}),wk=VC.weekOf(ya),W=VC.weekStmt('D10',wk),L=VC.ledger('D10'),cov=VC.coverage(7).find(x=>x.dt===tmr&&x.k==='18-22');
     return {fri19:Math.round(D.M[fw][19]*10)/10,max:D.max,e1,e2,e3,e4,st,shift:W.shift,inc:W.inc,csv:VC.stmtCsv([W]).split('\n')[0],lsh:L.shift,cov,peak:VC.shPeak('18-22'),blocks:VC.shBlocks()}},A);
   ok(r.fri19===6&&r.max>=6,'bản đồ nhu cầu: mỗi thứ Sáu 19h có 6 đơn trong 4 tuần → trung bình 6 đơn/tuần',{f:r.fri19,max:r.max});
   ok(r.e1===''&&/đã bắt đầu/.test(r.e2)&&/không có trong lịch/.test(r.e3)&&/tối đa 7 ngày/.test(r.e4),'đăng ký ca: được ca ngày mai, chặn ca đã qua, ca lạ, quá 7 ngày',r);
   ok(r.st.ok&&r.st.pk&&r.st.bonus===40000&&r.shift===40000&&/Thưởng ca trực/.test(r.csv)&&r.lsh>=40000,'chạy đủ 2 chuyến ca cao điểm: thưởng 40.000 đ vào bảng kê tuần',{st:r.st,shift:r.shift,lsh:r.lsh});
   ok(r.cov&&r.cov.reg.includes('D10')&&r.cov.pk,'độ phủ ca: ngày mai 18–22h có Khoa đăng ký',r.cov);
   // Tài xế chấm khách
   const cr=await c.evaluate(A=>{const a=VC.custRate('VC400009',2,['Bắt chờ lâu','Lạ']),b2=VC.custRate('VC400009',5,[]),old=VC.custRate('VC400001',5,[]);
     ['VC400002','VC400003'].forEach(id=>VC.updOrder(id,o=>{o.cRate={star:3,tags:['Bắt chờ lâu'],t:Date.now()}}));
     const s=VC.custScore(A),o=VC.orders().find(x=>x.id==='VC400009');return {a,b2,old,tags:o.cRate.tags,s}},A);
   ok(cr.a&&!cr.b2&&!cr.old&&JSON.stringify(cr.tags)==='["Bắt chờ lâu"]','tài xế chấm khách một lần trong 2 ngày sau chuyến; bỏ nhãn lạ',cr);
   ok(cr.s.n===3&&cr.s.txt==='2,7'&&cr.s.low&&cr.s.top[0][0]==='Bắt chờ lâu','điểm khách ★ 2,7 từ 3 lượt: dưới 3,5 nên bị đánh dấu thấp',cr.s);
   await c.evaluate(()=>{show('vMe');meRender()});await c.waitForTimeout(300);ok(/Điểm của bạn từ tài xế/.test(await c.locator('#vMe').innerText())&&/★ 2,7 · 3 lượt chấm/.test(T(await c.locator('#vMe').innerText())),'khách thấy điểm của mình ở Tài khoản');
   await c.evaluate(()=>pg(pgCScore));ok(await see(c.locator('#vSub'),/Điểm khách hàng của bạn/),'trang Điểm của bạn từ tài xế');ok(/Bắt chờ lâu/.test(await c.locator('#vSub').innerText())&&/dưới 3,5/.test(await c.locator('#vSub').innerText()),'khách thấy tài xế hay nhắc gì và cảnh báo điểm thấp');await shot(c,'30-diem-khach');
   // Tài xế: thấy điểm khách trước khi nhận, chấm khách, ca trực
   await c.evaluate(A=>{const O=VC.orders(),o0=O.find(o=>o.id==='VC400001');O.push({...o0,id:'VC411001',t:Date.now(),s:0,ts:[Date.now()],dId:null,drv:null,want:null,rate:null,cRate:null});VC.saveOrders(O)},A);
   const d=await page(ctx,'driver.html');for(let i=0;i<3&&!(await d.locator('#demoOtp').count());i++){await d.fill('#ph','0901000010');await d.click('#go');await d.waitForTimeout(500)}await d.fill('#otp',await d.textContent('#demoOtp'));
   await until(d,()=>!!document.querySelector('nav:not(.hide)'));await d.evaluate(()=>{const a=VC.drivers();a.find(x=>x.id==='D10').on=true;VC.saveDrivers(a)});await d.reload();await until(d,()=>!!document.querySelector('[data-take]'));
   ok(await see(d.locator('#main'),/Khách ★ 2,7 · 3 lượt chấm/),'tài xế thấy điểm khách (★ 2,7) trước khi bấm nhận đơn');
   if(SH)await d.locator('.job').first().screenshot({path:SH+'/31-diem-khach-truoc-khi-nhan.png'});
   await d.evaluate(()=>{const O=VC.orders();O.forEach(o=>{if(o.id==='VC400009')delete o.cRate});VC.saveOrders(O)});
   await d.click('[data-t="run"]');ok(await see(d.locator('#crCard'),/Chấm điểm khách/),'tab Chuyến có thẻ chấm điểm khách vừa chạy xong');if(SH)await d.locator('#crCard').screenshot({path:SH+'/32-cham-khach.png'});
   await d.click('[data-crs="VC400009"][data-v="4"]');await d.locator('#crT [data-t="Lịch sự"]').click();await d.click('#crGo');
   ok(await until(d,()=>{const o=VC.orders().find(x=>x.id==='VC400009');return o.cRate&&o.cRate.star===4&&o.cRate.tags[0]==='Lịch sự'}),'tài xế chấm khách 4 sao kèm nhãn Lịch sự');
   await d.click('[data-t="earn"]');ok(await see(d.locator('#shift'),/Ca trực/),'tab Tiền có thẻ ca trực');
   const sc=T(await d.locator('#shift').innerText());ok(/Giờ đông khách nhất: T\d 19–20h/.test(sc)&&/Đạt \+40\.000 đ/.test(sc),'thẻ ca trực có giờ đông khách và ca đã đạt thưởng',sc.slice(0,300));
   const tm=await d.evaluate(()=>VC.dKey(Date.now()+2*864e5));await d.click(`[data-sh="${tm}|10-14"]`);
   ok(await until(d,tm=>(VC.drivers().find(x=>x.id==='D10').shifts||[]).some(s=>s.dt===tm&&s.b==='10-14'),tm),'tài xế bấm đăng ký ca 10–14h ngày kia');
   ok(await d.locator(`[data-sh="${tm}|10-14"][aria-pressed="true"]`).count()===1,'nút ca đã đăng ký đổi trạng thái (aria-pressed)');
   if(SH)await d.locator('#shift').screenshot({path:SH+'/33-ca-truc.png'});
   await d.click(`[data-sh="${tm}|10-14"]`);ok(await until(d,tm=>!(VC.drivers().find(x=>x.id==='D10').shifts||[]).some(s=>s.dt===tm&&s.b==='10-14'),tm),'huỷ ca trước giờ ca hơn 2 tiếng');
   // Quản trị: độ phủ ca, khách điểm thấp, nhật ký
   const a=await ctx.newPage();await a.setViewportSize({width:1280,height:900});a.on('pageerror',e=>ERR.push('admin.html: '+e.message));a.on('dialog',x=>x.accept(x.defaultValue()));
   await a.goto(U+'admin.html');await a.waitForSelector('#pw');
   await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForSelector('#tabs:not(.hide)');
   await a.click('[data-tab="drv"]');ok(await see(a.locator('#cov'),/Độ phủ ca trực 7 ngày tới/),'quản trị thấy độ phủ ca trực');
   ok(/Khoa/.test(await a.locator('#cov').innerText())&&await a.locator('#cov .pill.bad').count()>0,'bảng độ phủ có tên tài xế đã đăng ký và ca thiếu tài xế');if(SH)await a.locator('#cov').screenshot({path:SH+'/34-do-phu-ca.png'});
   await a.click('[data-tab="rep"]');ok(await see(a.locator('#heat'),/Nhu cầu theo giờ trong tuần/),'báo cáo có bản đồ nhu cầu theo giờ');if(SH)await a.locator('#heat').screenshot({path:SH+'/35-ban-do-nhu-cau.png'});
   await a.click('[data-tab="cus"]');ok(await see(a.locator('#lowc'),/Khách bị tài xế chấm thấp \(1\)/),'quản trị thấy khách bị tài xế chấm thấp');ok(/★ 3,3 · 3 lượt/.test(await a.locator('#lowc').innerText()),'điểm khách sau khi tài xế chấm lại: (3+3+4)/3 = ★ 3,3');
   ok(/Nguyễn Văn A/.test(await a.locator('#lowc').innerText()),'danh sách có tên khách điểm thấp');
   await a.evaluate(()=>VC.updOrder('VC400006',o=>{o.cRate={star:1,tags:['Thái độ chưa tốt'],t:Date.now()}}));
   ok(await until(a,()=>(JSON.parse(localStorage.vc_adm_inbox||'[]')).some(x=>/chấm thấp/.test(x.ti))),'có lượt chấm thấp mới: quản trị nhận thông báo',await a.evaluate(()=>({ib:JSON.parse(localStorage.vc_adm_inbox||'[]').slice(0,4).map(x=>x.ti),ev:JSON.parse(localStorage.vc_adm_ev||'{}')['cs0909123456'],s:VC.custScore('0909123456'),ok:sessionStorage.vc_adm_ok})));
   await a.locator('#lowc [data-ul="0909123456"]').click();await until(a,()=>VC.users()['0909123456'].lock);
   await a.click('[data-tab="drv"]');await a.locator('[data-lock="D5"]').first().click();await until(a,()=>VC.drivers().find(d=>d.id==='D5').lock);
   await a.click('[data-tab="price"]');await a.waitForSelector('[data-p="caTruc.thuong"]');const pf=T(await a.locator('#form').innerText());
   ok(/Ca trực tài xế/.test(pf)&&/Đánh giá khách hàng/.test(pf),'Bảng giá có ca trực và đánh giá khách');
   await a.fill('[data-p="caTruc.thuong"]','50000');await a.fill('[data-p="danhGiaKhach.thap"]','3.8');await a.click('#saveBtn');await a.click('#saveBtn');
   const J=JSON.parse(await a.inputValue('#json'));ok(J.caTruc.thuong===50000&&J.danhGiaKhach.thap===3.8&&J.caTruc.caoDiem==='10-14, 18-22','sửa Bảng giá lưu thưởng ca và mức điểm thấp',{c:J.caTruc,g:J.danhGiaKhach});
   await a.click('[data-tab="log"]');ok(await see(a.locator('#pLog'),/Nhật ký thao tác quản trị/),'có tab Nhật ký');
   const lg=await a.evaluate(()=>VC.auditLog());const has=k=>lg.some(r=>r.k===k);
   ok(has('Khoá khách')&&has('Khoá tài xế')&&lg.filter(r=>r.k==='Sửa bảng giá').length===2&&lg.filter(r=>r.k==='Xuất bảng giá mới').length===1,'nhật ký ghi khoá khách, khoá tài xế, 2 mục sửa bảng giá (bấm lưu 2 lần chỉ ghi 1 lần)',lg.map(r=>r.k));
   const pr=lg.find(r=>r.obj.includes('caTruc.thuong'));ok(pr&&pr.b==='40000'&&pr.a==='50000'&&pr.who==='a@b.vn','mỗi dòng ghi người làm, giá trị trước và sau',pr);
   await a.selectOption('#lgK','Khoá tài xế');ok(await see(a.locator('#lgT'),/^1 dòng/),'lọc nhật ký theo việc');
   await a.selectOption('#lgK','');await a.fill('#lgQ','0909123456');ok(await see(a.locator('#lgT'),/^1 dòng/),'tìm trong nhật ký theo số điện thoại');await a.fill('#lgQ','');
   if(SH)await a.locator('#pLog').screenshot({path:SH+'/36-nhat-ky.png'});
   const [dl]=await Promise.all([a.waitForEvent('download'),a.click('#lgCsv')]);const csv=require('fs').readFileSync(await dl.path(),'utf8');
   ok(/^\ufeff?Thời gian,Người làm,Việc,Đối tượng,Trước,Sau,Ghi chú/.test(csv)&&/Khoá tài xế/.test(csv),'tải nhật ký CSV',csv.slice(0,120));
   // Khôi phục bản sao lưu không xoá nhật ký
   await a.click('[data-tab="bak"]');const [bk]=await Promise.all([a.waitForEvent('download'),a.click('#bkDl')]);const bp=await bk.path();
   await a.setInputFiles('#bkIn',bp);await a.waitForSelector('#bkGo');await a.click('#bkGo');
   ok(await until(a,()=>VC.auditLog().some(r=>r.k==='Khôi phục dữ liệu')&&VC.auditLog().some(r=>r.k==='Khoá tài xế')),'khôi phục dữ liệu vẫn giữ nhật ký và ghi thêm dòng khôi phục');
   await ctx.close()}
  // Hướng dẫn lần đầu (trình duyệt mới, chưa xem hướng dẫn)
  {const ctx=await b.newContext(phone),c=await ctx.newPage();c.on('pageerror',e=>ERR.push('index.html: '+e.message));await c.goto(U+'index.html');
   ok(await until(c,()=>!!document.querySelector('#tour [role=dialog]')),'lần đầu mở app khách hiện hướng dẫn');
   ok(await c.evaluate(()=>document.activeElement&&document.activeElement.classList.contains('tourG')),'tiêu điểm bàn phím nằm trong hộp hướng dẫn');
   ok(/Bước 1\/4/.test(await c.locator('#tour').innerText()),'hướng dẫn 4 bước, có số bước');await shot(c,'37-huong-dan-khach');
   for(let i=0;i<3;i++)await c.click('#tour .tourG');ok(/Bắt đầu dùng/.test(await c.locator('#tour .tourG').innerText())&&/Bước 4\/4/.test(await c.locator('#tour').innerText()),'bước cuối có nút Bắt đầu dùng');
   await c.click('#tour .tourG');ok(await until(c,()=>!document.getElementById('tour')&&!!localStorage.vc_tour_c),'xong hướng dẫn thì đóng và nhớ đã xem');
   await c.reload();await c.waitForTimeout(800);ok(await c.locator('#tour').count()===0,'mở lại app không hiện hướng dẫn nữa');
   await c.click('#help');ok(await until(c,()=>!!document.getElementById('tour')),'nút ? mở lại hướng dẫn');await c.keyboard.press('Escape');ok(await until(c,()=>!document.getElementById('tour')),'phím Esc đóng hướng dẫn');
   const d=await ctx.newPage();d.on('pageerror',e=>ERR.push('driver.html: '+e.message));await d.goto(U+'driver.html');await d.waitForSelector('#ph');
   ok(await d.locator('#tour').count()===0,'app tài xế chưa hiện hướng dẫn khi chưa đăng nhập');
   for(let i=0;i<3&&!(await d.locator('#demoOtp').count());i++){await d.fill('#ph','0901000010');await d.click('#go');await d.waitForTimeout(500)}await d.fill('#otp',await d.textContent('#demoOtp'));
   ok(await until(d,()=>!!document.querySelector('#tour [role=dialog]')),'tài xế đăng nhập lần đầu thấy hướng dẫn');
   ok(/Chào mừng tài xế NVC/.test(await d.locator('#tour').innerText()),'hướng dẫn tài xế: nhận đơn, cách tính tiền, ca trực');await shot(d,'38-huong-dan-tai-xe');
   await d.click('#tour .tourS');ok(await until(d,()=>!document.getElementById('tour')&&!!localStorage.vc_tour_d),'Bỏ qua đóng hướng dẫn tài xế');
   await ctx.close()}

};
