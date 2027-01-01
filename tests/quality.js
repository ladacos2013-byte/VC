// Kiểm tra chất lượng 4 trang: khả năng truy cập (axe-core, chuẩn WCAG 2 A/AA), tốc độ tải, kích thước file, lỗi JavaScript.
// Chạy: python3 -m http.server 8765 (ở thư mục gốc repo) rồi: node tests/quality.js
// Cần gói playwright và axe-core (npm i playwright axe-core). Lỗi mức "critical" hoặc "serious" làm kiểm tra thất bại;
// lỗi nhẹ hơn chỉ in ra để sửa dần. Sửa ngưỡng ở BUDGET nếu trang lớn lên có chủ ý.
const {chromium}=require('playwright');
const fs=require('fs'),path=require('path');
const AXE=fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8');
const U=process.env.VC_URL||'http://localhost:8765/';
const ROOT=path.join(__dirname,'..');
// Ngân sách: kích thước file (KB) và thời gian tải trên máy chạy kiểm thử (ms)
const BUDGET={kb:{'index.html':276,'driver.html':146,'admin.html':200,'vc-gia.js':43,'vc-sl.js':19,'vc-ng.js':11,'vc-gh.js':12,'vc-xt.js':13,'vc-do.js':4,'vc-dt.js':10,'vc-tt.js':32,'vc-kn.js':14,'vc-gi.js':10,'vc-tkh.js':48,'vc-tkd.js':21,'track.html':40,'vc-core.js':101,'vc-gio.js':6,'vc-thue.js':11,'vc-thue-tx.js':13,'vc-thue-ql.js':13,'en-t.js':17,'vc-print.js':25,'sw.js':5,'vc-map.js':10,'vc-gv.js':14,'vc-td.js':5,'vc-buoc.js':24,'vc-tour.js':5,'vc-ops.js':41,'vc-acc.js':19,'vc-data.js':17,'vc-srv.js':17,'vc-sk.js':10,'vc-kho.js':22,'vc-de.js':20,'vc-gap.js':14,'vc-bg.js':9,'vc-kh.js':18,'vc-tk.js':24,'vc-tn.js':20,'vc-qx.js':8,'vc-qk.js':26,'vc-qh.js':18,'vc-bc.js':24,'vc-km.js':8,'vc-ks.js':4,'vc-dn.js':10,'vc-at.js':5,'vc-gps.js':5,'vc-dg.js':10,'vc-dd.js':7,'vc-ld.js':9,'vc-nm.js':15,'vc-cp.js':12,'vc-lh.js':4,'vc-dgq.js':7,'vc-vmq.js':9,'vc-aiq.js':8,'vc-clq.js':8,'vc-aql.js':17,'vc-ai.js':56,'vc-chao.js':10,'vc-ai-viec.js':36,'vc-noi.js':50,'vc-lx.js':10,'vc-on.js':12,'quan.html':12,'vc-quan.js':32,'vc-quan-kt.js':13,'vc-quan-ql.js':30,'en-q.js':17,'vc-quan-don.js':11,'vc-quan-tien.js':6,'vc-da-kt.js':18,'vc-sh.js':5,'en-sh.js':13,'vc-da.js':34,'en-da.js':15,'vc-su.js':16,'vc-vi.js':10,'vc-thu.js':8,'vc-tc.js':24,'vc-gl.js':4,'vc-cg.js':14,'vc-dp.js':28,'trang.js':10,'trang.css':5,'vc-tx.js':10,'vc-ch.js':24,'vc-qt.js':18,'vc-moi.js':10,'vc-shop.js':10,'vc-tb.js':5,'vc-xd.js':12,'vc-so.js':16,'vc-pwa.js':8,'vc-reg.js':14,'vc-ring.js':4,'vc-hs.js':18,'vc-pk.js':10,'vc-fv.js':18,'vc-dx.js':12,'vc-home.js':23,'vc-hl.js':11,'vc-cfgchk.js':3,'vc-rep.js':43,'vc-st.js':14,'vc-sec.js':14,'vc-sec2.js':14,'en.js':64,'en-c.js':43,'en-d.js':88,'en-a.js':94,'en-a2.js':43,'en-a3.js':64,'en-p.js':10,'vc-cfgtool.js':8,'vc-dw.js':8},domMs:2500,loadMs:4000,reads:20,bigTabMs:1200,bigLoadMs:4000};
let pass=0,fail=0;const warn=[];
const ok=(c,msg,extra)=>{if(c){pass++;console.log('  ✓ '+msg)}else{fail++;console.log('  ✗ '+msg+(extra!==undefined?' → '+JSON.stringify(extra):''))}};

// Quán ăn mẫu đã duyệt, lưu sẵn trong bản chạy thử
const QUAN=()=>{localStorage.vc_quan_s='0909111222';localStorage.vc_quan=JSON.stringify({L:[{id:'Q1',ph:'0909111222',n:'Cơm tấm Ba Ghiền',own:'Ba',addr:'84 Đặng Văn Ngữ, Phú Nhuận',gp:[10.79,106.67],loai:'Cơm',mota:'',hrs:[0,1,2,3,4,5,6].map(()=>[[480,1260]]),bank:{ten:'Vietcombank',so:'00710001',chu:'BA'},img:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGO4/+IOAAVNAqRW9JQaAAAAAElFTkSuQmCC',st:'ok',pct:15,ky:'tuan',dy:{t:1,pct:15,ky:'tuan'},t:1,menu:[{id:'M1',n:'Cơm sườn bì chả',d:'Có canh',p:55000,g:'Cơm phần'},{id:'M2',n:'Trà đá',p:5000,g:'Nước',het:-1}]}]})};
// Mục Đồ ăn đang bật, quán mở cả ngày, có địa chỉ nhận món và một đơn chờ quán nhận
const DOAN=()=>{const x=JSON.parse(localStorage.vc_quan);x.cfg={dk:1,pct:15,ky:'tuan',kh:1,xa:10};x.L[0].hrs=x.L[0].hrs.map(()=>[[0,1439]]);x.L[0].menu[0].cb=[{n:'Vừa',p:0},{n:'Lớn',p:10000}];x.L[0].menu[0].tc=[{n:'Trứng ốp la',p:5000}];localStorage.vc_quan=JSON.stringify(x);localStorage.vc_dcda=JSON.stringify({a:'12 Lê Lợi, Quận 1',p:[10.8,106.68]});localStorage.vc_gio=JSON.stringify({q:'Q1',n:'Cơm tấm Ba Ghiền',M:[{id:'M1',n:'Cơm sườn bì chả',p:65000,sl:2,cb:'Lớn',tc:['Trứng ốp la'],gc:'ít cơm'}]});
  const t=Date.now(),o={id:'VC777001',t,uid:'0909123456',sn:'Cơm tấm Ba Ghiền',sp:'0909111222',from:'84 Đặng Văn Ngữ, Phú Nhuận',to:'12 Lê Lợi, Quận 1',drops:['12 Lê Lợi, Quận 1'],rcv:[{n:'Lan',p:'0909123456'}],otp:['1234'],what:'Đồ ăn: 2 Cơm sườn bì chả',vid:'bike',veh:'Xe máy',km:2.1,lines:[['Cước',19000]],sub:19000,total:19000,pay:'Chuyển khoản',pre:1,gk:1,gp:[[10.79,106.67],[10.8,106.68]],geo:{a:[10.79,106.67],b:[10.8,106.68]},manual:true,s:0,ts:[t],drv:null,chat:[],fd:{q:'Q1',n:'Cơm tấm Ba Ghiền',ma:'7001',mon:[{id:'M1',n:'Cơm sườn bì chả',p:65000,sl:2,cb:'Lớn',tc:['Trứng ốp la'],gc:'ít cơm'}],tien:130000,pct:15,st:'cho',t}};
  localStorage.vc_orders=JSON.stringify([o,...JSON.parse(localStorage.vc_orders||'[]')])};
const DA=[['danh sách',async p=>{await p.click('[data-svc=food]');await p.waitForSelector('.da-q')}],['quán',async p=>{await p.click('.da-q');await p.waitForSelector('.da-m')}],['chọn món',async p=>{await p.click('.da-m');await p.waitForSelector('#daOk')}],['giỏ',async p=>{await p.keyboard.press('Escape');await p.click('.da-bar');await p.waitForSelector('[data-da=dat]:not([disabled])')}],['địa chỉ',async p=>{await p.click('[data-da=dc]');await p.waitForSelector('#daX')}],['theo dõi',async p=>{await p.keyboard.press('Escape');await p.evaluate(()=>{VC.updOrder('VC777001',o=>{o.fd.st='lam';o.fd.nT=Date.now()});orders=VC.orders();track('VC777001')});await p.waitForSelector('#daQr')}]];
const daMo=async p=>{await p.goto(U+'index.html');await p.evaluate(QUAN);await p.evaluate(DOAN);await p.reload();await p.waitForSelector('[data-svc=food]:not(.hide)')};
(async()=>{
  console.log('1. Kích thước file');
  for(const [f,kb] of Object.entries(BUDGET.kb)){const n=fs.statSync(path.join(ROOT,f)).size/1024;ok(n<=kb,`${f}: ${Math.round(n)} KB (ngân sách ${kb} KB)`)}
  // Tổng tải lần đầu khi máy chủ nén gzip (trang + mọi file JS nạp ngay): đây là số byte điện thoại thật sự tải trên mạng 3G
  {const zlib=require('zlib'),GZ={'index.html':170,'driver.html':180,'admin.html':206,'track.html':80,'quan.html':90};
   for(const [f,kb] of Object.entries(GZ)){const h=fs.readFileSync(path.join(ROOT,f),'utf8'),S=[...h.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)].map(m=>m[1]).filter(x=>!/^https?:/.test(x));
     let n=zlib.gzipSync(h,{level:5}).length;for(const x of S)n+=zlib.gzipSync(fs.readFileSync(path.join(ROOT,x)),{level:5}).length;n/=1024;
     ok(n<=kb,`${f} tải lần đầu (nén, ${S.length} file JS): ${Math.round(n)} KB (ngân sách ${kb} KB)`)}}

  const b=await chromium.launch(),ERR=[];
  // Ô bản đồ OpenStreetMap: kiểm thử không tải từ máy chủ thật, trả ô màu nền thay thế
  {const _nc=b.newContext.bind(b),TILE=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGO4/+IOAAVNAqRW9JQaAAAAAElFTkSuQmCC','base64');b.newContext=async o=>{const g=o&&o.__gates;if(g){o={...o};delete o.__gates}const c=await _nc(o);await c.route(/tile\.openstreetmap\.org/,r=>r.fulfill({status:200,contentType:'image/png',body:TILE}));if(!g)await require('./gates-off.js')(c);return c}}
  const open=async(f,setup,tour)=>{const ctx=await b.newContext({viewport:{width:390,height:844}});
    if(!tour)await ctx.addInitScript(()=>{try{localStorage.vc_tour_c=localStorage.vc_tour_c||'1';localStorage.vc_tour_d=localStorage.vc_tour_d||'1'}catch(e){}});const p=await ctx.newPage();p.on('pageerror',e=>ERR.push(f+': '+e.message));
    // Đo 3 lần (lần đầu và 2 lần tải lại), lấy số giữa: máy GitHub đôi khi chậm đột xuất một lần, số giữa không bị lệch theo
    const L=[],D=[],mid=A=>A.slice().sort((x,y)=>x-y)[1];
    for(let i=0;i<3;i++){const t0=Date.now();if(i)await p.reload({waitUntil:'load'});else await p.goto(U+f,{waitUntil:'load'});L.push(Date.now()-t0);
      D.push(await p.evaluate(()=>{const n=performance.getEntriesByType('navigation')[0];return n?Math.round(n.domContentLoadedEventEnd):0}))}
    const load=mid(L),dom=mid(D);
    await p.waitForTimeout(1200);if(setup){await setup(p);await p.waitForTimeout(800)}return {p,load,dom}};
  const axe=async(p,name)=>{await p.evaluate(AXE+';0'); // nạp qua trình gỡ lỗi: trang giới thiệu có CSP cấm script viết thẳng trong trang
    const r=await p.evaluate(async()=>{
      // Chữ nhấp nháy (nhay): dừng ở từng màu chính rồi đo, đủ cả hai màu; không đo nhịp mờ chớp qua
      const N=document.getAnimations().filter(a=>/^nhayO?$/.test(a.animationName)),dung=t=>N.forEach(a=>{a.pause();a.currentTime=t});dung(0);const x=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']},resultTypes:['violations']});if(N.length){dung(1200);x.violations.push(...(await axe.run({include:[['label[for=from]'],['label[for=to]'],['.rnh'],['#rider'],['#mode']]},{runOnly:['color-contrast'],resultTypes:['violations']})).violations);N.forEach(a=>a.play())}
      return x.violations.map(v=>({id:v.id,impact:v.impact,help:v.help,n:v.nodes.length,at:v.nodes.slice(0,3).map(n=>n.target.join(' '))}))});
    const bad=r.filter(v=>v.impact==='critical'||v.impact==='serious');
    r.filter(v=>!bad.includes(v)).forEach(v=>warn.push(`${name}: [${v.impact}] ${v.id} (${v.n}) ${v.help}`));
    ok(!bad.length,`${name}: không có lỗi truy cập nghiêm trọng`,bad);return r};

  console.log('2. Khả năng truy cập và tốc độ tải');
  const pages=[
    ['app khách: trang đặt','index.html'],
    ...['mở màn hình','có phiếu','cài đặt'].map((n,i)=>['trợ lý AI: '+n,'index.html',async p=>{await p.evaluate(()=>document.getElementById('aiGo').click());await p.waitForSelector('#aiP');if(i===1)await p.evaluate(async()=>{await VC.ai.V.capNhat({service:'di_xe',pickup:'Chợ Bến Thành',dropoff:'Landmark 81',passengers:2});VC.ai.close();await VC.ai.open()});if(i===2)await p.click('#aiMn');await p.waitForTimeout(2300)}]),
    ['app khách: tài khoản','index.html',async p=>{await p.evaluate(()=>{if(typeof show==='function')show('vMe')})}],
    ['app tài xế: đăng nhập','driver.html'],
    ['app tài xế: đơn mới','driver.html',async p=>{for(let i=0;i<3&&!(await p.locator('#demoOtp').count());i++){await p.fill('#ph','0901000001');await p.click('#go');await p.waitForTimeout(600)}await p.fill('#otp',await p.textContent('#demoOtp'));await p.waitForTimeout(1200)}],
    ['quản trị: tạo mật khẩu','admin.html'],
    ['quản trị: tổng quan','admin.html',async p=>{await p.setViewportSize({width:1280,height:900});
      if(await p.locator('#pw2').count()){await p.fill('#pw','matkhau1');await p.fill('#pw2','matkhau1');await p.fill('#ra','abc');await p.fill('#rpin','123456');await p.fill('#rph','0912345678');await p.fill('#rem','a@b.vn');await p.click('#pgo')}
      await p.waitForTimeout(1500)}],
    ['trang theo dõi đơn','track.html?id=VC1&d=0'],
    ['trang quán: đăng nhập','quan.html'],['trang quán: đăng ký','quan.html',async p=>{await p.fill('#ph','0909111222');await p.click('#go');await p.waitForSelector('#demoOtp');await p.fill('#otp',await p.textContent('#demoOtp'));await p.waitForSelector('#f_n')}],['trang quán: đăng ký còn thiếu','quan.html',async p=>{await p.fill('#ph','0909111222');await p.click('#go');await p.waitForSelector('#demoOtp');await p.fill('#otp',await p.textContent('#demoOtp'));await p.waitForSelector('#f_n');await p.click('#gui');await p.waitForSelector('.thieu')}],['trang quán: thực đơn','quan.html',async p=>{await p.evaluate(QUAN);await p.reload();await p.waitForSelector('#nav:not(.hide)');await p.click('#nav [data-t="mon"]')}],
    ...DA.map(([n],i)=>['đồ ăn: '+n,'index.html',async p=>{await daMo(p);for(const [,f] of DA.slice(0,i+1))await f(p)}]),['trang quán: có đơn','quan.html',async p=>{await p.evaluate(QUAN);await p.evaluate(DOAN);await p.goto(U+'quan.html?t=don');await p.waitForSelector('[data-don]')}],['trang báo giá nhanh','bao-gia.html'],['trang hỏi đáp','hoi-dap.html'],['trang tình trạng','tinh-trang.html'],['trang tiếng Trung','zh.html'],['trang tài liệu API','api.html'],
    ['app khách: hướng dẫn lần đầu','index.html',async p=>{await p.waitForSelector('#tour [role=dialog]')},1],
    ['app tài xế: hướng dẫn lần đầu','driver.html',async p=>{for(let i=0;i<3&&!(await p.locator('#demoOtp').count());i++){await p.fill('#ph','0901000001');await p.click('#go');await p.waitForTimeout(600)}await p.fill('#otp',await p.textContent('#demoOtp'));await p.waitForSelector('#tour [role=dialog]')},1],
    ['app tài xế: tab Tiền (ca trực)','driver.html',async p=>{for(let i=0;i<3&&!(await p.locator('#demoOtp').count());i++){await p.fill('#ph','0901000001');await p.click('#go');await p.waitForTimeout(600)}await p.fill('#otp',await p.textContent('#demoOtp'));await p.waitForSelector('nav:not(.hide)');await p.click('[data-t="earn"]');await p.waitForSelector('#shift')}],
    ['quản trị: nhật ký','admin.html',async p=>{await p.setViewportSize({width:1280,height:900});
      if(await p.locator('#pw2').count()){await p.fill('#pw','matkhau1');await p.fill('#pw2','matkhau1');await p.fill('#ra','abc');await p.fill('#rpin','123456');await p.fill('#rph','0912345678');await p.fill('#rem','a@b.vn');await p.click('#pgo')}
      await p.waitForSelector('#tabs:not(.hide)');await p.evaluate(()=>{VC.audit('Khoá tài xế','Khoa (D10)','Đang hoạt động','Đã khoá')});await p.click('[data-tab="log"]');await p.waitForSelector('#lgT')}],
  ];
  for(const [name,f,setup,tour] of pages){const {p,load,dom}=await open(f,setup,tour);
    ok(dom<=BUDGET.domMs,`${name}: sẵn sàng sau ${dom} ms (số giữa của 3 lần, ngân sách ${BUDGET.domMs} ms)`);
    ok(load<=BUDGET.loadMs,`${name}: tải xong sau ${load} ms (số giữa của 3 lần, ngân sách ${BUDGET.loadMs} ms)`);
    await axe(p,name);await p.context().close()}
  // Chế độ tối: độ tương phản chữ
  {const c2=await b.newContext({viewport:{width:390,height:844},colorScheme:'dark'}),p=await c2.newPage();p.on('pageerror',e=>ERR.push('dark: '+e.message));
   await c2.addInitScript(()=>{try{for(const k of ['vc_tour_c','vc_tour_d'])localStorage.setItem(k,'1')}catch(e){}});
   await p.goto(U+'index.html');await p.waitForTimeout(1200);await axe(p,'app khách: chế độ tối');
   // Bản đồ chọn điểm (nạp vc-map.js khi mở) ở chế độ tối
   await p.click('#mapPickB');await p.waitForSelector('#mpM svg.mpk');await p.waitForFunction(()=>!document.getAnimations().some(x=>x.animationName==='up'&&x.playState==='running')); // đợi bảng hiện dần xong, đo giữa chừng thì chữ còn mờ
   await axe(p,'app khách: bản đồ chọn điểm, chế độ tối');
   // Tab Tiền của tài xế (thẻ thuế) ở chế độ tối
   const d=await c2.newPage();d.on('pageerror',e=>ERR.push('dark driver: '+e.message));await d.goto(U+'driver.html');await d.waitForSelector('#ph');
   for(let i=0;i<3&&!(await d.locator('#demoOtp').count());i++){await d.fill('#ph','0901000001');await d.click('#go');await d.waitForTimeout(600)}await d.fill('#otp',await d.textContent('#demoOtp'));
   await d.waitForSelector('nav [data-t="earn"]');await d.evaluate(()=>{for(const k of ['vc_tour_d'])localStorage.setItem(k,'1');document.getElementById('tour')?.remove()});await d.click('nav [data-t="earn"]');await d.waitForTimeout(500);await axe(d,'app tài xế: tab Tiền (thuế), chế độ tối');
   const g=await c2.newPage();g.on('pageerror',e=>ERR.push('dark quan: '+e.message));await g.goto(U+'quan.html');await g.evaluate(QUAN);await g.reload();for(const t of ['quan','don','tien','mon','hoso']){await g.click(`#nav [data-t="${t}"]`);await g.waitForTimeout(300);await axe(g,'trang quán: '+t+', chế độ tối')}
   await daMo(g);for(const [n,f] of DA){await f(g);await g.waitForTimeout(400);await axe(g,'đồ ăn: '+n+', chế độ tối')}await g.goto(U+'quan.html?t=don');await g.waitForSelector('[data-don]');await g.waitForTimeout(300);await axe(g,'trang quán: có đơn, chế độ tối');
   // Quản trị: báo cáo thuế và ô tìm nhanh đang mở, chế độ tối
   const a=await c2.newPage();a.on('pageerror',e=>ERR.push('dark admin: '+e.message));await a.setViewportSize({width:1280,height:900});await a.goto(U+'admin.html');await a.waitForSelector('#pw');
   await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForSelector('#tabs:not(.hide)');
   await a.click('[data-tab="rep"]');await a.waitForTimeout(400);await a.fill('#qs','Minh');await a.waitForSelector('#qsL:not(.hide)');await axe(a,'quản trị: báo cáo thuế và tìm nhanh, chế độ tối');
   await c2.close()}
  // Thẻ mới (về nhà, sức khoẻ hệ thống, chạy xe không, cấu hình về nhà): chế độ sáng và tối
  for(const cs of ['light','dark']){const L=cs==='dark'?', chế độ tối':'',c=await b.newContext({viewport:{width:390,height:844},colorScheme:cs});
   await c.addInitScript(()=>{try{for(const k of ['vc_tour_c','vc_tour_d'])localStorage.setItem(k,'1')}catch(e){}});
   const d=await c.newPage();d.on('pageerror',e=>ERR.push('new cards driver: '+e.message));await d.goto(U+'driver.html');await d.waitForSelector('#ph');
   await d.evaluate(()=>{localStorage.vc_settings=JSON.stringify({...JSON.parse(localStorage.vc_settings||'{}'),sim:false});const D=VC.drivers(),x=D.find(y=>y.id==='D1');x.on=true;
     x.home={pts:[{n:'Nhà',p:[10.803,106.735]},{n:'Bãi xe',p:[10.7725,106.698]}],cur:0,r:5,on:false,auto:'17:00'};VC.saveDrivers(D);localStorage.setItem(VC.K.dsess,JSON.stringify('D1'))});
   await d.reload();await d.waitForSelector('nav:not(.hide)');await d.click('[data-t="me"]');await d.waitForSelector('#homeCard');await axe(d,'app tài xế: thẻ nhận chuyến về nhà'+L);
   await d.evaluate(()=>{const D=VC.drivers();D.find(y=>y.id==='D1').home.on=true;VC.saveDrivers(D)});await d.click('[data-t="new"]');await d.waitForSelector('#homeBar');await axe(d,'app tài xế: tab Cuốc mới đang về nhà'+L);
   const a=await c.newPage();a.on('pageerror',e=>ERR.push('new cards admin: '+e.message));await a.setViewportSize({width:1280,height:900});await a.goto(U+'admin.html');await a.waitForSelector('#pw');
   await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');await a.click('#pgo');await a.waitForSelector('#tabs:not(.hide)');
   await a.evaluate(()=>{const n=Date.now(),L=VC.orders(),b={uid:'0909123456',sn:'Khách',sp:'0909123456',from:'Bến Thành',to:'Thảo Điền',drops:['Thảo Điền'],vid:'bike',total:40000,sub:40000,lines:[['Cước',40000]],pay:'Tiền mặt'},
     mk=(id,h,ga,gb,x)=>{const t=n-h*36e5;return {...b,id,t,s:4,dId:'D1',drv:['Minh','59X1','0901','D1'],ts:[t,t+6e4,t+12e4,t+18e4,t+24e4],gp:[ga,gb],...x}};
     L.unshift(mk('AX3',6,[10.7725,106.698],[10.79,106.72]),mk('AX4',7,[10.7725,106.698],[10.79,106.72]),mk('AX1',5,[10.7725,106.698],[10.729,106.719]),mk('AX2',4,[10.75,106.70],[10.795,106.7218],{hm:0.4,hmOff:4000,hmTx:1000,hmT:n}));VC.saveOrders(L);VC.EX.veNha.giamPhanTram=10;VC.EX.veNha.ngayToiDa=3500});
   await a.click('[data-tab="dash"]');await a.waitForSelector('#hmToday [role=progressbar]');await axe(a,'quản trị: thẻ giảm thuận đường hôm nay (đã chạm mức)'+L);
   await a.click('[data-tab="rep"]');await a.waitForSelector('#emptyDisc');await a.waitForSelector('#busyT');
   await a.evaluate(()=>document.getElementById('pRep').insertAdjacentHTML('afterbegin',`<div class="card" id="oldRep" role="status"><p style="margin:0">🗄️ Máy này còn thiếu khoảng <b>12</b> đơn cũ hơn 60 ngày (đang nằm trên máy chủ).</p><button class="btn b1 sm" id="oldRepGo" style="margin-top:8px">Tải hết đơn cũ</button></div>`));await axe(a,'quản trị: thẻ chạy xe không, khu đông khách'+L);
   await a.evaluate(async()=>{document.querySelector('[data-tab="sec"]').click();const n=Date.now(),D=864e5,el=document.getElementById('pSec');el.insertAdjacentHTML('afterbegin','<div id="hlBox"></div>');
     VC.srv.stor=async()=>({t:n,up:9*D,bakT:n-5*36e5,chk:{ok:true},old:{t:n-2*36e5,name:'nvc-2026-12-01.db.gz',ok:false,msg:'file is not a database',of:7},dl:n-10*D,free:30e9,total:80e9,cert:{exp:n+10*D,days:10,host:'nvc68.com'},off:{ok:false,t:n,last:n-3*D,err:'x'},offT:{ok:true,t:n-D,msg:'mở được'},cerr:{n:3,k:1,old:2,oldN:5,av:'2.26.0',top:[{id:'a|b|1',m:'x is not defined',pg:'driver.html',src:'driver.html',ln:812,n:3,v:'2.25.0',ua:['Chrome 120 · Android'],again:true}]}});
     await VC.sec.health(document.getElementById('hlBox'),{noex:[],stale:60,staff:[{u:'cskh',role:'cs',totp:false,last:n-45*D}]},[{u:'chu'}])});
   await a.waitForSelector('#hlErr');ok(/Đã tự ẩn 2 lỗi \(5 lần\) chỉ gặp ở bản cũ, từ lúc có bản 2\.26\.0/.test(await a.textContent('#hlOld')),'thẻ sức khoẻ: ghi số lỗi tự ẩn vì chỉ gặp ở bản cũ'+L);await axe(a,'quản trị: thẻ sức khoẻ hệ thống'+L);
   // Mọi tab quản trị khi đã có đơn mẫu (lỗi tương phản thường chỉ lộ ra khi có nhãn, bảng, nút trong dòng)
   {const bad={};for(const t of await a.locator('#tabs button').all()){const k=await t.getAttribute('data-tab');if(k==='price')continue;await t.click();await a.waitForTimeout(350);
      for(const s of await a.locator('main:not(.hide) details summary').all())await s.click().catch(()=>{});await a.addScriptTag({content:AXE});
      const r=await a.evaluate(async()=>(await axe.run(document.querySelector('main:not(.hide)')||document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']},resultTypes:['violations']})).violations.filter(v=>v.impact==='critical'||v.impact==='serious').map(v=>v.id+' ('+v.nodes.length+') '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(', ')));
      if(r.length)bad[k]=r}
    ok(!Object.keys(bad).length,'quản trị: mọi tab khi có đơn mẫu, không có lỗi truy cập nghiêm trọng'+L,bad)}
   // Viền khi chọn bằng bàn phím: mọi nút, ô nhập, liên kết trong từng tab phải có viền (outline hoặc box-shadow) nhìn thấy được
   {const miss={};let n=0;for(const t of await a.locator('#tabs button').all()){const k=await t.getAttribute('data-tab');await t.click();await a.waitForTimeout(250);await t.focus();await a.keyboard.press('Tab'); // chế độ bàn phím
      const r=await a.evaluate(()=>{const F='a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])',m=document.querySelector('main:not(.hide)'),out=[];let n=0;
        for(const e of m?m.querySelectorAll(F):[]){if(!e.getClientRects().length||getComputedStyle(e).visibility==='hidden')continue;n++;e.focus();if(document.activeElement!==e)continue;const s=getComputedStyle(e);
          const v=(s.outlineStyle!=='none'&&parseFloat(s.outlineWidth)>=1)||(s.boxShadow&&s.boxShadow!=='none');if(!v)out.push(e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(e.className&&typeof e.className==='string'?'.'+e.className.trim().split(/\s+/).join('.'):'')+' "'+(e.textContent||e.value||'').trim().slice(0,20)+'"')}return {n,out:[...new Set(out)].slice(0,8)}});
      n+=r.n;if(r.out.length)miss[k]=r.out}
    ok(n>100&&!Object.keys(miss).length,`quản trị: ${n} nút, ô nhập, liên kết ở mọi tab đều có viền khi chọn bằng bàn phím`+L,miss)}
   await a.click('[data-tab="price"]');await a.waitForTimeout(400);await a.evaluate(()=>{document.getElementById('out').classList.remove('hide');document.getElementById('cfgSrvBox').classList.remove('hide')});await axe(a,'quản trị: bảng giá (cấu hình về nhà, lưu lên máy chủ)'+L);
   await c.close()}
  // Dữ liệu lớn: 5.000 đơn, 1.000 khách. Trang quản trị chuyển tab, app khách và app tài xế mở vẫn nhanh
  console.log('3. Dữ liệu lớn (5.000 đơn, 1.000 khách)');
  {const c3=await b.newContext({viewport:{width:1280,height:900}});
   // Đếm số lần đọc kho đơn/khách: vẽ một tab không được đọc lại kho cho từng dòng (lỗi từng làm tab Cuốc mới mất 14 giây)
   // Đồng hồ nền (setInterval) vẽ lại khi dữ liệu đổi có thể rơi đúng lúc đang đo một lần bấm tab: phần đọc đó không tính vào lần bấm
   await c3.addInitScript(()=>{const si=window.setInterval;window.setInterval=(f,...a)=>si(typeof f==='function'?function(...x){window.__T=1;try{return f.apply(this,x)}finally{window.__T=0}}:f,...a)});
   await c3.addInitScript(()=>{const g=Storage.prototype.getItem;window.__R=0;Error.stackTraceLimit=30;Storage.prototype.getItem=function(k){if(k==='vc_orders'||k==='vc_users'){if(/\bawatch\b/.test(new Error().stack))window.__W=(window.__W||0)+1;else if(!window.__T)window.__R++}return g.call(this,k)}});await c3.addInitScript(()=>{try{for(const k of ['vc_tour_c','vc_tour_d'])localStorage.setItem(k,'1')}catch(e){}});
   const a=await c3.newPage();a.on('pageerror',e=>ERR.push('big admin: '+e.message));await a.goto(U+'admin.html');await a.waitForSelector('#pw');
   await a.evaluate(()=>{const now=Date.now(),Us={},O=[],A=['Quận 1','Quận 3','Quận 5','Quận 7','Bình Thạnh','Thủ Đức','Gò Vấp','Tân Bình'];
     for(let i=0;i<1000;i++){const ph='09'+String(10000000+i).padStart(8,'0');Us[ph]={ph,n:'Khách '+i,t:now-400*864e5+i*3e5,ref:'VC'+(100000+i),saved:[],pays:{wallet:0,links:[],cards:[],def:'Tiền mặt',tx:[]},vouchers:[],inbox:[],chat:[]}}
     const ps=Object.keys(Us);for(let i=0;i<5000;i++){const t=now-i*1.7e6,cx=i%13===0,a=A[i%8],b=A[(i*3)%8],D='D'+(1+i%10);
       O.push({id:'VC'+(700000+i),t,uid:ps[i%1000],sn:'Khách '+(i%1000),sp:ps[i%1000],from:`${i} Lê Lợi, ${a}`,to:`${i} Trần Phú, ${b}`,drops:[`${i} Trần Phú, ${b}`],rcv:[{n:'Người nhận',p:'0912345678'}],what:'Tài liệu',vid:'bike',veh:'Xe máy',km:5,
         total:30000+i%7*5000,sub:30000,lines:[['Cước',30000]],pay:'Tiền mặt',s:cx?0:4,cancel:cx?{t,why:'Đổi ý',by:'Khách'}:undefined,ts:cx?[t]:[t,t+3e5,t+9e5,t+1.2e6,t+2.4e6],
         dId:cx?undefined:D,drv:cx?undefined:['Tài xế','59-X1','0901000001',D],rate:!cx&&i%3===0?{star:5,tags:[],tip:0,msg:''}:undefined})}
     localStorage.vc_users=JSON.stringify(Us);localStorage.vc_orders=JSON.stringify(O)});
   await a.reload();await a.waitForSelector('#pw');await a.fill('#pw','matkhau1');await a.fill('#pw2','matkhau1');await a.fill('#ra','abc');await a.fill('#rpin','123456');await a.fill('#rph','0912345678');await a.fill('#rem','a@b.vn');
   await a.click('#pgo');await a.waitForSelector('#tabs:not(.hide)');
   for(const tb of ['ord','disp','cus','drv','tk','rep','bak','dash']){await a.waitForLoadState('networkidle');await a.waitForTimeout(400); // chờ tệp tải xong và phần vẽ chậm của tab trước xong, khỏi tính nhầm sang tab này
     const [ms,n]=await a.evaluate(async tb=>{window.__R=0;const t0=performance.now();document.querySelector(`[data-tab="${tb}"]`).click();await new Promise(r=>requestAnimationFrame(()=>setTimeout(r)));return [Math.round(performance.now()-t0),window.__R]},tb);
     ok(ms<=BUDGET.bigTabMs&&n<=BUDGET.reads,`quản trị, tab ${tb}: vẽ xong sau ${ms} ms (ngân sách ${BUDGET.bigTabMs} ms), đọc kho ${n} lần (tối đa ${BUDGET.reads})`)}
   // Bộ canh thông báo chạy nền 2 giây một lần, đếm riêng (có thể rơi trúng lúc vẽ tab)
   {const n=await a.evaluate(()=>{window.__W=0;awatch();return window.__W});ok(n>0&&n<=5,`quản trị: mỗi lượt canh thông báo đọc kho ${n} lần (tối đa 5)`)}
   ok(await a.evaluate(()=>document.querySelectorAll('#pOrd tbody tr').length<=60),'tab Đơn hàng chỉ vẽ 50 đơn đầu (không vẽ cả 5.000 đơn)');
   for(const [f,sel] of [['index.html','#go'],['driver.html','#ph']]){const p=await c3.newPage();p.on('pageerror',e=>ERR.push('big '+f+': '+e.message));const t0=Date.now();await p.goto(U+f);await p.waitForSelector(sel);const ms=Date.now()-t0;
     ok(ms<=BUDGET.bigLoadMs,`${f} mở với dữ liệu lớn sau ${ms} ms (ngân sách ${BUDGET.bigLoadMs} ms)`);await p.close()}
   // Tài xế ~500 chuyến, khách có 2.000 đơn: chuyển tab trong app vẫn nhanh
   await a.evaluate(()=>{const O=JSON.parse(localStorage.vc_orders);for(let i=0;i<2000;i++)O[i].uid='0910000000';localStorage.vc_orders=JSON.stringify(O);localStorage.setItem(VC.K.sess,JSON.stringify('0910000000'));localStorage.setItem(VC.K.dsess,JSON.stringify('D1'))});
   for(const [f,ready,tabs] of [['driver.html','#nav:not(.hide)',['new','run','earn','me']],['index.html','nav',['vOrders','vMe','vBook']]]){const p=await c3.newPage();p.on('pageerror',e=>ERR.push('big '+f+': '+e.message));await p.goto(U+f);await p.waitForSelector(ready);await p.waitForTimeout(800);
     for(const t of tabs){const [ms,n]=await p.evaluate(async sel=>{window.__R=0;const t0=performance.now();document.querySelector(sel).click();await new Promise(r=>requestAnimationFrame(()=>setTimeout(r)));return [Math.round(performance.now()-t0),window.__R]},f==='driver.html'?`[data-t="${t}"]`:`[data-v="${t}"]`);
       ok(ms<=BUDGET.bigTabMs&&n<=BUDGET.reads,`${f}, tab ${t}: vẽ xong sau ${ms} ms (ngân sách ${BUDGET.bigTabMs} ms), đọc kho ${n} lần`)}await p.close()}
   // Tài xế bật "về nhà" khi có 500 cuốc đang chờ: tab Đơn mới vẫn nhanh (tính cùng đường cho từng cuốc)
   {const p=await c3.newPage();p.on('pageerror',e=>ERR.push('big home: '+e.message));await p.goto(U+'driver.html');await p.waitForSelector('#nav:not(.hide)');
    await p.evaluate(()=>{const O=VC.orders(),b=O.find(o=>o.gp&&o.gp.length===2)||O[0],now=Date.now(),A=[];for(let i=0;i<500;i++){const la=10.70+(i%50)/300,lo=106.62+Math.floor(i/50)/80;
      A.push({...b,id:'HQ'+i,t:now-i*1e3,s:0,dId:'',drv:null,cancel:false,manual:true,want:'',at:0,pool:'',drops:['x'],gp:[[la,lo],[la+0.03,lo+0.02]],ts:[now]})}VC.saveOrders([...A,...O]);
      const D=VC.drivers(),x=D.find(y=>y.id==='D1');x.on=true;x.home={pts:[{n:'Nhà',p:[10.85,106.77]}],cur:0,on:true,r:5};VC.saveDrivers(D)});
    await p.click('[data-t="me"]');await p.waitForTimeout(300);
    const ms=await p.evaluate(async()=>{const t0=performance.now();document.querySelector('[data-t="new"]').click();await new Promise(r=>requestAnimationFrame(()=>setTimeout(r)));return Math.round(performance.now()-t0)});
    const n=await p.evaluate(()=>document.querySelectorAll('#homeBar').length+':'+document.querySelectorAll('.job').length);
    ok(ms<=BUDGET.bigTabMs&&n==='1:30',`driver.html, tab Đơn mới khi đang về nhà với 500 cuốc chờ: vẽ xong sau ${ms} ms (ngân sách ${BUDGET.bigTabMs} ms)`,n);await p.close()}
   await c3.close()}
  // Bàn phím ở app khách và app tài xế: nhấn Tab đi hết từng màn. Chỗ đang chọn phải nhìn thấy được (không lọt vào khung đã đóng, phần bị ẩn) và có viền
  for(const dark of [false,true]){const L=dark?', chế độ tối':'',ctx=await b.newContext({viewport:{width:390,height:844},colorScheme:dark?'dark':'light'});
   await ctx.addInitScript(()=>{try{localStorage.vc_tour_c='1';localStorage.vc_tour_d='1'}catch(e){}});const p=await ctx.newPage();p.on('pageerror',e=>ERR.push('tab: '+p.url().split('/').pop()+' '+e.message+' @ '+(e.stack||'').split('\n')[1]));
   const FOC=()=>p.evaluate(()=>{const e=document.activeElement;if(!e||e===document.body||e===document.documentElement)return null;let vis=!!e.getClientRects().length;
     for(let x=e;x&&vis;x=x.parentElement){const c=getComputedStyle(x);if(c.display==='none'||c.visibility==='hidden'||x.inert||x.getAttribute('aria-hidden')==='true')vis=false}
     const s=getComputedStyle(e),ring=(s.outlineStyle!=='none'&&parseFloat(s.outlineWidth)>=1)||(!!s.boxShadow&&s.boxShadow!=='none');
     const b=e.getBoundingClientRect();let fx=false;for(let x=e;x&&x!==document.body;x=x.parentElement){const p=getComputedStyle(x).position;if(p==='fixed'||p==='sticky'){fx=true;break}}
     let sl=0;for(let x=e.parentElement;x;x=x.parentElement)sl+=x.scrollLeft||0; // danh sách cuộn ngang: tính vị trí trong danh sách
     return {y:Math.round(b.top+scrollY),x:Math.round(b.left+sl),fx,k:e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(e.dataset&&e.dataset.t?'[data-t='+e.dataset.t+']':'')+' "'+(e.getAttribute('aria-label')||e.textContent||e.value||'').trim().replace(/\s+/g,' ').slice(0,24)+'"',vis,ring}});
   const walk=async(scr,R)=>{await p.waitForTimeout(400);await p.evaluate(()=>{document.activeElement&&document.activeElement.blur&&document.activeElement.blur();scrollTo(0,0);const z=document.createElement('span');z.tabIndex=-1;document.body.prepend(z);z.focus();z.remove()});let first=null,n=0; // bắt đầu nhấn Tab từ đầu trang
     let pv=null;for(let i=0;i<160;i++){await p.keyboard.press('Tab');const f=await FOC();if(!f)continue;if(f.k===first)break;first=first||f.k;n++;
       // Thứ tự: không nhảy ngược lên trên (quá 60 px) hay sang trái trong cùng hàng; phần cố định (đầu trang, thanh dưới) không tính
       if(pv&&!f.fx&&!pv.fx&&f.vis&&(f.y<pv.y-60||(Math.abs(f.y-pv.y)<8&&f.x<pv.x-20)))(R.ord[scr]=R.ord[scr]||[]).push(pv.k+' → '+f.k);if(!f.fx&&f.vis)pv=f;
       if(!f.vis)(R.hid[scr]=R.hid[scr]||[]).push(f.k);else if(!f.ring)(R.ring[scr]=R.ring[scr]||[]).push(f.k)}R.n+=n;(R.c=R.c||{})[scr]=n;await p.evaluate(()=>document.activeElement&&document.activeElement.blur&&document.activeElement.blur())};
   const R={n:0,hid:{},ring:{},ord:{}};
   await p.goto(U+'index.html');await p.waitForTimeout(1200);await walk('khách: đặt',R);
   for(const v of ['vOrders','vMe']){await p.evaluate(v=>show(v),v);await walk('khách: '+v,R)}
   await p.evaluate(()=>show('vBook'));await p.click('#mapPickB');await p.waitForSelector('#mpM svg.mpk');await p.keyboard.press('Escape');await walk('khách: sau khi đóng bản đồ',R);
   // Trang theo dõi đơn (khách mở từ tin nhắn): Tab đi đúng thứ tự, thấy được chỗ đang chọn
   await p.evaluate(()=>{const n=Date.now(),L=VC.orders();L.unshift({id:'VCTAB1',t:n,uid:'0909123456',sn:'A',sp:'0909123456',rn:'B',rp:'0912345678',from:'Chợ Bến Thành, Quận 1',to:'Landmark 81, Bình Thạnh',drops:['Landmark 81, Bình Thạnh'],vid:'bike',veh:'Xe máy',km:5,lines:[['Cước',40000]],sub:40000,total:40000,pay:'Tiền mặt',manual:true,s:2,ts:[n-6e5,n-3e5,n-6e4],dId:'D1',drv:['Minh','51K-123.45','0901000001','D1']});VC.saveOrders(L)});
   await p.goto(U+'track.html?id=VCTAB1');await p.waitForTimeout(1000);await walk('theo dõi đơn',R);
   await p.goto(U+'driver.html');await p.waitForTimeout(1000);await walk('tài xế: đăng nhập',R);
   for(let i=0;i<3&&!(await p.locator('#demoOtp').count());i++){await p.fill('#ph','0901000001');await p.click('#go');await p.waitForTimeout(600)}await p.fill('#otp',await p.textContent('#demoOtp'));await p.waitForTimeout(1200);
   for(const t of ['new','run','earn','me']){await p.click(`[data-t="${t}"]`);await walk('tài xế: '+t,R)}
   await p.click('#bell');await p.waitForTimeout(500);await p.keyboard.press('Escape');await walk('tài xế: sau khi đóng thông báo',R);await p.click('#help');await p.waitForTimeout(500);await p.keyboard.press('Escape');await walk('tài xế: sau khi đóng hướng dẫn',R);
   await p.goto(U+'quan.html');await p.evaluate(QUAN);await p.reload();await p.waitForSelector('#nav:not(.hide)');for(const t of ['quan','don','tien','mon','hoso']){await p.click(`#nav [data-t="${t}"]`);await walk('quán: '+t,R)}
   await daMo(p);for(const [n,f] of DA.slice(0,2)){await f(p);await walk('đồ ăn: '+n,R)}
   const u=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,[...new Set(v)].slice(0,6)]));
   // Trang quản lý: các tab nhiều ô nhập (Bảng giá, Điều phối) cũng đi Tab đúng thứ tự (chỉ chế độ sáng: chế độ tối không đổi thứ tự, đỡ 1 phút CI)
   if(!dark){const Q={n:0,hid:{},ring:{},ord:{}};await p.setViewportSize({width:1280,height:900});await p.goto(U+'admin.html');await p.waitForSelector('#pw');await p.fill('#pw','matkhau1');await p.fill('#pw2','matkhau1');await p.fill('#ra','abc');await p.fill('#rpin','123456');await p.fill('#rph','0912345678');await p.fill('#rem','a@b.vn');
    await p.click('#pgo');await p.waitForSelector('#tabs:not(.hide)');for(const t of ['dash','ord','disp','price','drv','cus','quan','pro','tk','sec','rep','ai','log']){await p.click(`[data-tab="${t}"]`);await walk('quản trị: '+t,Q)}
    ok(Q.n>40&&!Object.keys(Q.ord).length&&!Object.keys(Q.hid).length,`trang quản lý (mọi tab): nhấn Tab qua ${Q.n} chỗ, đi từ trên xuống, trái sang phải, không lọt vào phần ẩn`+L,{ord:u(Q.ord),hid:u(Q.hid)})}
   ok((R.c||{})['theo dõi đơn']>=2,'trang theo dõi đơn: nhấn Tab tới được nút Gọi tài xế, liên kết đặt xe'+L,R.c&&R.c['theo dõi đơn']);
   ok(R.n>40&&!Object.keys(R.hid).length,`app khách, tài xế, trang theo dõi đơn: nhấn Tab qua ${R.n} chỗ, không lần nào lọt vào phần bị ẩn hay khung đã đóng`+L,u(R.hid));
   ok(R.n>40&&!Object.keys(R.ring).length,'app khách, tài xế, trang theo dõi đơn: mọi chỗ chọn bằng Tab đều có viền nhìn thấy được'+L,u(R.ring));
   ok(R.n>40&&!Object.keys(R.ord).length,'app khách, tài xế, trang theo dõi đơn: nhấn Tab đi từ trên xuống, trái sang phải, không nhảy ngược'+L,u(R.ord));await ctx.close()}
  // Màn hình hẹp 320 px (điện thoại nhỏ): trang không tràn ngang, nút không lòi ra ngoài, không bị phần khác che
  {const ctx=await b.newContext({viewport:{width:320,height:640}});await ctx.addInitScript(()=>{try{localStorage.vc_tour_c='1';localStorage.vc_tour_d='1'}catch(e){}});const p=await ctx.newPage(),bad={};let nB=0;p.on('pageerror',e=>ERR.push('320: '+e.message));
   const chk=async scr=>{await p.waitForTimeout(500);const r=await p.evaluate(()=>{const W=document.documentElement.clientWidth,o=[],k=e=>e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+' "'+(e.getAttribute('aria-label')||e.textContent||e.value||'').trim().replace(/\s+/g,' ').slice(0,24)+'"';
     if(document.scrollingElement.scrollWidth>W+1)o.push('trang tràn ngang: rộng '+document.scrollingElement.scrollWidth+' px');
     const sc=e=>{for(let x=e.parentElement;x&&x!==document.body;x=x.parentElement){const c=getComputedStyle(x).overflowX;if(c==='auto'||c==='scroll'||c==='hidden')return true}return false};
     const SB=document.querySelector('#sheet:not(.hide)'),B=[...document.querySelectorAll('button,a[href],input:not([type=hidden]),select,textarea,[role=button]')].filter(e=>{if(!e.getClientRects().length||SB&&!SB.contains(e))return false;for(let x=e;x;x=x.parentElement){const c=getComputedStyle(x);if(c.display==='none'||c.visibility==='hidden'||x.inert||x.getAttribute('aria-hidden')==='true')return false}return getComputedStyle(e).opacity!=='0'}).slice(0,150);
     for(const e of B){e.scrollIntoView({block:'center',inline:'nearest'});const r=e.getBoundingClientRect();if(r.width<4||r.height<4)continue;if((r.right>W+1||r.left<-1)&&!sc(e)){o.push('lòi ra ngoài: '+k(e));continue}
       const x=Math.min(W-2,Math.max(1,r.left+r.width/2)),y=r.top+r.height/2,h=document.elementFromPoint(x,y),lb=e.closest('label');if(!h||h===e||e.contains(h)||h.contains(e)||(lb&&lb.contains(h))||(e.labels&&[...e.labels].some(l=>l.contains(h))))continue;
       if(getComputedStyle(h).pointerEvents==='none')continue;o.push('bị che: '+k(e)+' ← '+k(h))}scrollTo(0,0);return {o,n:B.length}});nB+=r.n;if(r.o.length)bad[scr]=[...new Set(r.o)].slice(0,6)};
   await p.goto(U+'index.html');await p.waitForTimeout(1200);await chk('khách: đặt');await p.fill('#from','Chợ Bến Thành, Quận 1');await p.fill('#to','Landmark 81, Bình Thạnh');await p.locator('#to').blur();await chk('khách: đã có giá');
   for(const v of ['vOrders','vMe']){await p.evaluate(v=>show(v),v);await chk('khách: '+v)}
   await p.goto(U+'driver.html');await p.waitForTimeout(1000);await chk('tài xế: đăng nhập');
   for(let i=0;i<3&&!(await p.locator('#demoOtp').count());i++){await p.fill('#ph','0901000001');await p.click('#go');await p.waitForTimeout(600)}await p.fill('#otp',await p.textContent('#demoOtp'));await p.waitForTimeout(1200);
   for(const t of ['new','run','earn','me']){await p.click(`[data-t="${t}"]`);await chk('tài xế: '+t)}
   await p.goto(U+'quan.html');await p.waitForSelector('#ph');await chk('quán: đăng nhập');await p.evaluate(QUAN);await p.reload();await p.waitForSelector('#nav:not(.hide)');for(const t of ['quan','don','tien','mon','hoso']){await p.click(`#nav [data-t="${t}"]`);if(t==='hoso')await p.click('#gioR');await chk('quán: '+t)}
   await daMo(p);for(const [n,f] of DA){await f(p);await p.waitForTimeout(300);await chk('đồ ăn: '+n)}await p.goto(U+'quan.html?t=don');await p.waitForSelector('[data-don]');await chk('quán: có đơn');
   ok(nB>60&&!Object.keys(bad).length,`màn hình 320 px: app khách, app tài xế, trang quán không tràn ngang, ${nB} nút không lòi ra ngoài hay bị che`,bad);await ctx.close()}
  await b.close();
  ok(!ERR.length,'không có lỗi JavaScript',ERR);
  if(warn.length){console.log('\nLỗi nhẹ (chưa làm thất bại, nên sửa dần):');warn.forEach(w=>console.log('  • '+w))}
  console.log(`\n${pass} đạt, ${fail} lỗi`);process.exit(fail?1:0)})().catch(e=>{console.error(e);process.exit(1)});
