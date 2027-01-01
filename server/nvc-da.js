// Đồ ăn: khách đặt món, quán nhận đơn. Quy tắc nằm ở ../vc-da-kt.js. Đơn lưu chung bảng đơn hàng (o.fd), chỉ máy chủ tạo và sửa o.fd.
'use strict';
const D=require('../vc-da-kt.js'),KT=require('../vc-quan-kt.js'),crypto=require('crypto'),DAY=864e5;
module.exports=x=>{const {S,db,P,J,row,recOf,now,limit,store,audit,viewer,exGet,closed,QN,pushNew,isOpen,pushAdm,pushTo,kmGia,kmNha}=x,fm=n=>Math.round(n).toLocaleString('vi-VN')+' đ';
  const cfg=()=>KT.cfgOf(P((S.kvGet.get('quancfg')||{}).v)),due=o=>(+o.total||0)+(o.fd.tr?0:o.fd.tien),bt=f=>f.ch?'🛍️':'🍜';
  // Mã đơn món 60 ngày gần đây theo quán, khỏi quét cả bảng đơn mỗi lần quán hỏi
  const IX=new Map();for(const r of S.ordSince.all(now()-60*DAY)){const o=P(r.rec);if(o&&o.fd)IX.set(o.id,o.fd.q)}
  const lay=id=>recOf(row('orders',id)),cua=q=>[...IX].filter(([,z])=>!q||z===q).map(([id])=>lay(id)).filter(Boolean);
  // Sổ tiền của quán: bảng riêng, chỉ thêm dòng, không sửa không xoá
  db.exec('CREATE TABLE IF NOT EXISTS quantien(id TEXT PRIMARY KEY,q TEXT NOT NULL,t INTEGER NOT NULL,k TEXT NOT NULL,a INTEGER NOT NULL,m INTEGER NOT NULL DEFAULT 0,rec TEXT NOT NULL);CREATE INDEX IF NOT EXISTS quantien_q ON quantien(q,t)');
  const sq=(x=>({ghi:x('INSERT OR IGNORE INTO quantien(id,q,t,k,a,m,rec) VALUES(?,?,?,?,?,?,?)'),tong:x("SELECT COALESCE(SUM(CASE WHEN k<>'tra' AND t<? THEN a END),0) truoc,COALESCE(SUM(CASE WHEN k<>'tra' AND t>=? THEN a END),0) sau,COALESCE(SUM(CASE WHEN k='tra' THEN a END),0) tra FROM quantien WHERE q=?"),ds:x('SELECT rec FROM quantien WHERE q=? AND t>=? AND t<? ORDER BY t DESC LIMIT 5000'),tra:x("SELECT rec FROM quantien WHERE k='tra' ORDER BY t DESC LIMIT ?"),hh:x("SELECT COALESCE(SUM(m-a),0) n FROM quantien WHERE k='don' AND t>=?")}))(z=>db.prepare(z));
  const ghi=e=>sq.ghi.run(e.id,e.q,e.t,e.k,e.a,e.m||0,J(e)).changes>0,xongDon=o=>!!o&&!!o.fd&&!o.cancel&&(o.s|0)===4&&D.san(o)&&ghi(D.dong(o,+(o.ts||[])[4]||now()));
  for(const o of cua())xongDon(o); // đơn giao xong trước khi có sổ
  const Q=(o,title,body)=>{const q=QN.get(o.fd.q);if(q)pushTo('q:'+q.ph,{title,body,url:'quan.html?t=don',tag:'da'+o.id,icon:'icon-192.png'})},C=(o,title,body)=>pushTo('c:'+o.uid,{title,body,url:'index.html?o='+encodeURIComponent(o.id),tag:'c'+o.id,icon:'icon-192.png'});
  function bao(v,o){const f=o.fd;
    if(v==='moi')Q(o,`${bt(f)} Đơn mới ${f.ma} · ${fm(f.tien)}`,'Bấm nhận trong 5 phút, quá giờ đơn tự huỷ.');
    else if(v==='nhan')C(o,`${f.n} đã nhận đơn ${o.id}`,D.san(o)?f.ch?'Cửa hàng đang soạn hàng.':'Quán đang làm món.':f.tr?`Chuyển khoản ${fm(f.tien)} cho cửa hàng trong 15 phút. Mở đơn để xem mã QR.`:`Chuyển khoản ${fm(due(o))} trong 15 phút để quán làm món.`);
    else if(v==='bao')Q(o,`🏦 Khách báo đã chuyển ${fm(f.tien)} · đơn ${f.ma}`,o.cancel?'Đơn này đã huỷ. Thấy tiền về thì chuyển lại cho khách rồi bấm Đã hoàn tiền.':'Kiểm tra tài khoản. Thấy tiền về thì bấm Đã nhận đủ tiền.');
    else if(v==='tien')C(o,`${f.n} đã nhận được tiền`,'Cửa hàng đang soạn hàng. NVC đang tìm tài xế cho bạn.');
    else if(v==='hoan')C(o,f.hs.k==='da'?`${f.n} báo đã hoàn ${fm(f.tien)}`:`${f.n} báo chưa nhận được tiền của đơn ${o.id}`,f.hs.k==='da'?'Kiểm tra tài khoản của bạn. Chưa thấy tiền thì bấm Khiếu nại trong đơn.':'Nếu bạn đã chuyển khoản, bấm Khiếu nại trong đơn và gửi ảnh chuyển khoản.');
    else if(v==='nhac'){Q(o,`⏰ Khách đang chờ bạn xác nhận tiền · đơn ${f.ma}`,`Khách báo đã chuyển ${fm(f.tien)}. Kiểm tra tài khoản rồi bấm Đã nhận đủ tiền, hoặc huỷ nếu không thấy tiền.`);pushAdm({title:`⏰ Cửa hàng chưa xác nhận tiền · ${o.id}`,body:`${f.n}: khách báo đã chuyển ${fm(f.tien)} hơn 10 phút. Gọi cửa hàng.`,url:'admin.html?tab=quan',tag:'danhac'+o.id})}
    else if(v==='nhacH'){Q(o,`💸 Cần hoàn ${fm(f.tien)} · đơn ${f.ma}`,'Đơn đã huỷ hơn 24 giờ. Chuyển lại tiền cho khách rồi bấm Đã hoàn tiền.');pushAdm({title:`💸 Cửa hàng chưa hoàn tiền · ${o.id}`,body:`${f.n} giữ ${fm(f.tien)} của đơn đã huỷ quá 24 giờ. Gọi cửa hàng.`,url:'admin.html?tab=quan',tag:'danhach'+o.id})}
    else if(v==='xong')C(o,f.ch?`Hàng của đơn ${o.id} đã soạn xong`:`Món của đơn ${o.id} đã xong`,o.dId?f.ch?'Tài xế đang tới lấy hàng.':'Tài xế đang tới lấy món.':'NVC đang tìm tài xế cho bạn.');
    else if(v==='huy')C(o,`${f.n} không làm được đơn ${o.id}`,`Lý do: ${o.cancel.why}.${o.paid?' NVC sẽ hoàn tiền cho bạn.':D.canH(o)?' Cửa hàng sẽ chuyển lại tiền cho bạn.':''}`);
    else if(v==='het'){C(o,`Đơn ${o.id} đã huỷ`,`${o.cancel.why}. ${f.tr&&f.ck?'Nếu bạn đã chuyển khoản, mở đơn để báo cửa hàng chuyển lại.':'Bạn chưa mất tiền.'}`);Q(o,`Đơn ${f.ma} đã huỷ`,o.cancel.why)}}
  const K={now,ex:exGet,cfg,Q:QN.all,get:QN.get,putQ:QN.put,don:u=>S.byOw.all(u).map(r=>P(r.rec)).filter(Boolean),cua,row:id=>lay(id),luu:(o,cu,ai)=>store('orders',o.id,o,ai,cu?row('orders',o.id):null),usr:p=>recOf(row('users',p)),dong:u=>closed({vid:'bike',uid:u}),ghi,tong:(q,m)=>({...sq.tong.get(m,m,q)}),ds:(q,a,b)=>sq.ds.all(q,a,b).map(r=>P(r.rec)),traDs:n=>sq.tra.all(n).map(r=>P(r.rec)),hh:t=>sq.hh.get(t).n,
    baoTien:(v,q,e)=>{const A=fm(Math.abs(e.a));audit('a:'+e.by,v==='tra'?'Đã trả tiền quán':v==='thu'?'Quán đã nộp phí':'Cộng trừ tiền quán',`${q.id} · ${q.n} · ${e.a<0&&v!=='tra'?'−':''}${A}${e.x?' · '+e.x:''}`);pushTo('q:'+q.ph,{title:v==='tra'?`💸 NVC đã chuyển ${A} cho quán`:v==='thu'?`✅ NVC đã nhận ${A} phí của quán`:`💰 NVC ${e.a>0?'cộng':'trừ'} ${A}`,body:v==='tra'||v==='thu'?'Xem chi tiết ở tab Tiền.':e.x,url:'quan.html?t=tien',tag:'dt'+e.id,icon:'icon-192.png'})},otp:()=>String(crypto.randomInt(1000,10000)),
    bao:(v,o)=>{bao(v,o);if((v==='nhan'||v==='tien')&&isOpen(o))pushNew([o])}};
  function api(b,ip){b=b||{};const {v}=viewer(b.toks);
    if(b.ad){if(!v.a)return [401,{err:'login'}];if(!['chu','kt','cs'].includes(v.a.role))return [403,{err:'role'}];
      if(['tien','so','tra','thu','chinh'].includes(b.op))return D.tien(K,{a:v.a.u,tien:v.a.role!=='cs'},b);if(b.op==='hoan'){if(v.a.role==='cs')return [403,{err:'role'}];const w=row('orders',String(b.id||'')),o=recOf(w);if(!o||!o.fd||!o.cancel||!o.paid||o.fd.hoan)return [404,{err:'none'}];store('orders',o.id,{...o,fd:{...o.fd,hoan:now()}},'a:'+v.a.u,w);audit('a:'+v.a.u,'Đã hoàn tiền đơn món',`${o.id} · ${fm(due(o))}`)}
      const L=cua(),t=now()-DAY,g=o=>({...D.xemD(o),q:o.fd.n,uid:o.uid,tong:due(o)});return [200,{ok:true,HS:L.filter(D.canH).map(g),L:L.filter(o=>o.t>t).sort((a,b)=>b.t-a.t).slice(0,100).map(g),H:L.filter(o=>o.cancel&&o.paid&&!o.fd.hoan).map(g)}]}
    if(b.qn){if(!v.q)return [401,{err:'login'}];if(b.op!=='don'&&limit('dq:'+v.q,300,6e5))return [429,{err:'wait'}];return b.op==='tien'?D.tien(K,{q:v.q},b):D.quan(K,{q:v.q},b)}
    if(limit('da:'+ip,240,6e5)||(b.op==='dat'&&v.c&&limit('dad:'+v.c,20,36e5)))return [429,{err:'wait'}];const w={c:v.c||''},p=D.diem(b.p);
    if(!p||!(cfg().kh||cfg().chKh)||!['ds','xem','gia','dat'].includes(b.op)||+((exGet().duong||{}).tinhGia)!==1)return D.khach(K,w,b);
    return kmThat(b,p,ip).catch(()=>new Map()).then(M=>D.khach({...K,km:q=>M.get(q.id)},w,b))}
  // Km đường thật từ quán tới khách, cùng công tắc với cước xe. Xem quán, tính tiền, đặt: VIETMAP, dự phòng là bản đồ của NVC. Danh sách: chỉ bản đồ của NVC cho 60 quán gần nhất, để không tốn lượt VIETMAP mỗi lần khách mở Đồ ăn
  async function kmThat(b,p,ip){const M=new Map(),dat=(q,k)=>{if(k)M.set(q.id,k)};
    if(b.op!=='ds'){const q=QN.get(String(b.q||''));if(q&&q.st==='ok'&&q.gp)dat(q,await kmGia(q.gp,p,'bike',ip));return M}
    const xa=cfg().xa*1.35,L=QN.all().filter(q=>q.st==='ok'&&KT.laCH(q)===!!b.ch&&q.menu.length&&q.gp).map(q=>[D.kmOf(q.gp,p),q]).filter(z=>z[0]<=xa).sort((a,c)=>a[0]-c[0]).slice(0,60).map(z=>z[1]);
    if(L.length)(await kmNha(L.map(q=>[q.gp,p]))).forEach((k,i)=>dat(L[i],k));return M}
  // Đơn món đổi do người khác làm: tiền về, tài xế nhận, khách hoặc NVC huỷ, khách báo đã chuyển
  function changed(o,old,by){if(!o||!o.fd)return;IX.set(o.id,o.fd.q);if((o.s|0)===4)xongDon(o);if(!old)return;const f=o.fd;
    if(o.paid&&!old.paid&&!o.cancel)Q(o,`✅ Khách đã trả tiền · đơn ${f.ma}`,f.st==='cho'?'Bấm nhận để NVC gọi tài xế.':'Làm món ngay. NVC đang gọi tài xế.');
    if(o.dId&&!old.dId)Q(o,`🛵 Tài xế ${(o.drv||[])[0]||''} đang tới lấy đơn ${f.ma}`,`Biển số ${(o.drv||[])[1]||''}. Đọc mã ${f.ma} để đưa đúng ${f.ch?'hàng':'món'}.`);
    if(o.ckBao&&!old.ckBao&&!o.paid&&!f.tm)pushAdm({title:`🏦 Khách báo đã chuyển ${fm(due(o))}`,body:`Đơn món ${o.id}. Xem sao kê rồi bấm Đã nhận, quán đang chờ để nấu.`,url:'admin.html?tab=ord',tag:'dack'+o.id});
    if(o.vang&&!old.vang)pushAdm({title:`🚪 Tài xế không gặp được khách · ${o.id}`,body:`${f.ch?'Đơn mua hàng':'Đơn món'} đã kết thúc${f.tr?', khách đã trả tiền hàng cho cửa hàng':f.tm?', khách chưa trả tiền'+(f.tq?', NVC bù tiền món cho tài xế':''):''}. Gọi khách và xem ảnh lúc giao.`,url:'admin.html?tab=ord',tag:'davang'+o.id});
    if(o.cancel&&!old.cancel){if(!/^q:|^máy chủ/.test(by))Q(o,`❌ Đơn ${f.ma} đã huỷ`,`${o.cancel.by}: ${o.cancel.why||''}. ${D.canH(o)?`Khách đã báo chuyển khoản: hoàn lại ${fm(f.tien)} rồi bấm Đã hoàn tiền.`:f.ch?'Dừng soạn đơn này.':'Dừng làm món này.'}`);if(o.paid)pushAdm({title:`💸 Cần hoàn ${fm(due(o))}`,body:`Đơn món ${o.id} đã huỷ sau khi khách trả tiền. Xem ở tab Quán ăn.`,url:'admin.html?tab=quan',tag:'dahoan'+o.id})}}
  // Khách sửa đơn món: chỉ được đổi người nhận, nhắn tin, báo đã chuyển, huỷ khi chưa trả tiền. Trả null là không cho
  const GIU=['kind','total','sub','lines','disc','promo','pay','from','to','drops','geo','gp','km','vid','veh','cod','codFee','codDrv','at','want','sn','sp','what','pool','biz','eta','t','otp','vang'];
  function khoa(y,cur){if(!cur||!cur.fd)return y;if(y.cancel&&!cur.cancel&&(cur.paid||cur.fd.bao||cur.fd.tm&&cur.fd.st!=='cho')||cur.cancel&&!y.cancel)return null;const z={...y};for(const k of GIU)if(cur[k]===undefined)delete z[k];else z[k]=cur[k];return z}
  const quet=()=>D.quet(K,[...IX.keys()].slice(-3000).map(lay).filter(Boolean));
  return {api,changed,khoa,quet,on:()=>!!cfg().kh,onCh:()=>!!cfg().chKh}};
