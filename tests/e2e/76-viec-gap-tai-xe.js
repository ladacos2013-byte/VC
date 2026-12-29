// Mục 76: tab Tài xế của trang quản lý: xác nhận tiền tài xế nộp đứng đầu, hồ sơ đăng ký đứng thứ hai, việc chờ lâu nhất lên trước
module.exports=async T=>{const {nc,page,ok,phone,until,SH}=T;console.log('76. Việc gấp ở tab Tài xế');
  const x=await nc(phone),a=await page(x,'admin.html');a.on('dialog',z=>z.accept('x'));
  await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await until(a,()=>!!(window.VC&&VC.fvAdm&&VC.regCard&&VC.todo));
  await a.evaluate(()=>{const D=VC.drivers(),n=Date.now(),h=36e5,S=(i,id,t,v)=>{D[i].settle=[{id,t,a:v,how:'Chuyển khoản',st:'Chờ xác nhận'}]};D.forEach(d=>d.settle=[]);S(0,'S1',n-10*6e4,150000);S(1,'S2',n-5*h,320909);
    D.push({id:'D98',n:'Lê Mới',ph:'0905555551',plate:'29X1-111.11',veh:'bike',on:false,lock:true,pend:true,reg:{t:n-h}},{id:'D99',n:'Trần Cũ',ph:'0905555552',plate:'29X1-222.22',veh:'bike',on:false,lock:true,pend:true,reg:{t:n-30*h}});VC.saveDrivers(D);show('dash');VC.todo()});
  ok(await until(a,()=>{const L=[...document.querySelectorAll('#todoCard button')].map(b=>b.innerText);return /2 khoản tài xế báo đã nộp/.test(L[0])&&/2 hồ sơ tài xế chờ duyệt/.test(L[1])}),'Tổng quan: hai việc này đứng đầu Việc cần làm',await a.evaluate(()=>document.getElementById('todoCard')?.innerText));
  ok(await a.locator('#nAp').innerText()==='4','số trên tab Tài xế gồm cả khoản nộp và hồ sơ');
  await a.locator('#todoCard button').first().click();await a.waitForTimeout(700);
  const thu=()=>a.evaluate(()=>[...document.querySelectorAll('#pDrv .card')].slice(0,2).map(c=>c.innerText));let C=await thu();
  ok(/^💰 Xác nhận tiền tài xế đã nộp \(2\)/.test(C[0])&&/Tổng 470\.909 đ/.test(C[0])&&/^🆕 Hồ sơ đăng ký tài xế \(2\)/.test(C[1]),'thứ tự: tiền nộp trên cùng, hồ sơ đăng ký thứ hai',C.map(c=>c.slice(0,120)));
  ok(/320\.909 đ[\s\S]*Chờ 5 giờ[\s\S]*150\.000 đ[\s\S]*Chờ 10 phút/.test(C[0])&&/Trần Cũ[\s\S]*Chờ 1 ngày[\s\S]*Lê Mới[\s\S]*Chờ 1 giờ/.test(C[1]),'chờ lâu nhất lên trước, ghi rõ đã chờ bao lâu',C);
  ok(await a.locator('#payTop .pill.bad').count()===1&&await a.locator('#regCard .pill.bad').count()===1,'quá 2 giờ (tiền), quá 24 giờ (hồ sơ): màu đỏ');
  ok(await a.locator('[data-sok]').count()===2&&await a.locator('#payTop #skF').count()===1,'mỗi khoản một nút xác nhận, nút sao kê nằm cùng thẻ');
  ok(await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'không tràn ngang');if(SH){await a.evaluate(()=>scrollTo(0,0));await a.screenshot({path:SH+'/76-tren-cung.png'})}
  await a.locator('[data-sok]').first().click();ok(await until(a,()=>VC.drivers()[1].settle[0].st==='Đã xác nhận'&&document.querySelectorAll('[data-sok]').length===1),'xác nhận xong: khoản đó biến mất, còn khoản sau');
  await a.locator('[data-sno]').first().click();ok(await until(a,()=>VC.drivers()[0].settle[0].st==='Từ chối'&&/Không có khoản nào chờ xác nhận/.test(document.getElementById('payTop').innerText)),'hết việc: thẻ vẫn ở đầu, ghi không còn khoản nào');
  await a.evaluate(()=>{VC.saveDrivers(VC.drivers().filter(d=>!d.pend));show('dash');show('drv')});C=await thu();ok(/Hồ sơ đăng ký tài xế \(0\)[\s\S]*Không có hồ sơ chờ duyệt/.test(C[1]),'không có hồ sơ: ghi rõ',C[1]);await x.close()};
