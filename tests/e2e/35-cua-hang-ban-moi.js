// Mục 35. Tổng quan cửa hàng, nhắc số từng không nhận hàng, nhắc xem biển số, trang Có gì mới.
// Chạy qua tests/e2e.js (ONLY=35 để chạy riêng mục này).
module.exports=async({nc,page,phone,ok,until,see,T,SH})=>{
  console.log('35. Tổng quan cửa hàng, đối chiếu biển số, Có gì mới');
  const ctx=await nc(phone),c=await page(ctx,'index.html'),ph='0909123456';
  await c.evaluate(ph=>{const Z=JSON.parse(localStorage.vc_users||'{}');Z[ph]={ph,n:'Shop Hoa',t:Date.now(),ref:'VC1',saved:[],pays:{wallet:0,links:[],cards:[],def:'Tiền mặt',tx:[]},vouchers:[],inbox:[],chat:[]};localStorage.vc_users=JSON.stringify(Z);localStorage.setItem(VC.K.sess,JSON.stringify(ph));
    const n=Date.now(),D=864e5,f=(id,d,to,rn,rp,x)=>({uid:ph,sn:'Shop',sp:ph,vid:'bike',veh:'Xe máy',km:5,lines:[],pay:'Tiền mặt',manual:true,dId:'D1',drv:['Minh','59-X1 234.56','0901000001','D1'],s:4,ts:[0,1,2,3,4].map(k=>n-d*D+k),what:'Hoa',from:'Chợ Bến Thành, Quận 1',id,t:n-d*D,to,drops:[to],rcv:[{n:rn,p:rp}],total:50000,sub:50000,chat:[],...x}),ret={ret:{t:n,why:'Người nhận từ chối nhận',fee:0}};
    VC.saveOrders([f('SH1',1,'1 A, Quận 7','Khó Tính','0912000001',{...ret,cod:900000}),f('SH2',2,'1 A, Quận 7','Khó Tính','0912000001',ret),f('SH3',3,'2 B, Quận 7','Lan','0912000002',{cod:200000}),f('SH4',4,'3 C, Thủ Đức','Hoa','0912000003',{}),f('SH5',60,'3 C, Thủ Đức','Cũ','0912000004',{}),
      f('SH6',0,'4 D, Quận 3','Mai','0912000005',{s:1}),f('KHAC',1,'1 A, Quận 7','Khó Tính','0912000005',{uid:'0909999999',...ret})])},ph);
  await c.reload();await until(c,()=>!!(window.VC&&VC.shop&&VC.moi&&VC.kh));
  await c.evaluate(()=>show('vMe'));await c.click('[data-act="shop"]');await c.waitForSelector('#shK');let t=T(await c.locator('#shK').innerText());
  ok(/50%/.test(t)&&/2 \/ 4 điểm giao/.test(t)&&/1 đơn đang chạy/.test(t)&&/250\.000/.test(t),'30 ngày: 2/4 điểm giao thành công, 5 đơn, 1 đơn đang chạy',t);ok(/Thu hộ đã nhận 200\.000/.test(t),'thu hộ không tính đơn bị hoàn',t);
  t=T(await c.locator('#shA').innerText());ok(/Quận 7 33% 1 \/ 3/.test(t)&&/Thủ Đức 100%/.test(t),'tỉ lệ theo khu',t);
  t=T(await c.locator('#shR').innerText());ok(/Khó Tính.*2 \/ 2 lần/.test(t)&&!/Mai/.test(t),'người nhận hay từ chối, không lẫn đơn của khách khác',t);
  if(SH)await c.screenshot({path:SH+'/35-cua-hang.png',fullPage:true});
  await c.click('[data-shd="90"]');ok(/3 \/ 5 điểm giao/.test(T(await c.locator('#shK').innerText())),'chọn 90 ngày: tính thêm đơn cũ');
  await c.evaluate(()=>show('vMe'));ok(/Mới/.test(await c.locator('[data-moi="k"] summary .pill').innerText()),'Có gì mới: có nhãn Mới');await c.click('[data-moi="k"] summary');
  ok(await until(c,()=>!document.querySelector('[data-moi="k"] .pill'))&&await c.evaluate(()=>VC.moi.L[0].v===VC.VERSION&&VC.moi.L.every(x=>x.k&&x.d&&x.a)),'mở xem thì hết nhãn; bản đang chạy đã có dòng Có gì mới');
  await c.evaluate(()=>show('vBook'));const nh=()=>c.evaluate(()=>['from','to'].map(i=>getComputedStyle([...document.querySelectorAll('label[for='+i+'] span')].find(s=>s.offsetWidth)).animationName).join());ok(await nh()==='nhay,nhay','chữ Lấy hàng tại, Giao đến nhấp nháy');await c.emulateMedia({reducedMotion:'reduce'});ok(await nh()==='nhay2,nhay2','máy bật giảm chuyển động (Xiaomi): chữ vẫn đổi màu');{const M=await c.evaluate(async()=>{const s=[...document.querySelectorAll('label[for=from] span')].find(s=>s.offsetWidth),a=s.getAnimations()[0],R=[];a.pause();for(const t of [100,1000]){a.currentTime=t;const x=getComputedStyle(s);R.push(x.color,x.opacity)}a.play();return R});ok(M[0]!==M[2]&&M[1]==='1'&&M[3]==='1','hai màu khác nhau, không mờ chớp',M)};await c.emulateMedia({reducedMotion:null});await c.fill('#rp0','0912000001');ok(await see(c.locator('.shW'),/đã 2 lần không nhận hàng/,2000),'nhập số từng không nhận 2 lần: nhắc gọi trước');await c.fill('#rp0','0912000002');ok(await until(c,()=>!document.querySelector('.shW')),'số khác: hết nhắc');
  await c.evaluate(()=>track('SH6'));ok(await see(c.locator('#plChk'),/59-X1 234\.56.*đưa hàng/s,2000),'tài xế đang tới: nhắc xem đúng biển số');await c.evaluate(()=>track('SH3'));ok(await until(c,()=>!document.getElementById('plChk')),'đơn xong: không nhắc nữa');
  await ctx.close()};
