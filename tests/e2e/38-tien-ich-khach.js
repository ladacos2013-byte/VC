// Mục 38. App khách: danh bạ, mẫu hàng, ghi chú cũ, xe theo kích thước, đổi điểm giao, đổi người nhận, chia tiền, loại thông báo.
// Chạy qua tests/e2e.js (ONLY=38 để chạy riêng mục này).
module.exports=async({nc,page,phone,ok,until,see,T,SH})=>{
  console.log('38. Danh bạ, mẫu hàng, đổi điểm giao, chia tiền');
  const ctx=await nc(phone),c=await page(ctx,'index.html'),ph='0909123456',w=()=>c.evaluate(ph=>VC.users()[ph].pays.wallet,ph),od=id=>c.evaluate(i=>VC.orders().find(o=>o.id===i),id);
  await c.evaluate(ph=>{const Z=JSON.parse(localStorage.vc_users||'{}');Z[ph]={ph,n:'Hoa',t:Date.now(),ref:'VC1',saved:[],pays:{wallet:500000,links:[],cards:[],def:'Tiền mặt',tx:[]},vouchers:[],inbox:[],chat:[]};localStorage.vc_users=JSON.stringify(Z);localStorage.setItem(VC.K.sess,JSON.stringify(ph));
    const n=Date.now(),f=(id,x)=>({uid:ph,sn:'Hoa',sp:ph,vid:'bike',veh:'Xe máy',km:5,lines:[['Cước',30000]],pay:'Ví NVC',manual:true,dId:'D1',drv:['Minh','59-X1 234.56','0901000001','D1'],s:1,ts:[n,n],what:'Bánh kem',from:'Chợ Bến Thành, Quận 1',id,t:n,to:'99 Hẻm Xanh',drops:['99 Hẻm Xanh'],rcv:[{n:'Lan',p:'0912000001',note:'Cổng sau'}],otp:['1234'],total:30000,sub:30000,chat:[],...x});
    VC.saveOrders([f('VC9001',{}),f('VC9002',{}),f('VC9003',{s:4,ts:[n,n,n,n,n-2*36e5],t:n-864e5}),f('VC9004',{s:4,ts:[n,n,n,n,n-9*36e5],t:n-2*864e5,rate:{star:5,tags:[]}})]);const D=VC.drivers();D.find(x=>x.id==='D1').on=true;VC.saveDrivers(D)},ph);
  await c.reload();await until(c,()=>!!(window.VC&&VC.tk&&VC.kh&&VC.shop&&document.getElementById('tkDim')));
  // Đặt đơn
  await c.evaluate(()=>{setSvc('goods');show('vBook')});await c.fill('#to','99 hẻm xanh');ok(await see(c.locator('#tkC0'),/Ghi chú lần trước: Cổng sau/),'ghi chú cũ theo địa chỉ');await c.evaluate(()=>VC.buoc.di(3));await c.click('#tkC0 [data-tk="nt"]');ok(await c.inputValue('#rnote0')==='Cổng sau','bấm: điền lại ghi chú');
  await c.evaluate(()=>{const f=(k,v)=>{const e=document.querySelector(`[data-r="0"][data-k="${k}"]`);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))};f('n','Lan <i>A</i>');f('p','0912000001');render()});
  await c.click('#tkC0 [data-tk="cs"]');ok(await c.evaluate(ph=>{const x=VC.users()[ph].ct[0];return x.p==='0912000001'&&x.note==='Cổng sau'&&x.a==='99 hẻm xanh'},ph),'lưu người nhận kèm địa chỉ, ghi chú');
  await c.fill('#what','Thùng sách');await c.fill('#kg','12');await c.click('#ctB');for(const [i,v] of [['tkL',100],['tkW',60],['tkH',50]])await c.fill('#'+i,String(v));
  ok(await see(c.locator('#tip'),/xe van/i)&&await c.locator('#veh .v.on').getAttribute('data-id')==='van','kiện 100×60×50: chọn xe van');if(SH)await c.screenshot({path:SH+'/38-dat-don.png',fullPage:true});
  for(const k of ['n','p'])await c.evaluate(k=>{const e=document.querySelector(`[data-r="0"][data-k="${k}"]`);e.value='';e.dispatchEvent(new Event('input',{bubbles:true}))},k);await c.click('#tkC0 [data-tk="ct"]');await c.fill('#ctQ','lan');await c.click('#ctL [data-p]');ok(await c.inputValue('#to')==='99 hẻm xanh'&&await c.inputValue('#rnote0')==='Cổng sau','chọn từ danh bạ: điền địa chỉ, người nhận, ghi chú');
  // Đổi điểm giao: khách xin, tài xế đồng ý
  const d=await page(ctx,'driver.html');d.on('dialog',x=>x.accept());await d.evaluate(()=>localStorage.setItem(VC.K.dsess,JSON.stringify('D1')));await d.reload();
  const ask=async(id,a)=>{await c.evaluate(i=>track(i),id);await c.click('[data-act="tkg"]');await c.fill('#cgA',a);await c.click('#cgY')};
  await ask('VC9001','Sân bay Tân Sơn Nhất');let o=await od('VC9001');ok(o.chg.st==='wait'&&o.chg.diff>0&&o.chg.hold===o.chg.diff&&await w()===500000-o.chg.diff,'xin đổi điểm: giữ phần chênh trong ví',o.chg);ok(await see(c.locator('#tkChg'),/Chờ tài xế/),'trang theo dõi: chờ tài xế');if(SH)await c.screenshot({path:SH+'/38-doi-diem.png',fullPage:true});
  await d.click('[data-t="run"]');ok(await see(d.locator('#cg_VC9001'),/Sân bay Tân Sơn Nhất.*Bạn nhận thêm/s),'tài xế thấy yêu cầu, tiền nhận thêm');if(SH)await d.locator('#cg_VC9001').screenshot({path:SH+'/38-tai-xe.png'});
  await d.click('#cg_VC9001 [data-ch="cy"]');const z=await od('VC9001');ok(z.chg.st==='ok'&&z.drops[0]==='Sân bay Tân Sơn Nhất'&&z.total===30000+o.chg.diff&&z.km===o.chg.km,'đồng ý: đổi địa chỉ, km, tiền');
  await c.evaluate(()=>watch());await c.evaluate(()=>watch());ok(await w()===500000-o.chg.diff,'ví chỉ trừ một lần');
  await ask('VC9002','Sân bay Tân Sơn Nhất');await d.reload();await d.click('[data-t="run"]');await d.click('#cg_VC9002 [data-ch="cn"]');await c.evaluate(()=>{watch();watch()});const q=await od('VC9002');ok(q.chg.st==='no'&&q.drops[0]==='99 Hẻm Xanh'&&q.total===30000&&await w()===500000-o.chg.diff,'không đồng ý: giữ điểm cũ, trả lại tiền giữ');
  // Đổi người nhận
  await c.evaluate(()=>track('VC9002'));await c.click('[data-act="tkr"]');await c.fill('#rcN','Tú');await c.fill('#rcP','123');await c.click('#rcY');ok(/số điện thoại đúng/.test(await c.locator('#rcE').innerText()),'số sai: báo lỗi');await c.fill('#rcP','0912000009');await c.click('#rcY');const r=await od('VC9002');ok(r.rcv[0].n==='Tú'&&r.rcv[0].p==='0912000009'&&r.otp[0]==='1234'&&/đổi người nhận/.test(r.chat.at(-1).x),'đổi người nhận, báo tài xế, giữ mã nhận');
  // Chia tiền
  await c.evaluate(()=>track('VC9004'));await c.click('[data-act="tks"]');await c.click('#spP');ok(/^10\.000/.test(await c.locator('#spA').innerText()),'30.000 chia 3: mỗi người 10.000');if(SH)await c.screenshot({path:SH+'/38-chia-tien.png'});await c.keyboard.press('Escape');
  // Nhắc chấm điểm, loại thông báo
  ok(await c.evaluate(ph=>VC.users()[ph].inbox.filter(x=>/VC9003 thế nào/.test(x.ti)).length===1&&!VC.users()[ph].inbox.some(x=>/VC9004 thế nào/.test(x.ti)),ph),'xong 2 giờ chưa chấm: nhắc một lần; đã chấm thì thôi');
  await c.evaluate(()=>show('vMe'));await c.click('[data-act="settings"]');await c.uncheck('[data-tknt="msg"]');ok(await c.evaluate(ph=>{const u=VC.users()[ph];return u.nt.msg===0&&VC.tk.mute(u,'Tin nhắn từ tài xế Minh','order')&&!VC.tk.mute(u,'Tài xế Minh đã đến điểm lấy hàng','order')},ph),'tắt tin nhắn, tin quan trọng vẫn báo');
  await c.evaluate(()=>show('vMe'));await c.click('[data-act="addr"]');ok(await see(c.locator('#tkBook'),/Lan <i>A<\/i>/),'danh bạ: tên có thẻ HTML hiện nguyên');await c.click('#tkBook [data-tk="cd"]');ok(await c.evaluate(ph=>!VC.users()[ph].ct.length,ph),'xoá khỏi danh bạ');
  ok(await c.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'không tràn ngang');await ctx.close()};
