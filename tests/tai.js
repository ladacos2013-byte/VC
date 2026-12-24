// Kiểm thử tải: 200 máy cùng lúc (150 khách, 50 tài xế) đồng bộ, đặt đơn, gửi vị trí với máy chủ thật chạy ở tiến trình riêng.
// Chạy: node tests/tai.js (khoảng 40 giây). Đổi quy mô: MAY=400 GIAY=60 node tests/tai.js. Không bao giờ trỏ vào nvc68.com.
// Đạt khi: không lỗi 5xx, không mất đơn, 95% lệnh trả lời dưới 500 ms.
const {fork}=require('child_process'),fs=require('fs'),os=require('os'),path=require('path'),http=require('http');
const N=+process.env.MAY||200,SEC=+process.env.GIAY||25,ORD=3000;
if(process.argv[2]==='sv'){const {listen}=require('../server/nvc-server.js');(async()=>{const L=await listen({port:0,file:process.argv[3],otp:'show',push:false}),S=L.S,A=(p,b,ip)=>S.api('POST','/api/'+p,b,ip)[1];
  S.admSet('chu','matkhau123','chu');const a=A('login',{role:'a',u:'chu',pw:'matkhau123'},'9.9.9.9').tok,nd=Math.round(N/4),T=[],t=Date.now(),ph=i=>'09'+String(10000000+i);
  const put=ch=>{for(let i=0;i<ch.length;i+=500)A('sync',{toks:{a},since:0,changes:ch.slice(i,i+500)},'9.9.9.9')};
  put(Array.from({length:nd},(_,i)=>({tbl:'drivers',key:'T'+i,rec:{id:'T'+i,n:'Tài xế '+i,ph:ph(i),veh:'bike',plate:'59-'+i,lock:false,on:true},base:0})));
  put(Array.from({length:ORD},(_,i)=>({tbl:'orders',key:'C'+i,rec:{id:'C'+i,uid:ph(nd+i%(N-nd)),dId:'T'+i%nd,s:4,t:t-(i%60)*864e5,ts:[1,2,3,4,5].map(()=>t-(i%60)*864e5),total:50000,from:'12 Hàng Bài, Hà Nội',to:'5 Kim Mã, Hà Nội',drops:['5 Kim Mã, Hà Nội'],rcv:[{n:'L',p:'0911111111'}],otp:['1234'],vid:'bike',veh:'Xe máy',chat:[]},base:0})));
  for(let i=0;i<N;i++){const role=i<nd?'d':'c',ip='10.0.'+(i>>8)+'.'+(i&255);T.push({role,ip,ph:ph(i),id:role==='d'?'T'+i:ph(i),tok:A('login',{ph:ph(i),role,code:A('otp',{ph:ph(i),role},ip).demo},ip).tok})}
  process.send({port:L.port,T});process.on('message',m=>{if(m==='dem'){const n=S.db.prepare("SELECT COUNT(*) n FROM rec WHERE tbl='orders' AND key LIKE 'N%' AND rec IS NOT NULL").get().n;process.send({n,mem:Math.round(process.memoryUsage().rss/1048576),cpu:process.cpuUsage()})}else process.exit(0)})})();return}
const F=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'nvc-tai-')),'t.db'),K=fork(__filename,['sv',F]),wait=ms=>new Promise(r=>setTimeout(r,ms)),msg=()=>new Promise((r,x)=>{K.once('message',r);K.once('exit',c=>x(new Error('máy chủ dừng '+c)))});
(async()=>{const {port,T}=await msg(),ag=new http.Agent({keepAlive:true,maxSockets:N}),M={},E={};let sent=0;
  const call=(p,b,m)=>new Promise(r=>{const t=performance.now(),d=JSON.stringify(b),q=http.request({agent:ag,port,host:'127.0.0.1',path:'/api/'+p,method:'POST',headers:{'content-type':'application/json','content-length':Buffer.byteLength(d),'x-real-ip':m.ip}},s=>{let B='';s.setEncoding('utf8');s.on('data',x=>B+=x);s.on('end',()=>{(M[p]=M[p]||[]).push(performance.now()-t);if(s.statusCode>=400)E[p+' '+s.statusCode]=(E[p+' '+s.statusCode]||0)+1;let j={};try{j=JSON.parse(B)}catch(e){}r({c:s.statusCode,j})})});q.on('error',e=>{E[p+' '+e.code]=(E[p+' '+e.code]||0)+1;r({c:0,j:{}})});q.end(d)});
  console.log(`Kiểm thử tải: ${N} máy trong ${SEC} giây, ${ORD} đơn có sẵn`);const end=Date.now()+SEC*1e3;
  await Promise.all(T.map(async(m,i)=>{await wait(i*15);let cur=0,run=null,n=0;const toks={[m.role]:m.tok};while(Date.now()<end){const ch=[],t=Date.now();
    if(m.role==='c'&&n%6===2){const id='N'+i+'x'+n;ch.push({tbl:'orders',key:id,base:0,rec:{id,uid:m.id,t,s:0,ts:[t],from:'A',to:'B',drops:['B'],rcv:[{n:'L',p:'0911111111'}],otp:['1234'],vid:'bike',veh:'Xe máy',total:50000,pay:'Tiền mặt',chat:[]}})}
    if(m.role==='d'&&run&&!run.done){run.done=1;ch.push({tbl:'orders',key:run.key,base:run.sv,rec:{...run.rec,s:1,dId:m.id,drv:['TX','59',m.ph,m.id],ts:[...run.rec.ts,t]}})}
    const r=await call('sync',{toks,since:cur,changes:ch,client:'t'+i},m);if(r.c===200){cur=r.j.cursor||cur;sent+=(r.j.ok||[]).filter(o=>o.key[0]==='N'&&m.role==='c').length;if(m.role==='d'&&!run){const w=(r.j.changes||[]).find(c=>c.tbl==='orders'&&c.rec&&c.rec.s===0&&!c.rec.dId);if(w)run=w}}
    if(m.role==='d'&&run&&run.done)await call('gps',{toks,id:run.key,p:[10.77+i/1e4,106.7]},m).then(z=>{if(z.c===403){E['gps 403']--;if(!E['gps 403'])delete E['gps 403'];run=null}});n++;await wait(1500+Math.random()*1000)}}));
  K.send('dem');const D=await msg();let bad=0;const pc=(a,q)=>a[Math.min(a.length-1,Math.floor(a.length*q))];
  for(const [p,a] of Object.entries(M)){a.sort((x,y)=>x-y);console.log(`  ${p.padEnd(5)} ${String(a.length).padStart(5)} lệnh · một nửa dưới ${pc(a,.5).toFixed(0)} ms · 95% dưới ${pc(a,.95).toFixed(0)} ms · lâu nhất ${pc(a,1).toFixed(0)} ms`)}
  const ok=(c,m,x)=>{if(!c)bad++;console.log((c?'  ✓ ':'  ✗ ')+m+(c?'':' → '+JSON.stringify(x)))};
  ok(!Object.keys(E).length,'không lệnh nào lỗi',E);ok(D.n===sent&&sent>N/2,`đủ ${sent} đơn mới trong máy chủ`,[D.n,sent]);ok(pc(M.sync,.95)<500,'95% lần đồng bộ dưới 500 ms',pc(M.sync,.95));console.log(`  Bộ nhớ máy chủ ${D.mem} MB, CPU ${((D.cpu.user+D.cpu.system)/1e6/SEC*100).toFixed(0)}% một nhân`);
  K.send('xong');fs.rmSync(path.dirname(F),{recursive:true,force:true});process.exit(bad?1:0)})().catch(e=>{console.error(e);K.kill();process.exit(1)});
