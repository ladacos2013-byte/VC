// NVC – đồ ăn: quy tắc của đơn món (giá, phí giao, nhận, trả lại, chấm điểm). Máy chủ (server/nvc-da.js) và bản chạy thử dùng chung.
// Đơn món là một đơn giao hàng thường có thêm o.fd. o.total chỉ là phí giao (tài xế hưởng theo đó); tiền món ở o.fd.tien. Khách trả cả hai cho tài xế khi nhận món (VC.due).
// fd.tq=1: tài xế trả đủ tiền món cho quán lúc lấy, rồi thu lại của khách. NVC không giữ tiền món; phần trăm của NVC ghi vào sổ là số quán phải nộp.
// Đơn cũ (trước 2.101.0) không có fd.tq: khách trả NVC, NVC trả quán theo kỳ.
// fd.ch=1: đơn mua ở cửa hàng. Hai cách trả tiền hàng, NVC không giữ tiền ở cách nào:
//   fd.tq=1 trả khi nhận: như đơn món. fd.tr=1 trả trước: cửa hàng nhận đơn → khách chuyển khoản thẳng vào tài khoản cửa hàng (fd.ck) trong 15 phút, bấm đã chuyển (fd.bao)
//   → cửa hàng thấy tiền về, bấm đã nhận tiền (fd.trT, fd.tm=1) → mới gọi tài xế. Tài xế chỉ thu phí giao. Đơn huỷ sau khi khách trả: cửa hàng hoàn, ghi ở fd.hs {t, k: 'da' đã hoàn, 'ko' không nhận được tiền}
//   fd.hh: khi hết hàng thì 'bo' (bỏ món hết, giao phần còn lại) hay 'huy' (huỷ cả đơn); fd.bo: tên hàng cửa hàng đã bỏ vì hết
// fd.st: cho (chờ quán nhận) → lam (quán đã nhận, đang nấu) → xong (món đã xong)
(function(R,F){if(typeof module==='object'&&module.exports)module.exports=F(require('./vc-quan-kt.js'));else if(R.VC)R.VC.daKt=F(R.VC.quanKt)})(typeof self!=='undefined'?self:this,KT=>{'use strict';
const VN=7*36e5,CHO=3e5,TRA=9e5,NHAC=6e5,TOIDA=5e6,PHUT=[10,15,20,30,45],vnd=n=>Math.round(n/1000)*1000,obj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
const tx=(s,n)=>String(s==null?'':s).replace(/[<>]/g,'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,n),E=(c,err,x)=>[c,{err,...x}];
const kmOf=(A,B)=>{const R=d=>d*Math.PI/180,h=Math.sin(R(B[0]-A[0])/2)**2+Math.cos(R(A[0]))*Math.cos(R(B[0]))*Math.sin(R(B[1]-A[1])/2)**2;return Math.max(1,Math.round(2*6371*Math.asin(Math.sqrt(h))*1.35*10)/10)};
// Cước một chuyến theo bảng giá: mở cửa, bậc km, giờ cao điểm, cuối tuần, đêm, lễ. Trả các dòng [tên, tiền]
function cuoc(C,v,km,t){let p=+v.giaMoCua,f=+v.kmMoCua;if(km>f){const T=v.bacKm||[];if(!T.length)p+=(km-f)*v.giaMoiKm;else for(const t of T){const to=t.denKm>0?t.denKm:Infinity;if(to<=f)continue;p+=(Math.min(km,to)-f)*t.gia;f=to;if(km<=to)break}}
  const d=new Date(t+VN),H=d.getUTCHours(),g=C.gioCaoDiem||{},w=C.cuoiTuan||{},F=C.phuPhi||{},dy=d.getUTCDay();if((H>=g.sangTu&&H<g.sangDen)||(H>=g.chieuTu&&H<g.chieuDen))p*=1+(+g.tangPhanTram||0)/100;p*=1+((dy===6?+w.t7PhanTram:dy===0?+w.cnPhanTram:0)||0)/100;
  const L=[[`Cước ${String(v.ten).toLowerCase()} (${String(km).replace('.',',')} km)`,vnd(p)]];if(F.demPhanTram>0&&(F.demTu>F.demDen?H>=F.demTu||H<F.demDen:H>=F.demTu&&H<F.demDen))L.push([`Phụ phí ban đêm (+${F.demPhanTram}%)`,vnd(p*F.demPhanTram/100)]);
  const y=d.toISOString().slice(0,10);if(F.lePhanTram>0&&String(F.ngayLe||'').split(/[,;\s]+/).some(s=>s&&(s===y||s===y.slice(5))))L.push([`Phụ phí ngày lễ, Tết (+${F.lePhanTram}%)`,vnd(p*F.lePhanTram/100)]);return L}
const diem=p=>{const a=Array.isArray(p)?p.map(Number):[];return a.length===2&&a[0]>=8&&a[0]<=23.5&&a[1]>=102&&a[1]<=110?a.map(z=>Math.round(z*1e5)/1e5):null};
const ship=(K,km)=>{const C=K.ex(),L=cuoc(C,C.xe.bike,km,K.now());return {L,s:L.reduce((s,l)=>s+l[1],0)}};
// Km từ quán tới khách. Máy chủ đưa sẵn km đường thật (K.km, server/nvc-da.js); không có thì theo công thức cũ
const kmQ=(K,q,p)=>K.km&&K.km(q)||kmOf(q.gp,p);
// Khách xem được: không có số điện thoại, tài khoản, phần trăm của quán
function xemQ(K,q,p){const t=K.now(),m=KT.mo(q,t),km=p?kmQ(K,q,p):0;return {id:q.id,n:q.n,addr:q.addr,loai:q.loai,mota:q.mota||'',gp:q.gp,img:q.img,mo:m,sao:q.dg&&q.dg.n?[Math.round(q.dg.s/q.dg.n*10)/10,q.dg.n]:null,...(p?{km,ship:ship(K,km).s,xa:km>K.cfg().xa?1:0}:{})}}
// Kiểm tra giỏ theo thực đơn đang bán, giá lấy từ quán chứ không từ máy khách
function gio(q,M,t){if(!Array.isArray(M)||!M.length||M.length>40)return {err:'gio'};const L=[];let tien=0;
  for(const x of M){const d=(q.menu||[]).find(z=>z.id===String(obj(x).id));if(!d||KT.het(d,t))return {err:'het',mon:d?d.n:tx(obj(x).n,80)};const sl=Math.round(+x.sl),B=d.cb||[],T=d.tc||[],c=B.length?B.find(z=>z.n===x.cb):null,Z=[...new Set(Array.isArray(x.tc)?x.tc.map(String):[])].map(n=>T.find(z=>z.n===n));
    if(!(sl>=1&&sl<=50))return {err:'gio'};if(B.length&&!c||Z.some(z=>!z))return {err:'doi',mon:d.n};const p=d.p+(c?c.p:0)+Z.reduce((s,z)=>s+z.p,0);tien+=p*sl;L.push({id:d.id,n:d.n,sl,p,...(c?{cb:c.n}:{}),...(Z.length?{tc:Z.map(z=>z.n)}:{}),...(tx(x.gc,100)?{gc:tx(x.gc,100)}:{})})}
  return tien>TOIDA?{err:'nhieu'}:{L,tien}}
// Khách bấm đã chuyển khoản được khi cửa hàng đã nhận đơn mà chưa báo thấy tiền; đơn vừa tự huỷ vì quá giờ vẫn báo được trong 24 giờ để cửa hàng chuyển lại tiền
const choBao=(o,t)=>{const f=o.fd;return !!(f&&f.tr&&f.ck&&f.st==='lam'&&!f.tm&&!f.bao&&!f.hs&&(!o.cancel||t-o.cancel.t<864e5))};
const san=o=>!!(o.paid||o.fd.tm),canH=o=>!!(o.cancel&&o.fd&&o.fd.tr&&(o.fd.trT||o.fd.bao)&&!o.fd.hs),xauOf=(K,u,t)=>K.don(u).some(o=>o.fd&&o.fd.tm&&!o.fd.tr&&o.vang&&t-o.t<30*DAY); // trả khi nhận món: quán nhận là nấu
const sauPhi=f=>f.tien-vnd(f.tien*f.pct/100); // tròn nghìn để số hiện trên màn hình đúng bằng số chuyển khoản
const mota=L=>L.map(m=>`${m.sl} ${m.n}`).join(', ').slice(0,120),chay=o=>!o.cancel&&(o.s|0)<4;
// K: {now, ex() bảng giá, cfg() {kh, xa}, Q() các quán, get(id), putQ, don(uid), row(id), luu(đơn, đơn cũ, ai), usr(số), dong(số), otp(), bao(việc, đơn, quán)}
function khach(K,w,b){const t=K.now(),C=K.cfg(),op=String(b.op||''),p=diem(b.p);
  if(op==='sao'){const o=K.row(String(b.id||''));if(!w.c||!o||!o.fd||o.uid!==w.c)return E(404,'none');if((o.s|0)!==4||o.fd.sao)return E(409,'st');const s=Math.round(+b.s),x=tx(b.x,200);if(!(s>=1&&s<=5))return E(400,'sao');const q=K.get(o.fd.q);
    if(q)K.putQ({...q,dg:{n:(q.dg&&q.dg.n||0)+1,s:(q.dg&&q.dg.s||0)+s,L:[{s,t,...(x?{x}:{})},...(q.dg&&q.dg.L||[])].slice(0,20)}});K.luu({...o,fd:{...o.fd,sao:{s,t,...(x?{x}:{})}}},o,'c:'+w.c);return [200,{ok:true}]}
  if(op==='bao'){const o=K.row(String(b.id||''));if(!w.c||!o||!o.fd||o.uid!==w.c||!o.fd.tr)return E(404,'none');if(!choBao(o,t))return E(409,'st');const x={...o,fd:{...o.fd,bao:t}};K.luu(x,o,'c:'+w.c);K.bao('bao',x,K.get(o.fd.q));return [200,{ok:true,o:x}]}
  const q=op==='ds'?null:K.get(String(b.q||'')),ch=q?KT.laCH(q):!!b.ch,CL=KT.cfgL(C,ch);
  if(!CL.kh)return E(403,'tat');
  if(op==='ds')return [200,{ok:true,xa:C.xa,L:K.Q().filter(q=>q.st==='ok'&&q.menu.length&&KT.laCH(q)===ch).map(q=>xemQ(K,q,p)).filter(q=>!q.xa).sort((a,b)=>b.mo.mo-a.mo.mo||(a.km||0)-(b.km||0)).slice(0,200)}];
  if(!q||q.st!=='ok')return E(404,'quan');
  if(op==='xem')return [200,{ok:true,q:{...xemQ(K,q,p),menu:q.menu.map(d=>({id:d.id,n:d.n,d:d.d,p:d.p,g:d.g,img:d.img,cb:d.cb,tc:d.tc,...(KT.het(d,t)?{het:1}:{})})),dg:(q.dg&&q.dg.L||[]).slice(0,5)}}];
  if(op!=='gia'&&op!=='dat')return E(400,'bad');
  const m=KT.mo(q,t);if(!m.mo)return E(409,'dong',{mo:m});const g=gio(q,b.M,t);if(g.err)return E(400,g.err,g.mon?{mon:g.mon}:{});if(!p)return E(400,'p');const km=kmQ(K,q,p);if(km>C.xa)return E(400,'xa',{km,xa:C.xa});
  const S=ship(K,km),xau=!!w.c&&xauOf(K,w.c,t),tr=ch&&!!b.tr,gia={tien:g.tien,ship:S.s,tong:g.tien+S.s,km,tm:g.tien<=CL.tmTd&&!xau?1:0,tmTd:CL.tmTd,...(ch?{ck:g.tien<=CL.ckTd?1:0,ckTd:CL.ckTd}:{}),...(xau?{xau:1}:{})};if(op==='gia')return [200,{ok:true,...gia}];
  if(!w.c)return E(401,'login');const u=K.usr(w.c);if(!u)return E(409,'chua');if(u.lock)return E(403,'lock');if(K.dong(w.c))return E(503,'ngung');if(K.don(w.c).filter(o=>o.fd&&chay(o)&&!o.paid).length>=2)return E(409,'cho');if(tr){if(!gia.ck)return E(400,'ck',{ckTd:CL.ckTd})}else{if(xau)return E(403,'xau');if(!gia.tm)return E(400,'tm',{tmTd:CL.tmTd});if(K.don(w.c).some(o=>o.fd&&o.fd.tm&&!o.fd.tr&&chay(o)))return E(409,'tm1')}
  if(+b.tong!==gia.tong)return E(409,'gia',gia);const a=tx(b.a,160),n=tx(b.n,60)||u.n||'Khách',ph=String(b.ph||w.c).replace(/\D/g,'');if(a.length<4)return E(400,'p');if(!/^0\d{9}$/.test(ph))return E(400,'ph');
  let i=0,id;do{id='VC'+String(t+i++).slice(-6)}while(K.row(id));const gc=tx(b.gc,200),v=K.ex().xe.bike;
  const o={id,t,at:null,uid:w.c,sn:q.n,sp:q.ph,from:q.addr,to:a,drops:[a],rcv:[{n,p:ph,...(gc?{note:gc}:{})}],otp:[K.otp()],pics:[],val:0,ins:false,what:(ch?'Mua hàng: ':'Đồ ăn: ')+mota(g.L),vid:'bike',veh:v.ten,km,lines:S.L,sub:S.s,disc:0,promo:'',off:0,memD:0,biz:'',total:S.s,retFee:0,cod:0,codFee:0,codDrv:0,note:'',pay:'Người nhận trả',
    pool:'',bv:'',geo:{a:q.gp,b:p},gp:[q.gp,p],gk:1,gx:1,manual:true,want:'',wantN:'',pickFee:0,s:0,ts:[t],drv:null,chat:[],fd:{q:q.id,n:q.n,ma:id.slice(-4),mon:g.L,tien:g.tien,pct:q.pct,st:'cho',t,...(tr?{tr:1}:{tm:1,tq:1}),...(ch?{ch:1,hh:b.hh==='huy'?'huy':'bo'}:{})}};
  K.luu(o,null,'c:'+w.c);K.bao('moi',o,q);return [200,{ok:true,o}]}
// Quán xem đơn: không có mã nhận hàng, địa chỉ, số điện thoại của khách
const xemD=o=>({id:o.id,t:o.t,ma:o.fd.ma,mon:o.fd.mon,tien:o.fd.tien,nhan:sauPhi(o.fd),...(o.fd.tq?{tq:1}:{}),st:o.fd.st,kh:((o.rcv||[])[0]||{}).n||'',gc:((o.rcv||[])[0]||{}).note||'',phut:o.fd.phut||0,paid:o.paid||(o.fd.tm&&o.fd.nT)||0,tm:o.fd.tm||0,s:o.s|0,ts:o.ts||[],drv:o.dId&&o.drv?[o.drv[0],o.drv[1]]:null,huy:o.cancel?{by:o.cancel.by,why:o.cancel.why||''}:null,sao:o.fd.sao||null,...(o.fd.ch?{ch:1,hh:o.fd.hh,bo:o.fd.bo||[]}:{}),...(o.fd.tr?{tr:1,bao:o.fd.bao||0,trT:o.fd.trT||0,ho:canH(o)?1:0,hs:o.fd.hs||null}:{})});
function quan(K,w,b){const t=K.now(),op=String(b.op||''),q=K.Q().find(z=>z.ph===w.q);if(!q)return E(404,'none');
  if(op==='don')return [200,{ok:true,t,L:K.cua(q.id).filter(o=>o.t>t-2*864e5||canH(o)).sort((a,b)=>b.t-a.t).slice(0,200).map(xemD)}];
  if(q.st==='khoa')return E(403,'khoa');const o=K.row(String(b.id||''));if(!o||!o.fd||o.fd.q!==q.id)return E(404,'don');const f=o.fd,who='q:'+w.q,ok=(x,v)=>{K.luu(x,o,who);K.bao(v,x,q);return [200,{ok:true,o:xemD(x)}]};
  if(op==='hoan'){if(!canH(o))return E(409,'st');const k=b.k==='ko'?'ko':'da';return ok({...o,fd:{...f,hs:{t,k}}},'hoan')}
  if(o.cancel)return E(409,'huy');
  if(op==='nhan'){if(f.st!=='cho')return E(409,'st');const p=+b.phut;if(!PHUT.includes(p))return E(400,'bad');let h={};
    // Bớt hàng đã hết: chỉ khi khách đồng ý lúc đặt, và phải còn ít nhất một món
    if(Array.isArray(b.bo)&&b.bo.length){if(f.hh!=='bo')return E(409,'bo');const B=new Set(b.bo.map(Number)),L=f.mon.filter((m,i)=>!B.has(i));if([...B].some(i=>!f.mon[i])||!L.length)return E(400,'bo');h={mon:L,tien:L.reduce((s,m)=>s+m.p*m.sl,0),bo:f.mon.filter((m,i)=>B.has(i)).map(m=>m.n)}}
    return ok({...o,...(h.mon?{what:'Mua hàng: '+mota(h.mon)}:{}),fd:{...f,...h,st:'lam',phut:p,nT:t,...(f.tr?{ck:q.bank}:{})}},'nhan')}
  if(op==='ckve'){if(!f.tr||f.tm||f.st!=='lam')return E(409,'st');const {ck,...z}=f;return ok({...o,fd:{...z,tm:1,trT:t,nT:t}},'tien')}
  if(op==='xong'){if(f.st!=='lam'||!san(o))return E(409,'st');return ok({...o,fd:{...f,st:'xong',xT:t}},'xong')}
  if(op==='huy'){const y=tx(b.why,120);if(y.length<3)return E(400,'why');if(o.dId)return E(409,'tx');return ok({...o,cancel:{t,by:f.ch?'Cửa hàng':'Quán',why:y},...(f.tr&&!f.tm&&b.ko?{fd:{...f,hs:{t,k:'ko'}}}:{})},'huy')}
  return E(400,'bad')}
// Quá giờ: quán không nhận trong 5 phút, khách không chuyển khoản trong 15 phút sau khi quán nhận (khách báo đã chuyển thì để người xem)
function quet(K,L){const t=K.now();let n=0;for(const o of L){if(canH(o)&&!o.fd.nhacH&&t-Math.max(o.cancel.t,o.fd.bao||0)>DAY){const x={...o,fd:{...o.fd,nhacH:t}};K.luu(x,o,'máy chủ');K.bao('nhacH',x,K.get(o.fd.q));n++;continue}if(!o.fd||o.cancel||o.dId||o.paid)continue;const f=o.fd,y=f.st==='cho'&&t-o.t>CHO?(f.ch?'Cửa hàng':'Quán')+' chưa nhận đơn sau 5 phút':f.st==='lam'&&!f.tm&&!o.ckBao&&!f.bao&&t-f.nT>TRA?'Chưa nhận được chuyển khoản sau 15 phút':'';
  if(!y){if(f.tr&&f.bao&&!f.tm&&!f.nhac&&t-f.bao>NHAC){const x={...o,fd:{...f,nhac:t}};K.luu(x,o,'máy chủ');K.bao('nhac',x,K.get(f.q));n++}continue}const x={...o,cancel:{t,by:'NVC',why:y}};K.luu(x,o,'máy chủ');K.bao('het',x,K.get(f.q));n++}return n}
// ---- Sổ tiền của quán. Mỗi đơn giao xong ghi một dòng 'don' (tiền món trừ phần trăm lúc đặt); 'chinh' là NVC cộng trừ tay; 'tra' là đã chuyển khoản (âm: NVC trả quán, dương: quán nộp phí)
// Kỳ trả: chỉ trả các khoản trước mốc đầu kỳ này (0 giờ hôm nay, thứ 2, ngày 1), để không trả thiếu đơn đang chạy trong ngày
const DAY=864e5,d0=t=>Math.floor((t+VN)/DAY)*DAY-VN;
function moc(ky,t){const a=d0(t),d=new Date(a+VN);return ky==='ngay'?a:ky==='thang'?a-(d.getUTCDate()-1)*DAY:a-(d.getUTCDay()+6)%7*DAY}
function ke(ky,t){const m=moc(ky,t);if(ky==='ngay')return m+DAY;if(ky==='tuan')return m+7*DAY;const d=new Date(m+VN);return Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,1)-VN}
// Tài xế đã trả quán (fd.tq): quán đã cầm đủ tiền món nên dòng này chỉ là phí nợ NVC (số âm), m=0 để m-a vẫn là phí NVC
const dong=(o,t)=>({id:'D'+o.id,q:o.fd.q,t,k:'don',...(o.fd.tq||o.fd.tr?{a:sauPhi(o.fd)-o.fd.tien,m:0,mon:o.fd.tien}:{a:sauPhi(o.fd),m:o.fd.tien}),od:o.id,ma:o.fd.ma});
// K.tong(q, mốc) → {truoc, sau, tra}: tổng khoản trước mốc, từ mốc trở đi, đã trả (số âm)
function so(K,q){const t=K.now(),m=moc(q.ky,t),s=K.tong(q.id,m),no=s.truoc+s.tra;return {no,sau:s.sau,tong:no+s.sau,moc:m,ke:ke(q.ky,t)}}
function tien(K,w,b){const t=K.now(),op=String(b.op||'');
  if(w.q){const q=K.Q().find(z=>z.ph===w.q);if(!q)return E(404,'none');const den=t+1,tu=t-(b.dai?400:62)*DAY;return [200,{ok:true,ky:q.ky,pct:q.pct,...so(K,q),L:K.ds(q.id,tu,den)}]}
  if(!w.tien)return E(403,'role');
  if(op==='tien'){const L=K.Q().map(q=>({id:q.id,n:q.n,ph:q.ph,ky:q.ky,bank:q.bank,st:q.st,...so(K,q)})).filter(x=>x.no||x.sau).sort((a,b)=>b.no-a.no),d=new Date(t+VN),d1=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)-VN;return [200,{ok:true,L,tra:K.traDs(30),hh:K.hh(d1)}]}
  const q=K.get(String(b.id||''));if(!q)return E(404,'none');
  if(op==='so')return [200,{ok:true,L:K.ds(q.id,t-400*DAY,t+1)}];
  if(op==='tra'){const s=so(K,q),a=Math.min(s.no,s.tong);if(!(a>0))return E(409,'het');if(+b.a!==a)return E(409,'doi',{a});const e={id:'T'+t.toString(36)+q.id,q:q.id,t,k:'tra',a:-a,den:s.moc,by:w.a,n:q.n,bank:q.bank};K.ghi(e);K.baoTien('tra',q,e);return [200,{ok:true,e}]}
  if(op==='thu'){const s=so(K,q),a=-Math.max(s.no,s.tong);if(!(a>0))return E(409,'het');if(+b.a!==a)return E(409,'doi',{a});const e={id:'N'+t.toString(36)+q.id,q:q.id,t,k:'tra',a,den:s.moc,by:w.a,n:q.n};K.ghi(e);K.baoTien('thu',q,e);return [200,{ok:true,e}]}
  if(op==='chinh'){const a=Math.round(+b.a),x=tx(b.x,160);if(!a||a%1000||Math.abs(a)>1e7)return E(400,'a');if(x.length<3)return E(400,'x');const e={id:'C'+t.toString(36)+q.id,q:q.id,t,k:'chinh',a,x,by:w.a};K.ghi(e);K.baoTien('chinh',q,e);return [200,{ok:true,e}]}
  return E(400,'bad')}
// Bản chạy thử: đơn nằm trong VC.orders() của trình duyệt này
const khoMay=ex=>{const VC=window.VC,kq=KT.khoMay(),C=()=>KT.cfgOf(kq.cfg());return {now:()=>Date.now(),ex:()=>ex,cfg:C,Q:kq.all,get:kq.get,putQ:kq.put,don:u=>VC.orders().filter(o=>o.uid===u),cua:q=>VC.orders().filter(o=>o.fd&&o.fd.q===q),row:id=>VC.orders().find(o=>o.id===id)||null,
  luu:(o,cu)=>{const a=VC.orders();if(cu)a[a.findIndex(z=>z.id===o.id)]=o;else a.unshift(o);VC.saveOrders(a)},...(()=>{const rd=()=>{let x={};try{x=JSON.parse(localStorage.getItem('vc_quan')||'{}')}catch(e){}return x},all=()=>{const L=Array.isArray(rd().so)?rd().so:[],co=new Set(L.map(e=>e.id));for(const o of VC.orders())if(o.fd&&!o.cancel&&VC.stage(o)===4&&(o.paid||o.fd.tm)&&!co.has('D'+o.id))L.push(dong(o,+(o.ts||[])[4]||Date.now()));return L},S=(q,f)=>all().filter(e=>e.q===q&&f(e)).reduce((s,e)=>s+e.a,0);
    return {ghi:e=>{const x=rd();localStorage.setItem('vc_quan',JSON.stringify({...x,so:[...all().filter(z=>z.id!==e.id),e]}))},tong:(q,m)=>({truoc:S(q,e=>e.k!=='tra'&&e.t<m),sau:S(q,e=>e.k!=='tra'&&e.t>=m),tra:S(q,e=>e.k==='tra')}),ds:(q,a,b)=>all().filter(e=>e.q===q&&e.t>=a&&e.t<b).sort((x,y)=>y.t-x.t),traDs:n=>all().filter(e=>e.k==='tra').sort((x,y)=>y.t-x.t).slice(0,n),hh:d=>all().filter(e=>e.k==='don'&&e.t>=d).reduce((s,e)=>s+e.m-e.a,0),baoTien(){}}})(),
  usr:p=>VC.users()[p],dong:()=>false,otp:()=>String(1000+Math.floor(Math.random()*9000)),bao(){}}};
return {canH,choBao,PHUT,CHO,TRA,cuoc,kmOf,diem,gio,khach,quan,quet,xemD,tien,so,moc,ke,dong,san,khoMay}});
