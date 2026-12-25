// Mục 8. Giấy tờ tài xế, an toàn, doanh nghiệp, giờ vắng, giới thiệu, dung lượng
// Chạy qua tests/e2e.js (ONLY=8 để chạy riêng mục này).
module.exports=async({b,nc,page,phone,ok,see,until,shot,seed,T,U,SH,ERR})=>{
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
   await d.locator('#docs').evaluate(e=>e.scrollIntoView({block:'center'}));await shot(d,'19-giay-to');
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
   const n0=await a.evaluate(()=>VC.ordersAll().length);await a.click('#arGo');await a.waitForTimeout(400);
   const ar=await a.evaluate(()=>({n:VC.ordersAll().length,A:VC.archive(),has:VC.ordersAll().some(o=>o.id==='VC300001')}));
   ok(ar.n===n0-1&&!ar.has&&ar.A.n===1&&ar.A.v>0,'gom đơn cũ hơn 12 tháng thành số tổng',{n0,n:ar.n,A:{n:ar.A.n,v:ar.A.v}});
   ok(/Đã gom từ trước: 1 đơn xong/.test(await a.locator('#pBak').innerText()),'trang Sao lưu hiện số đã gom');await shot(a,'24-dung-luong');
   await a.click('[data-tab="price"]');await a.waitForTimeout(1000);const pf=T(await a.locator('#form').innerText());
   ok(/Giảm giá giờ vắng/.test(pf)&&/Giới thiệu bạn bè/.test(pf),'Bảng giá có giảm giá giờ vắng và thưởng giới thiệu');
   await a.fill('[data-p="gioVang.khung"]','14-17');await a.fill('[data-p="gioiThieu.thuong"]','50000');await a.click('#saveBtn');await a.waitForTimeout(400);
   const J=JSON.parse(await a.inputValue('#json'));ok(J.gioVang.khung==='14-17'&&J.gioiThieu.thuong===50000&&J.gioVang.phanTram===10,'sửa Bảng giá lưu giờ vắng và thưởng giới thiệu',{g:J.gioVang,r:J.gioiThieu});
   await ctx.close()}

};
