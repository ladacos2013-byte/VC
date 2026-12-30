// Mục 23. Xác thực khuôn mặt tài xế, tài khoản tài xế (nợ, hạn mức, trả nợ, rút tiền), xe dùng chung.
// Mục này bật lại xác thực và khoá vì nợ (các mục khác tắt qua tests/gates-off.js). Chạy riêng: ONLY=23.
module.exports=async({nc,page,phone,ok,see,until,T,U,ERR})=>{
  console.log('23. Xác thực tài xế và tài khoản tài xế');
  const A='0909123456',now=Date.now();
  // Đơn mẫu xong của tài xế D1 (Minh): pay tiền mặt hoặc Ví NVC, h giờ trước
  const d0=new Date(now).setHours(0,0,0,0),mkO=(id,h,total,pay)=>{let t=now-h*3600e3;if(h<24&&t<d0+3e5)t=d0+(now-d0)*(1-h/24); // đơn "hôm nay" luôn nằm trong ngày (chạy lúc vừa qua nửa đêm)
    return {id,t,uid:A,sn:'Nguyễn Văn A',sp:A,rn:'Trần B',rp:'0912345678',from:'Chợ Bến Thành, Quận 1',to:'Landmark 81',drops:['Landmark 81'],vid:'bike',veh:'Xe máy',km:5,lines:[['Cước',total]],sub:total,total,disc:0,pay,what:'Tài liệu',s:4,ts:[t,t+6e4,t+12e4,t+18e4,t+24e4],dId:'D1',drv:['Minh','59-X1 234.56','0901000001','D1'],otp:['1111']}};
  const login=async(d,ph)=>{await d.fill('#ph',ph);await d.click('#go');await d.waitForTimeout(300);await d.fill('#otp',await d.textContent('#demoOtp'));await d.waitForTimeout(1200)};
  const pic=async(p,kind)=>Buffer.from(await p.evaluate(k=>{const c=document.createElement('canvas');c.width=c.height=240;const g=c.getContext('2d');
    if(k==='dark'){g.fillStyle='#050505';g.fillRect(0,0,240,240)}else{const gr=g.createLinearGradient(0,0,240,240);gr.addColorStop(0,'#f1c8a5');gr.addColorStop(1,'#5a3b2a');g.fillStyle=gr;g.fillRect(0,0,240,240);g.fillStyle='#222';g.beginPath();g.arc(85,100,12,0,7);g.arc(155,100,12,0,7);g.fill()}
    return c.toDataURL('image/png').split(',')[1]},kind),'base64');
  // Chụp như tài xế: bấm "Chụp ảnh khuôn mặt" rồi chọn ảnh trong hộp chọn tệp (thẻ có thể được vẽ lại trong lúc đang chọn)
  const snap=async(d,kind)=>{const buf=await pic(d,kind);await d.waitForSelector('#fvGo:not([disabled])',{timeout:8000});
    const [fc]=await Promise.all([d.waitForEvent('filechooser',{timeout:8000}),d.click('#fvGo')]);await fc.setFiles({name:'mat.png',mimeType:'image/png',buffer:buf});await d.waitForTimeout(900)};

  // ===== Xác thực khuôn mặt =====
  {const ctx=await nc({...phone,__gates:1}),d=await page(ctx,'driver.html');
   // Xe 2 lái (đứng tên công ty): chụp theo đơn
   await d.evaluate(()=>{localStorage.vc_settings=JSON.stringify({sim:false});localStorage.vc_orders='[]';const D=VC.drivers(),x=D.find(y=>y.id==='D1');x.own0=x.own;x.own={loai:'cty',ten:'Công ty Vận tải A'};VC.saveDrivers(D)});await d.reload();await login(d,'0901000001');
ok(await d.evaluate(()=>!VC.faceSolo(VC.drivers().find(x=>x.id==='D1'))),'xe đứng tên công ty (xe 2 lái): chụp theo đơn như cũ');
   ok(await d.evaluate(()=>{const x=VC.drivers().find(y=>y.id==='D1');return !VC.faceSolo({...x,own:{loai:'ho'}})&&VC.faceSolo({...x,own:{loai:'canhan'}})&&VC.faceSolo({...x,own:undefined})}),'xe hộ kinh doanh cũng là xe 2 lái; xe cá nhân là xe 1 lái');
   ok(await see(d.locator('#main'),/Xác thực khuôn mặt/)&&await d.locator('[data-take]').count()===0,'mở app nhận đơn: phải chụp ảnh khuôn mặt trước, chưa thấy đơn');
   const P=await d.evaluate(()=>{const a=VC.facePts('D1','2026-12-21'),b=VC.facePts('D1','2026-12-21'),c=VC.facePts('D2','2026-12-21');return {a,same:a.join()===b.join(),diff:a.join()!==c.join()}});
   ok(P.a.length===8&&P.a[0]===1&&P.a.slice(1).every((x,i,r)=>x>=2&&x<=30&&(i===0||x>r[i-1]))&&P.same&&P.diff,'mốc chụp mỗi ngày: đơn đầu tiên + 7 đơn ngẫu nhiên (2–30), riêng từng tài xế',P);
   await snap(d,'dark');
   ok(await see(d.locator('#fvCard'),/Ảnh quá tối\. Còn 2 lần thử/),'ảnh tối: báo lỗi, còn 2 lần thử, kèm mẹo chụp',T(await d.locator('#fvCard').innerText()).slice(0,160));
   {const buf=await pic(d,'dark'),[fc]=await Promise.all([d.waitForEvent('filechooser'),d.click('#fvGo')]);await d.evaluate(()=>app()); // trang vẽ lại thẻ trong lúc tài xế đang chụp
    await fc.setFiles({name:'mat.png',mimeType:'image/png',buffer:buf});
    ok(await until(d,()=>{const x=VC.drivers().find(y=>y.id==='D1');return x.fv&&x.fv.fails===2}),'trang vẽ lại trong lúc đang chụp: ảnh vẫn được nhận và kiểm tra')}
   await snap(d,'ok');
   ok(await until(d,()=>!document.getElementById('fvCard'))&&await d.evaluate(()=>!VC.faceNeed(VC.drivers().find(x=>x.id==='D1'))),'ảnh đạt: hết yêu cầu, nhận đơn bình thường');
   ok(await d.evaluate(()=>{const L=VC.drivers().find(x=>x.id==='D1').fvLog;return L.length===3&&L[0].ok&&!L[1].ok&&!L[2].ok&&!!L[0].pic}),'lưu ảnh từng lần chụp để NVC đối chiếu');
   // Xong đơn đầu tiên trong ngày → chụp lại
   await d.evaluate(o=>{localStorage.vc_orders=JSON.stringify([o])},mkO('VC800001',0.5,40000,'Ví NVC'));await d.evaluate(()=>app());
   ok(await see(d.locator('#fvCard'),/Bạn vừa xong đơn thứ 1 hôm nay/),'xong đơn đầu tiên trong ngày: yêu cầu chụp lại');
   await d.evaluate(()=>{for(const o of VC.drivers())if(o.id==='D1')o.on=true});
   ok(await d.evaluate(()=>{document.querySelector('nav [data-t="new"]').click();return true})&&await d.locator('[data-take]').count()===0,'chưa chụp thì không nhận được đơn mới');
   // Mỗi lần chụp chờ máy đếm xong lần sai đó (số lần sai tăng lên) rồi mới chụp tiếp, khỏi gửi ảnh khi lần trước chưa xử lý xong
   for(let i=0;i<3;i++){const f0=await d.evaluate(()=>{const x=VC.drivers().find(y=>y.id==='D1');return (x.fv&&x.fv.fails)||0});await snap(d,'dark');
     await until(d,f0=>{const x=VC.drivers().find(y=>y.id==='D1');return x.fvLock||((x.fv&&x.fv.fails)||0)>f0},f0,8000)}
   await until(d,()=>{const x=VC.drivers().find(y=>y.id==='D1');return x.fvLock&&x.fvLock.pic},null,8000);
   const lk=await d.evaluate(()=>{const x=VC.drivers().find(y=>y.id==='D1');return {lock:x.fvLock&&x.fvLock.st,on:x.on,pic:!!(x.fvLock&&x.fvLock.pic)}});
   ok(lk.lock==='Chờ duyệt'&&!lk.on&&lk.pic&&await see(d.locator('#main'),/Tạm dừng nhận đơn/),'sai 3 lần: tạm dừng nhận đơn, gửi ảnh cho NVC duyệt',lk);
   const a=await ctx.newPage();await a.setViewportSize({width:1280,height:900});a.on('pageerror',e=>ERR.push('admin.html: '+e.message));a.on('dialog',x=>x.accept(x.defaultValue()));
   await a.goto(U+'admin.html');await a.waitForSelector('#pw');await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForSelector('#tabs:not(.hide)');
   await a.click('[data-tab="drv"]');ok(await see(a.locator('#fvAdm'),/Chờ duyệt \(1\)/)&&await a.locator('#fvAdm img').count()>=2,'quản trị thấy tài xế chờ duyệt kèm ảnh không đạt và ảnh đạt gần nhất');
   await a.click('[data-fvok="D1"]');ok(await until(a,()=>!VC.drivers().find(x=>x.id==='D1').fvLock),'quản trị bấm Đúng người: mở khoá');
   ok(await a.evaluate(()=>VC.auditLog().some(x=>/khuôn mặt/.test(x.k||x.a||JSON.stringify(x)))),'ghi nhật ký quản trị');
   // Tài xế báo sự cố tiền → quản trị xác nhận thay
   await a.evaluate(o=>{const L=VC.orders();L.push({...o,cashAsk:Date.now()-6e4,cashRep:{t:Date.now(),why:'Khách trả thiếu 20.000 đ',st:'Chờ xử lý'}});VC.saveOrders(L)},mkO('VC800009',0.3,90000,'Tiền mặt'));
   await a.click('[data-tab="dash"]').catch(()=>{});await a.click('[data-tab="drv"]');
   ok(await see(a.locator('#cashAdm'),/Khách trả thiếu 20\.000/),'quản trị thấy chuyến tài xế báo sự cố tiền');
   await a.click('[data-cashadm="VC800009"]');ok(await until(a,()=>(VC.orders().find(x=>x.id==='VC800009').cashOk||{}).by==='NVC'),'quản trị xác nhận thay tài xế: tài xế nhận chuyến tiếp được');await a.waitForTimeout(800);await a.click('[data-tab="drv"]');await a.waitForSelector('#dn');
   // Xe chỉ một tài xế lái: chụp 2 lần mỗi ngày, lúc bắt đầu ca (bật nhận đơn) và lúc kết thúc ca (tắt nhận đơn)
   await d.evaluate(()=>{const D=VC.drivers(),x=D.find(y=>y.id==='D1');if(x.own0)x.own=x.own0;else delete x.own;delete x.own0;delete x.fv;x.on=true;VC.saveDrivers(D);localStorage.vc_orders='[]'});await d.reload();await d.waitForTimeout(800);
   ok(await d.evaluate(()=>VC.faceSolo(VC.drivers().find(x=>x.id==='D1'))),'xe cá nhân (xe 1 lái): chụp 2 lần mỗi ngày');
   ok(await see(d.locator('#fvCard'),/Bắt đầu ca/)&&await d.locator('[data-take]').count()===0,'bật nhận đơn lần đầu trong ngày: chụp ảnh bắt đầu ca, chưa thấy đơn');
   await snap(d,'ok');ok(await until(d,()=>!document.getElementById('fvCard')),'chụp đạt: nhận đơn bình thường');
   await d.evaluate(o=>{localStorage.vc_orders=JSON.stringify([o])},mkO('VC800101',0.2,40000,'Ví NVC'));await d.evaluate(()=>app());await d.waitForTimeout(300);
   ok(await d.locator('#fvCard').count()===0,'xong đơn: không bắt chụp theo đơn nữa');
   await d.evaluate(()=>{const s=document.getElementById('onSw');s.checked=false;s.dispatchEvent(new Event('change'))});await d.waitForTimeout(400);
   ok(await see(d.locator('#fvCard'),/Kết thúc ca/)&&await d.evaluate(()=>VC.drivers().find(x=>x.id==='D1').on),'bấm tắt nhận đơn: phải chụp ảnh kết thúc ca trước');
   ok(await d.locator('[data-take]').count()===0,'đang chờ chụp kết thúc ca: không nhận thêm đơn');
   await d.click('#fvBack');ok(await until(d,()=>!document.getElementById('fvCard')&&VC.drivers().find(x=>x.id==='D1').on),'bấm "Chưa tắt": nhận đơn tiếp');
   await d.evaluate(()=>{const s=document.getElementById('onSw');s.checked=false;s.dispatchEvent(new Event('change'))});await see(d.locator('#fvCard'),/Kết thúc ca/);await snap(d,'ok');await until(d,()=>!VC.drivers().find(x=>x.id==='D1').on);
   {const r=await d.evaluate(()=>{const x=VC.drivers().find(y=>y.id==='D1');return {on:x.on,L:x.fvLog.slice(0,2).map(l=>l.why)}});
    ok(!r.on&&r.L[0]==='Kết thúc ca (tắt nhận đơn)'&&r.L[1]==='Bắt đầu ca (bật nhận đơn)','chụp đạt: tắt nhận đơn; nhật ký ảnh ghi bắt đầu ca và kết thúc ca',r)}
   await d.evaluate(()=>{const s=document.getElementById('onSw');s.checked=true;s.dispatchEvent(new Event('change'))});await d.waitForTimeout(400);
   ok(await d.evaluate(()=>VC.drivers().find(x=>x.id==='D1').on)&&await d.locator('#fvCard').count()===0,'bật lại trong ngày: không phải chụp bắt đầu ca lần nữa');
   // Đăng xuất khi đang nhận đơn: cũng phải chụp ảnh kết thúc ca
   await d.click('[data-t="me"]');await d.click('#out');await d.waitForTimeout(400);
   ok(await see(d.locator('#fvCard'),/Kết thúc ca.*đăng xuất/)&&await d.evaluate(()=>!!localStorage.vc_driver_session),'bấm Đăng xuất khi đang nhận đơn: phải chụp ảnh kết thúc ca, chưa đăng xuất');
   await snap(d,'ok');
   ok(await until(d,()=>!localStorage.vc_driver_session&&!VC.drivers().find(x=>x.id==='D1').on&&VC.drivers().find(x=>x.id==='D1').fvLog[0].why==='Kết thúc ca (tắt nhận đơn)'),'chụp đạt: tắt nhận đơn rồi đăng xuất');
   await d.evaluate(()=>{const D=VC.drivers(),x=D.find(y=>y.id==='D1');x.on=false;VC.saveDrivers(D);localStorage.vc_orders='[]'});
   // Quên kết thúc ca: đang nhận đơn, app không mở quá 2 giờ → tự tắt, ghi lại cho NVC
   {const r=await d.evaluate(()=>{const D=VC.drivers(),x=D.find(y=>y.id==='D1');x.on=true;VC.saveDrivers(D);localStorage.vc_fv_seen_D1=String(Date.now()-3*36e5);
     const m=VC.faceAlive('D1'),y=VC.drivers().find(z=>z.id==='D1');return {m:!!m,on:y.on,miss:(y.fvMiss||[]).length,again:!!VC.faceAlive('D1')}});
    ok(r.m&&!r.on&&r.miss===1&&!r.again,'xe 1 lái quên kết thúc ca, 2 giờ không mở app: tự tắt nhận đơn, ghi "quên kết thúc ca"',r)}
   ok(await d.evaluate(()=>/chưa chụp ảnh kết thúc ca/.test(VC.faceCard(VC.drivers().find(x=>x.id==='D1'),{why:'in'},''))),'lần mở app sau: thẻ chụp ảnh báo tài xế đã quên kết thúc ca');
   // Quản trị: ca làm, đối chiếu ảnh với ảnh chân dung, giờ nhận đơn, cách chụp riêng
   await a.evaluate(()=>{const D=VC.drivers(),x=D.find(y=>y.id==='D1');x.regPic={av:x.fvLog.find(f=>f.ok).pic};const y0=new Date(Date.now()-864e5).setHours(7,0,0,0);x.onLog=[[y0,y0+11*36e5]];VC.saveDrivers(D)});
   await a.click('[data-tab="dash"]').catch(()=>{});await a.click('[data-tab="drv"]');
   ok(await see(a.locator('#fvCa'),/Quên kết thúc ca/)&&await a.locator('#fvCa img[alt^="Ảnh chân dung"]').count()>0,'quản trị thấy ảnh ca đặt cạnh ảnh chân dung, danh sách quên kết thúc ca');
   ok(await see(a.locator('#fvCa'),/11,0 g ⚠️/),'giờ nhận đơn quá 10 giờ một ngày: tô đỏ cảnh báo',T(await a.locator('#fvCa table').innerText()).slice(0,200));
   {const [dl]=await Promise.all([a.waitForEvent('download'),a.click('[data-fvcsv]')]);ok(/gio-lam-tai-xe-.*\.csv$/.test(dl.suggestedFilename()),'tải bảng giờ làm CSV',dl.suggestedFilename())}
   await a.click('[data-fvai]');ok(await until(a,()=>VC.drivers().find(y=>y.id==='D1').fvLog.some(x=>x.sim!=null),null,40000),'máy chấm điểm giống nhau (face-api) chạy trên trình duyệt, ghi điểm vào ảnh');
   ok(await see(a.locator('#fvCa'),/Ảnh chân dung không rõ mặt|Không thấy mặt|Giống|Khác/),'hiện nhãn điểm cạnh ảnh');
   await a.evaluate(()=>{const D=VC.drivers(),x=D.find(y=>y.id==='D1').fvLog.find(e=>e.sim!=null);x.sim=0.72;VC.saveDrivers(D)});await a.click('[data-tab="dash"]').catch(()=>{});await a.click('[data-tab="drv"]');
   ok(await until(a,()=>/1 ảnh ca khác ảnh chân dung cần xem/.test((document.querySelector('#fvWarn')||{}).textContent||'')),'máy chấm thấy ảnh khác: báo ngay đầu tab Tài xế');
   await a.click('[data-tab="dash"]');ok(await until(a,()=>/Việc cần làm hôm nay[\s\S]*1 ảnh ca khác ảnh chân dung cần xem/.test((document.querySelector('#todoCard')||{}).textContent||''),null,15000),'Tổng quan: thẻ "Việc cần làm hôm nay" gom ảnh cần xem');
   await a.click('#todoCard [data-todo="drv"]');ok(await until(a,()=>document.querySelector('[data-tab="drv"]').classList.contains('on')),'bấm một việc: tới đúng tab');
   await a.locator('[data-fvc="D1"][data-fvv="no"]').first().click();
   ok(await until(a,()=>{const x=VC.drivers().find(y=>y.id==='D1');return x.fvLock&&x.fvLock.st==='Chờ duyệt'&&/đối chiếu/.test(x.fvLock.why)&&x.fvLog.some(f=>f.chk==='no')}),'bấm "Không phải người này": tạm dừng nhận đơn, ảnh vào mục Chờ duyệt');
   await a.locator('[data-fvc="D1"][data-fvv="ok"]').first().click();ok(await until(a,()=>VC.drivers().find(y=>y.id==='D1').fvLog.some(f=>f.chk==='ok')),'bấm "Đúng người": ảnh đã đối chiếu, không hiện lại');
   await a.selectOption('[data-fvmode="D1"]','don');ok(await until(a,()=>{const x=VC.drivers().find(y=>y.id==='D1');return x.fvMode==='don'&&!VC.faceSolo(x)}),'quản trị đổi riêng tài xế xe cá nhân sang chụp theo đơn');
   ok(await until(a,()=>{const x=VC.drivers().find(y=>y.id==='D1');return x.avS&&x.avS!==x.regPic.av}),'quản trị mở tab Tài xế: tự tạo ảnh chân dung nhỏ để khách thấy');
   await a.fill('#fvPkD','d2');await a.selectOption('#fvPkM','ca');await a.click('[data-fvpk]');
   ok(await until(a,()=>VC.drivers().find(y=>y.id==='D2').fvMode==='ca'),'đổi cách chụp cho tài xế bất kỳ (kể cả người không có trong bảng giờ làm)');
   {const tk=await a.evaluate(o=>{const D=VC.drivers(),x=D.find(y=>y.id==='D1');x.on=true;const t=new Date().setHours(20,0,0,0);x.onLog=[[new Date().setHours(9,30,0,0),0]];VC.saveDrivers(D);
      const r9=VC.restTick('D1',t-1.2*36e5),again=VC.restTick('D1',t-1.1*36e5),r10=VC.restTick('D1',t);
      const L=VC.orders();L.push({...o,manual:true,s:1,drv:['Minh',x.plate,x.ph,'D1'],dId:'D1',kind:'ride'});VC.saveOrders(L);return {r9,again,r10,link:VC.trackLink(L[L.length-1],0)}},mkO('VC800201',0.2,40000,'Ví NVC'));
    ok(/9 giờ/.test(tk.r9)&&!tk.again&&/quá 10 giờ/.test(tk.r10),'nhận đơn 9 giờ: nhắc nghỉ một lần; quá 10 giờ: nhắc dừng',tk);
    const tp=await ctx.newPage();await tp.goto(tk.link.startsWith('http')?tk.link:U+tk.link);
    ok(await tp.locator('img[alt^="Ảnh tài xế"]').count().then(async n=>n>0||(await tp.waitForTimeout(1500),await tp.locator('img[alt^="Ảnh tài xế"]').count())>0),'khách theo dõi chuyến: thấy ảnh tài xế để nhận đúng người');
    await a.evaluate(()=>{const D=VC.drivers();D.find(y=>y.id==='D1').avOff=true;VC.saveDrivers(D)});await tp.reload();await tp.waitForTimeout(800);
    ok(await tp.locator('img[alt^="Ảnh tài xế"]').count()===0,'tài xế tắt "hiện ảnh cho khách": khách không thấy ảnh nữa');await tp.close();
    await a.evaluate(()=>{const D=VC.drivers();delete D.find(y=>y.id==='D1').avOff;VC.saveDrivers(D)})}
   await a.evaluate(()=>{const D=VC.drivers(),x=D.find(y=>y.id==='D1');delete x.fvMode;delete D.find(y=>y.id==='D2').fvMode;VC.saveOrders(VC.orders().filter(o=>o.id!=='VC800201'));delete x.fvLock;delete x.fvMiss;x.on=false;VC.saveDrivers(D)});await a.click('[data-tab="dash"]').catch(()=>{});await a.click('[data-tab="drv"]');await a.waitForSelector('#dn');
   // Xe dùng chung: cá nhân 1 tài xế, hộ/công ty tối đa 2
   const add=async(n,ph,pl,own)=>{await a.fill('#dn',n);await a.fill('#dp',ph);await a.fill('#dpl',pl);await a.selectOption('#dow',own);await a.click('#dadd');await a.waitForTimeout(300);return T(await a.locator('#de').innerText().catch(()=>''))};
   {const e1=await add('Tú','0901999001','59-X1 234.56','canhan');ok(/chỉ 1 tài xế/.test(e1),'xe cá nhân kinh doanh đã có tài xế: không thêm người thứ hai',e1)}
   await a.fill('#de','').catch(()=>{});
   await add('Hà','0901999002','51K-999.99','cty');await add('Lâm','0901999003','51K-999.99','cty');
   ok(/tối đa 2 tài xế/.test(await add('Phong','0901999004','51K-999.99','cty')),'xe công ty: tối đa 2 tài xế');
   ok(await a.evaluate(()=>VC.drivers().filter(x=>VC.plateK(x.plate)==='51K99999').length===2),'đã có 2 tài xế dùng chung xe công ty');
   await ctx.close()}

  // ===== Tài khoản tài xế =====
  {const ctx=await nc({...phone,__gates:1}),d=await page(ctx,'driver.html');
   const go=async L=>{await d.evaluate(L=>{localStorage.vc_settings=JSON.stringify({sim:false});localStorage.vc_orders=JSON.stringify(L);const D=VC.drivers();const x=D.find(y=>y.id==='D1');x.settle=[];x.on=true;VC.saveDrivers(D)},L);await d.reload();await d.waitForTimeout(1200)};
   await go([mkO('VC810001',1,300000,'Tiền mặt')]);await login(d,'0901000001');
   await d.evaluate(()=>{const k='vc_fv_D1_'+VC.dKey(Date.now());sessionStorage.setItem(k,'1');const D=VC.drivers(),x=D.find(y=>y.id==='D1');x.fv={day:VC.dKey(Date.now()),ok:[1],fails:0};VC.saveDrivers(D)});await d.evaluate(()=>app());
   const s1=await d.evaluate(()=>VC.debtState(VC.drivers().find(x=>x.id==='D1')));
   ok(s1.bal===60000&&!s1.lock&&await d.locator('#debtCard').count()===0,'chuyến tiền mặt 300.000 đ: nợ NVC 60.000 đ hoa hồng, dưới hạn mức nên vẫn nhận đơn',s1);
   await d.evaluate(o=>{const L=JSON.parse(localStorage.vc_orders);L.push(o);localStorage.vc_orders=JSON.stringify(L)},mkO('VC810002',0.5,100000,'Ví NVC'));
   ok((await d.evaluate(()=>VC.debtState(VC.drivers().find(x=>x.id==='D1')).bal))===-20000,'chuyến trả qua app tự trừ vào nợ: 60.000 − 80.000 = số dư 20.000 đ');
   await d.evaluate(o=>{const L=JSON.parse(localStorage.vc_orders);L.push(o);localStorage.vc_orders=JSON.stringify(L)},mkO('VC810003',0.2,1500000,'Tiền mặt'));await d.evaluate(()=>app());
   ok(await see(d.locator('#debtCard'),/vượt hạn mức 200\.000/)&&await d.locator('#debtCard img[alt*="QR"]').count()===1,'nợ 280.000 đ vượt hạn mức 200.000 đ: tạm dừng nhận đơn, hiện mã QR chuyển khoản');
   await d.click('#debtCard [data-pay]');{const h=await d.locator('#shBody').innerText();ok(/Chuyển khoản vào tài khoản công ty/.test(h)&&!/tiền mặt|văn phòng|Cách 1/i.test(h),'trả nợ: chỉ có chuyển khoản, không còn tiền mặt tại văn phòng',h);ok(await d.evaluate(()=>{const b=document.querySelector('#shBody .box').getBoundingClientRect();return [...document.querySelectorAll('#shBody .row span')].every(x=>x.getBoundingClientRect().right<=b.right)}),'tên ngân hàng, chủ tài khoản không tràn khung');if(process.env.SHOTS)await d.screenshot({path:process.env.SHOTS+'/23-tra-no.png'})}await d.click('#payDone');await d.waitForTimeout(400);
   ok(await see(d.locator('#debtCard'),/Đang chờ NVC xác nhận 280\.000/),'tài xế báo đã chuyển: vẫn khoá tới khi NVC xác nhận');
   const sid=await d.evaluate(()=>VC.drivers().find(x=>x.id==='D1').settle[0].id);
   await d.evaluate(sid=>VC.setSettle('D1',sid,x=>{x.st='Đã xác nhận'}),sid);await d.evaluate(()=>app());
   ok(await until(d,()=>!document.getElementById('debtCard')),'NVC xác nhận đã nhận tiền: nhận đơn lại');
   // Sang ngày mới còn nợ hôm trước → khoá
   await go([mkO('VC820001',30,200000,'Tiền mặt')]);
   const s2=await d.evaluate(()=>VC.debtState(VC.drivers().find(x=>x.id==='D1')));
   ok(s2.stale&&s2.lock&&s2.old===40000&&await see(d.locator('#debtCard'),/từ hôm trước/),'sang ngày mới còn nợ 40.000 đ hôm trước: tạm dừng nhận đơn',s2);
   // Số dư dương → rút về ngân hàng
   await go([mkO('VC830001',2,500000,'Ví NVC')]);
   await d.click('nav [data-t="earn"]');ok(await see(d.locator('#main'),/Số dư tài khoản/)&&await d.locator('[data-wd]').count()===1,'chuyến trả qua app: số dư 400.000 đ, có nút Rút về ngân hàng');
   await d.click('[data-wd]');await d.fill('#wdB','Vietcombank');await d.fill('#wdN','12');await d.click('#wdGo');
   ok(/số tài khoản/i.test(T(await d.locator('#wdE').innerText())),'số tài khoản sai: báo lỗi');
   await d.fill('#wdN','0123456789');await d.fill('#wdA','500000');await d.click('#wdGo');ok(/có thể rút là 400\.000/.test(T(await d.locator('#wdE').innerText())),'không rút quá số dư');
   await d.fill('#wdA','300000');await d.click('#wdGo');await d.waitForTimeout(400);
   const w=await d.evaluate(()=>{const x=VC.drivers().find(y=>y.id==='D1');return {s:x.settle[0],S:VC.debtState(x),bank:x.bank}});
   ok(w.s.st==='Chờ duyệt rút'&&w.s.a===-300000&&w.S.avail===100000&&w.bank.chuTk==='MINH','gửi yêu cầu rút 300.000 đ: chờ NVC duyệt, còn rút được 100.000 đ',w);
   ok(await d.evaluate(()=>VC.wdReview('D1',VC.drivers().find(x=>x.id==='D1').settle[0].id,true))&&(await d.evaluate(()=>VC.ledger('D1').bal))===-100000,'NVC duyệt: trừ vào số dư còn 100.000 đ');
   // Hai tài xế cùng xe: mỗi lúc một người nhận đơn
   await d.evaluate(()=>{const D=VC.drivers();D.find(x=>x.id==='D1').own={loai:'ho'};D.push({id:'D90',n:'Tú',ph:'0901999009',plate:'59-X1 234.56',veh:'bike',on:false,lock:false,own:{loai:'ho'}});VC.saveDrivers(D);localStorage.removeItem(VC.K.dsess)});
   await d.reload();await d.waitForTimeout(800);await login(d,'0901999009');
   await d.evaluate(()=>{document.getElementById('onSw').checked=true;document.getElementById('onSw').dispatchEvent(new Event('change'))});await d.waitForTimeout(300);
   ok(/đang được tài xế Minh dùng/.test(T(await d.locator('.toast').innerText().catch(()=>'')))&&!(await d.evaluate(()=>VC.drivers().find(x=>x.id==='D90').on)),'xe hộ kinh doanh 2 tài xế: Minh đang nhận đơn thì Tú chưa bật được');
   await ctx.close()}
};
