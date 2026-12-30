// An toàn chuyến đi và link theo dõi: vị trí tài xế khi đang chạy đơn, cảnh báo lệch đường / đứng yên, gửi link chuyến đêm cho người thân, hồ sơ sự cố.
// kv: gps:<đơn> = {d,L:[[giờ,vĩ độ,kinh độ]…]} (xoá sau 7 ngày, đơn có sự cố giữ 90 ngày) · at = cảnh báo đang mở · sc:<đơn> = ghi chép sự cố.
'use strict';
const crypto=require('crypto'),MIN=6e4,DAY=864e5,VN=7*36e5;
const R=d=>d*Math.PI/180;
const dist=(a,b)=>{const h=Math.sin(R(b[0]-a[0])/2)**2+Math.cos(R(a[0]))*Math.cos(R(b[0]))*Math.sin(R(b[1]-a[1])/2)**2;return 2*6371*Math.asin(Math.sqrt(h))};
// Khoảng cách (km, đường chim bay) từ điểm p tới đường gấp khúc G
function away(p,G){const kx=Math.cos(R(p[0]))*111.32,ky=111.32;let m=Infinity;for(let i=0;i<G.length-1||i===0;i++){const a=G[i],b=G[i+1]||a,ax=(a[1]-p[1])*kx,ay=(a[0]-p[0])*ky,dx=(b[1]-a[1])*kx,dy=(b[0]-a[0])*ky,l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/l)):0;m=Math.min(m,Math.hypot(ax+t*dx,ay+t*dy))}return m}
// Đường thật thường vòng xa đường thẳng: cho phép lệch 2 km hoặc 35% quãng đường, lấy số lớn hơn, và phải lệch ở 3 lần đo liền nhau
const lim=G=>{let d=0;for(let i=1;i<G.length;i++)d+=dist(G[i-1],G[i]);return Math.max(2,d*.35)};
const lech=(L,G)=>{const Z=L.slice(-3);return Z.length===3&&Z.every(x=>away([x[1],x[2]],G)>lim(G))};
// Đứng yên: 10 phút qua mọi lần đo nằm trong 120 m
const dung=(L,t)=>{const e=L[L.length-1];if(!e||t-e[0]>3*MIN)return false;const i=L.findIndex(x=>x[0]>=t-10*MIN);if(i<=0)return false;return L.slice(i-1).every(x=>dist([x[1],x[2]],[e[1],e[2]])<.12)&&e[0]-L[i-1][0]>=10*MIN&&e[0]-L[i-1][0]<13*MIN};
const night=t=>{const h=new Date(t+VN).getUTCHours();return h>=22||h<5};
const TXT={lech:'Xe đi lệch đường',dung:'Xe đứng yên hơn 10 phút'};

module.exports=x=>{const {S,P,J,row,recOf,now,limit,audit,viewer,pushTo,pushAdm,ntOk,GIO}=x,kv=k=>P((S.kvGet.get(k)||{}).v)||null,put=(k,v)=>S.kvPut.run(k,J(v??null)),ord=id=>recOf(row('orders',String(id||'').slice(0,40)));
  // Khoá của link theo dõi: mã ngẫu nhiên trong đơn (o.tk) hoặc chữ ký của máy chủ
  let sec=(S.kvGet.get('tksec')||{}).v;if(!sec){sec=crypto.randomBytes(24).toString('hex');S.kvPut.run('tksec',sec)}
  const sig=id=>crypto.createHmac('sha256',sec).update('theo:'+id).digest('base64url').slice(0,16);
  const endT=o=>o.cancel?+o.cancel.t||o.t:(o.s|0)>=4?+(o.ts||[])[4]||o.t:0;
  // Người nhận mở link: chỉ thấy trạng thái, tài xế và điểm giao của mình; không có mã nhận hàng, số người khác, giá cước (trừ tiền chính họ phải trả)
  function theo(b,ip){const o=ord(b&&b.id),k=String(b&&b.k||''),d=Math.max(0,Math.min(50,b&&b.d|0));if(!o||!k||!((typeof o.tk==='string'&&o.tk.length>=12&&k===o.tk)||k===sig(o.id)))return limit('theo:'+ip,40,10*MIN)?[429,{err:'wait'}]:[404,{err:'none'}];
    const e=endT(o),t=now();if(e&&t-e>7*DAY)return [410,{err:'old'}];const n=(o.drops||[o.to]).length,one=n===1,on=!e&&(o.s|0)>=1,g=on&&kv('gps:'+o.id),z=g&&g.d===o.dId&&g.L[g.L.length-1],D=o.drv||null,my=(o.okd||[])[d]||(o.nok||[])[d];
    return [200,{o:{id:o.id,t:o.t,at:o.at||0,kind:o.kind||'',tow:o.tow||0,cho:o.cho?{n:o.cho.n}:undefined,pax:o.pax||0,manual:true,s:o.s|0,ts:o.ts||[],from:o.from,to:o.to&&one?o.to:'',drops:(o.drops||[o.to]).map((a,i)=>i===d?a:''),rcv:(o.rcv||[]).map((r,i)=>i===d?{n:r&&r.n||''}:{}),rn:o.rn||'',sn:o.sn||'',vid:o.vid,veh:o.veh,eta:GIO.moc(o),arr:o.arr||0,pay:o.pay==='Người nhận trả'?o.pay:'',total:d===0&&o.pay==='Người nhận trả'?o.total:0,cod:d===0?o.cod||0:0,
      dId:o.dId||'',drv:D?[D[0],D[1],on?D[2]:'',D[3]]:null,okd:o.okd?o.okd.map((v,i)=>i===d?v:0):undefined,nok:o.nok?o.nok.map((v,i)=>i===d?v:null):undefined,lan2:o.lan2&&o.lan2.st==='ok'?{st:'ok',at:o.lan2.at,how:o.lan2.how,fee:o.lan2.how==='mat'?o.lan2.fee:0}:undefined,ret:o.ret?{why:o.ret.why,done:o.ret.done,part:o.ret.part,drops:o.ret.drops?1:undefined}:undefined,cancel:o.cancel?{by:o.cancel.by,why:o.cancel.why,t:o.cancel.t}:undefined,...(one&&Array.isArray(o.gp)?{gp:o.gp}:{})},
      pos:z&&!my&&t-z[0]<60*MIN?{t:z[0],p:[z[1],z[2]]}:null,gio:z&&!my?gioCua(o,g,d):null}]}
  // Giờ giao dự kiến đang có của đơn; d: chỉ một điểm giao
  const gioCua=(o,g,d)=>{const e=g&&g.d===o.dId&&GIO.chay(o)?g.gio:null;if(!e||d===undefined)return e||null;return e.e[d]?{t:e.t,e:{[d]:e.e[d]},f:{[d]:e.f[d]}}:null};
  // Tính lại sau khi có vị trí mới. Tính xong đọc lại bản ghi vì trong lúc hỏi đường có thể đã có vị trí mới hơn
  function tinhGio(o,g){if(!GIO.chay(o))return;const K='gps:'+o.id;GIO.tinh(o,g.L,g.gio).then(z=>{const c=z&&kv(K);if(c&&c.d===o.dId)put(K,{...c,gio:z})}).catch(()=>{})}

  const open=()=>kv('at')||[],save=L=>put('at',L.slice(-300));
  function raise(o,k,p){const L=open(),t=now();if(L.some(a=>a.id===o.id&&a.k===k&&(!a.done||t-a.done<30*MIN)))return;const a={key:o.id+'-'+k+'-'+t,id:o.id,k,t,p,uid:o.uid};L.push(a);save(L);audit('máy chủ',TXT[k],o.id);
    if(o.uid)pushTo('c:'+o.uid,{title:`${TXT[k]}. Bạn vẫn ổn chứ?`,body:`Chuyến ${o.id}. Mở app để trả lời, hoặc bấm SOS nếu cần giúp.`,url:'index.html?o='+encodeURIComponent(o.id),tag:'at'+o.id,icon:'icon-192.png'})}
  // Xe còn cách điểm đón / lấy hàng 500 m: báo khách một lần. Nhiều đơn cùng khách, cùng tài xế thì chỉ báo một tin
  const GAN=new Map();function ganToi(o,p,t){const G=(o.gp||[])[0];if((o.s|0)!==1||o.arr||o.demo||!Array.isArray(G)||(o.at&&o.at-t>60*MIN)||dist(p,G)>.5)return false;
    const k=o.uid+'|'+o.dId;for(const [a,b] of GAN)if(t-b>10*MIN)GAN.delete(a);if(!o.uid||GAN.has(k))return true;GAN.set(k,t);const D=o.drv||[],R=o.kind==='ride',c=(o.otp||[])[0],bx=D[1]?` Xe ${D[1]}.`:'';
    pushTo('c:'+o.uid,{title:`${D[0]||'Tài xế'} sắp tới ${R||o.tow?'điểm đón':'điểm lấy hàng'}`,body:R&&!o.tow?`Bạn chuẩn bị ra xe.${bx}${c?' Mã lên xe: '+c:''}`:o.tow?`Xe cứu hộ còn cách khoảng 500 m.${bx}`:`Bạn chuẩn bị sẵn hàng.${bx}`,url:'index.html?o='+encodeURIComponent(o.id),tag:'c'+o.id,icon:'icon-192.png'});return true}
  // Tài xế gửi vị trí (30 giây một lần, chỉ khi đang chạy đơn)
  function gps(b){const {v}=viewer(b&&b.toks);if(!v.d)return [401,{err:'login'}];const p=b.p,o=ord(b.id);if(!o||o.dId!==v.d||o.cancel||(o.s|0)<1||(o.s|0)>3)return [403,{err:'order'}];
    if(!Array.isArray(p)||!(p[0]>=8&&p[0]<=24&&p[1]>=102&&p[1]<=118))return [400,{err:'pos'}];if(+b.ac>300)return [200,{ok:true,skip:1}];const K='gps:'+o.id,t=now(),c=kv(K),g=c&&c.d===v.d?c:{d:v.d,L:[]},l=g.L[g.L.length-1];if(l&&t-l[0]<2e4)return [200,{ok:true,skip:1,gio:gioCua(o,g)}];
    if(l&&x.nhay)x.nhay(o,g,l,[t,+p[0],+p[1]]);g.L.push([t,+(+p[0]).toFixed(5),+(+p[1]).toFixed(5)]);if(g.L.length>900)g.L=g.L.filter((_,i)=>i%2||i>600);if(!g.near&&ganToi(o,p,t))g.near=t;put(K,g);tinhGio(o,g);
    if(o.kind==='ride'&&o.s===3&&!o.cho&&!(o.sos||[]).some(s=>s.st==='Mới')){const T=(o.ts||[])[3]||0,L=g.L.filter(q=>q[0]>=T),G=(o.gp||[]).filter(Array.isArray);if(o.gk===1&&G.length>1&&lech(L,G))raise(o,'lech',p);if(dung(L,t))raise(o,'dung',p)}
    return [200,{ok:true,gio:gioCua(o,g)}]}
  // Đơn đang chạy mà quá 5 phút không nhận được vị trí. RUN: mã đơn đang chạy, đọc kho một lần rồi cập nhật theo từng lần lưu
  let RUN=null;const chay=o=>!!o&&!o.cancel&&!o.demo&&!!o.dId&&(o.s|0)>=1&&(o.s|0)<=3;
  const mat=o=>{const g=kv('gps:'+o.id),z=g&&g.d===o.dId?g.L[g.L.length-1]:null;return {z,b:Math.max(z?z[0]:0,+(o.ts||[])[1]||0,+(o.hand&&o.hand.t)||0,(o.s|0)===1&&o.at?o.at-60*MIN:0)}};
  function im(t){if(!RUN){RUN=new Set();for(const r of S.tbl.all('orders')){const o=P(r.rec);if(chay(o))RUN.add(o.id)}}const L=[];
    for(const id of RUN){const o=ord(id);if(!chay(o)){RUN.delete(id);continue}if(o.cho&&(o.s|0)===3)continue;const {z,b}=mat(o);if(b&&t-b>5*MIN&&t-b<DAY)L.push({id,b,t:z?z[0]:0,p:z?[z[1],z[2]]:null})}
    return L.sort((a,b)=>a.b-b.b).slice(0,30)}
  // Đang chạy đơn mà 3 phút không gửi vị trí: nhắc tài xế mở lại app. Mỗi lần mất chỉ nhắc một lần, cách nhau ít nhất 10 phút, tối đa 3 lần một đơn
  const NH=new Map();function nhacGps(t){im(t);for(const [k,n] of NH)if(t-n.t>DAY)NH.delete(k);
    for(const id of RUN){const o=ord(id);if(!chay(o)||o.cho&&(o.s|0)===3||o.arr&&(o.s|0)===1)continue;const {b}=mat(o),k=t-b,n=NH.get(o.dId),c=n&&n.id===id?n.c:0;if(!b||k<=3*MIN||k>15*MIN||n&&(t-n.t<10*MIN||n.id===id&&n.b===b)||c>=3)continue;
      NH.set(o.dId,{t,id,b,c:c+1});pushTo(o.dId,{title:'📍 Mở app NVC để khách thấy xe',body:`Máy bạn ngừng gửi vị trí ${Math.floor(k/MIN)} phút rồi. Đơn ${id} đang chạy.`,url:'driver.html?go=run',tag:'gps',icon:'icon-d-192.png'})}}
  // Khách: cảnh báo đang chờ trả lời, vị trí xe. Quản trị: danh sách, hồ sơ
  function at(b){const {v}=viewer(b&&b.toks);b=b||{};const t=now();
    if(v.a){if(b.op==='xong'){const L=open(),a=L.find(z=>z.key===b.key);if(!a)return [404,{err:'none'}];a.done=t;a.by=v.a.u;a.note=String(b.note||'').slice(0,300);save(L);audit('a:'+v.a.u,'Xử lý cảnh báo an toàn',a.id+(a.note?' · '+a.note:''));return [200,{ok:true}]}
      if(b.op==='ghi'){const o=ord(b.id),s=String(b.x||'').trim().slice(0,1000);if(!o||!s)return [400,{err:'none'}];const L=kv('sc:'+o.id)||[];if(L.length>=200)return [400,{err:'full'}];L.push({t,by:v.a.u,x:s});put('sc:'+o.id,L);audit('a:'+v.a.u,'Ghi hồ sơ sự cố',o.id);return [200,{ok:true,log:L}]}
      if(b.op==='hs'){const o=ord(b.id);if(!o)return [404,{err:'none'}];audit('a:'+v.a.u,'Mở hồ sơ sự cố',o.id);return [200,{gps:(kv('gps:'+o.id)||{L:[]}).L,al:open().filter(a=>a.id===o.id),log:kv('sc:'+o.id)||[]}]}
      return [200,{al:open().filter(a=>!a.done&&t-a.t<DAY),im:im(t)}]}
    if(!v.c)return [401,{err:'login'}];const o=ord(b.id);if(!o||o.uid!==v.c)return [404,{err:'none'}];const L=open(),M=L.filter(a=>a.id===o.id&&!a.done&&!a.help);
    if(b.op==='on'){for(const a of M){a.done=t;a.by='khách';a.note='Khách báo vẫn ổn'}save(L);return [200,{ok:true,al:[]}]}
    const g=(o.s|0)>=1&&(o.s|0)<4&&!o.cancel?kv('gps:'+o.id):null,z=g&&g.d===o.dId&&g.L[g.L.length-1];return [200,{ok:true,al:M.map(a=>({k:a.k,t:a.t})),pos:z&&t-z[0]<60*MIN?{t:z[0],p:[z[1],z[2]]}:null,gio:gioCua(o,g)}]}
  // Đơn đổi trạng thái: khách đã lên xe ban đêm thì gửi link cho người thân có app NVC và đang bật thông báo (khách tự bật ở mục An toàn)
  function changed(o,old){if(!o)return;if(RUN)chay(o)?RUN.add(o.id):RUN.delete(o.id);const s=o.s|0;if(endT(o)){const L=open();if(L.some(a=>a.id===o.id&&!a.done)){for(const a of L)if(a.id===o.id&&!a.done){a.done=now();a.by='máy chủ';a.note='Chuyến đã kết thúc'}save(L)}return}
    if(o.kind!=='ride'||o.tow||o.demo||s<2||(old&&(old.s|0)>=2)||!night(now()))return;const u=recOf(row('users',o.uid));if(!u||!u.autoN||!(u.trust||[]).length)return;const key='an:'+o.id;if(kv(key))return;
    const has=new Set(S.pAll.all().map(r=>r.did)),ok=[],no=[],D=o.drv||[];for(const z of u.trust.slice(0,3)){const w='c:'+z.ph;if(!has.has(w)){no.push(z.n);continue}ok.push(z.n);pushTo(w,{title:`${u.n||'Người thân của bạn'} đang đi xe NVC`,body:`Tài xế ${D[0]||''} · ${D[1]||''}. Bấm để theo dõi chuyến ${o.id}.`,url:`track.html?id=${encodeURIComponent(o.id)}&d=0&k=${sig(o.id)}`,tag:'an'+o.id,icon:'icon-192.png'})}
    put(key,{t:now(),ok,no});pushTo('c:'+o.uid,no.length?{title:'Nhắn chuyến đi cho người thân',body:`Chưa tự gửi được cho ${no.join(', ')}. Mở chuyến, bấm Chia sẻ để nhắn tin.`,url:'index.html?o='+encodeURIComponent(o.id),tag:'an'+o.id,icon:'icon-192.png'}:{title:'Đã gửi chuyến đi cho người thân',body:`${ok.join(', ')} đang theo dõi được chuyến ${o.id}.`,url:'index.html?o='+encodeURIComponent(o.id),tag:'an'+o.id,icon:'icon-192.png'})}
  // 3 phút khách không trả lời: báo quản trị gọi hỏi thăm. Mỗi giờ dọn vị trí cũ
  let cl=0;function sweep(t=now()){nhacGps(t);const L=open();let ch=false,n=0;for(const a of L){if(a.done||a.told||t-a.t<3*MIN)continue;const o=ord(a.id);a.told=t;ch=true;if(!o||endT(o)){a.done=t;continue}n++;pushAdm({title:`🚨 ${TXT[a.k]} · ${a.id}`,body:`Khách ${o.rn||o.sn||''} chưa trả lời sau 3 phút. Gọi hỏi thăm khách và tài xế.`,url:'admin.html?tab=dash',tag:'at'+a.id})}
    if(ch)save(L);if(t-cl>36e5){cl=t;for(const {k} of S.kvLike.all('gps:%')){const id=k.slice(4),o=ord(id),e=o?endT(o)||o.t:0,keep=o&&((o.sos||[]).length||kv('sc:'+id)||L.some(a=>a.id===id))?90:7;if(t-e>keep*DAY)S.kvDel.run(k)}for(const {k} of S.kvLike.all('an:%')){const z=kv(k);if(!z||t-z.t>7*DAY)S.kvDel.run(k)}}return n}
  return {theo,gps,at,changed,sweep,sig}};
Object.assign(module.exports,{away,lech,dung,night});
