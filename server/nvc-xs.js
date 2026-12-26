// Che số khách từ máy chủ: trình duyệt của nhân viên không nhận số thật, chỉ nhận số tạm 19 chữ số (4 số đầu + 12 số mã + 3 số cuối).
// Cùng một số thật luôn ra cùng một số tạm nên ghép đơn với khách, tìm theo đầu hoặc đuôi số vẫn chạy. Nhân viên gửi về thì đổi lại số thật.
// kv: xskey = khoá tạo số tạm (không bao giờ gửi ra) · xsk0 = 3 khoá trước đó, chỉ để nhận ra và từ chối số tạm cũ · xsgen = {n: lần đổi, t} · xsg:YYYY-MM-DD = {nhân viên: {n, h}} số nhân viên tự gõ
'use strict';
const crypto=require('crypto');
// Số viết liền, có dấu cách, dấu chấm, hoặc đầu +84
const RE=/(?<![\d.,+])(?:0|\+84[ .]?)[2-9]\d{2}([ .]?)\d{3}\1\d{3}(?!\d|[.,]\d)/g,RA=/(?<!\d)0\d{18}(?!\d)/g,n9=s=>'0'+s.replace(/\D/g,'').replace(/^(84|0)/,'');
module.exports=x=>{const {S,J,on,viewer,ghi,go,drvPh,now}=x,A=new Map(),R=new Map(),C=new Map();let K='',K0=null,GEN=null;const pj=k=>{const r=S.kvGet.get(k);try{return r?JSON.parse(r.v):null}catch(e){return null}},gen=()=>GEN||(GEN=pj('xsgen')||{n:0,t:0});
  const key=()=>{if(K)return K;const r=S.kvGet.get('xskey');if(r)return K=r.v;K=crypto.randomBytes(32).toString('hex');S.kvPut.run('xskey',K);return K};
  function tam(p){let a=A.get(p);if(a)return a;const h=crypto.createHmac('sha256',key()).update(p).digest();a=p.slice(0,4)+String(h.readBigUInt64BE(0)%1000000000000n).padStart(12,'0')+p.slice(-3);if(A.size>2e5){A.clear();R.clear()}A.set(p,a);R.set(a,p);return a}
  const mo=(k,a)=>{for(let i=0;i<1000;i++){const p=a.slice(0,4)+String(i).padStart(3,'0')+a.slice(-3),h=crypto.createHmac('sha256',k).update(p).digest();if(a.slice(4,16)===String(h.readBigUInt64BE(0)%1000000000000n).padStart(12,'0'))return p}return ''};
  // Đổi khoá: mọi số tạm đã phát ra hết tác dụng, máy nhân viên tự xoá dữ liệu cũ rồi lấy số tạm mới
  function doi(){const k=key();K0=[k,...(pj('xsk0')||[])].slice(0,3);S.kvPut.run('xsk0',J(K0));K=crypto.randomBytes(32).toString('hex');S.kvPut.run('xskey',K);GEN={n:gen().n+1,t:now()};S.kvPut.run('xsgen',J(GEN));A.clear();R.clear();C.clear();return GEN}
  // Số tạm của khoá cũ (không nhầm với dãy 19 số bất kỳ, ví dụ mã giao dịch)
  function cu(a){if(!K0)K0=pj('xsk0')||[];if(!K0.length||that(a)!==a)return false;if(!C.has(a)){if(C.size>5e4)C.clear();C.set(a,K0.some(k=>mo(k,a)))}return C.get(a)}
  const coCu=v=>{let c=false;if((K0||(K0=pj('xsk0')||[])).length)di(v,s=>{if(!c)for(const a of s.match(RA)||[])if(cu(a)){c=true;break}return s});return c};
  function that(a){if(R.has(a))return R.get(a);const p=mo(key(),a);if(!p)return a;A.set(p,a);R.set(a,p);return p}
  // Đi qua mọi chuỗi, kể cả tên khoá. Bỏ qua tài xế của đơn (drv) và số của hồ sơ tài xế: nhân viên thấy như cũ, và số tạm gửi vào hai chỗ này không được đổi ra số thật
  function di(v,f,d){if(typeof v==='string')return v.length<10||v.startsWith('data:')?v:f(v);if(!v||typeof v!=='object')return v;if(Array.isArray(v))return v.map(z=>di(z,f,d));
    const o={};for(const k of Object.keys(v)){const z=v[k];o[k.length<10?k:f(k)]=k==='drv'&&Array.isArray(z)?z:k==='rec'&&v.tbl==='drivers'&&z&&typeof z==='object'?{...di(z,f,d),...(z.ph!==undefined?{ph:z.ph}:{})}:di(z,f,d)}return o}
  const ra=(v,bo)=>di(v,s=>s.replace(RE,m=>{const p=n9(m);return bo&&bo(p)?m:tam(p)})),vao=v=>di(v,s=>s.replace(RA,that));
  const so=v=>{const L=new Set();di(v,s=>{for(const m of s.match(RE)||[])L.add(n9(m));return s});return L};
  const nguoi=b=>{if(!b||!b.toks||!b.toks.a||!on())return null;const {v}=viewer(b.toks);return v.a&&v.a.role!=='chu'?v:null};
  // Số xuất hiện mới trong bản ghi: đổi ra từ số tạm thì tính là đã xem số khách đó; tự gõ thì đếm riêng (dò số bằng cách gõ thử hàng loạt)
  function dem(u,raw,re,cur){const cu=so(cur),go0=so(raw);for(const p of so(re)){if(cu.has(p)||drvPh().has(p))continue;if(go0.has(p))go(u,p);else ghi(u,p,'chuyển sang chỗ khác')}}
  function wrap(p,b,run,cur){const v=nguoi(b);if(!v||p==='/api/xso'||p==='/api/quan'||p==='/api/tep'||p==='/api/otpdesk')return run(b);
    // Máy còn giữ số tạm của khoá cũ: không ghi số đó vào dữ liệu, máy tự lấy lại dữ liệu mới
    const hong=[];if(p==='/api/sync'){if(Array.isArray(b.changes))b={...b,changes:b.changes.filter(c=>{if(!c||!coCu([c.key,c.rec]))return true;hong.push({tbl:c.tbl,key:String(c.key),rec:null,sv:0});return false})}}else if(coCu({...b,toks:0}))return [409,{err:'mk'}];
    const u=v.a.u,me=v.c,{toks,...b0}=b,b1={...vao(b0),toks},bo0=q=>q===me;
    if(p!=='/api/sync'){dem(u,b0,b1,null);const q=String(b.q||'').replace(/[ .]/g,''),le=/\d{5}/.test(q)&&!/^0\d{9}$/.test(q)&&!/^0\d{18}$/.test(q)&&q.toLowerCase(),tay=new Set([...drvPh()]),bo=z=>z===me||tay.has(z);
      const xong=([c,j])=>{j=ra(j,p==='/api/old'?bo0:bo);if(le)for(const k of ['list','rows'])if(Array.isArray(j[k])){j[k]=j[k].filter(r=>J(r).toLowerCase().includes(le));if(k==='rows')j.n=j.rows.length}return [c,j]}; // tìm bằng một phần số: chỉ khớp phần nhân viên thấy được
      const r=run(b1);return r&&r.then?r.then(xong):xong(r)}
    const C0=Array.isArray(b0.changes)?b0.changes:[],G=new Map();C0.forEach((c,i)=>{const d=b1.changes[i];if(!c||!c.rec||!d||!d.rec)return;dem(u,c.tbl==='drivers'?{...c.rec,ph:''}:c.rec,c.tbl==='drivers'?{...d.rec,ph:''}:d.rec,cur(d.tbl,String(d.key)));G.set(d.tbl+'\t'+d.key,[c,d])});
    const [st,j]=run(b1);if(st!==200)return [st,ra(j,bo0)];const them=[];
    j.ok=j.ok.map(a=>{const g=G.get(a.tbl+'\t'+a.key);if(!g)return a;const rec=a.rec===undefined?g[1].rec:a.rec;return J(ra({tbl:a.tbl,rec},bo0).rec)!==J(g[0].rec)||a.rec!==undefined?{...a,rec}:a});
    const o=ra(j,bo0);
    // Nhân viên gửi khoá là số thật (tạo khách, hoặc gõ lại số đã có khách): trên máy đó bỏ bản số thật, đưa bản số tạm
    const bo1=[],loc=k=>o[k].filter((a,i)=>{const z=j[k][i],g=G.get(z.tbl+'\t'+z.key);if(!g||String(g[0].key)===a.key)return true;const rec=a.rec===undefined?ra(g[1].rec,bo0):a.rec;if(rec!=null)them.push({tbl:a.tbl,key:a.key,rec,sv:a.sv});bo1.push({tbl:a.tbl,key:String(g[0].key),rec:null,sv:0});return false});
    for(const k of ['ok','conflicts','rejected'])o[k]=loc(k);o.rejected.push(...bo1,...hong);
    o.changes=[...them,...o.changes];o.mk='1'+(me||'')+(gen().n?'.'+gen().n:'');return [st,o]}
  const chu=s=>String(s??'').replace(RE,m=>{const p=n9(m);return p.slice(0,4)+'•••'+p.slice(-3)});
  return {wrap,tam,that,ra,vao,chu,nguoi,so,doi,gen}};
