// VIETMAP: gợi ý địa chỉ cho khách, chỉ đường cho tài xế. Chủ dán khoá ở tab Bảng giá. Không có khoá, đang tắt, hết lượt hoặc VIETMAP lỗi
// thì trả null để máy chủ dùng bản đồ dự phòng của NVC (nvc-bd.js). Khoá không trả về trình duyệt, không ghi nhật ký. Km tính cước cũng lấy từ đây (gia), cùng lộ trình với chỉ đường của tài xế.
// Nền bản đồ (/api/ve) là bản đồ vector của VIETMAP, dùng khoá riêng: consumer Public Tile. Tải qua máy chủ NVC nên khoá không lộ.
// kv: vmc = {key, tkey: khoá nền, off, max} · vmn = {d: ngày, n: số lượt đã dùng, b: đã báo chủ} · vme = {t, e: lỗi gần nhất}
'use strict';
const URL0='https://maps.vietmap.vn/api/',HN=[21.0287,105.8524],VN=7*36e5,LOI=['khoa','het','nhanh','mang'];
// Đường vẽ của VIETMAP là chuỗi nén kiểu Google, 5 số lẻ
function giai(s){const P=[];let i=0,a=0,b=0;const so=()=>{let r=0,k=0,c;do{c=s.charCodeAt(i++)-63;r|=(c&31)<<k;k+=5}while(c>=32&&i<s.length);return r&1?~(r>>1):r>>1};while(i<s.length){a+=so();b+=so();P.push([a/1e5,b/1e5])}return P}
module.exports=x=>{const {S,P,J,now,audit,viewer,limit,pushChu,gon}=x,kv=k=>P((S.kvGet.get(k)||{}).v)||{},put=(k,v)=>S.kvPut.run(k,J(v)),tx=(s,n)=>String(s??'').replace(/[<>\r\n]/g,' ').trim().slice(0,n),cfg=()=>({max:2000,...kv('vmc')}),on=()=>{const c=cfg();return !!c.key&&!c.off};
  const nay=()=>{const d=new Date(now()+VN).toISOString().slice(0,10),n=kv('vmn');return n.d===d?n:{d,n:0}},loi=m=>Object.assign(new Error(m),{ma:m}),NGHI={},REF=new Map(),NHO=new Map(),nho=(M,k,v,n)=>{M.delete(k);M.set(k,v);if(M.size>n)M.delete(M.keys().next().value);return v};let ver='v3',vn='v4';
  const bao=(e,t)=>{const n=nay();if(n.b)return;n.b=1;put('vmn',n);pushChu({title:'🗺️ VIETMAP đang không dùng được',body:t+' App đang dùng bản đồ dự phòng của NVC.',url:'admin.html?tab=price',tag:'vmap'})};
  // Mỗi lần gọi là một lượt của gói. Lỗi chỉ trả mã ngắn vì địa chỉ gọi có chứa khoá. Loại nào vừa lỗi thì nghỉ, để khách khỏi phải chờ
  async function goi(p,q,ep){const loai=p.split('/')[0],n=nay(),c=cfg();if(!ep){if(!on())throw loi('tat');if(NGHI[loai]>now())throw loi('nghi');if(n.n>=c.max){bao('het','Đã dùng hết '+c.max+' lượt đặt cho hôm nay.');throw loi('het')}}n.n++;put('vmn',n);let r,j;
    const hong=(m,ms)=>{NGHI[loai]=now()+ms;put('vme',{t:now(),e:m});if(m==='khoa')bao(m,'VIETMAP không nhận khoá.');return loi(m)};
    try{r=await (x.fetch||fetch)(URL0+p+'?'+new URLSearchParams([['apikey',c.key||''],...q]),{signal:AbortSignal.timeout(ep?8e3:3500)});if(r.ok)j=await r.json()}catch(e){throw hong('mang',3e4)}
    if(r.status===401||r.status===403)throw hong('khoa',6e5);if(r.status===429)throw hong('nhanh',12e4);if(!r.ok){if(r.status===404||r.status===410||loai==='reverse'&&r.status===400)throw loi('ko');throw hong('mang',3e4)}return j}
  // ---- Gợi ý địa chỉ: chưa có toạ độ, khách chọn mới hỏi chỗ ghim
  async function tim(q,p,ep){const L=await goi('autocomplete/v4',[['text',q],['focus',(p||HN).join()],['display_type','2']],ep);if(!Array.isArray(L))return [];
    return L.filter(z=>z&&typeof z.ref_id==='string'&&(z.name||z.display)).slice(0,8).map(z=>{const n=tx(z.name||z.display,120),k=tx(z.address||'',120);nho(REF,z.ref_id,1,8000);return {n,k:k===n?'':k,r:z.ref_id,c:/^\s*(số\s+)?\d/i.test(n)?0:2}})}
  async function ghim(r,ep){const b=await goi('place/v4',[['refid',r]],ep),a=+(b&&b.lat),o=+(b&&b.lng);return a&&o&&Math.abs(a)<=90&&Math.abs(o)<=180?[+a.toFixed(5),+o.toFixed(5)]:null}
  // ---- Toạ độ → địa chỉ. Chỉ nhận kết quả trong 200 m; ưu tiên chỗ có số nhà trong 60 m
  async function nguoc(p){const g=()=>goi('reverse/'+vn,[['lat',p[0]],['lng',p[1]],...(vn==='v4'?[['display_type','2']]:[])]);let L;try{L=await g()}catch(e){if(e.ma!=='ko')throw e;vn=vn==='v4'?'v3':'v4';L=await g()}if(!Array.isArray(L))return '';
    const so=s=>/^(số\s+)?\d/i.test(s),R=L.map(z=>{if(!z)return 0;const n=tx(z.name,120),a=tx(z.address,160),d=Math.hypot((z.lat-p[0])*111195,(z.lng-p[1])*111195*Math.cos(p[0]*Math.PI/180));return {d,t:!n?a||tx(z.display,200):!a||a===n?n:a.startsWith(n)||so(a)&&!so(n)?a:n+', '+a}}).filter(z=>z&&z.t.length>3&&z.d<=200).sort((a,b)=>a.d-b.d);
    return ((R.find(z=>z.d<=60&&so(z.t))||R[0]||{}).t||'').slice(0,160)}
  async function nguocApi(o,ip){if(!on()||!Array.isArray(o)||o.length!==2||!o.every(v=>typeof v==='number'&&isFinite(v))||Math.abs(o[0])>90||Math.abs(o[1])>180)return null;const p=o.map(v=>+v.toFixed(5)),k='n|'+o.map(v=>v.toFixed(4)),m=NHO.get(k);if(m&&now()-m.t<6e5)return [200,{ok:true,s:'v',a:m.r}];if(nhieu(ip))return null;
    try{const a=await nguoc(p);if(!a)return null;nho(NHO,k,{t:now(),r:a},1000);return [200,{ok:true,s:'v',a}]}catch(e){return null}}
  const nhieu=ip=>limit('vm:'+ip,60,6e4)||limit('vmd:'+ip,800,864e5);
  // /api/tim {q, p} hoặc {ref}: khách chọn một gợi ý → {ok, p}. {o: [lat, lng]}: địa chỉ chỗ đang đứng → {ok, a}. null: máy chủ dùng bản đồ dự phòng
  async function timApi(b,ip){b=b||{};if(b.o!==undefined)return nguocApi(b.o,ip);if(b.ref!==undefined){const r=b.ref;if(typeof r!=='string'||!REF.has(r))return [400,{err:'ref'}];const c=REF.get(r);if(c!==1)return [200,{ok:true,p:c}];if(nhieu(ip))return [429,{err:'nhanh'}];try{const p=await ghim(r);if(p)nho(REF,r,p,8000);return p?[200,{ok:true,p}]:[404,{err:'ko'}]}catch(e){return [503,{err:'ban'}]}}
    const q=typeof b.q==='string'?b.q.trim().replace(/\s+/g,' ').slice(0,100):'';if(q.length<3||!on())return null;const p=Array.isArray(b.p)&&b.p.length===2&&b.p.every(v=>typeof v==='number'&&isFinite(v)&&Math.abs(v)<=180)?b.p.map(v=>+v.toFixed(2)):null,k=q.toLowerCase()+'|'+(p||''),m=NHO.get(k);
    if(m&&now()-m.t<6e5)return [200,{ok:true,s:'v',r:m.r}];if(nhieu(ip))return null;try{const r=await tim(q,p);if(!r.length)return null;nho(NHO,k,{t:now(),r},1000);return [200,{ok:true,s:'v',r}]}catch(e){return null}}
  // ---- Chỉ đường cho tài xế: km, phút, đường vẽ
  async function duong(a,b,v,ep){const q=[['point',a.join()],['point',b.join()],['points_encoded','true'],['vehicle',v==='m'?'motorcycle':'car']];let j;try{j=await goi('route/'+ver,q,ep)}catch(e){if(e.ma!=='ko')throw e;ver=ver==='v3'?'v4':'v3';j=await goi('route/'+ver,q,ep)}
    const w=j&&Array.isArray(j.paths)&&j.paths[0];if(!w||!(w.distance>=0)||!(w.time>=0))return null;let L=[];if(typeof w.points==='string')L=giai(w.points);else if(w.points&&Array.isArray(w.points.coordinates))L=w.points.coordinates.map(c=>[c[1],c[0]]);if(L.length<2||L.some(c=>!(Math.abs(c[0])<=90&&Math.abs(c[1])<=180)))return null;return [Math.round(w.distance/10)/100,Math.round(w.time/6e3)/10,gon(L)]}
  // Một chặng, nhớ 10 phút: báo giá cho khách và chỉ đường cho tài xế dùng chung nên ra cùng lộ trình
  async function chang(c,v,chan){const k='d|'+v+'|'+c.map(p=>p.map(v=>v.toFixed(4))).join('|'),m=NHO.get(k);if(m&&now()-m.t<6e5)return m.r;if(chan&&chan())throw loi('nhanh');const z=await duong(c[0],c[1],v);if(!z)throw loi('ko');return nho(NHO,k,{t:now(),r:z},1000).r}
  // Km tính cước. C: các cặp điểm, V: loại xe ('m', 'o') → [{m:[km,phút], o:[km,phút]}] theo từng cặp; thiếu loại nào thì nơi gọi dùng bản đồ dự phòng. Hỏi 6 chặng một lúc, mỗi máy tối đa 400 chặng mới mỗi giờ
  async function gia(C,V,ip){const R=C.map(()=>({}));if(!on())return R;const L=C.flatMap((c,i)=>V.map(v=>[i,c,v])),lam=async()=>{for(let x;x=L.shift();)try{const z=await chang(x[1],x[2],()=>limit('vmg:'+ip,400,36e5));if(z[0]>0)R[x[0]][x[2]]=[z[0],z[1]]}catch(e){}};await Promise.all(Array.from({length:6},lam));return R}
  async function duongApi(b,ip){if(!on()||!b||b.ve!==1||(b.v!=='m'&&b.v!=='o')||!Array.isArray(b.c)||!b.c.length||b.c.length>4)return null;const C=b.c;if(!C.every(c=>Array.isArray(c)&&c.length===2&&c.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>typeof v==='number'&&isFinite(v))&&Math.abs(p[0])<=90&&Math.abs(p[1])<=180)))return null;if(nhieu(ip))return null;
    try{const r=await Promise.all(C.map(c=>chang(c,b.v)));return [200,{ok:true,s:'v',r:r.map(z=>({[b.v]:z}))}]}catch(e){return null}}
  // ---- Nền bản đồ vector: máy chủ lấy hộ style.json, ô bản đồ (.pbf), phông chữ, biểu tượng rồi gỡ khoá trước khi trả. VIETMAP tính 25 ô là 1 lượt.
  // Giữ trong bộ nhớ tối đa 48 MB, 1 ngày. Không lấy được thì trả mã lỗi, app báo khách và cho thử lại; không có nền nào khác thay vào.
  const NEN=new Map(),DANG=new Map(),KIEU={json:'application/json; charset=utf-8',pbf:'application/x-protobuf',mvt:'application/x-protobuf',png:'image/png',webp:'image/webp'},STYLE='maps/styles/tm/style.json',ONEN=/\/(\d{1,2})\/(\d{1,7})\/(\d{1,7})\.(?:pbf|mvt|png|webp)$/;let nt=0,nb=0,en='';
  const giu=(u,r)=>{const c=NEN.get(u);if(c)nb-=c.b.length;NEN.delete(u);NEN.set(u,r);nb+=r.b.length;while(nb>48e6&&NEN.size>1){const [k,v]=NEN.entries().next().value;nb-=v.b.length;NEN.delete(k)}return r};
  // Chỉ nhận đường dẫn dưới maps/ của VIETMAP, đúng đuôi tệp; ô bản đồ thì chỉ vùng Việt Nam. Không nhận ảnh vệ tinh
  function hopLe(u){if(typeof u!=='string'||u.length>300||!/^maps\/[\w\-.,%@/ ]+\.(json|pbf|mvt|png|webp)$/.test(u)||/^maps\/(tiles|styles)\/(st|hm)\//.test(u))return false;let d;try{d=decodeURIComponent(u)}catch(e){return false}if(/\.\.|[\\%?#\x00-\x1f]|\/\//.test(d))return false;
    const m=ONEN.exec(u);if(!m)return true;const [z,a,y]=m.slice(1,4).map(Number),n=2**z,lng=a/n*360-180,lat=Math.atan(Math.sinh(Math.PI*(1-2*y/n)))*180/Math.PI,o=360/n;return z<=20&&a<n&&y<n&&(z<5||!(lng>118||lng+o<101||lat<7||lat-o>24.5))}
  // Mở một bản đồ là app hỏi cả chục tệp cùng lúc: gọi VIETMAP nhiều nhất 6 tệp một lượt, bị từ chối vì gọi dồn hoặc lỗi mạng thì chờ rồi gọi lại tệp đó.
  // Chỉ nghỉ hẳn khi sai khoá, hoặc 6 tệp hỏng liên tiếp; một tệp hỏng không làm hỏng các tệp khác. nl: lỗi nền gần nhất cho chủ xem
  let dg=0,hl=0,nl=null;const XH=[],doi=ms=>new Promise(r=>setTimeout(r,x.cho??ms)),PH=/^maps\/fonts\//,vao=()=>dg<6?(dg++,null):new Promise(r=>XH.push(r)),ra=()=>{const r=XH.shift();r?r():dg--};
  async function lay(u,ep){await vao();try{for(let lan=0;;lan++)try{const r=await lay1(u,ep);hl=0;return r}catch(e){if(['mang','nhanh'].includes(e.ma)&&lan<2){await doi(e.ma==='nhanh'?1200*(lan+1):400*(lan+1));continue}
    nl={t:now(),u:u.slice(0,90),m:e.ma,st:e.st||0};if(e.ma==='khoa')NGHI.nen=now()+6e5;else if(e.ma!=='ko'&&++hl>=6){hl=0;NGHI.nen=now()+1e4}if(e.ma!=='ko'||u===STYLE)en=e.ma;
    if(PH.test(u)&&!ep&&e.ma!=='khoa')return {t:KIEU.pbf,b:Buffer.alloc(0),tam:1}; // thiếu phông: vẽ bản đồ không có dải chữ đó
    throw e}}finally{ra()}}
  // Ô vector chuẩn bắt đầu bằng byte 1a (lớp bản đồ). Thử lần lượt gzip, zstd, zlib, brotli, deflate, có thể nén hai lần; không ra thì null
  const zlib=require('zlib'),GH={maxOutputLength:16e6},laO=b=>{if(b[0]!==0x1a)return false;let n=0,k=0,i=1;for(;i<6&&i<b.length;i++){n+=(b[i]&127)*2**k;k+=7;if(b[i]<128)break}return i+1+n<=b.length};
  function giaiNen(b,sau=0){if(laO(b))return b;if(sau>2)return null;const thu=f=>{try{return f&&giaiNen(f(b,GH),sau+1)}catch(e){return null}};if(b[0]===0x1f&&b[1]===0x8b)return thu(zlib.gunzipSync);if(b.length>4&&b.readUInt32LE(0)===0xfd2fb528)return thu(zlib.zstdDecompressSync);return thu(zlib.inflateSync)||thu(zlib.brotliDecompressSync)||thu(zlib.inflateRawSync)}
  async function lay1(u,ep){const c=cfg(),k=c.tkey||c.key||'',hong=(m,s)=>Object.assign(loi(m),{st:s||0}),o=ONEN.test(u);let r,b;
    try{r=await (x.fetch||fetch)(URL0.replace('/api/','/')+u+'?'+new URLSearchParams({apikey:k}),{headers:{referer:'https://nvc68.com/'},signal:AbortSignal.timeout(8e3)});if(r.ok&&r.status!==204)b=Buffer.from(await r.arrayBuffer())}catch(e){throw hong('mang')}
    if([401,403,423].includes(r.status)&&!PH.test(u))throw hong('khoa',r.status);if(r.status===429)throw hong('nhanh',429);if(r.status>=500)throw hong('mang',r.status);
    if((o||PH.test(u))&&(r.status===204||r.status===404&&!ep))b=Buffer.alloc(0); // ô không có gì để vẽ, phông không có dải chữ này
    else if(!r.ok||!b||b.length>4e6||/text\/html/.test((r.headers&&r.headers.get('content-type'))||''))throw hong('ko',r.status);
    // VIETMAP có thể gửi tệp đã nén sẵn mà không ghi: giải nén, không thì điện thoại đọc không ra
    if(o&&/\.(pbf|mvt)$/.test(u)&&b.length){const g=giaiNen(b),h=k=>String((r.headers&&r.headers.get(k))||'-').slice(0,40);if(!g)throw Object.assign(hong('ko',r.status),{dau:b.subarray(0,16).toString('hex')+' '+b.length+' '+h('content-type')+' '+h('content-encoding')});b=g}
    else if(b[0]===0x1f&&b[1]===0x8b)try{b=zlib.gunzipSync(b,GH)}catch(e){throw hong('ko',r.status)}
    const d=u.slice(u.lastIndexOf('.')+1);if(d==='json'){let t=b.toString('utf8');for(const s of new Set([c.tkey,c.key]))if(s)t=t.split(s).join('');try{JSON.parse(t)}catch(e){throw hong('ko',r.status)}b=Buffer.from(t)}
    en='';if(o&&++nt%25===0){const n=nay();n.n++;put('vmn',n)}return {t:KIEU[d],b}}
  // Dừng ở 70% số lượt trong ngày để còn lượt cho tìm địa chỉ và chỉ đường. Trả {t, b}, hoặc {e: mã HTTP}
  async function vecApi(u,ip){if(!hopLe(u))return {e:404};const c=cfg(),h=NEN.get(u);if(!on())return {e:503};if(h&&now()-h.h<864e5)return h;if(NGHI.nen>now()||nay().n>=c.max*.7)return {e:503};if(limit('nen:'+ip,900,6e4)||limit('nend:'+ip,15e3,864e5))return {e:429};
    if(!DANG.has(u))DANG.set(u,lay(u).then(r=>r.tam?r:giu(u,{...r,h:now()}),e=>({e:e.ma==='ko'?404:503,d:e.dau||e.ma+' '+(e.st||0)})).finally(()=>DANG.delete(u)));return DANG.get(u)}
  // Thử thật: tải kiểu bản đồ, rồi một ô ở Hà Nội lấy từ nguồn vector đầu tiên của kiểu đó
  async function thuNen(){const bo=s=>String(s).replace(/^https:\/\/maps\.vietmap\.vn\//,'').split('?')[0],g=async u=>JSON.parse((await lay(u,1)).b),s=await g(STYLE);let v=Object.values(s.sources||{}).find(z=>z&&z.type==='vector');if(!v||!Array.isArray(s.layers)||!s.layers.length)return false;if(!v.tiles&&v.url)v=await g(bo(v.url));
    const m=bo((v.tiles||[])[0]||'').replace('{z}',14).replace('{x}',13008).replace('{y}',7212);return hopLe(m)&&(await lay(m,1)).b.length>0}
  // ---- Chủ: dán khoá, bật tắt, xem số lượt
  async function api(b){b=b||{};const {v}=viewer(b.toks);if(!v.a)return [401,{err:'login'}];if(v.a.role!=='chu')return [403,{err:'chu'}];const who='a:'+v.a.u,out=m=>{const c=cfg(),e=kv('vme');return [200,{ok:true,co:!!c.key,on:on(),duoi:c.key?c.key.slice(-4):'',tduoi:c.tkey?c.tkey.slice(-4):'',...(en?{en}:{}),...(nl&&now()-nl.t<864e5?{nl}:{}),n:nay().n,max:c.max,...(e.t&&now()-e.t<864e5?{e}:{}),...m}]};
    if(!b.op)return out();
    if(b.op==='luu'){const k=typeof b.key==='string'?b.key.trim():'',cu=kv('vmc');if(k?!/^[A-Za-z0-9_-]{16,200}$/.test(k):!cu.key)return [400,{err:'dang'}];const tk=typeof b.tkey==='string'?b.tkey.trim():'';if(tk&&!/^[A-Za-z0-9_-]{16,200}$/.test(tk))return [400,{err:'dang'}];const m=Math.round(+b.max);if(!(m>=100&&m<=200000))return [400,{err:'max'}];const c={...cu,key:k||cu.key,...(tk?{tkey:tk}:{}),max:m,off:b.on?0:1};put('vmc',c);
      if(c.off){audit(who,'Tắt VIETMAP','');return out()}
      // Thử thật từng phần để báo ngay phần nào chưa chạy
      const T={},thu=async(t,f)=>{try{T[t]=await f()?'ok':'ko'}catch(e){T[t]=LOI.includes(e.ma)?e.ma:'ko';if(t==='nen'){if(e.st)T.ma=e.st;if(e.dau)T.dau=e.dau}}};await thu('tim',async()=>{const r=await tim('Bệnh viện Bạch Mai',null,1);return r[0]&&await ghim(r[0].r,1)});if(T.tim==='khoa'){put('vmc',cu);put('vme',{});return [400,{err:'khoa'}]}await thu('duong',()=>duong(HN,[21.0089,105.7985],'m',1));
      await thu('nen',thuNen);if(T.nen!=='ok'&&!en)en=T.nen;if(T.nen==='ok')for(const [k,v] of [...NEN])if(!ONEN.test(k)){nb-=v.b.length;NEN.delete(k)}if(tk&&T.nen==='khoa'){put('vmc',{...c,tkey:cu.tkey});if(cu.tkey){delete NGHI.nen;en=''}} // khoá nền sai: giữ khoá nền cũ
      for(const z in NGHI)if(z!=='nen'||T.nen==='ok')delete NGHI[z];put('vme',{});audit(who,'Bật VIETMAP',`tối đa ${m} lượt/ngày`);return out({T})}
    if(b.op==='xoa'){put('vmc',{});put('vme',{});audit(who,'Xoá khoá VIETMAP','');return out()}
    return [400,{err:'op'}]}
  return {api,timApi,duongApi,gia,chang,on,vecApi,giai}};
