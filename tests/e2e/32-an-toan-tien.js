// Mục 32. SOS có tin soạn sẵn kèm vị trí, tính năng tạm tắt, nhắc nợ sắp chạm hạn mức, đo khoảng cách lúc bấm đã giao, đối chiếu sao kê.
// Chạy qua tests/e2e.js (ONLY=32 để chạy riêng mục này).
module.exports=async({nc,page,phone,ok,until,see,T,U})=>{
  console.log('32. SOS kèm vị trí, tắt tính năng, đối chiếu sao kê');
  const ctx=await nc({...phone,geolocation:{latitude:10.80012,longitude:106.70034},permissions:['geolocation']}),ph='0909123456';
  const c=await page(ctx,'index.html');
  await c.evaluate(ph=>{const Z=JSON.parse(localStorage.vc_users||'{}');Z[ph]={ph,n:'Khách',t:Date.now(),ref:'VC1',saved:[],pays:{wallet:0,links:[],cards:[],def:'Tiền mặt',tx:[]},vouchers:[],inbox:[],chat:[],trust:[{n:'Mẹ',ph:'0911222333'}]};localStorage.vc_users=JSON.stringify(Z);localStorage.setItem(VC.K.sess,JSON.stringify(ph));
    const n=Date.now(),L=VC.orders();L.unshift({id:'SOS1',t:n-9e5,uid:ph,sn:'Khách',sp:ph,kind:'ride',pax:1,rn:'Khách',rp:ph,from:'Chợ Bến Thành, Quận 1',to:'Landmark 81, Bình Thạnh',drops:['Landmark 81, Bình Thạnh'],vid:'c4',veh:'Ô tô 4 chỗ',km:6,manual:true,dId:'D1',drv:['Minh','59-X1 234.56','0901000001','D1'],s:2,ts:[n-9e5,n-8e5,n-3e5],lines:[['Cước',90000]],total:90000,sub:90000,pay:'Tiền mặt',otp:['1234'],chat:[]});VC.saveOrders(L)},ph);
  await c.reload();await c.waitForTimeout(1200);await c.evaluate(()=>track('SOS1'));await c.waitForTimeout(600);
  await c.click('#sosBtn');await c.click('#cfY');
  ok(await see(c.locator('#sosPos'),/Đã gửi vị trí của bạn cho NVC/,4000),'bấm SOS: lấy vị trí, thêm vào tin nhắn',await c.locator('#sosPos').innerText().catch(()=>''));
  {const h=decodeURIComponent(await c.getAttribute('[data-sosms]','href'));ok(/^sms:0911222333\?body=KHẨN CẤP/.test(h)&&/biển số 59-X1 234\.56/.test(h)&&/maps\?q=10\.80012,106\.70034/.test(h)&&/track\.html/.test(h),'tin cho người thân có biển số, vị trí, link theo dõi',h)}
  ok(await c.locator('a[href="tel:113"]').count()>0&&await c.evaluate(()=>{const s=VC.orders().find(o=>o.id==='SOS1').sos;return s.length===1&&s[0].st==='Mới'&&s[0].p[0]===10.80012}),'NVC nhận SOS kèm vị trí; có nút gọi 113');
  await c.click('#sosX');await c.waitForTimeout(400);
  // Tính năng chủ đang tắt
  await c.evaluate(()=>{for(const o of VC.orders())if(VC.rideOpen(o))VC.updOrder(o.id,x=>{x.s=4});orders=VC.orders();show('vBook');window.TT={ride:1,later:1};VC.srv=new Proxy(VC.srv||{},{get:(o,k)=>k==='tat'?window.TT:o[k]});dispatchEvent(new Event('vc-maint'))});
  await c.click('#svc [data-svc="ride"]');ok(await until(c,()=>/Đặt xe đi lại, dài ngày đang tạm ngưng/.test(document.body.innerText))&&!await c.evaluate(()=>document.querySelector('#svc [data-svc="ride"]').classList.contains('on')),'tính năng đang tắt: nút mờ, bấm thì báo tạm ngưng');
  await c.evaluate(()=>{window.TT={};dispatchEvent(new Event('vc-maint'))});await c.click('#svc [data-svc="ride"]');ok(await c.evaluate(()=>document.querySelector('#svc [data-svc="ride"]').classList.contains('on')&&!document.querySelector('[data-tat]')),'bật lại thì dùng được ngay');
  await c.close();
  // Tài xế: nhắc nợ sắp chạm hạn mức; bấm đã giao thì lưu khoảng cách
  const d=await page(ctx,'driver.html');
  await d.fill('#ph','0901000001');await d.click('#go');await d.waitForTimeout(300);await d.fill('#otp',await d.textContent('#demoOtp'));await d.waitForTimeout(1200);
  await d.evaluate(()=>{const D={id:'D1',ph:'0901000001',settle:[]},S={bal:170000,lim:200000,wait:0,lock:false},o=VC.debtState;VC.EX.taiKhoan.hanMuc=200000;VC.debtState=()=>S;window.N1=VC.home.near(D);S.bal=100000;window.N2=VC.home.near(D);S.bal=170000;S.wait=100000;window.N3=VC.home.near(D);VC.debtState=o;VC.EX.taiKhoan.hanMuc=0});
  ok(await d.evaluate(()=>/170\.000/.test(N1)&&/200\.000/.test(N1)&&N2===''&&N3===''),'nợ từ 80% hạn mức: nhắc trả trước; đã báo chuyển thì thôi nhắc',await d.evaluate(()=>N1));
  await d.evaluate(()=>{const n=Date.now(),L=VC.orders(),b={t:n-9e5,uid:'0909123456',sn:'K',sp:'0909123456',from:'a',to:'b',drops:['b'],rcv:[{n:'B',p:'0912000000'}],vid:'bike',veh:'Xe máy',km:3,manual:true,dId:'D1',drv:['Minh','59','0901000001','D1'],s:3,ts:[n-9e5,n-8e5,n-7e5,n-6e5],lines:[],total:30000,pay:'Tiền mặt',otp:['1'],gp:[[10.77,106.69],[10.84,106.70034]]};L.unshift({...b,id:'FA1',gk:1},{...b,id:'FA2',gk:0});VC.saveOrders(L);stepOrder('FA1');stepOrder('FA2')});
  ok(await until(d,()=>{const f=(VC.ordersAll().find(o=>o.id==='FA1')||{}).farD;return f>4&&f<5}),'bấm đã giao: lưu số km tới điểm giao',await d.evaluate(()=>VC.ordersAll().find(o=>o.id==='FA1').farD));
  ok(await d.evaluate(()=>VC.ordersAll().find(o=>o.id==='FA2').farD===undefined),'địa chỉ chưa rõ toạ độ: không đo, tránh báo nhầm');
  await d.close();await ctx.close();
  // Quản trị: đối chiếu sao kê
  const x2=await nc({viewport:{width:1280,height:900}}),a=await page(x2,'admin.html');a.on('dialog',z=>z.accept());
  await a.waitForTimeout(600);await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForTimeout(2000);
  const X=await a.evaluate(()=>{const D=VC.drivers(),P=D.slice(0,5),n=Date.now(),S=(i,id,v)=>{P[i].settle=[{id,t:n-36e5,a:v,how:'Chuyển khoản',st:'Chờ xác nhận',note:'x'}]};P.forEach(d=>d.settle=[]);S(0,'S1',150000);S(1,'S2',200000);S(2,'S3',99000);S(3,'S4',77000);VC.saveDrivers(D);show('drv');return P.map(d=>[d.id,d.ph,d.n])});
  const dt=new Date().toLocaleDateString('en-GB'),row=(v,s)=>`${dt},,"${v}","${s}"`,csv='\ufeffNGAN HANG ABC\nNgày,Ghi nợ,Ghi có,Nội dung\n'+[row('150.000',`TX ${X[0][0]} ${X[0][1]} FT123`),row('180,000.00',`CK TX${X[1][0]}${X[1][1]}`),row('99.000','NGUYEN VAN A <b>chuyen tien</b>'),row('55.000',`TX ${X[4][0]} ${X[4][1]}`),`${dt},"30.000",,"Phi dich vu"`].join('\n');
  const up=()=>a.setInputFiles('#skF',{name:'sao-ke.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});await a.waitForSelector('#skF',{state:'attached'});await up();await a.waitForSelector('#skRes');const r=T(await a.locator('#skRes').innerText());
  ok(/4 khoản tiền vào/.test(r)&&/Khớp 1 khoản/.test(r)&&/Số tiền khác nhau/.test(r)&&/nội dung không có mã tài xế/.test(r)&&/Không thấy trong sao kê này/.test(r)&&/tài xế chưa báo \(1\)/.test(r),'đối chiếu sao kê: khớp, lệch tiền, thiếu mã, không thấy, chưa báo',r);
  ok(await a.locator('#skRes b b').count()===0,'nội dung sao kê hiện dạng chữ, không chạy mã HTML');
  await a.click('#skAll');ok(await until(a,()=>VC.drivers()[0].settle[0].st==='Đã xác nhận'&&VC.drivers()[0].settle[0].ck&&VC.drivers()[1].settle[0].st==='Chờ xác nhận'),'xác nhận khoản khớp một lần, khoản lệch giữ nguyên');
  await a.click('[data-skadd]');ok(await until(a,()=>{const s=VC.drivers()[4].settle;return s.length===1&&s[0].a===55000&&s[0].st==='Đã xác nhận'}),'tiền đã vào mà tài xế chưa báo: ghi nhận được');
  await up();await a.waitForTimeout(400);const r2=T(await a.locator('#skRes').innerText());ok(/2 khoản đã xác nhận từ lần trước/.test(r2)&&!/Khớp/.test(r2)&&!/chưa báo \(/.test(r2),'nhập lại cùng file: không tính hai lần',r2);
  await a.setInputFiles('#skF',{name:'a.csv',mimeType:'text/csv',buffer:Buffer.from('a,b\n1,2')});ok(await see(a.locator('#pDrv [role=alert]'),/Không thấy cột số tiền/,2000),'file sai dạng: báo rõ cần file nào');
  await x2.close()};
