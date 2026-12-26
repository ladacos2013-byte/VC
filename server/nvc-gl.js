// Chống gian lận: khoá các trường khách không được tự sửa, chấm điểm rủi ro đơn thu hộ lớn, nhiều tài khoản một máy,
// mã giảm giá dùng lại theo máy, giá thấp bất thường, vị trí tài xế nhảy, khách hay huỷ sát giờ, nhân viên cộng tiền nhiều.
// kv: gl = việc cần xem · glc = mức cảnh báo · nv:<ngày> = tiền nhân viên cộng cho khách trong ngày. Máy chủ chỉ báo, người quyết định.
'use strict';
const DAY=864e5,VN=7*36e5,DEF={codTu:2e6,huyLan:3,huyNgay:30,nvNgay:2e6},LOCK3=['paid','rk','pre','fd'],LOCK=[...LOCK3,'hmWal','hmOff'];
const rad=d=>d*Math.PI/180,dist=(a,b)=>{const h=Math.sin(rad(b[0]-a[0])/2)**2+Math.cos(rad(a[0]))*Math.cos(rad(b[0]))*Math.sin(rad(b[1]-a[1])/2)**2;return 12742*Math.asin(Math.sqrt(h))};
module.exports=x=>{const {S,P,J,row,recOf,now,store,audit,viewer,exGet,pushTo,pushAdm,pushChu,hit}=x,kv=k=>P((S.kvGet.get(k)||{}).v)||null,put=(k,v)=>S.kvPut.run(k,J(v)),tx=(s,n)=>String(s??'').replace(/[<>]/g,'').trim().slice(0,n),fm=n=>Math.round(n).toLocaleString('vi-VN')+' đ',
  cfg=()=>({...DEF,...(kv('glc')||{})}),usr=ph=>recOf(row('users',ph)),day=t=>new Date(t+VN).toISOString().slice(0,10),done=o=>o&&!o.cancel&&(o.s|0)===4&&!(o.ret&&!o.ret.part);
  // Máy nào đăng nhập những tài khoản nào (dựng một lần từ kv, sau đó cập nhật theo lần đăng nhập)
  let IX=null;const add=(id,w)=>{const m=IX.get(id)||new Set();m.add(w);IX.set(id,m)},idx=()=>{if(!IX){IX=new Map();for(const {k} of S.kvLike.all('udev:%'))for(const id of kv(k)||[])add(id,k.slice(5))}return IX},dev=(role,uid,id)=>{if(IX)add(id,role+':'+uid)};
  const cung=(role,uid)=>{const s=new Set();for(const id of kv('udev:'+role+':'+uid)||[])for(const w of idx().get(id)||[])if(w!==role+':'+uid)s.add(w);return [...s]},cust=uid=>cung('c',uid).filter(w=>w[0]==='c').map(w=>w.slice(2));
  const ords=uid=>S.byOw.all(uid).map(r=>P(r.rec)).filter(o=>o&&o.uid===uid);
  // Mã giảm giá các tài khoản khác trên cùng máy đã dùng
  const may=uid=>cust(uid).slice(0,5).flatMap(p=>ords(p).filter(o=>!o.cancel).map(o=>String(o.promo||'').toUpperCase())).slice(0,200);
  function flag(k,id,t,w){const L=kv('gl')||[],key=k+':'+id;if(L.some(z=>z.key===key))return false;L.push({key,k,id:String(id),t:now(),x:tx(t,300),...(w||{})});put('gl',L.filter(z=>!z.done||now()-z.t<90*DAY).slice(-1000));return true}

  // Khách gửi đơn: giữ các trường chỉ NVC hoặc tài xế được ghi. Đơn mới của khách hay huỷ sát giờ phải chuyển khoản trước
  const preOn=u=>!!(u&&u.pre&&u.pre.t&&now()-u.pre.t<30*DAY);
  function guard(nr,cur,v){if(!nr)return nr;const own=cur&&v.d&&(cur.dId===v.d||cur.want===v.d||!cur.dId),y={...nr};for(const f of own?LOCK3:LOCK)if(cur&&cur[f]!==undefined)y[f]=cur[f];else delete y[f];
    if(own)return y;if(cur){if(y.manual&&(y.s|0)>(cur.s|0)){y.s=cur.s;y.ts=cur.ts}if(y.manual&&y.dId&&y.dId!==cur.dId){y.dId=cur.dId;y.drv=cur.drv}return y}
    const u=usr(y.uid);if(preOn(u)&&y.pay!=='Công nợ doanh nghiệp'){y.pay='Chuyển khoản';y.pre=1}
    const r=risk(y,u);if(r)y.rk=r;return y}
  const guardD=(nr,cur)=>{const y={...nr};for(const f of LOCK3)if(cur&&cur[f]!==undefined)y[f]=cur[f];else delete y[f];return y}; // tài xế không tự xác nhận tiền chuyển khoản
  // Điểm rủi ro đơn thu hộ lớn. Tài xế ứng tiền cho người gửi lúc lấy hàng nên đây là chỗ dễ mất tiền nhất
  function risk(o,u){const c=cfg();if(!(+o.cod>=c.codTu)||o.biz)return null;const H=ords(o.uid),n=H.filter(done).length,W=[];let s=0;const w=(p,t)=>{s+=p;W.push(t)};
    if(!n)w(40,'Khách chưa có đơn nào giao xong');else if(n<3)w(20,'Khách mới có dưới 3 đơn giao xong');if(+o.cod>=2*c.codTu)w(15,'Tiền thu hộ gấp đôi mức cảnh báo');if(H.filter(q=>q.ret).length>=2)w(25,'Khách từng có nhiều đơn bị trả hàng');if(H.filter(q=>q.cancel).length>=3)w(10,'Khách hay huỷ đơn');
    const M=cust(o.uid);if(M.length)w(15,'Máy của khách dùng nhiều tài khoản');const R=(o.rcv||[]).map(q=>String(q&&q.p||''));if(R.includes(String(o.sp||o.uid))||R.includes(o.uid))w(40,'Người gửi và người nhận cùng số điện thoại');else if(R.some(p=>M.includes(p)))w(40,'Người nhận từng đăng nhập trên máy của người gửi');
    return s>=50?{s:Math.min(100,s),w:W}:null}

  function newOrder(o){if(o.rk&&flag('cod',o.id,`Thu hộ ${fm(o.cod)}, rủi ro ${o.rk.s}/100: ${o.rk.w.join(', ')}.`,{uid:o.uid}))pushAdm({title:`⚠️ Đơn thu hộ rủi ro cao · ${o.id}`,body:`Thu hộ ${fm(o.cod)}. Gọi người gửi trước khi tài xế ứng tiền.`,url:'admin.html?tab=dash',tag:'gl'+o.id});
    if(o.promo){const M=may(o.uid),C=String(o.promo).toUpperCase(),p=S.tbl.all('promos').map(r=>P(r.rec)).find(q=>q&&q.code===C)||(C==='VCMOI'?{first:true}:null);if(p&&(p.first&&M.length||p.per&&M.filter(q=>q===C).length>=p.per))flag('ma',o.id,`Mã ${C} đã dùng ở tài khoản khác trên cùng máy.`,{uid:o.uid})}
    const C=(exGet().xe||{})[o.vid],G=(o.gp||[]).filter(Array.isArray),km=+o.km||0;if(o.tow||o.sample)return;
    if(o.gk===1&&G.length>1){let d=0;for(let i=1;i<G.length;i++)d+=dist(G[i-1],G[i]);if(d>km*1.1+1)flag('km',o.id,`Đơn ghi ${km} km nhưng đường chim bay đã ${Math.round(d*10)/10} km.`,{uid:o.uid})}
    if(C){let m=+C.giaMoCua,f=+C.kmMoCua;if(km>f){const T=C.bacKm||[];if(!T.length)m+=(km-f)*C.giaMoiKm;else for(const t of T){const to=t.denKm>0?t.denKm:Infinity;if(to<=f)continue;m+=(Math.min(km,to)-f)*t.gia;f=to;if(km<=to)break}}if((+o.total||0)+(+o.disc||0)<m*.5)flag('gia',o.id,`Cước ${fm(+o.total||0)}, bảng giá tối thiểu khoảng ${fm(m)}.`,{uid:o.uid})}}

  // Tài xế bấm đã lấy, đã giao: so vị trí lúc đó với điểm trong đơn, so thời gian chạy với quãng đường
  function buoc(r,old){if(r.gk!==1||r.tow||r.sample||!r.dId)return;const G=(r.gp||[]).filter(Array.isArray),s0=old.s|0,s=r.s|0;if(G.length<2||r.cancel||r.ret)return;const k=s===4&&s0<4?1:s===3&&s0<3?0:-1;if(k<0)return;
    const g=kv('gps:'+r.id),z=g&&g.d===r.dId&&g.L[g.L.length-1],to=k?G[G.length-1]:G[0];if(z&&now()-z[0]<18e4){const d=dist([z[1],z[2]],to);if(d>3)flag('gpx',r.id,`Bấm ${k?'đã giao':'đã lấy'} khi máy còn cách điểm ${k?'giao':'lấy'} ${Math.round(d*10)/10} km.`,{d:r.dId})}
    if(k){const T=r.ts||[],h=((+T[4]||now())-(+T[3]||0))/36e5;let km=0;for(let i=1;i<G.length;i++)km+=dist(G[i-1],G[i]);if(T[3]&&km>=3&&h>=0&&km>h*(km>30?100:70))flag('gpn',r.id,`Đi ${Math.round(km*10)/10} km đường chim bay trong ${Math.max(1,Math.round(h*60))} phút.`,{d:r.dId})}}
  function changed(t,k,r,old,by){if(!r)return;const adm=String(by).startsWith('a:');
    if(t==='users'){if(adm&&old){const a=(+((r.pays||{}).wallet)||0)-(+((old.pays||{}).wallet)||0);if(a>0)staff(by.slice(2),k,a,((r.pays.tx||[])[0]||{}).x)}return}
    if(t!=='orders'||r.demo)return;if(!old){if(!adm&&!r.dId)newOrder(r);return}
    if(adm&&!r.cancel&&(+old.total||0)>(+r.total||0))staff(by.slice(2),r.uid,old.total-r.total,'Giảm cước đơn '+r.id);
    if(!adm&&by==='c:'+r.uid&&!r.cancel&&(+r.total||0)<(+old.total||0)*.7)flag('sua',r.id,`Cước giảm từ ${fm(old.total)} còn ${fm(+r.total||0)} sau khi đặt.`,{uid:r.uid});
    if(String(by).startsWith('d:'))buoc(r,old);
    if(r.dId&&r.dId!==old.dId&&!adm){const D=recOf(row('drivers',r.dId))||{};if(D.ph===r.uid)flag('tu',r.id,'Tài xế nhận đơn do chính số điện thoại của mình đặt.',{uid:r.uid,d:r.dId});else if(cung('d',r.dId).includes('c:'+r.uid))flag('tu',r.id,'Tài xế và khách đăng nhập trên cùng một máy.',{uid:r.uid,d:r.dId})}
    if(r.cancel&&!old.cancel&&old.dId&&tinh(r)&&r.uid)late(r.uid)}
  // Tính cả lần khách không ra xe, không có hàng; bỏ qua khi vị trí cuối của tài xế còn cách xa điểm đón (cancel.xa)
  const tinh=o=>o.cancel.by==='Khách'||!!o.cancel.ra&&!o.cancel.xa;
  // Khách huỷ khi tài xế đã nhận: quá số lần cho phép thì 30 ngày tới phải chuyển khoản trước
  function late(uid){const c=cfg(),w=row('users',uid),u=recOf(w);if(!u||preOn(u)||!(c.huyLan>0))return;const from=Math.max(now()-c.huyNgay*DAY,+(u.pre||{}).off||0),N=ords(uid).filter(o=>o.cancel&&o.dId&&tinh(o)&&o.cancel.t>from),n=N.length,h=N.some(o=>o.cancel.ra)?'huỷ hoặc để tài xế chờ':'huỷ';if(n<c.huyLan)return;
    const ti='Đơn tới cần chuyển khoản trước',b=`Bạn đã ${h} ${n} đơn sau khi tài xế nhận trong ${c.huyNgay} ngày. Trong 30 ngày tới, NVC nhận được chuyển khoản rồi mới tìm tài xế.`;store('users',uid,{...u,pre:{t:now(),n},inbox:[{t:now(),ti,b,rd:false},...(u.inbox||[])]},'máy chủ',w);hit.add(uid);audit('máy chủ','Khách phải trả trước',uid+' · '+n+' lần '+h);flag('huy',uid+':'+day(now()),`${h[0].toUpperCase()+h.slice(1)} ${n} đơn sau khi tài xế nhận trong ${c.huyNgay} ngày.`,{uid});pushTo('c:'+uid,{title:ti,body:b,url:'index.html',tag:'pre',icon:'icon-192.png'})}
  // Nhân viên cộng tiền cho khách, giảm cước: ghi sổ theo ngày, vượt mức thì báo chủ
  function staff(u,ph,a,why){const K='nv:'+day(now()),D=kv(K)||{},z=D[u]||{n:0,a:0,L:[]};z.n++;z.a+=Math.round(a);z.L=[{t:now(),ph:String(ph||''),a:Math.round(a),x:tx(why,100)},...z.L].slice(0,100);const c=cfg(),r=(S.aAll.all().find(q=>q.u===u)||{}).role;if(c.nvNgay>0&&z.a>=c.nvNgay&&!z.told&&r!=='chu'){z.told=1;flag('nv',u+':'+day(now()),`${u} đã cộng hoặc giảm cho khách ${fm(z.a)} trong ngày, ${z.n} lần.`,{nv:1});pushChu({title:'⚠️ Nhân viên cộng tiền nhiều bất thường',body:`${u}: ${fm(z.a)} trong hôm nay, ${z.n} lần.`,url:'admin.html?tab=dash',tag:'nv'+u})}D[u]=z;put(K,D)}

  function api(b){b=b||{};const {v}=viewer(b.toks);if(!v.a)return v.c?[200,{may:may(v.c),pre:preOn(usr(v.c))}]:[401,{err:'login'}];const chu=v.a.role==='chu',L=kv('gl')||[];
    if(b.op==='xong'){const z=L.find(q=>q.key===b.key&&!q.done);if(!z||z.nv&&!chu)return [404,{err:'none'}];z.done=now();z.by=v.a.u;z.note=tx(b.note,200);if(b.kq==='d'||b.kq==='s')z.kq=b.kq;put('gl',L);audit('a:'+v.a.u,'Xử lý cảnh báo gian lận',z.key+(z.kq?z.kq==='d'?' · đúng':' · báo nhầm':'')+(z.note?' · '+z.note:''));return [200,{ok:true}]}
    if(b.op==='tk'){const K={};for(const z of L){if(z.nv&&!chu)continue;const q=K[z.k]=K[z.k]||{k:z.k,n:0,d:0,s:0,cho:0};q.n++;if(!z.done)q.cho++;else if(z.kq)q[z.kq]++}return [200,{K:Object.values(K).sort((a,b)=>b.n-a.n)}]}
    if(b.op==='bo'){const w=row('users',String(b.ph||'')),u=recOf(w);if(!u||!preOn(u))return [404,{err:'none'}];store('users',u.ph,{...u,pre:{off:now()}},'máy chủ',w);audit('a:'+v.a.u,'Bỏ yêu cầu trả trước',u.ph);return [200,{ok:true}]}
    if(b.op==='cfg'){if(!chu)return [403,{err:'role'}];const c=cfg();for(const [k,lo,hi] of [['codTu',1e5,1e9],['huyLan',0,50],['nvNgay',0,1e9]])if(b[k]!==undefined){const n=Math.round(+b[k]);if(!(n>=lo&&n<=hi))return [400,{err:k}];c[k]=n}put('glc',c);audit('a:'+v.a.u,'Đổi mức cảnh báo gian lận',J(c));return [200,{cfg:c}]}
    if(b.op==='may'){const G=[];for(const [id,m] of idx()){const c=[...m].filter(w=>w[0]==='c'),d=[...m].filter(w=>w[0]==='d');if(c.length<3&&!(c.length&&d.length))continue;G.push({id:id.slice(0,6),c:c.slice(0,20).map(w=>({ph:w.slice(2),n:(usr(w.slice(2))||{}).n||''})),d:d.slice(0,20).map(w=>({id:w.slice(2),n:(recOf(row('drivers',w.slice(2)))||{}).n||''}))})}return [200,{G:G.sort((a,b)=>b.c.length+b.d.length-a.c.length-a.d.length).slice(0,50)}]}
    if(b.op==='nv'){if(!chu)return [403,{err:'role'}];const R={};for(let i=0;i<30;i++){const D=kv('nv:'+day(now()-i*DAY))||{};for(const u in D){const z=R[u]=R[u]||{u,n:0,a:0,L:[]};z.n+=D[u].n;z.a+=D[u].a;z.L.push(...D[u].L)}}return [200,{N:Object.values(R).sort((a,b)=>b.a-a.a).map(z=>({...z,L:z.L.slice(0,50)}))}]}
    return [200,{L:L.filter(z=>!z.done&&(!z.nv||chu)).slice(-200).reverse(),cfg:cfg(),chu}]}
  // Ứng dụng giả đường đi: điểm nào cũng nằm trên một đường thẳng và tốc độ gần như không đổi. Xe thật có rẽ, có dừng
  function deu(o,g,b){if(g.tn||g.L.length<14)return;const L=[...g.L.slice(-14),b],V=[];let d=0;for(let i=1;i<L.length;i++){const s=dist([L[i-1][1],L[i-1][2]],[L[i][1],L[i][2]]),h=(L[i][0]-L[i-1][0])/36e5;if(!(h>0)||h>.05)return;d+=s;V.push(s/h)}
    const c=dist([L[0][1],L[0][2]],[b[1],b[2]]),m=V.reduce((x,y)=>x+y,0)/V.length,sd=Math.sqrt(V.reduce((x,y)=>x+(y-m)**2,0)/V.length);if(d<2||m<10||d>c*1.003||sd>m*.05)return;g.tn=1;flag('gpt',o.id,`Vị trí đi thẳng tắp ${Math.round(d*10)/10} km với tốc độ không đổi ${Math.round(m)} km/giờ. Có thể máy dùng vị trí giả.`,{d:o.dId})}
  // Vị trí nhảy: xa hơn 1,5 km với tốc độ trên 180 km/giờ, hai lần trong một đơn
  function nhay(o,g,a,b){deu(o,g,b);const h=(b[0]-a[0])/36e5,d=dist([a[1],a[2]],[b[1],b[2]]);if(!(h>0)||d<1.5||d/h<180)return;g.nh=(g.nh||0)+1;if(g.nh===2)flag('gps',o.id,`Vị trí tài xế nhảy ${Math.round(d*10)/10} km trong ${Math.round(h*3600)} giây. Có thể máy dùng vị trí giả.`,{d:o.dId})}
  return {guard,guardD,changed,api,nhay,dev,staff,flag,may}};
