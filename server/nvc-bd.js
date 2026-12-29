// Bản đồ của riêng NVC (Hà Nội và vùng sát bên): km và phút theo đường thật, tìm địa chỉ. Dữ liệu mở trong server/ban-do, không gọi dịch vụ ngoài.
// Chạy ở luồng riêng (worker) để tìm đường không làm máy chủ chính bị khựng. Luồng chỉ mở khi có người hỏi lần đầu.
// Dữ liệu: © OpenStreetMap (ODbL), Overture Maps (CDLA Permissive 2.0)
const {Worker,isMainThread,parentPort}=require('node:worker_threads'),fs=require('fs'),path=require('path'),DIR=path.join(__dirname,'ban-do');

// ===== Tìm đường =====
// Tốc độ trung bình theo loại đường (km/giờ), đã tính đèn đỏ và đường đông vừa phải. Là số ước tính, không phải tình trạng giao thông lúc này
const TD={motorway:[75,75],trunk:[42,36],primary:[30,30],secondary:[26,27],tertiary:[23,25],residential:[15,19],unclassified:[18,21],living_street:[11,14],service:[11,14],unknown:[13,16],pedestrian:[8,11],path:[8,11],track:[9,12],footway:[8,10]};
const RAD=Math.PI/180,KM=111195,CS=Math.cos(21*RAD),O=.0025; // O: cạnh ô lưới tra đoạn đường gần nhất (độ)
const met=(a,b,c,d)=>Math.hypot((c-a)*KM,(d-b)*KM*CS);
function duong(file){
  const raw=require('zlib').gunzipSync(fs.readFileSync(file)),hl=raw.readUInt32LE(0),H=JSON.parse(raw.toString('utf8',4,4+hl)),buf=raw.buffer.slice(raw.byteOffset+4+hl,raw.byteOffset+raw.length);let of=0;
  const lay=(T,n)=>{const a=new T(buf,of,n);of+=a.byteLength;return a},{n,e,p}=H;
  const A=lay(Int32Array,e),B=lay(Int32Array,e),D=lay(Uint32Array,e),X=lay(Int32Array,p),Y=lay(Int32Array,p),Q=lay(Uint16Array,e),C=lay(Uint16Array,e),M=lay(Uint8Array,e);
  for(let i=1;i<p;i++){X[i]+=X[i-1];Y[i]+=Y[i-1]}
  const F=new Uint32Array(e+1);for(let i=0;i<e;i++)F[i+1]=F[i]+C[i];
  const NX=new Float64Array(n),NY=new Float64Array(n);for(let i=0;i<e;i++){const a=F[i],b=F[i+1]-1;NX[A[i]]=X[a]/1e5;NY[A[i]]=Y[a]/1e5;NX[B[i]]=X[b]/1e5;NY[B[i]]=Y[b]/1e5}
  // Cạnh kề: với mỗi nút, danh sách đoạn (số chẵn: đi xuôi, số lẻ: đi ngược)
  const S=new Uint32Array(n+1);for(let i=0;i<e;i++){S[A[i]+1]++;S[B[i]+1]++}for(let i=0;i<n;i++)S[i+1]+=S[i];
  const K=new Uint32Array(2*e),w=S.slice();for(let i=0;i<e;i++){K[w[A[i]]++]=2*i;K[w[B[i]]++]=2*i+1}
  const V=H.cl.map(c=>TD[c].map(k=>k/3.6)),giay=(i,m)=>D[i]/10/V[M[i]&15][m],di=(i,m,ng)=>M[i]>>(4+2*m+ng)&1;
  // Lưới tra đoạn gần nhất
  const [la0,lo0,la1,lo1]=H.bb,W=Math.ceil((lo1-lo0)/O)+1,Hh=Math.ceil((la1-la0)/O)+1,G=Array.from({length:W*Hh},()=>null);
  for(let i=0;i<e;i++){let x0=1/0,x1=-1/0,y0=1/0,y1=-1/0;for(let j=F[i];j<F[i+1];j++){const x=X[j]/1e5,y=Y[j]/1e5;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
    for(let r=((y0-la0)/O)|0,r1=((y1-la0)/O)|0;r<=r1;r++)for(let c=((x0-lo0)/O)|0,c1=((x1-lo0)/O)|0;c<=c1;c++)(G[r*W+c]||(G[r*W+c]=[])).push(i)}
  const trong=([a,o])=>a>=la0&&a<=la1&&o>=lo0&&o<=lo1;
  // Chỗ bám đường: đoạn gần nhất và các đoạn chỉ xa hơn tối đa 20 m (điểm ghim lệch vài mét không bị bắt đi vòng). Trả về [{i, f: phần đã đi trên đoạn, d: mét từ điểm tới đường, q: điểm trên đường}]
  function bam([la,lo],m){const L=new Map(),r0=((la-la0)/O)|0,c0=((lo-lo0)/O)|0;let best=1/0;
    for(let R=0;R<=4;R++){if(best<(R-1)*O*KM*CS)break;for(let r=r0-R;r<=r0+R;r++)for(let c=c0-R;c<=c0+R;c++){if(r<0||c<0||r>=Hh||c>=W||Math.max(Math.abs(r-r0),Math.abs(c-c0))!==R)continue;
      for(const i of G[r*W+c]||[]){if(L.has(i)||!(di(i,m,0)||di(i,m,1)))continue;let b=null,s=0;
        for(let j=F[i];j<F[i+1]-1;j++){const ax=(X[j]/1e5-lo)*KM*CS,ay=(Y[j]/1e5-la)*KM,bx=(X[j+1]/1e5-lo)*KM*CS,by=(Y[j+1]/1e5-la)*KM,dx=bx-ax,dy=by-ay,l2=dx*dx+dy*dy,l=Math.sqrt(l2),t=l2?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/l2)):0,px=ax+t*dx,py=ay+t*dy,d=Math.hypot(px,py);
          if(!b||d<b.d)b={i,d,s:s+t*l,j,q:[la+py/KM,lo+px/(KM*CS)]};s+=l}
        if(b){b.f=s?Math.min(1,b.s/s):0;L.set(i,b);if(b.d<best)best=b.d}}}}
    return best>900?[]:[...L.values()].filter(b=>b.d<=best+20).sort((a,b)=>a.d-b.d).slice(0,6)}
  // Kho dùng lại giữa các lần tìm; số lần tìm đánh dấu ô nào còn giá trị
  const g=new Float64Array(n),tr=new Int32Array(n),dau=new Uint32Array(n),xong=new Uint32Array(n);let lan=0,hN=[],hK=[];
  const day=(k,v)=>{let i=hN.length;hN.push(v);hK.push(k);while(i){const p=(i-1)>>1;if(hK[p]<=k)break;hK[i]=hK[p];hN[i]=hN[p];i=p}hK[i]=k;hN[i]=v},
    lay1=()=>{const v=hN[0],k=hK.pop(),z=hN.pop(),n=hN.length;if(n){let i=0;for(;;){let c=2*i+1;if(c>=n)break;if(c+1<n&&hK[c+1]<hK[c])c++;if(hK[c]>=k)break;hK[i]=hK[c];hN[i]=hN[c];i=c}hK[i]=k;hN[i]=z}return v};
  const NGOAI=2.2; // đoạn từ điểm ghim ra tới đường: đi chậm (mét/giây)
  // Đi nhanh nhất từ a tới b. m: 0 ô tô, 1 xe máy. Trả về {m: mét, s: giây, line} hoặc null
  function tim(a,b,m,ve){if(!trong(a)||!trong(b))return null;const P=bam(a,m),R=bam(b,m);if(!P.length||!R.length)return null;lan++;hN=[];hK=[];
    const vmax=(m?36:75)/3.6,h=v=>met(NY[v],NX[v],b[0],b[1])/vmax,sua=(v,c,t)=>{if(dau[v]===lan&&g[v]<=c)return;dau[v]=lan;g[v]=c;tr[v]=t;day(c+h(v),v)};let best=1/0,kq=null;
    for(let k=0;k<P.length;k++){const s=P[k],t=giay(s.i,m),x=s.d/NGOAI;if(di(s.i,m,0))sua(B[s.i],x+(1-s.f)*t,-(2*k)-1);if(di(s.i,m,1))sua(A[s.i],x+s.f*t,-(2*k+1)-1);
      for(const z of R)if(z.i===s.i&&((z.f>=s.f&&di(s.i,m,0))||(z.f<=s.f&&di(s.i,m,1)))){const c=x+Math.abs(z.f-s.f)*t+z.d/NGOAI;if(c<best){best=c;kq={thang:[s,z]}}}}
    const dich=new Map();for(const z of R){const t=giay(z.i,m),x=z.d/NGOAI;if(di(z.i,m,0))(dich.get(A[z.i])||dich.set(A[z.i],[]).get(A[z.i])).push([x+z.f*t,z,0]);if(di(z.i,m,1))(dich.get(B[z.i])||dich.set(B[z.i],[]).get(B[z.i])).push([x+(1-z.f)*t,z,1])}
    while(hN.length){if(hK[0]>=best)break;const v=lay1();if(xong[v]===lan)continue;xong[v]=lan;const c=g[v];
      const E=dich.get(v);if(E)for(const [x,z,ng] of E)if(c+x<best){best=c+x;kq={v,z,ng}}
      for(let q=S[v];q<S[v+1];q++){const k=K[q],i=k>>1,ng=k&1;if(!di(i,m,ng))continue;const u=ng?A[i]:B[i];if(xong[u]!==lan)sua(u,c+giay(i,m),k)}}
    if(!kq)return null;
    // Cộng mét; dựng đường vẽ khi cần
    const L=[],diem=(i,ng,f0,f1)=>{if(!ve)return;const a=F[i],b=F[i+1],s=[0];for(let j=a+1;j<b;j++)s.push(s[s.length-1]+met(Y[j-1]/1e5,X[j-1]/1e5,Y[j]/1e5,X[j]/1e5));const T=s[s.length-1]||1,o=[];for(let j=a;j<b;j++){const f=s[j-a]/T;if(f>=Math.min(f0,f1)&&f<=Math.max(f0,f1))o.push([Y[j]/1e5,X[j]/1e5])}if(ng)o.reverse();L.push(o)};
    let mt;if(kq.thang){const [s,z]=kq.thang;mt=s.d+z.d+Math.abs(z.f-s.f)*D[s.i]/10;diem(s.i,z.f<s.f?1:0,s.f,z.f);if(ve)L.unshift([a,s.q]),L.push([z.q,b])}
    else{const {z,ng}=kq;mt=z.d+(ng?1-z.f:z.f)*D[z.i]/10;diem(z.i,ng,ng?1:0,z.f);let v=kq.v;while(tr[v]>=0){const k=tr[v],i=k>>1;mt+=D[i]/10;diem(i,k&1,0,1);v=k&1?B[i]:A[i]}const k=-tr[v]-1,s=P[k>>1];mt+=s.d+(k&1?s.f:1-s.f)*D[s.i]/10;diem(s.i,k&1,s.f,k&1?0:1);if(ve)L.push([a,s.q]),L.reverse(),L.push([z.q,b])}
    return {m:mt,s:best,...(ve?{line:gon(L.flat())}:{})}}
  return {tim,trong,H,n,e}}
// Bớt điểm thẳng hàng cho nhẹ (tối đa khoảng 300 điểm)
function gon(P){let e=6;for(;;){const o=dp(P,e);if(o.length<=300)return o.map(p=>[+p[0].toFixed(5),+p[1].toFixed(5)]);e*=1.8}}
function dp(P,e){const k=new Uint8Array(P.length),st=[[0,P.length-1]];k[0]=k[P.length-1]=1;while(st.length){const [a,b]=st.pop();let w=0,j=0;const dx=(P[b][1]-P[a][1])*KM*CS,dy=(P[b][0]-P[a][0])*KM,l2=dx*dx+dy*dy;
    for(let i=a+1;i<b;i++){const x=(P[i][1]-P[a][1])*KM*CS,y=(P[i][0]-P[a][0])*KM,t=l2?Math.max(0,Math.min(1,(x*dx+y*dy)/l2)):0,d=Math.hypot(x-t*dx,y-t*dy);if(d>w){w=d;j=i}}if(w>e){k[j]=1;st.push([a,j],[j,b])}}return P.filter((_,i)=>k[i])}

// ===== Tìm địa chỉ =====
const chu=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().replace(/[^a-z0-9/]+/g,' ').trim();
const TAT={bv:'benh vien',dh:'dai hoc',kdt:'khu do thi',ttm:'trung tam thuong mai',tttm:'trung tam thuong mai',sb:'san bay',bx:'ben xe',svd:'san van dong',cv:'cong vien',kcn:'khu cong nghiep',thpt:'thpt',ks:'khach san'};
function diaChi(file){const J=JSON.parse(require('zlib').gunzipSync(fs.readFileSync(file)).toString('utf8')),KV=J.kv;
  // d: [tên, khu, lat, lng, độ chắc 0–2, độ nổi tiếng]; p: [tên phố, khu, lat, lng, dài km, [số nhà, lat, lng, …]]
  const mk=(x,pho)=>{const t=' '+chu(x[0])+' ',k=' '+chu(KV[x[1]])+' ';return {x,pho,t,k,c:pho?t.replace(/^ (duong|pho) (?=[a-z])/,' '):t}},P=J.p.map(x=>mk(x,1)),L=[...P,...J.d.map(x=>mk(x,0))];
  // "số 12a ngõ 45 …": tách số nhà, ngõ ở đầu. Ngõ 45 nằm cạnh số nhà 45 nên dùng chung cách tìm chỗ
  const so=q=>{let m=/^(?:so |sn )?(\d{1,4}[a-z]?(?:\/\d{1,4}[a-z]?)*)(?: (?:ngach|hem) [\d/]+[a-z]?)?(?: (ngo) (\d{1,4})[a-z]?(?:\/\d+)*)? (?=[a-z])/.exec(q);if(m)return {n:+(m[3]||parseInt(m[1],10)),r:q.slice(m[0].length),ngo:m[3]?+m[3]:0};m=/^(?:ngach|hem|ngo) (\d{1,4})[a-z]?(?:\/\d+)* (?:ngo (\d{1,4}) )?(?=[a-z])/.exec(q);return m?{n:+(m[2]||m[1]),r:q.slice(m[0].length),ngo:+(m[2]||m[1])}:null};
  const khop=(L,W,near,n,het)=>{const R=[];for(const e of L){let ok=1,ten=0;for(let i=0;i<W.length;i++){const w=' '+W[i]+(i<W.length-1&&W[i].length<3?' ':'');if(e.t.includes(w))ten++;else if(!e.k.includes(w)){ok=0;break}}if(!ok||!ten)continue;
      const cum=' '+W.slice(0,ten).join(' '),dai=e.c.length-cum.length,d=near?met(near[0],near[1],e.x[2],e.x[3])/1000:0;
      let s=ten*6+(e.t.includes(cum)?8:0)+(e.c.startsWith(cum)?8:0)+(e.c===cum+' '||e.t===cum+' '?10:0)-Math.min(12,dai*.25)-Math.min(8,d*.5)+(e.pho?Math.min(6,e.x[4]*2):e.x[4]*2+e.x[5])+(het&&e.t.includes(' '+het+' ')?12:0)-(!e.pho&&/^ (di|don|diem) | tuyen \d/.test(e.t)?8:0); // het: cả câu khách gõ, để "ga hà nội" không ra "gà …"
     R.push([s,e])}
    R.sort((a,b)=>b[0]-a[0]);return R.slice(0,n)};
  // Chỗ của số nhà n trên phố: trung vị các số đã biết gần nhất, ưu tiên cùng bên chẵn lẻ. Quá xa số đã biết thì thôi
  const cho=(e,n)=>{const N=e.x[5]||[],C=[];for(let i=0;i<N.length;i+=3){const d=Math.abs(N[i]-n)+(N[i]%2!==n%2?6:0);if(d<=30+n*.1)C.push([d,N[i+1],N[i+2]])}if(!C.length)return null;C.sort((a,b)=>a[0]-b[0]);const g=C.filter(c=>c[0]<=C[0][0]+4).slice(0,5),tv=k=>g.map(c=>c[k]).sort((a,b)=>a-b)[g.length>>1];return [tv(1),tv(2)]};
  // Toạ độ → địa chỉ: số nhà trong 60 m, địa điểm có tiếng trong 80 m, phố trong 250 m, địa điểm gần nhất; không có thì ''
  const nguoc=p=>{let H=null,D=null,X=null;const co=(x,t)=>t+', '+KV[x[1]]+', Hà Nội',gan=(a,b)=>Math.abs(a-p[0])<.003&&Math.abs(b-p[1])<.003?met(p[0],p[1],a,b):1/0;
    for(const x of J.p){const N=x[5]||[];for(let i=0;i<N.length;i+=3){const d=gan(N[i+1],N[i+2]);if(d<(H?H.d:250))H={d,x,n:N[i]}}}
    for(const x of J.d){const d=gan(x[2],x[3]);if(d<(X?X.d:250))X={d,x};if(x[4]===2&&x[5]>=1&&d<(D?D.d:80))D={d,x}}
    return H&&H.d<=60?co(H.x,H.n+' '+H.x[0]):D?co(D.x,D.x[0]):H?co(H.x,H.x[0]):X?co(X.x,X.x[0]):''};
  return function(q0,near,o){if(o)return nguoc(o);const q=(' '+chu(q0).slice(0,80)+' ').replace(/ (bv|dh|kdt|ttt?m|sb|bx|svd|cv|kcn|thpt|ks) (?=.)/g,(m,k)=>' '+TAT[k]+' ').trim(),ra=[],co=new Set(),them=(n,k,p,c,g)=>{const id=chu(n)+'|'+p.map(v=>v.toFixed(3));if(co.has(id)||ra.length>=8)return;co.add(id);ra.push({n,k,p:p.map(v=>+v.toFixed(5)),c,...(g?{g}:{})})};if(q.replace(/ /g,'').length<2)return [];
    const T=s=>s.split(' ').filter(w=>w&&!['ha','noi','viet','nam','tp','quan','huyen'].includes(w)||s.split(' ').length<3),N=so(q+' '),W=T(q);
    if(N&&N.r.trim().length>1){const w=N.r.trim().replace(/^(duong|pho) (?=.)/,''),goc=(/^\s*(.*?\d\S*)[\s,]+(?=[^\d\s,/]*[A-Za-zÀ-ỹĐđ])/.exec(q0)||[])[1],dau=dauSo(q0);
      if(N.ngo)for(const [,e] of khop(P,['ngo',String(N.ngo),...T(w)],near,3))if(e.t.startsWith(' ngo '+N.ngo+' '))them(dauNgo(q0)+e.x[0],KV[e.x[1]],[e.x[2],e.x[3]],0,'n');
      for(const [,e] of khop(P,T(w),near,6)){if(/^ (ngo|ngach|hem) /.test(e.t))continue;const p=cho(e,N.n);them((dau||goc||N.n)+' '+e.x[0],KV[e.x[1]],p||[e.x[2],e.x[3]],0,p?'s':'d')}}
    if(W.length)for(const [,e] of khop(L,W,near,10,q))them(e.x[0],KV[e.x[1]],[e.x[2],e.x[3]],e.pho?0:e.x[4],e.pho?'d':'');
    return ra}}
// Phần số nhà, ngõ người dùng gõ (giữ nguyên chữ có dấu): "17 ngõ 45 Trần Thái Tông" → "17 ngõ 45", và "17 " cho phố tên "Ngõ 45 …"
const dauSo=s=>{const m=/^\s*((?:số\s+|sn\s+|so\s+)?(?:(?:ngõ|ngo|ngách|ngach|hẻm|hem)\s+)?\d+\p{L}?(?:\/\d+\p{L}?)*(?:\s+(?:ngõ|ngo|ngách|ngach|hẻm|hem)\s+\d+\p{L}?(?:\/\d+)*)*)(?=[\s,])/iu.exec(s);return m?m[1].replace(/\s+/g,' ').replace(/^(số|sn|so) /i,''):''},
  dauNgo=s=>{const m=/^\s*(?:số\s+|so\s+|sn\s+)?(\d+\p{L}?(?:\/\d+\p{L}?)*)\s+(?:ng|h)/iu.exec(s);return m?m[1]+' ':''};

if(!isMainThread&&parentPort){let D=null,T=null;const loi={};
  const nap=k=>{if(loi[k])return null;try{return k==='d'?D||(D=duong(path.join(DIR,'duong-hn.bin.gz'))):T||(T=diaChi(path.join(DIR,'dia-chi-hn.json.gz')))}catch(e){loi[k]=1;return null}};
  parentPort.on('message',({id,k,a})=>{let r=null;try{
    if(k==='duong'){const d=nap('d');if(d){r=[];for(const [p,q] of a.c){const o={};for(const v of a.v){const x=d.tim(p,q,v==='m'?1:0,a.ve);if(x)o[v]=[Math.round(x.m/10)/100,Math.round(x.s/6)/10,...(a.ve?[x.line]:[])]}r.push(a.v.every(v=>o[v])?o:null)}}}
    else if(k==='tim'){const t=nap('t');if(t)r=t(a.q,a.p,a.o)}}catch(e){r=null}
    parentPort.postMessage({id,r})})}

const TRAN=1.7; // bản đồ của NVC cho đường dài bất thường (dữ liệu thiếu lối): tính cước nhiều nhất 1,7 lần công thức cũ. Không áp dụng cho VIETMAP
const cu=(a,b)=>{const h=Math.sin((b[0]-a[0])*RAD/2)**2+Math.cos(a[0]*RAD)*Math.cos(b[0]*RAD)*Math.sin((b[1]-a[1])*RAD/2)**2;return 2*6371*Math.asin(Math.sqrt(h))*1.35}; // công thức cũ: chim bay × 1,35
// ===== Phía máy chủ: hỏi luồng riêng, nhớ kết quả, chặn hỏi dồn =====
function moBanDo({limit,say}){let W=null,seq=0,hong=0;const CHO=new Map(),NHO=new Map();
  const nho=(k,v)=>{NHO.delete(k);NHO.set(k,v);if(NHO.size>5000)NHO.delete(NHO.keys().next().value);return v};
  const mo=()=>{if(W||Date.now()-hong<6e4)return W;try{W=new Worker(__filename);W.unref();W.on('message',({id,r})=>{const c=CHO.get(id);if(c){CHO.delete(id);clearTimeout(c.t);c.ok(r)}});
      const chet=e=>{if(!W)return;W=null;hong=Date.now();say('[BẢN ĐỒ] '+(e&&e.message||'luồng dừng'));for(const c of CHO.values()){clearTimeout(c.t);c.ok(null)}CHO.clear()};W.on('error',chet);W.on('exit',()=>chet())}catch(e){hong=Date.now();W=null}return W};
  const hoi=(k,a)=>new Promise(ok=>{const w=mo();if(!w||CHO.size>=60)return ok(null);const id=++seq,t=setTimeout(()=>{CHO.delete(id);ok(null)},8000);t.unref&&t.unref();CHO.set(id,{ok,t});w.postMessage({id,k,a})});
  const diem=p=>Array.isArray(p)&&p.length===2&&p.every(v=>typeof v==='number'&&isFinite(v))&&Math.abs(p[0])<=90&&Math.abs(p[1])<=180?p.map(v=>Math.round(v*1e5)/1e5):null;
  // /api/kmd {c:[[[lat,lng],[lat,lng]],…] tối đa 60 cặp điểm, v:'m'|'o' (không ghi: cả hai), ve:1 (kèm đường vẽ)} → {ok, r:[{m:[km,phút], o:[km,phút]}|null theo từng cặp]}. null: ngoài vùng có dữ liệu
  const doc=b=>{const c=Array.isArray(b&&b.c)&&b.c.length&&b.c.length<=60?b.c.map(x=>Array.isArray(x)&&x.length===2?x.map(diem):[null]):null;return !c||c.some(x=>x.some(p=>!p))?null:c},loaiXe=b=>b.v==='m'||b.v==='o'?[b.v]:['m','o'];
  async function duongApi(b,ip){const c=doc(b);if(!c)return [400,{err:'c'}];const ve=b.ve===1;if(ve&&c.length>12)return [400,{err:'c'}];
    if(ip!==null&&limit('kmd:'+ip,240,6e4))return [429,{err:'nhanh'}];const r=await cap(c,loaiXe(b),ve);return r?[200,{ok:true,r}]:[503,{err:'ban'}]}
  async function cap(c,v,ve){const key=x=>`${v.join('')}${ve?1:0}|${x[0]}|${x[1]}`,r=c.map(x=>NHO.get(key(x))),T=c.filter((_,i)=>r[i]===undefined);
    if(T.length){const z=await hoi('duong',{c:T,v,ve});if(!z)return null;const M=new Map(T.map((x,i)=>[key(x),z[i]]));c.forEach((x,i)=>{if(r[i]===undefined)r[i]=M.get(key(x))});for(const [k,x] of M)nho(k,x)}
    return r}
  // Km tính cước (công tắc duong.tinhGia bật): hỏi VIETMAP trước (VM.gia, đúng lộ trình tài xế thấy), chặng nào không được thì dùng bản đồ của NVC. null: cả hai đều không có, nơi gọi dùng công thức cũ
  async function giaCap(c,v,ip,VM){const R=await VM.gia(c,v,ip),T=c.map((_,i)=>i).filter(i=>v.some(k=>!R[i][k]));
    if(T.length){const z=await cap(T.map(i=>c[i]),v,false)||[];T.forEach((i,j)=>{for(const k of v)if(!R[i][k]&&z[j]&&z[j][k])R[i][k]=[Math.min(z[j][k][0],Math.round(cu(...c[i])*TRAN*100)/100),z[j][k][1]]})}
    return R.map(x=>v.some(k=>x[k])?x:null)}
  async function kmGia(a,b,vid,ip,VM){const p=diem(a),q=diem(b);if(!p||!q)return null;const v=vid==='bike'||vid==='xm'?'m':'o',x=(await giaCap([[p,q]],[v],ip,VM))[0];return x?Math.max(1,Math.round(x[v][0]*10)/10):null}
  // Km xe máy của nhiều cặp điểm, chỉ dùng bản đồ của NVC (không tốn lượt VIETMAP) → [km|null]
  async function kmNha(C){return (await giaCap(C.map(c=>c.map(diem)),['m'],'',{gia:async c=>c.map(()=>({}))})).map(x=>x?Math.max(1,Math.round(x.m[0]*10)/10):null)}
  // /api/kmd {gia:1, c, v}: km để báo giá, dạng trả về như duongApi
  async function giaApi(b,ip,VM){const c=doc(b);if(!c)return [400,{err:'c'}];if(limit('kmd:'+ip,240,6e4))return [429,{err:'nhanh'}];return [200,{ok:true,r:await giaCap(c,loaiXe(b),ip,VM)}]}
  // /api/tim {q, p:[lat,lng] gần đâu} → {ok, r:[{n: tên, k: khu, p, c: 1–2 vị trí chắc, 0 cần khách xem lại, g}]}. Không ghi lại chữ khách gõ. {o:[lat,lng]} → {ok, a: địa chỉ gần nhất hoặc ''}
  async function timApi(b,ip){if(b&&b.o!==undefined){const o=diem(b.o);if(!o)return [400,{err:'o'}];if(limit('tim:'+ip,300,6e4))return [429,{err:'nhanh'}];const a=await hoi('tim',{o});return a===null?[503,{err:'ban'}]:[200,{ok:true,a}]}const q=typeof(b&&b.q)==='string'?b.q.trim().slice(0,100):'';if(q.length<2)return [200,{ok:true,r:[]}];if(limit('tim:'+ip,300,6e4))return [429,{err:'nhanh'}];const r=await hoi('tim',{q,p:diem(b.p)});return r?[200,{ok:true,r}]:[503,{err:'ban'}]}
  return {duongApi,giaApi,timApi,kmGia,kmNha,hoi,dong:()=>{const w=W;W=null;return w?w.terminate():null}}}
module.exports={moBanDo,duong,diaChi,chu,gon};
