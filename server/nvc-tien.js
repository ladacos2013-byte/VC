// Tiền do máy chủ giữ: số dư Ví NVC, thưởng giới thiệu, yêu cầu nạp / rút, phiếu thu chi có số.
// Khách không tự cộng tiền vào ví được: máy chủ chỉ nhận các dòng trừ tiền, mọi khoản cộng do máy chủ hoặc quản trị ghi.
// kv: napl = yêu cầu nạp/rút · pt:<YYYY-MM> = phiếu trong tháng · ptn:<thu|chi>:<năm> = số phiếu cuối · vk:<khoá> = khoản đã cộng (mỗi khoản một lần)
'use strict';
const DAY=864e5,VN=7*36e5,ADM=['pre','refEarn','rep','refPaid','refNo','mg','tag'];
module.exports=x=>{const {S,P,J,row,recOf,now,limit,store,audit,viewer,exGet,pushTo,pushAdm,locked}=x,kv=k=>P((S.kvGet.get(k)||{}).v)||null,put=(k,v)=>S.kvPut.run(k,J(v??null)),
  tx=(s,n)=>String(s??'').replace(/[<>]/g,'').trim().slice(0,n),usr=ph=>recOf(row('users',ph)),fm=n=>Math.round(n).toLocaleString('vi-VN')+' đ',hit=new Set(),key=t=>[t&&t.t,t&&t.x,t&&t.a].join('|');
  // Hồ sơ khách tự gửi lên: giữ nguyên số dư máy chủ đang có, chỉ trừ thêm các khoản chi mới
  function fixW(nr,cur){if(!nr)return nr;const y={...nr},c=cur&&cur.pays||{},old=Array.isArray(c.tx)?c.tx:[],K=new Set(old.map(key)),add=[];let w=+c.wallet||0,mem=0;const g=+((exGet().hoiVien||{}).gia)||0;
    for(const t of (nr.pays&&Array.isArray(nr.pays.tx)?nr.pays.tx:[]).filter(t=>t&&typeof t.a==='number'&&t.a<0&&Number.isFinite(t.a)&&!K.has(key(t))).slice(0,50).reverse()){if(w+t.a<0)continue;w+=t.a;add.unshift({t:+t.t||now(),x:tx(t.x,120),a:t.a});if(/gói hội viên/i.test(t.x)&&-t.a>=g)mem++}
    y.pays={...(nr.pays||{}),wallet:w,tx:[...add,...old]};
    // Gói hội viên chỉ dài thêm khi vừa trừ đủ tiền trong ví
    const m=cur&&cur.mem,n=nr.mem;if(n&&mem&&g>0){const to=Math.max(m&&+m.to||0,now())+mem*30*DAY;y.mem={...n,to:Math.min(+n.to||0,to+6e4)}}else if(m)y.mem={...m,...(n&&typeof n.auto==='boolean'?{auto:n.auto}:{}),...(n&&n.warn?{warn:n.warn}:{})};else delete y.mem;
    for(const f of ADM)if(cur&&cur[f]!==undefined)y[f]=cur[f];else delete y[f];if(cur&&+cur.ptsUsed>(+y.ptsUsed||0))y.ptsUsed=cur.ptsUsed;return y}
  function credit(ph,k,t,a,more){a=Math.round(+a||0);if(!ph||!a||k&&kv('vk:'+k))return false;const w=row('users',ph),u=recOf(w);if(!u)return false;const p=u.pays||{};if((+p.wallet||0)+a<0)return false;if(k)put('vk:'+k,now());
    store('users',ph,{...u,...(more?more(u):{}),pays:{...p,wallet:(+p.wallet||0)+a,tx:[{t:now(),x:t,a},...(p.tx||[])]}},'máy chủ',w);hit.add(ph);return true}
  const inb=(ti,b)=>u=>({inbox:[{t:now(),ti,b,rd:false},...(u.inbox||[])]});
  // Số tiền ghi trong đơn do máy khách, máy tài xế gửi lên nên không cộng thẳng vào ví: đưa vào danh sách chờ kế toán duyệt, mỗi khoản một lần
  function xinHoan(o,k,why,a,tran){a=Math.min(Math.round(+a||0),tran||2e6);if(a<=0||kv('vk:'+k))return;put('vk:'+k,now());const s=(kv('napn')||1000)+1;put('napn',s);const L=all(),u=usr(o.uid)||{};L.push({id:'NV'+s,k:'hoan',ph:o.uid,n:tx(u.n,60)||o.uid,a,t:now(),st:'cho',o:String(o.id),ly:why});save(L)}
  // Số ví đã thật sự trả cho một đơn: các khoản trừ bớt các khoản đã trả lại
  const net=(u,id)=>{const N=['Trả phí đơn ','Giữ tiền đổi điểm giao ','Giữ tiền đổi giờ hẹn ','Trả lại tiền giữ đổi điểm giao ','Trả lại tiền giữ đổi giờ hẹn ','Hoàn tiền đơn huỷ '].map(p=>p+id);return -((u.pays||{}).tx||[]).reduce((s,t)=>t&&(N.includes(t.x)||String(t.x||'').startsWith(`Hoàn tiền đơn ${id}:`))?s+t.a:s,0)};
  // Đơn đổi (không phải do quản trị): các khoản hoàn vào ví và thưởng giới thiệu
  function changed(o,old,by){if(!o||o.demo||!o.uid)return;const adm=String(by).startsWith('a:'),D=o.dId&&recOf(row('drivers',o.dId)),drv=!!(D&&old&&old.dId===o.dId&&by==='d:'+o.dId&&D.ph!==o.uid);
    if(!adm){if(D&&+o.hmWal>0&&!(old&&old.hmWal)&&o.hmWal<=(+o.hmOff||0))xinHoan(o,'hm:'+o.id,'Giảm cuốc thuận đường',o.hmWal);
      if(old&&o.pickRef&&!old.pickRef&&+old.pickFee>0&&!['Tiền mặt','Người nhận trả','Chuyển khoản cho tài xế'].includes(o.pay)&&(o.pay!=='Chuyển khoản'||o.paid))xinHoan(o,'pk:'+o.id,'Phí chọn tài xế',old.pickFee);
      // Đơn trả bằng ví: chỉ hoàn số máy chủ thật sự đã trừ cho đơn này
      if(old&&o.cancel&&!old.cancel&&old.pay==='Ví NVC'&&(old.s|0)<2){const u=usr(o.uid)||{},d=net(u,o.id);if(d>0)credit(o.uid,'cx:'+o.id,'Hoàn tiền đơn huỷ '+o.id,Math.max(0,d-Math.max(0,+o.pkKeep||0)))}
      // Đổi điểm giao, đổi giờ hẹn: không đổi được thì trả lại đúng khoản ví đã giữ; đổi mà rẻ hơn thì chờ duyệt hoàn
      if(old&&o.pay==='Ví NVC'&&!(o.cancel&&(old.s|0)<2))for(const [f,k,x1] of [['chg','cg','đổi điểm giao'],['hen','hn','đổi giờ hẹn']]){const z=o[f],y=old[f];if(!z||!z.t||y&&y.t===z.t&&y.st===z.st)continue;const id=k+':'+o.id+':'+z.t;
        if((z.st==='no'||z.st==='x')&&+z.hold>0){const T=((usr(o.uid)||{}).pays||{}).tx||[],n=T.filter(q=>q&&q.x==='Giữ tiền '+x1+' '+o.id&&-q.a===+z.hold).length,m=T.filter(q=>q&&q.x==='Trả lại tiền giữ '+x1+' '+o.id).length;if(n>m)credit(o.uid,id,'Trả lại tiền giữ '+x1+' '+o.id,+z.hold)}
        else if(z.st==='ok'&&+z.diff<0)xinHoan(o,id,'Chênh lệch '+x1,Math.min(-z.diff,Math.max(0,net(usr(o.uid)||{},o.id))))}}
    // Đơn khách đã chuyển khoản (quản trị xác nhận) mà bị huỷ: chờ duyệt hoàn vào ví
    if(old&&o.cancel&&!old.cancel&&old.paid&&old.pay==='Chuyển khoản')xinHoan(o,'ck:'+o.id,'Đơn đã chuyển khoản bị huỷ',(+old.total||0)-Math.max(0,+o.pkKeep||0),5e7);
    if((drv||adm)&&(o.s|0)===4&&!(old&&(old.s|0)===4)&&!o.cancel&&!(o.ret&&!o.ret.part)){const w=row('users',o.uid),u=recOf(w);if(!u||!u.refBy||u.refPaid||u.refPaidT)return;const r=S.tbl.all('users').find(z=>z.key!==o.uid&&(P(z.rec)||{}).ref===u.refBy),R=r&&P(r.rec),a=+((exGet().gioiThieu||{}).thuong)||0;
      const no=!R?'Không thấy người giới thiệu':u.dev0&&R.dev0&&u.dev0===R.dev0||sameDev(o.uid,r.key)?'Cùng máy với người giới thiệu':'';store('users',o.uid,{...u,...(no?{refNo:no}:{refPaid:o.id}),refPaidT:now()},'máy chủ',w);hit.add(o.uid);
      if(!no&&a>0&&credit(r.key,'gt:'+o.uid,`Thưởng giới thiệu ${tx(u.n||'',40)}`,a,q=>({refEarn:(+q.refEarn||0)+a,...inb(`Bạn nhận ${fm(a)} thưởng giới thiệu`,`${tx(u.n,40)||'Bạn của bạn'} vừa hoàn thành đơn đầu tiên. Tiền đã vào Ví NVC.`)(q)})))pushTo('c:'+r.key,{title:`Bạn nhận ${fm(a)} thưởng giới thiệu`,body:'Tiền đã vào Ví NVC.',url:'index.html',tag:'gt'+o.uid,icon:'icon-192.png'})}}
  const sameDev=(a,b)=>{const A=kv('udev:c:'+a)||[],B=kv('udev:c:'+b)||[];return A.some(d=>B.includes(d))};

  // ---- Phiếu thu, phiếu chi: số chạy liên tục trong năm, huỷ thì giữ số và ghi lý do
  const mk=t=>new Date(t+VN).toISOString().slice(0,7);
  function slip(k,d,by){const t=now(),y=mk(t).slice(0,4),n=(kv('ptn:'+k+':'+y)||0)+1,M='pt:'+mk(t),L=kv(M)||[],s={no:(k==='thu'?'PT':'PC')+y+'-'+String(n).padStart(4,'0'),k,t,a:Math.round(d.a),who:tx(d.who,80),ph:tx(d.ph,20),why:tx(d.why,200),how:d.how==='Chuyển khoản'?'Chuyển khoản':'Tiền mặt',ref:tx(d.ref,60),by};L.push(s);put('ptn:'+k+':'+y,n);put(M,L);if(s.ref)put('ptr:'+s.ref,s.no);audit('a:'+by,k==='thu'?'Lập phiếu thu':'Lập phiếu chi',`${s.no} · ${fm(s.a)} · ${s.who}`);return s}
  function phieu(b){const {v}=viewer(b&&b.toks);if(!v.a)return [401,{err:'login'}];if(!['chu','kt'].includes(v.a.role))return [403,{err:'role'}];const m=/^20\d\d-(0[1-9]|1[0-2])$/.test(b.m)?b.m:mk(now());
    if(b.op==='them'){const a=Math.round(+b.a);if(!['thu','chi'].includes(b.k)||!(a>0&&a<=1e10)||tx(b.who,80).length<2||tx(b.why,200).length<3)return [400,{err:'bad'}];if(b.ref&&kv('ptr:'+tx(b.ref,60)))return [409,{err:'dup',no:kv('ptr:'+tx(b.ref,60))}];return [200,{p:slip(b.k,b,v.a.u)}]}
    if(b.op==='huy'){const L=kv('pt:'+m)||[],s=L.find(z=>z.no===b.no),w=tx(b.why,200);if(!s||s.huy)return [404,{err:'none'}];if(w.length<3)return [400,{err:'why'}];if(locked(m))return [403,{err:'lock'}];s.huy={t:now(),by:v.a.u,why:w};put('pt:'+m,L);if(s.ref)S.kvDel.run('ptr:'+s.ref);audit('a:'+v.a.u,'Huỷ phiếu '+(s.k==='thu'?'thu':'chi'),`${s.no} · ${w}`);return [200,{p:s}]}
    return [200,{m,L:kv('pt:'+m)||[]}]}

  // ---- Nạp, rút ví: khách gửi yêu cầu, kế toán đối chiếu tiền rồi mới cộng hoặc trừ
  // Trước bản 2.49.0 app cho khách tự bấm cộng tiền (dòng đúng chữ 'Nạp tiền vào ví'): không phải tiền thật, không cho rút
  const AO='Bỏ tiền tự nạp lúc chạy thử',ao=u=>{const T=((u||{}).pays||{}).tx||[],n=T.filter(t=>t&&t.x==='Nạp tiền vào ví'&&t.a>0).reduce((s,t)=>s+t.a,0)+T.filter(t=>t&&t.x===AO).reduce((s,t)=>s+t.a,0);return Math.max(0,Math.min(n,+((u||{}).pays||{}).wallet||0))};
  const all=()=>kv('napl')||[],save=L=>put('napl',L.filter(z=>z.st==='cho'||now()-z.t<180*DAY).slice(-3000));
  // Cộng tiền nạp: kế toán bấm duyệt hoặc ngân hàng báo có (nvc-ck.js)
  function nap(L,z,u){if(!credit(z.ph,'yc:'+z.id,'Nạp tiền vào ví '+z.id,z.a,inb(`Đã nạp ${fm(z.a)} vào ví`,'Tiền đã vào Ví NVC.')))return false;z.st='xong';z.by=u;z.dt=now();z.no=slip('thu',{a:z.a,who:z.n,ph:z.ph,why:'Khách nạp Ví NVC '+z.id,how:'Chuyển khoản',ref:'vi:'+z.id},u).no;save(L);pushTo('c:'+z.ph,{title:`Đã nạp ${fm(z.a)} vào ví`,body:`Mã yêu cầu ${z.id}.`,url:'index.html',tag:z.id,icon:'icon-192.png'});return true}
  const choNap=()=>all().filter(z=>z.st==='cho'&&z.k==='nap'),napOk=(id,u)=>{const L=all(),z=L.find(q=>q.id===id&&q.st==='cho'&&q.k==='nap');return !!z&&nap(L,z,u)};
  function vi(b){const {v}=viewer(b&&b.toks);b=b||{};const L=all(),t=now();
    if(v.a){if(!['chu','kt'].includes(v.a.role))return [403,{err:'role'}];const z=L.find(q=>q.id===b.id&&q.st==='cho');if(b.op==='ao'){if(v.a.role!=='chu')return [403,{err:'role'}];const u=usr(b.id),n=ao(u);if(!n)return [404,{err:'none'}];credit(b.id,'',AO,-n);audit('a:'+v.a.u,'Bỏ tiền tự nạp trong ví',b.id+' · '+fm(n));return [200,{a:n}]}if(!b.op)return [200,{ao:S.tbl.all('users').map(r=>{const u=P(r.rec),a=ao(u);return a?{ph:r.key,n:u.n||'',a,bal:u.pays.wallet}:null}).filter(Boolean).slice(0,200),L:L.filter(q=>q.st==='cho').map(q=>({...q,bal:+((usr(q.ph)||{}).pays||{}).wallet||0}))}];if(!z)return [404,{err:'none'}];
      if(b.op==='duyet'){if(z.k==='hoan'){if(/^Chênh lệch/.test(z.ly)&&net(usr(z.ph)||{},z.o)<z.a)return [400,{err:'huy'}];if(!credit(z.ph,'yc:'+z.id,`Hoàn tiền đơn ${z.o}: ${z.ly.toLowerCase()}`,z.a,inb(`NVC hoàn ${fm(z.a)} vào ví`,`Đơn ${z.o}. Tiền đã vào Ví NVC.`)))return [409,{err:'none'}];z.st='xong';z.by=v.a.u;z.dt=t;save(L);if(x.staff)x.staff(v.a.u,z.ph,z.a,`Hoàn tiền đơn ${z.o}`);audit('a:'+v.a.u,'Duyệt hoàn tiền vào ví',z.id+' · '+z.o+' · '+fm(z.a));pushTo('c:'+z.ph,{title:`NVC hoàn ${fm(z.a)} vào ví`,body:'Tiền đã vào Ví NVC.',url:'index.html',tag:z.id,icon:'icon-192.png'});return [200,{ok:true}]}
        if(z.k==='nap')return nap(L,z,v.a.u)?[200,{no:z.no}]:[409,{err:'bal'}];
        if(!credit(z.ph,'yc:'+z.id,'Rút tiền từ ví '+z.id,-z.a,inb(`NVC đã chuyển ${fm(z.a)} cho bạn`,`Tài khoản nhận: ${z.bank.ten} ${z.bank.no}.`)))return [409,{err:'bal'}];
        z.st='xong';z.by=v.a.u;z.dt=t;z.no=slip('chi',{a:z.a,who:z.n,ph:z.ph,why:'Khách rút Ví NVC '+z.id,how:'Chuyển khoản',ref:'vi:'+z.id},v.a.u).no;save(L);pushTo('c:'+z.ph,{title:`NVC đã chuyển ${fm(z.a)} cho bạn`,body:`Mã yêu cầu ${z.id}.`,url:'index.html',tag:z.id,icon:'icon-192.png'});return [200,{no:z.no}]}
      if(b.op==='tuchoi'){const w=tx(b.why,200);if(w.length<3)return [400,{err:'why'}];z.st='tuchoi';z.by=v.a.u;z.dt=t;z.why=w;save(L);audit('a:'+v.a.u,'Từ chối yêu cầu ví',z.id+' · '+w);pushTo('c:'+z.ph,{title:'Yêu cầu ví chưa được duyệt',body:`Mã yêu cầu ${z.id}. Mở app để xem lý do.`,url:'index.html',tag:z.id,icon:'icon-192.png'});return [200,{ok:true}]}return [400,{err:'op'}]}
    if(!v.c)return [401,{err:'login'}];const u=usr(v.c),mine=()=>[200,{bal:+((usr(v.c)||{}).pays||{}).wallet||0,L:all().filter(z=>z.ph===v.c).slice(-10).reverse()}];if(!u)return [404,{err:'none'}];
    if(b.op==='nap')return [403,{err:'off'}]; // khách không chuyển tiền cho NVC nữa
    if(b.op==='rut'){const a=Math.round(+b.a),cho=L.filter(z=>z.ph===v.c&&z.st==='cho');if(u.lock)return [403,{err:'lock'}];if(!(a>=5e4&&a<=5e7))return [400,{err:'amt'}];if(cho.some(z=>z.k===b.op))return [409,{err:'cho'}];if(limit('vi:'+v.c,10,DAY))return [429,{err:'wait'}];
      const q=b.bank||{},bank={ten:tx(q.ten,40),no:String(q.no||'').replace(/[^\w]/g,'').slice(0,24),chu:tx(q.chu,60)};if(bank.ten.length<2||bank.no.length<6||bank.chu.length<2)return [400,{err:'bank'}];if(a>(+(u.pays||{}).wallet||0)-ao(u))return [400,{err:'bal'}];
      const s=(kv('napn')||1000)+1;put('napn',s);L.push({id:'NV'+s,k:b.op,ph:v.c,n:tx(u.n,60)||v.c,a,t,st:'cho',bank});save(L);pushAdm({title:'💸 Khách xin rút ví',body:`${tx(u.n,40)} · ${fm(a)} · NV${s}`,url:'admin.html?tab=rep',tag:'vi'+s});return mine()}
    if(b.op==='huy'){const z=L.find(q=>q.id===b.id&&q.ph===v.c&&q.st==='cho'&&q.k!=='hoan');if(!z)return [404,{err:'none'}];z.st='huy';z.dt=t;save(L);return mine()}
    return mine()}
  return {fixW,changed,phieu,vi,hit,credit,choNap,napOk}};
