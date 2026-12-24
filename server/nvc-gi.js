// Giữ sẵn tài xế cho giờ lấy cố định của kho: cửa hàng bật ở hồ sơ kho (k.giu, k.gv loại xe), tài xế nhận lịch, đơn hẹn đúng giờ đó được giữ riêng cho tài xế ấy.
// Trước giờ lấy 60 phút nhắc tài xế; còn 30 phút mà chưa có ai hoặc tài xế chưa bật nhận đơn thì báo điều phối.
// kv: gil = {"khách|kho": {ph, id, nm, a, h, cn0, v, st:'mo'|'co', d, dn, t, off:{ngày:1}, no:[tài xế không xếp lại]}} · gin = {"khoá|ngày|bước": 1}
'use strict';
const DAY=864e5,VN=7*36e5,GAP=45,MAX=6;
module.exports=x=>{const {S,P,J,now,row,store,audit,viewer,ntOk,pushTo,pushAdm,pushNew,isOpen}=x,kv=k=>P((S.kvGet.get(k)||{}).v)||{},put=(k,v)=>S.kvPut.run(k,J(v)),tx=(s,n)=>String(s??'').replace(/[<>]/g,'').trim().slice(0,n),mi=h=>+h.slice(0,2)*60+ +h.slice(3),vd=t=>new Date(t+VN).toISOString().slice(0,10),cn=t=>new Date(t+VN).getUTCDay()===0,hm=t=>new Date(t+VN).toISOString().slice(11,16),
  drv=id=>P((row('drivers',id)||{}).rec),veh=(d,v)=>d&&(v===d.veh||v==='xm'&&d.veh==='bike'),leave=(d,day)=>(Array.isArray(d&&d.leave)?d.leave:[]).some(l=>l&&l.f<=day&&l.t>=day),
  D=(d,a,b)=>pushTo(d,{title:a,body:b,url:'driver.html?go=new',tag:'gil',icon:'icon-d-192.png'}),C=(z,a,b)=>{if(ntOk(z.ph,'shop'))pushTo('c:'+z.ph,{title:a,body:b,url:'index.html',tag:'gil'+z.id,icon:'icon-192.png'})},
  ords=z=>S.byOw.all(z.ph).map(r=>P(r.rec)).filter(o=>o&&o.kid===z.id&&o.kind!=='ride'&&!o.cancel),cuoc=(z,t)=>{const a=ords(z).filter(o=>o.t>t-14*DAY).length;return Math.round(a/14*10)/10};
  // Ngày này tài xế của lịch có chạy không
  const chay=(z,day)=>z.st==='co'&&!(z.off||{})[day]&&!leave(drv(z.d),day);
  // Hồ sơ khách đổi: thêm, sửa, bỏ lịch
  function user(ph,rec){const G=kv('gil'),K=(Array.isArray(rec&&rec.kho)?rec.kho:[]).filter(k=>k&&k.giu&&/^([01]\d|2[0-3]):[0-5]\d$/.test(k.h||'')).slice(0,20),keep=new Set(),P2=[];let c=0;
    for(const k of K){const id=String(k.id).slice(0,12),q=ph+'|'+id,z=G[q],n={ph,id,nm:tx(k.n,40),a:tx(k.a,200),h:k.h,cn0:k.cn0?1:0,v:tx(k.gv||'bike',12)};keep.add(q);if(z&&Object.keys(n).every(f=>z[f]===n[f]))continue;c=1;
      if(z&&z.st==='co'&&z.h===n.h&&z.a===n.a&&z.v===n.v){G[q]={...z,...n};continue}
      G[q]={...n,st:'mo',t:now(),no:(z&&z.no)||[]};if(z&&z.st==='co'){tha(z);P2.push(()=>D(z.d,'📌 Lịch lấy hàng đã đổi',`${n.nm}: giờ mới ${n.h}. Muốn chạy tiếp thì nhận lại lịch.`))}P2.push(()=>moi(G[q]))}
    for(const q of Object.keys(G))if(q.startsWith(ph+'|')&&!keep.has(q)){const z=G[q];delete G[q];c=1;if(z.st==='co'){tha(z);P2.push(()=>D(z.d,'📌 Cửa hàng bỏ lịch lấy hàng',`${z.nm} lúc ${z.h} không cần giữ tài xế nữa.`))}}
    if(c){put('gil',G);for(const f of P2)f()}}
  function moi(z){for(const r of S.tbl.all('drivers')){const d=P(r.rec);if(d&&!d.lock&&!d.pend&&veh(d,z.v)&&!z.no.includes(d.id)&&!(d.blkU||[]).includes(z.ph))D(d.id,`📌 Lịch lấy hàng cố định lúc ${z.h}`,`${z.a}. Bấm để xem và nhận lịch.`)}}
  // Tài xế thôi lịch: đơn đang giữ mà chưa nhận thì mở cho người khác
  function tha(z,day){const L=[];for(const o of ords(z))if(o.gi&&o.want===z.d&&!o.wantNo&&isOpen(o)&&(!day||vd(+o.at||0)===day)){const n={...o,wantNo:true};store('orders',o.id,n,'máy chủ',row('orders',o.id));L.push(n)}if(L.length)pushNew(L,true)}
  // Đơn mới của khách từ kho có lịch: giữ cho tài xế tới 30 phút trước giờ lấy (ít nhất 15 phút)
  function gan(o,cur,t=now()){if(!o||o.dId||o.want||(cur&&cur.want)||!o.kid||!o.uid||o.kind==='ride'||!(+o.at>t))return o;const z=kv('gil')[o.uid+'|'+o.kid];if(!z||hm(+o.at)!==z.h||!chay(z,vd(+o.at))||!veh(drv(z.d),o.vid))return o;const d=drv(z.d);if(!d||d.lock||(d.blkU||[]).includes(o.uid))return o;
    return {...o,want:d.id,wantN:d.n,wantNo:false,pickFee:0,wantT:t,wantMin:Math.max(15,Math.floor((+o.at-t)/6e4)-30),gi:1}}
  const ganCu=z=>{const L=[];for(const o of ords(z))if(isOpen(o)&&(o.s|0)===0){const n=gan(o,o.wantNo?null:o);if(n!==o){store('orders',o.id,n,'máy chủ',row('orders',o.id));L.push(n)}}if(L.length)pushNew(L)};
  function sweep(t=now()){const G=kv('gil'),K=Object.keys(G);if(!K.length)return 0;const N=kv('gin'),day=vd(t),m=mi(hm(t));let n=0,c=0;for(const k of Object.keys(N))if(!k.includes('|'+day+'|')){delete N[k];c=1}
    const once=(q,s)=>{const k=q+'|'+day+'|'+s;if(N[k])return false;N[k]=1;c=1;n++;return true};
    for(const q of K){const z=G[q],g=mi(z.h),con=g-m;if(con<=0||con>60||(z.cn0&&cn(t)))continue;const d=z.st==='co'?drv(z.d):null,ok=!!d&&!d.lock&&chay(z,day),L=ords(z).filter(o=>vd(+o.at||0)===day&&hm(+o.at)===z.h&&o.vid===z.v&&(o.s|0)<2);
      if(ok&&once(q,'60'))D(z.d,`📌 ${z.h} lấy hàng ở ${z.nm}`,`${L.length?`Đang có ${L.length} đơn. `:''}${z.a}. Không đi được thì bấm Nghỉ lần tới.`);
      if(con<=30&&(!ok||!d.on)&&(L.length||ok)&&once(q,'30'+(ok?'t':'m')))pushAdm({title:ok?`📌 Tài xế chưa bật nhận đơn · lấy hàng ${z.h}`:`📌 ${z.h} chưa có tài xế lấy hàng`,body:`${z.nm}, ${z.a}. ${L.length} đơn đang chờ.${ok?` Tài xế ${d.n}.`:''}`,url:'admin.html?tab=disp',tag:'gi'+z.id})}
    for(const q of K){const z=G[q];if(z.off&&Object.keys(z.off).some(k=>k<day)){for(const k of Object.keys(z.off))if(k<day)delete z.off[k];c=2}}
    if(c===2)put('gil',G);if(c)put('gin',N);return n}
  const van=(z,id)=>{const G=Object.values(kv('gil')).filter(y=>y.st==='co'&&y.d===id&&y!==z&&!(y.ph===z.ph&&y.id===z.id));return G.length>=MAX?'max':G.some(y=>Math.abs(mi(y.h)-mi(z.h))<GAP)?'trung':''};
  function api(b){b=b||{};const {v}=viewer(b.toks),t=now(),G=kv('gil'),day=vd(t),q=String(b.k||''),z=G[q],save=()=>put('gil',G),
      nx=y=>{for(let i=0;i<9;i++){const e=t+i*DAY,k=vd(e);if((i===0&&mi(hm(t))>=mi(y.h))||(y.cn0&&cn(e)))continue;return k}return ''},V=(k,y)=>{const n=nx(y);return {k,nm:y.nm,a:y.a,h:y.h,cn0:y.cn0,v:y.v,st:y.st,n,off:y.st==='co'&&!chay(y,n)?1:0,tb:cuoc(y,t),c:ords(y).filter(o=>vd(+o.at||0)===n&&hm(+o.at)===y.h&&o.vid===y.v&&(o.s|0)<2).length}};
    const bo=(y,k,by)=>{const w={...y};G[k]={...y,st:'mo',t};delete G[k].d;delete G[k].dn;delete G[k].off;save();tha(w);audit(by,'Bỏ lịch lấy hàng cố định',`${w.nm} ${w.h} · ${w.dn}`)};
    const lay=(k,d,by)=>{G[k]={...z,st:'co',d:d.id,dn:d.n,t,off:{},no:z.no.filter(i=>i!==d.id)};save();audit(by,'Nhận lịch lấy hàng cố định',`${z.nm} ${z.h} · ${d.n}`);C(z,`📌 Đã có tài xế lấy hàng lúc ${z.h}`,`${d.n} sẽ tới ${z.nm} theo lịch. Đơn hẹn giờ này được giữ cho tài xế.`);ganCu(G[k])};
    if(b.w==='d'){if(!v.d)return [401,{err:'login'}];const d=drv(v.d);if(!d||d.lock||d.pend)return [403,{err:'lock'}];const L=()=>[200,{me:Object.entries(kv('gil')).filter(([,y])=>y.st==='co'&&y.d===d.id).map(([k,y])=>V(k,y)).sort((a,c)=>a.h<c.h?-1:1),mo:Object.entries(kv('gil')).filter(([,y])=>y.st==='mo'&&veh(d,y.v)&&!y.no.includes(d.id)&&!(d.blkU||[]).includes(y.ph)).map(([k,y])=>({...V(k,y),vd:van(y,d.id)})).slice(0,30)}];
      if(!b.op)return L();if(!z)return [404,{err:'none'}];
      if(b.op==='nhan'){if(z.st!=='mo'||z.no.includes(d.id)||!veh(d,z.v))return [409,{err:'mat'}];const e=van(z,d.id);if(e)return [409,{err:e}];lay(q,d,'d:'+d.id);return L()}
      if(z.st!=='co'||z.d!==d.id)return [403,{err:'role'}];
      if(b.op==='tra'){bo(z,q,'d:'+d.id);C(z,`Tài xế thôi lịch lấy hàng ${z.h}`,`NVC đang tìm tài xế khác cho ${z.nm}.`);moi(G[q]);return L()}
      if(b.op==='nghi'){const n=nx(z);z.off={...z.off,[n]:1};save();tha(z,n);audit('d:'+d.id,'Nghỉ một ngày lịch lấy hàng cố định',`${z.nm} ${z.h} · ${n}`);pushAdm({title:`📌 Tài xế nghỉ lịch lấy hàng ${z.h}`,body:`${d.n} · ${z.nm}, ngày ${n.slice(8)}/${n.slice(5,7)}. Cần người thay.`,url:'admin.html?tab=disp',tag:'gi'+z.id});return L()}
      if(b.op==='lai'){z.off={};save();ganCu(z);return L()}return [400,{err:'op'}]}
    if(b.w==='a'){if(!v.a)return [401,{err:'login'}];if(!['chu','dp'].includes(v.a.role))return [403,{err:'role'}];const L=()=>[200,{L:Object.entries(kv('gil')).map(([k,y])=>({...V(k,y),ph:y.ph,d:y.d||'',dn:y.dn||''})).sort((a,c)=>(a.st==='co')-(c.st==='co')||(a.h<c.h?-1:1))}];if(!b.op)return L();if(!z)return [404,{err:'none'}];
      if(b.op==='gan'){const d=drv(String(b.d||''));if(!d||d.lock||d.pend)return [404,{err:'drv'}];if(!veh(d,z.v))return [409,{err:'veh'}];const e=van(z,d.id);if(e)return [409,{err:e}];if(z.st==='co'){tha(z);D(z.d,'📌 Lịch lấy hàng đã giao cho người khác',`${z.nm} lúc ${z.h}.`)}lay(q,d,'a:'+v.a.u);D(d.id,`📌 NVC xếp bạn lấy hàng lúc ${z.h}`,`${z.nm}, ${z.a}. Không chạy được thì bấm Thôi lịch.`);return L()}
      if(b.op==='bo'){if(z.st!=='co')return [409,{err:'mat'}];bo(z,q,'a:'+v.a.u);D(z.d,'📌 NVC đã bỏ lịch lấy hàng của bạn',`${z.nm} lúc ${z.h}.`);return L()}return [400,{err:'op'}]}
    if(!v.c)return [401,{err:'login'}];const M=()=>[200,{L:Object.entries(kv('gil')).filter(([k])=>k.startsWith(v.c+'|')).map(([,y])=>{const n=nx(y);return {id:y.id,st:y.st,dn:y.dn||'',n,off:y.st==='co'&&!chay(y,n)?1:0}})}];if(!b.op)return M();
    if(b.op==='doi'){const k=v.c+'|'+String(b.id||''),y=G[k];if(!y||y.st!=='co')return [404,{err:'none'}];y.no=[...y.no.filter(i=>i!==y.d),y.d].slice(-20);const d=y.d;bo(y,k,'c:'+v.c);D(d,'📌 Cửa hàng muốn đổi tài xế',`${y.nm} lúc ${y.h} không còn trong lịch của bạn.`);moi(G[k]);return M()}return [400,{err:'op'}]}
  return {user,gan,sweep,api}};
