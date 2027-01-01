// Mục 30. App khách: phút tài xế tới theo người rảnh gần nhất, gợi ý lưu địa chỉ hay đặt. App tài xế: gợi ý mục tiêu tuần, nhắc trước giờ đông quen,
// bản đồ khu sắp đông, CSV thu nhập theo tháng. Quản trị: thẻ sức khoẻ có lần nvc-update gần nhất, dung lượng theo bảng.
// Chạy qua tests/e2e.js (ONLY=30 để chạy riêng mục này).
module.exports=async({nc,page,phone,ok,until,see,T,U})=>{
  console.log('30. Tài xế gần, khu quen, sức khoẻ máy chủ');
  const ctx=await nc({...phone,acceptDownloads:true});
  // App khách
  const c=await page(ctx,'index.html');
  await c.evaluate(()=>{const ph='0909123456',U=JSON.parse(localStorage.vc_users||'{}');U[ph]={ph,n:'Khách',t:Date.now(),ref:'VC1',saved:[],pays:{wallet:0,links:[],cards:[],def:'Tiền mặt',tx:[]},vouchers:[],inbox:[],chat:[]};localStorage.vc_users=JSON.stringify(U);
    localStorage.setItem(VC.K.sess,JSON.stringify(ph));const L=VC.orders();for(let i=0;i<3;i++)L.push({id:'SV'+i,t:Date.now()-(i+1)*864e5,uid:ph,sn:'Khách',sp:ph,from:'12 Lý Tự Trọng, Quận 1',to:'Landmark 81, Bình Thạnh',drops:['Landmark 81, Bình Thạnh'],vid:'bike',s:4,ts:[0,1,2,3,4],lines:[],total:30000});
    VC.saveOrders(L);const D=VC.drivers();D.forEach(d=>{d.on=false});const b=D.find(d=>d.veh==='bike');b.on=true;b.idleP={p:[10.776,106.700],t:Date.now()};VC.saveDrivers(D)});
  await c.reload();await c.waitForTimeout(1200);
  await c.fill('#from','Chợ Bến Thành, Quận 1');await c.fill('#to','Thảo Điền, Thủ Đức');await c.locator('#to').blur();await c.waitForTimeout(400);
  const ct=async id=>{await c.click('#veh .v[data-id="'+id+'"]');return c.locator('#howD').innerText()};await c.click('#go');await c.click('#howB');const xm=await ct('bike'),t2=await ct('t2');
  ok(/Tối đa 30 kg.*tài xế gần nhất đến ~\d+ phút/.test(xm),'chi tiết xe máy: sức chở, phút tới theo tài xế rảnh gần nhất',xm);
  ok(/tài xế đến ~\d+ phút/.test(t2)&&!/gần nhất/.test(t2),'loại xe không có ai rảnh: ghi phút như bảng giá',t2);
  await c.click('#veh .v[data-id="bike"]');await c.click('#howB');
  // Đặt 3 lần cùng địa chỉ: không hỏi lưu (bỏ từ bản 2.61.1)
  await c.waitForTimeout(300);ok(!/Lưu là|Lưu lại để lần sau/.test(await c.locator('#vBook').innerText()),'đặt 3 lần cùng một địa chỉ: không hỏi lưu thành Nhà / Công ty');
  await c.close();
  // App tài xế
  const d=await page(ctx,'driver.html');
  await d.fill('#ph','0901000001');await d.click('#go');await d.waitForTimeout(300);await d.fill('#otp',await d.textContent('#demoOtp'));await d.waitForTimeout(1200);
  const id=await d.evaluate(()=>VC.drivers().find(x=>x.ph==='0901000001').id);
  // 4 tuần qua: mỗi tuần một ít chuyến, giờ quen 18h ở Quận 3
  await d.evaluate(id=>{const L=VC.ordersAll(),n=Date.now(),w0=VC.weekOf(n);let k=0;for(let w=1;w<=4;w++)for(let i=0;i<3;i++){const t=new Date(w0-w*7*864e5+(i+1)*864e5);t.setHours(18,10,0,0);
      L.unshift({id:'GW'+(k++),t:+t,ts:[+t,+t+6e4,+t+12e4,+t+18e4,+t+24e4],s:4,dId:id,drv:['A','51K','0901000001',id],from:'5 Võ Văn Tần, Quận 3',to:'x',drops:['x'],vid:'bike',km:4,total:100000,sub:100000,lines:[['Cước',100000]],pay:'Tiền mặt',uid:'0909000001',gp:[[10.777,106.69],[10.78,106.70]]})}VC.saveOrders(L)},id);
  {const s=await d.evaluate(id=>VC.dw.goalSug({id}),id);ok(s&&s.n===4&&s.avg>0&&s.g%1e5===0&&s.g>=s.avg,'gợi ý mục tiêu tuần: trung bình 4 tuần qua cộng 5%, làm tròn 100.000 đ',s);}
  {const u=await d.evaluate(id=>VC.dw.usual({id}),id);ok(u&&u.h===18&&u.a==='Quận 3'&&u.n>=8,'giờ đông quen của tài xế: 18h ở Quận 3',u);
   const r=await d.evaluate(id=>{const t=new Date();t.setHours(17,50,0,0);const a=VC.dw.remind({id},+t),t2=new Date(t);t2.setHours(17,30);return [a,VC.dw.remind({id},+t2)]},id);
   ok(r[0]&&r[0].h===18&&r[0].a==='Quận 3'&&!r[1],'nhắc trong 15 phút trước giờ quen, ngoài khoảng đó không nhắc',r)}
  // Nhắc vào chuông
  await d.evaluate(id=>{const o=VC.dw.remind;VC.dw.remind=()=>({k:'x1',h:18,a:'Quận 3'});dwatch();VC.dw.remind=o},id);
  ok(await d.evaluate(id=>JSON.parse(localStorage.getItem('vc_drv_inbox_'+id)||'[]').some(x=>/^⏰ 15 phút nữa tới giờ đông đơn ở Quận 3/.test(x.ti)),id),'nhắc giờ đông vào chuông thông báo');
  // Bản đồ khu sắp đông ở tab Đơn mới
  ok(await d.evaluate(()=>{const n=Date.now(),h=new Date(n+36e5).getHours(),L=[];for(let i=1;i<=4;i++){const t=new Date(n-i*864e5);t.setHours(h,5,0,0);L.push({id:'SM'+i,t:+t,from:'1 Lê Lợi, Quận 1',gp:[[10.775,106.70],[10.8,106.7]]})}
    const A=VC.dw.soon(n,L),w=document.createElement('div');w.innerHTML=VC.dw.mapCard({id:'x'},L);return A.length===1&&A[0].n===4&&A[0].a==='Quận 1'&&!!w.querySelector('#soonMap svg.map')&&/1\. Quận 1 \(4 đơn\)/.test(w.textContent)}),'bản đồ nhỏ khu sắp đông: gom đơn 14 ngày qua cùng giờ, có bản đồ, danh sách khu');
  // CSV thu nhập theo tháng
  await d.click('[data-t="earn"]');await d.waitForSelector('#myCsvM');
  {const [dl]=await Promise.all([d.waitForEvent('download'),d.click('#myCsvM')]),t=require('fs').readFileSync(await dl.path(),'utf8');
   ok(dl.suggestedFilename()===`thu-nhap-thang-${id}.csv`&&/^\ufeffTháng,Số chuyến,Km,Thu nhập \(đ\),Tiền bo \(đ\)\r\n\d\d\/\d{4},\d+,/.test(t),'tab Thu nhập: tải CSV thu nhập theo tháng',t.slice(0,120))}
  // Gợi ý mục tiêu trong hộp đổi mục tiêu
  await d.click('[data-t="new"]');await d.evaluate(()=>{const b=document.querySelector('[data-goal]');b&&b.click()});
  ok(await see(d.locator('#goalSug'),/Gợi ý theo 4 tuần qua \(trung bình .+ đ\/tuần\): .+ đ/),'hộp đổi mục tiêu: có gợi ý mục tiêu tuần');
  await d.click('#goalSug [data-gw]');ok(await d.evaluate(id=>VC.drivers().find(x=>x.id===id).goalW===VC.dw.goalSug({id}).g,id),'bấm gợi ý: đặt mục tiêu tuần');
  await d.evaluate(()=>VC.saveOrders(VC.ordersAll().filter(o=>!/^GW\d+$/.test(o.id))));
  // Thẻ sức khoẻ: dòng cập nhật app, dung lượng theo bảng
  await d.close();
  const a=await page(ctx,'admin.html');
  ok(await a.evaluate(()=>{const n=Date.now(),R=VC.sec&&VC.sec.hlRows?VC.sec.hlRows({upd:n-2*864e5,tb:[{k:'orders',n:1200,b:3.5e6},{k:'log',n:40,b:9e3},{k:'med',n:3,b:2e5}],t:n},{},[]):[],u=R.find(r=>/nvc-update/.test(r[1])),b=R.find(r=>r[1]==='Dung lượng theo bảng'),R2=VC.sec.hlRows({upd:n-36e5,t:n},{},[]).find(r=>/nvc-update/.test(r[1]));
    return u&&u[0]==='bad'&&/quá 1 ngày không cập nhật/.test(u[2])&&/nvc-update/.test(u[3])&&b&&/^đơn 3,5 MB \(1\.200\) · nhật ký quản trị 9 KB \(40\) · ảnh 200 KB \(3\)$/.test(b[2])&&R2[0]==='ok'}),'thẻ sức khoẻ: quá 1 ngày không nvc-update thì đỏ, kèm cách sửa; dung lượng theo bảng');
  await ctx.close();
};
