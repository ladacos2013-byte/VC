// Quét giao diện tiếng Anh: mở các màn hình chính của app khách, trang theo dõi đơn và hướng dẫn lần đầu,
// trả về các đoạn chữ còn dấu tiếng Việt (bỏ dữ liệu của khách như địa chỉ, tên người, nội dung khuyến mãi do quản trị nhập).
// Dùng trong tests/e2e.js (mục tiếng Anh) và chạy riêng: node tests/en-scan.js để xem danh sách còn sót.
const VI=/[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]/i;
function seedEn(){const A='0909123456',now=Date.now();
  localStorage.setItem(VC.K.set,JSON.stringify({...VC.settings(),lang:'en',sim:false}));
  localStorage.vc_users=JSON.stringify({[A]:{ph:A,n:'Nguyễn Văn A',t:now-90*864e5,ref:'VC123456',dob:'1990-05-05',saved:[{n:'Nhà',a:'12 Lê Lợi, Quận 1'}],pays:{wallet:500000,links:[],cards:[],def:'Ví NVC',tx:[{t:now-864e5,a:500000,d:'Nạp tiền'}]},lots:[{id:'LOABC1',t:now-3600e3,n:2,f:'don-thang-12.csv'}],recur:[{id:'DKAB12',on:true,f:'week',days:[1,3,5],dom:1,at:'08:00',from:VC.dKey(now),pay:'Tiền mặt',tpl:{from:'Chợ Bến Thành, Quận 1',to:'Landmark 81, Bình Thạnh',drops:['Landmark 81, Bình Thạnh'],rcv:[{n:'Trần B',p:'0912345678'}],what:'Tài liệu',vid:'bike',veh:'Xe máy',km:6.2,lines:[['Cước xe máy (6,2 km)',38000]],sub:38000,total:38000},made:now,n:3}],vouchers:[{code:'QUAYLAI',t:'amt',v:30000,min:0,to:VC.dKey(now+7*864e5),d:'Mừng bạn quay lại',kind:'back',sent:now}],inbox:[],chat:[],fav:['D10']}});
  localStorage.setItem(VC.K.sess,JSON.stringify(A));
  const g={uid:A,sn:'Nguyễn Văn A',sp:A,from:'Chợ Bến Thành, Quận 1',what:'Tài liệu',vid:'bike',veh:'Xe máy',km:6.2,lines:[['Cước xe máy (6,2 km)',38000]],sub:38000,disc:0,total:38000,pay:'Tiền mặt',chat:[],pics:[],manual:true};
  const D=['Khoa','51K-450.27','0901000010','D10'];
  localStorage.vc_orders=JSON.stringify([
    {...g,id:'VC500001',t:now-6e5,to:'Thảo Điền, Thủ Đức',drops:['Landmark 81, Bình Thạnh','Thảo Điền, Thủ Đức'],rcv:[{n:'Trần B',p:'0912345678'},{n:'Lê C',p:'0987654321'}],otp:['1234','5678'],gp:[[10.772,106.698],[10.795,106.722],[10.803,106.733]],s:3,ts:[now-6e5,now-5e5,now-4e5,now-3e5],drv:D,dId:'D10',eta:now+30*6e4,cod:200000,codFee:30000},
    {...g,id:'VC500002',t:now-864e5,to:'Landmark 81, Bình Thạnh',drops:['Landmark 81, Bình Thạnh'],rcv:[{n:'Trần B',p:'0912345678'}],otp:['4321'],s:4,ts:[0,1,2,3,4].map(k=>now-864e5+k*6e5),drv:D,dId:'D10'},
    {...g,id:'VC500004',t:now-6e4,to:'Quận 7',drops:['Quận 7'],rcv:[{n:'Trần B',p:'0912345678'}],otp:['2222'],s:0,ts:[now-6e4],drv:null},
    {...g,id:'VC500005',t:now-3600e3,to:'Landmark 81, Bình Thạnh',drops:['Landmark 81, Bình Thạnh'],rcv:[{n:'Trần B',p:'0912345678'}],otp:['3333'],s:1,ts:[now-3600e3,now-3500e3],drv:D,dId:'D10',lot:'LOABC1',pay:'Công nợ doanh nghiệp',biz:A},
    {...g,id:'VC500006',t:now-60*864e5,to:'Quận 7',drops:['Quận 7'],rcv:[{n:'Trần B',p:'0912345678'}],otp:['4444'],s:4,ts:[0,1,2,3,4].map(k=>now-60*864e5+k*6e5),drv:D,dId:'D10',lot:'LOABC1',pay:'Công nợ doanh nghiệp',biz:A},
    {...g,id:'VC500003',t:now-2*864e5,to:'Quận 7',drops:['Quận 7'],rcv:[{n:'Trần B',p:'0912345678'}],otp:['1111'],s:-2,ts:[now-2*864e5],cancel:{t:now-2*864e5,why:'Đổi ý',by:'Khách'}}])}
async function scanPage(p){return p.evaluate(VIs=>{const VI=new RegExp(VIs,'i'),out=[];
  const data=new Set();try{const U=JSON.parse(localStorage.vc_users||'{}');for(const u of Object.values(U)){data.add(u.n);(u.saved||[]).forEach(s=>{data.add(s.n);data.add(s.a)});(u.vouchers||[]).forEach(v=>data.add(v.d));if(u.biz){data.add(u.biz.name);data.add(u.biz.addr);data.add(u.biz.contact)}}
    for(const o of JSON.parse(localStorage.vc_orders||'[]')){[o.from,o.to,o.sn,o.rn,o.what,o.note,...(o.drops||[]),...(o.rcv||[]).map(r=>r.n),o.drv&&o.drv[0],o.drv&&o.drv[1],o.why].forEach(x=>x&&data.add(x))}
    VC.drivers().forEach(d=>{data.add(d.n);data.add(d.areas)});VC.promos().forEach(x=>{data.add(x.d);data.add(x.t)})}catch(e){}
  const D=[...data].filter(x=>x&&VI.test(x)).sort((a,b)=>b.length-a.length);
  const strip=s=>{for(const d of D)s=s.split(d).join('');return s};
  const vis=el=>{for(let e=el;e&&e.nodeType===1;e=e.parentElement){const c=getComputedStyle(e);if(c.display==='none'||c.visibility==='hidden')return false;if(e.classList.contains('sr'))return true}return true};
  const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
  while(n=w.nextNode()){const el=n.parentElement;if(!el||/SCRIPT|STYLE/.test(el.nodeName)||el.closest('[data-raw]')||!vis(el))continue;const v=strip(n.nodeValue).trim();if(v&&VI.test(v))out.push(v)}
  document.querySelectorAll('[placeholder],[aria-label],[title],[alt]').forEach(el=>{if(!vis(el))return;for(const a of ['placeholder','aria-label','title','alt']){const x=el.getAttribute(a);if(x){const v=strip(x).trim();if(v&&VI.test(v))out.push('@'+a+': '+v)}}});
  if(VI.test(strip(document.title)))out.push('@title: '+document.title);
  return out},VI.source)}
// Các màn hình cần quét: [tên, hàm mở trên trang index.html]
const SCREENS=[
  ['Đặt giao hàng',async p=>{await p.evaluate(()=>show('vBook'))}],
  ['Giá giao hàng',async p=>{await p.fill('#from','Chợ Bến Thành, Quận 1');await p.fill('#to','Landmark 81, Bình Thạnh');await p.locator('#to').dispatchEvent('input');await p.waitForTimeout(400);await p.keyboard.press('Escape')}],
  ['Dài ngày, cứu hộ: 3 bước',async p=>{await p.evaluate(()=>{setSvc('lich');VC.buoc.di(2)});await p.click('#lk [data-lk="2"]')}],
  ['Dài ngày: xác nhận',async p=>{await p.evaluate(()=>VC.buoc.di(3));await p.click('#bxX [data-bx=tc]')}],
  ['Cứu hộ: gara',async p=>{await p.evaluate(()=>{setSvc('tow');window.__to=document.getElementById('to').value;document.getElementById('to').value='';render()})}],
  ['Cứu hộ: chi tiết',async p=>{await p.evaluate(()=>{document.getElementById('to').value=window.__to;render();VC.buoc.di(2)});await p.click('#when [data-w=later]')}],
  ['Cứu hộ: xác nhận',async p=>{await p.evaluate(()=>VC.buoc.di(3))}],
  ['Về giao hàng',async p=>{await p.evaluate(()=>setSvc('goods'))}],
  ['Giao hàng: chọn xe',async p=>{await p.evaluate(()=>VC.buoc.di(2));await p.click('#mode [data-m=pool]')}],
  ['Giao hàng: xác nhận',async p=>{await p.evaluate(()=>VC.buoc.di(3));await p.fill('#kg','200');await p.click('#bxY [data-bx=tc]');await p.click('#bxY [data-bx=tt]')}],
  ['Giao hàng: xong',async p=>{await p.fill('#kg','');await p.evaluate(()=>VC.buoc.di(2));await p.click('#mode [data-m=now]');await p.evaluate(()=>VC.buoc.di(1))}],
  ['Đặt xe',async p=>{const b=p.locator('[data-svc="ride"]');if(await b.count())await b.first().click()}],
  ['Đặt xe: chọn xe',async p=>{await p.evaluate(()=>{setSvc('ride');VC.buoc.di(2);setWhen('later',Date.now()+72e5);render()})}],
  ['Đặt xe: xác nhận',async p=>{await p.evaluate(()=>{document.getElementById('note').value='x';VC.buoc.di(3)});await p.click('[data-bx=tc]');await p.click('#rEdit');await p.click('[data-bx=tt]')}],
  ['Đặt xe: xong',async p=>{await p.click('#rMe');await p.evaluate(()=>{document.getElementById('note').value='';setWhen('now');VC.buoc.di(1)})}],
  ['Đơn hàng',async p=>{await p.evaluate(()=>show('vOrders'))}],
  ['Lịch sử đơn',async p=>{const b=p.locator('#vOrders [data-tab="hist"], #vOrders button:has-text("History")');if(await b.count())await b.first().click()}],
  ['Chi tiết đơn nhiều điểm',async p=>{await p.evaluate(()=>show('vOrders'));await p.locator('.order[data-o="VC500001"]').first().click().catch(()=>{})}],
  ['Chi tiết đơn đã giao',async p=>{await p.evaluate(()=>show('vOrders'));await p.locator('.order[data-o="VC500002"]').first().click().catch(()=>{})}],
  ['Tài khoản',async p=>{await p.evaluate(()=>show('vMe'))}],
  ...['pgProfile','pgPay','pgAddr','pgOffers','pgBiz','pgMem','pgCScore','pgSafe','pgRef','pgSettings','pgHelp','pgInbox','pgTier','pgSafety'].map(f=>[f,async p=>{await p.evaluate(f=>{show('vMe');window[f]&&pg(window[f])},f)}]),
  ...[1,2,3,4].map(i=>['Hướng dẫn '+i,async p=>{if(i===1)await p.evaluate(()=>{show('vBook');document.getElementById('help').click()});else await p.locator('#tour button').last().click().catch(()=>{})}]),
  // Đóng hướng dẫn (Esc), không thì lớp phủ chặn mọi cú bấm ở các màn hình sau
  ['Đóng hướng dẫn',async p=>{await p.keyboard.press('Escape');await p.evaluate(()=>document.getElementById('tour')?.remove())}],
  ['Đặt bằng file',async p=>{await p.evaluate(()=>{const U=JSON.parse(localStorage.vc_users);U['0909123456'].biz={st:'ok',paid:{},name:'Công ty Mẫu',mst:'0312345678',addr:'12 Lê Lợi, Quận 1',email:'',contact:'Nguyễn Văn A',mem:[]};localStorage.vc_users=JSON.stringify(U);show('vMe');pg(pgBiz)})}],
  ['pgRecur',async p=>{await p.evaluate(()=>{show('vMe');pg(pgRecur)})}],
  ['Tạm dừng định kỳ',async p=>{await p.click('[data-rcp]')}],
  ['Đặt định kỳ',async p=>{await p.evaluate(()=>track('VC500002','vOrders'));await p.click('[data-act="recur"]')}],
  ['Huỷ đơn',async p=>{await p.evaluate(()=>track('VC500004','vOrders'));await p.click('[data-act="cancel"]')}],
  ['Đóng hộp',async p=>{await p.evaluate(()=>closeSheet())}],
  ['Đăng nhập',async p=>{await p.evaluate(()=>{localStorage.removeItem(VC.K.sess);show('vMe')})}],
  ['Đăng nhập: số điện thoại',async p=>{await p.evaluate(()=>auth())}],
  ['Đăng nhập: mã xác nhận',async p=>{await p.fill('#lgPh','0911222333');await p.click('#lgGo')}],
  ['Đăng ký',async p=>{await p.fill('#otpIn',await p.textContent('#demoOtp'));await p.click('#otpGo',{timeout:1500}).catch(()=>{});await p.waitForSelector('#suN',{timeout:3000}).catch(()=>{})}],
];
// Màn trước còn mở hộp (sheet) thì đóng lại, trừ các bước nối tiếp trong cùng một hộp
const CONT=new Set(['Đăng nhập: mã xác nhận','Đăng ký','Đóng hộp']);
SCREENS.forEach(x=>{const [n,f]=x;x[1]=async p=>{if(!CONT.has(n))await p.evaluate(()=>{try{closeSheet(true)}catch(e){}});await f(p)}});
module.exports={VI,seedEn,scanPage,SCREENS};
if(require.main===module)(async()=>{const {chromium}=require('playwright'),U=process.env.VC_URL||'http://localhost:8765/',b=await chromium.launch(),c=await b.newContext({viewport:{width:390,height:844}});
  await c.addInitScript(()=>{localStorage.setItem('vc_tour_c','1');localStorage.setItem('vc_cp','1')});const p=await c.newPage();const E=[];p.on('pageerror',e=>E.push(e.message));
  await p.goto(U+'index.html');await p.evaluate(seedEn);await p.reload();await p.waitForTimeout(1200);const all={};
  for(const [n,f] of SCREENS){try{await f(p)}catch(e){console.log('!! '+n+': '+e.message.split('\n')[0])}await p.waitForTimeout(500);for(const s of await scanPage(p))(all[s]=all[s]||new Set()).add(n);
    if(process.env.SHOTS_EN)await p.screenshot({path:process.env.SHOTS_EN+'/'+n.replace(/\W+/g,'_')+'.png'});if(!/Hướng dẫn [123]/.test(n))await p.evaluate(()=>{document.getElementById('tour')?.remove()})}
  const t=await c.newPage();await t.goto(U+'track.html?id=VC500001&d=1');await t.waitForTimeout(1500);for(const s of await scanPage(t))(all[s]=all[s]||new Set()).add('track');
  if(process.env.SHOTS_EN)await t.screenshot({path:process.env.SHOTS_EN+'/track.png'});
  for(const [s,ns] of Object.entries(all))console.log(JSON.stringify(s)+'\t'+[...ns].join(','));console.log('TOTAL',Object.keys(all).length,'ERR',E.slice(0,5));await b.close()})();
