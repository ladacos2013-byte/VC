// Kiểm thử tự động trên cả 4 trang (app khách, app tài xế, quản trị, theo dõi đơn): luồng đặt giao hàng từ đầu đến cuối,
// tính năng chọn tài xế, huỷ đơn, bảng kê tuần, thông báo cho khách, bảng giá, và giao diện điện thoại không tràn ngang.
// Chạy: python3 -m http.server 8765 (ở thư mục gốc repo) rồi: node tests/e2e.js
// Cần gói playwright (npm i playwright) và trình duyệt Chromium (npx playwright install chromium).
// Dữ liệu là dữ liệu mẫu, chỉ nằm trong bộ nhớ trình duyệt của lần chạy thử.
const {chromium}=require('playwright');
const U=process.env.VC_URL||'http://localhost:8765/';
let fail=0,pass=0;
// Mục lỗi: chụp màn hình mọi trang đang mở vào FAIL_SHOTS (GitHub lưu thành artifact) để xem lỗi ngay
// PART=1 chạy mục 1–8 và 16, PART=2 chạy mục 9–15 và 17 (GitHub chạy 2 phần song song cho nhanh); không đặt PART thì chạy hết
const PART=process.env.PART,ONLY=process.env.ONLY,RUN=n=>ONLY?ONLY.split(',').includes(String(n)):!PART||(PART==='1'?n<=8||n===16:(n>=9&&n<16)||n===17); // ONLY=16 chạy riêng một mục
const FS=process.env.FAIL_SHOTS||process.env.SHOTS,PEND=[];let BR=null;
if(process.env.FAIL_SHOTS)require('fs').mkdirSync(process.env.FAIL_SHOTS,{recursive:true});
const ok=(c,msg,extra)=>{if(c){pass++;console.log('  ✓ '+msg)}else{fail++;console.log('  ✗ '+msg+(extra!==undefined?' → '+JSON.stringify(extra):''));
  if(FS&&BR){const n=fail,slug=msg.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/[^a-zA-Z0-9]+/g,'-').slice(0,50);BR.contexts().flatMap(c=>c.pages()).forEach((p,i)=>PEND.push(p.screenshot({path:`${FS}/LOI-${n}-${slug}-${i}.png`}).catch(()=>{})))}}};
const SH=process.env.SHOTS,shot=async(p,n)=>{if(SH)await p.screenshot({path:SH+'/'+n+'.png'})};
// Chờ theo điều kiện thay vì chờ cố định: máy GitHub chậm hơn vẫn không báo lỗi oan. Trả về true/false, hết giờ thì false.
const until=(p,fn,arg,ms=6000)=>p.waitForFunction(fn,arg,{timeout:ms,polling:100}).then(()=>true,()=>false);
const see=async(loc,re,ms=6000)=>{const t=Date.now();do{const x=await loc.innerText().catch(()=>'');if(re.test(x))return true;await new Promise(r=>setTimeout(r,100))}while(Date.now()-t<ms);return false};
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

(async()=>{const b=await chromium.launch();BR=b;const ERR=[];
  // Ô bản đồ OpenStreetMap: kiểm thử không tải từ máy chủ thật, trả ô màu nền thay thế
  {const _nc=b.newContext.bind(b),TILE=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGO4/+IOAAVNAqRW9JQaAAAAAElFTkSuQmCC','base64');b.newContext=async o=>{const c=await _nc(o);await c.route(/tile\.openstreetmap\.org/,r=>r.fulfill({status:200,contentType:'image/png',body:TILE}));return c}}
  // Đã xem hướng dẫn lần đầu (trừ mục kiểm thử riêng phần hướng dẫn) để hộp hướng dẫn không che các nút
  const nc=async o=>{const c=await b.newContext(o);await c.addInitScript(()=>{try{for(const k of ['vc_tour_c','vc_tour_d'])if(!localStorage.getItem(k))localStorage.setItem(k,'1')}catch(e){}});return c};
  const page=async(ctx,f)=>{const p=await ctx.newPage();p.on('pageerror',e=>ERR.push(f+': '+e.message));await p.goto(U+f);await p.waitForTimeout(1800);return p};
  const phone={viewport:{width:390,height:844}};

  if(RUN(1)){
  console.log('1. Lõi dùng chung');
  {const ctx=await nc(phone),p=await page(ctx,'index.html');await p.evaluate(seed);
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

  }
  if(RUN(2)){
  console.log('2. App khách');
  {const ctx=await nc(phone),c=await page(ctx,'index.html');await c.evaluate(seed);await c.reload();await c.waitForTimeout(1500);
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

  }
  if(RUN(3)){
  console.log('3. App tài xế');
  {const ctx=await nc(phone),a=await page(ctx,'index.html');await a.evaluate(seed);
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

  }
  if(RUN(4)){
  console.log('4. Trang quản trị');
  {const ctx=await nc({viewport:{width:1280,height:900}}),a=await page(ctx,'admin.html');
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

  }
  if(RUN(5)){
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

  }
  if(RUN(6)){
  console.log('6. Đặt giao hàng từ đầu đến cuối');
  {const ctx=await nc(phone),c=await page(ctx,'index.html');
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

  }
  if(RUN(7)){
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
   ok(await a.locator('#pRep .chart .bar').count()===54,'báo cáo có biểu đồ 30 ngày và 24 giờ',await a.locator('#pRep .chart .bar').count());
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

  }
  if(RUN(8)){
  console.log('8. Giấy tờ tài xế, an toàn, doanh nghiệp, giờ vắng, giới thiệu, dung lượng');
  {const ctx=await nc({...phone,acceptDownloads:true}),c=await page(ctx,'index.html');await c.evaluate(seed);
   const A='0909123456',E='0912345678';
   await c.evaluate(([A,E])=>{const now=Date.now(),ymd=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')},D=VC.drivers();
     D.find(d=>d.id==='D5').docs={bl:{no:'B2-111',exp:ymd(now-2*864e5)},dk:{no:'DK-1',exp:ymd(now+200*864e5)},bh:{no:'BH-1',exp:ymd(now+5*864e5)}};
     D.find(d=>d.id==='D10').docs={bl:{no:'B2-222',exp:ymd(now+400*864e5)},dk:{no:'DK-2',exp:ymd(now+20*864e5)},bh:{no:'BH-2',exp:ymd(now+300*864e5)}};VC.saveDrivers(D);
     const pu=(ph,n,x)=>VC.putUser({ph,n,t:now,ref:'VC'+ph.slice(-6),saved:[],pays:{wallet:0,links:[],cards:[],def:'Tiền mặt',tx:[]},vouchers:[],inbox:[],chat:[],devices:[],...x});
     pu(E,'Trần B',{});pu('0911000001','Người giới thiệu',{ref:'VCREF01',dev0:'M-a'});pu('0911000002','Bạn mới',{refBy:'VCREF01',dev0:'M-b'});pu('0911000003','Cùng máy',{refBy:'VCREF01',dev0:'M-a'});
     VC.updUser(A,u=>{u.biz={name:'Công ty TNHH Hoa Sen',mst:'0312345678',addr:'12 Lê Lợi, Quận 1',email:'kt@hoasen.vn',contact:'Chị Lan',st:'ok',mem:[E]};u.trust=[{n:'Mẹ',ph:'0908111222'}]});
     const O=VC.orders(),o0=O.find(o=>o.id==='VC400001'),lm=new Date();lm.setDate(15);lm.setMonth(lm.getMonth()-1);const lt=lm.getTime(),old=now-400*864e5;
     O.push({...o0,id:'VC402001',t:lt,ts:[0,1,2,3,4].map(k=>lt+k*6e5),uid:E,sn:'Trần B',pay:'Công nợ doanh nghiệp',biz:A,total:500000,rate:null});
     O.push({...o0,id:'VC402002',t:now-3*3600e3,ts:[0,1,2,3,4].map(k=>now-3*3600e3+k*6e5),uid:'0911000002',sn:'Bạn mới',rate:null});
     O.push({...o0,id:'VC402003',t:now-3*3600e3,ts:[0,1,2,3,4].map(k=>now-3*3600e3+k*6e5),uid:'0911000003',sn:'Cùng máy',rate:null});
     O.push({...o0,id:'VC300001',t:old,ts:[0,1,2,3,4].map(k=>old+k*6e5),rate:null});
     O.push({...o0,id:'VC402004',kind:'ride',s:2,t:now-4*3600e3,ts:[now-4*3600e3,now-235*60e3,now-230*60e3],dId:'D5',drv:['Quang','51K-205.18','0901000005','D5'],rate:null});
     const v=O.find(o=>o.id==='VC400002');v.vat={name:'Công ty TNHH Hoa Sen',mst:'0312345678',addr:'12 Lê Lợi',email:'kt@hoasen.vn',t:now};
     const p=O.find(o=>o.id==='VC400009');p.promo='GIAM10K';p.disc=10000;VC.saveOrders(O)},[A,E]);
   const r=await c.evaluate(([A,E])=>{VC.setEx({gioVang:{phanTram:10,toiDa:20000,khung:'0-24'},phuPhi:{demPhanTram:0,lePhanTram:0},gioiThieu:{thuong:30000}});
     const D=VC.drivers(),d5=D.find(d=>d.id==='D5'),d10=D.find(d=>d.id==='D10'),O=VC.orders();
     const ref=VC.refSweep(),U=VC.users();
     return {b5:VC.docBlocked(d5),st5:VC.docState(d5).map(x=>x.st).join(),b10:VC.docBlocked(d10),pick:VC.pickList('c4').map(p=>p.d.id),
       off1:VC.offDisc(300000),off2:VC.offDisc(100000),off0:(VC.setEx({gioVang:{khung:'3-4'}}),VC.offOf(new Date(2026,0,1,12).getTime())),
       late:!!VC.rideLate(O.find(o=>o.id==='VC402004')),late0:VC.rideLate(O.find(o=>o.id==='VC400008')),
       boss:(VC.bizOf(E)||{}).ph,none:VC.bizOf('0911000001'),bm:VC.bizMonths(A,O).map(m=>({k:m.k,v:m.v,due:m.due})),
       w1:U['0911000001'].pays.wallet,p2:U['0911000002'].refPaid,n3:U['0911000003'].refNo,ref2:VC.refSweep(),st:VC.storeUse()}},[A,E]);
   ok(r.b5&&r.st5==='exp,ok,soon'&&!r.b10,'giấy tờ: bằng lái hết hạn thì tạm khoá, còn 5 ngày là sắp hết hạn',r);
   ok(!r.pick.includes('D5')&&r.pick.includes('D10'),'tài xế giấy tờ hết hạn không hiện trong danh sách khách chọn',r.pick);
   ok(r.off1===20000&&r.off2===10000&&r.off0===null,'giảm giờ vắng 10%, tối đa 20.000 đ, ngoài khung giờ thì không giảm',{a:r.off1,b:r.off2,c:r.off0});
   ok(r.late&&r.late0===null,'phát hiện chuyến chở khách đi lâu bất thường',r);
   ok(r.boss===A&&r.none===null&&r.bm.length===1&&r.bm[0].v===500000&&r.bm[0].due,'nhân viên dùng chung công nợ của doanh nghiệp',r.bm);
   ok(r.w1===30000&&r.p2==='VC402002'&&/Cùng máy/.test(r.n3)&&r.ref2===0,'thưởng giới thiệu 30.000 đ khi bạn mới xong đơn đầu, chặn cùng máy, không thưởng hai lần',r);
   ok(r.st.b>0&&r.st.pct>0&&r.st.max===5*1024*1024,'đo dung lượng bộ nhớ đang dùng',r.st);
   // Bảng giá có dòng giảm giờ vắng
   await c.evaluate(()=>{VC.setEx({gioVang:{khung:'0-24'}});try{render()}catch(e){}});await c.waitForTimeout(400);
   const bill=T(await c.locator('#bill').innerText());ok(/Giảm giờ vắng \(−10%\)/.test(bill),'khách thấy dòng giảm giờ vắng',bill.slice(0,200));
   if(SH)await c.locator('#bill').screenshot({path:SH+'/17-gio-vang.png'});
   // Doanh nghiệp: thêm nhân viên, bảng kê tháng
   await c.evaluate(()=>pg(pgBiz));await c.waitForTimeout(400);let bz=T(await c.locator('#vSub').innerText());
   ok(/Nhân viên dùng chung \(1\)/.test(bz)&&/Trần B/.test(bz)&&/Chưa thanh toán/.test(bz),'trang doanh nghiệp: nhân viên và bảng kê tháng chưa thanh toán',bz.slice(0,300));
   await c.fill('#bMem','0987654321');await c.click('[data-p="bizadd"]');await c.waitForTimeout(300);
   ok(await c.evaluate(A=>VC.users()[A].biz.mem.includes('0987654321'),A),'chủ doanh nghiệp thêm nhân viên');
   {const [dl]=await Promise.all([c.waitForEvent('download'),c.locator('[data-bizcsv]').first().click()]);const csv=require('fs').readFileSync(await dl.path(),'utf8');ok(/VC402001/.test(csv)&&/Tổng,500000/.test(csv),'tải bảng kê công nợ tháng CSV',csv.slice(0,120))}
   await shot(c,'18-doanh-nghiep');
   await c.evaluate(()=>pg(pgSafe));await c.waitForTimeout(300);ok(/Mẹ/.test(await c.locator('#vSub').innerText()),'trang An toàn khi đi xe có người thân');
   // Tài xế Quang (D5): bằng lái hết hạn, bị khoá, gửi giấy tờ mới
   const d=await page(ctx,'driver.html');await d.fill('#ph','0901000005');await d.click('#go');await d.waitForTimeout(300);await d.fill('#otp',await d.textContent('#demoOtp'));await d.waitForTimeout(1500);
   await d.click('[data-t="new"]').catch(()=>{});await d.waitForTimeout(300);
   ok(/Tạm khoá nhận đơn/.test(await d.locator('#main').innerText())&&await d.locator('[data-take]').count()===0,'tài xế giấy tờ hết hạn bị tạm khoá nhận đơn');
   await d.click('[data-t="me"]');await d.waitForTimeout(400);const dc=T(await d.locator('#docs').innerText());
   ok(/Bằng lái xe/.test(dc)&&/Hết hạn 2 ngày/.test(dc)&&/Còn 5 ngày/.test(dc),'tab Tôi có giấy tờ xe và số ngày còn lại',dc.slice(0,200));
   await d.locator('#docs').scrollIntoViewIfNeeded();await shot(d,'19-giay-to');
   await d.click('[data-doc="bl"]');await d.fill('#dNo','B2-999');await d.fill('#dExp','2031-05-20');await d.click('#dGo');await d.waitForTimeout(400);
   ok(await d.evaluate(()=>VC.drivers().find(x=>x.id==='D5').docReq?.bl?.exp)==='2031-05-20','tài xế gửi giấy tờ mới chờ duyệt');
   // Tài xế Khoa (D10) báo khẩn cấp chuyến VC400008
   await d.evaluate(()=>localStorage.setItem(VC.K.dsess,JSON.stringify('D10')));await d.reload();await d.waitForTimeout(1500);await d.click('[data-t="run"]').catch(()=>{});await d.waitForTimeout(400);
   const sb=d.locator('[data-sos="VC400008"]');ok(await sb.count()===1,'chuyến chở khách có nút báo khẩn cấp cho tài xế');
   if(await sb.count()){await sb.click();await d.locator('[data-w]').first().click();await d.waitForTimeout(300)}
   // Khách: SOS và chia sẻ hành trình
   await c.evaluate(()=>{VC.updOrder('VC400008',o=>{o.sos=[]});track('VC400008')});await c.waitForTimeout(900);
   ok(await c.locator('#sosBtn').count()===1&&await c.locator('#shareBtn').count()===1,'màn theo dõi chuyến có nút SOS và chia sẻ hành trình');
   await c.click('#shareBtn');await c.waitForTimeout(300);ok(/Nhắn cho Mẹ/.test(await c.locator('#sh,.sheet').last().innerText().catch(()=>'')),'chia sẻ hành trình soạn sẵn tin cho người thân');
   await c.evaluate(()=>closeSheet());await c.waitForTimeout(300);
   await c.click('#sosBtn');await c.click('#cfY');
   ok(await until(c,()=>(VC.orders().find(x=>x.id==='VC400008').sos||[]).map(x=>x.by).join()==='Khách'),'khách bấm SOS gửi báo khẩn cấp');
   ok(await see(c.locator('#etaBox'),/Đã báo khẩn cấp/,1500),'khách thấy ngay dòng đã báo khẩn cấp (không chờ lần cập nhật sau)');await shot(c,'20-sos-khach');
   await c.evaluate(()=>VC.updOrder('VC400008',o=>{o.sos=[{t:Date.now()-6e4,by:'Tài xế',x:'Tai nạn, va chạm',st:'Mới'},...o.sos]}));
   // Quản trị
   const a=await ctx.newPage();await a.setViewportSize({width:1280,height:900});a.on('pageerror',e=>ERR.push('admin.html: '+e.message));a.on('dialog',x=>x.accept(x.defaultValue()));
   await a.goto(U+'admin.html');await a.waitForTimeout(1500);
   await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForTimeout(2500);
   const sc=T(await a.locator('.sosc').innerText().catch(()=>''));ok(/SOS VC400008 · Tài xế/.test(sc)&&/SOS VC400008 · Khách/.test(sc)&&/VC402004 đi lâu hơn dự kiến/.test(sc)&&/Mẹ \(người thân\)/.test(sc),'quản trị thấy SOS, chuyến đi lâu bất thường, số người thân',sc.slice(0,300));
   ok(await a.locator('#nSos').innerText()==='3','tab Tổng quan có số cảnh báo an toàn',await a.locator('#nSos').innerText());
   await a.locator('.sosc').screenshot({path:(SH||'/tmp')+'/21-an-toan.png'}).catch(()=>{});
   await a.locator('[data-sosok="VC400008"]').first().click();await a.waitForTimeout(400);
   ok(await a.evaluate(()=>VC.orders().find(x=>x.id==='VC400008').sos.filter(x=>x.st==='Đã xử lý').length)===1,'quản trị đánh dấu đã xử lý SOS');
   await a.click('[data-tab="drv"]');await a.waitForTimeout(600);const dd=T(await a.locator('#pDrv .card',{hasText:'Giấy tờ tài xế'}).first().innerText());
   ok(/Chờ duyệt \(1\)/.test(dd)&&/Quang/.test(dd)&&/Đã hết hạn, đang tạm khoá nhận đơn \(1\)/.test(dd),'quản trị thấy giấy tờ chờ duyệt và tài xế bị khoá',dd.slice(0,300));
   if(SH)await a.locator('#pDrv .card',{hasText:'Giấy tờ tài xế'}).first().screenshot({path:SH+'/22-duyet-giay-to.png'});
   await a.click('[data-docok="D5"][data-k="bl"]');await a.waitForTimeout(300);
   ok(await a.evaluate(()=>{const d=VC.drivers().find(x=>x.id==='D5');return d.docs.bl.exp==='2031-05-20'&&!VC.docBlocked(d)}),'duyệt giấy tờ mới: tài xế nhận đơn lại được');
   await a.click('[data-tab="cus"]');await a.waitForTimeout(600);const cc=T(await a.locator('#pCus').innerText());
   ok(/Công nợ doanh nghiệp/.test(cc)&&/Hoa Sen/.test(cc)&&/Chưa thu|Quá hạn/.test(cc)&&/Yêu cầu hoá đơn VAT \(1 chờ xuất\)/.test(cc),'quản trị thấy công nợ chưa thu và yêu cầu hoá đơn VAT',cc.slice(0,300));
   if(SH)await a.locator('#pCus .card').first().screenshot({path:SH+'/23-cong-no.png'});
   await a.click('[data-bzpaid]');await a.waitForTimeout(300);await a.click('[data-vat="VC400002"]');await a.waitForTimeout(300);
   ok(await a.evaluate(A=>{const u=VC.users()[A];return Object.keys(u.biz.paid||{}).length===1&&!!VC.orders().find(x=>x.id==='VC400002').vat.done},A),'ghi nhận đã thu công nợ và đã xuất hoá đơn');
   await a.click('[data-tab="rep"]');await a.waitForTimeout(600);const rp=T(await a.locator('#pRep').innerText());
   ok(/Hiệu quả khuyến mãi/.test(rp)&&/GIAM10K/.test(rp)&&/Giới thiệu bạn bè 1 \/ 2/.test(rp),'báo cáo hiệu quả khuyến mãi và giới thiệu bạn bè',rp.match(/Hiệu quả khuyến mãi.{0,200}/)?.[0]);
   await a.click('[data-tab="bak"]');await a.waitForTimeout(500);
   ok(await a.locator('.sbar').count()===1&&await a.locator('#arGo[disabled]').count()===1,'trang Sao lưu có dung lượng; chưa sao lưu hôm nay thì chưa gom được');
   await Promise.all([a.waitForEvent('download'),a.click('#bkDl')]);await a.waitForTimeout(300);
   await a.selectOption('#arM','12');await a.waitForTimeout(300);
   const n0=await a.evaluate(()=>VC.orders().length);await a.click('#arGo');await a.waitForTimeout(400);
   const ar=await a.evaluate(()=>({n:VC.orders().length,A:VC.archive(),has:VC.orders().some(o=>o.id==='VC300001')}));
   ok(ar.n===n0-1&&!ar.has&&ar.A.n===1&&ar.A.v>0,'gom đơn cũ hơn 12 tháng thành số tổng',{n0,n:ar.n,A:{n:ar.A.n,v:ar.A.v}});
   ok(/Đã gom từ trước: 1 đơn xong/.test(await a.locator('#pBak').innerText()),'trang Sao lưu hiện số đã gom');await shot(a,'24-dung-luong');
   await a.click('[data-tab="price"]');await a.waitForTimeout(1000);const pf=T(await a.locator('#form').innerText());
   ok(/Giảm giá giờ vắng/.test(pf)&&/Giới thiệu bạn bè/.test(pf),'Bảng giá có giảm giá giờ vắng và thưởng giới thiệu');
   await a.fill('[data-p="gioVang.khung"]','14-17');await a.fill('[data-p="gioiThieu.thuong"]','50000');await a.click('#saveBtn');await a.waitForTimeout(400);
   const J=JSON.parse(await a.inputValue('#json'));ok(J.gioVang.khung==='14-17'&&J.gioiThieu.thuong===50000&&J.gioVang.phanTram===10,'sửa Bảng giá lưu giờ vắng và thưởng giới thiệu',{g:J.gioVang,r:J.gioiThieu});
   await ctx.close()}

  }
  if(RUN(9)){
  console.log('9. Điểm chất lượng, chặn và báo cáo, bồi thường, hội viên');
  {const ctx=await nc(phone),c=await page(ctx,'index.html');await c.evaluate(seed);const A='0909123456';
   await c.evaluate(()=>{const O=VC.orders(),o0=O.find(o=>o.id==='VC400001'),t=Date.now()-3600e3;
     O.push({...o0,id:'VC403001',kind:'',what:'Hộp gốm sứ',pax:0,vid:'van',veh:'Xe van',ins:true,val:500000,t,ts:[0,1,2,3,4].map(k=>t+k*6e5),rate:null,eta:t+20*6e5});VC.saveOrders(O)});
   const r=await c.evaluate(A=>{const o=VC.orders(),q=VC.qScore(VC.drivers().find(d=>d.id==='D10'),o),L=[1,2,3,4].map(i=>VC.drvLog('D5','drops',{id:'X'+i})),d5=VC.drivers().find(d=>d.id==='D5');
     const pool={id:'P1',vid:'c4',uid:A,manual:true,s:0};
     const lk={L,locked:VC.qLocked(d5),see:VC.canSee(d5,pool),pick:VC.pickList('c4').map(p=>p.d.id)};
     VC.updUser(A,u=>u.blk=['D10']);const bl={see:VC.canSee(VC.drivers().find(d=>d.id==='D10'),pool),pick:VC.pickList('c4').map(p=>p.d.id)};VC.updUser(A,u=>u.blk=[]);
     const rn=VC.repCust(A,'D9','Thái độ xấu, xúc phạm','VC400001'),d9=VC.drivers().find(d=>d.id==='D9');
     const dl=o.find(x=>x.id==='VC403001');
     return {q,lk,bl,rn,blkU:d9.blkU,cap1:VC.claimCap(dl,3000000),cap2:VC.claimCap({...dl,ins:false}),open:VC.claimOpen(dl),openRide:VC.claimOpen(o.find(x=>x.id==='VC400009'))}},A);
   ok(r.q.score>0&&r.q.score<=100&&r.q.done>=4&&typeof r.q.acc==='number','điểm chất lượng tài xế 0–100 tính từ sao, nhận đơn, trả đơn, đúng giờ',r.q);
   ok(JSON.stringify(r.lk.L)==='[null,"warn","warn","lock"]'&&r.lk.locked&&!r.lk.see&&!r.lk.pick.includes('D5'),'trả đơn lần 2 nhắc, lần 4 tạm khoá nhận đơn',r.lk);
   ok(!r.bl.see&&!r.bl.pick.includes('D10'),'khách chặn tài xế: tài xế không thấy đơn, không hiện khi chọn',r.bl);
   ok(r.rn===1&&r.blkU.includes(A),'tài xế báo khách: không nhận đơn của khách đó nữa',r);
   ok(r.cap1===500000&&r.cap2===1000000&&r.open&&!r.openRide,'mức bồi thường tối đa theo bảo hiểm, không bảo hiểm thì 1.000.000 đ',r);
   // Gói hội viên
   const m=await c.evaluate(A=>{const e=VC.memBuy(A),u=VC.users()[A];return {e,on:VC.memOn(u),w:u.pays.wallet,d1:VC.memDisc(300000,u),d2:VC.memDisc(100000,u)}},A);
   ok(m.e===''&&m.on&&m.w===1901000&&m.d1===20000&&m.d2===10000,'mua gói hội viên 99.000 đ: giảm 10% mỗi đơn, tối đa 20.000 đ',m);
   const sw=await c.evaluate(A=>{VC.updUser(A,u=>{u.mem.to=Date.now()-1000});VC.memSweep();const u1=VC.users()[A];const r1={on:VC.memOn(u1),w:u1.pays.wallet};
     VC.updUser(A,u=>{u.mem.to=Date.now()-1000;u.pays.wallet=0});VC.memSweep();const u2=VC.users()[A];const r2={on:VC.memOn(u2),auto:u2.mem.auto,ib:u2.inbox[0].ti};
     VC.updUser(A,u=>{u.pays.wallet=2000000});VC.memBuy(A);return {r1,r2}},A);
   ok(sw.r1.on&&sw.r1.w===1802000&&!sw.r2.on&&sw.r2.auto===false&&/hết hạn/.test(sw.r2.ib),'tự gia hạn khi ví đủ tiền, ví không đủ thì dừng và báo khách',sw);
   await c.evaluate(()=>{VC.setEx({gioVang:{khung:'3-4'},phuPhi:{demPhanTram:0,lePhanTram:0}});try{render()}catch(e){}});await c.waitForTimeout(400);
   ok(/Hội viên NVC \(−10%\)/.test(T(await c.locator('#bill').innerText())),'hội viên thấy dòng giảm giá trong bảng giá');
   await c.evaluate(()=>pg(pgMem));await c.waitForTimeout(300);ok(/Đang dùng tới/.test(await c.locator('#vSub').innerText()),'trang Hội viên NVC hiện gói đang dùng');await shot(c,'25-hoi-vien');
   // Bồi thường
   await c.evaluate(()=>track('VC403001'));await c.waitForTimeout(900);
   ok(await c.locator('[data-act="claim"]').count()===1,'đơn giao hàng đã xong có nút Bồi thường');
   await c.click('[data-act="claim"]');await c.waitForTimeout(300);await c.fill('#clV','400000');await c.fill('#clX','Hộp gốm bị vỡ một góc khi nhận');
   await c.click('#clGo');await c.waitForTimeout(200);ok(/Thêm ảnh/.test(await c.locator('#clE').innerText()),'hư hỏng phải kèm ảnh');
   await c.setInputFiles('#clP',require('path').join(__dirname,'..','icon-192.png'));await c.waitForTimeout(600);await shot(c,'26-yeu-cau-boi-thuong');await c.click('#clGo');await c.waitForTimeout(500);
   ok(await c.evaluate(()=>{const x=VC.orders().find(o=>o.id==='VC403001').claim;return x&&x.st==='Chờ duyệt'&&x.val===400000&&x.cap===500000&&!!x.pic}),'khách gửi yêu cầu bồi thường kèm ảnh');
   // Chặn tài xế
   await c.evaluate(()=>track('VC400002'));await c.waitForTimeout(900);await c.click('[data-act="blk"]');await c.click('#cfY');await c.waitForTimeout(400);
   ok(await c.evaluate(A=>(VC.users()[A].blk||[]).includes('D10'),A),'khách chặn tài xế từ đơn đã xong');
   await c.evaluate(()=>pg(pgSafe));await c.waitForTimeout(300);ok(/Tài xế đã chặn \(1\)/.test(await c.locator('#vSub').innerText()),'trang An toàn có danh sách tài xế đã chặn');
   await c.click('[data-unblk="D10"]');await c.waitForTimeout(300);ok(await c.evaluate(A=>!(VC.users()[A].blk||[]).length,A),'bỏ chặn tài xế');
   // Tài xế
   const d=await page(ctx,'driver.html');for(let i=0;i<3&&!(await d.locator('#demoOtp').count());i++){await d.fill('#ph','0901000010');await d.click('#go');await d.waitForTimeout(500)}await d.fill('#otp',await d.textContent('#demoOtp'));await d.waitForTimeout(1500);
   await d.click('[data-t="me"]');await d.waitForTimeout(400);const qc=T(await d.locator('#qual').innerText().catch(()=>''));
   ok(/Điểm chất lượng/.test(qc)&&/Nhận đơn/.test(qc)&&/Đúng giờ/.test(qc),'tài xế xem điểm chất lượng ở tab Tôi',qc.slice(0,200));
   if(SH)await d.locator('#qual').screenshot({path:SH+'/27-diem-chat-luong.png'});
   await d.click('[data-t="run"]');await d.waitForTimeout(400);await d.locator('[data-repc="VC400008"]').click();await d.locator('[data-w]').nth(1).click();await d.waitForTimeout(300);
   ok(await c.evaluate(A=>VC.repN(VC.users()[A]),A)===2,'tài xế báo khách có vấn đề từ chuyến đang chạy');
   await d.evaluate(()=>localStorage.setItem(VC.K.dsess,JSON.stringify('D5')));await d.reload();await d.waitForTimeout(1500);await d.click('[data-t="new"]').catch(()=>{});await d.waitForTimeout(300);
   ok(/Tạm khoá nhận đơn tới/.test(await d.locator('#main').innerText()),'tài xế trả nhiều đơn thấy bị tạm khoá');
   // Quản trị
   const a=await ctx.newPage();await a.setViewportSize({width:1280,height:900});a.on('pageerror',e=>ERR.push('admin.html: '+e.message));a.on('dialog',x=>x.accept(x.defaultValue()));
   await a.goto(U+'admin.html');await a.waitForTimeout(1500);
   await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForTimeout(2500);
   await a.click('[data-tab="drv"]');await a.waitForTimeout(600);const qa=T(await a.locator('#pDrv .card').first().innerText());
   ok(/Điểm chất lượng tài xế/.test(qa)&&/Cần chú ý/.test(qa)&&/Quang/.test(qa)&&/Khoá tới/.test(qa),'quản trị thấy bảng điểm và tài xế bị tạm khoá',qa.slice(0,240));
   if(SH)await a.locator('#pDrv .card').first().screenshot({path:SH+'/28-xep-hang.png'});
   await a.click('[data-qun="D5"]');await a.waitForTimeout(300);ok(await a.evaluate(()=>!VC.qLocked(VC.drivers().find(d=>d.id==='D5'))),'quản trị mở khoá sớm cho tài xế');
   await a.click('[data-tab="cus"]');await a.waitForTimeout(500);const rc=T(await a.locator('#pCus .card').first().innerText());
   ok(/Khách bị tài xế báo/.test(rc)&&/Nguyễn Văn A/.test(rc)&&/2 tài xế báo/.test(rc),'quản trị thấy khách bị nhiều tài xế báo',rc.slice(0,200));
   await a.click('[data-tab="tk"]');await a.waitForTimeout(500);const cl=T(await a.locator('#pTk .card').first().innerText());
   ok(/Yêu cầu bồi thường \(1 chờ duyệt\)/.test(cl)&&/Hộp gốm bị vỡ/.test(cl),'quản trị thấy yêu cầu bồi thường',cl.slice(0,200));
   if(SH)await a.locator('#pTk .card').first().screenshot({path:SH+'/29-duyet-boi-thuong.png'});
   const w0=await a.evaluate(A=>VC.users()[A].pays.wallet,A);await a.fill('#ca_VC403001','300000');await a.check('#cf_VC403001');await a.click('[data-clok="VC403001"]');await a.waitForTimeout(400);
   const cr=await a.evaluate(A=>{const o=VC.orders().find(x=>x.id==='VC403001'),m=VC.money(o),W=VC.weekStmt('D10',VC.weekOf(Date.now()));return {st:o.claim.st,a:o.claim.a,drv:o.claim.drv,w:VC.users()[A].pays.wallet,cl:m.cl,wc:W.claim,csv:VC.stmtCsv([W]).split('\n')[0]}},A);
   ok(cr.st==='Đã bồi thường'&&cr.a===300000&&cr.w-w0===300000&&cr.drv===90000&&cr.cl===90000&&cr.wc===90000&&/Trừ bồi thường hàng/.test(cr.csv),'bồi thường 300.000 đ vào ví khách, trừ tài xế 30% trong bảng kê tuần',{...cr,csv:undefined,d:cr.w-w0});
   await a.click('[data-tab="rep"]');await a.waitForTimeout(500);ok(/Hội viên NVC 1 người/.test(T(await a.locator('#pRep').innerText())),'báo cáo có số hội viên, tiền thu và tiền giảm');
   await a.click('[data-tab="price"]');await a.waitForTimeout(1000);const pf=T(await a.locator('#form').innerText());
   ok(/Hội viên NVC \(gói tháng\)/.test(pf)&&/Chất lượng tài xế/.test(pf)&&/Bồi thường hàng/.test(pf),'Bảng giá có hội viên, chất lượng tài xế, bồi thường');
   await a.fill('[data-p="hoiVien.gia"]','79000');await a.fill('[data-p="chatLuong.huyKhoa"]','5');await a.click('#saveBtn');await a.waitForTimeout(400);
   const J=JSON.parse(await a.inputValue('#json'));ok(J.hoiVien.gia===79000&&J.chatLuong.huyKhoa===5&&J.boiThuong.taiXePhanTram===30,'sửa Bảng giá lưu hội viên và chất lượng',{h:J.hoiVien,c:J.chatLuong});
   await ctx.close()}

  }
  if(RUN(10)){
  console.log('10. Giao diện điện thoại không tràn ngang');
  {const ctx=await nc(phone),c=await page(ctx,'index.html');await c.evaluate(seed);
   const wide=async(p,n)=>{const w=await p.evaluate(()=>{const r=[],t=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let x;while((x=t.nextNode())){const g=document.createRange();g.selectNodeContents(x);if(g.getBoundingClientRect().right>innerWidth+1)r.push(x.textContent.trim().slice(0,40))}
     return {px:document.documentElement.scrollWidth-innerWidth,chữ:r.slice(0,3)}});ok(w.px<=1,n+' vừa màn hình 390 px',w)};
   await c.reload();await c.waitForTimeout(1500);await wide(c,'app khách: trang đặt');
   await c.evaluate(()=>track('VC400006'));await c.waitForTimeout(800);await wide(c,'app khách: theo dõi đơn');
   const d=await page(ctx,'driver.html');await d.fill('#ph','0901000010');await d.click('#go');await d.waitForTimeout(300);await d.fill('#otp',await d.textContent('#demoOtp'));await d.waitForTimeout(1500);
   for(const t of ['new','run','earn','me']){await d.click(`[data-t="${t}"]`);await d.waitForTimeout(400);await wide(d,'app tài xế: tab '+t)}
   const a=await page(ctx,'admin.html');await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForTimeout(2000);
   for(const t of ['dash','ord','drv','cus','tk','price','rep','bak','log']){if(await a.locator(`[data-tab="${t}"]`).count()){await a.click(`[data-tab="${t}"]`);await a.waitForTimeout(700);await wide(a,'quản trị: tab '+t)}}
   const l=await c.evaluate(()=>VC.trackLink(VC.orders().find(x=>x.id==='VC400008'),0));const t=await page(ctx,l.startsWith('http')?l.replace(U,''):l.replace(/^\//,''));await wide(t,'trang theo dõi');
   await ctx.close()}

  }
  if(RUN(11)){
  console.log('11. Ca trực, tài xế chấm khách, nhật ký quản trị, hướng dẫn lần đầu');
  {const ctx=await nc(phone),c=await page(ctx,'index.html');await c.evaluate(seed);const A='0909123456';
   // Dữ liệu 4 tuần: nhiều đơn thứ Sáu 18–22h để có giờ cao điểm
   await c.evaluate(()=>VC.need('vc-ops.js'));const r=await c.evaluate(A=>{const O=VC.orders(),o0=O.find(o=>o.id==='VC400001'),now=Date.now(),z=new Date(now);z.setHours(0,0,0,0);
     const fri=z.getTime()-((z.getDay()+2)%7||7)*864e5; // thứ Sáu gần nhất trước hôm nay
     for(let w=0;w<4;w++)for(let k=0;k<6;k++){const t=fri-w*7*864e5+19*3600e3+k*60e3;O.push({...o0,id:'VD'+w+k,t,ts:[0,1,2,3,4].map(i=>t+i*6e5),dId:'D5',drv:['Quang','51K-205.18','0901000005','D5'],rate:null})}
     VC.saveOrders(O);const D=VC.demand(O),fw=(new Date(fri).getDay()+6)%7;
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

  }
  if(RUN(12)){
  console.log('12. Phân quyền quản trị, đặt đơn hàng loạt, giữ chân khách, sắp xếp điểm giao, tiếng Anh');
  {const ctx=await nc(phone),c=await page(ctx,'index.html');await c.evaluate(seed);
   // Giữ chân khách: khách vắng 31 ngày nhận mã QUAYLAI, đúng ngày sinh nhận mã SINHNHAT, không gửi lặp
   await c.evaluate(()=>{const U=VC.users(),u=U['0909123456'];u.dob='';localStorage.vc_users=JSON.stringify(U);const O=VC.orders().map(o=>({...o,t:o.t-31*864e5,ts:(o.ts||[]).map(x=>x-31*864e5)}));VC.saveOrders(O)});
   const r1=await c.evaluate(()=>{VC.retainSweep();VC.retainSweep();const u=VC.users()['0909123456'];return {v:u.vouchers.filter(v=>v.code==='QUAYLAI').length,ib:(u.inbox||[]).filter(x=>/QUAYLAI/.test(x.ti||x.t||JSON.stringify(x))).length,amt:(u.vouchers.find(v=>v.code==='QUAYLAI')||{}).v}});
   ok(r1.v===1&&r1.ib===1&&r1.amt===30000,'khách vắng 31 ngày nhận 1 mã QUAYLAI giảm 30.000 đ và 1 thông báo (quét lại không gửi lặp)',r1);
   await c.evaluate(()=>{show('vMe');pg(pgProfile)});await c.waitForSelector('#pfB');
   const today=await c.evaluate(()=>{const d=new Date();return (d.getFullYear()-30)+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')});
   await c.fill('#pfB',today);await c.click('[data-p="save"]');
   ok(await until(c,()=>{const u=VC.users()['0909123456'];return u.dob&&u.vouchers.some(v=>v.code==='SINHNHAT'&&v.v===50000)}),'lưu ngày sinh trong hồ sơ: đúng ngày sinh nhật nhận mã SINHNHAT giảm 50.000 đ');
   const r2=await c.evaluate(()=>{VC.retainSweep();return VC.users()['0909123456'].vouchers.filter(v=>v.code==='SINHNHAT').length});ok(r2===1,'mã sinh nhật chỉ tặng 1 lần mỗi năm',r2);
   // Đặt đơn hàng loạt bằng file CSV (doanh nghiệp đã duyệt)
   await c.evaluate(()=>{const U=VC.users();U['0909123456'].biz={st:'ok',name:'Công ty Mẫu',mst:'0312345678',addr:'12 Lê Lợi',email:'a@b.vn',contact:'A',mem:[]};localStorage.vc_users=JSON.stringify(U);show('vMe');pg(pgBiz)});
   ok(await see(c.locator('#bulk'),/Đặt đơn hàng loạt/),'tài khoản doanh nghiệp có mục Đặt đơn hàng loạt');
   const [dl]=await Promise.all([c.waitForEvent('download'),c.click('#bulkTpl')]);const tpl=require('fs').readFileSync(await dl.path(),'utf8');
   ok(/^\ufeff?Điểm lấy hàng,Điểm giao,Người nhận,SĐT người nhận/.test(tpl)&&tpl.split('\n').length===3,'tải file mẫu CSV có tiêu đề cột và 2 dòng ví dụ',tpl.slice(0,80));
   const csv='Điểm lấy hàng;Điểm giao;Người nhận;SĐT người nhận;Loại xe;Hàng hoá;Thu hộ (đ);Ghi chú\nChợ Bến Thành, Quận 1;Landmark 81, Bình Thạnh;Trần B;0912345678;Xe máy;Tài liệu;;\n"Chợ Bến Thành; Quận 1";Thảo Điền, Thủ Đức;Lê C;0987654321;xe van;Thùng hàng;;"giao giờ ""hành chính"""\nChợ Bến Thành;Quận 7;Phạm D;12345;Máy bay;;;\n';
   await c.setInputFiles('#bulkF',{name:'don.csv',mimeType:'text/csv',buffer:Buffer.from(csv,'utf8')});
   ok(await see(c.locator('#bulkPv'),/2\/3 dòng hợp lệ/),'đọc file (dấu chấm phẩy, ngoặc kép): 2/3 dòng hợp lệ');
   const pv=T(await c.locator('#bulkPv').innerText());ok(/Dòng 4/.test(pv)&&/SĐT người nhận chưa đúng/.test(pv)&&/loại xe chưa đúng/.test(pv),'dòng lỗi ghi rõ lý do: SĐT sai, loại xe sai',pv.slice(0,300));
   const tot=+((pv.match(/Tổng cước ([\d.]+) đ/)||[])[1]||'0').replace(/\./g,'');ok(tot>0,'hiện tổng cước trước khi đặt',{tot});
   if(SH)await c.locator('#bulk').screenshot({path:SH+'/40-dat-hang-loat.png'});
   const n0=await c.evaluate(()=>VC.orders().length);await c.click('#bulkGo');await c.click('#cfY');
   ok(await until(c,n=>VC.orders().length===n+2,n0),'bấm Đặt: tạo 2 đơn một lần');
   const bo=await c.evaluate(()=>VC.orders().filter(o=>o.bulk));ok(bo.length===2&&bo.every(o=>o.pay==='Công nợ doanh nghiệp'&&o.biz==='0909123456'&&o.gp&&o.gp.length===2)&&new Set(bo.map(o=>o.id)).size===2&&bo.some(o=>o.vid==='van'&&o.note==='giao giờ "hành chính"'&&o.from==='Chợ Bến Thành; Quận 1')&&bo.reduce((x,o)=>x+o.total,0)===tot,'các đơn tính vào công nợ doanh nghiệp, mã đơn không trùng, đúng loại xe và ghi chú',bo.map(o=>[o.id,o.vid,o.pay,o.note,o.from]));
   // Sắp xếp điểm giao: đơn 3 điểm, thứ tự khách nhập chưa ngắn nhất
   await c.evaluate(()=>{const now=Date.now(),P={b:[10.7725,106.698],x:[10.85,106.77],y:[10.78,106.70],z:[10.80,106.72]};
     VC.saveOrders([{id:'VC600001',t:now-6e5,uid:'0909123456',sn:'Nguyễn Văn A',sp:'0909123456',from:'Chợ Bến Thành',to:'Điểm X',drops:['Điểm X','Điểm Y','Điểm Z'],rcv:[{n:'X',p:'0911111111'},{n:'Y',p:'0922222222'},{n:'Z',p:'0933333333'}],otp:['1111','2222','3333'],gp:[P.b,P.x,P.y,P.z],
       what:'Tài liệu',vid:'bike',veh:'Xe máy',km:12,lines:[['Cước',60000]],sub:60000,total:60000,pay:'Tiền mặt',cod:100000,codFee:30000,manual:true,s:1,ts:[now-6e5,now-5e5],drv:['Khoa','51K-450.27','0901000010','D10'],dId:'D10',chat:[],pics:[],eta:now+3600e3},...VC.orders()])});
   const ro=await c.evaluate(()=>{const o=VC.orders().find(x=>x.id==='VC600001');return {opt:VC.routeOpt(o),eta:VC.stopEta(o).map(e=>e.k)}});
   ok(ro.opt&&ro.opt.seq.join()==='1,2,0'&&ro.opt.save>1&&ro.eta.join()==='0,1,2','gợi ý thứ tự ngắn nhất Y → Z → X, ngắn hơn thứ tự khách nhập',ro);
   const d=await ctx.newPage();d.on('pageerror',e=>ERR.push('driver.html: '+e.message));await d.goto(U+'driver.html');await d.waitForSelector('#ph');
   for(let i=0;i<3&&!(await d.locator('#demoOtp').count());i++){await d.fill('#ph','0901000010');await d.click('#go');await d.waitForTimeout(500)}await d.fill('#otp',await d.textContent('#demoOtp'));
   await d.waitForSelector('nav [data-t="run"]');await d.click('nav [data-t="run"]');
   ok(await see(d.locator('#rt_VC600001'),/Thứ tự giao \(3 điểm\)/,8000),'tài xế thấy mục Thứ tự giao cho đơn nhiều điểm');
   ok(/Gợi ý thứ tự ngắn hơn/.test(await d.locator('#rt_VC600001').innerText()),'tài xế thấy gợi ý thứ tự ngắn hơn');
   const href0=await d.getAttribute('#rl_VC600001','href');ok(/origin=/.test(href0)&&/waypoints=/.test(href0)&&/destination=%C4%90i%E1%BB%83m%20Z/.test(href0),'Chỉ đường cả tuyến: từ điểm lấy qua các điểm giao theo thứ tự',href0);
   if(SH)await d.locator('#rt_VC600001').screenshot({path:SH+'/41-thu-tu-giao.png'});
   await d.click('[data-ropt="VC600001"]');ok(await until(d,()=>(VC.orders().find(o=>o.id==='VC600001').seq||[]).join()==='1,2,0'),'bấm Dùng thứ tự này: lưu thứ tự mới');
   ok(/Đang là thứ tự ngắn nhất/.test(await d.locator('#rt_VC600001').innerText()),'sau khi đổi: báo đang là thứ tự ngắn nhất');
   ok(/destination=%C4%90i%E1%BB%83m%20X/.test(await d.getAttribute('#rl_VC600001','href')),'link chỉ đường đổi theo thứ tự mới (điểm cuối là X)');
   await d.locator('[data-mv="VC600001"][data-k="2"][data-d="-1"]').click();ok(await until(d,()=>VC.orders().find(o=>o.id==='VC600001').seq.join()==='2,1,0'),'tài xế tự đưa điểm Z lên trước');
   ok(await d.locator('[data-mv="VC600001"][data-k="2"][data-d="-1"]').isDisabled(),'điểm đầu tiên không đưa lên được nữa');
   await c.evaluate(()=>track('VC600001','vOrders'));const ob=T(await c.locator('#otpBox').innerText());
   ok(/Tài xế đã sắp xếp thứ tự giao/.test(ob)&&ob.indexOf('Điểm Z')<ob.indexOf('Điểm Y')&&ob.indexOf('Điểm Y')<ob.indexOf('Điểm X')&&/Dự kiến khoảng \d\d:\d\d/.test(ob),'khách thấy thứ tự giao mới và giờ dự kiến từng điểm',ob.slice(0,300));
   const tp=await ctx.newPage();await tp.goto(U+'track.html?id=VC600001&d=0');ok(await see(tp.locator('#stopPos'),/Bạn là điểm giao thứ 3\/3 \(còn 2 điểm trước bạn\) · dự kiến khoảng \d\d:\d\d/),'người nhận X thấy mình là điểm giao thứ 3/3 và giờ dự kiến');
   await tp.close();await d.close();
   // Phân quyền quản trị
   const a=await ctx.newPage();await a.setViewportSize({width:1280,height:900});a.on('pageerror',e=>ERR.push('admin.html: '+e.message));a.on('dialog',x=>x.accept(x.defaultValue()));
   await a.goto(U+'admin.html');await a.waitForSelector('#pw');
   await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForSelector('#tabs:not(.hide)');
   ok(/Chủ tài khoản/.test(await a.locator('#whoAmI').innerText()),'chủ tài khoản đăng nhập: góc trên ghi Chủ tài khoản');
   await a.click('[data-tab="rep"]');ok(await see(a.locator('#retc'),/Giữ chân khách \(30 ngày\)/),'báo cáo có mục Giữ chân khách');
   const rc=T(await a.locator('#retc').innerText());ok(/Mã QUAYLAI 1 0 0%/.test(rc)&&/Mã SINHNHAT 1 0 0%/.test(rc),'báo cáo đếm 1 mã QUAYLAI và 1 mã SINHNHAT đã gửi',rc.slice(0,300));
   await a.click('[data-tab="sec"]');await a.waitForSelector('#stGo');
   await a.fill('#stN','Lan');await a.fill('#stU','x');await a.fill('#stP','matkhau9');await a.click('#stGo');ok(/Tên đăng nhập 3–20 ký tự/.test(await a.locator('#stE').innerText()),'tên đăng nhập sai quy tắc bị báo lỗi');
   await a.fill('#stU','lan.kt');await a.selectOption('#stR','kt');await a.click('#stGo');ok(await until(a,()=>(JSON.parse(localStorage.vc_admin).staff||[]).length===1),'thêm nhân viên Lan, vai trò Kế toán');
   if(SH)await a.locator('#staff').screenshot({path:SH+'/42-nhan-vien.png'});
   await a.click('#logout');await a.waitForSelector('#pu');ok(true,'có nhân viên: màn đăng nhập hỏi tên đăng nhập nhân viên');
   await a.fill('#pu','lan.kt');await a.fill('#pw','sai12345');await a.click('#pgo');ok(await see(a.locator('#pe'),/Tên đăng nhập hoặc mật khẩu chưa đúng/),'nhân viên nhập sai mật khẩu bị từ chối');
   await a.fill('#pw','matkhau9');await a.click('#pgo');await a.waitForSelector('#tabs:not(.hide)');
   const tabs=await a.evaluate(()=>[...document.querySelectorAll('#tabs [data-tab]')].filter(b=>!b.classList.contains('hide')).map(b=>b.dataset.tab).join());
   ok(tabs==='dash,drv,cus,rep,log','Kế toán chỉ thấy tab Tổng quan, Tài xế, Khách, Báo cáo, Nhật ký',tabs);
   ok(/Lan · Kế toán/.test(await a.locator('#whoAmI').innerText()),'góc trên ghi tên và vai trò nhân viên');
   await a.evaluate(()=>show('price'));ok(await a.evaluate(()=>document.querySelector('#tabs button.on')?.dataset.tab==='dash'&&!document.querySelector('#tabs [data-tab="price"]:not(.hide)')),'Kế toán không mở được Bảng giá (chuyển về Tổng quan)');
   await a.click('[data-tab="drv"]');await a.locator('[data-lock="D5"]').first().click();await until(a,()=>VC.drivers().find(d=>d.id==='D5').lock);
   const lg=await a.evaluate(()=>VC.auditLog().slice(0,5).map(r=>[r.k,r.who]));ok(lg.some(r=>r[0]==='Khoá tài xế'&&r[1]==='Lan (Kế toán)')&&lg.some(r=>r[0]==='Nhân viên đăng nhập'),'nhật ký ghi đúng người làm: Lan (Kế toán)',lg);
   await a.click('#logout');await a.waitForSelector('#pw');await a.fill('#pw','matkhau1');await a.click('#pgo');await a.waitForSelector('#tabs:not(.hide)');
   await a.click('[data-tab="sec"]');await a.waitForSelector('[data-stoff]');await a.click('[data-stoff]');ok(await until(a,()=>JSON.parse(localStorage.vc_admin).staff[0].off),'chủ tài khoản khoá nhân viên');
   await a.click('#logout');await a.waitForSelector('#pu');await a.fill('#pu','lan.kt');await a.fill('#pw','matkhau9');await a.click('#pgo');ok(await see(a.locator('#pe'),/đang bị khoá/),'nhân viên bị khoá không đăng nhập được');
   await a.close();await ctx.close()}
  // Tiếng Anh: mọi màn hình chính không còn chữ tiếng Việt (trừ dữ liệu của khách như địa chỉ, tên, và tên ngôn ngữ "Tiếng Việt")
  {const {seedEn,scanPage,SCREENS}=require('./en-scan.js');const ctx=await nc(phone),c=await page(ctx,'index.html');await c.evaluate(seedEn);await c.reload();await c.waitForTimeout(1000);const left={};
   for(const [n,f] of SCREENS){await f(c).catch(()=>{});await c.waitForTimeout(350);for(const s of await scanPage(c))if(s!=='Tiếng Việt')(left[s]=left[s]||[]).push(n);
     if(n==='Giá giao hàng')await shot(c,'43-tieng-anh-dat-don');if(n==='pgSettings')await shot(c,'44-tieng-anh-cai-dat');if(!/Hướng dẫn [123]/.test(n))await c.evaluate(()=>document.getElementById('tour')?.remove())}
   ok(await c.evaluate(()=>document.documentElement.lang)==='en','chọn English: trang đặt lang="en"');
   const t=await ctx.newPage();await t.goto(U+'track.html?id=VC500001&d=1');await t.waitForTimeout(1200);for(const s of await scanPage(t))(left[s]=left[s]||[]).push('track');await shot(t,'45-tieng-anh-theo-doi');
   ok(Object.keys(left).length===0,'tiếng Anh: app khách (đặt đơn, đơn hàng, tài khoản, 14 trang con, hướng dẫn), trang theo dõi không còn chữ tiếng Việt',left);
   ok(/You are stop 2\/2/.test(await t.locator('#stopPos').innerText()),'trang theo dõi tiếng Anh: vị trí điểm giao');
   const nf=await c.evaluate(()=>[VCEN.t('−1.250.000 đ'),VCEN.t('Cước xe máy (4,9 km)'),VCEN.t('Còn 89 điểm nữa lên hạng Bạc')]);ok(nf[0]==='−1,250,000 ₫'&&nf[1]==='Motorbike fare (4.9 km)'&&nf[2]==='89 more points to reach Silver','đổi số sang cách viết tiếng Anh, dịch theo mẫu',nf);
   const vi=await ctx.newPage();await vi.goto(U+'track.html?id=VC500001&d=1&lang=vi');await vi.waitForTimeout(800);ok(/Mã nhận hàng của bạn/.test(await vi.locator('body').innerText()),'link có lang=vi vẫn hiện tiếng Việt');
   await ctx.close()}

  }
  if(RUN(13)){
  console.log('13. Công nợ quá hạn, theo dõi lô, đơn định kỳ, bảng điều phối, nhận đơn dọc đường, tải tiếng Anh khi cần');
  {const ctx=await nc(phone),c=await page(ctx,'index.html');await c.evaluate(seed);
   const P={b:[10.7725,106.698],l:[10.795,106.722],x:[10.78,106.705],y:[10.79,106.716],far:[10.95,106.95],t:[10.80,106.73]};
   // Công nợ: tháng cách đây 2 tháng chưa thanh toán → quá hạn, khoá trả sau
   await c.evaluate(P=>{const now=Date.now(),A='0909123456',U=VC.users();U[A].biz={st:'ok',name:'Công ty Mẫu',mst:'0312345678',addr:'12 Lê Lợi',email:'a@b.vn',contact:'A',mem:[],paid:{}};localStorage.vc_users=JSON.stringify(U);
     const g={uid:A,sn:'Nguyễn Văn A',sp:A,from:'Chợ Bến Thành',what:'Tài liệu',vid:'bike',veh:'Xe máy',km:5,lines:[['Cước',40000]],sub:40000,disc:0,total:40000,chat:[],pics:[],manual:true};
     VC.saveOrders([{...g,id:'VC700001',t:now-62*864e5,to:'Quận 7',drops:['Quận 7'],rcv:[{n:'B',p:'0912345678'}],otp:['1111'],s:4,ts:[0,1,2,3,4].map(k=>now-62*864e5+k*6e5),drv:['Minh','59-X1 234.56','0901000001','D1'],dId:'D1',pay:'Công nợ doanh nghiệp',biz:A,gp:[P.b,P.l]},...VC.orders()])},P);
   const b1=await c.evaluate(()=>{const D=VC.bizDue('0909123456');return {over:D.over.length,amt:D.overAmt,lock:VC.bizLock('0909123456'),n1:VC.bizRemind(),n2:VC.bizRemind(),ib:VC.users()['0909123456'].inbox.filter(x=>/quá hạn/.test(x.ti)).length}});
   ok(b1.over===1&&b1.amt===40000&&b1.lock,'tháng chưa thanh toán quá ngày 10 tháng sau: quá hạn, khoá trả sau',b1);ok(b1.n1===1&&b1.n2===0&&b1.ib===1,'nhắc công nợ quá hạn 1 lần, không nhắc lặp',b1);
   await c.reload();await c.waitForTimeout(800);ok(!(await c.evaluate(()=>[...document.querySelectorAll('#pay option')].map(o=>o.value))).includes('Công nợ doanh nghiệp'),'quá hạn: bỏ "Công nợ doanh nghiệp" khỏi cách thanh toán khi đặt');
   await c.evaluate(()=>{show('vMe');pg(pgBiz)});ok(await see(c.locator('#bizDue'),/Công nợ quá hạn 40\.000 đ/),'trang doanh nghiệp cảnh báo công nợ quá hạn');
   const [pp]=await Promise.all([c.waitForEvent('popup'),c.locator('[data-bizprint]').last().click()]);await pp.waitForSelector('h1');const ptx=T(await pp.locator('body').innerText());
   ok(/Bảng kê công nợ tháng/.test(ptx)&&/Công ty Mẫu/.test(ptx)&&/VC700001/.test(ptx)&&/Tổng 1 đơn/.test(ptx)&&/Chưa thanh toán/.test(ptx),'bấm In: mở bảng kê in được (tên công ty, từng đơn, tổng, trạng thái)',ptx.slice(0,200));await pp.close();
   // Quản trị: thấy quá hạn, báo cáo công nợ phải thu, bấm Đã thu thì mở khoá
   const a=await ctx.newPage();await a.setViewportSize({width:1280,height:900});a.on('pageerror',e=>ERR.push('admin.html: '+e.message));a.on('dialog',x=>x.accept(x.defaultValue()));
   await a.goto(U+'admin.html');await a.waitForSelector('#pw');
   await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForSelector('#tabs:not(.hide)');
   await a.click('[data-tab="rep"]');ok(await see(a.locator('#arc'),/Công nợ phải thu/)&&/Đã quá hạn 40\.000 đ/.test(T(await a.locator('#arc').innerText()))&&/bị khoá trả sau 1/.test(T(await a.locator('#arc').innerText())),'báo cáo: công nợ phải thu, quá hạn 40.000 đ, 1 doanh nghiệp bị khoá',T(await a.locator('#arc').innerText()).slice(0,200));
   await a.click('[data-tab="cus"]');ok(await see(a.locator('#pCus'),/Quá hạn · khoá trả sau/),'tab Khách hàng ghi Quá hạn · khoá trả sau');
   await a.locator('[data-bzpaid="0909123456"]').first().click();ok(await until(a,()=>!VC.bizLock('0909123456')),'kế toán bấm Đã thu: mở khoá trả sau');
   // Lô đơn hàng loạt
   await c.evaluate(()=>{show('vMe');pg(pgBiz)});await c.waitForSelector('#bulkF',{state:'attached'});
   await c.setInputFiles('#bulkF',{name:'lo-thu.csv',mimeType:'text/csv',buffer:Buffer.from('Điểm lấy hàng,Điểm giao,Người nhận,SĐT người nhận,Loại xe,Hàng hoá,Thu hộ (đ),Ghi chú\nChợ Bến Thành,Landmark 81,Trần B,0912345678,Xe máy,Tài liệu,,\nChợ Bến Thành,Thảo Điền,Lê C,0987654321,Xe máy,Hồ sơ,,\n')});
   await see(c.locator('#bulkPv'),/2\/2 dòng hợp lệ/);await c.click('#bulkGo');await c.click('#cfY');
   ok(await until(c,()=>(VC.users()['0909123456'].lots||[]).length===1),'đặt hàng loạt tạo 1 lô');
   const lot=await c.evaluate(()=>{const l=VC.users()['0909123456'].lots[0];return {l,o:VC.orders().filter(o=>o.lot===l.id).map(o=>o.id)}});ok(lot.o.length===2&&lot.l.f==='lo-thu.csv'&&lot.l.n===2,'lô ghi tên file, 2 đơn mang mã lô',lot);
   await c.evaluate(id=>VC.updOrder(id,o=>{o.manual=true;o.s=4;o.ts=[o.t,o.t+1,o.t+2,o.t+3,Date.now()]}),lot.o[0]);await c.evaluate(()=>pg(pgBiz));
   ok(await see(c.locator('#lots'),new RegExp('Lô '+lot.l.id))&&/Đã giao 1/.test(T(await c.locator('#lots').innerText())),'thẻ Lô đã đặt hiện tiến độ: đã giao 1',T(await c.locator('#lots').innerText()).slice(0,200));
   if(SH)await c.locator('#lots').screenshot({path:SH+'/46-theo-doi-lo.png'});
   const [ld]=await Promise.all([c.waitForEvent('download'),c.click(`[data-lotcsv="${lot.l.id}"]`)]);const lc=require('fs').readFileSync(await ld.path(),'utf8').replace(/^\ufeff/,'').split('\n');
   ok(/^Mã lô,Mã đơn,Điểm lấy hàng/.test(lc[0])&&lc.length===3&&lc.some(r=>/Đã giao/.test(r))&&lc.every((r,i)=>!i||/track\.html\?id=VC/.test(r)),'file kết quả lô: trạng thái, mã nhận hàng, link theo dõi từng đơn',lc);
   await c.click(`[data-lotshare="${lot.l.id}"]`);const lt=await c.inputValue('#lotTxt');ok(lt.split('\n').length===2&&/Trần B/.test(lt)&&/track\.html/.test(lt),'gửi link người nhận: mỗi người nhận một dòng có link theo dõi và mã',lt.slice(0,200));await c.evaluate(()=>closeSheet());
   // Đơn định kỳ từ một đơn đã giao
   const rid=await c.evaluate(()=>{const o=VC.orders().find(x=>x.id==='VC700001');return o.id});await c.evaluate(id=>track(id,'vOrders'),rid);
   await c.click('[data-act="recur"]');await c.waitForSelector('#rcForm');ok(/Chợ Bến Thành → Quận 7/.test(await c.locator('#rcForm').innerText()),'bấm Đặt định kỳ trên đơn cũ: mở form với tuyến của đơn đó');
   await c.selectOption('#rcF','week');await c.evaluate(()=>document.querySelectorAll('.rcD').forEach(x=>x.checked=false));await c.click('#rcGo');ok(/Chọn ít nhất 1 thứ/.test(await c.locator('#rcE').innerText()),'chưa chọn thứ nào thì báo lỗi');
   await c.selectOption('#rcF','day');const at=await c.evaluate(()=>{const d=new Date(Date.now()+2*3600e3);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')});await c.fill('#rcT',at);await c.selectOption('#rcP','Tiền mặt');
   if(SH)await c.locator('#rcForm').screenshot({path:SH+'/47-don-dinh-ky.png'});
   await c.click('#rcGo');ok(await until(c,()=>VC.orders().some(o=>o.recur)),'lưu đơn định kỳ hằng ngày: app tạo ngay đơn cho lần lấy hàng trong 12 tiếng tới');
   const rc=await c.evaluate(()=>{VC.recurSweep();VC.recurSweep();const u=VC.users()['0909123456'],r=u.recur[0],O=VC.orders().filter(o=>o.recur===r.id);return {n:O.length,at:O[0]&&O[0].at,pay:O[0]&&O[0].pay,manual:O[0]&&O[0].manual,s:O[0]&&VC.stage(O[0]),to:O[0]&&O[0].drops[0],rn:r.n,txt:VC.recurTxt(r),ib:u.inbox.filter(x=>/Đã tạo đơn định kỳ/.test(x.ti)).length,nx:VC.recurNext(r,r.last)-r.last}});
   ok(rc.n===1&&rc.rn===1&&rc.ib===1&&rc.pay==='Tiền mặt'&&rc.manual&&rc.to==='Quận 7'&&rc.at>Date.now()&&rc.at-Date.now()<=2.1*3600e3,'đúng 1 đơn cho lần tới (quét lại không tạo trùng), báo khách 1 lần',rc);ok(rc.nx===864e5&&rc.txt==='Hằng ngày lúc '+at,'lần kế tiếp đúng 1 ngày sau, cùng giờ',rc);
   ok(await see(c.locator('#vSub'),new RegExp('Hằng ngày lúc '+at)),'trang Đơn định kỳ hiện lịch và lần tới');
   await c.click('[data-rcp]');ok(await until(c,()=>VC.users()['0909123456'].recur[0].on===false),'tạm dừng đơn định kỳ');await c.click('[data-rcp]');await until(c,()=>VC.users()['0909123456'].recur[0].on);
   const wk=await c.evaluate(()=>{const sun=new Date(2026,11,20,9,0).getTime();return [VC.recurNext({f:'week',days:[1,4],at:'08:00'},sun),VC.recurNext({f:'month',dom:5,at:'07:30'},sun)].map(t=>new Date(t).toString().slice(0,21))});
   ok(wk[0].startsWith('Mon Dec 21 2026 08:00')&&wk[1].startsWith('Tue Jan 05 2027 07:30'),'tính lần tới: theo thứ (T2, T5) và hằng tháng (ngày 5)',wk);
   // Bảng điều phối: đơn chờ 10 phút, đơn trễ, tài xế rảnh gần điểm lấy
   await c.evaluate(P=>{const now=Date.now(),A='0909123456',g={uid:A,sn:'Nguyễn Văn A',sp:A,from:'Chợ Bến Thành',what:'Tài liệu',vid:'bike',veh:'Xe máy',km:5,lines:[['Cước',40000]],sub:40000,disc:0,total:40000,pay:'Tiền mặt',chat:[],pics:[],manual:true,rcv:[{n:'B',p:'0912345678'}],otp:['1111']};
     VC.saveOrders([{...g,id:'VC700010',t:now-10*6e4,to:'Quận 1',drops:['Quận 1'],s:0,ts:[now-10*6e4],drv:null,gp:[P.x,P.y],eta:now+30*6e4},
       {...g,id:'VC700011',t:now-50*6e4,to:'Quận 3',drops:['Quận 3'],s:1,ts:[now-50*6e4,now-45*6e4],drv:['Minh','59-X1 234.56','0901000001','D1'],dId:'D1',gp:[P.b,P.l],eta:now-5*6e4},...VC.orders()])},P);
   const db=await a.evaluate(()=>{const B=VC.dispatchBoard();return {w:B.wait.map(x=>x.o.id),l:B.late.map(x=>x.o.id+':'+x.kind)}});ok(db.w.includes('VC700010')&&db.l.includes('VC700011:late'),'bảng điều phối: đơn chờ 10 phút và đơn đã trễ',db);
   await a.click('[data-tab="disp"]');ok(await see(a.locator('#dWait'),/VC700010/)&&/Chờ 10 phút/.test(T(await a.locator('#dWait').innerText())),'tab Điều phối có đơn chờ tài xế');ok(/Trễ 5 phút/.test(T(await a.locator('#dLate').innerText())),'tab Điều phối có đơn trễ 5 phút');
   ok(/Hằng ngày lúc/.test(T(await a.locator('#dRec').innerText())),'tab Điều phối có đơn định kỳ 48 giờ tới');ok(!(await a.locator('#nDisp').isHidden()),'tab Điều phối có số đơn cần xử lý');
   if(SH)await a.locator('#pDisp').screenshot({path:SH+'/48-dieu-phoi.png'});
   const fd=await a.evaluate(()=>VC.freeNear(VC.orders().find(o=>o.id==='VC700010')).map(x=>x.d.id+':'+x.d.veh));ok(fd.length>0&&!fd.some(x=>x.startsWith('D1:'))&&fd.every(x=>x.endsWith(':bike')),'tài xế rảnh gợi ý: đúng loại xe, không gồm tài xế đang bận',fd);
   await a.locator('[data-dsg="VC700011"]').first().click();ok(await until(a,()=>{const o=VC.orders().find(x=>x.id==='VC700011');return o.dId!=='D1'&&(o.reasg||[]).length===1}),'đổi tài xế cho đơn trễ chưa lấy hàng');
   await a.locator('[data-dsg="VC700010"]').first().click();ok(await until(a,()=>!!VC.orders().find(o=>o.id==='VC700010').dId),'gán tài xế cho đơn chờ');
   const al=await a.evaluate(()=>VC.auditLog().slice(0,3).map(r=>r.k));ok(al.includes('Gán tài xế')&&al.includes('Đổi tài xế'),'nhật ký ghi Gán tài xế và Đổi tài xế',al);
   ok(await a.evaluate(()=>VC.assignDrv('VC700001','D1'))!=='','không đổi tài xế khi đơn đã giao xong');
   // Nhận đơn dọc đường: Minh đang chở đơn từ Bến Thành đi Landmark, đơn mới nằm gần tuyến
   await c.evaluate(P=>{const now=Date.now(),A='0909123456',g={uid:A,sn:'Nguyễn Văn A',sp:A,what:'Tài liệu',vid:'bike',veh:'Xe máy',km:5,lines:[['Cước',40000]],sub:40000,disc:0,total:40000,pay:'Tiền mặt',chat:[],pics:[],manual:true,rcv:[{n:'B',p:'0912345678'}],otp:['1111'],drv:null,s:0};
     const O=VC.orders().map(o=>o.dId==='D1'&&VC.stage(o)<4?{...o,dId:'D9',drv:['Phúc','x','0901000009','D9']}:o);
     VC.saveOrders([{...g,id:'VC700020',t:now-6e5,from:'Chợ Bến Thành',to:'Landmark 81',drops:['Landmark 81'],s:2,ts:[now-6e5,now-5e5,now-4e5],drv:['Minh','59-X1 234.56','0901000001','D1'],dId:'D1',gp:[P.b,P.l]},
       {...g,id:'VC700021',t:now-6e4,from:'Nguyễn Huệ',to:'Thị Nghè',drops:['Thị Nghè'],ts:[now-6e4],gp:[P.x,P.y]},{...g,id:'VC700022',t:now-6e4,from:'Thủ Đức xa',to:'Bình Dương',drops:['Bình Dương'],ts:[now-6e4],gp:[P.far,P.t]},...O])},P);
   await c.evaluate(()=>VC.need('vc-ops.js'));const of=await c.evaluate(()=>VC.alongOffers(VC.drivers().find(d=>d.id==='D1')).map(x=>x.o.id+':'+x.extra));ok(of.length===1&&/^VC700021:/.test(of[0])&&+of[0].split(':')[1]<=4,'gợi ý đơn dọc đường: đơn gần tuyến, đi thêm không quá 4 km; đơn xa không gợi ý',of);
   const d=await ctx.newPage();d.on('pageerror',e=>ERR.push('driver.html: '+e.message));await d.goto(U+'driver.html');await d.waitForSelector('#ph');
   for(let i=0;i<3&&!(await d.locator('#demoOtp').count());i++){await d.fill('#ph','0901000001');await d.click('#go');await d.waitForTimeout(500)}await d.fill('#otp',await d.textContent('#demoOtp'));
   await d.waitForSelector('nav [data-t="run"]');await d.click('nav [data-t="run"]');ok(await see(d.locator('#along'),/Nhận thêm đơn dọc đường[\s\S]*VC700021[\s\S]*đi thêm khoảng/),'tài xế thấy đơn dọc đường kèm số km đi thêm và tiền được thêm');
   if(SH)await d.locator('#along').screenshot({path:SH+'/49-don-doc-duong.png'});
   await d.click('#along [data-take="VC700021"]');ok(await until(d,()=>VC.orders().find(o=>o.id==='VC700021').dId==='D1'),'nhận thêm đơn dọc đường');
   await d.click('nav [data-t="run"]');ok(await see(d.locator('#stops'),/Tuyến chung · 2 đơn, 3 điểm/),'ghép vào tuyến chung: 2 đơn, 3 điểm dừng');
   const so=await d.evaluate(()=>VC.drvStops(VC.drivers().find(x=>x.id==='D1')).map(x=>x.id+(x.k<0?':lấy':':giao')));ok(so.indexOf('VC700021:lấy')<so.indexOf('VC700021:giao')&&so.length===3,'thứ tự tuyến chung: lấy hàng trước khi giao đơn đó',so);
   ok(/waypoints=/.test(await d.getAttribute('#stopsGo','href')),'chỉ đường cả tuyến chung');if(SH)await d.locator('#stops').screenshot({path:SH+'/50-tuyen-chung.png'});
   await d.close();await a.close();await ctx.close()}
  }
  if(RUN(14)){
  console.log('14. Nhãn QR, quét mã, bản đồ thật, khiếu nại mở rộng, thu nhập tháng và thuế, thông báo, tiếng Anh tài xế và quản trị');
  {const ctx=await nc(phone),c=await page(ctx,'index.html');await c.evaluate(seed);
   await c.evaluate(()=>{const now=Date.now(),A='0909123456',M=['Minh','59-X1 234.56','0901000001','D1'],G=[[10.7725,106.698],[10.795,106.722],[10.80,106.73]],g={uid:A,sn:'Nguyễn Văn A',sp:A,from:'Chợ Bến Thành',what:'Tài liệu',vid:'bike',veh:'Xe máy',km:5,lines:[['Cước',40000]],sub:40000,disc:0,total:40000,pay:'Tiền mặt',chat:[],pics:[],manual:true};
     const O=VC.orders().map(o=>o.dId==='D1'&&VC.stage(o)<4?{...o,dId:'D9',drv:['Phúc','x','0901000009','D9']}:o);
     VC.saveOrders([{...g,id:'VC800001',t:now-6e5,to:'Thảo Điền',drops:['Landmark 81','Thảo Điền'],rcv:[{n:'Trần B',p:'0912345678'},{n:'Lê C',p:'0987654321'}],otp:['4321','8765'],gp:G,s:2,ts:[now-6e5,now-5e5,now-4e5],drv:M,dId:'D1',cod:200000},
       {...g,id:'VC800002',t:now-2*864e5,to:'Quận 7',drops:['Quận 7'],rcv:[{n:'Trần B',p:'0912345678'}],otp:['3333'],s:4,ts:[0,1,2,3,4].map(k=>now-2*864e5+k*6e5),drv:M,dId:'D1',claim:{t:now-864e5,kind:'Hàng bị hư hỏng',val:300000,why:'Vỡ ly',pic:null,cap:1000000,st:'Chờ duyệt'}},...O])});
   // Mã QR: đúng kích thước, có 3 ô định vị; link trên nhãn đọc ra mã đơn, không kèm mã nhận hàng
   ok(!(await c.evaluate(()=>!!window.VC.qrMatrix)),'mã QR, nhãn, bảng kê không tải sẵn khi mở app (tải khi bấm In)');await c.evaluate(()=>VC.need('vc-print.js'));
   const qr=await c.evaluate(()=>{const m=VC.qrMatrix('VC800001'),L=VC.qrMatrix('x'.repeat(300)),fin=(m,r,c)=>[0,1,2,3,4,5,6].every(i=>m[r][c+i]&&m[r+6][c+i]&&m[r+i][c]&&m[r+i][c+6]);
     const o=VC.orders().find(x=>x.id==='VC800001'),l=VC.trackLink(o,0,true);return {n:m.length,big:L.length,f:fin(m,0,0)&&fin(m,0,m.length-7)&&fin(m,m.length-7,0),id:VC.qrOrderId(l),id2:VC.qrOrderId(' vc800001 '),otp:/4321/.test(decodeURIComponent(l))}});
   ok(qr.n===21&&qr.big>21&&(qr.big-17)%4===0&&qr.f,'mã QR: phiên bản đúng theo độ dài, đủ 3 ô định vị',qr);ok(qr.id==='VC800001'&&qr.id2==='VC800001'&&!qr.otp,'quét link trên nhãn ra mã đơn, nhãn không lộ mã nhận hàng',qr);
   // Chi tiết đơn: bản đồ thật, in nhãn mỗi điểm giao một nhãn
   await c.evaluate(()=>track('VC800001','vOrders'));await c.waitForSelector('#rmap svg.map');ok(/VC800001/.test(await c.getAttribute('#rmap svg.map','aria-label'))&&await c.locator('#rmap svg.map image').count()>0&&/OpenStreetMap/.test(await c.locator('#rmap').innerText()),'chi tiết đơn: bản đồ OpenStreetMap có tuyến và ghi nguồn');
   ok(await c.locator('#rmap ul.mapL li').count()>=2,'bản đồ chi tiết đơn kèm danh sách điểm cho trình đọc màn hình');
   if(SH)await c.locator('#rmap').screenshot({path:SH+'/52-ban-do.png'});
   const [lp]=await Promise.all([c.waitForEvent('popup'),c.click('[data-act="label"]')]);await lp.waitForSelector('section.lb');const lt=T(await lp.locator('body').innerText());
   ok(await lp.locator('svg').count()===2&&/VC800001/.test(lt)&&/Landmark 81/.test(lt)&&/Thảo Điền/.test(lt)&&/Trần B/.test(lt)&&/Lê C/.test(lt),'In nhãn: 2 nhãn cho 2 điểm giao, mỗi nhãn có mã QR, mã đơn, người nhận',lt.slice(0,200));
   if(SH){await lp.setViewportSize({width:420,height:640});await lp.screenshot({path:SH+'/51-nhan-qr.png'})}await lp.close();
   // Link từ thông báo mở thẳng đơn; trang theo dõi có bản đồ
   const dl=await page(ctx,'index.html?o=VC800001');ok(await dl.locator('#rmap svg.map').count()===1,'link index.html?o=… mở thẳng chi tiết đơn');await dl.close();
   const tl=await c.evaluate(()=>VC.trackLink(VC.orders().find(x=>x.id==='VC800001'),1));const tp=await ctx.newPage();await tp.goto(new URL(tl,U).href);await tp.waitForSelector('#mapC svg.map');
   ok(await tp.locator('#mapC svg.map circle, #mapC svg.map g').count()>0,'trang theo dõi của người nhận có bản đồ');await tp.close();
   // Thông báo: giờ yên lặng, gửi thử
   const qn=await c.evaluate(()=>{const h=new Date().getHours(),S=VC.settings();localStorage.setItem(VC.K.set,JSON.stringify({...S,quiet:h+'-'+((h+1)%24)}));const a=VC.quietNow();localStorage.setItem(VC.K.set,JSON.stringify({...S,quiet:((h+1)%24)+'-'+((h+2)%24)}));const b=VC.quietNow();localStorage.setItem(VC.K.set,JSON.stringify({...S,quiet:''}));return [a,b,VC.quietNow()]});
   ok(qn[0]===true&&qn[1]===false&&qn[2]===false,'giờ yên lặng: trong khung thì im, ngoài khung và khi tắt thì báo',qn);
   await c.evaluate(()=>{show('vMe');pg(pgSettings)});await c.waitForSelector('#sQuiet');await c.selectOption('#sQuiet','22-6');ok(await until(c,()=>VC.settings().quiet==='22-6'),'cài đặt: chọn giờ yên lặng 22:00 – 6:00');
   if(SH)await c.locator('#sQuiet').locator('xpath=..').screenshot({path:SH+'/55-thong-bao.png'});
   ok(/notificationclick/.test(await (await ctx.request.get(U+'sw.js')).text()),'bấm thông báo trên máy mở đúng trang (service worker)');
   // Khiếu nại: quản trị hỏi thêm → khách bổ sung → tài xế giải trình → từ chối → khách khiếu nại lại một lần
   const a=await ctx.newPage();await a.setViewportSize({width:1280,height:900});a.on('pageerror',e=>ERR.push('admin.html: '+e.message));let ans='Gửi hoá đơn mua hàng';a.on('dialog',x=>x.accept(ans));
   await a.goto(U+'admin.html');await a.waitForSelector('#pw');await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForSelector('#tabs:not(.hide)');
   await a.click('[data-tab="tk"]');await a.locator('[data-clask="VC800002"]').first().click();
   ok(await until(a,()=>{const o=VC.orders().find(x=>x.id==='VC800002');return o.claim.st==='Cần bổ sung'&&/hoá đơn/.test(o.claim.ask.x)&&VC.users()['0909123456'].inbox.some(m=>/thêm thông tin bồi thường/.test(m.ti))}),'quản trị hỏi thêm: khiếu nại chuyển Cần bổ sung, khách có tin trong hộp thư');
   await c.evaluate(()=>{orders=VC.orders();track('VC800002','vOrders')});await c.click('[data-act="clAdd"]');await c.fill('#caX','Hoá đơn 300.000 đ đã gửi qua email');await c.click('#caGo');
   ok(await until(c,()=>{const x=VC.orders().find(o=>o.id==='VC800002').claim;return x.st==='Chờ duyệt'&&x.add.length===1}),'khách gửi thêm thông tin: khiếu nại quay lại Chờ duyệt');
   const d=await ctx.newPage();d.on('pageerror',e=>ERR.push('driver.html: '+e.message));await d.goto(U+'driver.html');await d.waitForSelector('#ph');
   for(let i=0;i<3&&!(await d.locator('#demoOtp').count());i++){await d.fill('#ph','0901000001');await d.click('#go');await d.waitForTimeout(500)}await d.fill('#otp',await d.textContent('#demoOtp'));await d.waitForSelector('nav [data-t="earn"]');
   await d.click('nav [data-t="earn"]');await d.waitForSelector('#cx_VC800002');await d.fill('#cx_VC800002','Hàng đã đóng gói kỹ, khách ký nhận đủ');await d.click('[data-cx="VC800002"]');
   ok(await until(d,()=>/đóng gói kỹ/.test(VC.orders().find(o=>o.id==='VC800002').claim.dx?.x||'')),'tài xế giải trình khiếu nại trong app');
   await a.click('[data-tab="dash"]');await a.click('[data-tab="tk"]');ok(await see(a.locator('#pTk'),/Tài xế giải trình[\s\S]*đóng gói kỹ/)&&/Hoá đơn 300\.000/.test(await a.locator('#pTk').innerText()),'quản trị thấy phần khách bổ sung và tài xế giải trình');
   if(SH)await a.locator('[data-clno="VC800002"]').first().locator('xpath=ancestor::div[contains(@class,"card")][1]').screenshot({path:SH+'/53-khieu-nai.png'}).catch(()=>{});
   ans='Ảnh chưa rõ';await a.locator('[data-clno="VC800002"]').first().click();ok(await until(a,()=>VC.orders().find(o=>o.id==='VC800002').claim.st==='Từ chối'),'quản trị từ chối bồi thường');
   await c.evaluate(()=>{orders=VC.orders();track('VC800002','vOrders')});await c.click('[data-act="clAp"]');await c.fill('#apX','Ảnh thứ hai cho thấy ly vỡ ngay khi mở hộp');await c.click('#apGo');
   ok(await until(c,()=>{const o=VC.orders().find(o=>o.id==='VC800002');return o.claim.st==='Chờ duyệt'&&o.claim.ap&&o.claim.ap.prev==='Ảnh chưa rõ'&&!VC.claimCanAppeal(o)}),'khách khiếu nại lại: NVC xem lại, chỉ được khiếu nại lại 1 lần');
   const cs=await c.evaluate(()=>VC.claimStats());ok(cs.n>=1&&cs.pend>=1,'báo cáo khiếu nại đếm đúng',cs);
   await a.click('[data-tab="rep"]');ok(await see(a.locator('#clRep'),/Hàng bị hư hỏng/),'báo cáo có thẻ khiếu nại bồi thường theo loại');
   // Thu nhập tháng và thuế tạm tính
   const mt=await d.evaluate(()=>{const k=VC.monthKey(Date.now()),r=VC.drvMonth('D1',k),old=VC.EX.thue.nguongNam;VC.EX.thue.nguongNam=1000;const x=VC.drvTax('D1',k);VC.EX.thue.nguongNam=old;const y=VC.drvTax('D1',k);return {k,trips:r.trips,inc:r.inc,sum:r.fee+r.tip+r.cod-r.claim+r.bonus+r.shift+r.keep,x,y}});
   ok(mt.trips>=1&&mt.inc===mt.sum,'thu nhập tháng của tài xế: đếm chuyến, cộng đủ các khoản',mt);
   ok(mt.x.over&&mt.x.gtgt===Math.round(mt.x.base*mt.x.pg/100)&&mt.x.due===mt.x.gtgt+mt.x.tncn&&!mt.y.over&&mt.y.due===0,'thuế tạm tính: vượt ngưỡng thì tính GTGT + TNCN theo tỉ lệ cấu hình, dưới ngưỡng thì 0',mt.x);
   await d.click('nav [data-t="run"]');await d.click('nav [data-t="earn"]');ok(await see(d.locator('#mInc'),/Tổng thu nhập/),'tab Thu nhập có thẻ thu nhập theo tháng');if(SH)await d.locator('#mInc').screenshot({path:SH+'/54-thu-nhap-thang.png'});
   const [mp]=await Promise.all([d.waitForEvent('popup'),d.click('#mPrint')]);await mp.waitForSelector('h1');ok(/Bảng kê thu nhập tháng/.test(await mp.locator('body').innerText())&&/Thuế tạm tính/.test(await mp.locator('body').innerText()),'in bảng kê thu nhập tháng có phần thuế tạm tính');await mp.close();
   const [td]=await Promise.all([a.waitForEvent('download'),a.click('#taxCsv')]);const tc=require('fs').readFileSync(await td.path(),'utf8').replace(/^\ufeff/,'').split('\n');
   ok(/^Kỳ,Mã tài xế,Tài xế,Mã số thuế/.test(tc[0])&&tc.some(r=>/,D1,Minh,/.test(r)),'quản trị tải file thu nhập và thuế tháng của tài xế',tc.slice(0,2));
   // Quét mã trên gói hàng: gõ mã thì mở đúng đơn của tài xế
   await d.click('nav [data-t="run"]');await d.click('#scanBtn');await d.fill('#scIn',tl);await d.click('#scGo');ok(await until(d,()=>!!document.getElementById('tr_VC800001')?.dataset.scan,null,10000),'tài xế quét/gõ mã trên nhãn: mở đúng chuyến đang chạy');
   await d.click('[data-map="VC800001"]');ok(await d.locator('#tr_VC800001 svg.map').count()===1,'tài xế mở bản đồ của chuyến');
   await a.click('[data-tab="disp"]');ok(await a.locator('#dMap svg.map').count()===1,'quản trị: bản đồ điều phối');
   await d.click('nav [data-t="run"]');await d.click('[data-step="VC800001"]');ok(await see(d.locator('#tr_VC800001'),/Điểm 1/)&&await d.locator('#tr_VC800001 a[href*="destination=10.795%2C106.722"]').count()===1,'chỉ đường tới điểm giao dùng toạ độ đã ghim/tìm được');
   await d.click('nav [data-t="me"]');ok(await see(d.locator('#dNoti'),/Giờ yên lặng/)&&await d.locator('#dNoti [data-dset="dNotiNew"]').count()===1,'tài xế: bật tắt từng loại thông báo, giờ yên lặng');
   await d.close();await a.close();await ctx.close()}
  }
  if(RUN(15)){
  console.log('15. Chọn điểm trên bản đồ, hạn xử lý khiếu nại, thuế theo quý/năm và mã số thuế, trang in tiếng Anh, tải phần in khi cần');
  {const ctx=await nc(phone),R=[];ctx.on('request',r=>R.push(r.url()));const c=await page(ctx,'index.html');await c.evaluate(seed);await c.reload();await c.waitForTimeout(800);
   ok(await c.evaluate(()=>!document.querySelector('script[src*="vc-print"]')&&!window.VC.labelHtml),'mở app không chạy phần in (vc-print.js chỉ nạp khi bấm In)');
   // Ghim điểm đến trên bản đồ: ô trống thì điền toạ độ, giá tính theo vị trí đã ghim
   await c.fill('#to','');await c.click('#mapPickB');await c.waitForSelector('#mpM svg.mpk');await c.selectOption('#mpF','to');await c.waitForSelector('#mpM svg.mpk');
   const bx=await c.locator('#mpM svg.mpk').boundingBox();await c.mouse.click(bx.x+bx.width*0.75,bx.y+bx.height*0.3);ok(/Đã ghim 10\.\d{5}, 106\.\d{5}/.test(await c.locator('#mpT').innerText()),'chạm bản đồ: ghim toạ độ');
   if(SH)await c.locator('.sheet, #sheet').first().screenshot({path:SH+'/58-chon-diem-ban-do.png'}).catch(()=>{});
   await c.click('#mpOk');const to=await c.inputValue('#to');const pl=await c.evaluate(v=>place(v),to);
   ok(/^📍 10\.\d{5}, 106\.\d{5}$/.test(to)&&pl&&pl.known&&Math.abs(pl.lat-+to.slice(3).split(',')[0])<1e-6,'Dùng vị trí này: ô Giao đến điền toạ độ, app dùng đúng điểm đã ghim',[to,pl]);
   await c.click('#mapPickB');await c.waitForSelector('#mpM svg.mpk');await c.focus('#mpM svg.mpk');await c.keyboard.press('ArrowRight');await c.keyboard.press('+');await c.keyboard.press('Enter');
   ok(/Đã ghim/.test(await c.locator('#mpT').innerText())&&!(await c.locator('#mpOk').isDisabled()),'bản đồ chọn điểm dùng được bằng bàn phím (mũi tên, +, Enter)');await c.evaluate(()=>closeSheet());
   // Hạn xử lý khiếu nại, tự đóng khi khách không bổ sung
   const cl=await c.evaluate(()=>{const now=Date.now(),A='0909123456',M=['Minh','59-X1 234.56','0901000001','D1'],g={uid:A,sn:'Nguyễn Văn A',sp:A,from:'Chợ Bến Thành',what:'Tài liệu',vid:'bike',veh:'Xe máy',km:5,lines:[['Cước',40000]],sub:40000,disc:0,total:40000,pay:'Tiền mặt',chat:[],pics:[],manual:true,to:'Quận 7',drops:['Quận 7'],rcv:[{n:'B',p:'0912345678'}],otp:['3333'],s:4,drv:M,dId:'D1'};
     const mk=(id,d,claim)=>({...g,id,t:now-d*864e5,ts:[0,1,2,3,4].map(k=>now-d*864e5+k*6e5),claim:{kind:'Hàng bị hư hỏng',val:100000,why:'Vỡ',pic:null,cap:1000000,...claim}});
     VC.saveOrders([mk('VC900001',12,{t:now-10*864e5,st:'Chờ duyệt'}),mk('VC900002',12,{t:now-11*864e5,st:'Cần bổ sung',ask:{t:now-9*864e5,x:'Gửi ảnh'}}),mk('VC900003',3,{t:now-3600e3,st:'Chờ duyệt'}),mk('VC900004',20,{t:now-20*864e5,st:'Từ chối',done:now-16*864e5}),...VC.orders()]);
     const fri=new Date(2026,11,18,10).getTime(),mon=new Date(2026,11,21,9).getTime(),c1=VC.orders().find(o=>o.id==='VC900001').claim,c3=VC.orders().find(o=>o.id==='VC900003').claim;
     const ids=VC.claimSweep(),again=VC.claimSweep(),o2=VC.orders().find(o=>o.id==='VC900002'),S=VC.claimStats();
     return {wd:VC.workDays(fri,mon),late1:VC.claimLate(c1),late3:VC.claimLate(c3),ids,again,st:o2.claim.st,ib:VC.users()[A].inbox.filter(m=>/Đã đóng yêu cầu bồi thường đơn VC900002/.test(m.ti)).length,S}});
   ok(cl.wd===1&&cl.late1&&!cl.late3,'đếm ngày làm việc (thứ Sáu → thứ Hai = 1), khiếu nại chờ quá 3 ngày làm việc là quá hạn',cl);
   ok(cl.ids.join()==='VC900002'&&!cl.again.length&&cl.st==='Đã đóng'&&cl.ib===1,'khách không bổ sung sau 7 ngày: tự đóng 1 lần và báo khách',cl);
   ok(cl.S.late>=1&&cl.S.closed>=1&&cl.S.avg>0,'báo cáo: số khiếu nại quá hạn, tự đóng, thời gian xử lý trung bình',cl.S);
   await c.evaluate(()=>{orders=VC.orders();track('VC900002','vOrders')});ok(await see(c.locator('#clNote'),/đã đóng vì NVC chưa nhận được/),'khách thấy yêu cầu đã đóng và lý do');
   // Thuế theo kỳ, sắp vượt ngưỡng, mã số thuế
   await c.evaluate(()=>VC.need('vc-ops.js'));const tx=await c.evaluate(()=>{const k=VC.monthKey(Date.now()),y=k.slice(0,4),q=y+'-Q'+Math.ceil(+k.slice(5)/3),Q=VC.periodMonths(q),Y=VC.periodMonths(y),P=VC.drvPeriod('D1',q),sum=Q.reduce((s,m)=>s+VC.drvMonth('D1',m).inc,0);
     const old=VC.EX.thue.nguongNam,yi=VC.drvTax('D1',k).ytd;VC.EX.thue.nguongNam=Math.round(yi/0.9);const n=VC.taxNear('D1',k);VC.EX.thue.nguongNam=old;
     return {Q,Y,k,inc:P.inc,sum,n:[n.near,n.pc],m:[VC.mstOk('0312345678'),VC.mstOk('079 123 456 789'),VC.mstOk('12345')],nm:[VC.periodName(q),VC.periodName(y)]}});
   ok(tx.Q.length>=1&&tx.Q.length<=3&&tx.Q.includes(tx.k)&&tx.Y.length===+tx.k.slice(5)&&tx.inc===tx.sum,'kỳ quý, năm: chỉ tính các tháng đã qua, cộng đúng thu nhập các tháng',tx);
   ok(tx.n[0]&&tx.n[1]>=80&&tx.m.join()==='true,true,false','nhắc khi thu nhập năm đạt 80% ngưỡng; kiểm tra mã số thuế 10 hoặc 12 số',tx);
   const d=await ctx.newPage();d.on('pageerror',e=>ERR.push('driver.html: '+e.message));await d.goto(U+'driver.html');await d.waitForSelector('#ph');
   for(let i=0;i<3&&!(await d.locator('#demoOtp').count());i++){await d.fill('#ph','0901000001');await d.click('#go');await d.waitForTimeout(500)}await d.fill('#otp',await d.textContent('#demoOtp'));await d.waitForSelector('nav [data-t="earn"]');
   await d.evaluate(()=>{VC.EX.thue.nguongNam=Math.max(1000,Math.round(VC.drvTax('D1',VC.monthKey(Date.now())).ytd/0.85))});await d.click('nav [data-t="earn"]');ok(await see(d.locator('#taxNear'),/ngưỡng chịu thuế/),'tài xế thấy nhắc sắp vượt ngưỡng chịu thuế');
   ok(/Quý \d\/\d{4}/.test(await d.locator('#mInc').innerText())&&/Năm \d{4}/.test(await d.locator('#mInc').innerText()),'thẻ thu nhập có tổng theo quý và năm');
   await d.fill('#mstIn','123');await d.click('#mstGo');ok(await d.evaluate(()=>!VC.drivers().find(x=>x.id==='D1').mst),'mã số thuế sai thì không lưu');
   await d.fill('#mstIn','079 123 456 789');await d.click('#mstGo');ok(await until(d,()=>{const x=VC.drivers().find(y=>y.id==='D1');return x.mst==='079123456789'&&x.mstSt==='wait'}),'tài xế khai mã số thuế, chờ NVC duyệt');
   if(SH)await d.locator('#mInc').screenshot({path:SH+'/59-thue-quy-mst.png'});
   const a=await ctx.newPage();await a.setViewportSize({width:1280,height:900});a.on('pageerror',e=>ERR.push('admin.html: '+e.message));
   await a.goto(U+'admin.html');await a.waitForSelector('#pw');await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForSelector('#tabs:not(.hide)');
   await a.click('[data-tab="rep"]');await a.locator('[data-mstok="D1"]').click();ok(await until(a,()=>VC.drivers().find(x=>x.id==='D1').mstSt==='ok'),'quản trị duyệt mã số thuế');
   const qv=tx.k.slice(0,4)+'-Q'+Math.ceil(+tx.k.slice(5)/3);await a.selectOption('#taxSel',qv);ok(await see(a.locator('#taxC'),/Thu nhập kỳ/i),'chọn kỳ theo quý');if(SH)await a.locator('#taxC').screenshot({path:SH+'/60-thue-theo-ky.png'});
   const [td]=await Promise.all([a.waitForEvent('download'),a.click('#taxCsv')]);const tc=require('fs').readFileSync(await td.path(),'utf8').replace(/^\ufeff/,'').split('\n');
   ok(td.suggestedFilename()===`thu-nhap-thue-tai-xe-${qv}.csv`&&/^Kỳ,Mã tài xế,Tài xế,Mã số thuế/.test(tc[0])&&tc.some(r=>r.startsWith(qv+',D1,Minh,079123456789,')),'file thuế theo quý có mã số thuế đã duyệt',tc.slice(0,2));
   await a.click('[data-tab="tk"]');ok(await see(a.locator('#pTk'),/⏱ Chờ \d+ ngày làm việc · quá hạn/),'thẻ khiếu nại ghi số ngày chờ, đánh dấu quá hạn');
   await a.click('[data-tab="rep"]');ok(await see(a.locator('#clRep'),/Xử lý trung bình[\s\S]*quá hạn/),'báo cáo khiếu nại có thời gian xử lý và số quá hạn');
   // Trang in bằng tiếng Anh khi chọn English
   await c.evaluate(()=>localStorage.setItem(VC.K.set,JSON.stringify({...VC.settings(),lang:'en'})));await c.reload();await c.waitForTimeout(1200);
   await c.evaluate(()=>{orders=VC.orders();track('VC900001','vOrders')});R.length=0;
   const [ep]=await Promise.all([c.waitForEvent('popup'),c.evaluate(()=>VC.printDoc('labelHtml',[VC.orders().find(o=>o.id==='VC900001')]))]);await ep.waitForSelector('body[data-en]');
   const {scanPage}=require('./en-scan.js');const left=(await scanPage(ep)).filter(x=>!/Nguyễn Văn A|Chợ Bến Thành|Quận 7/.test(x));
   ok(left.length===0&&/RECIPIENT|Recipient/.test(await ep.locator('body').innerText())&&await ep.evaluate(()=>document.documentElement.lang)==='en','English: nhãn in bằng tiếng Anh',left);
   ok(await c.evaluate(()=>!!document.querySelector('script[src*="vc-print"]')&&!!document.querySelector('script[src*="en-p"]')),'bấm In mới nạp vc-print.js và từ điển trang in');if(SH){await ep.setViewportSize({width:420,height:640});await ep.screenshot({path:SH+'/61-nhan-tieng-anh.png'})}await ep.close();
   const [ed]=await Promise.all([d.waitForEvent('popup'),d.click('#mPrint')]);
   await d.evaluate(()=>localStorage.setItem(VC.K.set,JSON.stringify({...VC.settings(),lang:'en'})));await ed.waitForSelector('h1');await ed.close();
   await d.reload();await d.waitForSelector('nav [data-t="earn"]');await d.click('nav [data-t="earn"]');const [ed2]=await Promise.all([d.waitForEvent('popup'),d.click('#mPrint')]);await ed2.waitForSelector('body[data-en]');
   const l2=(await scanPage(ed2)).filter(x=>!/Minh/.test(x));ok(l2.length===0&&/Earnings statement/.test(await ed2.locator('body').innerText()),'English: bảng kê thu nhập tháng in bằng tiếng Anh',l2);await ed2.close();
   await d.close();await a.close();await ctx.close()}
  // Tiếng Anh cho app tài xế và trang quản trị
  {const {scanDA}=require('./en-scan-da.js');const L=await scanDA(b,U,shot);ok(Object.keys(L).length===0,'tiếng Anh: app tài xế (4 tab, trang con, đăng nhập) và mọi tab quản trị không còn chữ tiếng Việt',L)}
  // Tiếng Anh chỉ tải khi chọn English
  {const ctx=await nc(phone),c=await ctx.newPage(),R=[];c.on('request',r=>R.push(r.url()));await c.goto(U+'index.html');await c.waitForTimeout(800);
   ok(!R.some(u=>/\/en\.js/.test(u)),'tiếng Việt: không tải en.js');
   await c.evaluate(()=>localStorage.setItem(VC.K.set,JSON.stringify({...VC.settings(),lang:'en'})));R.length=0;await c.reload();await c.waitForTimeout(1000);
   ok(R.some(u=>/\/en\.js/.test(u))&&await c.evaluate(()=>document.documentElement.lang==='en'&&document.documentElement.style.visibility===''&&/Delivery/.test(document.body.innerText)),'English: tải en.js, dịch xong thì hiện trang');
   await ctx.close()}

  }
  if(RUN(16)){
  console.log('16. Quyền riêng tư (tải dữ liệu, xoá tài khoản), tìm nhanh trong quản trị, bản đồ tải khi cần, kiểm tra bố cục');
  const {layout}=require('./layout.js'),A='0909123456';
  {const ctx=await nc(phone),c=await page(ctx,'index.html');await c.evaluate(seed);await c.reload();await c.waitForTimeout(800);
   ok(await c.evaluate(()=>!window.VC.mapPick&&!document.querySelector('script[src*="vc-map"]')),'mở app chưa tải bản đồ chọn điểm (vc-map.js)');
   await c.click('#mapPickB');await c.waitForSelector('#mpM svg.mpk');ok(await c.evaluate(()=>typeof VC.mapPick==='function'&&!!document.querySelector('script[src*="vc-map"]')&&document.getElementById('mpT').getAttribute('role')==='status'),'bấm Chọn trên bản đồ mới tải vc-map.js; dòng trạng thái đọc được bằng trình đọc màn hình');
   const zb=await c.locator('#mpM button').first().boundingBox();ok(zb&&zb.width>=44&&zb.height>=44,'nút phóng to bản đồ đủ lớn để chạm (44px)',zb);await c.evaluate(()=>closeSheet());
   const ml=await c.evaluate(()=>{const h=VC.mapSvg([{p:[10.77,106.70],title:'Lấy hàng: Chợ Bến Thành'},{p:[10.79,106.72],title:'Giao 1: Landmark 81'}],{label:'Bản đồ thử'}),d=document.createElement('div');d.innerHTML=h;const u=d.querySelector('ul.mapL');return u&&{lab:u.getAttribute('aria-label'),li:[...u.querySelectorAll('li')].map(x=>x.textContent)}});
   ok(ml&&ml.lab==='Bản đồ thử: các điểm'&&ml.li.join('|')==='Lấy hàng: Chợ Bến Thành|Giao 1: Landmark 81','mỗi bản đồ kèm danh sách các điểm cho trình đọc màn hình',ml);
   // Bố cục các màn chính trên điện thoại
   for(const v of ['vBook','vOrders','vMe']){await c.evaluate(v=>show(v),v);await c.waitForTimeout(250);const L=await layout(c);ok(!L.length,`bố cục app khách (${v}): không tràn, không chữ bị cắt, không nút chồng nhau, nút ≥ 24px`,L)}
   // Tải dữ liệu của tôi
   await c.evaluate(()=>{show('vMe');pg(pgSettings)});await c.waitForSelector('[data-p="myexport"]');{const L=await layout(c);ok(!L.length,'bố cục trang Cài đặt',L)}
   const [dl]=await Promise.all([c.waitForEvent('download'),c.click('[data-p="myexport"]')]);const J=JSON.parse(require('fs').readFileSync(await dl.path(),'utf8'));
   ok(/^nvc-du-lieu-\d{4}-\d\d-\d\d\.json$/.test(dl.suggestedFilename())&&J.taiKhoan.ph===A&&J.donHang.length===9&&J.donHang.every(o=>o.uid===A),'Tải dữ liệu của tôi: file JSON có hồ sơ và mọi đơn của khách',[dl.suggestedFilename(),J.donHang&&J.donHang.length]);
   // Xoá tài khoản: còn đơn đang chạy và tiền trong ví thì chưa xoá được
   await c.click('[data-p="delacc"]');ok(await see(c.locator('#daWhy'),/Còn đơn chưa xong/)&&!(await c.locator('#daY').count()),'xoá tài khoản: còn đơn chưa xong thì báo lý do, không cho xoá');
   await c.evaluate(()=>{const O=VC.orders().map(o=>({...o,s:4,at:null,ts:[0,1,2,3,4].map(k=>o.t+k*6e5),rcv:[{n:'Trần Thị B',p:'0912345678'}],chat:[{by:'c',x:'Gọi tôi nhé'}]}));VC.saveOrders(O);orders=O;closeSheet()});
   await c.click('[data-p="delacc"]');ok(await see(c.locator('#daWhy'),/Ví NVC còn 2\.000\.000/),'xoá tài khoản: Ví NVC còn tiền thì nhắc rút trước');
   await c.evaluate(A=>{VC.updUser(A,u=>u.pays.wallet=0);closeSheet()},A);await c.click('[data-p="delacc"]');await c.waitForSelector('#daY');if(SH)await c.locator('#sheet, .sheet').first().screenshot({path:SH+'/63-xoa-tai-khoan.png'}).catch(()=>{});
   await c.fill('#daT','xoa');await c.click('#daY');
   const z=await c.evaluate(A=>{const O=VC.orders(),L=JSON.parse(localStorage.getItem('vc_audit')||'[]');return {u:!!VC.users()[A],sess:localStorage.getItem(VC.K.sess),n:O.length,
     anon:O.every(o=>/^del_/.test(o.uid)&&o.sn==='Khách đã xoá tài khoản'&&!o.sp&&!o.rp&&o.from==='Quận 1'&&o.to==='Vũng Tàu'&&o.rcv.every(r=>r.n==='(đã ẩn)'&&!r.p)&&!o.chat.length&&o.total>0),
     left:JSON.stringify(O).includes(A)||JSON.stringify(O).includes('0912345678'),aud:L.some(x=>JSON.stringify(x).includes('Khách xoá tài khoản')&&JSON.stringify(x).includes('090****456'))}},A);
   ok(!z.u&&(z.sess==null||z.sess==='null')&&z.n===9&&z.anon&&!z.left,'xoá tài khoản: xoá hồ sơ, đăng xuất; đơn cũ chỉ còn quận/thành phố và số tiền, không còn SĐT, tên người nhận, tin nhắn',z);
   ok(z.aud,'xoá tài khoản ghi vào nhật ký quản trị (SĐT đã che)',z);
   await ctx.close()}
  {const ctx=await nc(phone);
   // Tài xế: tải dữ liệu và yêu cầu xoá
   const d=await page(ctx,'driver.html');await d.evaluate(()=>VC.saveOrders([]));await d.waitForSelector('#ph');
   for(let i=0;i<3&&!(await d.locator('#demoOtp').count());i++){await d.fill('#ph','0901000001');await d.click('#go');await d.waitForTimeout(500)}await d.fill('#otp',await d.textContent('#demoOtp'));await d.waitForSelector('nav [data-t="me"]');
   for(const t of ['run','earn','me']){await d.click(`nav [data-t="${t}"]`);await d.waitForTimeout(250);const L=await layout(d);ok(!L.length,`bố cục app tài xế (tab ${t})`,L)}
   const [dj]=await Promise.all([d.waitForEvent('download'),d.click('#myExp')]);const DJ=JSON.parse(require('fs').readFileSync(await dj.path(),'utf8'));
   ok(dj.suggestedFilename()==='nvc-tai-xe-D1.json'&&DJ.taiXe.id==='D1'&&Array.isArray(DJ.chuyen),'tài xế tải dữ liệu của mình (JSON)');
   await d.click('#delAsk');await d.click('#daY');ok(await until(d,()=>!!VC.drivers().find(x=>x.id==='D1').delReq)&&await see(d.locator('#delSt'),/Đã gửi yêu cầu xoá/),'tài xế gửi yêu cầu xoá tài khoản');
   if(SH)await d.locator('#delSt').locator('xpath=..').screenshot({path:SH+'/64-du-lieu-tai-xe.png'});
   // Quản trị: tìm nhanh và xử lý yêu cầu xoá
   const a=await ctx.newPage();await a.setViewportSize({width:1280,height:900});a.on('pageerror',e=>ERR.push('admin.html: '+e.message));a.on('dialog',x=>x.accept());
   await a.goto(U+'admin.html');await a.waitForSelector('#pw');await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForSelector('#tabs:not(.hide)');
   await a.evaluate(seed);await a.evaluate(()=>{const D=VC.drivers(),x=D.find(z=>z.id==='D1');x.delReq={t:Date.now()};VC.saveDrivers(D);show('dash')});
   for(const t of ['dash','ord','drv','cus']){await a.click(`[data-tab="${t}"]`);await a.waitForTimeout(250);const L=await layout(a);ok(!L.length,`bố cục quản trị (tab ${t})`,L)}
   await a.click('h1');await a.keyboard.press('/');ok(await a.evaluate(()=>document.activeElement.id==='qs'),'phím / mở ô tìm nhanh');
   await a.keyboard.type('VC4000');await a.waitForSelector('#qsL:not(.hide) [role=option]');const n0=await a.locator('#qsL [role=option]').count();await a.keyboard.press('ArrowDown');
   ok(n0>=2&&await a.getAttribute('#qs','aria-activedescendant')==='qso1'&&await a.getAttribute('#qs','aria-expanded')==='true','gõ mã đơn: hiện danh sách, mũi tên xuống chọn kết quả kế tiếp');
   await a.fill('#qs','VC400005');await a.waitForTimeout(150);await a.keyboard.press('Enter');
   ok(await until(a,()=>!document.getElementById('pOrd').classList.contains('hide')&&document.getElementById('oq').value==='VC400005'&&/VC400005/.test(document.getElementById('pOrd').innerText)),'Enter mở tab Đơn hàng đúng đơn');
   await a.click('h1');await a.keyboard.press('/');await a.keyboard.type('nguyen van a');await a.waitForSelector('#qsL:not(.hide) [role=option]');if(SH)await a.locator('header').screenshot({path:SH+'/62-tim-nhanh.png'});
   {const j=await a.evaluate(()=>[...document.querySelectorAll('#qsL [role=option]')].findIndex(li=>/Khách/.test(li.innerText)));for(let i=0;i<j;i++)await a.keyboard.press('ArrowDown');await a.keyboard.press('Enter')}ok(await until(a,ph=>!document.getElementById('pCus').classList.contains('hide')&&document.getElementById('cu_'+ph)?.classList.contains('hl'),A),'tìm tên khách không dấu, bấm kết quả mở đúng dòng khách');
   await a.click('h1');await a.keyboard.press('/');await a.keyboard.type('450.27');await a.waitForSelector('#qsL:not(.hide) [role=option]');await a.keyboard.press('Enter');
   ok(await until(a,()=>!document.getElementById('pDrv').classList.contains('hide')&&document.getElementById('dr_D10')?.classList.contains('hl')),'tìm theo biển số: mở đúng dòng tài xế');
   await a.click('h1');await a.keyboard.press('/');await a.keyboard.type('Minh');await a.keyboard.press('Escape');ok(await a.evaluate(()=>document.getElementById('qs').value===''&&document.getElementById('qsL').classList.contains('hide')),'Esc xoá ô tìm và đóng danh sách');
   await a.click('[data-tab="drv"]');ok(await see(a.locator('#delCard'),/Yêu cầu xoá tài khoản \(1\)[\s\S]*Minh/),'quản trị thấy yêu cầu xoá tài khoản tài xế');
   await a.evaluate(()=>VC.saveOrders([]));await a.click('[data-tab="dash"]');await a.click('[data-tab="drv"]');await a.click('[data-ddel="D1"]');
   const dd=await a.evaluate(()=>{const x=VC.drivers().find(z=>z.id==='D1'),L=JSON.parse(localStorage.getItem('vc_audit')||'[]');return {n:x.n,ph:x.ph,plate:x.plate,lock:x.lock,req:x.delReq,aud:L.some(y=>JSON.stringify(y).includes('Xoá tài khoản tài xế'))}});
   ok(dd.n==='Tài xế đã xoá'&&!dd.ph&&!dd.plate&&dd.lock&&!dd.req&&dd.aud,'quản trị xoá tài khoản tài xế: ẩn tên, SĐT, biển số, khoá, ghi nhật ký',dd);
   await d.close();await a.close();await ctx.close()}
  // Bố cục trang theo dõi đơn và bản tiếng Anh (chữ dài hơn dễ bị cắt)
  {const ctx=await nc(phone),c=await page(ctx,'index.html');await c.evaluate(seed);await c.evaluate(()=>localStorage.setItem(VC.K.set,JSON.stringify({...VC.settings(),lang:'en'})));await c.reload();await c.waitForTimeout(1200);
   ok(await c.evaluate(()=>!!document.querySelector('script[src*="en-c"]')&&/Delivery/.test(document.body.innerText)),'English: app khách tải thêm từ điển riêng en-c.js');
   for(const v of ['vBook','vOrders','vMe']){await c.evaluate(v=>show(v),v);await c.waitForTimeout(300);const L=await layout(c);ok(!L.length,`bố cục app khách bằng tiếng Anh (${v})`,L)}
   const t=await page(ctx,'track.html');const L=await layout(t);ok(!L.length,'bố cục trang theo dõi đơn',L);await ctx.close()}
  }
  if(RUN(17)){
  console.log('17. Lõi gọn (vc-ops.js), thời hạn lưu trữ, tài xế mất mạng, phiên bản mới, cài app, phím Tab trong hộp thoại, bố cục tiếng Anh và chế độ tối');
  const {layout}=require('./layout.js'),A='0909123456';
  {const ctx=await nc(phone),c=await page(ctx,'index.html');await c.evaluate(seed);await c.reload();await c.waitForTimeout(800);
   ok(await c.evaluate(()=>!VC.drvTax&&!VC.userDelete&&!document.querySelector('script[src*="vc-ops"]')),'app khách không tải phần dành cho tài xế, quản trị (vc-ops.js)');
   // NVC lưu gì về bạn: thời hạn lấy theo cấu hình
   await c.evaluate(()=>{show('vMe');pg(pgSettings)});await c.click('[data-p="mydata"]');
   ok(await see(c.locator('#mdL'),/24 tháng không dùng app[\s\S]*5 năm, sau đó chỉ còn quận\/thành phố[\s\S]*6 tháng sau khi đơn xong/),'trang "NVC lưu gì về bạn" ghi thời hạn lưu từng loại dữ liệu theo cấu hình');
   {const L=await layout(c);ok(!L.length,'bố cục trang NVC lưu gì về bạn',L)}if(SH)await c.screenshot({path:SH+'/65-nvc-luu-gi.png'});
   // Cài app: trình duyệt báo có thể cài → hiện nút, bấm thì hỏi cài
   await c.evaluate(()=>{const e=new Event('beforeinstallprompt');e.prompt=()=>{window.__ask=1};e.userChoice=Promise.resolve({outcome:'accepted'});dispatchEvent(e);pg(pgSettings)});
   await c.waitForSelector('#instB');await c.click('#instB');ok(await until(c,()=>window.__ask===1&&!document.getElementById('instB')),'nút Cài app lên màn hình chính: mở hộp cài của trình duyệt, cài xong thì ẩn nút');
   // Phiên bản mới: hiện thanh, bấm Tải lại thì báo service worker chuyển sang bản mới
   await c.evaluate(()=>VC.pwa.upd({postMessage:m=>{window.__sw=m}}));await c.waitForSelector('#pwaUpd');if(SH)await c.screenshot({path:SH+'/66-ban-moi.png'});
   await c.locator('#pwaUpd button',{hasText:'Tải lại'}).click();ok(await c.evaluate(()=>window.__sw&&window.__sw.t==='skip'&&!document.getElementById('pwaUpd')),'có bản mới: thanh "Có phiên bản mới", bấm Tải lại thì chuyển bản');
   const sw=await c.evaluate(()=>fetch('sw.js').then(r=>r.text()));ok(!/install[\s\S]{0,200}skipWaiting\(\);\s*\}\);/.test(sw)&&/e\.data\.t === 'skip'/.test(sw)&&/vc-ops\.js/.test(sw)&&/vc-pwa\.js/.test(sw),'sw.js: bản mới chờ người dùng bấm Tải lại, lưu sẵn vc-ops.js và vc-pwa.js');
   // Phím Tab trong hộp thoại: không ra ngoài, Esc đóng và trả focus về nút đã mở
   await c.evaluate(()=>{closeSheet();show('vMe')});await c.waitForTimeout(200);const lo=c.locator('[data-act="logout"]');await lo.focus();await c.keyboard.press('Enter');await c.waitForSelector('#sheet:not(.hide)');
   let inside=true;for(let i=0;i<7;i++){await c.keyboard.press('Tab');inside=inside&&await c.evaluate(()=>document.getElementById('sheet').contains(document.activeElement))}
   for(let i=0;i<7;i++){await c.keyboard.press('Shift+Tab');inside=inside&&await c.evaluate(()=>document.getElementById('sheet').contains(document.activeElement))}
   ok(inside,'app khách: Tab và Shift+Tab chỉ đi trong hộp thoại đang mở');
   await c.keyboard.press('Escape');ok(await c.evaluate(()=>document.getElementById('sheet').classList.contains('hide')&&document.activeElement?.dataset?.act==='logout'),'Esc đóng hộp thoại, focus quay về nút đã mở');
   await ctx.close()}
  {const ctx=await nc(phone),a=await ctx.newPage();await a.setViewportSize({width:1280,height:900});a.on('pageerror',e=>ERR.push('admin.html: '+e.message));
   await a.goto(U+'admin.html');await a.waitForSelector('#pw');await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForSelector('#tabs:not(.hide)');
   ok(await a.evaluate(()=>typeof VC.drvTax==='function'&&typeof VC.retSweep==='function'),'trang quản trị nạp sẵn vc-ops.js');
   // Thời hạn lưu trữ: đơn xong 7 tháng còn ảnh, tin nhắn; đơn 6 năm; khách 25 tháng không dùng (chưa nhắc / đã nhắc 31 ngày / còn tiền ví)
   const rt=await a.evaluate(()=>{const now=Date.now(),M=30.44*864e5,mk=(id,uid,t,x)=>({id,t,uid,sn:'Khách '+id,sp:uid,from:'12 Lê Lợi, Quận 1',to:'5 Trần Phú, Quận 5',drops:['5 Trần Phú, Quận 5'],rcv:[{n:'Trần B',p:'0912345678'}],what:'Tài liệu',vid:'bike',veh:'Xe máy',km:5,total:40000,sub:40000,lines:[['Cước',40000]],pay:'Tiền mặt',s:4,ts:[0,1,2,3,4].map(k=>t+k*6e5),...x});
     const U={'0901111111':{ph:'0901111111',n:'Khách A',t:now-25*M,pays:{wallet:0}},'0902222222':{ph:'0902222222',n:'Khách B',t:now-26*M,retWarn:now-31*864e5,pays:{wallet:0}},'0903333333':{ph:'0903333333',n:'Khách C',t:now-26*M,retWarn:now-40*864e5,pays:{wallet:50000}},'0904444444':{ph:'0904444444',n:'Khách D',t:now-3*M,pays:{wallet:0}}};
     localStorage.vc_users=JSON.stringify(U);
     VC.saveOrders([mk('VC980001','0904444444',now-7*M,{pics:['data:x'],chat:[{by:'c',x:'Gọi tôi'}]}),mk('VC980002','0904444444',now-6*365*864e5,{}),mk('VC980003','0904444444',now-864e5,{pics:['data:y']}),
       mk('VC980004','0904444444',now-8*M,{pics:['data:z'],claim:{st:'Chờ duyệt',t:now-864e5,kind:'Hàng bị hư hỏng',val:1}})]);
     const P=VC.retPlan(now),R=VC.retSweep(now),O=VC.orders(),o=id=>O.find(x=>x.id===id),U2=VC.users(),L=JSON.parse(localStorage.getItem('vc_audit')||'[]');
     return {P:{media:P.media,old:P.old,warn:P.warn,gone:P.gone,keep:P.keep},R,o1:[o('VC980001').pics.length,o('VC980001').chat.length,!!o('VC980001').medT,o('VC980001').total],
       o2:[o('VC980002').from,o('VC980002').rcv[0].n,o('VC980002').uid,o('VC980002').total],o3:o('VC980003').pics.length,o4:o('VC980004').pics.length,
       A:U2['0901111111']&&U2['0901111111'].retWarn>0&&/sắp được xoá/.test(U2['0901111111'].inbox[0].ti),B:!U2['0902222222'],C:!!U2['0903333333'],D:!!U2['0904444444']&&!U2['0904444444'].retWarn,
       aud:L.some(x=>/Dọn dữ liệu theo thời hạn/.test(JSON.stringify(x))),again:VC.retSweep(now)}});
   ok(rt.P.media.join()==='VC980001'&&rt.P.old.join()==='VC980002'&&rt.P.warn.join()==='0901111111'&&rt.P.gone.join()==='0902222222'&&rt.P.keep.join()==='0903333333','thời hạn lưu trữ: chọn đúng đơn cần xoá ảnh, đơn cũ cần ẩn, khách cần nhắc, khách cần ẩn (khách còn tiền ví thì giữ)',rt.P);
   ok(rt.o1.join()==='0,0,true,40000'&&rt.o2.join()==='Quận 1,(đã ẩn),old,40000'&&rt.o3===1&&rt.o4===1,'dọn: xoá ảnh, tin nhắn đơn quá 6 tháng (giữ đơn mới và đơn đang khiếu nại); đơn quá 5 năm chỉ còn quận và số tiền',rt);
   ok(rt.A&&rt.B&&rt.C&&rt.D&&rt.aud&&!(rt.again.media+rt.again.old+rt.again.warn+rt.again.gone),'khách lâu không dùng: nhắc trước vào hộp thư, quá hạn thì ẩn thông tin; ghi nhật ký; chạy lại không dọn trùng',rt);
   await a.click('[data-tab="bak"]');ok(await see(a.locator('#keepCard, #pBak'),/Thời hạn lưu trữ dữ liệu[\s\S]*Dọn ngay/),'tab Sao lưu có thẻ Thời hạn lưu trữ, nút Dọn ngay');
   if(SH)await a.locator('#retGo').locator('xpath=..').screenshot({path:SH+'/67-thoi-han-luu-tru.png'});
   await a.click('#retGo');ok(await see(a.locator('.toast'),/Không có gì cần dọn/),'Dọn ngay khi không còn gì: báo không có gì cần dọn');
   // Tài xế mất mạng: thao tác vẫn lưu, đánh dấu chờ gửi; có mạng lại thì gửi
   const d=await ctx.newPage();d.on('pageerror',e=>ERR.push('driver.html: '+e.message));await d.goto(U+'driver.html');await d.waitForSelector('#ph');
   await d.evaluate(()=>{const now=Date.now();VC.saveOrders([{id:'VC990001',t:now-6e4,uid:'0904444444',sn:'Khách D',sp:'0904444444',from:'Chợ Bến Thành, Quận 1',to:'Landmark 81, Bình Thạnh',drops:['Landmark 81, Bình Thạnh'],rcv:[{n:'Trần B',p:'0912345678'}],otp:['1234'],what:'Tài liệu',vid:'bike',veh:'Xe máy',km:5,total:40000,sub:40000,lines:[['Cước',40000]],pay:'Ví NVC',manual:true,s:1,ts:[now-6e4,now-3e4],dId:'D1',drv:['Minh','59-X1 234.56','0901000001','D1']}])});
   ok(await d.evaluate(()=>typeof VC.drvTax==='function'&&!!VC.pwa),'app tài xế nạp sẵn vc-ops.js và vc-pwa.js');
   for(let i=0;i<3&&!(await d.locator('#demoOtp').count());i++){await d.fill('#ph','0901000001');await d.click('#go');await d.waitForTimeout(500)}await d.fill('#otp',await d.textContent('#demoOtp'));await d.waitForSelector('nav [data-t="run"]');
   await d.click('nav [data-t="run"]');await d.waitForSelector('#tr_VC990001 [data-step]');
   await ctx.setOffline(true);ok(await see(d.locator('#pwaNet'),/Đang mất mạng/),'mất mạng: thanh báo trên cùng');
   await d.click('#tr_VC990001 [data-step]');
   const pd=await d.evaluate(()=>{const o=VC.orders().find(x=>x.id==='VC990001');return {s:VC.stage(o),pend:(o.pend||[]).length}});
   ok(pd.s===2&&pd.pend===1&&await d.locator('[data-pend="VC990001"]').count()===1,'mất mạng vẫn bấm Đã lấy hàng được: lưu trên máy, hiện ⏳ Chờ gửi',pd);if(SH)await d.screenshot({path:SH+'/68-tai-xe-mat-mang.png'});
   await ctx.setOffline(false);ok(await until(d,()=>{const o=VC.orders().find(x=>x.id==='VC990001');return !o.pend&&o.sent&&o.sent.length===1&&!document.getElementById('pwaNet')}),'có mạng lại: tự gửi thao tác đang chờ, ẩn thanh mất mạng');
   ok(await see(d.locator('.toast'),/đã gửi 1 thao tác/),'báo số thao tác đã gửi');
   // Tài xế: Tab trong hộp thoại, Esc trả focus
   await d.click('nav [data-t="me"]');const da=d.locator('#delAsk');await da.focus();await d.keyboard.press('Enter');await d.waitForSelector('#sheet:not(.hide)');
   let ins=true;for(let i=0;i<6;i++){await d.keyboard.press('Tab');ins=ins&&await d.evaluate(()=>document.getElementById('sheet').contains(document.activeElement))}
   await d.keyboard.press('Escape');ok(ins&&await d.evaluate(()=>document.getElementById('sheet').classList.contains('hide')&&document.activeElement?.id==='delAsk'),'app tài xế: Tab chỉ đi trong hộp thoại, Esc đóng và trả focus');
   await d.close();await a.close();await ctx.close()}
  // Bố cục app tài xế và quản trị bằng tiếng Anh, chế độ tối
  {const ctx=await nc({...phone,colorScheme:'dark'});await ctx.addInitScript(()=>{try{localStorage.setItem('vc_set',JSON.stringify({...JSON.parse(localStorage.getItem('vc_set')||'{}'),lang:'en'}))}catch(e){}});
   const d=await ctx.newPage();d.on('pageerror',e=>ERR.push('driver.html: '+e.message));await d.goto(U+'driver.html?lang=en');await d.waitForSelector('#ph');
   for(let i=0;i<3&&!(await d.locator('#demoOtp').count());i++){await d.fill('#ph','0901000001');await d.click('#go');await d.waitForTimeout(500)}await d.fill('#otp',await d.textContent('#demoOtp'));await d.waitForSelector('nav [data-t="me"]');
   ok(await d.evaluate(()=>document.documentElement.lang==='en'),'app tài xế đang ở tiếng Anh');
   for(const t of ['run','earn','me']){await d.click(`nav [data-t="${t}"]`);await d.waitForTimeout(400);const L=await layout(d);ok(!L.length,`bố cục app tài xế tiếng Anh, chế độ tối (tab ${t})`,L)}
   const a=await ctx.newPage();await a.setViewportSize({width:1280,height:900});a.on('pageerror',e=>ERR.push('admin.html: '+e.message));
   await a.goto(U+'admin.html?lang=en');await a.waitForSelector('#pw');await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForSelector('#tabs:not(.hide)');
   ok(await a.evaluate(()=>document.documentElement.lang==='en'),'trang quản trị đang ở tiếng Anh');
   for(const t of ['dash','ord','drv','cus','rep','bak']){await a.click(`[data-tab="${t}"]`);await a.waitForTimeout(400);const L=await layout(a);ok(!L.length,`bố cục quản trị tiếng Anh, chế độ tối (tab ${t})`,L)}
   await a.setViewportSize({width:390,height:844});for(const t of ['dash','ord']){await a.click(`[data-tab="${t}"]`);await a.waitForTimeout(400);const L=await layout(a);ok(!L.length,`bố cục quản trị trên điện thoại, tiếng Anh (tab ${t})`,L)}
   await ctx.close()}
  }
  await Promise.all(PEND);
  await b.close();
  ok(ERR.length===0,'không có lỗi JavaScript trên trang',ERR);
  console.log(`\n${pass} đạt, ${fail} lỗi`);process.exit(fail?1:0)})().catch(e=>{console.error(e);process.exit(1)});
