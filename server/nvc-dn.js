// Khách doanh nghiệp: ai được ghi nợ vào công ty nào, hạn mức nhân viên, khoá API tạo đơn, webhook báo trạng thái.
// nvc-server.js nạp tệp này và truyền các hàm dùng chung vào (x). Dữ liệu nằm trong kv: api:<chủ>, apik:<băm khoá>, aref:<chủ>:<mã của shop>, whq (hàng đợi).
'use strict';
const crypto=require('crypto'),net=require('net');
const VN=7*36e5,DAY=864e5,DEBT='Công nợ doanh nghiệp',vnd=n=>Math.round(n/1000)*1000;
// ---- Địa chỉ mạng nội bộ: webhook không được gọi vào (chặn dò máy trong mạng của VPS)
const BL=new net.BlockList();for(const [a,p] of [['0.0.0.0',8],['10.0.0.0',8],['100.64.0.0',10],['127.0.0.0',8],['169.254.0.0',16],['172.16.0.0',12],['192.0.0.0',24],['192.168.0.0',16],['198.18.0.0',15],['224.0.0.0',3]])BL.addSubnet(a,p,'ipv4');
for(const [a,p] of [['::',128],['::1',128],['fc00::',7],['fe80::',10],['ff00::',8],['64:ff9b::',96],['2002::',16]])BL.addSubnet(a,p,'ipv6');
const ipBad=ip=>{const m=/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);if(m)ip=m[1];const f=net.isIP(ip);return !f||/^::ffff:/i.test(ip)||BL.check(ip,f===6?'ipv6':'ipv4')};
const urlOk=u=>{try{const z=new URL(String(u));return z.protocol==='https:'&&!z.username&&!z.password&&(!z.port||z.port==='443')&&!net.isIP(z.hostname.replace(/^\[|\]$/g,''))&&/\.[a-z]{2,}$/i.test(z.hostname)&&!/\.(local|internal|localhost)$/i.test(z.hostname)&&String(u).length<=300?z.href:''}catch(e){return ''}};
const lookup=(h,opt,cb)=>require('dns').lookup(h,{...opt,all:true},(e,L)=>{if(e)return cb(e);if(!L.length||L.some(a=>ipBad(a.address)))return cb(new Error('địa chỉ nội bộ'));opt.all?cb(null,L):cb(null,L[0].address,L[0].family)});
const post=(url,headers,body)=>new Promise(res=>{let done=0;const end=x=>{if(!done){done=1;res(x)}};try{const r=require('https').request(url,{method:'POST',headers,lookup,timeout:8000},q=>{q.resume();end(q.statusCode||0)});r.on('timeout',()=>r.destroy(new Error('quá 8 giây')));r.on('error',e=>end(String(e.message||e).slice(0,80)));setTimeout(()=>{r.destroy();end('quá 10 giây')},1e4).unref();r.end(body)}catch(e){end('lỗi gửi')}});
const ST={'-1':['cancelled','Đã huỷ'],0:['searching','Đang tìm tài xế'],1:['to_pickup','Tài xế đang đến lấy hàng'],2:['picked_up','Đã lấy hàng'],3:['delivering','Đang giao'],4:['delivered','Giao thành công'],5:['returned','Đã hoàn hàng']};
const stOf=o=>o.cancel?-1:o.ret&&o.ret.done&&!o.ret.part?5:Math.max(0,Math.min(4,o.s|0));

module.exports=x=>{const {S,P,J,row,recOf,now,limit,store,audit,viewer,normPh,exGet,isOpen,closed,hook,say}=x;
  const kv=k=>P((S.kvGet.get(k)||{}).v)||null,put=(k,v)=>S.kvPut.run(k,J(v??null)),sha=s=>crypto.createHash('sha256').update(String(s)).digest('hex'),phOk=p=>/^0\d{9}$/.test(p);
  const mk=t=>new Date(t+VN).toISOString().slice(0,7),usr=ph=>recOf(row('users',ph)),biz=ph=>{const u=ph&&usr(ph);return u&&u.biz&&u.biz.st==='ok'?u:null};
  const debts=(ph,uid)=>S.byOw.all(uid).map(r=>P(r.rec)).filter(o=>o&&!o.cancel&&o.pay===DEBT&&(o.biz||o.uid)===ph);
  // Tháng nào quá ngày 10 tháng sau mà kế toán chưa bấm Đã thu
  function overdue(u){const M=new Set();for(const p of new Set([u.ph,...(u.biz.mem||[]),...(u.bxm||[])]))for(const o of debts(u.ph,p))M.add(mk(o.t));
    return [...M].some(k=>{const [y,m]=k.split('-').map(Number);return !(u.biz.paid||{})[k]&&now()>Date.UTC(y,m,11)-VN})}
  const spent=(ph,uid,t)=>debts(ph,uid).filter(o=>mk(o.t)===mk(t)).reduce((s,o)=>s+(+o.total||0),0);
  // Khách gửi đơn mới ghi công nợ: '' được phép; 'no' không thuộc công ty; 'lim' quá hạn mức; 'due' công ty quá hạn thanh toán; 'lock' tài khoản bị khoá
  function check(o,uid){const u=usr(uid);if(u&&u.lock)return 'lock';if(o.pay!==DEBT&&!o.biz)return '';const w=biz(o.biz);if(!w||o.pay!==DEBT||!(w.ph===uid||(w.biz.mem||[]).includes(uid)))return 'no';
    if(!(+o.total>0))return 'no';if(overdue(w))return 'due';const L=w.ph!==uid&&(w.biz.lim||{})[uid];return L&&spent(w.ph,uid,now())+ +o.total>L?'lim':''}
  // Khách sửa hồ sơ của mình: không tự duyệt doanh nghiệp, không tự ghi đã trả nợ, không tự mở khoá tài khoản
  function fixUser(nr,cur){if(!nr)return nr;const y={...nr},c=cur&&cur.biz;if(cur&&cur.lock!==undefined)y.lock=cur.lock;else delete y.lock;
    if(y.biz&&typeof y.biz==='object'){const b=y.biz={...y.biz},ok=c&&c.st==='ok'&&b.st==='ok';if(!c||b.st!==c.st)b.st='pending';if(ok)for(const f of ['name','mst'])b[f]=c[f];if(c&&c.paid)b.paid=c.paid;else delete b.paid;
      if(b.mem!==undefined)b.mem=[...new Set((Array.isArray(b.mem)?b.mem:[]).map(normPh).filter(phOk))].slice(0,200);
      if(b.lim!==undefined){const L={};for(const [p,n] of Object.entries(b.lim&&typeof b.lim==='object'?b.lim:{}))if((b.mem||[]).includes(p)&&+n>0)L[p]=Math.min(1e10,Math.round(+n));b.lim=L}}
    const mem=y.biz&&y.biz.mem||[],ex=[...new Set([...(cur&&cur.bxm||[]),...(c&&c.mem||[])])].filter(p=>!mem.includes(p)).slice(-300);if(ex.length)y.bxm=ex;else delete y.bxm;return y}
  // Nhân viên chỉ thấy tên công ty và hạn mức của mình; người đã bị xoá khỏi công ty thì nhận lệnh xoá
  const stub=(r,ph)=>r&&r.biz&&r.biz.st==='ok'&&(r.biz.mem||[]).includes(ph)?{ph:r.ph,n:r.biz.name||'',biz:{st:'ok',name:r.biz.name||'',mem:[ph],lim:(r.biz.lim||{})[ph]?{[ph]:r.biz.lim[ph]}:{}}}:r&&((r.bxm||[]).includes(ph)||(r.biz&&(r.biz.mem||[]).includes(ph)))?null:undefined;
  const bossO=r=>({...r,otp:[],chat:[]});

  // ---- Tính cước trên máy chủ (đơn qua API): cùng công thức với app, không gồm mã giảm giá, giảm giờ vắng, giá tăng khi thiếu xe
  function quote(b){const C=exGet(),v=(C.xe||{})[String(b.vehicle||'bike')];if(!v||!Object.hasOwn(C.xe,String(b.vehicle||'bike')))return {err:'vehicle phải là '+Object.keys(C.xe||{}).join(', ')};
    const pt=(q,n)=>{const a=q&&typeof q==='object'?q:{},lat=+a.lat,lng=+a.lng,s=String(a.address||'').replace(/[<>]/g,'').trim().slice(0,200);return s.length<4?{err:n+'.address còn thiếu'}:a.lat==null||a.lng==null||!(lat>=8&&lat<=24&&lng>=102&&lng<=118)?{err:n+'.lat, '+n+'.lng còn thiếu hoặc nằm ngoài Việt Nam'}:{s,lat,lng}},A=pt(b.from,'from'),B=pt(b.to,'to');if(A.err||B.err)return A.err?A:B;
    const R=d=>d*Math.PI/180,h=Math.sin(R(B.lat-A.lat)/2)**2+Math.cos(R(A.lat))*Math.cos(R(B.lat))*Math.sin(R(B.lng-A.lng)/2)**2,km=Math.max(1,Math.round(2*6371*Math.asin(Math.sqrt(h))*1.35*10)/10);if(km>500)return {err:'Quãng đường quá 500 km'};
    let p=+v.giaMoCua,f=+v.kmMoCua;if(km>f){const T=v.bacKm||[];if(!T.length)p+=(km-f)*v.giaMoiKm;else for(const t of T){const to=t.denKm>0?t.denKm:Infinity;if(to<=f)continue;p+=(Math.min(km,to)-f)*t.gia;f=to;if(km<=to)break}}
    const d=new Date(now()+VN),H=d.getUTCHours(),g=C.gioCaoDiem||{},w=C.cuoiTuan||{},F=C.phuPhi||{},dy=d.getUTCDay();if((H>=g.sangTu&&H<g.sangDen)||(H>=g.chieuTu&&H<g.chieuDen))p*=1+(+g.tangPhanTram||0)/100;p*=1+((dy===6?+w.t7PhanTram:dy===0?+w.cnPhanTram:0)||0)/100;
    const L=[[`Cước ${String(v.ten).toLowerCase()} (${String(km).replace('.',',')} km)`,vnd(p)]];if(F.demPhanTram>0&&(F.demTu>F.demDen?H>=F.demTu||H<F.demDen:H>=F.demTu&&H<F.demDen))L.push([`Phụ phí ban đêm (+${F.demPhanTram}%)`,vnd(p*F.demPhanTram/100)]);
    const y=d.toISOString().slice(0,10);if(F.lePhanTram>0&&String(F.ngayLe||'').split(/[,;\s]+/).some(s=>s&&(s===y||s===y.slice(5))))L.push([`Phụ phí ngày lễ, Tết (+${F.lePhanTram}%)`,vnd(p*F.lePhanTram/100)]);
    const cod=Math.round(+b.cod||0),TH=C.thuHo||{},Z=TH.bac||[];let cf=0;if(cod<0||cod>(+TH.toiDa||0))return {err:'cod từ 0 đến '+(+TH.toiDa||0)};if(cod){cf=(Z.find(z=>cod<=z.den)||Z[Z.length-1]||{phi:0}).phi;L.push([`Phí thu hộ (${cod.toLocaleString('vi-VN')} đ)`,cf])}
    return {A,B,km,v,vid:String(b.vehicle||'bike'),L,cod,cf,total:L.reduce((s,l)=>s+l[1],0),C}}
  const view=o=>{const s=stOf(o);return {id:o.id,ref:o.ref||null,status:ST[s][0],status_text:ST[s][1],total:o.total,km:o.km,driver:s>=1&&s<=4&&o.drv?{name:o.drv[0],plate:o.drv[1]}:null}};
  const bad=(c,m)=>[c,{error:m}];
  function v1(p,b,ip){const key=String(b&&b.key||'');if(!/^nvc_[A-Za-z0-9_-]{32}$/.test(key)){return limit('apibad:'+ip,30,6e5)?bad(429,'Thử lại sau'):bad(401,'Thiếu khoá API hoặc khoá sai')}
    const ow=kv('apik:'+sha(key)),u=ow&&biz(ow.o);if(!u||u.lock)return limit('apibad:'+ip,30,6e5)?bad(429,'Thử lại sau'):bad(401,'Khoá API không còn dùng được');if(limit('api:'+u.ph,60,6e4))return bad(429,'Tối đa 60 lần gọi mỗi phút');
    const mine=()=>{const id=b.id?String(b.id).slice(0,40):b.ref?kv('aref:'+u.ph+':'+String(b.ref).slice(0,60)):'',o=id&&recOf(row('orders',id));return o&&(o.biz===u.ph||o.uid===u.ph)?o:null};
    if(p==='gia'){const q=quote(b);return q.err?bad(400,q.err):[200,{total:q.total,km:q.km,lines:q.L}]}
    if(p==='xem'){const o=mine();return o?[200,view(o)]:bad(404,'Không có đơn này')}
    if(p==='huy'){const o=mine();if(!o)return bad(404,'Không có đơn này');if(o.cancel)return [200,view(o)];if(!isOpen(o))return bad(409,'Tài xế đã nhận đơn, gọi NVC để huỷ');const w=row('orders',o.id),z={...o,cancel:{by:'Khách',why:'Huỷ qua API',t:now()}};store('orders',o.id,z,'api:'+u.ph,w);return [200,view(z)]}
    if(p!=='don')return bad(404,'Không có lệnh này');
    const ref=String(b.ref||'').replace(/[<>]/g,'').trim().slice(0,60);if(ref){const o=recOf(row('orders',kv('aref:'+u.ph+':'+ref)||''));if(o)return [200,{...view(o),duplicate:true}]} // gửi lại cùng ref: trả đơn cũ, không tạo thêm
    const R=b.receiver&&typeof b.receiver==='object'?b.receiver:{},rn=String(R.name||'').replace(/[<>]/g,'').trim().slice(0,60),rp=normPh(R.phone||'');if(!rn||!phOk(rp))return bad(400,'receiver.name, receiver.phone còn thiếu hoặc sai');const q=quote(b);if(q.err)return bad(400,q.err);
    if(closed({vid:q.vid,bulk:1,uid:u.ph}))return bad(503,'NVC đang tạm ngưng nhận đơn');if(q.cod){const n=S.byOw.all(u.ph).filter(r=>{const o=P(r.rec);return o&&!o.cancel&&stOf(o)===4}).length,need=+q.C.thuHo.soDonToiThieu||0;if(n<need)return bad(403,`Thu hộ mở khi đã giao thành công ${need} đơn, bạn có ${n}`)}
    if(overdue(u))return bad(402,'Công nợ đang quá hạn thanh toán');if(limit('apid:'+u.ph,500,DAY))return bad(429,'Tối đa 500 đơn mỗi ngày');
    const t=now();let i=0,id;do{id='VC'+String(t+i++).slice(-6)}while(row('orders',id));
    const N=b.sender&&typeof b.sender==='object'?b.sender:{},sp=normPh(N.phone||''),ga=[q.A.lat,q.A.lng],gb=[q.B.lat,q.B.lng],o={id,t,at:null,uid:u.ph,sn:String(N.name||u.biz.name||u.n||'').replace(/[<>]/g,'').slice(0,60),sp:phOk(sp)?sp:u.ph,from:q.A.s,to:q.B.s,drops:[q.B.s],rcv:[{n:rn,p:rp}],otp:[String(crypto.randomInt(1000,10000))],pics:[],val:0,ins:false,what:String(b.goods||'Hàng hoá').replace(/[<>]/g,'').slice(0,80),
      vid:q.vid,veh:q.v.ten,km:q.km,lines:q.L,sub:q.total,disc:0,promo:'',off:0,memD:0,biz:u.ph,total:q.total,retFee:vnd(q.L[0][1]*((q.C.hoanHang||{}).phanTramCuocChinh??100)/100),cod:q.cod,codFee:q.cf,codDrv:vnd(q.cf*((q.C.thuHo||{}).taiXeHuongPhanTram??100)/100),note:String(b.note||'').replace(/[<>]/g,'').slice(0,300),pay:DEBT,
      pool:'',bv:'',geo:{a:ga,b:gb},gp:[ga,gb],gk:1,eta:t+Math.ceil(((+q.v.phutDen||10)+q.km/25*60+10)*1.2/5)*3e5,manual:true,want:'',wantN:'',pickFee:0,s:0,ts:[t],drv:null,chat:[],api:1,...(ref?{ref}:{})};
    store('orders',id,o,'api:'+u.ph,null);if(ref)put('aref:'+u.ph+':'+ref,id);x.pushNew([o]);return [201,{...view(o),receiver_code:o.otp[0]}]}

  // ---- Chủ doanh nghiệp quản lý khoá và webhook trong app
  function api(b){const {v}=viewer(b&&b.toks);if(!v.c)return [401,{err:'login'}];const u=biz(v.c);if(!u)return [403,{err:'biz'}];const K='api:'+u.ph,c=kv(K)||{},out=(m={})=>{const d=kv(K)||{};return [200,{tail:d.tail||'',t:d.t||0,wh:d.wh||'',sec:d.sec||'',log:d.log||[],...m}]};
    if(!b.op)return out();if(limit('apiw:'+u.ph,20,6e5))return [429,{err:'wait'}];const who='c:'+u.ph;
    if(b.op==='key'){if(c.h)put('apik:'+c.h,null);const k='nvc_'+crypto.randomBytes(24).toString('base64url'),h=sha(k);put('apik:'+h,{o:u.ph});put(K,{...c,h,tail:k.slice(-4),t:now()});audit(who,'Tạo khoá API','…'+k.slice(-4));return out({key:k})} // khoá chỉ hiện một lần, máy chủ giữ bản băm
    if(b.op==='del'){if(c.h)put('apik:'+c.h,null);put(K,{...c,h:'',tail:'',t:0});audit(who,'Xoá khoá API','');return out()}
    if(b.op==='wh'){const w=String(b.url||'').trim(),z=w?urlOk(w):'';if(w&&!z)return [400,{err:'url'}];put(K,{...c,wh:z,sec:z?c.sec||crypto.randomBytes(24).toString('hex'):'',log:[],bad:0});audit(who,z?'Đặt webhook':'Tắt webhook',z);return out()}
    if(b.op==='thu'){if(!c.wh)return [400,{err:'url'}];queue({o:u.ph,id:'',s:0});return out()}
    return [400,{err:'op'}]}

  // ---- Webhook: đơn công nợ đổi trạng thái thì xếp hàng gửi; lỗi thử lại sau 1, 5, 30, 120 phút
  let run=false;const WAIT=[6e4,3e5,18e5,72e5],Q=()=>kv('whq')||[];
  function queue(e){const L=Q();if(L.length>=2000)return;L.push({...e,t:now(),at:now(),n:0,k:crypto.randomBytes(6).toString('hex')});put('whq',L);if(hook!==false)setImmediate(()=>flush().catch(q=>say('[WEBHOOK] '+(q&&q.message||q))))}
  function changed(o,old){if(!o||!o.biz||o.pay!==DEBT||o.demo)return;const c=kv('api:'+o.biz);if(!c||!c.wh)return;const s=stOf(o);if(old&&stOf(old)===s)return;queue({o:o.biz,id:o.id,s})}
  async function flush(){if(run)return 0;run=true;let n=0;try{for(let i=0;i<200;i++){const e=Q().find(q=>q.at<=now());if(!e)break;const c=kv('api:'+e.o),o=e.id?recOf(row('orders',e.id)):null,drop=()=>put('whq',Q().filter(q=>q.k!==e.k));if(!c||!c.wh||!biz(e.o)||(e.id&&!o)){drop();continue}
      const body=J(e.id?{event:'order.status',event_id:e.k,time:new Date(e.t).toISOString(),order:{...view(o),status:ST[e.s][0],status_text:ST[e.s][1]}}:{event:'test',event_id:e.k,time:new Date(e.t).toISOString()}),
        r=await (typeof hook==='function'?hook:post)(c.wh,{'content-type':'application/json','content-length':Buffer.byteLength(body),'user-agent':'NVC-Webhook/1','x-nvc-signature':'sha256='+crypto.createHmac('sha256',c.sec).update(body).digest('hex')},body),ok=r>=200&&r<300,d=kv('api:'+e.o);n++;
      if(d&&d.wh===c.wh){const f=ok?0:(d.bad||0)+1;put('api:'+e.o,{...d,bad:f,log:[{t:now(),id:e.id||'thử',ok,r},...(d.log||[])].slice(0,10)})}
      if(ok||e.n>=WAIT.length||!e.id)drop();else put('whq',Q().map(q=>q.k===e.k?{...q,n:q.n+1,at:now()+WAIT[q.n]}:q))}}finally{run=false}return n}
  return {check,fixUser,stub,bossO,v1,api,changed,flush,quote}};
module.exports.urlOk=urlOk;module.exports.ipBad=ipBad;
