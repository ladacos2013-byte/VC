// Mục 57: Đặt xe dài ngày là mục riêng: đi một chiều hẹn giờ, hoặc đi về có xe chờ nhiều ngày (cước hai chiều + tiền chờ mỗi ngày)
module.exports=async T=>{const {nc,page,ok,phone,until,see,SH}=T;
  console.log('57. Đặt xe dài ngày, chờ nhiều ngày');
  const DX=require('../../gia-cuoc.json').diXe,A='0909157001',ctx=await nc(phone),c=await page(ctx,'index.html');await until(c,()=>!!(window.VC&&VC.kh&&VC.tk));
  const vis=s=>c.isVisible(s),bill=()=>c.locator('#bill').innerText(),so=s=>+String(s).replace(/[^\d]/g,''),dong=async re=>so((await c.locator('#bill .row').evaluateAll(L=>L.map(x=>[x.children[0].textContent,x.children[1].textContent]))).find(x=>re.test(x[0]))?.[1]);
  await c.evaluate(ph=>{VC.putUser({ph,n:'Khách Lịch',pays:{wallet:0,tx:[]},devices:[{id:VC.load(VC.K.dev,null)?.id||VC.load(VC.K.dev,null)}]});VC.save(VC.K.sess,ph);VC.setSetting('sim',false)},A);await c.reload();await until(c,()=>!!(window.VC&&VC.kh&&VC.tk));
  {const B=await c.locator('#svc button:not(.hide)').evaluateAll(L=>L.map(x=>({h:x.offsetHeight,w:x.offsetWidth,b:x.querySelector('b').offsetHeight,i:x.querySelector('.si').offsetWidth})));ok(B.length===6&&B.every(x=>x.h>=44&&x.h<=84&&x.b<24&&x.i<=54),'6 ô dịch vụ thấp gọn, tên nằm trên một dòng, vẫn đủ cao để bấm',B)}
  await c.click('[data-svc="lich"]');
  ok(!await vis('#lk')&&await c.getAttribute('#to','placeholder')==='Anh/chị muốn đi đâu?','bước 1: chỉ hỏi điểm đến');await c.fill('#from','Chợ Bến Thành, Quận 1');await c.fill('#to','Landmark 81, Bình Thạnh');await c.evaluate(()=>VC.buoc.di(3));await c.click('[data-bx=tc]');
  ok(await vis('#rEdit')&&!/Người đi/.test(await c.textContent('#rider')),'khách tự đi: không ghi lại tên và số, vẫn đặt hộ được');
  ok(await c.evaluate(()=>getComputedStyle(document.getElementById('rEdit')).animationName==='none'),'nút Đặt hộ người khác đứng yên');await c.click('#bxB');
  ok(await vis('#lk')&&await vis('#at')&&!await vis('#when')&&!await vis('#mode')&&!await vis('#lkN')&&await c.textContent('#hTitle')==='Đặt xe dài ngày','mục Đặt xe dài ngày: chọn kiểu chuyến và ngày giờ đón');
  ok(await c.getAttribute('#lk [data-lk="1"]','aria-pressed')==='true'&&await c.evaluate(()=>VC.custWhen())==='later'&&await c.textContent('#go span')==='Chọn ô tô 4 chỗ','mặc định đi một chiều, luôn có giờ hẹn');
  // Đặt vào 10:30 một ngày thường để không dính giờ cao điểm, cuối tuần
  const at=await c.evaluate(()=>{const d=new Date(Date.now()+2*864e5);while([0,6].includes(d.getDay())||VC.holidays().some(h=>new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10).endsWith(h)))d.setDate(d.getDate()+1);d.setHours(10,30,0,0);setWhen('later',+d);render();return +d});
  await c.locator('#veh .v[data-id="c7"]').click();const di=await dong(/^Tổng tiền/);ok(di>0&&await c.locator('#bill .row').count()===1,'một chiều: chỉ tính cước đi',await bill());
  await c.click('#lk [data-lk="2"]');for(let i=0;i<2;i++)await c.click('[data-ng="1"]');
  ok(await c.textContent('#ngN')==='3 ngày'&&await vis('#lkN'),'chọn số ngày xe chờ');
  const ve=await dong(/^Cước chiều về/),cho=await dong(/^Xe chờ 3 ngày/),tong=await dong(/^Tổng tiền/);
  ok(ve===di&&cho===3*DX.choNgay.c7&&tong===di+ve+cho,'đi về: cước hai chiều + tiền chờ 3 ngày',{di,ve,cho,tong});
  ok(so(await c.locator('#veh .v[data-id="c7"] .p').innerText())===tong,'ô xe ghi giá trọn gói');
  const vd=await c.evaluate(t=>VC.day(t+3*864e5),at);ok((await c.textContent('#ngV')).includes('Về ngày '+vd),'ghi rõ ngày về');
  if(SH)await c.screenshot({path:SH+'/57-dat-lich.png',fullPage:true});
  for(let i=0;i<3;i++)if(!await c.locator('[data-ng="-1"]').isDisabled())await c.click('[data-ng="-1"]');ok(await c.textContent('#ngN')==='1 ngày'&&await c.locator('[data-ng="-1"]').isDisabled(),'ít nhất 1 ngày');for(let i=0;i<2;i++)await c.click('[data-ng="1"]');
  await c.evaluate(()=>{setWhen('later',Date.now()+40*864e5);render()});ok(await c.isDisabled('#go')&&/tối đa 30 ngày/.test(await c.textContent('#atErr')),'quá 30 ngày: không cho đặt, có lý do');
  await c.evaluate(t=>{setWhen('later',t);render()},at);await c.click('#go');ok(/Đi về, xe chờ 3 ngày/.test(await c.innerText('#bxX'))&&/Đón lúc 10:30/.test(await c.innerText('#bxX'))&&await c.textContent('#go span')==='Đặt lịch'&&!await c.evaluate(()=>VC.orders().some(o=>o.cho)),'bước xem lại: ghi giờ đón, số ngày chờ, chưa đặt',await c.innerText('#bxX'));await c.click('#go');
  ok(await until(c,()=>VC.orders().some(o=>o.cho)),'đặt được chuyến');const o=await c.evaluate(()=>VC.orders().find(o=>o.cho));
  ok(o.kind==='ride'&&o.at===at&&o.cho.n===3&&o.cho.g===DX.choNgay.c7&&o.total===tong&&!o.eta,'đơn lưu giờ hẹn, số ngày chờ, tổng tiền; không hứa giờ đến nên không tính trễ',o);
  ok(await see(c.locator('#tInfo'),/Đi về, xe chờ 3 ngày · về ngày \d\d\/\d\d/),'màn theo dõi ghi kiểu chuyến, ngày về');
  // Tài xế: thẻ đơn mới, bấm kết thúc sớm thì hỏi lại
  await c.evaluate(id=>{VC.updOrder(id,o=>{o.at=Date.now()-36e5})},o.id);
  const dv=await c.evaluate(()=>VC.drivers().find(d=>d.veh==='c7'));
  const d=await page(ctx,'driver.html');await d.evaluate(ph=>{const L=VC.drivers();L.find(x=>x.ph===ph).on=true;VC.saveDrivers(L);VC.save(VC.K.dsess,ph)},dv.id&&dv.ph);
  await d.evaluate(id=>VC.save(VC.K.dsess,id),dv.id);await d.reload();
  ok(await see(d.locator(`[data-cho="${o.id}"]`),/Đi về, xe chờ 3 ngày[\s\S]*ở cùng khách tới khi đưa khách về/),'tài xế thấy số ngày chờ trước khi nhận');if(SH)await d.screenshot({path:SH+'/57-tai-xe.png',fullPage:true});
  await d.evaluate(([id,v])=>{VC.updOrder(id,o=>{o.dId=v.id;o.drv=[v.n,v.plate,v.ph,v.id];o.s=3;const t=Date.now()-3e6;o.ts=[t,t,t,t]})},[o.id,dv]);await d.reload();await d.click('[data-t="run"]');
  const end=d.locator(`#tr_${o.id} [data-step]`);ok(await see(end,/Đã đưa khách về, kết thúc chuyến/)&&await see(d.locator(`#tr_${o.id} .stt`),/Đang đi, xe chờ rồi đưa về/),'đang chạy: tên bước và nút kết thúc theo chuyến đi về');
  await end.click();ok(await see(d.locator('#n'),/Chưa, đang chờ khách/),'bấm kết thúc khi chưa tới ngày về: hỏi lại');await d.click('#n');ok(await d.evaluate(id=>VC.orders().find(x=>x.id===id).s,o.id)===3,'chọn Chưa: chuyến vẫn chạy');
  await end.click();await d.click('#y');ok(await until(d,id=>VC.orders().find(x=>x.id===id).s===4,o.id),'chọn Đã đưa khách về: kết thúc chuyến');
  // Lõi: không báo chuyến lâu, trùng lịch tính cả ngày chờ
  const L=await c.evaluate(()=>{const n=Date.now(),b={kind:'ride',manual:true,dId:'D9',km:10,uid:'1'},x={...b,id:'A',s:1,at:n+864e5,cho:{n:3}},y={...b,id:'B',s:1,at:n+3*864e5},z={...b,id:'C',s:3,ts:[1,1,n-864e5,n-864e5]};
    return [VC.rideLate(z)!=null,VC.rideLate({...z,cho:{n:3}}),VC.pickClash([x,y]).length,VC.pickClash([{...x,cho:undefined},y]).length,VC.stepsOf({kind:'ride',cho:{n:1}})[4]]});ok(L[0]&&L[1]===null&&L[2]===1&&L[3]===0&&/đưa về/.test(L[4]),'chuyến chờ nhiều ngày: không báo lâu bất thường, báo trùng lịch trong những ngày chờ',L);
  // Nhãn đơn ghi đúng mục khách đã đặt
  await c.click('[data-v="vOrders"]');await c.click('[data-seg="his"]');{const n=await until(c,()=>/Đặt xe dài ngày/.test(document.getElementById('list').textContent));const t=await c.textContent('#list');ok(n&&!/Đi xe|Chở khách/.test(t)&&/Đặt xe dài ngày/.test(await c.textContent('#khK')),'lịch sử: nhãn đơn và bộ lọc ghi Đặt xe dài ngày',t.slice(0,300))}await c.click('[data-v="vBook"]');
  // Đặt lại đưa về đúng mục; quay lại Đi xe là đi ngay
  await c.evaluate(id=>{orders=VC.orders();again(orders.find(o=>o.id===id))},o.id);ok(await vis('#lkN')&&await c.textContent('#ngN')==='3 ngày'&&await c.locator('#svc .on').getAttribute('data-svc')==='lich','Đặt lại: mở mục Đặt xe dài ngày, giữ số ngày');
  await c.click('#bxB');await c.click('[data-svc="ride"]');ok(await c.evaluate(()=>VC.custWhen())==='now'&&!await vis('#at')&&!/Cước chiều về|Xe chờ/.test(await bill()),'sang Đi xe: đi ngay, không còn tiền chờ');
  await c.click('[data-svc="tow"]');await c.click('#go');ok(await vis('#when')&&!await vis('#lk'),'cứu hộ: phần chọn giờ giữ nguyên');
  // Link mở thẳng, chủ tạm tắt Đi xe hoặc đặt hẹn thì mục này cũng mờ
  await c.goto(c.url().split('?')[0]+'?svc=lich');await until(c,()=>!!(window.VC&&VC.kh&&VC.tk));ok(await c.locator('#svc .on').getAttribute('data-svc')==='lich'&&await c.evaluate(()=>VC.buoc.b())===1,'link ?svc=lich mở thẳng mục Đặt xe dài ngày');
  ok(await c.evaluate(()=>{const b=document.querySelector('[data-svc="lich"]'),r=[],tat=v=>Object.defineProperty(VC.srv,'tat',{value:v,configurable:true});for(const k of ['ride','later']){tat({[k]:1});tatUI();r.push(b.dataset.tat===k)}tat({ride:1});book();r.push(/Đặt xe đi lại, dài ngày đang tạm ngưng/.test(document.querySelector('.toast')?.textContent||''));tat({});tatUI();r.push(!b.dataset.tat);return r.every(Boolean)}),'chủ tắt Đi xe hoặc Đặt hẹn giờ: mục Đặt xe dài ngày cũng tạm ngưng');
  const a=await page(ctx,'admin.html');await a.evaluate(()=>document.querySelector('[data-tab="price"]').click());ok(await until(a,()=>document.querySelector('[data-p="diXe.choNgay.c7"]')?.value==='700000')&&await until(a,()=>/số mẫu/.test(document.body.textContent)),'Bảng giá: sửa được tiền chờ mỗi ngày từng loại xe, ghi rõ là số mẫu');
  await ctx.close();
};
