// Kiểm thử tự động trên cả 4 trang (app khách, app tài xế, quản trị, theo dõi đơn): luồng đặt giao hàng từ đầu đến cuối,
// tính năng chọn tài xế, huỷ đơn, bảng kê tuần, thông báo cho khách, bảng giá, và giao diện điện thoại không tràn ngang.
// Chạy: python3 -m http.server 8765 (ở thư mục gốc repo) rồi: node tests/e2e.js
// Cần gói playwright (npm i playwright) và trình duyệt Chromium (npx playwright install chromium).
// Dữ liệu là dữ liệu mẫu, chỉ nằm trong bộ nhớ trình duyệt của lần chạy thử.
const {chromium}=require('playwright');
const U=process.env.VC_URL||'http://localhost:8765/';
let fail=0,pass=0;
const ok=(c,msg,extra)=>{if(c){pass++;console.log('  ✓ '+msg)}else{fail++;console.log('  ✗ '+msg+(extra!==undefined?' → '+JSON.stringify(extra):''))}};
const SH=process.env.SHOTS,shot=async(p,n)=>{if(SH)await p.screenshot({path:SH+'/'+n+'.png'})};
const T=s=>String(s).replace(/\s+/g,' ');

// Dữ liệu mẫu: khách A (ví 2.000.000 đ, lưu Khoa D10 là tài xế yêu thích), các chuyến xa Chợ Bến Thành → Vũng Tàu
function seed(){const D={D10:['Khoa','51K-450.27','0901000010','D10'],D5:['Quang','51K-205.18','0901000005','D5']},A='0909123456';
  localStorage.vc_users=JSON.stringify({[A]:{ph:A,n:'Nguyễn Văn A',t:Date.now(),ref:'VC123456',saved:[],pays:{wallet:2000000,links:[],cards:[],def:'Ví NVC',tx:[]},vouchers:[],inbox:[],chat:[],fav:['D10']}});
  localStorage.setItem(VC.K.sess,JSON.stringify(A));
  const mk=(id,h,o)=>{const t=Date.now()-h*3600e3;return {id,t,uid:A,sn:'Nguyễn Văn A',sp:A,rn:'Nguyễn Văn A',rp:A,from:'Chợ Bến Thành, Quận 1',to:'Bãi Sau, Vũng Tàu',drops:['Bãi Sau, Vũng Tàu'],kind:'ride',pax:1,what:'1 người',vid:'c4',veh:'Ô tô 4 chỗ',km:87.1,pay:'Ví NVC',manual:true,s:0,ts:[t],chat:[],otp:['1234'],total:954000,sub:954000,lines:[['Cước ô tô 4 chỗ (87,1 km)',954000]],...o}};
  const done=(id,h,dId,o)=>mk(id,h,{s:4,ts:[0,1,2,3,4].map(k=>Date.now()-h*3600e3+k*600e3),dId,drv:D[dId],...o});
  const pick=(n,extra)=>({want:'D10',wantN:'Khoa',pickFee:n,total:954000+n,sub:954000+n,lines:[['Cước',954000],['Phí chọn tài xế Khoa',n]],...extra});
  localStorage.vc_orders=JSON.stringify([
    done('VC400001',96,'D10'),done('VC400002',72,'D10',{rate:{star:5,tags:['Nhiệt tình'],tip:0,msg:'Anh Khoa lái êm'}}),
    done('VC400003',48,'D10',pick(500000,{pickCut:0.3,rate:{star:5,tags:[],tip:0,msg:''}})),
    done('VC400006',30,'D10',pick(300000,{pickDisc:200000,pickCut:0.3,rate:{star:2,tags:['Trễ giờ'],tip:0,msg:'Đến trễ 40 phút'}})),
    mk('VC400004',0.5,{want:'D10',wantN:'Khoa',wantNo:true,wantWhy:'Quá xa điểm đón',pickFee:500000,pickRef:Date.now()-60e3}),
    mk('VC400005',0.05,pick(500000,{wantT:Date.now(),wantMin:15,pay:'Tiền mặt'})),
    mk('VC400007',0.1,pick(500000,{at:Date.now()+20*3600e3,wantT:Date.now(),wantMin:18*60,km:87.1})),
    mk('VC400008',0.1,{at:Date.now()+20.5*3600e3,dId:'D10',drv:D.D10,s:1,ts:[Date.now()-6e5,Date.now()-3e5]}),
    done('VC400009',0.7,'D10')]);
  const DR=VC.drivers();DR.find(d=>d.id==='D5').areas='Vũng Tàu, Long Hải';VC.saveDrivers(DR)}

(async()=>{const b=await chromium.launch();const ERR=[];
  const page=async(ctx,f)=>{const p=await ctx.newPage();p.on('pageerror',e=>ERR.push(f+': '+e.message));await p.goto(U+f);await p.waitForTimeout(1800);return p};
  const phone={viewport:{width:390,height:844}};

  console.log('1. Lõi dùng chung');
  {const ctx=await b.newContext(phone),p=await page(ctx,'index.html');await p.evaluate(seed);
   const r=await p.evaluate(()=>{const o=VC.orders(),c=VC.pickCfg();return {cfg:c,rv:VC.pickRv('D10',o),share3:VC.pickShare(o.find(x=>x.id==='VC400003')),share6:VC.pickShare(o.find(x=>x.id==='VC400006')),disc:VC.pickDiscFor('0909123456','D10',o),hold:VC.pickHoldMin(Date.now()+10*3600e3),clash:VC.pickClash(o).length}});
   ok(r.cfg.phi===500000&&r.cfg.giuPhut===15&&r.cfg.mocSao===4.8&&r.cfg.quenSoChuyen===3,'cấu hình chonTaiXe tải từ gia-cuoc.json',r.cfg);
   ok(r.rv.n===2&&r.rv.txt==='3,5'&&!r.rv.hi,'điểm khách chọn riêng: 2 đánh giá ★ 3,5, chưa có huy hiệu',r.rv);
   ok(r.share3===350000,'hoa hồng riêng 30%: tài xế hưởng 350.000 đ',r.share3);
   ok(r.share6===350000,'ưu đãi khách quen: tài xế vẫn hưởng trên phí đầy đủ',r.share6);
   ok(r.disc===200000,'khách đi 5 chuyến với tài xế yêu thích được giảm 200.000 đ',r.disc);
   ok(r.hold>=7*60,'chuyến đặt trước: giữ đơn tới trước giờ đón 2 tiếng',r.hold);
   ok(r.clash===1,'phát hiện trùng lịch của Khoa',r.clash);
   const r2=await p.evaluate(()=>{const o=VC.orders();o.find(x=>x.id==='VC400002').want='D10';o.find(x=>x.id==='VC400002').rate.star=5;
     const L=[...o,...[5,5,5].map((s,i)=>({...o[2],id:'X'+i,rate:{star:s}}))];return VC.pickRv('D10',L)}); 
   ok(r2.n===6&&r2.txt==='4,5','điểm trung bình 6 đánh giá (5,2,5,5,5,5) = 4,5',r2);
   await ctx.close()}

  console.log('2. App khách');
  {const ctx=await b.newContext(phone),c=await page(ctx,'index.html');await c.evaluate(seed);await c.reload();await c.waitForTimeout(1500);
   await c.locator('[data-svc="ride"]').first().click();await c.waitForTimeout(300);
   await c.fill('#from','Chợ Bến Thành, Quận 1');await c.fill('#to','Bãi Sau, Vũng Tàu');await c.locator('#to').blur();await c.waitForTimeout(300);await c.click('#veh .v[data-id="c4"]');await c.waitForTimeout(300);
   ok(await c.locator('[data-m="hour"],#hourBox,#hrs').count()===0&&!/theo giờ/i.test(await c.locator('body').innerText()),'không còn mục đặt xe theo giờ');
   const t0=await c.evaluate(()=>calc().total);await c.click('#pickCard [data-want="D5"]');await c.waitForTimeout(300);const t1=await c.evaluate(()=>calc().total);
   ok(t1-t0===500000,'chọn tài xế Quang cộng 500.000 đ',t1-t0);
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

  console.log('3. App tài xế');
  {const ctx=await b.newContext(phone),a=await page(ctx,'index.html');await a.evaluate(seed);
   const d=await page(ctx,'driver.html');await d.fill('#ph','0901000010');await d.click('#go');await d.waitForTimeout(300);await d.fill('#otp',await d.textContent('#demoOtp'));await d.waitForTimeout(1500);
   await d.click('[data-t="new"]');await d.waitForTimeout(300);
   const job=T(await d.locator('.job',{has:d.locator('[data-take="VC400007"]')}).first().innerText().catch(()=>''));
   await d.locator('.job',{has:d.locator('[data-take="VC400007"]')}).first().scrollIntoViewIfNeeded();await shot(d,'3-xac-nhan-lich');ok(/Khách đặt lịch/.test(job)&&/Xác nhận lịch/.test(job),'đơn đặt trước có nút Xác nhận lịch',job.slice(0,160));
   ok(/Khách quen/.test(T(await d.locator('.job').first().innerText())),'nhãn khách quen');
   await d.click('[data-nowant="VC400005"]');await d.waitForTimeout(300);await d.click('#shBody [data-why="0"]');await d.waitForTimeout(500);
   const o5=await d.evaluate(()=>VC.orders().find(x=>x.id==='VC400005'));
   ok(o5.wantWhy==='Đang chạy chuyến khác'&&o5.pickRef&&o5.total===954000,'không nhận có lý do, đơn tiền mặt bỏ phí chọn',{w:o5.wantWhy,t:o5.total});
   await d.click('[data-take="VC400007"]');await d.waitForTimeout(500);
   ok(await d.evaluate(()=>VC.orders().find(x=>x.id==='VC400007').dId)==='D10','xác nhận lịch chuyến đặt trước');
   await d.click('[data-t="me"]');await d.waitForTimeout(400);
   await d.click('[data-reply="VC400006"]');await d.waitForTimeout(300);await d.fill('#rpTx','Em xin lỗi anh, hôm đó kẹt xe cao tốc.');await shot(d,'4-tra-loi');await d.click('#rpGo');await d.waitForTimeout(400);
   ok(await d.evaluate(()=>VC.orders().find(x=>x.id==='VC400006').rate.reply?.st)==='Hiện','tài xế trả lời đánh giá');
   await a.evaluate(()=>VC.updOrder('VC400006',o=>{o.pkRf={why:'Trễ 40 phút',t:Date.now(),st:'Chờ duyệt'}}));await d.waitForTimeout(500);
   await d.evaluate(()=>app());await d.waitForTimeout(300);
   await d.click('[data-pkexp="VC400006"]');await d.waitForTimeout(300);await d.fill('#rpTx','Kẹt xe, em đã nhắn khách báo trễ.');await d.click('#rpGo');await d.waitForTimeout(400);
   ok(!!(await d.evaluate(()=>VC.orders().find(x=>x.id==='VC400006').pkRf.drv)),'tài xế giải trình yêu cầu hoàn phí');
   // Thông báo khách chọn chấm thấp dùng biểu tượng cảnh báo
   await a.evaluate(()=>VC.updOrder('VC400008',o=>{o.s=4;o.ts=[...o.ts,Date.now(),Date.now(),Date.now()];o.want='D10';o.rate={star:2,tags:[],tip:0,msg:''}}));await d.waitForTimeout(5000);
   const bn=await d.locator('.nbn').count()?T(await d.locator('.nbn').innerText()):'';
   ok(/⚠️/.test(bn)&&/chấm 2 sao/.test(bn),'thông báo chấm thấp có biểu tượng ⚠️',bn);
   await d.click('[data-t="earn"]');await d.waitForTimeout(300);await d.click('[data-per="week"]');await d.waitForTimeout(300);
   ok(/Phí khách chọn bạn/.test(await d.locator('.box').first().innerText()),'tab Tiền tách dòng phí khách chọn');
   ok(/Bảng kê tuần/.test(await d.locator('#main').innerText()),'tab Tiền có bảng kê tuần');
   {const [dl]=await Promise.all([d.waitForEvent('download'),d.click('#myCsv')]);const csv=require('fs').readFileSync(await dl.path(),'utf8');
    ok(/Tuần,Mã tài xế,Tài xế/.test(csv)&&/D10,Khoa/.test(csv),'tài xế tải bảng kê CSV',csv.slice(0,160))}
   await d.click('[data-t="me"]');await d.waitForTimeout(300);await d.uncheck('#pkOn');await d.waitForTimeout(400);
   ok(await d.evaluate(()=>VC.drivers().find(x=>x.id==='D10').pkOff&&!VC.pickList('c4').some(p=>p.d.id==='D10')),'tài xế tắt nhận khách chọn: không còn trong danh sách chọn');
   await d.fill('#pkAreas','Vũng Tàu; Phan Thiết');await d.click('#pkSave');await d.waitForTimeout(400);
   ok(await d.evaluate(()=>VC.drivers().find(x=>x.id==='D10').areas)==='Vũng Tàu, Phan Thiết','lưu khu vực hay chạy');
   await d.locator('.pkset').scrollIntoViewIfNeeded();await shot(d,'10-tat-nhan');
   await d.check('#pkOn');await d.waitForTimeout(300);
   ok(await d.evaluate(()=>!VC.drivers().find(x=>x.id==='D10').pkOff),'bật lại nhận khách chọn');
   await ctx.close()}

  console.log('4. Trang quản trị');
  {const ctx=await b.newContext({viewport:{width:1280,height:900}}),a=await page(ctx,'admin.html');
   await a.evaluate(seed);await a.evaluate(()=>{VC.updOrder('VC400006',o=>{o.pkRf={why:'Trễ 40 phút',t:Date.now(),st:'Chờ duyệt'};o.rate.reply={x:'Em xin lỗi',t:Date.now(),st:'Hiện'}});const D=VC.drivers();D.find(x=>x.id==='D5').pkOff=true;VC.saveDrivers(D)});await a.reload();await a.waitForTimeout(1500);
   await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForTimeout(2500);
   const dash=T(await a.locator('#pDash .card',{hasText:'Khách chọn tài xế'}).first().innerText());
   if(SH)await a.locator('#pDash .card',{hasText:'Khách chọn tài xế'}).first().screenshot({path:SH+'/5-quan-tri.png'});ok(/Trùng lịch/.test(dash),'cảnh báo trùng lịch chuyến đặt trước');
   ok(/Chuyến đặt trước đã chọn tài xế/.test(dash),'lịch chuyến đặt trước');
   ok(/Ưu đãi khách quen/.test(dash)&&/NVC chịu 200.000/.test(dash),'báo cáo ưu đãi khách quen',dash.match(/Ưu đãi khách quen.{0,80}/)?.[0]);
   ok(/Lý do tài xế không nhận/.test(dash),'thống kê lý do không nhận');
   ok(/Tài xế đang tắt nhận khách chọn riêng \(1\)/.test(dash)&&/Quang \(D5/.test(dash),'danh sách tài xế tắt nhận khách chọn',dash.match(/Tài xế đang tắt.{0,80}/)?.[0]);
   await a.click('[data-tab="drv"]');await a.waitForTimeout(400);
   await a.locator('[data-pkrf="VC400006"]').first().scrollIntoViewIfNeeded();await shot(a,'6-duyet-hoan');ok(await a.locator('[data-rph="VC400006"]').count()===1,'danh sách câu trả lời của tài xế');
   await a.click('[data-rph="VC400006"]');await a.waitForTimeout(300);
   ok(await a.evaluate(()=>VC.orders().find(x=>x.id==='VC400006').rate.reply.st)==='Đã ẩn','ẩn câu trả lời');
   a.once('dialog',dl=>dl.accept('NVC xin lỗi'));await a.click('[data-pkrf="VC400006"][data-v="1"]');await a.waitForTimeout(400);
   const r=await a.evaluate(()=>{const o=VC.orders().find(x=>x.id==='VC400006');return {st:o.pkRf.st,share:VC.pickShare(o),w:VC.users()['0909123456'].pays.wallet}});
   ok(r.st==='Đã hoàn'&&r.share===0&&r.w===2300000,'duyệt hoàn phí: ví khách +300.000 đ, tài xế không nhận phí chọn',r);
   const sc=T(await a.locator('#pDrv .card',{hasText:'Bảng kê tuần cho tài xế'}).innerText());ok(/Khoa/.test(sc),'bảng kê tuần có tài xế Khoa',sc.slice(0,200));
   {const [dl]=await Promise.all([a.waitForEvent('download'),a.click('#wkCsv')]);const csv=require('fs').readFileSync(await dl.path(),'utf8');
    ok(/^\ufeffTuần,Mã tài xế/.test(csv)&&/D10,Khoa/.test(csv),'quản trị xuất CSV bảng kê',csv.slice(0,160))}
   a.once('dialog',dl=>dl.accept());await a.click('[data-wkpay="D10"]');await a.waitForTimeout(400);
   const wp=await a.evaluate(()=>{const r=VC.weekStmt('D10',VC.weekOf(Date.now()));return {done:r.done,S:VC.drivers().find(x=>x.id==='D10').settle.filter(x=>x.wk).length}});
   ok(wp.done&&wp.S===1,'bấm Đã thanh toán ghi khoản đối soát của tuần',wp);
   if(SH)await a.locator('#pDrv .card',{hasText:'Bảng kê tuần cho tài xế'}).screenshot({path:SH+'/11-bang-ke.png'});
   await a.click('[data-tab="price"]');await a.waitForTimeout(1200);
   const pr=T(await a.locator('#form .card',{hasText:'Chọn tài xế (chuyến xa)'}).first().innerText());
   ok(/Ưu đãi khách quen/.test(pr)&&/Chuyến đặt trước/.test(pr)&&/Huy hiệu/.test(pr),'Bảng giá có ô cấu hình mới');
   ok(/Khách huỷ sau khi tài xế được chọn đã nhận/.test(pr),'Bảng giá có ô % hoàn khi khách huỷ');
   ok(!/theo giờ/i.test(await a.locator('#pPrice, main').first().innerText())&&await a.locator('[data-p*="goiGio"],[data-p*="thueGio"]').count()===0,'Bảng giá không còn ô thuê theo giờ');
   await a.fill('[data-p="chonTaiXe.phi"]','600000');await a.click('#saveBtn');await a.waitForTimeout(400);
   const J=JSON.parse(await a.inputValue('#json'));ok(J.chonTaiXe.phi===600000&&J.chonTaiXe.huyHoanPhanTram===50&&J.xe&&!J.thueGio&&!JSON.stringify(J).includes('goiGio'),'sửa Bảng giá tạo đúng nội dung gia-cuoc.json',J.chonTaiXe);
   await ctx.close()}

  console.log('5. Trang theo dõi đơn');
  {const ctx=await b.newContext(phone),c=await page(ctx,'index.html');await c.evaluate(seed);
   await c.evaluate(()=>VC.updOrder('VC400007',o=>{o.dId='D10';o.drv=['Khoa','51K-450.27','0901000010','D10'];o.s=1;o.ts=[o.t,Date.now()]}));
   const go=async id=>{const l=await c.evaluate(id=>VC.trackLink(VC.orders().find(x=>x.id===id),0),id);await c.goto(l.startsWith('http')?l:U+l.replace(/^\//,''));await c.waitForTimeout(1200);return T(await c.locator('#m').innerText())};
   const t7=await go('VC400007');await shot(c,'7-theo-doi');ok(/đã xác nhận lịch/.test(t7),'chuyến đặt trước: tài xế đã xác nhận lịch');
   ok(/Đến trễ 40 phút/.test(t7),'hồ sơ tài xế có đánh giá gần nhất',t7.slice(0,300));
   await c.evaluate(()=>VC.updOrder('VC400007',o=>{o.cancel={t:Date.now(),why:'Đổi ý',by:'Khách'};o.pkKeep=250000}));
   ok(/NVC giữ 250.000/.test(await go('VC400007')),'đơn huỷ hiện khoản giữ lại bù tài xế');
   const t4=await go('VC400005');ok(/Khoa/.test(t4),'trang theo dõi mở được đơn khách chọn tài xế');
   await ctx.close()}

  console.log('6. Đặt giao hàng từ đầu đến cuối');
  {const ctx=await b.newContext(phone),c=await page(ctx,'index.html');
   await c.evaluate(()=>{localStorage.vc_settings=JSON.stringify({sim:false})});await c.reload();await c.waitForTimeout(1500);
   await c.fill('#rn0','Trần B');await c.fill('#rp0','0912345678');await c.click('#go');await c.waitForTimeout(400);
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

  console.log('7. Giao diện điện thoại không tràn ngang');
  {const ctx=await b.newContext(phone),c=await page(ctx,'index.html');await c.evaluate(seed);
   const wide=async(p,n)=>{const w=await p.evaluate(()=>{const r=[],t=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let x;while((x=t.nextNode())){const g=document.createRange();g.selectNodeContents(x);if(g.getBoundingClientRect().right>innerWidth+1)r.push(x.textContent.trim().slice(0,40))}
     return {px:document.documentElement.scrollWidth-innerWidth,chữ:r.slice(0,3)}});ok(w.px<=1,n+' vừa màn hình 390 px',w)};
   await c.reload();await c.waitForTimeout(1500);await wide(c,'app khách: trang đặt');
   await c.evaluate(()=>track('VC400006'));await c.waitForTimeout(800);await wide(c,'app khách: theo dõi đơn');
   const d=await page(ctx,'driver.html');await d.fill('#ph','0901000010');await d.click('#go');await d.waitForTimeout(300);await d.fill('#otp',await d.textContent('#demoOtp'));await d.waitForTimeout(1500);
   for(const t of ['new','run','earn','me']){await d.click(`[data-t="${t}"]`);await d.waitForTimeout(400);await wide(d,'app tài xế: tab '+t)}
   const a=await page(ctx,'admin.html');await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForTimeout(2000);
   for(const t of ['dash','ord','drv','price']){if(await a.locator(`[data-tab="${t}"]`).count()){await a.click(`[data-tab="${t}"]`);await a.waitForTimeout(700);await wide(a,'quản trị: tab '+t)}}
   const l=await c.evaluate(()=>VC.trackLink(VC.orders().find(x=>x.id==='VC400008'),0));const t=await page(ctx,l.startsWith('http')?l.replace(U,''):l.replace(/^\//,''));await wide(t,'trang theo dõi');
   await ctx.close()}

  await b.close();
  ok(ERR.length===0,'không có lỗi JavaScript trên trang',ERR);
  console.log(`\n${pass} đạt, ${fail} lỗi`);process.exit(fail?1:0)})().catch(e=>{console.error(e);process.exit(1)});
