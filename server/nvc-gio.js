// Giờ giao dự kiến của đơn giao hàng: chỉ có sau khi tài xế đã lấy hàng, tính lại mỗi lần máy tài xế gửi vị trí (khoảng 30 giây).
// Phút còn lại lấy theo đường thật (VIETMAP, dự phòng là bản đồ NVC), rồi nhân với độ chậm thật của xe trong 10 phút gần nhất: tắc đường, xe bò chậm thì giờ lùi lại, đường thoáng thì giờ sớm lên.
// Kết quả nằm trong kv gps:<đơn>.gio = {t: lúc tính, e:{điểm giao: giờ tới}, f:{điểm giao: giờ tính lần đầu}}
'use strict';
const MIN=6e4,R=d=>d*Math.PI/180;
// Phút chạy. that: phút theo đường thật (bỏ qua nếu vô lý: quá 110 km/giờ hoặc dưới 10 km/giờ). Không có thì 15 km đầu tính như trong phố, phần xa hơn tính như đường dài. Giống phutDi trong vc-core.js
const phutDi=(km,two,that,a)=>that>=km*.55&&that<=km*6+15?that:Math.min(km,15)*(a||(two?3:4))+Math.max(0,km-15)*(two?1.9:1.2);
const xa=(a,b)=>{const h=Math.sin(R(b[0]-a[0])/2)**2+Math.cos(R(a[0]))*Math.cos(R(b[0]))*Math.sin(R(b[1]-a[1])/2)**2;return 2*6371*Math.asin(Math.sqrt(h))}; // km
const dai=P=>P.slice(1).reduce((s,b,i)=>s+xa(P[i],b),0),v2=o=>o.vid==='bike'||o.vid==='xm';
// Phần đường còn lại (0 tới 1) khi xe ở p; null: xe đã rời đường này quá 150 m
function con(L,p){let d=.15,w=null,j=0;for(let i=1;i<L.length;i++){const a=L[i-1],b=L[i],k=Math.cos(R(p[0])),x=(b[1]-a[1])*k,y=b[0]-a[0],n=x*x+y*y,t=n?Math.max(0,Math.min(1,((p[1]-a[1])*k*x+(p[0]-a[0])*y)/n)):0,g=[a[0]+y*t,a[1]+(b[1]-a[1])*t],m=xa(g,p);if(m<d){d=m;j=i;w=g}}
  return w?Math.min(1,dai([w,...L.slice(j)])/(dai(L)||1)):null}
// Độ chậm: số phút đã đi so với số phút lẽ ra cần cho đoạn vừa đi. L: [[giờ,vĩ độ,kinh độ]…], td: km mỗi phút theo bản đồ. Cộng 5 phút vào hai vế để mới đi vài trăm mét không làm giờ nhảy lung tung
function cham(L,td,t){if(L.length<2||!(td>0))return 1;let q=L[0],d=0;for(const x of L){const m=xa([q[1],q[2]],[x[1],x[2]]);if(m>=.03){d+=m;q=x}}return Math.max(.8,Math.min(3,((t-L[0][0])/MIN+5)/(d/td+5)))}
// Tắc thường chỉ ở đoạn gần: độ chậm áp cho 20 phút đường kế tiếp, phần xa hơn tính như bình thường
const them=(m,f)=>Math.min(m,20)*f+Math.max(0,m-20);
const hang=o=>o.kind!=='ride'&&!o.pool&&!(o.lan2&&o.lan2.st==='ok');
// Mốc lúc vừa lấy hàng (khi chưa có vị trí xe). Giống gioMoc trong vc-core.js
function moc(o){if(!hang(o))return o.eta||0;if(!o.eta||(o.s|0)<2)return 0;const t=+(o.ts||[])[2],k=+o.km;if(!t||!k)return o.eta||0;return t+Math.ceil((phutDi(k,v2(o),+o.pdi)+((o.drops||[]).length-1)*8+5)*1.2/5)*5*MIN}
const conLai=o=>{const n=(o.drops||[]).length,S=Array.isArray(o.seq)&&o.seq.length===n?o.seq:[...Array(n).keys()];return S.filter(k=>!(o.okd||[])[k]&&!(o.nok||[])[k])};
const chay=o=>!!o&&hang(o)&&!o.cancel&&!o.ret&&((o.s|0)===2||(o.s|0)===3)&&Array.isArray(o.gp)&&o.gp.length===(o.drops||[]).length+1&&o.gp.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite));

module.exports=x=>{const {now,duong}=x,NHO=new Map(); // đơn → {c: đang tính, k: điểm đang tới, k0: bắt đầu tới điểm đó, r: đường đang theo, N: các chặng sau}
  const uoc=(a,b,o)=>{const km=xa(a,b)*1.35;return [km,phutDi(km,v2(o),0,v2(o)?2.4:3),[a,b]]};
  const hoi=async(a,b,o)=>{const z=await duong([a,b],v2(o)?'m':'o').catch(()=>null);return z&&z[1]>=0&&Array.isArray(z[2])&&z[2].length>1?z:null};
  // Đường tới điểm kế tiếp: đi đúng đường cũ thì dùng lại; rẽ đường khác hoặc đã 10 phút thì hỏi lại, cách nhau ít nhất 2 phút
  async function toi(n,o,p,q){const t=now(),r=n.r,f=r?con(r.z[2],p):null;if(r&&f!==null&&t-r.t<10*MIN)return [r.z[0]*f,r.z[1]*f];
    if(!r||t-r.t>=2*MIN){const z=await hoi(p,q,o);n.r={t,z:z||uoc(p,q,o)};return [n.r.z[0],n.r.z[1]]}
    const u=uoc(p,q,o),g=xa(r.z[2][0],q)*1.35;return [u[0],g>0?u[0]*r.z[1]/Math.max(g,r.z[0]):u[1]]}
  // o: đơn, L: các vị trí đã gửi, cu: kết quả lần trước → kết quả mới, hoặc null nếu đang tính dở hay đơn không cần
  async function tinh(o,L,cu){if(!chay(o)||!L.length)return null;let n=NHO.get(o.id);if(n&&n.c)return null;const K=conLai(o),t=now();if(!K.length)return null;if(!n){n={N:new Map()};NHO.set(o.id,n);if(NHO.size>500)NHO.delete(NHO.keys().next().value)}
    if(n.k!==K[0]){if(n.k!==undefined)n.k0=t;n.k=K[0];n.r=null}n.c=1;
    try{const e=L[L.length-1],p=[e[1],e[2]],G=k=>o.gp[k+1],m=await toi(n,o,p,G(K[0])),tu=Math.max(+(o.ts||[])[3]||0,n.k0||0,t-10*MIN),z=n.r.z,f=(o.s|0)===3?cham(L.filter(q=>q[0]>=tu),z[1]>0?z[0]/z[1]:0,t):1;
      let h=t+Math.max(1,them(m[1],f))*MIN;const E={};for(let i=0;i<K.length;i++){if(i){const a=G(K[i-1]),b=G(K[i]),c=K[i-1]+'>'+K[i];if(!n.N.has(c))n.N.set(c,(await hoi(a,b,o)||uoc(a,b,o))[1]);h+=(5+n.N.get(c))*MIN}
        const q=cu&&cu.e&&cu.e[K[i]];E[K[i]]=q&&q>t&&Math.abs(q-h)<MIN?q:Math.round(h)} // lệch dưới 1 phút thì giữ giờ cũ để đồng hồ khỏi nhấp nháy
      return {t,e:E,f:{...E,...(cu&&cu.f)}}}finally{n.c=0}}
  return {tinh,moc,chay}};
Object.assign(module.exports,{con,cham,them,moc,phutDi});
