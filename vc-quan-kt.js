// NVC – đồ ăn và cửa hàng: quy tắc chung của quán (hồ sơ, giờ mở cửa, thực đơn, duyệt). Máy chủ (server/nvc-quan.js) và bản chạy thử trên trình duyệt dùng chung tệp này.
(function(R,F){const m=F();if(typeof module==='object'&&module.exports)module.exports=m;else if(R.VC)R.VC.quanKt=m})(typeof self!=='undefined'?self:this,()=>{'use strict';
const LOAI=['Cơm','Phở, bún, mì','Bánh mì','Đồ ăn nhanh','Lẩu, nướng','Cà phê, trà sữa','Ăn vặt','Món chay','Món khác'],LOAI_CH=['Tạp hoá','Siêu thị nhỏ','Rau, trái cây','Đồ gia dụng','Mẹ và bé','Cửa hàng khác'],KY={ngay:'Mỗi ngày',tuan:'Mỗi tuần',thang:'Mỗi tháng'},THU=['Chủ nhật','Thứ 2','Thứ 3','Thứ 4','Thứ 5','Thứ 6','Thứ 7'];
const VN=7*36e5,DAY=864e5,MAXMON=300,tx=(s,n)=>String(s==null?'':s).replace(/[<>]/g,'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,n),obj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
const p2=n=>String(n).padStart(2,'0'),gio=m=>p2(Math.floor(m/60)%24)+':'+p2(m%60),phut=s=>{const m=/^(\d{1,2}):(\d\d)$/.exec(String(s||''));return m&&+m[1]<24&&+m[2]<60?+m[1]*60+ +m[2]:-1};
const mai=t=>(Math.floor((t+VN)/DAY)+1)*DAY-VN; // 0 giờ ngày mai, giờ Việt Nam
const CFG0={dk:1,pct:15,ky:'tuan',kh:0,xa:10,tm:1,tmTd:300000,chKh:0,chPct:5,chTm:300000,chCk:2000000},cfgOf=c=>({...CFG0,...obj(c)});
// Cửa hàng là quán bán hàng hoá (loại nằm trong LOAI_CH), dùng chung hồ sơ, duyệt, sổ tiền với quán ăn; công tắc, phí, giới hạn tiền riêng
const laCH=q=>LOAI_CH.includes(typeof q==='string'?q:q&&q.loai),cfgL=(C,ch)=>ch?{kh:C.chKh,pct:C.chPct,tmTd:C.chTm,ckTd:C.chCk}:{kh:C.kh,pct:C.pct,tmTd:C.tmTd,ckTd:0};
// Mã ngân hàng để tạo mã QR chuyển khoản; không có tên trong bảng thì chỉ hiện số tài khoản
const NH={vietcombank:970436,vcb:970436,vietinbank:970415,bidv:970418,agribank:970405,mbbank:970422,mb:970422,techcombank:970407,acb:970416,vpbank:970432,tpbank:970423,sacombank:970403,vib:970441,hdbank:970437,shb:970443,ocb:970448,msb:970426,seabank:970440,lpbank:970449,eximbank:970431},maNH=t=>String(NH[String(t||'').toLowerCase().replace(/[^a-z]/g,'')]||'');
// Giờ mở cửa: 7 ngày (0 = Chủ nhật), mỗi ngày tối đa 2 ca [phút mở, phút đóng]; đóng nhỏ hơn hoặc bằng mở là bán qua đêm
function gioOk(H){if(!Array.isArray(H)||H.length!==7)return null;const o=[];for(const d of H){if(!Array.isArray(d)||d.length>2)return null;const D=[];for(const c of d){if(!Array.isArray(c)||c.length!==2)return null;const [a,b]=c.map(Number);if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||a>1439||b<0||b>1439)return null;D.push([a,b])}
  D.sort((x,y)=>x[0]-y[0]);if(D.length===2&&(D[0][1]<=D[0][0]||D[0][1]>D[1][0]))return null;o.push(D)}return o.some(d=>d.length)?o:null}
function trongGio(H,t){const v=t+VN,m=Math.floor(v%DAY/6e4),d=new Date(v).getUTCDay();for(const [a,b] of H[d]||[])if(b>a?m>=a&&m<b:m>=a)return true;for(const [a,b] of H[(d+6)%7]||[])if(b<=a&&m<b)return true;return false}
// Quán đang nhận đơn không. ly: st (chưa duyệt), nghi (tự tạm nghỉ), gio (ngoài giờ), mon (chưa có món còn bán)
const het=(d,t)=>!!d.het&&(d.het<0||t<d.het);
function mo(q,t){if(q.st!=='ok')return {mo:false,ly:'st'};if(q.nghi&&(q.nghi<0||t<q.nghi))return {mo:false,ly:'nghi',den:q.nghi};if(!q.hrs||!trongGio(q.hrs,t))return {mo:false,ly:'gio',...ke(q.hrs,t)};if(!(q.menu||[]).some(d=>!het(d,t)))return {mo:false,ly:'mon'};return {mo:true}}
function ke(H,t){if(!H)return {};const v=t+VN,d=new Date(v).getUTCDay(),m=Math.floor(v%DAY/6e4);for(let i=0;i<8;i++)for(const [a] of H[(d+i)%7]||[])if(i||a>m)return {thu:(d+i)%7,luc:gio(a),nay:!i};return {}}
// ---- Kiểm tra hồ sơ. Trả {x} đã làm sạch hoặc {bad: tên ô sai}
function hoSo(b,cu){b=obj(b);const x={n:tx(b.n,60),own:tx(b.own,60),addr:tx(b.addr,140),loai:LOAI.includes(b.loai)||laCH(b.loai)?b.loai:'',mota:tx(b.mota,200)},gp=Array.isArray(b.gp)?b.gp.map(Number):[],k=obj(b.bank);
  if(x.n.length<2)return {bad:'n'};if(x.own.length<2)return {bad:'own'};if(x.addr.length<6)return {bad:'addr'};
  if(gp.length!==2||!gp.every(Number.isFinite)||gp[0]<8||gp[0]>23.5||gp[1]<102||gp[1]>110)return {bad:'gp'};if(!x.loai||cu&&cu.loai&&laCH(cu)!==laCH(x))return {bad:'loai'};
  x.gp=gp.map(z=>Math.round(z*1e5)/1e5);x.hrs=gioOk(b.hrs);if(!x.hrs)return {bad:'hrs'};
  x.bank={ten:tx(k.ten,40),so:String(k.so==null?'':k.so).replace(/[^0-9A-Za-z]/g,'').slice(0,24),chu:tx(k.chu,60)};if(x.bank.ten.length<2||x.bank.so.length<5||x.bank.chu.length<2)return {bad:'bank'};
  const mst=String(b.mst||'').replace(/[\s.]/g,'');if(mst&&!/^\d{10}(-?\d{3})?$|^\d{12}$/.test(mst))return {bad:'mst'};if(mst)x.mst=mst;if(!b.img&&!(cu&&cu.img))return {bad:'img'};return {x}}
// Lựa chọn của món: cb = khách chọn một (cỡ, loại), tc = món thêm chọn nhiều. Giá là số tiền cộng thêm
function lua(L){if(L==null)return [];if(!Array.isArray(L)||L.length>15)return null;const o=[];for(const z of L){const n=tx(obj(z).n,40),p=Math.round(+obj(z).p||0);if(!n||p<0||p>1e6||p%1000||o.some(y=>y.n===n))return null;o.push({n,p})}return o}
function mon(b){b=obj(b);const x={n:tx(b.n,80),d:tx(b.d,200),p:Math.round(+b.p),g:tx(b.g,40)||'Món chính'};if(x.n.length<2)return {bad:'n'};if(!(x.p>=1000&&x.p<=1e7)||x.p%1000)return {bad:'p'};for(const k of ['cb','tc']){const L=lua(b[k]);if(!L)return {bad:k};if(L.length)x[k]=L}return {x}}
// ---- Mọi thao tác. K: kho dữ liệu {now, all, get, byPh, put, cfg, setCfg, anh(dataURL)→mã ảnh hoặc '', bao(việc, quán, thêm), nk(ai, việc, chi tiết)}; w: {q: số quán} hoặc {a: tên quản trị, chu, tien}
const chung=q=>{const {giay,...x}=q;return {...x,giay:giay?1:0}},E=(c,err,x)=>[c,{err,...x}];
// Quản trị không phải chủ hay kế toán: không thấy số tài khoản
const ql=(q,w)=>{const x=chung(q);if(!w.chu&&!w.tien)delete x.bank;return x};
function anhMoi(K,s,cu){if(s===undefined||s===cu)return {k:cu||''};if(!s)return {k:''};const k=K.anh(s);return k?{k}:{loi:1}}
function quan(K,w,b){const t=K.now(),C=cfgOf(K.cfg()),op=String(b.op||''),q=K.byPh(w.q),who='q:'+w.q,ok=x=>{K.put(x);return [200,{ok:true,q:chung(x)}]};
  if(op==='xem')return [200,{ok:true,q:q?chung(q):null,cfg:C,t}];
  if(op==='dk'){if(q)return E(409,'exists');if(!C.dk)return E(403,'off');const r=hoSo(b.x);if(r.bad)return E(400,'form',{bad:r.bad});const pct=cfgL(C,laCH(r.x)).pct;if(b.dy==null||b.dy===''||+b.dy!==pct)return E(400,'dy',{cfg:C});
    const a=anhMoi(K,b.x.img),g=anhMoi(K,b.x.giay);if(a.loi||!a.k||g.loi)return E(400,'anh');
    const id='Q'+(Math.max(0,...K.all().map(z=>+z.id.slice(1)||0))+1),x={id,ph:w.q,...r.x,img:a.k,...(g.k?{giay:g.k}:{}),st:'cho',pct,ky:C.ky,dy:{t,pct,ky:C.ky},menu:[],t};
    const z=ok(x);K.nk(who,laCH(x)?'Cửa hàng đăng ký':'Quán đăng ký',`${id} · ${x.n}`);K.bao('moi',x);return z}
  if(!q)return E(404,'none');if(q.st==='khoa')return E(403,'khoa');
  const m=q.menu,i=m.findIndex(d=>d.id===String(b.id||''));
  switch(op){
    case 'giay':return [200,{ok:true,d:q.giay?K.xemAnh(q.giay):''}];
    case 'luu':{const r=hoSo(b.x,q);if(r.bad)return E(400,'form',{bad:r.bad});const a=anhMoi(K,b.x.img||undefined,q.img),g=anhMoi(K,b.x.giay||undefined,q.giay);if(a.loi||g.loi)return E(400,'anh');
      const doi=[['n','tên quán'],['own','chủ quán'],['addr','địa chỉ'],['gp','vị trí'],['bank','tài khoản nhận tiền']].filter(([k])=>JSON.stringify(q[k])!==JSON.stringify(r.x[k])).map(z=>z[1]),x={...q,...r.x,img:a.k};if(!r.x.mst)delete x.mst;if(g.k)x.giay=g.k;
      if(doi.length){K.nk(who,'Quán sửa hồ sơ',`${q.id} · ${doi.join(', ')}`);if(q.st==='ok'&&doi.includes('tài khoản nhận tiền'))K.bao('bank',x)}return ok(x)}
    case 'gui':if(q.st!=='no')return E(409,'st');{const x={...q,st:'cho',t};delete x.why;const z=ok(x);K.nk(who,'Quán gửi lại hồ sơ',q.id);K.bao('moi',x);return z}
    case 'nghi':{const x={...q},k=String(b.k||'');if(k==='mo')delete x.nghi;else if(k==='30'||k==='60')x.nghi=t+k*6e4;else if(k==='nay')x.nghi=mai(t);else if(k==='lau')x.nghi=-1;else return E(400,'bad');return ok(x)}
    case 'mon':{const r=mon(b.x);if(r.bad)return E(400,'form',{bad:r.bad});const cu=b.id?m[i]:null;if(b.id&&!cu)return E(404,'mon');if(!cu&&m.length>=MAXMON)return E(400,'nhieu');const a=anhMoi(K,b.x.img,cu&&cu.img);if(a.loi)return E(400,'anh');
      const d={id:cu?cu.id:'M'+((q.so||0)+1),...r.x,...(a.k?{img:a.k}:{}),...(cu&&cu.het?{het:cu.het}:{})},x={...q,menu:cu?m.map(z=>z===cu?d:z):[...m,d]};if(!cu)x.so=(q.so||0)+1;return ok(x)}
    case 'xoa':if(i<0)return E(404,'mon');return ok({...q,menu:m.filter((z,j)=>j!==i)});
    case 'het':{if(i<0)return E(404,'mon');const k=String(b.k||''),h=k==='nay'?mai(t):k==='lau'?-1:k==='con'?0:null;if(h===null)return E(400,'bad');const d={...m[i]};if(h)d.het=h;else delete d.het;return ok({...q,menu:m.map((z,j)=>j===i?d:z)})}}
  return E(400,'bad')}
function quanTri(K,w,b){const op=String(b.op||''),who='a:'+w.a,C=cfgOf(K.cfg());
  if(op==='ds')return [200,{ok:true,L:K.all().map(z=>ql(z,w)),cfg:C}];
  const q=K.get(String(b.id||''));
  if(op==='giay')return q?[200,{ok:true,d:q.giay?K.xemAnh(q.giay):''}]:E(404,'none');
  if(!w.chu)return E(403,'chu');
  if(op==='cfg'){const p=+b.pct;if(!(p>=0&&p<=50)||!KY[b.ky])return E(400,'bad');const xa=b.xa==null?C.xa:Math.round(+b.xa);if(!(xa>=1&&xa<=50))return E(400,'bad');const c={...C,dk:b.dk?1:0,pct:Math.round(p*10)/10,ky:b.ky,kh:b.kh==null?C.kh:b.kh?1:0,xa,tm:1,tmTd:b.tmTd==null?C.tmTd:Math.round(+b.tmTd)};if(!(c.tmTd>=50000&&c.tmTd<=1e6))return E(400,'bad');K.setCfg(c);K.nk(who,'Đổi cài đặt quán ăn',`${c.pct}% · ${KY[c.ky]} · ${c.dk?'nhận':'ngưng nhận'} quán mới · khách ${c.kh?'đặt được':'chưa đặt được'} đồ ăn · tối đa ${c.xa} km · tiền món tối đa ${c.tmTd.toLocaleString('vi-VN')} đ`);return [200,{ok:true,cfg:c}]}
  if(op==='cfgch'){const p=+b.pct,tm=Math.round(+b.tm),ck=Math.round(+b.ck);if(!(p>=0&&p<=50)||!(tm>=50000&&tm<=1e6)||!(ck>=50000&&ck<=5e6))return E(400,'bad');const c={...C,chKh:b.kh?1:0,chPct:Math.round(p*10)/10,chTm:tm,chCk:ck};K.setCfg(c);K.nk(who,'Đổi cài đặt cửa hàng',`${c.chPct}% · khách ${c.chKh?'mua được':'chưa mua được'} · trả khi nhận tối đa ${tm.toLocaleString('vi-VN')} đ · trả trước tối đa ${ck.toLocaleString('vi-VN')} đ`);return [200,{ok:true,cfg:c}]}
  if(!q)return E(404,'none');const x={...q},why=tx(b.why,200);let v='';
  if(op==='duyet'){if(q.st!=='cho'&&q.st!=='no')return E(409,'st');x.st='ok';x.okT=K.now();delete x.why;v='Duyệt quán'}
  else if(op==='no'){if(q.st!=='cho')return E(409,'st');if(why.length<3)return E(400,'why');x.st='no';x.why=why;v='Trả lại hồ sơ quán'}
  else if(op==='khoa'){if(q.st==='khoa')return E(409,'st');if(why.length<3)return E(400,'why');x.cu=q.st;x.st='khoa';x.why=why;v='Khoá quán'}
  else if(op==='mokhoa'){if(q.st!=='khoa')return E(409,'st');x.st=q.cu||'cho';delete x.cu;delete x.why;v='Mở khoá quán'}
  else if(op==='pct'){const p=Math.round(+b.pct*10)/10;if(!(p>=0&&p<=50)||!KY[b.ky])return E(400,'bad');if(p===q.pct&&b.ky===q.ky)return [200,{ok:true,q:ql(q,w)}];x.pct=p;x.ky=b.ky;v='Đổi phần trăm quán'}
  else return E(400,'bad');
  K.put(x);K.nk(who,v,`${x.id} · ${x.n}${why&&x.why?' · '+why:''}${op==='pct'?` · ${q.pct}% ${KY[q.ky]} → ${x.pct}% ${KY[x.ky]}`:''}`);K.bao(op,x,{cu:q.pct});return [200,{ok:true,q:ql(x,w)}]}
// Bản chạy thử chưa có máy chủ: cất ngay trên trình duyệt này
const khoMay=()=>{const rd=()=>{try{return obj(JSON.parse(localStorage.getItem('vc_quan')||'{}'))}catch(e){return {}}},wr=x=>localStorage.setItem('vc_quan',JSON.stringify({...rd(),...x})),all=()=>Array.isArray(rd().L)?rd().L:[];
  return {now:()=>Date.now(),all,get:id=>all().find(q=>q.id===id)||null,byPh:ph=>all().find(q=>q.ph===ph)||null,put:q=>{const L=all(),i=L.findIndex(z=>z.id===q.id);if(i<0)L.push(q);else L[i]=q;wr({L})},cfg:()=>rd().cfg,setCfg:c=>wr({cfg:c}),
    anh:d=>/^data:image\/(jpeg|png|webp);base64,/.test(String(d))?d:'',xemAnh:k=>k,bao(){},nk(){}}};
return {LOAI,LOAI_CH,laCH,cfgL,maNH,KY,THU,cfgOf,gio,phut,mo,het,hoSo,mon,quan,quanTri,khoMay}});
