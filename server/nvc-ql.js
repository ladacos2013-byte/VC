// Quản lý AI: mọi giới hạn, ngân sách, thứ tự nhà cung cấp và sổ chi phí nằm ở đây, trên máy chủ. nvc-ai.js (OpenAI, trò chuyện) và nvc-cl.js (Claude, AI miễn phí: đọc câu khó) phải hỏi chỗ này trước khi gọi ra ngoài.
// Nhà cung cấp: openai, claude là loại trả tiền, chung một ngân sách ngày; mp là loại có hạn mức miễn phí, không tính tiền. Hết cả thì app dùng trợ lý nội bộ (câu có sẵn, không gọi AI), rồi tới đặt thủ công.
// kv: aql = {tat, phien, ngay, ns: đô la mỗi ngày, tt: thứ tự, hoi: tự khôi phục nhà trả tiền} · aqk = {nhà: {ly, t, thu: giờ được thử lại}} · aqc = {che: đang dùng, L: 30 lần đổi gần nhất} · aqb = {n80: ngày đã báo 80%, [nhà]: ngày đã báo hỏng}
// bảng aiu: mỗi ngày, mỗi tài khoản, mỗi nhà một dòng (n lần gọi, h lần hiểu được, usd) · aidon: đơn đặt được bằng giọng nói
// u là số điện thoại khách, hoặc 'm:' + mã máy với khách chưa đăng ký (giới hạn khach lần mỗi máy mỗi ngày). Qua ngày mới thì gộp hết các máy vào một dòng 'm:'
'use strict';
const VN=7*36e5,NHA=['openai','claude','mp'],TRA={openai:1,claude:1},MAC={phien:15,ngay:100,khach:10,ns:1,hoi:1},NGHI=30*6e4;
const TEN={openai:'OpenAI',claude:'Claude',mp:'AI miễn phí',noi:'Trợ lý nội bộ'},LY={ngansach:'hết ngân sách AI hôm nay',max:'đủ số lần đặt cho hôm nay',het:'tài khoản hết tiền hoặc chạm hạn mức',khoa:'khoá không dùng được',model:'cấu hình hoặc model không được nhận',ban:'đang quá tải',cham:'trả lời quá chậm',mang:'không kết nối được',tat:'chủ đổi cài đặt',ok:'dùng lại được'};
module.exports=x=>{const {db,S,P,J,now,audit,viewer,pushChu,recOf,row}=x,kv=k=>P((S.kvGet.get(k)||{}).v)||{},put=(k,v)=>S.kvPut.run(k,J(v));
  db.exec('CREATE TABLE IF NOT EXISTS aiu(d TEXT NOT NULL,u TEXT NOT NULL,p TEXT NOT NULL,n INTEGER NOT NULL DEFAULT 0,h INTEGER NOT NULL DEFAULT 0,usd REAL NOT NULL DEFAULT 0,PRIMARY KEY(d,u,p));CREATE TABLE IF NOT EXISTS aidon(id TEXT PRIMARY KEY,u TEXT NOT NULL,d TEXT NOT NULL)');
  const q=s=>db.prepare(s),CONG=q('INSERT INTO aiu(d,u,p,n,h,usd) VALUES(?,?,?,?,?,?) ON CONFLICT(d,u,p) DO UPDATE SET n=n+excluded.n,h=h+excluded.h,usd=usd+excluded.usd'),TIEU=q('SELECT COALESCE(SUM(usd),0) s FROM aiu WHERE d=?'),CUA=q('SELECT COALESCE(SUM(n),0) n FROM aiu WHERE d=? AND u=?'),NLAN=q('SELECT COALESCE(SUM(n),0) n FROM aiu WHERE d=? AND p=?');
  const DK={},SE=new Map();let giu=0; // DK: hỏi từng nhà đã cài và đang bật chưa; SE: phiên đặt xe của từng khách {n, t}; giu: tiền tạm giữ cho lượt đang chạy
  const ngayVN=(t=now())=>new Date(t+VN).toISOString().slice(0,10),cfg=()=>{const c={...MAC,...kv('aql')},T=(Array.isArray(c.tt)?c.tt:[]).filter(p=>NHA.includes(p));c.tt=[...new Set([...T,...NHA])];return c},tieu=()=>TIEU.get(ngayVN()).s+giu;
  const co=p=>!cfg().tat&&!!DK[p]&&DK[p].co(),tam=ly=>ly==='ban'||ly==='mang'||ly==='cham';
  // Vì sao một nhà không dùng được lúc này; '' là dùng được. Phần ngân sách còn lại không đủ một lượt cũng coi là hết, để không bao giờ gọi lố. thu: tính cả lượt thử lại
  function vuong(p,thu){if(!co(p))return 'tat';const c=cfg(),k=kv('aqk')[p];if(TRA[p]&&TIEU.get(ngayVN()).s+DK[p].du()>c.ns)return 'ngansach';if(DK[p].max&&NLAN.get(ngayVN(),p).n>=DK[p].max())return 'max';
    if(k){const qua=k.ly==='ngansach'||k.ly==='max';if(qua)return c.hoi||!TRA[p]?'':k.ly;if(now()<k.thu||!c.hoi&&TRA[p]&&!tam(k.ly))return k.ly;if(!thu&&p==='claude'&&!tam(k.ly))return k.ly}return ''}
  const che=()=>cfg().tt.find(p=>!vuong(p))||'noi';
  // Đổi nhà đang dùng thì ghi lại và báo chủ. Chưa cài nhà nào thì thôi
  function doi(ly){const c=cfg(),K=kv('aqk');let sua=0;for(const p of NHA){const v=vuong(p);if(TRA[p]&&(v==='ngansach'||v==='max')&&!c.hoi&&!K[p]){K[p]={ly:v,t:now(),thu:0};sua=1}}if(sua)put('aqk',K);
    const z=kv('aqc'),m=che(),cu=z.che;if(m===cu)return;if(!cu){put('aqc',{che:m,L:[]});return}const i=c.tt.indexOf(cu),l=ly||(cu!=='noi'&&(i<c.tt.indexOf(m)||m==='noi')?vuong(cu)||'ok':'ok');put('aqc',{che:m,L:[{t:now(),tu:cu,sang:m,ly:l},...(z.L||[])].slice(0,30)});
    pushChu({title:`🤖 AI đổi sang ${TEN[m]}`,body:`Trước đó dùng ${TEN[cu]}. Lý do: ${LY[l]||l}. Khách không phải nhập lại phiếu.`,url:'admin.html?tab=ai',tag:'aidoi'})}
  // Một nhà bị lỗi: nghỉ một lúc rồi mới thử lại, khách không phải chờ
  const HUT={}; // lỗi thoáng qua (chậm, quá tải, rớt mạng) phải 3 lần liền mới coi là hỏng
  function hong(p,ly){if(tam(ly)){HUT[p]=(HUT[p]||0)+1;if(HUT[p]<3)return;HUT[p]=0}const K=kv('aqk'),m0=kv('aqc').che;K[p]={ly,t:now(),thu:now()+(tam(ly)?12e4:p==='openai'||p==='mp'&&ly==='het'?216e5:6e5)};put('aqk',K);doi();if(kv('aqc').che!==m0||tam(ly))return;const b=kv('aqb'),d=ngayVN();if(b[p]===d)return;b[p]=d;put('aqb',b);pushChu({title:`🤖 ${TEN[p]} đang không dùng được`,body:`Lý do: ${LY[ly]||ly}. Khách vẫn đặt xe bình thường.`,url:'admin.html?tab=ai',tag:'aihong'})}
  function tot(p){HUT[p]=0;const K=kv('aqk');if(K[p]&&!/^(ngansach|max)$/.test(K[p].ly)){delete K[p];put('aqk',K);doi('ok')}}
  const ghi=(u,p,usd,n=0,h=0)=>{if(n||h||usd)CONG.run(ngayVN(),u,p,n,h,usd)};
  const phien=u=>{let s=SE.get(u);if(!s||now()-s.t>NGHI){s={n:0,t:now()};SE.set(u,s);if(SE.size>5000)for(const [k,z] of SE)if(now()-z.t>NGHI)SE.delete(k)}return s};
  // Trước mỗi lượt gọi. Trả lý do chặn, hoặc '' là được gọi
  const la=u=>String(u).startsWith('m:');let gom='';
  const khach=u=>{const c=cfg(),d=ngayVN();if(la(u)&&gom!==d){gom=d;for(const z of q('SELECT d,p,SUM(n) n,SUM(h) h,SUM(usd) usd FROM aiu WHERE u LIKE ? AND d<? GROUP BY d,p').all('m:_%',d))CONG.run(z.d,'m:',z.p,z.n,z.h,z.usd);q('DELETE FROM aiu WHERE u LIKE ? AND d<?').run('m:_%',d)}
    return c.tat?'tat':phien(u).n>=c.phien?'phien':CUA.get(d,u).n>=(la(u)?c.khach:c.ngay)?'ngay':''};
  // du: tiền nhiều nhất lượt này có thể tốn; không đủ ngân sách thì không gọi
  function xin(u,p,du=0){const k=khach(u);if(k)return k;const v=vuong(p,1);if(v){doi();return v}if(TRA[p]&&tieu()+du>cfg().ns)return 'ngansach';return ''}
  function goi(u,p){if(u){const s=phien(u);s.n++;s.t=now()}ghi(u,p,0,1)}
  function tien(u,p,usd,h=0){ghi(u,p,TRA[p]?Math.max(0,+usd||0):0,0,h);const c=cfg(),s=TIEU.get(ngayVN()).s,b=kv('aqb'),d=ngayVN();if(TRA[p]&&s>=c.ns*.8&&b.n80!==d){b.n80=d;put('aqb',b);pushChu({title:'🤖 AI đã dùng 80% ngân sách hôm nay',body:`Đã dùng khoảng $${s.toFixed(4)} trên $${c.ns}. Hết ngân sách thì app tự đổi sang chế độ không tốn tiền.`,url:'admin.html?tab=ai',tag:'ai80'})}doi()}
  // Đơn đặt được bằng giọng nói: tính chi phí mỗi đơn, và bắt đầu phiên mới. Chỉ nhận đơn thật của chính khách này, vừa tạo
  function don(u,id){const o=recOf(row('orders',String(id||'')));if(!o||o.uid!==u||now()-(+o.t||0)>36e5)return false;if(!q('SELECT 1 FROM aidon WHERE id=?').get(o.id)){q('INSERT INTO aidon VALUES(?,?,?)').run(o.id,u,ngayVN());SE.delete(u)}return true}
  // Khách xoá tài khoản: giữ tổng số tiền, bỏ số điện thoại
  function xoa(u){for(const z of q('SELECT d,p,n,h,usd FROM aiu WHERE u=?').all(u))CONG.run(z.d,'',z.p,z.n,z.h,z.usd);q('DELETE FROM aiu WHERE u=?').run(u);q('UPDATE aidon SET u=? WHERE u=?').run('',u);SE.delete(u)}
  // 30 ngày qua và hôm nay của một nhà, cho thẻ khoá của nhà đó
  const tk=p=>{const z=q('SELECT COALESCE(SUM(n),0) n,COALESCE(SUM(h),0) h,COALESCE(SUM(usd),0) usd FROM aiu WHERE p=? AND d>=?').get(p,tru(ngayVN(),29));return {n:z.n,h:z.h,usd:+z.usd.toFixed(5),moi:z.n?+(z.usd/z.n).toFixed(6):0}},nay=p=>NLAN.get(ngayVN(),p).n;
  // Bản trước đếm riêng cho Claude: chuyển một lần vào sổ chung để tổng số không thiếu
  {const D=kv('cln').D;if(D){for(const d in D)CONG.run(d,'','claude',D[d].n||0,D[d].h||0,((D[d].i||0)*.1+(D[d].o||0)*.5)/1e6);S.kvDel.run('cln')}}
  const tru=(d,n)=>ngayVN(Date.parse(d+'T00:00:00Z')-VN-n*864e5);
  function xem(m){const c=cfg(),d=ngayVN(),K=kv('aqk'),ky=(tu)=>{const z=q('SELECT COALESCE(SUM(n),0) n,COALESCE(SUM(h),0) h,COALESCE(SUM(usd),0) usd FROM aiu WHERE d>=?').get(tu),k=q('SELECT COUNT(*) n FROM aidon WHERE d>=?').get(tu).n;return {n:z.n,h:z.h,usd:+z.usd.toFixed(5),don:k,moi:k?+(z.usd/k).toFixed(5):0}},ten=u=>{const U=recOf(row('users',u));return U&&U.n||''},th=d.slice(0,7);
    return [200,{ok:true,tat:c.tat?1:0,phien:c.phien,ngay:c.ngay,khach:c.khach,ns:c.ns,hoi:c.hoi?1:0,che:che(),nha:c.tt.map(p=>({p,n:nay(p),co:DK[p]?!!DK[p].da():false,bat:co(p)?1:0,ly:vuong(p),tra:TRA[p]?1:0})),ky:{nay:ky(d),thang:ky(th+'-01'),nam:ky(d.slice(0,4)+'-01-01'),het:ky('')},
      D:q('SELECT d,SUM(n) n,SUM(usd) usd FROM aiu WHERE d>=? GROUP BY d ORDER BY d DESC').all(tru(d,30)),T:q('SELECT substr(d,1,7) d,SUM(n) n,SUM(usd) usd FROM aiu GROUP BY 1 ORDER BY 1 DESC LIMIT 12').all(),N:q('SELECT p,SUM(n) n,SUM(usd) usd FROM aiu WHERE d>=? GROUP BY p').all(th+'-01'),
      U:q("SELECT CASE WHEN u LIKE 'm:%' THEN 'm:' ELSE u END u,SUM(n) n,SUM(usd) usd FROM aiu WHERE d>=? AND u<>? GROUP BY 1 ORDER BY usd DESC,n DESC LIMIT 30").all(th+'-01','').map(z=>({...z,ten:ten(z.u),don:q('SELECT COUNT(*) n FROM aidon WHERE u=? AND d>=?').get(z.u,th+'-01').n})),L:(kv('aqc').L||[]).slice(0,10),...m}]}
  function api(b){b=b||{};const {v}=viewer(b.toks);if(!v.a)return [401,{err:'login'}];if(v.a.role!=='chu')return [403,{err:'chu'}];const who='a:'+v.a.u;
    if(!b.op)return xem();
    if(b.op==='luu'){const n=(k,a,z)=>{const g=Math.round(+b[k]);return g>=a&&g<=z?g:NaN},c={tat:b.on?0:1,phien:n('phien',1,200),ngay:n('ngay',1,5000),khach:b.khach===undefined?cfg().khach:n('khach',0,1000),ns:Math.round(+b.ns*100)/100,hoi:b.hoi?1:0,tt:Array.isArray(b.tt)?b.tt.filter(p=>NHA.includes(p)):[]};
      if(!(c.phien&&c.ngay&&c.khach>=0))return [400,{err:'so'}];if(!(c.ns>=0&&c.ns<=1000))return [400,{err:'ns'}];if(new Set(c.tt).size!==NHA.length)return [400,{err:'tt'}];put('aql',c);audit(who,'Đổi giới hạn AI',`${c.tat?'tắt AI · ':''}${c.phien} lần/phiên · ${c.ngay} lần/ngày · khách chưa đăng ký ${c.khach} · $${c.ns}/ngày · ${c.tt.join(' > ')}`);doi('tat');return xem()}
    if(b.op==='mo'){put('aqk',{});audit(who,'Khôi phục AI chính','');doi('ok');return xem()}
    return [400,{err:'op'}]}
  return {api,dk:(p,z)=>{DK[p]=z},vuong,tk,nay,xoa,thu:()=>cfg().tt.filter(p=>!vuong(p,1)),che,doi,hong,tot,khach,xin,goi,tien,don,tieu,cfg,giuTien:n=>{giu=Math.max(0,giu+n)},ngayVN,dau:p=>cfg().tt.find(z=>!vuong(z,1))===p,moKhoa:p=>{const K=kv('aqk');if(K[p]){delete K[p];put('aqk',K)}doi('tat')}}};
Object.assign(module.exports,{TEN,LY,MAC});
