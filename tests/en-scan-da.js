// Quét tiếng Anh cho app tài xế và trang quản trị: dữ liệu mẫu đủ loại (chuyến chọn tài xế, khiếu nại, lô nhiều điểm),
// bấm qua các tab, trang con, rồi trả về các chuỗi còn tiếng Việt (bỏ qua dữ liệu do người dùng gõ và thông tin công ty).
const {scanPage}=require('./en-scan.js');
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

function extra(){const now=Date.now(),A='0909123456',M=['Minh','59-X1 234.56','0901000001','D1'];
  const g={uid:A,sn:'Nguyễn Văn A',sp:A,from:'Chợ Bến Thành, Quận 1',what:'Tài liệu',vid:'bike',veh:'Xe máy',km:6.2,lines:[['Cước xe máy (6,2 km)',38000]],sub:38000,disc:0,total:38000,pay:'Tiền mặt',chat:[],pics:[],manual:true,gp:[[10.772,106.698],[10.795,106.722]],eta:now+20*60000};
  const L=VC.orders();L.unshift(
   {...g,cfgT:0,id:'VC600001',t:now-6e4,to:'Landmark 81, Bình Thạnh',drops:['Landmark 81, Bình Thạnh'],rcv:[{n:'Trần B',p:'0912345678'}],otp:['1111'],s:0,ts:[now-6e4],drv:null},
   {...g,id:'VC600002',t:now-6e5,to:'Thảo Điền',drops:['Landmark 81, Bình Thạnh','Thảo Điền'],rcv:[{n:'Trần B',p:'0912345678'},{n:'Lê C',p:'0987654321'}],otp:['1234','5678'],gp:[[10.772,106.698],[10.795,106.722],[10.80,106.73]],s:3,ts:[now-6e5,now-5e5,now-4e5,now-3e5],drv:M,dId:'D1',cod:200000,codFee:15000},
   {...g,id:'VC600003',t:now-5e5,to:'Quận 3',drops:['Quận 3'],rcv:[{n:'Trần B',p:'0912345678'}],otp:['2222'],gp:[[10.775,106.69],[10.78,106.68]],s:1,ts:[now-5e5,now-4e5],drv:M,dId:'D1'},
   {...g,id:'VC600004',t:now-3*864e5,to:'Quận 7',drops:['Quận 7'],rcv:[{n:'Trần B',p:'0912345678'}],otp:['3333'],s:4,ts:[0,1,2,3,4].map(k=>now-3*864e5+k*6e5),drv:M,dId:'D1',claim:{t:now-864e5,kind:'Hàng bị hư hỏng',val:300000,why:'Vỡ ly',pic:null,cap:1000000,st:'Chờ duyệt'}},
   {...g,id:'VC600005',t:now-4*864e5,to:'Quận 7',drops:['Quận 7'],rcv:[{n:'Trần B',p:'0912345678'}],otp:['3333'],s:4,ts:[0,1,2,3,4].map(k=>now-4*864e5+k*6e5),drv:M,dId:'D1',claim:{t:now-2*864e5,kind:'Mất hàng, thiếu hàng',val:200000,why:'Thiếu 1 hộp',pic:null,cap:1000000,st:'Cần bổ sung',ask:{t:now,x:'Gửi hoá đơn'},dx:{t:now,x:'Đã giao đủ'},ap:{t:now,x:'Xem lại',prev:'Thiếu ảnh'}}});
  {const h=new Date(now+36e5).getHours();for(let k=1;k<=4;k++){const t=new Date(now-k*864e5);t.setHours(h,10,0,0);L.push({...g,id:'VC6100'+k,t:+t,from:'Biên Hoà',to:'Quận 7',drops:['Quận 7'],gp:[[10.955,106.842],[10.96,106.85]],s:4,ts:[+t],drv:M,dId:'D1'})}} // khu sắp đông, không có tài xế rảnh gần
  VC.saveOrders(L);const DR=VC.drivers();DR.find(d=>d.id==='D1').on=true;VC.saveDrivers(DR);
  localStorage.setItem(VC.K.set,JSON.stringify({...VC.settings(),lang:'en',sim:false}));localStorage.setItem(VC.K.dsess,JSON.stringify('D1'));localStorage.vc_tour_d='1'}
async function scanDA(b,U,shot){const out={},add=(scr,L)=>L.forEach(x=>{(out[x]=out[x]||[]).includes(scr)||out[x].push(scr)});
 const ctx=await b.newContext({viewport:{width:390,height:844}});await require('./gates-off.js')(ctx);const p=await ctx.newPage();p.on('pageerror',e=>console.log('ERR',e.message));
 await p.goto(U+'driver.html');await p.evaluate(seed);await p.evaluate(extra);await p.reload();await p.waitForTimeout(1500);
 const sc=async n=>{await p.waitForTimeout(500);add(n,await scanPage(p))},cs=async()=>{await p.evaluate(()=>typeof closeSheet==='function'&&closeSheet()).catch(()=>{});await p.keyboard.press('Escape').catch(()=>{})};
 for(const t of ['new','run','earn','me']){await p.click(`[data-t="${t}"]`).catch(()=>{});await sc('tab:'+t);if(t==='earn'&&shot)await shot(p,'56-tai-xe-tieng-anh')}
 await p.click('[data-t="run"]');await p.click('[data-map="VC600003"]').catch(()=>{});await sc('map');
 await p.click('#scanBtn').catch(()=>{});await sc('scan');await cs();
 await p.click('[data-t="earn"]');for(const k of ['yest','week','month','all']){await p.click(`[data-per="${k}"]`).catch(()=>{});await sc('per:'+k)}
 await p.click('[data-how]').catch(()=>{});await sc('how');await cs();
 await p.click('[data-pay]').catch(()=>{});await sc('pay');await cs();
 await p.click('#bell').catch(()=>{});await sc('inbox');await cs();
 await p.click('[data-t="run"]');if(await p.locator('#driveB').count()){await p.click('#driveB');await sc('drive');await p.keyboard.press('Escape')}
 await p.click('[data-t="run"]');await p.click('[data-chat]').catch(()=>{});await sc('chat');await cs();
 await p.click('[data-t="run"]');await p.click('[data-drop]').catch(()=>{});await sc('drop');await cs();
 await p.click('[data-t="new"]');await p.click('[data-skip]').catch(()=>{});await sc('skip');await cs();
 await p.click('#help').catch(()=>{});await sc('tour');await p.keyboard.press('Escape');
 await p.click('[data-t="me"]');for(const s of await p.locator('#main button').all()){const tx=(await s.innerText().catch(()=>'')).slice(0,30);if(/Log out|Đăng xuất/.test(tx))continue;await s.click({timeout:1500}).catch(()=>{});await sc('me-btn:'+tx);await cs();await p.click('[data-t="me"]').catch(()=>{})}
 await p.click('#out').catch(()=>{});await sc('login');await p.fill('#ph','0901000001').catch(()=>{});await p.click('#go').catch(()=>{});await sc('login-otp');
 // Quản trị
 const a=await ctx.newPage();a.setViewportSize({width:1280,height:900});a.on('pageerror',e=>console.log('ERR a',e.message));await a.goto(U+'admin.html');await a.waitForTimeout(1200);add('gate',await scanPage(a));
 await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForTimeout(2500);
 for(const t of await a.locator('#tabs button').all()){const k=await t.getAttribute('data-tab');await t.click();await a.waitForTimeout(700);add('adm:'+k,await scanPage(a));if(k==='rep'&&shot)await shot(a,'57-quan-tri-tieng-anh');
   for(const s of await a.locator('main:not(.hide) details summary').all())await s.click().catch(()=>{});add('adm:'+k+':det',await scanPage(a))}
 await a.click('#bell').catch(()=>{});add('adm:bell',await scanPage(a));
 // Bảng giá: ô sai (báo lỗi) rồi sửa đúng (bảng xem trước cước trước → sau)
 {const F='[data-p="xe.bike.giaMoiKm"]';await a.click('[data-tab="price"]');await a.fill(F,'-5').catch(()=>{});await a.dispatchEvent(F,'input').catch(()=>{});await a.click('#saveBtn').catch(()=>{});add('adm:price-bad',await scanPage(a));
  await a.fill(F,'9000').catch(()=>{});await a.dispatchEvent(F,'input').catch(()=>{});await a.click('#saveBtn').catch(()=>{});add('adm:price-diff',await scanPage(a))}
 // Lúc chưa có dữ liệu: mỗi tab có câu "Chưa có..." riêng
 await a.evaluate(()=>{for(const k of ['vc_orders','vc_tickets','vc_promos'])localStorage.setItem(k,'[]');localStorage.setItem('vc_users','{}')});
 for(const t of await a.locator('#tabs button').all()){const k=await t.getAttribute('data-tab');await t.click();await a.waitForTimeout(500);add('adm-trống:'+k,await scanPage(a))}
 // Thẻ Sức khoẻ hệ thống lúc có chỗ cần sửa: mỗi dòng có cách sửa riêng
 await a.evaluate(async()=>{document.querySelector('[data-tab="sec"]').click();if(!VC.sec||!VC.sec.health||!VC.srv)return;const n=Date.now(),D=864e5,el=document.getElementById('pSec');el.insertAdjacentHTML('afterbegin','<div id="hlBox"></div>');
   VC.srv.stor=async()=>({t:n,up:9*D,bakT:n-50*36e5,chk:{ok:false,msg:'x'},old:{t:n,name:'nvc-2026-12-01.db.gz',ok:false,msg:'x',of:3},dl:n-40*D,free:2e9,total:80e9,cert:{exp:n+3*D,days:3,host:'nvc68.com'},off:{ok:false,t:n,last:n-9*D,err:'x'},offT:{ok:false,t:n-40*D,msg:'x'},cerr:{n:3,k:1,top:[{id:'a|b|1',m:'x',pg:'driver.html',src:'driver.html',ln:1,n:3,v:'2.27.0',ua:['Chrome'],again:true}]}});
   await VC.sec.health(document.getElementById('hlBox'),{noex:['cskh'],stale:60,staff:[{u:'cskh',role:'cs',totp:false,last:n-45*D}]},[{u:'chu'}])}).catch(e=>console.log('ERR hl',e.message));
 await a.waitForTimeout(600);add('adm:sức khoẻ',await scanPage(a));
 await ctx.close();
 const DATA=/^“.*”$|You explained:|Chi nhánh|Tầng \d|^Quận \d+ →|^Quận \d+$/; /* địa chỉ, khu vực là dữ liệu của khách */for(const k of Object.keys(out))if(DATA.test(k))delete out[k];return out}
module.exports={scanDA};
