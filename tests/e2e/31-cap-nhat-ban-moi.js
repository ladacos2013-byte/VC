// Mục 31. Cập nhật app lên bản mới với service worker thật: máy đang mở bản cũ, máy chủ đổi bộ nhớ đệm trong sw.js,
// app báo có bản mới, bấm "Tải lại" thì chạy bản mới, dữ liệu còn nguyên, bộ nhớ đệm cũ bị xoá, mất mạng vẫn mở được bản mới.
// Chạy qua tests/e2e.js (ONLY=31 để chạy riêng mục này).
const http=require('http'),fs=require('fs'),path=require('path'),ROOT=path.join(__dirname,'../..');
const TY={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png'};
module.exports=async({nc,phone,ok,until,ERR})=>{
  console.log('31. Cập nhật lên bản mới: không mất dữ liệu');
  // Máy chủ riêng của mục này: ver=1 là bản đang chạy, ver=2 là bản mới (đổi tên bộ nhớ đệm và đánh dấu trang)
  let ver=1;const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]),f=path.join(ROOT,u.endsWith('/')?u+'index.html':u);
    if(!f.startsWith(ROOT)||!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);return r.end()}
    let b=fs.readFileSync(f);const e=path.extname(f);if(u==='/sw.js')b=Buffer.from(String(b).replace(/vc-v\d+/,'vc-thu'+ver));else if(e==='.html')b=Buffer.from(String(b).replace('</head>',`<meta name="ban-thu" content="${ver}"></head>`));
    r.writeHead(200,{'content-type':TY[e]||'application/octet-stream','cache-control':'no-cache'});r.end(b)});
  await new Promise(r=>srv.listen(0,'127.0.0.1',r));const U=`http://localhost:${srv.address().port}/`;
  try{for(const [f,nm] of [['index.html','app khách'],['driver.html','app tài xế']]){ver=1;const ctx=await nc({...phone,__gates:1}),p=await ctx.newPage();p.on('pageerror',e=>ERR.push('31 '+f+': '+e.message));
    const keys=()=>p.evaluate(()=>caches.keys()),mark=()=>p.evaluate(()=>document.querySelector('meta[name="ban-thu"]')?.content);
    await p.goto(U+f);const c1=await until(p,()=>!!navigator.serviceWorker.controller,null,15000);
    ok(c1&&(await keys()).join()==='vc-thu1'&&!(await p.locator('#pwaUpd').count()),nm+': lần đầu cài, chạy ngay, không báo có bản mới',await keys());
    // Dữ liệu của người dùng ở bản cũ: tài khoản, đơn, cài đặt, ảnh trong IndexedDB
    await p.evaluate(async()=>{const A='0909123456',n=Date.now();localStorage.vc_users=JSON.stringify({[A]:{ph:A,n:'Khách Cũ',t:n,ref:'VC1',saved:[{n:'Nhà',a:'12 Lê Lợi, Quận 1'}],pays:{wallet:250000,links:[],cards:[],def:'Ví NVC',tx:[]},vouchers:[],inbox:[],chat:[]}});
      localStorage.setItem(VC.K.sess,JSON.stringify(A));localStorage.setItem(VC.K.set,JSON.stringify({...VC.settings(),theme:'dark'}));
      const L=VC.orders();L.unshift({id:'VCGIU1',t:n,uid:A,sn:'Khách Cũ',sp:A,from:'Chợ Bến Thành, Quận 1',to:'Landmark 81, Bình Thạnh',drops:['Landmark 81, Bình Thạnh'],vid:'bike',veh:'Xe máy',km:6,lines:[['Cước',38000]],sub:38000,total:38000,pay:'Tiền mặt',manual:true,s:0,ts:[n]});VC.saveOrders(L);
      await new Promise((r,j)=>{const q=indexedDB.open('thu-giu',1);q.onupgradeneeded=()=>q.result.createObjectStore('a');q.onsuccess=()=>{const t=q.result.transaction('a','readwrite');t.objectStore('a').put('anh','k');t.oncomplete=()=>{q.result.close();r()};t.onerror=j}})});
    await p.reload();await p.waitForTimeout(1200);
    // Máy chủ lên bản mới; app đang mở tự kiểm tra (reg.update chạy mỗi 30 phút)
    ver=2;await p.evaluate(()=>navigator.serviceWorker.getRegistration().then(r=>r.update()));
    const bar=await until(p,()=>!!document.getElementById('pwaUpd'),null,20000),m0=await mark();
    ok(bar&&m0==='1'&&(await keys()).includes('vc-thu1'),nm+': có bản mới thì báo, chưa tự tải lại, bản đang mở vẫn chạy',{bar,m0,k:await keys()});
    await p.evaluate(()=>{window.__cu=1});await p.locator('#pwaUpd button').last().click();
    const re=await until(p,()=>!window.__cu&&document.querySelector('meta[name="ban-thu"]')?.content==='2'&&!!window.VC&&document.readyState==='complete',null,20000);await p.waitForTimeout(1500);
    ok(re&&(await keys()).join()==='vc-thu2'&&!(await p.locator('#pwaUpd').count()),nm+': bấm Tải lại thì chạy bản mới, bộ nhớ đệm cũ bị xoá, không báo lại lần nữa',{re,k:await keys()});
    const d=await p.evaluate(async()=>({u:JSON.parse(localStorage.vc_users)['0909123456'],s:JSON.parse(localStorage.getItem(VC.K.sess)),o:VC.orders().find(x=>x.id==='VCGIU1'),th:VC.settings().theme,
      i:await new Promise(r=>{const q=indexedDB.open('thu-giu',1);q.onsuccess=()=>{const g=q.result.transaction('a').objectStore('a').get('k');g.onsuccess=()=>r(g.result)}})}));
    ok(d.u&&d.u.n==='Khách Cũ'&&d.u.pays.wallet===250000&&d.u.saved.length===1&&d.s==='0909123456'&&d.o&&d.o.total===38000&&d.th==='dark'&&d.i==='anh',nm+': sau khi cập nhật còn nguyên tài khoản, đăng nhập, ví, địa chỉ, đơn, cài đặt, ảnh',d);
    if(f==='index.html'){ // Đang xem trang theo dõi: gõ dở thì chờ, gõ xong thì tự lên bản mới và mở lại đúng đơn
      await p.evaluate(()=>{VC.updOrder('VCGIU1',o=>{o.s=1;o.dId='D1';o.drv=['Minh','59-X1','0901000001','D1'];o.ts=[o.t,Date.now()]});track('VCGIU1','vOrders')});await p.fill('#gapI','Tôi đang');ver=3;await p.evaluate(()=>{window.__cu=1;return navigator.serviceWorker.getRegistration().then(r=>r.update())});
      const b3=await until(p,()=>!!document.getElementById('pwaUpd'),null,20000);await p.waitForTimeout(6000);ok(b3&&await mark()==='2'&&await p.inputValue('#gapI')==='Tôi đang',nm+': đang gõ tin nhắn thì không tự tải lại');
      await p.fill('#gapI','');await p.evaluate(()=>document.activeElement.blur());ok(await until(p,()=>!window.__cu&&document.querySelector('meta[name="ban-thu"]')?.content==='3'&&document.getElementById('vTrack').offsetHeight>0&&/VCGIU1/.test(document.getElementById('tCode').textContent),null,20000),nm+': đang xem theo dõi đơn thì tự lên bản mới, mở lại đúng đơn');await p.waitForTimeout(1500)}
    await ctx.setOffline(true);await p.reload().catch(()=>{});await p.waitForTimeout(1000);
    ok(await mark()===String(ver)&&await p.evaluate(()=>!!VC.orders().find(x=>x.id==='VCGIU1')),nm+': mất mạng vẫn mở được bản mới, đơn còn đó');await ctx.close()}}
  finally{srv.closeAllConnections&&srv.closeAllConnections();srv.close()}
};
