#!/usr/bin/env node
// Máy chủ NVC (giai đoạn 2): giữ dữ liệu chung cho app khách, app tài xế và trang quản trị.
// Chỉ cần Node.js 22.13 trở lên, không cần cài thêm gói nào. Dữ liệu nằm trong một file SQLite.
//
// Chạy:      node server/nvc-server.js
// Cấu hình (biến môi trường, trên VPS đặt trong /etc/nvc/nvc.env):
//   NVC_PORT=8780          cổng máy chủ lắng nghe (chỉ trong máy, nginx chuyển /api/ vào đây)
//   NVC_HOST=127.0.0.1
//   NVC_DB=/var/lib/nvc/nvc.db       file dữ liệu
//   NVC_BACKUP=/var/lib/nvc/sao-luu  thư mục sao lưu hằng ngày (giữ 14 bản gần nhất)
//   NVC_OTP=log            log (mặc định): mã KHÔNG trả về app; quản trị xem mã ở trang quản lý (ô Mã đăng nhập đang chờ) rồi nhắn/gọi đọc mã
//                          demo: hiện mã trên màn hình người đăng nhập (chỉ để chạy thử, ai biết số cũng vào được). Giá trị cũ 'show' nay coi như log.
//   NVC_ORIGINS=           trang khác (ngoài NVC_SITE) được dùng đăng nhập vân tay, cách nhau dấu phẩy, ví dụ https://www.nvc68.com
//   NVC_SITE=https://nvc68.com  địa chỉ trang, gửi kèm thông báo đẩy để máy chủ thông báo của trình duyệt biết ai gửi
//   NVC_AI_KEY=            khoá OpenAI cho trợ lý NVC68 AI (đặt xe bằng giọng nói); thường chủ dán ở tab Bảng giá, không cần đặt ở đây
//   NVC_AI_MODEL=gpt-realtime-2.1-mini  hoặc gpt-realtime-2.1; NVC_AI_TRANSCRIBE=gpt-transcribe  model chép lời khách
//   NVC_STATIC=            thư mục trang web để máy chủ tự phát (chỉ dùng khi thử trên máy, VPS để nginx phát)
// Lệnh quản trị:
//   node server/nvc-server.js quan-tri <tên> [chu|kt|cs|dp]   tạo tài khoản quản trị hoặc đổi mật khẩu
//   node server/nvc-server.js khoa-quan-tri <tên>             khoá tài khoản quản trị
//   node server/nvc-server.js ds-quan-tri                      xem danh sách tài khoản quản trị
//   node server/nvc-server.js sao-luu                          sao lưu ngay
//   node server/nvc-server.js tu-kiem        thử bản này trên bản sao dữ liệu rồi thoát (nvc-update gọi trước khi đổi bản): không đụng dữ liệu thật, không gửi thông báo
//   node server/nvc-server.js kiem-tra       xem nhanh một lần: bản app, chứng chỉ, sao lưu, lịch tự chạy, ổ đĩa, máy đang kết nối (nvc kiem-tra)
//   node server/nvc-server.js thu-sao-luu-cu [file.db.gz|het]   giải nén thử bản sao lưu nén (mặc định một bản ngẫu nhiên)
//
// API (mọi đường dẫn bắt đầu bằng /api/, gửi và nhận JSON):
//   GET  /api/health                      máy chủ còn chạy không
//   POST /api/otp   {ph, role:'c'|'d'}    gửi mã đăng nhập 6 số (c: khách, d: tài xế đã được NVC thêm)
//   POST /api/login {ph, code, role}      đổi mã lấy thẻ đăng nhập (tok) · quản trị: {role:'a', u, pw}
//   POST /api/logout {tok}
//   POST /api/me    {toks:{c,d,a}}        thẻ nào còn dùng được
//   POST /api/otpdesk {toks:{a}}          quản trị xem các mã đăng nhập còn hạn (chưa có SMS: nhắn Zalo / gọi đọc mã)
//   POST /api/push  {toks:{d}, sub}       tài xế đăng ký nhận thông báo đẩy (đơn mới) · {toks:{d}, off:endpoint} để huỷ
//        khoá công khai VAPID nằm ở /api/health (pk). Đơn mới đang chờ nhận: máy chủ báo tới tài xế đang bật nhận đơn, đúng loại xe.
//   POST /api/sync  {toks, client, since, changes}   đồng bộ (giao thức ở tests/mock-server.js), thêm:
//        rejected:[{tbl,key,rec,sv}]  bản ghi không được phép sửa: máy gửi bỏ thay đổi, lấy bản máy chủ
//        ok[].rec                     máy chủ sửa lại vài trường (ví dụ trường chỉ quản trị được đổi)
//        bad:['c'|'d'|'a']            thẻ hết hạn hoặc không đúng: máy gửi đăng xuất vai trò đó
// Phân quyền: khách thấy và sửa hồ sơ, đơn, yêu cầu hỗ trợ của mình; tài xế thấy đơn của mình và đơn đang chờ nhận,
// sửa hồ sơ của mình (trừ khoá, số điện thoại, xe, chủ xe, đối soát đã xác nhận); quản trị thấy và sửa mọi thứ.
// Khách thấy thông tin công khai của tài xế (không có ngân hàng, giấy tờ, ảnh khuôn mặt, đối soát).
'use strict';
const http=require('http'),crypto=require('crypto'),fs=require('fs'),path=require('path'),PUSH=require('./nvc-push.js'),PK=require('./nvc-pk.js'),EN=require('./nvc-en.js');
{const ew=process.emitWarning;process.emitWarning=function(w,...a){const t=typeof a[0]==='string'?a[0]:a[0]&&a[0].type;if(t==='ExperimentalWarning'&&/SQLite/i.test(String(w)))return;return ew.call(process,w,...a)}}
let DatabaseSync;try{({DatabaseSync}=require('node:sqlite'))}catch(e){console.error('Cần Node.js 22.13 trở lên (có sẵn node:sqlite). Bản đang chạy: '+process.version);process.exit(1)}

const TBL=['orders','users','drivers','tickets','promos'],KF={orders:'id',users:'ph',drivers:'id',tickets:'id',promos:'code'};
const J=JSON.stringify,P=s=>{try{return s==null?null:JSON.parse(s)}catch(e){return null}};
const sha=s=>crypto.createHash('sha256').update(String(s)).digest('hex');
const tokNew=()=>crypto.randomBytes(32).toString('base64url');
const otp6=()=>String(crypto.randomInt(0,1e6)).padStart(6,'0');
const normPh=p=>{p=String(p||'').replace(/\D/g,'');if(p.startsWith('84')&&p.length===11)p='0'+p.slice(2);return p};
const validPh=p=>/^0(3|5|7|8|9)\d{8}$/.test(p);
const DAY=864e5,TTL={c:365*DAY,d:365*DAY,a:7*DAY,q:180*DAY};
const ROLES=['chu','kt','cs','dp'];
// Trường hồ sơ tài xế chỉ quản trị được đổi; trường khách không được thấy
const THUE=require('../vc-thue.js'); // tài xế thuê xe NVC68, tài khoản riêng của tài xế
const D_ADMIN=['del','avS','id','ph','lock','veh','plate','own','qLock','qLockN','docs','docNote','pend','fvHist','fvAdm','fvMiss','fvMode','reg','tin','thue']; // docs: số và hạn giấy tờ NVC đã duyệt (tài xế gửi cập nhật vào docReq)
const D_PRIVATE=['home','reg','regPic','settle','fvLog','fvHist','fvLock','fv','fvMiss','fvAdm','bank','docs','docReq','mst','mstSt','mstOkT','own','delReq','delNo','onLog','goal','goalW','miss','blkU','qLock','qLockN','cfg','base','wd','pay','debt','note','cost','leave','mnt','quiz','tin','flt','thue','tkn'];
const SETTLE_NEW=['Chờ xác nhận','Chờ duyệt rút'];
const isOpen=o=>!!o&&!o.cancel&&!o.dId&&(o.s||0)===0&&!(o.pre&&!o.paid)&&!(o.fd&&(o.fd.st==='cho'||o.fd.tr&&!o.fd.tm)); // o.fd.tr: cửa hàng báo nhận được tiền rồi mới gọi tài xế. o.pre: khách phải chuyển khoản trước, tiền về mới mở cho tài xế
// Chuyến chở người (giống VC.rideOpen, VC.drvBusy trong app): khách 1 chuyến chưa xong; tài xế đang chạy chuyến thì không nhận thêm
const rideOpen=o=>!!o&&o.kind==='ride'&&!o.cancel&&(o.s||0)<4;
const rideBusy=(o,t)=>{if(!o||o.kind!=='ride'||o.cancel)return false;const s=o.s||0;return (s>=2&&s<4)||(s===1&&(!o.at||o.at-t<=30*60000))};

function openDb(file){
  if(file!==':memory:')fs.mkdirSync(path.dirname(path.resolve(file)),{recursive:true});
  const db=new DatabaseSync(file);
  db.exec(`PRAGMA journal_mode=WAL;PRAGMA synchronous=NORMAL;PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS rec(tbl TEXT NOT NULL,key TEXT NOT NULL,rec TEXT,sv INTEGER NOT NULL,by TEXT,t INTEGER,ow TEXT DEFAULT '',wo INTEGER DEFAULT 0,dh TEXT DEFAULT '',PRIMARY KEY(tbl,key));
    CREATE INDEX IF NOT EXISTS rec_sv ON rec(sv);
    CREATE INDEX IF NOT EXISTS rec_ow ON rec(tbl,ow);
    CREATE INDEX IF NOT EXISTS rec_tt ON rec(tbl,t);
    CREATE TABLE IF NOT EXISTS otp(ph TEXT NOT NULL,role TEXT NOT NULL,h TEXT,exp INTEGER,tries INTEGER,sent INTEGER,PRIMARY KEY(ph,role));
    CREATE TABLE IF NOT EXISTS sess(h TEXT PRIMARY KEY,role TEXT,uid TEXT,t INTEGER,exp INTEGER,seen INTEGER);
    CREATE TABLE IF NOT EXISTS adm(u TEXT PRIMARY KEY,role TEXT,salt TEXT,h TEXT,off INTEGER DEFAULT 0,t INTEGER);
    CREATE TABLE IF NOT EXISTS log(t INTEGER,who TEXT,what TEXT,x TEXT);
    CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY,v TEXT);
    CREATE TABLE IF NOT EXISTS push(ep TEXT PRIMARY KEY,did TEXT,sub TEXT,t INTEGER);
    CREATE TABLE IF NOT EXISTS pk(id TEXT PRIMARY KEY,did TEXT,jwk TEXT,alg INTEGER,cnt INTEGER,t INTEGER,nm TEXT);
    CREATE TABLE IF NOT EXISTS med(k TEXT PRIMARY KEY,d TEXT,t INTEGER,by TEXT);
    CREATE TABLE IF NOT EXISTS logz(m TEXT PRIMARY KEY,d BLOB,n INTEGER);`);
  for(const c of ['ip TEXT','dev TEXT','lim INTEGER DEFAULT 0'])try{db.exec('ALTER TABLE sess ADD COLUMN '+c)}catch(e){}
  db.exec('CREATE TABLE IF NOT EXISTS dcn(id INTEGER PRIMARY KEY,k TEXT,la REAL,lo REAL,t INTEGER,by TEXT,x TEXT);CREATE INDEX IF NOT EXISTS dcn_k ON dcn(k);CREATE INDEX IF NOT EXISTS dcn_p ON dcn(la)');
  db.exec('CREATE TABLE IF NOT EXISTS psh(ep TEXT PRIMARY KEY,h TEXT)'); // phiên nào đăng ký nhận thông báo nào: đăng xuất máy nào thì máy đó thôi nhận tin. Bảng riêng để bản cũ vẫn chạy được khi quay lại
  try{db.exec('ALTER TABLE adm ADD COLUMN totp TEXT')}catch(e){}
  for(const r of ['c','d'])db.exec(`UPDATE sess SET exp=t+${TTL[r]} WHERE role='${r}' AND exp<t+${TTL[r]}`); // khách, tài xế đăng nhập từ trước (hạn 180 ngày) cũng được đủ 1 năm
  return db}

const pwHash=(pw,salt)=>crypto.scryptSync(String(pw),salt,32,{N:16384,r:8,p:1}).toString('hex');
const same=(a,b)=>{a=Buffer.from(String(a));b=Buffer.from(String(b));return a.length===b.length&&crypto.timingSafeEqual(a,b)};

function makeServer(o={}){
  const db=o.db||openDb(o.file||':memory:'),now=o.now||Date.now,OTP=o.otp==='show'?'show':'log',say=o.log||(()=>{});
  const DESK=new Map(); // mã đăng nhập đang chờ (chỉ trong bộ nhớ) để quản trị đọc cho người đăng nhập khi chưa có SMS
  const q=s=>db.prepare(s);
  const S={get:q('SELECT * FROM rec WHERE tbl=? AND key=?'),ordSince:q("SELECT rec FROM rec WHERE tbl='orders' AND t>? AND rec IS NOT NULL"),put:q('INSERT OR REPLACE INTO rec(tbl,key,rec,sv,by,t,ow,wo,dh) VALUES(?,?,?,?,?,?,?,?,?)'),
    since:q('SELECT * FROM rec WHERE sv>? ORDER BY sv LIMIT ?'),sinceC:q("SELECT * FROM rec WHERE sv>? AND (tbl NOT IN('orders','users','tickets') OR key=? OR ow=? OR instr(rec,?)>0) ORDER BY sv LIMIT ?"),
    old:q("SELECT key,rec,sv FROM rec INDEXED BY rec_sv WHERE tbl='orders' AND rec IS NOT NULL AND t<? AND sv<? ORDER BY sv DESC LIMIT ?"),oldQ:q("SELECT key,rec,sv FROM rec WHERE tbl='orders' AND rec IS NOT NULL AND t<? AND sv<? AND rec LIKE ? ESCAPE '\\' ORDER BY sv DESC LIMIT ?"),
    hmDay:q("SELECT key,rec FROM rec WHERE tbl='orders' AND t>=? AND rec LIKE '%\"hmOff\"%'"),
    oldN:q("SELECT COUNT(*) n FROM rec WHERE tbl='orders' AND rec IS NOT NULL AND t<?"),tbl:q('SELECT key,rec FROM rec WHERE tbl=? AND rec IS NOT NULL'),
    otpGet:q('SELECT * FROM otp WHERE ph=? AND role=?'),otpPut:q('INSERT OR REPLACE INTO otp VALUES(?,?,?,?,?,?)'),otpTry:q('UPDATE otp SET tries=tries+1 WHERE ph=? AND role=?'),otpDel:q('DELETE FROM otp WHERE ph=? AND role=?'),
    sGet:q('SELECT * FROM sess WHERE h=?'),sPut:q('INSERT INTO sess(h,role,uid,t,exp,seen) VALUES(?,?,?,?,?,?)'),sSeen:q('UPDATE sess SET seen=? WHERE h=?'),sDel:q('DELETE FROM sess WHERE h=?'),sMeta:q('UPDATE sess SET ip=?,dev=? WHERE h=?'),sLim:q('UPDATE sess SET lim=? WHERE h=?'),aTotp:q('UPDATE adm SET totp=? WHERE u=?'),sAdm:q("SELECT h,uid,t,seen,ip,dev FROM sess WHERE role='a' AND exp>? ORDER BY seen DESC"),
    aGet:q('SELECT * FROM adm WHERE u=?'),aPut:q('INSERT OR REPLACE INTO adm(u,role,salt,h,off,t) VALUES(?,?,?,?,?,?)'),aAll:q('SELECT u,role,off,t FROM adm ORDER BY u'),aOff:q('UPDATE adm SET off=1 WHERE u=?'),sDelU:q("DELETE FROM sess WHERE role='a' AND uid=?"),sDelC:q("DELETE FROM sess WHERE role='c' AND uid=?"),sDelD:q("DELETE FROM sess WHERE role='d' AND uid=?"),pkDelD:q('DELETE FROM pk WHERE did=?'),
    log:q('INSERT INTO log VALUES(?,?,?,?)'),
    mPut:q('INSERT OR IGNORE INTO med VALUES(?,?,?,?)'),mGet:q('SELECT d FROM med WHERE k=?'),mHas:q('SELECT 1 FROM med WHERE k=?'),mOld:q('SELECT k FROM med WHERE t<?'),mDel:q('DELETE FROM med WHERE k=?'),
    kvGet:q('SELECT v FROM kv WHERE k=?'),kvLike:q('SELECT k FROM kv WHERE k LIKE ?'),kvDel:q('DELETE FROM kv WHERE k=?'),kvPut:q('INSERT OR REPLACE INTO kv VALUES(?,?)'),
    pDelDr:q('DELETE FROM push WHERE did=?'),pPut:q('INSERT OR REPLACE INTO push VALUES(?,?,?,?)'),dcPut:q('INSERT INTO dcn(k,la,lo,t,by,x) VALUES(?,?,?,?,?,?)'),dcGet:q('SELECT id,by,x FROM dcn WHERE k=? OR (la BETWEEN ? AND ? AND lo BETWEEN ? AND ?) ORDER BY t DESC LIMIT 3'),dcAll:q('SELECT * FROM dcn ORDER BY t DESC LIMIT 200'),dcDel:q('DELETE FROM dcn WHERE id=?'),dcDelBy:q('DELETE FROM dcn WHERE id=? AND by=?'),dcOld:q('DELETE FROM dcn WHERE t<?'),dhT:q("SELECT key,rec FROM rec WHERE tbl='orders' AND rec IS NOT NULL AND dh<>'' AND t>=?"),svUp:q("UPDATE rec SET sv=? WHERE tbl='orders' AND key=?"),pshPut:q('INSERT OR REPLACE INTO psh VALUES(?,?)'),pshDel:q('DELETE FROM psh WHERE h=? OR ep NOT IN (SELECT ep FROM push)'),pDelS:q('DELETE FROM push WHERE ep IN (SELECT ep FROM psh WHERE h=?)'),sOf:q('SELECT * FROM sess WHERE role=? AND uid=? AND exp>? ORDER BY seen DESC'),pDel:q('DELETE FROM push WHERE ep=?'),pAll:q('SELECT * FROM push'),pkPut:q('INSERT OR REPLACE INTO pk VALUES(?,?,?,?,?,?,?)'),pkGet:q('SELECT * FROM pk WHERE id=?'),pkOf:q('SELECT * FROM pk WHERE did=? ORDER BY t DESC'),pkDel:q('DELETE FROM pk WHERE id=?'),pkCnt:q('UPDATE pk SET cnt=? WHERE id=?'),pOf:q('SELECT ep FROM push WHERE did=? ORDER BY t DESC'),
    byOw:q("SELECT key,rec FROM rec WHERE tbl='orders' AND ow=? AND rec IS NOT NULL"),byDh:q("SELECT key,rec FROM rec WHERE tbl='orders' AND (','||dh||',') LIKE ? AND rec IS NOT NULL"),
    wants:q("SELECT key,rec FROM rec WHERE tbl='orders' AND rec IS NOT NULL AND t>? AND instr(rec,'\"want\":\"')>0")};
  let seq=Number((q('SELECT MAX(sv) m FROM rec').get()||{}).m||0);
  const audit=(who,what,x)=>{try{S.log.run(now(),who,what,x==null?'':String(x).slice(0,500))}catch(e){}};
  const row=(t,k)=>S.get.get(t,k)||null;
  const recOf=r=>r&&r.rec!=null?P(r.rec):null;
  const driverByPh=ph=>{for(const r of S.tbl.all('drivers')){const d=P(r.rec);if(d&&d.ph===ph)return d}return null};

  // ---- Thông báo đẩy: khoá VAPID tạo một lần; đơn mới đang chờ nhận thì báo tới điện thoại tài xế (cả khi app tắt)
  const VK=P((S.kvGet.get('vapid')||{}).v)||(k=>{S.kvPut.run('vapid',J(k));return k})(PUSH.vapidKeys());
  const pushOpt={jwk:VK.jwk,pub:VK.pub,site:o.site,fetch:o.pushFetch,now};
  const sent=o.pushLog||null; // kiểm thử: giữ lại lời hứa gửi để chờ xong
  function pushTo(did,data){if(String(did).startsWith('a:')&&acfgGet().xso&&(S.aGet.get(String(did).slice(2))||{}).role!=='chu')data={...data,title:XS.chu(data.title),body:XS.chu(data.body)};for(const r of S.pAll.all()){if(r.did!==did)continue;const sub=P(r.sub);if(!sub)continue;
    const p=PUSH.send(sub,sub.en&&!String(did).startsWith('a:')?EN.en(data):data,data.ttl?{...pushOpt,ttl:data.ttl}:pushOpt).then(c=>{DV.day(sub.endpoint,c);if(c===404||c===410)S.pDel.run(r.ep);else if(c>=400)say(`[PUSH] ${did}: lỗi ${c}`)},e=>{DV.day(sub.endpoint,String(e&&e.message||e));say(`[PUSH] ${did}: ${e&&e.message||e}`)});
    if(sent)sent.push(p)}}
  // Đơn khách chọn tài xế: chỉ giữ riêng cho tài xế đó tới hết giờ giữ (giống VC.wantLeft) hoặc tới khi tài xế bấm không nhận
  const holdEnd=x=>(x.wantT||x.t||0)+(+x.wantMin||15)*60000;
  const held=(x,t)=>!!(x&&x.want&&!x.wantNo&&!x.dId&&holdEnd(x)>t);
  const relKey=x=>'rel:'+x.id+':'+x.want+':'+(x.wantT||x.t||0);
  // Bộ lọc đơn của tài xế (tab Đơn mới, d.flt): app đang đóng cũng không báo đơn đã lọc. Chưa biết vị trí thì không lọc theo khoảng cách
  const phan=(vt,th)=>(th?1:.8)-(vt>0?vt/(100+vt):0);
  const lotLoc=(d,x,t)=>{const f=d.flt;if(!f||typeof f!=='object')return false;const ride=x.kind==='ride',G=(x.gp||[])[0],q=d.idleP;return (f.k==='goods'&&ride)||(f.k==='ride'&&!ride)||(f.k==='nocod'&&+x.cod>0)||(+f.min>0&&((+x.total||0)+(+x.disc||0)-(+x.codFee||0))*phan(x.vt,THUE.la(d))+(+x.codDrv||0)<+f.min-500)||(+f.km>0&&Array.isArray(G)&&!!q&&Array.isArray(q.p)&&t-q.t<9e5&&hav(q.p,G)*1.35>+f.km)};
  // rel = hết giờ giữ: báo các tài xế còn lại (trừ tài xế được chọn và những người đã từ chối)
  function pushNew(L,rel,lai){if(o.push===false)return;if(!lai)ON.moi(L,rel);const D=S.tbl.all('drivers').map(r=>P(r.rec)).filter(Boolean),has=new Set(S.pAll.all().map(r=>r.did)),t=now(),BU={},ban=id=>BU[id]??(BU[id]=S.byDh.all('%,'+id+',%').some(r=>{const z=P(r.rec);return z&&z.dId===id&&rideBusy(z,t)}));
    for(const x of L){if(rel)S.kvPut.run(relKey(x),'1');const no=new Set(rel?[x.want,...(x.wantHist||[]).map(h=>h&&h.id)]:[]);
     for(const d of D){if(!has.has(d.id)||!d.on||d.lock||no.has(d.id)||lai&&ON.bo(d,x))continue;
      if(!(x.vid===d.veh||(x.vid==='xm'&&d.veh==='bike')))continue; // đúng loại xe (giống VC.canTake)
      if((held(x,t)&&x.want!==d.id)||(d.blkU||[]).includes(x.uid)||(x.want!==d.id&&lotLoc(d,x,t)))continue;
      const ride=x.kind==='ride',me=x.want===d.id,busy=ban(d.id);if(lai&&busy)continue;
      const to=x.to||(Array.isArray(x.drops)?x.drops[x.drops.length-1]:'')||'';
      if(me&&x.gi){const h=new Date((+x.at||0)+7*36e5).toISOString().slice(11,16);pushTo(d.id,{title:`📌 Có đơn theo lịch lấy hàng ${h}`,body:`${x.from||''}. Mở app để nhận.`,url:'driver.html?go=new',tag:'gi'+x.kid,icon:'icon-d-192.png'});continue}
      pushTo(d.id,{title:me?`⭐ Khách chọn bạn cho ${ride?'chuyến':'đơn'} xa`:x.tow?'Có chuyến cứu hộ mới':ride?'Có chuyến chở khách mới':'Có đơn mới',
        body:(busy?'Bạn đang chở khách: chỉ để biết. ':lai?'Chưa ai nhận. ':'')+`${x.from||''} → ${to}${x.km?` · ${String(x.km).replace('.',',')} km`:''}`,
        url:'driver.html?go=new&oid='+encodeURIComponent(x.id),tag:'o'+x.id,icon:'icon-d-192.png',vib:busy?null:[600,250,600,250,600,250,600,250,1000],...(lai?{ttl:30}:{}),...(busy||me?{}:{k:ON.maBo(d.id,x.id)}),
        acts:busy?null:[{action:me?'nowant':'skip',title:me?'Không nhận được':'Bỏ qua'},{action:'take',title:ride?'Nhận chuyến':'Nhận đơn'}]})}}}
  // Quét đơn hết giờ giữ cho tài xế được chọn mà chưa ai nhận: mở cho tài xế khác (chạy mỗi 30 giây khi máy chủ bật)
  let docT=0;
  // Xe 1 lái (cá nhân) quên kết thúc ca: đang nhận đơn mà app không mở quá SHIFT_IDLE, không có chuyến đang chạy
  // → máy chủ tắt nhận đơn, ghi lại để NVC biết, báo tài xế và quản trị. LAST: lần cuối app tài xế đồng bộ (mất khi khởi động lại)
  const LAST=new Map(),T0=now(),SHIFT_IDLE=+(o.shiftIdle||process.env.NVC_SHIFT_IDLE||2*36e5);let shT=0;
  const vnDay=t=>new Date(t+7*36e5).toISOString().slice(0,10),day0VN=t=>Date.parse(vnDay(t)+'T00:00:00+07:00');
  const onHours=(d,t)=>{const a0=day0VN(t);let ms=0;for(const e of Array.isArray(d.onLog)?d.onLog:[]){if(!Array.isArray(e))continue;const a=Math.max(+e[0]||0,a0),b=Math.min(+e[1]||t,t);if(b>a)ms+=b-a}return ms/36e5};
  const HOFF=(o.maxHoursOff??process.env.NVC_MAX_HOURS_OFF)==='1'||o.maxHoursOff===true;
  function restSweep(t){const out=[];
    for(const r of S.tbl.all('drivers')){const d=P(r.rec);if(!d||!d.on||d.pend)continue;const h=onHours(d,t),day=vnDay(t);
      if(h>=9&&!S.kvGet.get('rest9:'+d.id+':'+day)){S.kvPut.run('rest9:'+d.id+':'+day,'1');out.push([d.id,9]);
        if(o.push!==false)pushTo(d.id,{title:'⏰ Hôm nay bạn đã nhận đơn 9 giờ',body:'Nghỉ ngơi cho an toàn. Quá 10 giờ một ngày NVC sẽ nhắc bạn dừng.',url:'driver.html',tag:'rest'+d.id})}
      if(h>=10&&!S.kvGet.get('rest10:'+d.id+':'+day)){S.kvPut.run('rest10:'+d.id+':'+day,'1');out.push([d.id,10]);
        const busy=S.byDh.all('%,'+d.id+',%').some(w=>{const x=P(w.rec);return x&&x.dId===d.id&&!x.cancel&&(x.s||0)>=1&&(x.s||0)<4});
        if(HOFF&&!busy){const w=row('drivers',r.key);d.on=false;const x=(d.onLog||[]).find(e=>Array.isArray(e)&&!e[1]);if(x)x[1]=t;store('drivers',r.key,d,'máy chủ',w);audit('máy chủ','Tự tắt nhận đơn: quá 10 giờ trong ngày',`${d.n} (${d.id})`)}
        if(o.push!==false){pushTo(d.id,{title:'⛔ Đã nhận đơn quá 10 giờ hôm nay',body:HOFF&&!busy?'App đã tắt nhận đơn. Nghỉ ngơi, mai làm tiếp nhé.':'Xong chuyến này hãy nghỉ cho an toàn.',url:'driver.html',tag:'rest'+d.id});
          pushAdm({title:`⏰ ${d.n} đã nhận đơn quá 10 giờ hôm nay`,body:`${d.plate||''}${HOFF&&!busy?' · máy chủ đã tắt nhận đơn':''}`,url:'admin.html?tab=drv',tag:'rest'+d.id})}}}
    return out}
  // ---- Báo cáo tuần (sáng thứ Hai, giờ Việt Nam): quên kết thúc ca, ảnh "không phải người này", ngày lái quá 10 giờ
  function weekReport(t){const D=S.tbl.all('drivers').map(r=>P(r.rec)).filter(d=>d&&!d.pend&&!d.del),t7=t-7*DAY;
    const miss=D.reduce((n,d)=>n+(d.fvMiss||[]).filter(m=>m&&m.t>t7).length,0),no=D.reduce((n,d)=>n+(d.fvLog||[]).filter(f=>f&&f.chk==='no'&&(f.chkT||f.t)>t7).length,0);
    const over=q("SELECT COUNT(*) n FROM kv WHERE k LIKE 'rest10:%' AND substr(k,-10)>=?").get(vnDay(t7)).n;
    return {miss,no,over,drivers:D.length}}
  function weekSweep(t){const dd=new Date(t+7*36e5);if(dd.getUTCDay()!==1||dd.getUTCHours()<7)return null;const k='wkrep:'+vnDay(t);if(S.kvGet.get(k))return null;S.kvPut.run(k,'1');
    const x=weekReport(t);audit('máy chủ','Báo cáo tuần ca làm',J(x));try{x.bak=bakNag(t)}catch(e){}
    try{x.biz=bizWeek(t);const z=x.biz;audit('máy chủ','Báo cáo tuần kinh doanh',J(z));
      pushChu({title:`📊 Tuần qua: ${z.orders} đơn · ${vnd(z.rev)}`,body:[`${z.done} giao xong, ${z.cancel} huỷ`+(z.prev!=null?` · ${z.orders>=z.prev?'tăng':'giảm'} ${Math.abs(z.orders-z.prev)} đơn so với tuần trước`:''),z.top?`Tài xế chạy nhiều nhất: ${z.top.n} (${z.top.k} chuyến)`:'',`${z.tk} yêu cầu hỗ trợ mới`,z.bak].filter(Boolean).join(' · '),url:'admin.html?tab=rep',tag:'bizwk'})}catch(e){}
    try{const z=x.sec=secWeek(t);pushChu({title:`🔐 Bảo mật tuần qua${z.warn?': cần xem':''}`,body:secText(z),url:'admin.html?tab=log',tag:'secwk'})}catch(e){}
    if(o.push!==false)pushAdm({title:'📋 Báo cáo tuần: ca làm tài xế',body:`${x.miss} lần quên kết thúc ca · ${x.no} ảnh không phải người này · ${x.over} lần lái quá 10 giờ/ngày`,url:'admin.html?tab=drv',tag:'wkrep'});return x}
  // Tóm tắt bảo mật 7 ngày qua (từ nhật ký): đăng nhập sai, máy mới, bị chặn IP, nhân viên tải dữ liệu, dùng mã dự phòng
  const SECK={bad:['Quản trị đăng nhập sai','Quản trị nhập sai mã 2 lớp','Đăng nhập vân tay quản trị sai'],dev:['Đăng nhập từ máy mới'],ip:['Chặn đăng nhập quản trị ngoài mạng cho phép'],
    dl:['Tải dữ liệu'],dlNo:['Bị chặn tải dữ liệu'],bk:['Dùng mã dự phòng 2 lớp'],dout:['Đăng xuất tài xế từ xa']};
  function secWeek(t){const t7=t-7*DAY,z={};for(const [k,L] of Object.entries(SECK))z[k]=q(`SELECT COUNT(*) n FROM log WHERE t>=? AND t<=? AND what IN (${L.map(()=>'?').join(',')})`).get(t7,t,...L).n;
    const who=q("SELECT who,COUNT(*) n FROM log WHERE t>=? AND t<=? AND what='Tải dữ liệu' AND who<>'a:chu' GROUP BY who ORDER BY n DESC LIMIT 3").all(t7,t);z.dlBy=who.map(r=>({u:String(r.who).replace(/^a:/,''),n:r.n}));
    z.warn=z.bad>=5||z.ip>0||z.dlNo>0||z.bk>0;return z}
  const secText=z=>[`${z.bad} lần đăng nhập quản trị sai`,`${z.dev} lần đăng nhập từ máy mới`,z.ip?`${z.ip} lần chặn vì IP lạ`:'',`${z.dl} lần tải dữ liệu${z.dlBy.length?' (nhân viên: '+z.dlBy.map(x=>x.u+' '+x.n).join(', ')+')':''}`,
    z.dlNo?`${z.dlNo} lần bị chặn tải`:'',z.bk?`${z.bk} lần dùng mã dự phòng 2 lớp`:'',z.dout?`${z.dout} lần đăng xuất tài xế từ xa`:''].filter(Boolean).join(' · ');
  // Báo cáo kinh doanh 7 ngày qua cho chủ: số đơn, doanh thu (đơn giao xong), tài xế chạy nhiều nhất, yêu cầu hỗ trợ mới, sao lưu
  const vnd=n=>Math.round(n||0).toLocaleString('vi-VN').replace(/,/g,'.')+'đ';
  function bizWeek(t){const t7=t-7*DAY,t14=t-14*DAY;let orders=0,done=0,cancel=0,rev=0,prev=0;const by={};
    for(const r of S.tbl.all('orders')){const x=P(r.rec);if(!x||!x.t)continue;if(x.t>=t14&&x.t<t7){prev++;continue}if(x.t<t7||x.t>t)continue;orders++;
      if(x.cancel){cancel++;continue}if((x.s||0)>=4){done++;rev+=+x.total||0;const d=x.dId||(x.drv&&x.drv[3]);if(d){by[d]=by[d]||{k:0,n:(x.drv&&x.drv[0])||d};by[d].k++}}}
    const tk=S.tbl.all('tickets').filter(r=>{const x=P(r.rec);return x&&x.t>=t7}).length,top=Object.values(by).sort((a,b)=>b.k-a.k)[0]||null;
    let bak='';try{const c=P((S.kvGet.get('bakchk')||{}).v);if(c&&c.ok===false)bak='⚠️ bản sao lưu mới nhất bị hỏng';else{const dl=+((S.kvGet.get('bakdl')||{}).v||0);if(BDIR&&t-dl>7*DAY)bak='💾 quá 7 ngày chưa tải sao lưu về máy'}}catch(e){}
    return {orders,done,cancel,rev,prev:prev||null,top,tk,bak}}
  // Nhắc tài khoản chủ tải bản sao lưu về máy khi đã quá 7 ngày (chạy cùng báo cáo tuần, thứ Hai)
  const BAKRE=/^nvc-\d{4}-\d\d-\d\d\.db(\.gz)?$/; // bản sao lưu: .db (mới nhất) hoặc .db.gz (cũ hơn, đã nén)
  function bakNag(t){if(!BDIR)return false;const dl=+((S.kvGet.get('bakdl')||{}).v||0);if(t-dl<7*DAY)return false;
    let n=0;try{n=fs.readdirSync(BDIR).filter(x=>BAKRE.test(x)).length}catch(e){}if(!n)return false;
    audit('máy chủ','Nhắc tải bản sao lưu',dl?'Lần tải gần nhất: '+new Date(dl+7*36e5).toISOString().slice(0,10):'Chưa tải lần nào');
    pushChu({title:'💾 Đã 7 ngày chưa tải bản sao lưu về máy',body:'Sao lưu đang nằm cùng ổ đĩa VPS. Mở Tổng quan › 💾 › Tải bản sao lưu mới nhất.',url:'admin.html?tab=dash#storCard',tag:'baknag'});
    return true}
  function shiftSweep(t){const out=[];
    for(const r of S.tbl.all('drivers')){const d=P(r.rec);if(!d||!d.on||d.pend||d.fvMode==='don'||(d.fvMode!=='ca'&&d.own&&d.own.loai&&d.own.loai!=='canhan'))continue;
      if(t-Math.max(LAST.get(d.id)||0,T0)<SHIFT_IDLE)continue;
      if(S.byDh.all('%,'+d.id+',%').some(w=>{const x=P(w.rec);return x&&x.dId===d.id&&!x.cancel&&(x.s||0)>=1&&(x.s||0)<4}))continue;
      if(o.push!==false&&ON.hoi(d,t))continue; // hỏi trước, 15 phút không trả lời mới tắt
      const w=row('drivers',r.key),day=new Date(t+7*36e5).toISOString().slice(0,10);
      d.on=false;delete d.fvOut;d.fvMiss=[{t,day,why:'Không chụp ảnh kết thúc ca, app không mở '+Math.round(SHIFT_IDLE/36e5*10)/10+' giờ'},...(Array.isArray(d.fvMiss)?d.fvMiss:[])].slice(0,30);
      if(Array.isArray(d.onLog)){const x=d.onLog.find(e=>Array.isArray(e)&&!e[1]);if(x)x[1]=t}
      store('drivers',r.key,d,'máy chủ',w);audit('máy chủ','Tự tắt nhận đơn: quên kết thúc ca',`${d.n} (${d.id})`);out.push(d.id);
      if(o.push!==false){pushTo(d.id,{title:'Đã tự tắt nhận đơn',body:'Bạn chưa chụp ảnh kết thúc ca. Lần sau bấm tắt nhận đơn và chụp ảnh trước khi đóng app.',url:'driver.html',tag:'shift'+d.id});
        pushAdm({title:`🙂 ${d.n} quên kết thúc ca`,body:`${d.plate||''} · máy chủ đã tắt nhận đơn`,url:'admin.html?tab=drv',tag:'shift'+d.id})}}
    return out}
  // Tài xế hẹn giờ tự bật "về nhà" (d.home.auto, giờ Việt Nam): tới giờ thì gửi thông báo, mở app là chế độ tự bật (kể cả khi đã tắt app)
  // Tự mời tài xế rảnh (chủ hoặc điều phối bật ở tab Điều phối, kv autoinv): giờ tới khu nào thường có từ 3 đơn (14 ngày qua) mà không có tài xế rảnh trong 3 km
  // thì mời tài xế rảnh gần nhất trong 5 km. Mỗi tài xế nhiều nhất 1 lời mời mỗi giờ; một khu chỉ mời 1 người mỗi 30 phút. Chạy mỗi 10 phút
  const hav=(a,b)=>{const R=6371,r=Math.PI/180,dl=(b[0]-a[0])*r,dg=(b[1]-a[1])*r,x=Math.sin(dl/2)**2+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin(dg/2)**2;return 2*R*Math.asin(Math.sqrt(x))},
    VH=x=>new Date(x+7*36e5).getUTCHours(),cell=g=>Math.round(g[0]*100)+','+Math.round(g[1]*100);
  // Cấu hình tự mời: bật/tắt, tối đa bao nhiêu lời mời mỗi ngày, chỉ mời trong khung giờ (giờ Việt Nam, từ h0 tới trước h1)
  const AIDEF={on:false,max:30,h0:7,h1:21,no:[]},aiCfg=()=>{const v=P((S.kvGet.get('autoinv')||{}).v);return typeof v==='object'&&v?{...AIDEF,...v}:{...AIDEF,on:!!v}};
  // only={p,a,n,ex}: tài xế ex vừa bấm "Không tiện" lời mời tự động: mời ngay người rảnh gần thứ hai tới đúng khu đó (không chờ lượt 10 phút)
  function invSweep(t=now(),force,only){const AC=aiCfg();if(!AC.on)return [];{const h=VH(t);if(AC.h0<AC.h1?(h<AC.h0||h>=AC.h1):(h<AC.h0&&h>=AC.h1))return []}const last=+P((S.kvGet.get('autoinvt')||{}).v)||0;if(!force&&!only&&t-last<6e5)return [];if(!only)S.kvPut.run('autoinvt',J(t));
    const O=S.ordSince.all(t-15*DAY).map(r=>P(r.rec)).filter(o=>o&&!o.cancel&&Array.isArray(o.gp)&&o.gp.length>=2&&o.gp.every(g=>Array.isArray(g)&&isFinite(g[0])&&isFinite(g[1])));
    const hr=(VH(t)+1)%24,C={};if(only){const n=only.n|0||3;C.o={n,la:only.p[0]*n,lo:only.p[1]*n,A:{[only.a]:1}}}else for(const x of O){if(!(x.t>t-14*DAY&&x.t<=t)||VH(x.t)!==hr)continue;const k=cell(x.gp[0]),c=C[k]=C[k]||{n:0,la:0,lo:0,A:{}};c.n++;c.la+=x.gp[0][0];c.lo+=x.gp[0][1];const a=String(x.from||'').split(',').pop().trim();if(a)c.A[a]=(c.A[a]||0)+1}
    const busy=new Set(O.filter(x=>x.dId&&(x.s|0)>=1&&(x.s|0)<4).map(x=>x.dId)),lastPos={};for(const x of O)if(x.dId&&(x.s|0)===4&&(!lastPos[x.dId]||x.t>lastPos[x.dId].t))lastPos[x.dId]={t:x.t,p:x.gp[x.gp.length-1]};
    // Vị trí: vị trí thật khi rảnh (app tài xế gửi, 15 phút gần đây) hoặc điểm giao của đơn vừa xong
    const at=d=>d.idleP&&Array.isArray(d.idleP.p)&&t-d.idleP.t<9e5&&d.idleP.t<=t+6e4?d.idleP.p:lastPos[d.id]&&lastPos[d.id].p;
    const DR=S.tbl.all('drivers').map(r=>({r,d:P(r.rec)})).filter(({d})=>d&&d.on&&!d.lock&&!d.del&&!d.pend&&!busy.has(d.id)&&at(d)&&!d.noInv&&(!only||d.id!==only.ex)&&!(d.idleLog||[]).some(e=>e.inv&&e.ans==='no'&&(e.at||e.t)>t-3*36e5));
    // Tỉ lệ nhận lời 30 ngày (chưa trả lời lần nào: 50%): cùng khoảng cách (làm tròn 1 km) thì mời người hay nhận lời trước
    const rate=d=>{let y=0,n=0;for(const e of d.idleLog||[])if(e.inv&&e.t>t-30*DAY){if(e.ans==='go')y++;else if(e.ans==='no')n++}return y+n?y/(y+n):0.5};
    const d0=t-((t+7*36e5)%DAY);let today=0;for(const r of S.tbl.all('drivers')){const d=P(r.rec);for(const e of (d&&d.idleLog)||[])if(e.inv==='auto'&&e.t>=d0)today++}
    const recent=[];for(const {d} of S.tbl.all('drivers').map(r=>({d:P(r.rec)})))for(const e of (d&&d.idleLog)||[])if(e.inv&&e.t>t-18e5&&Array.isArray(e.p))recent.push(e.p);
    const out=[];for(const c of Object.values(C).filter(c=>c.n>=3).sort((a,b)=>b.n-a.n).slice(0,5)){const p=[c.la/c.n,c.lo/c.n],name=Object.entries(c.A).sort((a,b)=>b[1]-a[1])[0]?.[0]||p.map(v=>v.toFixed(3)).join(', ');
      if((AC.no||[]).some(z=>hav(z.p,p)<1))continue; // khu chủ đánh dấu không mời
      if(!only&&recent.some(q=>hav(q,p)<1))continue;if(today>=AC.max)break;const N=DR.map(x=>({...x,km:hav(at(x.d),p),rt:rate(x.d)})).sort((a,b)=>Math.round(a.km)-Math.round(b.km)||b.rt-a.rt||a.km-b.km);if(!N.length||(!only&&Math.min(...N.map(x=>x.km))<=3))continue;
      const w=N.find(x=>x.km<=5&&!(x.d.idleLog||[]).some(e=>e.inv&&e.t>t-36e5));if(!w)continue;
      const old=S.get.get('drivers',w.d.id),d={...w.d,idleLog:[...(w.d.idleLog||[]),{t,a:name,p:p.map(v=>+v.toFixed(4)),n:c.n,inv:'auto',...(only?{re:only.ex}:{})}].slice(-100)};store('drivers',d.id,d,'máy chủ',old);w.d.idleLog=d.idleLog;recent.push(p);today++;
      if(o.push!==false)pushTo(d.id,{title:`📍 NVC mời bạn tới khu ${String(name).slice(0,40)}`,body:'Giờ tới khu này thường đông đơn. Mở tab Đơn mới để xem đường đi.',url:'driver.html?go=new',tag:'inv',icon:'icon-192.png'});
      out.push({d:d.id,a:name,km:Math.round(w.km*10)/10})}
    return out}
  // Tự mời ít hiệu quả: 7 ngày qua máy chủ mời từ 20 lần mà có đơn (tài xế đó, ở khu được mời, trong 30 phút) dưới 10% thì nhắc chủ, mỗi tuần một lần
  function invEff(t=now()){if(!aiCfg().on)return null;const L=[];for(const r of S.tbl.all('drivers')){const d=P(r.rec);for(const e of (d&&d.idleLog)||[])if(e.inv==='auto'&&e.t>t-7*DAY&&e.t<=t&&Array.isArray(e.p))L.push({id:d.id,e})}
    const O=S.ordSince.all(t-8*DAY).map(r=>P(r.rec)).filter(x=>x&&!x.cancel&&x.dId&&Array.isArray(x.ts)&&Array.isArray(x.gp)&&Array.isArray(x.gp[0]));
    const hit=L.filter(({id,e})=>O.some(x=>x.dId===id&&x.ts[1]>=e.t&&x.ts[1]<=e.t+18e5&&hav(x.gp[0],e.p)<=1.5)).length,r={n:L.length,hit,low:L.length>=20&&hit/L.length<0.1};
    if(r.low){const lt=+((S.kvGet.get('inveffnag')||{}).v||0);if(t-lt>=7*DAY){S.kvPut.run('inveffnag',String(t));r.nag=1;const pc=Math.round(hit/L.length*100);
      audit('máy chủ','Tự mời tài xế ít hiệu quả',`7 ngày: ${L.length} lời mời, có đơn ${hit} (${pc}%)`);pushChu({title:'📍 Tự mời tài xế ít hiệu quả',body:`7 ngày qua máy chủ mời ${L.length} lần, chỉ ${hit} lần (${pc}%) có đơn sau đó. Nên thu hẹp khung giờ mời hoặc tắt ở tab Điều phối.`,url:'admin.html?tab=disp',tag:'inveff'})}}
    return r}
  function autoInv(b){const {v}=viewer(b&&b.toks);if(!v.a)return [401,{err:'login'}];const ch=['on','max','h0','h1','no'].filter(k=>b[k]!==undefined);
    if(ch.length){if(!['chu','dp'].includes(v.a.role))return [403,{err:'role'}];const c=aiCfg(),n=(x,a,z)=>Math.round(+x)>=a&&Math.round(+x)<=z?Math.round(+x):null;
      if(b.on!==undefined)c.on=!!b.on;for(const [k,a,z] of [['max',1,500],['h0',0,23],['h1',0,24]])if(b[k]!==undefined){const x=n(b[k],a,z);if(x==null)return [400,{err:k}];c[k]=x}
      if(b.no!==undefined){if(!Array.isArray(b.no)||b.no.length>50||!b.no.every(z=>z&&Array.isArray(z.p)&&z.p.length===2&&z.p.every(Number.isFinite)&&typeof z.a==='string'))return [400,{err:'no'}];c.no=b.no.map(z=>({a:z.a.slice(0,60),p:z.p.map(v=>+(+v).toFixed(4))}))} // khu không mời
      if(c.h0===c.h1%24&&c.h1!==24)return [400,{err:'h1'}];S.kvPut.run('autoinv',J(c));
      audit('a:'+v.a.u,b.on===true?'Bật tự mời tài xế tới khu':b.on===false?'Tắt tự mời tài xế tới khu':b.no!==undefined?'Đổi khu không mời tài xế':'Đổi cài đặt tự mời tài xế',b.no!==undefined?c.no.map(z=>z.a).join(', ')||'(không còn khu nào)':`tối đa ${c.max} lời mời/ngày, ${c.h0}:00–${c.h1}:00`)}
    return [200,aiCfg()]}
  function homeSweep(t=now()){if(o.push===false)return [];const hm=new Date(t+7*36e5).toISOString().slice(11,16),day=vnDay(t),has=new Set(S.pAll.all().map(r=>r.did)),out=[];
    for(const r of S.tbl.all('drivers')){const d=P(r.rec),h=d&&d.home;if(!h||!h.auto||h.on||!d.on||d.lock||!has.has(d.id)||h.autoDay===day||!/^\d\d:\d\d$/.test(h.auto))continue;
      const [a,b]=h.auto.split(':').map(Number),[c,e]=hm.split(':').map(Number),late=(c*60+e)-(a*60+b);if(late<0||late>10)continue;
      const pts=Array.isArray(h.pts)?h.pts:[],pt=pts[h.cur|0]||pts[0];if(!pt)continue;const k='hmp:'+d.id+':'+day;if(S.kvGet.get(k))continue;S.kvPut.run(k,'1');
      pushTo(d.id,{title:`🏠 Tới giờ về nhà (${h.auto})`,body:`Mở app để bật nhận cuốc về ${String(pt.n||'nhà').slice(0,40)}, đỡ chạy xe không.`,url:'driver.html?go=new',tag:'home',icon:'icon-192.png'});out.push(d.id)}
    return out}
  function holdSweep(){const t=now(),L=[];
    if(t-shT>5*6e4){shT=t;for(const f of [shiftSweep,restSweep,weekSweep,updSweep,gkSweep,mornSweep,slowSweep,diskSweep,anSweep,rateSweep,QH.nghi,CK.nhac])try{f(t)}catch(e){say('[CA] '+(e&&e.message||e))}}
    for(const [k,x] of DESK){if(x.exp<=t||!S.otpGet.get(x.ph,x.role)){DESK.delete(k);continue}if(!x.re&&t-x.t>120000){x.re=1;try{pushAdm({title:`⏰ ${x.ph} chờ mã đăng nhập đã 2 phút`,body:`Mã ${x.code}. Nhắn Zalo hoặc gọi báo mã ngay, khách đang đợi.`,url:'admin.html?tab=dash',tag:'otp'+x.ph})}catch(e){}}}
    if(t-docT>36e5){docT=t;try{docSweep(t)}catch(e){say('[PUSH] '+(e&&e.message||e))}
      const mk=S.kvGet.get('mgc');if(!mk||t-+mk.v>DAY-6e4){S.kvPut.run('mgc',String(t));try{mediaSweep(t)}catch(e){say('[ẢNH] '+(e&&e.message||e))}}}
    for(const r of S.wants.all(t-3*864e5)){const x=P(r.rec);if(!isOpen(x)||!x.want||x.wantNo||held(x,t))continue;
      if(t-holdEnd(x)>15*60000||S.kvGet.get(relKey(x)))continue; // hết giờ quá lâu (máy chủ tắt) thì thôi, tránh báo lại
      L.push(x)}
    if(L.length)try{pushNew(L,true)}catch(e){say('[PUSH] '+(e&&e.message||e))}
    return L.length}
  // Giấy tờ tài xế (d.docs[k].exp 'YYYY-MM-DD'): báo tài xế và quản trị khi còn 30 ngày, 7 ngày, và khi hết hạn (mỗi mốc một lần)
  const DOCN={bl:'Bằng lái xe',dk:'Đăng kiểm xe',bh:'Bảo hiểm xe'};
  function docSweep(t){let n=0;for(const r of S.tbl.all('drivers')){const d=P(r.rec);if(!d||d.pend||!d.docs)continue;
    for(const [k,nm] of Object.entries(DOCN)){const x=d.docs[k];if(!x||!/^\d{4}-\d{2}-\d{2}$/.test(x.exp||''))continue;
      const days=Math.floor((new Date(x.exp+'T23:59:59+07:00').getTime()-t)/864e5),m=days<0?'x':days<=7?'7':days<=30?'30':'';if(!m)continue;
      const key='docw:'+d.id+':'+k+':'+x.exp+':'+m;if(S.kvGet.get(key))continue;S.kvPut.run(key,'1');n++;
      const ti=m==='x'?`${nm} đã hết hạn: tạm khoá nhận đơn`:`${nm} còn ${days} ngày hết hạn`;
      if(o.push!==false){pushTo(d.id,{title:ti,body:m==='x'?'Gửi giấy tờ mới ở tab Tôi để nhận đơn lại.':`Hết hạn ngày ${x.exp.split('-').reverse().join('/')}. Gia hạn sớm rồi gửi ảnh ở tab Tôi.`,url:'driver.html?go=me',tag:'doc'+k,icon:'icon-d-192.png'});
        if(m!=='30')pushAdm({title:`📄 ${d.n}: ${ti.toLowerCase()}`,body:`${d.plate||''} · ${d.ph}`,url:'admin.html?tab=drv',tag:'doc'+d.id+k})}}}
    return n}
  // Đăng ký nhận thông báo đẩy: tài xế (did = mã tài xế), khách ('c:'+SĐT), quản trị ('a:'+tên). Một máy có thể nhận cho nhiều vai trò.
  function pushSub(b){if(b&&b.con)return ON.con(b.con);const {v}=viewer(b&&b.toks),role=b&&b.role||'d',who=role==='d'?v.d:role==='c'?(v.c&&'c:'+v.c):role==='a'?(v.a&&'a:'+v.a.u):role==='q'?(v.q&&'q:'+v.q):null;
    if(b&&b.op==='ds')return v.a?[200,{ok:true,ds:ON.ds()}]:[401,{err:'login'}];
    if(!who)return [401,{err:'login'}];
    if(b.off){const off=String(b.off);for(const r of S.pAll.all())if(r.did===who&&(r.ep===off||r.ep===who+' '+off))S.pDel.run(r.ep);return [200,{ok:true}]}
    // Thử thông báo: gửi sau 10 giây để người dùng kịp tắt màn hình
    if(b.thu){if(!S.pOf.all(who).length)return [404,{err:'none'}];if(limit('thu:'+who,5,6e5))return [429,{err:'wait'}];const h=setTimeout(()=>{try{toP(who,{title:'🔔 Thông báo NVC đang hoạt động',body:'Tin thử từ máy chủ. Bạn thấy tin này khi tắt màn hình hoặc đang mở app khác là được.',url:role==='d'?'driver.html':role==='a'?'admin.html':role==='q'?'quan.html':'index.html',tag:'thu',icon:role==='d'?'icon-d-192.png':'icon-192.png'})}catch(e){}},o.thuMs??1e4);if(h.unref)h.unref();return [200,{ok:true}]}
    if(!PUSH.okSub(b.sub))return [400,{err:'sub'}];
    const ep=String(b.sub.endpoint),key=who+' '+ep,old=S.pAll.all().find(x=>x.ep===key);
    {const leg=S.pAll.all().find(x=>x.ep===ep);if(leg&&leg.did===who)S.pDel.run(ep)} // bản cũ lưu theo địa chỉ máy
    S.pPut.run(key,who,J({endpoint:ep,keys:{p256dh:b.sub.keys.p256dh,auth:b.sub.keys.auth},...(b.lang==='en'?{en:1}:{})}),now());S.pshPut.run(key,sha(b.toks[role]));
    if(!old)for(const r of S.pOf.all(who).slice(5))S.pDel.run(r.ep); // mỗi người giữ 5 máy gần nhất
    return [200,{ok:true}]}
  // Báo quản trị (mọi tài khoản quản trị đã bật thông báo)
  function pushChu(data){if(o.push===false)return;try{for(const a of S.aAll.all())if(a.role==='chu'&&!a.off)pushTo('a:'+a.u,{icon:'icon-192.png',...data})}catch(e){}}
  // Tài khoản tài xế vừa bị xoá: báo một lần rồi đăng xuất mọi máy, bỏ vân tay và thông báo. Muốn chạy lại thì đăng ký từ đầu
  function xoaTx(id){const m={title:'Tài khoản tài xế của bạn đã được xoá',body:'Muốn chạy lại, mở app và đăng ký từ đầu.',url:'driver.html',tag:'xoa',icon:'icon-d-192.png'};if(o.onPush)o.onPush(id,m);if(o.push!==false)try{pushTo(id,m)}catch(e){}S.sDelD.run(id);S.pkDelD.run(id);S.pDelDr.run(id)}
  // Tài xế báo đã nộp tiền: báo quản trị ngay cả khi đã đóng trang, để xác nhận sớm (đang bị khoá vì nợ thì xác nhận xong mới nhận đơn lại)
  function baoNop(d,x){const m={title:`💰 Tài xế ${d.n} báo đã nộp ${Math.round(+x.a||0).toString().replace(/\B(?=(\d{3})+(?!\d))/g,'.')} đ`,body:'Kiểm tra sao kê rồi xác nhận ở tab Tài xế.',url:'admin.html?tab=drv',tag:'nop'+x.id};if(o.onPush)o.onPush('adm',m);try{pushAdm(m)}catch(e){say('[PUSH] '+(e&&e.message||e))}}
  function pushAdm(data){if(o.push===false)return;for(const w of new Set(S.pAll.all().map(r=>r.did).filter(x=>String(x).startsWith('a:'))))pushTo(w,{icon:'icon-192.png',...data})}
  // Báo khách khi đơn đổi trạng thái do người khác (tài xế, quản trị) làm
  const mid=m=>{m.k='mid';return m}; // tin giữa chừng, khách tắt được
  function custMsg(a,b){const R=b.kind==='ride',T=b.tow,W=R?'chuyến':'đơn',nm=(b.drv&&b.drv[0])||'Tài xế',code=(b.otp||[])[0],s0=a.s||0,s1=b.s||0;
    if(b.cancel&&!a.cancel&&b.cancel.ra)return null; // khách không ra xe: nvc-qh.js báo
    if(b.cancel&&!a.cancel)return [`${R?'Chuyến':'Đơn'} ${b.id} đã huỷ`,'Mở app NVC để xem chi tiết.'];
    if(b.dId&&!a.dId)return [`${nm} đã nhận ${W} ${b.id}`,R?`${b.drv&&b.drv[1]?'Xe '+b.drv[1]+'. ':''}Tài xế đang đến đón bạn.${code?' Mã lên xe: '+code:''}`:'Tài xế đang đến lấy hàng.'];
    if(b.dId&&a.dId&&b.dId!==a.dId&&s1<4)return [`${R?'Chuyến':'Đơn'} ${b.id} đổi sang tài xế ${nm}`,`${b.drv&&b.drv[1]?'Xe '+b.drv[1]+'. ':''}Mở app NVC để xem chi tiết.`];
    if(!b.dId&&a.dId)return [`Tài xế đã trả ${W} ${b.id}`,'NVC đang tìm tài xế khác cho bạn.'];
    if(b.arr&&!a.arr)return b.fd?null:[R||T?`${nm} đã đến điểm đón`:`${nm} đã đến điểm lấy hàng`,R&&code?`Mã lên xe của bạn: ${code}`:'Ra gặp tài xế giúp NVC nhé.'];
    if(s1!==s0){if(s1===4)return [R?'Chuyến đi đã kết thúc':T?'Đã giao xe tới gara':`Đơn ${b.id} đã giao thành công`,'Cảm ơn bạn. Chấm điểm tài xế trong app.'];
      if(!R&&!T&&s1===2)return mid([`Tài xế đã lấy hàng ${b.id}`,'Đơn đang trên đường giao.']);
      if(!R&&!T&&s1===3)return mid([`Đơn ${b.id} đang được giao`,'Người nhận chuẩn bị nhận hàng.'])}
    return null}
  // Khách tắt loại tin nào (u.nt) thì không đẩy loại đó; tin quan trọng không có loại nên luôn gửi
  const ntOk=(ph,k)=>{if(!k)return true;const u=recOf(row('users',ph));return !(u&&u.nt&&u.nt[k]===0)};
  // Nhắc chấm điểm một lần, sau khi xong 1–3 giờ, từ 8 giờ sáng tới 21 giờ
  function rateSweep(t){const h=new Date(t+7*36e5).getUTCHours();if(h<8||h>=21)return 0;let n=0;const D=P((S.kvGet.get('rtn')||{}).v)||{};for(const k of Object.keys(D))if(t-D[k]>DAY)delete D[k];
    for(const w of S.dhT.all(t-3*36e5)){const x=P(w.rec);if(!x||x.cancel||x.ret||x.rate||(x.s||0)<4||!x.uid||!x.manual)continue;const e=+(x.ts||[])[4]||0;if(!e||t-e<36e5||t-e>3*36e5||D[w.key])continue;D[w.key]=t;n++;if(o.push!==false&&ntOk(x.uid,'rate'))pushTo('c:'+x.uid,{title:`${x.kind==='ride'?'Chuyến':'Đơn'} ${x.id} thế nào?`,body:'Chấm điểm tài xế giúp NVC, chỉ mất vài giây.',url:'index.html?o='+encodeURIComponent(x.id),tag:'c'+x.id,icon:'icon-192.png'})}
    S.kvPut.run('rtn',J(D));return n}
  function pushCust(L){L=CHG.gop(L);if(o.push===false)return;for(const [a,b] of L){const m=custMsg(a,b);if(m&&b.uid&&ntOk(b.uid,m.k))pushTo('c:'+b.uid,{title:m[0],body:m[1],url:'index.html?o='+encodeURIComponent(b.id),tag:'c'+b.id,icon:'icon-192.png'})}}

  // ---- Giới hạn số lần thử (trong bộ nhớ, khởi động lại máy chủ thì xoá)
  const RL=new Map();
  function limit(k,n,ms){const t=now(),a=(RL.get(k)||[]).filter(x=>t-x<ms);if(a.length>=n){RL.set(k,a);return Math.ceil((ms-(t-a[0]))/1000)}a.push(t);RL.set(k,a);return 0}
  const fails=new Map();
  const locked=k=>{const f=fails.get(k);return f&&f.u>now()?Math.ceil((f.u-now())/60000):0};
  const LOCK_MIN=+(process.env.NVC_LOCK_MIN||15);
  const failed=k=>{const f=fails.get(k)||{n:0,u:0};f.n++;let hit=false;if(f.n>=5){f.n=0;f.u=now()+LOCK_MIN*60000;hit=true}fails.set(k,f);return hit};

  // ---- Thẻ đăng nhập
  // ---- Mã 2 lớp (TOTP, RFC 6238: 30 giây, 6 số, như Google Authenticator)
  const B32='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567',b32e=b=>{let bits=0,v=0,o='';for(const x of b){v=(v<<8)|x;bits+=8;while(bits>=5){o+=B32[(v>>>(bits-5))&31];bits-=5}}if(bits)o+=B32[(v<<(5-bits))&31];return o},
    b32d=s=>{let bits=0,v=0;const o=[];for(const c of String(s).toUpperCase().replace(/[^A-Z2-7]/g,'')){v=(v<<5)|B32.indexOf(c);bits+=5;if(bits>=8){o.push((v>>>(bits-8))&255);bits-=8}}return Buffer.from(o)};
  const hotp=(k,c)=>{const b=Buffer.alloc(8);b.writeBigUInt64BE(BigInt(c));const h=crypto.createHmac('sha1',k).update(b).digest(),i=h[19]&15;return String(((h.readUInt32BE(i)&0x7fffffff)%1e6)).padStart(6,'0')};
  // Mã dự phòng 2 lớp: 10 mã 8 ký tự (abcd-ef23), mỗi mã dùng một lần khi mất điện thoại có app xác thực. Chỉ lưu bản băm ở kv totpbk:u
  const BKA='abcdefghjkmnpqrstuvwxyz23456789',bkN=c=>String(c||'').toLowerCase().replace(/[^a-z0-9]/g,'');
  function bkMake(u){const C=[];for(let i=0;i<10;i++){const r=crypto.randomBytes(8);let x='';for(const y of r)x+=BKA[y%BKA.length];C.push(x.slice(0,4)+'-'+x.slice(4))}
    S.kvPut.run('totpbk:'+u,J(C.map(c=>sha('bk:'+u+':'+bkN(c)))));return C}
  const bkList=u=>{const x=P((S.kvGet.get('totpbk:'+u)||{}).v);return Array.isArray(x)?x:[]};
  function bkUse(u,code){const c=bkN(code);if(c.length!==8)return -1;const L=bkList(u),h=sha('bk:'+u+':'+c),i=L.findIndex(x=>same(x,h));if(i<0)return -1;
    L.splice(i,1);S.kvPut.run('totpbk:'+u,J(L));return L.length}
  function totpOk(u,sec,code){code=String(code||'').replace(/\D/g,'');if(code.length!==6||!sec)return false;const k=b32d(sec),st=Math.floor(now()/3e4),lk='totplast:'+u,last=+((S.kvGet.get(lk)||{}).v||0);
    for(const d of [0,-1,1]){const c=st+d;if(c>last&&same(hotp(k,c),code)){S.kvPut.run(lk,String(c));return true}}return false}
  // Danh sách IP được vào trang quản lý (chủ đặt; trống = mọi nơi). "203.0.113.5" đúng một IP, "203.0.113." cả dải
  const ipOk=(a,ip)=>{if(a.role==='chu')return true;const L=acfgGet().ips||[];if(!L.length)return true;const x=String(ip||'').replace(/^::ffff:/,'');return L.some(p=>p.endsWith('.')||p.endsWith(':')?x.startsWith(p):x===p)};
  function ipBlock(u,ip){audit(ip,'Chặn đăng nhập quản trị ngoài mạng cho phép',u);pushChu({title:'⛔ Chặn đăng nhập quản trị từ IP lạ',body:`Tài khoản "${u}" đăng nhập từ IP ${ip}, không nằm trong danh sách được phép. Đã chặn.`,url:'admin.html?tab=sec',tag:'aip'+u});return [403,{err:'ip'}]}
  // Quản trị đăng nhập từ máy chưa từng dùng: báo chủ (lần đầu của tài khoản thì chỉ ghi nhớ)
  // Nhân viên (không phải chủ) đăng nhập trong khung giờ chủ đặt (mặc định 0–5 giờ, giờ Việt Nam): báo chủ
  function nightCheck(u,ip,dev,t=now()){const a=S.aGet.get(u),c=acfgGet(),m=/^(\d{1,2})-(\d{1,2})$/.exec(c.night||'');if(!a||a.role==='chu'||!m)return false;
    const h=new Date(t+7*36e5).getUTCHours(),f=+m[1],e=+m[2];if(!(f<=e?h>=f&&h<e:h>=f||h<e))return false;
    audit('a:'+u,'Đăng nhập ngoài giờ làm',`${h} giờ · ${ip}${dev?' · '+String(dev).slice(0,60):''}`);
    pushChu({title:'🌙 Nhân viên đăng nhập ngoài giờ làm',body:`Tài khoản "${u}" vừa đăng nhập lúc ${h} giờ (IP ${ip}). Không phải người của bạn: mở tab Bảo mật và đăng xuất máy đó.`,url:'admin.html?tab=sec#sessCard',tag:'anight'+u});return true}
  function newDev(u,ip,dev){S.kvPut.run('alast:'+u,String(now())); // lần đăng nhập gần nhất (để tự khoá tài khoản lâu không dùng)
    nightCheck(u,ip,dev);const k='adev:'+u,L=P((S.kvGet.get(k)||{}).v)||[],id=String(dev||'').slice(0,80)||'IP '+ip;if(L.includes(id))return false;
    S.kvPut.run(k,J([id,...L].slice(0,30)));if(!L.length)return false;audit('a:'+u,'Đăng nhập từ máy mới',id+' · '+ip);
    pushChu({title:'🔔 Đăng nhập quản trị từ máy mới',body:`Tài khoản "${u}" vừa đăng nhập trên ${id} (IP ${ip}). Không phải người của bạn: mở tab Bảo mật và đăng xuất máy đó.`,url:'admin.html?tab=sec#sessCard',tag:'adev'+u});return true}
  function sessNew(role,uid,m){const tok=tokNew(),t=now(),h=sha(tok);S.sPut.run(h,role,uid,t,t+TTL[role],t);if(m)S.sMeta.run(String(m.ip||'').slice(0,64),String(m.dev||'').replace(/[<>]/g,'').slice(0,80),h);return tok}
  function viewer(toks,lim){const v={c:null,d:null,a:null,q:null},bad=[];if(!toks||typeof toks!=='object')return {v,bad};
    for(const role of ['c','d','a','q']){const tok=toks[role];if(!tok)continue;const h=sha(tok),s=S.sGet.get(h);
      if(!s||s.role!==role||s.exp<now()){bad.push(role);continue}
      if(role==='d'){const d=recOf(row('drivers',s.uid));if(!d){bad.push(role);continue}}
      if(role==='a'){const a=S.aGet.get(s.uid);if(!a||a.off){bad.push(role);continue}if(s.lim&&!lim){v.alim=a.u;continue}v.a={u:a.u,role:a.role};}
      else v[role]=s.uid;
      if(now()-s.seen>36e5)S.sSeen.run(now(),h)}
    return {v,bad}}

  // ---- Ai được thấy bản ghi nào. Trả về bản ghi để gửi, null = báo xoá ở máy đó, undefined = không gửi
  const pub=d=>{if(!d)return d;const x={...d};for(const f of D_PRIVATE)delete x[f];return x};
  // Đơn xong hoặc huỷ quá 24 giờ: tài xế không còn thấy đủ số của người gửi, người nhận (0912***678). Máy chủ vẫn giữ số thật.
  // o.uid (mã khách, trùng số tài khoản) vẫn gửi vì app dùng để nhận ra khách quen, khách đã chặn; app không hiện mã này.
  const endT=x=>!x?0:x.cancel?+x.cancel.t||x.t||0:(x.s||0)>=4?+(x.ts||[])[4]||(x.ret&&+x.ret.done)||x.t||0:0,HID24=24*36e5;
  const hidP=p=>{const d=String(p||'').replace(/\D/g,'');return d.length>=9?d.slice(0,4)+'***'+d.slice(-3):p};
  const hidO=(x,t=now())=>{const e=endT(x);if(!e||t-e<=HID24)return x;const y={...x};for(const f of ['sp','rp'])if(y[f])y[f]=hidP(y[f]);if(Array.isArray(y.rcv))y.rcv=y.rcv.map(q=>q&&q.p?{...q,p:hidP(q.p)}:q);return y};
  // Tài xế gửi lại đơn có số đã che: lấy lại số thật đang lưu, không để dấu *** ghi đè
  const unhid=(x,c)=>{if(!c)return x;const y={...x};for(const f of ['sp','rp'])if(/\*{3}/.test(y[f]||''))y[f]=c[f];if(Array.isArray(y.rcv))y.rcv=y.rcv.map((q,i)=>q&&/\*{3}/.test(q.p||'')?{...q,p:((c.rcv||[])[i]||{}).p||''}:q);return y};
  // Mỗi giờ: đơn vừa qua mốc 24 giờ thì tăng số phiên bản để máy tài xế tải lại bản đã che (lần đầu lùi 30 ngày)
  function anSweep(t){const last=+((S.kvGet.get('an24')||{}).v||0);if(last&&t-last<36e5)return null;const hi=t-HID24,lo=last?last-HID24:hi-30*DAY;let n=0;
    for(const w of S.dhT.all(lo)){const e=endT(P(w.rec));if(e>lo&&e<=hi){S.svUp.run(++seq,w.key);n++}}S.dcOld.run(t-365*DAY);S.kvPut.run('an24',String(t));return n}
  // ---- Ghi chú địa chỉ khó tìm của tài xế (bảng dcn). Tài xế chỉ đọc ghi chú của địa chỉ trong đơn mình đang chạy.
  const nrmA=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/[^a-z0-9]+/g,' ').trim().slice(0,120),txN=(s,n)=>String(s==null?'':s).replace(/[<>]/g,'').trim().slice(0,n),
    ptOf=(x,i)=>{const a=i<0?x.from:(x.drops||[])[i],p=(x.gp||[])[i+1];return a?{a:nrmA(a),p:Array.isArray(p)&&isFinite(p[0])&&isFinite(p[1])?p:null}:null},phRe=/\d(?:[ .-]?\d){8,}/;
  // Đếm ẩn danh theo ngày (kv dem:YYYY-MM-DD): máy xem giá, máy đặt đơn, c./d. = tính năng khách, tài xế bấm dùng, m.<app>.<nấc> = thời gian mở app (vc-do.js). Không ghi IP, tên hay số điện thoại
  const demOk=k=>/^(gia|dat|[cd]\.[a-z]{2,8}|m\.[cda]\.[0-5])$/.test(k),dayK=t=>new Date(t+7*36e5).toISOString().slice(0,10);
  function dem(b,ip){const t=now();if(b&&b.op==='xem'){const {v}=viewer(b.toks);if(!v.a)return [401,{err:'login'}];const L={};for(let i=0;i<60;i++){const k=dayK(t-i*DAY),x=P((S.kvGet.get('dem:'+k)||{}).v);if(x)L[k]=x}return [200,{ok:true,L}]}
    const k=b&&b.k;if(!demOk(String(k)))return [400,{err:'bad'}];if(limit('dem:'+k+ip,40,DAY))return [200,{ok:true}];const key='dem:'+dayK(t),x=P((S.kvGet.get(key)||{}).v)||{};if(!x[k]&&Object.keys(x).length>=150)return [200,{ok:true}];x[k]=(x[k]||0)+1;S.kvPut.run(key,J(x));return [200,{ok:true}]}
  // Khảo sát ngắn (kv sv): chủ đặt một câu hỏi, mỗi khách trả lời một lần. Kết quả trả về chỉ có số đếm
  function sv(b){const {v}=viewer(b&&b.toks),x={q:null,m:{},...(P((S.kvGet.get('sv')||{}).v)||{})},put=()=>S.kvPut.run('sv',J(x));
    if(v.a){const chu=v.a.role==='chu';if(b.op==='dat'||b.op==='tat'){if(!chu)return [403,{err:'chu'}];if(b.op==='dat'){const q=txN(b.q,120),c=[...new Set((Array.isArray(b.c)?b.c:[]).map(z=>txN(z,60)).filter(Boolean))].slice(0,5);if(q.length<5||c.length<2)return [400,{err:'bad'}];x.q={id:crypto.randomBytes(4).toString('hex'),q,c,on:true};x.m={};audit('a:'+v.a.u,'Đặt câu hỏi khảo sát',q)}else if(x.q)x.q.on=!x.q.on;put()}
      const R=x.q?x.q.c.map(()=>0):[];for(const i of Object.values(x.m))if(R[i]!=null)R[i]++;return [200,{ok:true,q:x.q,R,chu}]}
    if(!v.c)return [401,{err:'login'}];const q=x.q&&x.q.on&&x.m[v.c]==null?x.q:null;
    if(b.op==='tl'){const i=+b.i;if(!q||b.id!==q.id||!Number.isInteger(i)||i<0||i>=q.c.length)return [400,{err:'bad'}];x.m[v.c]=i;put();return [200,{ok:true}]}
    return [200,{ok:true,q:q&&{id:q.id,q:q.q,c:q.c}}]}
  // Nhãn khách, lịch chung, gửi tin theo nhóm, gộp khách trùng (kv qx; bản lưu để tách lại trong 7 ngày: kv mg:<số>). Khách và tài xế không đọc được
  const qxAll=()=>({tags:{},ev:[],gui:[],...(P((S.kvGet.get('qx')||{}).v)||{})}),qxPut=x=>S.kvPut.run('qx',J(x));
  const mgL=(x,t)=>(x.mg||[]).filter(z=>t-z.t<7*DAY);
  function qxAud(k,v,tags,t){if(k==='drv')return S.tbl.all('drivers').map(r=>P(r.rec)).filter(d=>d&&!d.pend&&!d.lock&&!d.del&&(!v||d.veh===v)).map(d=>d.id);const last={};if(k==='idle'||k==='none')for(const w of S.tbl.all('orders')){const x=P(w.rec);if(x&&!x.cancel&&x.uid)last[x.uid]=Math.max(last[x.uid]||0,+x.t||0)}
    return S.tbl.all('users').map(r=>P(r.rec)).filter(u=>u&&u.ph&&!u.lock&&(k==='all'||(k==='tag'&&(tags[u.ph]||[]).includes(v))||(k==='idle'&&last[u.ph]&&t-last[u.ph]>30*DAY)||(k==='new'&&t-(+u.t||0)<30*DAY)||(k==='none'&&!last[u.ph]))).map(u=>u.ph)}
  function qx(b){const {v}=viewer(b&&b.toks);if(!v.a)return [401,{err:'login'}];const x=qxAll(),t=now(),who='a:'+v.a.u,chu=v.a.role==='chu',id=crypto.randomBytes(4).toString('hex');let n;
    if(b.op==='tag'){const u=normPh(b.u),T=[...new Set((Array.isArray(b.tags)?b.tags:[]).map(z=>txN(z,24)).filter(Boolean))].slice(0,8);if(!recOf(row('users',u)))return [400,{err:'none'}];if(T.length)x.tags[u]=T;else delete x.tags[u];qxPut(x)}
    else if(b.op==='ev'){const d=String(b.d||''),s=txN(b.x,120);if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||s.length<2)return [400,{err:'bad'}];const old=new Date(t-7*DAY).toISOString().slice(0,10);x.ev=[...x.ev.filter(e=>e.d>=old),{id,d,x:s,by:v.a.u}].slice(-200);qxPut(x)}
    else if(b.op==='evx'){x.ev=x.ev.filter(e=>e.id!==b.id);qxPut(x)}
    else if(b.op==='gui'){if(!chu)return [403,{err:'chu'}];const k=String(b.k||''),val=String(b.v||'').slice(0,24),ti=txN(b.ti,80),s=txN(b.x,300);if(!['all','tag','idle','new','none','drv'].includes(k)||ti.length<3||s.length<5)return [400,{err:'bad'}];const L=qxAud(k,val,x.tags,t);n=L.length;if(b.dry)return [200,{ok:true,n}];if(limit('gui',5,DAY))return [429,{err:'wait'}];
      const tb=k==='drv'?'drivers':'users',mute=new Set();db.exec('BEGIN');try{for(const key of L){const w=row(tb,key),z=recOf(w);if(!z)continue;if(k==='drv')z.tin={t,ti,b:s};else{z.inbox=[{t,ti,b:s,rd:false},...(z.inbox||[])].slice(0,50);if(z.nt&&z.nt.promo===0)mute.add(key)}store(tb,key,z,who,w)}db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
      x.gui=[{t,by:v.a.u,k,v:val,ti,n},...x.gui].slice(0,30);qxPut(x);audit(who,'Gửi thông báo nhóm',`${ti} · ${n} người`);
      if(o.push!==false){const G=new Set(L.filter(z=>!mute.has(z)).map(z=>k==='drv'?z:'c:'+z));for(const did of new Set(S.pAll.all().map(z=>z.did)))if(G.has(did))pushTo(did,{title:ti,body:s,url:k==='drv'?'driver.html':'index.html',tag:'tin'+t,icon:'icon-192.png'})}}
    else if(b.op==='gop'){if(!chu)return [403,{err:'chu'}];const a=normPh(b.a),z=normPh(b.b),wa=row('users',a),wz=row('users',z),A=recOf(wa),B=recOf(wz);if(!A||!B||a===z||B.mg||A.mg)return [400,{err:'none'}];if(B.biz&&B.biz.st==='ok')return [400,{err:'biz'}];const L=S.byOw.all(z).map(r=>({k:r.key,x:P(r.rec)})).filter(r=>r.x);if(L.some(({x:q})=>!q.cancel&&(q.s||0)<4))return [400,{err:'run'}];
      const B0=P(J(B)),T0g=x.tags[z]||null,TK=[];
      db.exec('BEGIN');try{for(const {k,x:q} of L){const w=row('orders',k);q.uid0=z;q.uid=a;store('orders',k,q,who,w)}for(const r of S.tbl.all('tickets')){const q=P(r.rec);if(q&&q.uid===z){TK.push(r.key);q.uid=a;store('tickets',r.key,q,who,row('tickets',r.key))}}
        const w=(B.pays&&+B.pays.wallet)||0;A.pays={wallet:0,tx:[],...(A.pays||{})};A.pays.wallet=(+A.pays.wallet||0)+w;if(w)A.pays.tx=[{t,x:'Gộp ví từ tài khoản '+z,a:w},...(A.pays.tx||[])];for(const f of ['saved','ct','tpl','vouchers','recur','fav']){if((B[f]||[]).length)A[f]=[...(A[f]||[]),...B[f]];B[f]=[]}B.lock=true;B.mg=a;if(B.pays)B.pays.wallet=0;store('users',a,A,who,wa);store('users',z,B,who,wz);S.sDelC.run(z);
        if(x.tags[z]){x.tags[a]=[...new Set([...(x.tags[a]||[]),...x.tags[z]])].slice(0,8);delete x.tags[z]}x.mg=[{t,a,b:z,n:B0.n},...mgL(x,t)].slice(0,20);S.kvPut.run('mg:'+z,J({t,a,b:z,B:B0,O:L.map(q=>q.k),TK,tg:T0g}));qxPut(x);db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}audit(who,'Gộp khách trùng',`${z} → ${a} · ${L.length} đơn`)}
    else if(b.op==='tach'){if(!chu)return [403,{err:'chu'}];const z=normPh(b.b),m=P((S.kvGet.get('mg:'+z)||{}).v);if(!m||t-m.t>7*DAY)return [400,{err:'old'}];const wa=row('users',m.a),wz=row('users',z),A=recOf(wa),B=m.B,w=(B.pays&&+B.pays.wallet)||0;if(!A||!wz||A.mg)return [400,{err:'none'}];if(((A.pays&&+A.pays.wallet)||0)<w)return [400,{err:'bal'}];
      for(const f of ['saved','ct','tpl','vouchers','recur','fav'])if((B[f]||[]).length)B[f]=B[f].filter(q=>{const i=(A[f]||[]).findIndex(y=>J(y)===J(q));if(i<0)return false;A[f].splice(i,1);return true}); // phần đã dùng hoặc đã xoá từ lúc gộp thì không trả lại
      if(w){A.pays.wallet-=w;A.pays.tx=[{t,x:'Tách ví trả tài khoản '+z,a:-w},...(A.pays.tx||[])]}
      db.exec('BEGIN');try{for(const [tb,K] of [['orders',m.O],['tickets',m.TK]])for(const k of K){const r=row(tb,k),q=recOf(r);if(q&&q.uid===m.a){q.uid=z;delete q.uid0;store(tb,k,q,who,r)}}store('users',m.a,A,who,wa);store('users',z,B,who,wz);x.mg=mgL(x,t).filter(q=>q.b!==z);if(m.tg)x.tags[z]=m.tg;S.kvDel.run('mg:'+z);qxPut(x);db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}audit(who,'Tách khách đã gộp',`${z} tách khỏi ${m.a}`)}
    else if(b.op)return [400,{err:'bad'}];
    return [200,{ok:true,...x,mg:chu?mgL(x,t):[],chu,...(n!=null?{n}:{})}]}
  // Tài xế xem người mình giới thiệu: tên, đã duyệt chưa, số chuyến đã xong (không có số điện thoại)
  function gttx(b){const {v}=viewer(b&&b.toks);if(!v.d)return [401,{err:'login'}];const L=S.tbl.all('drivers').map(r=>P(r.rec)).filter(d=>d&&d.reg&&d.reg.ref===v.d);
    return [200,{ok:true,list:L.slice(0,100).map(d=>({n:d.n,st:d.pend?'cho':d.lock?'khoa':'ok',k:S.byDh.all('%,'+d.id+',%').filter(r=>{const o=P(r.rec);return o&&o.dId===d.id&&!o.cancel&&(o.s||0)>=4}).length}))}]}
  function dcghi(b){const {v}=viewer(b&&b.toks);if(v.a){if(b.op==='del'){const n=S.dcDel.run(+b.nid||0).changes;if(n)audit('a:'+v.a.u,'Xoá ghi chú địa chỉ',String(+b.nid));return [200,{ok:true,n}]}return [200,{list:S.dcAll.all().map(r=>({id:r.id,a:r.k,x:r.x,by:r.by,t:r.t}))}]}
    if(!v.d)return [401,{err:'login'}];
    if(b.op==='del'){const n=S.dcDelBy.run(+b.nid||0,v.d).changes;return [200,{ok:true,n}]}
    if(b.op==='add'){const x=recOf(row('orders',String(b.id||'').slice(0,40)));if(!x||x.dId!==v.d)return [403,{err:'own'}];const q=ptOf(x,Math.trunc(+b.i)),t=txN(b.x,200);if(!q||!q.a||t.length<5||phRe.test(t))return [400,{err:'bad'}];const w=limit('dc:'+v.d,20,DAY);if(w)return [429,{err:'wait'}];
      S.dcPut.run(q.a,q.p?q.p[0]:null,q.p?q.p[1]:null,now(),v.d,t);return [200,{ok:true}]}
    const R={};for(const id of (Array.isArray(b.ids)?b.ids:[]).slice(0,20)){const x=recOf(row('orders',String(id).slice(0,40)));if(!x||x.dId!==v.d||endT(x))continue;const o=R[id]={};for(let i=-1;i<(x.drops||[]).length;i++){const q=ptOf(x,i);if(!q||!q.a)continue;const e=4e-4;const L=S.dcGet.all(q.a,q.p?q.p[0]-e:1e3,q.p?q.p[0]+e:1e3,q.p?q.p[1]-e:1e3,q.p?q.p[1]+e:1e3);if(L.length)o[i]=L.map(r=>({id:r.id,x:r.x,...(r.by===v.d?{me:true}:{})}))}}
    return [200,{notes:R}]}
  // ---- Tài xế báo đường ngập, cấm, kẹt, tai nạn (kv 'duong'): tự hết hạn; 2 tài xế khác nhau báo "hết rồi", hoặc chính người báo, thì gỡ
  const RDH={ngap:3,cam:24,ket:1,tn:2};
  function duong(b){const {v}=viewer(b&&b.toks);if(!v.d&&!v.a)return [401,{err:'login'}];const t=now(),me=v.a?'a:'+v.a.u:v.d;let L=(P((S.kvGet.get('duong')||{}).v)||[]).filter(r=>r.e>t);
    const out=()=>[200,{ok:true,list:L.map(r=>({id:r.id,k:r.k,x:r.x,p:r.p,t:r.t,e:r.e,...(r.by===me?{me:true}:{}),...(v.a?{by:r.by}:{})}))}];if(!b.op)return out();
    if(b.op==='add'){const x=txN(b.x,120),p=Array.isArray(b.p)?b.p.slice(0,2).map(Number):[];if(!RDH[b.k]||!Object.hasOwn(RDH,b.k)||x.length<3||phRe.test(x)||p.length<2||!(p[0]>8&&p[0]<24&&p[1]>102&&p[1]<110))return [400,{err:'bad'}];const w=limit('rd:'+me,10,36e5);if(w)return [429,{err:'wait'}];
      L=[{id:crypto.randomBytes(5).toString('hex'),k:b.k,x,p:p.map(z=>Math.round(z*1e4)/1e4),t,e:t+RDH[b.k]*36e5,by:me},...L].slice(0,100)}
    else{const r=L.find(r=>r.id===b.id);if(!r)return [404,{err:'none'}];if(b.op==='con'){r.e=t+RDH[r.k]*36e5;r.t=t;r.no=[]}else if(b.op==='het'){r.no=[...new Set([...(r.no||[]),me])];if(v.a||r.by===me||r.no.length>1)L=L.filter(z=>z!==r)}else return [400,{err:'bad'}]}
    S.kvPut.run('duong',J(L));return out()}
  // ---- Sổ tháng: khoá sổ (chủ), mục tiêu doanh thu (chủ), sổ giao ca (mọi nhân viên). kv 'so' = {lock:{'2026-11':{t,by,n,rev}},mt:{'2026-12':số},ca:[…]}
  let SO=null;const soGet=()=>SO||(SO={lock:{},mt:{},ca:[],...(P((S.kvGet.get('so')||{}).v)||{})}),soPut=()=>S.kvPut.run('so',J(SO)),moK=t=>new Date(t+7*36e5).toISOString().slice(0,7);
  const lockOf=x=>{const e=endT(x);return !!e&&!!soGet().lock[moK(e)]};
  // Các mục làm đổi số tiền của đơn. Đánh giá, tiền bo, khiếu nại, ẩn tên khách khi xoá tài khoản vẫn làm được trên đơn đã khoá.
  const TIEN=['t','total','cod','codFee','codDrv','disc','pay','s','dId','pickFee','pickRef','pkKeep','hmTx','bot','lines'],tienK=x=>J([...TIEN.map(f=>x[f]??null),!!x.cancel,x.cancel?x.cancel.t:0,(x.ts||[])[4]||0,x.wait&&x.wait.fee||0,x.ret?[x.ret.done||0,x.ret.fee||0]:0]);
  // Tài xế giao xong lúc mất mạng rồi mới gửi lên thì vẫn nhận (thẻ sổ tháng báo số bị lệch); quản trị thì không thêm đơn vào tháng đã khoá.
  const lockHit=(cur,nr,adm)=>(cur&&lockOf(cur)&&(!nr||tienK(cur)!==tienK(nr)))||(adm&&nr&&lockOf(nr)&&!(cur&&lockOf(cur)));
  function moSum(){const R={};for(const w of S.tbl.all('orders')){const x=P(w.rec);if(!x||x.cancel||(x.s||0)<4)continue;const m=moK(endT(x)),y=R[m]=R[m]||{n:0,rev:0};y.n++;y.rev+=(+x.total||0)+(x.ret&&x.ret.done?+x.ret.fee||0:0)+(x.wait&&+x.wait.fee||0)}return m=>R[m]||{n:0,rev:0}}
  function soA(b){const {v}=viewer(b&&b.toks);if(!v.a)return [401,{err:'login'}];const u=v.a.u,chu=v.a.role==='chu',x=soGet(),m=String(b.m||''),okM=/^20\d\d-(0[1-9]|1[0-2])$/.test(m),tx=(z,n)=>String(z==null?'':z).replace(/[<>]/g,'').trim().slice(0,n),mm=m.slice(5)+'/'+m.slice(0,4);
    if(['khoa','mo','mt'].includes(b.op)){if(!chu)return [403,{err:'chu'}];if(!okM)return [400,{err:'bad'}]}
    if(b.op==='khoa'){if(m>=moK(now()))return [400,{err:'chua'}];if(!x.lock[m]){x.lock[m]={t:now(),by:u,...moSum()(m)};audit('a:'+u,'Khoá sổ tháng',`${mm} · ${x.lock[m].n} đơn · ${x.lock[m].rev} đ`)}}
    else if(b.op==='mo'){const why=tx(b.why,200);if(why.length<3)return [400,{err:'why'}];if(x.lock[m]){delete x.lock[m];audit('a:'+u,'Mở lại sổ tháng',mm+' · '+why)}}
    else if(b.op==='mt'){const n=Math.round(+b.v||0);if(n<0||n>1e13)return [400,{err:'bad'}];if(n)x.mt[m]=n;else delete x.mt[m];audit('a:'+u,'Đặt mục tiêu doanh thu',`${mm} · ${n} đ`)}
    else if(b.op==='ca'){const c={id:now().toString(36)+x.ca.length,t:now(),u,s:tx(b.s,300),x:tx(b.x,1000)};if(!c.x&&!c.s)return [400,{err:'bad'}];x.ca=[c,...x.ca].slice(0,100)}
    else if(b.op==='nhan'){const c=x.ca.find(c=>c.id===b.id);if(!c)return [404,{err:'none'}];if(!c.r)c.r={u,t:now()}}
    else if(b.op!=null)return [400,{err:'bad'}];
    if(b.op)soPut();const L={},K=Object.entries(x.lock),sm=K.length?moSum():null;for(const [k,y] of K)L[k]={...y,now:sm(k)};return [200,{ok:true,lock:L,mt:x.mt,ca:x.ca.slice(0,30),me:u,chu}]}
  const noRk=r=>{if(!r.rk)return r;const {rk,...y}=r;return y}; // khách không thấy điểm rủi ro của đơn mình
  function vis(v,t,k,r,w){
    if(v.a)return r;
    if(t==='promos')return r;
    if(t==='drivers')return v.d===k?r:pub(r);
    if(t==='users')return !v.c?undefined:v.c===k?r:DN.stub(r,v.c); // nhân viên doanh nghiệp thấy tên công ty và hạn mức của mình
    if(t==='tickets'){if(v.c&&(r?r.uid===v.c:w&&w.ow===v.c))return r;return undefined}
    if(t==='orders'){
      if(r&&((v.c&&r.uid===v.c)||(v.d&&(r.dId===v.d||r.want===v.d||isOpen(r)))))return v.c&&r.uid===v.c?noRk(r):hidO(r);
      if(r&&v.c&&r.biz===v.c)return DN.bossO(r); // chủ doanh nghiệp thấy đơn công nợ nhân viên đặt, không có mã nhận hàng
      if(!r&&v.c&&w&&w.ow===v.c)return null;
      if(v.d&&w&&(w.wo||String(w.dh||'').split(',').includes(v.d)))return null; // đơn đã có người khác nhận hoặc bị chuyển đi
      return undefined}
    return undefined}

  // ---- Ai được sửa bản ghi nào. Trả về {rec} (có thể đã sửa lại vài trường) hoặc null = không cho
  function fixSettle(nl,cl){const C=new Map((Array.isArray(cl)?cl:[]).filter(x=>x&&x.id).map(x=>[x.id,x])),out=[],seen=new Set();
    for(const x of Array.isArray(nl)?nl:[]){if(!x||typeof x!=='object')continue;if(x.id&&C.has(x.id)){if(!seen.has(x.id))out.push(C.get(x.id));seen.add(x.id);continue}
      const y={...x};delete y.bk;delete y.rp;if(!SETTLE_NEW.includes(y.st))y.st='Chờ xác nhận';out.push(y); // bk, rp: dấu ngân hàng đã ghi nhận, chỉ máy chủ được đặt
      if(x.id)seen.add(x.id)}
    for(const [id,x] of C)if(!seen.has(id))out.push(x);
    return out}
  // ---- Ảnh (ảnh khuôn mặt, ảnh lấy/giao hàng…): trong bản ghi chỉ có "mã ảnh" (#m=khoá, khoá = mHash(ảnh), cùng cách tính với app).
  // App gửi ảnh thật một lần kèm lần đồng bộ (b.media), máy khác cần thì tải theo khoá (/api/m).
  function mHash(x){let h=0x811c9dc5,g=7;for(let i=0;i<x.length;i++){const c=x.charCodeAt(i);h=Math.imul(h^c,16777619);g=Math.imul(g+c,31)|0}return (h>>>0).toString(36)+(g>>>0).toString(36)+x.length.toString(36)}
  // Hạn mức ảnh mỗi tài khoản mỗi ngày (MB): khách, tài xế, quản trị. Đổi bằng NVC_MEDIA_MB="20,100,1000"
  const MQ=String(o.mediaMb||process.env.NVC_MEDIA_MB||'20,100,1000').split(',').map(x=>(+x||0)*1e6);
  function mediaIn(m,who){const okK=[];if(!m||typeof m!=='object'||Array.isArray(m))return okK;let n=0;
    const lim=MQ[who.startsWith('a:')?2:who.startsWith('d:')?1:0]||0,qk='mq:'+who+':'+new Date(now()+7*36e5).toISOString().slice(0,10),qw=S.kvGet.get(qk);let used=qw?+qw.v||0:0;
    for(const [k,d] of Object.entries(m).slice(0,200)){if(typeof k!=='string'||!/^[a-z0-9]{3,40}$/.test(k))continue;
      if(S.mHas.get(k)){okK.push(k);continue}
      if(typeof d!=='string'||!/^data:image\/(jpeg|png|webp|gif);base64,/.test(d)||d.length>3e6||(n+=d.length)>7e6||mHash(d)!==k)continue;
      if(used+d.length>lim){if(!S.kvGet.get(qk+':full')){S.kvPut.run(qk+':full','1');audit(who,'Hết hạn mức ảnh trong ngày',Math.round(used/1e6)+' MB')}okK.full=1;break}
      used+=d.length;S.mPut.run(k,d,now(),who);okK.push(k)}
    if(n)S.kvPut.run(qk,String(used));return okK}
  let AVS=null,avsT=0;const avsKeys=()=>{if(!AVS||now()-avsT>6e4){AVS=new Set();avsT=now();for(const r of S.tbl.all('drivers')){const d=P(r.rec),x=d&&!d.avOff&&typeof d.avS==='string'&&d.avS.split('#m=')[1];if(x)AVS.add(x)}}return AVS};
  function mediaGet(b){const {v}=viewer(b&&b.toks),me=v.a||v.d||v.c,K=(Array.isArray(b&&b.k)?b.k:[]).slice(0,40);
    if(!me&&!K.every(k=>avsKeys().has(k)))return [401,{err:'login'}];const m={};
    for(const k of K){const w=typeof k==='string'&&S.mGet.get(k);if(w)m[k]=w.d}
    return [200,{m}]}
  // ---- Dung lượng: dữ liệu, ảnh, sao lưu, chỗ trống trên ổ đĩa. Quản trị xem ở Tổng quan; sắp đầy thì báo
  const BDIR=o.backupDir||null;
  const dirSize=d=>{let n=0;try{for(const f of fs.readdirSync(d))try{n+=fs.statSync(path.join(d,f)).size}catch(e){}}catch(e){}return n};
  let TB=null;function storInfo(){const f=o.file&&o.file!==':memory:'?o.file:null,m=q('SELECT COUNT(*) n,COALESCE(SUM(LENGTH(d)),0) b FROM med').get();let free=null,total=null;
    try{const st=fs.statfsSync(f?path.dirname(f):'.');free=st.bavail*st.bsize;total=st.blocks*st.bsize}catch(e){}
    const db=f?(()=>{let n=0;for(const x of [f,f+'-wal'])try{n+=fs.statSync(x).size}catch(e){}return n})():0;
    // Dung lượng theo bảng (đơn, khách, tài xế…, nhật ký, ảnh): đếm lại 10 phút một lần
    if(!TB||now()-TB.t>6e5||now()<TB.t){const L=q("SELECT tbl k,COUNT(*) n,COALESCE(SUM(LENGTH(rec)),0) b FROM rec WHERE rec IS NOT NULL GROUP BY tbl").all().map(r=>({k:r.k,n:r.n,b:r.b})),g=q("SELECT COUNT(*) n,COALESCE(SUM(LENGTH(x)+LENGTH(what)+LENGTH(who)),0) b FROM log").get();
      TB={t:now(),v:[...L,{k:'log',n:g.n,b:g.b},{k:'med',n:m.n,b:m.b}].sort((a,b)=>b.b-a.b)}}
    // Lần nvc-update gần nhất: nvc-update ghi giờ vào nvc-update.t cạnh tệp dữ liệu (cài đặt mới / nvc sua-lich thêm dòng này)
    const upd=(()=>{const uf=o.updFile||(f?path.join(path.dirname(f),'nvc-update.t'):null);if(!uf)return undefined;try{const s=fs.readFileSync(uf,'utf8').trim();return /^\d+$/.test(s)?+s*1000:Math.round(fs.statSync(uf).mtimeMs)}catch(e){return 0}})();
    return {spd:P((S.kvGet.get('spd')||{}).v)||[],disk:diskH().map(h=>({d:h.d,free:h.free})),eta:diskEta(diskH()),offPwT:(P((S.kvGet.get('offpw')||{}).v)||{}).t||0,db,tb:TB.v,upd,updR:updRes(),offPw:(o.offPw!=null?String(o.offPw):process.env.NVC_OFFSITE_PW||'').length>=8,img:m.b,imgN:m.n,bak:BDIR?dirSize(BDIR):0,bakN:BDIR?(()=>{try{return fs.readdirSync(BDIR).filter(x=>BAKRE.test(x)).length}catch(e){return 0}})():0,free,total,t:now(),up:now()-T0,watch:+((S.kvGet.get('watchrs')||{}).v||0),bakT:BDIR?(()=>{let m=0;try{for(const x of fs.readdirSync(BDIR))if(/^nvc-.*\.db$/.test(x))m=Math.max(m,fs.statSync(path.join(BDIR,x)).mtimeMs)}catch(e){}return Math.round(m)})():0,dl:+((S.kvGet.get('bakdl')||{}).v||0),chk:P((S.kvGet.get('bakchk')||{}).v)||null,old:P((S.kvGet.get('bakold')||{}).v)||null,run:P((S.kvGet.get('bakrun')||{}).v)||null,cert:P((S.kvGet.get('cert')||{}).v)||null,off:(x=>x?{...x,last:x.ok?x.t:+((S.kvGet.get('offok')||{}).v||0)}:null)(offGet()),offT:offGet('offsite-test.json'),cerr:cerrSum()}}
  // Chứng chỉ HTTPS (Let's Encrypt hạn 90 ngày, certbot tự gia hạn): mỗi ngày đọc hạn của chứng chỉ trang đang dùng.
  // Còn dưới 14 ngày (certbot không tự gia hạn được) thì báo chủ mỗi ngày một lần kèm lệnh gia hạn. o.certExp(host) thay cách đọc (để thử).
  const certGet=host=>new Promise((ok,no)=>{const s=require('tls').connect({host,port:443,servername:host,rejectUnauthorized:false,timeout:15000},()=>{const c=s.getPeerCertificate();s.end();
    const t=c&&Date.parse(c.valid_to);Number.isFinite(t)?ok(t):no(new Error('không đọc được hạn'))});s.on('error',no);s.on('timeout',()=>{s.destroy();no(new Error('quá giờ'))})});
  async function certCheck(t=now()){let host='';try{host=new URL(o.site||'https://nvc68.com').hostname}catch(e){}if(!host||host==='localhost')return null;
    let exp;try{exp=await (o.certExp||certGet)(host)}catch(e){const x={host,t,err:String(e.message||e).slice(0,120)};S.kvPut.run('cert',J(x));return x}
    const days=Math.floor((exp-t)/DAY),x={host,t,exp,days};S.kvPut.run('cert',J(x));
    if(days<14){const k='certnag:'+vnDay(t);if(!S.kvGet.get(k)){S.kvPut.run(k,'1');x.nag=true;audit('máy chủ','Chứng chỉ HTTPS sắp hết hạn',`${host} · còn ${days} ngày`);
      pushChu({title:days<0?'🚨 Chứng chỉ HTTPS đã hết hạn':'⚠️ Chứng chỉ HTTPS sắp hết hạn',body:`${host} ${days<0?'đã hết hạn, khách mở trang sẽ bị trình duyệt cảnh báo':`còn ${days} ngày`}. Trên VPS chạy: certbot renew && systemctl reload nginx`,url:'admin.html?tab=dash',tag:'cert'})}}
    return x}
  // Bản sao lưu gửi ra ngoài VPS (nvc-offsite.sh ghi offsite.json cạnh file dữ liệu). Hỏng hoặc quá 2 ngày chưa gửi được: báo chủ mỗi ngày một lần
  const offFile=()=>o.file&&o.file!==':memory:'?path.join(path.dirname(o.file),'offsite.json'):null;
  const offGet=(n='offsite.json')=>{const f=offFile();if(!f)return null;try{return JSON.parse(fs.readFileSync(path.join(path.dirname(f),n),'utf8'))}catch(e){return null}};
  // Thử khôi phục hằng tháng (nvc-offsite.sh thu): hỏng thì báo chủ một lần cho mỗi lần thử
  // Thử khôi phục hằng tháng lâu không chạy (quá 35 ngày, vd. mất lịch cron sau khi cài lại máy): báo chủ, nhắc lại mỗi tuần
  function staleCheck(t=now()){const L=35*DAY,out=[],first=k=>{const v=+((S.kvGet.get(k)||{}).v||0);if(!v){S.kvPut.run(k,String(t));return t}return v};
    const run=P((S.kvGet.get('bakrun')||{}).v),hasBak=BDIR&&(()=>{try{return fs.readdirSync(BDIR).some(x=>BAKRE.test(x))}catch(e){return false}})();
    if(hasBak&&(run?run.t:first('bakrun0'))<t-L)out.push({k:'vps',last:run&&run.t,n:'Thử khôi phục bản sao lưu trên VPS',fix:'nvc sua-lich'});
    if(offGet()){const x=offGet('offsite-test.json');if((x&&x.t?x.t:first('offt0'))<t-L)out.push({k:'off',last:x&&x.t,n:'Thử khôi phục bản sao lưu ngoài VPS',fix:'nvc sua-lich'})}
    for(const x of out){const k='stalenag:'+x.k,lt=+((S.kvGet.get(k)||{}).v||0);if(t-lt<7*DAY){x.quiet=1;continue}S.kvPut.run(k,String(t));const w=x.last?`lần cuối ${Math.floor((t-x.last)/DAY)} ngày trước`:'chưa chạy lần nào';
      audit('máy chủ','Thử khôi phục hằng tháng không chạy',x.n+': '+w);pushChu({title:'⚠️ Thử khôi phục hằng tháng không chạy',body:`${x.n}: ${w}. Lịch tự chạy có thể đã mất (vd. sau khi cài lại máy). Trên VPS chạy: ${x.fix}`,url:'admin.html?tab=dash',tag:'stale'+x.k})}
    return out}
  function offTestCheck(){const x=offGet('offsite-test.json');if(!x||x.ok)return x;const k='offtnag:'+x.t;if(S.kvGet.get(k))return x;S.kvPut.run(k,'1');
    audit('máy chủ','Thử khôi phục sao lưu ngoài VPS lỗi',String(x.msg||'').slice(0,160));
    pushChu({title:'☁️ Bản sao lưu ngoài VPS không khôi phục được',body:`${String(x.msg||'').slice(0,140)}. Kiểm tra trên VPS: bash /var/www/nvc/server/nvc-offsite.sh thu`,url:'admin.html?tab=dash',tag:'offtest'});return {...x,nag:true}}
  function offCheck(t=now()){const x=offGet();if(!x)return null;const k='offok',last=x.ok?x.t:+((S.kvGet.get(k)||{}).v||0);if(x.ok)S.kvPut.run(k,String(x.t));
    const bad=!x.ok||t-last>2*DAY;if(!bad)return {...x,last};const nk='offnag:'+vnDay(t);if(S.kvGet.get(nk))return {...x,last,bad};S.kvPut.run(nk,'1');
    audit('máy chủ','Sao lưu ra ngoài VPS lỗi',x.ok?'quá 2 ngày chưa gửi':String(x.err||'').slice(0,160));
    pushChu({title:'☁️ Sao lưu ra ngoài VPS chưa chạy',body:(x.ok?`Lần gửi được gần nhất cách đây ${Math.floor((t-last)/DAY)} ngày.`:`Lỗi: ${String(x.err||'').slice(0,120)}.`)+' Kiểm tra trên VPS: bash /var/www/nvc/server/nvc-offsite.sh',url:'admin.html?tab=dash',tag:'offsite'});return {...x,last,bad,nag:true}}
  // Ảnh có trong hồ sơ/đơn nhưng máy chủ chưa có (chụp trước bản 2.14.0, máy đã chụp chưa gửi bù)
  function mediaMiss(b){const {v}=viewer(b&&b.toks);if(!v.a)return [401,{err:'login'}];const L=[];let n=0;const HP=new Set(S.pAll.all().map(r=>r.did));
    for(const w of q("SELECT tbl,key,rec FROM rec WHERE rec IS NOT NULL AND rec LIKE '%#m=%'").all()){const K=new Set([...String(w.rec).matchAll(/#m=([a-z0-9]+)/g)].map(m=>m[1]));
      const miss=[...K].filter(k=>!S.mHas.get(k)).length;if(!miss)continue;n+=miss;
      if(L.length<200){const r=P(w.rec)||{};L.push({tbl:w.tbl,key:w.key,n:miss,nm:w.tbl==='drivers'?r.n||'':r.rn||r.sn||'',ph:w.tbl==='drivers'?r.ph||'':'',dId:r.dId||'',push:w.tbl==='drivers'&&HP.has(w.key)})}}
    return [200,{n,list:L}]}
  // Bản sao lưu mới nhất (chỉ tài khoản chủ): listen() gửi thẳng file về trình duyệt
  function nudge(b){const {v}=viewer(b&&b.toks);if(!v.a)return [401,{err:'login'}];const id=String(b.id||'');const d=recOf(row('drivers',id));if(!d)return [404,{err:'none'}];
    const k='nudge:'+id+':'+new Date(now()+7*36e5).toISOString().slice(0,10);if(S.kvGet.get(k))return [200,{ok:true,again:true}];S.kvPut.run(k,'1');
    audit('a:'+v.a.u,'Nhắc tài xế mở app gửi bù ảnh',id);
    if(o.push!==false)pushTo(id,{icon:'icon-192.png',title:'📷 NVC cần bạn mở app một lần',body:'Một số ảnh (giấy tờ, ảnh xác thực) chưa lên máy chủ. Mở app NVC Tài xế khi có mạng, app sẽ tự gửi.',url:'driver.html',tag:'nudge'});
    return [200,{ok:true,push:S.pAll.all().some(r=>r.did===id)}]}
  function bakFile(b){const {v}=viewer(b&&b.toks);if(!v.a||v.a.role!=='chu')return [403,{err:'chu'}];if(!BDIR)return [404,{err:'none'}];
    const op=o.offPw!=null?String(o.offPw):process.env.NVC_OFFSITE_PW||'';if(b&&b.off&&op.length<8)return [400,{err:'nooff'}]; // cùng mật khẩu với sao lưu ngoài VPS, máy chủ tự điền
    const pw=b&&b.off?op:b&&b.pw!=null?String(b.pw):'';if(pw&&(pw.length<8||pw.length>200))return [400,{err:'pw'}];
    let L=[];try{L=fs.readdirSync(BDIR).filter(x=>/^nvc-\d{4}-\d\d-\d\d\.db$/.test(x)).sort()}catch(e){}
    if(!L.length)return [404,{err:'none'}];if(!rpOk(b))return [401,{err:'repw'}];audit('a:'+v.a.u,b&&b.off?'Tải bản sao lưu (mật khẩu sao lưu ngoài VPS)':pw?'Tải bản sao lưu (có mật khẩu)':'Tải bản sao lưu',L[L.length-1]);S.kvPut.run('bakdl',String(now()));return [200,{file:path.join(BDIR,L[L.length-1]),name:L[L.length-1]+(pw?'.nvc':''),pw}]}
  // Mỗi tuần giải nén thử một bản sao lưu cũ (.db.gz) chọn ngẫu nhiên, mở chỉ đọc, PRAGMA quick_check. Hỏng thì báo chủ trước khi cần dùng tới.
  // force: chạy ngay (dòng lệnh, kiểm thử). pick(n): chọn bản thứ mấy (kiểm thử), mặc định ngẫu nhiên.
  function bakOld(force,pick){if(!BDIR)return null;const last=P((S.kvGet.get('bakold')||{}).v);if(!force&&last&&now()-last.t<7*DAY)return null;
    let L=[];try{L=fs.readdirSync(BDIR).filter(x=>/^nvc-\d{4}-\d\d-\d\d\.db\.gz$/.test(x)).sort()}catch(e){}if(!L.length)return null;
    if(typeof pick==='string'){if(!L.includes(pick))return {ok:false,name:pick,msg:'không có file này trong '+BDIR,of:L.length,none:1};const k=L.indexOf(pick);pick=()=>k}
    const name=L[pick?pick(L.length):Math.floor(Math.random()*L.length)],tmp=path.join(BDIR,'.kiem-tra-'+process.pid+'.db');let ok=false,msg='',n=null,cnt=null,live=null,drop=[];
    try{fs.writeFileSync(tmp,require('zlib').gunzipSync(fs.readFileSync(path.join(BDIR,name))));const x=new DatabaseSync(tmp,{readOnly:true});
      try{const r=x.prepare('PRAGMA quick_check').all().map(z=>Object.values(z)[0]);ok=r.length===1&&r[0]==='ok';if(ok){n=x.prepare("SELECT COUNT(*) n FROM rec WHERE tbl='orders' AND rec IS NOT NULL").get().n;msg=n+' đơn';
        // So với dữ liệu đang chạy: đang chạy ít hơn bản cũ quá 20% (từ 20 bản ghi) là dấu hiệu mất dữ liệu (xoá nhầm, ghi đè) mà bản mới nhất có thể đã chép theo
        const C=d=>{const o={};for(const t of ['orders','users','drivers'])o[t]=d.prepare('SELECT COUNT(*) n FROM rec WHERE tbl=? AND rec IS NOT NULL').get(t).n;return o};cnt=C(x);live=C(db);drop=Object.keys(cnt).filter(t=>cnt[t]>=20&&live[t]<cnt[t]*0.8)}else msg=r.slice(0,3).join('; ')}finally{x.close()}}
    catch(e){msg=String(e&&e.message||e).slice(0,200)}finally{try{fs.unlinkSync(tmp)}catch(e){}}
    const VN={orders:'đơn',users:'khách',drivers:'tài xế'},dm=drop.map(t=>`${VN[t]} ${live[t]}/${cnt[t]}`).join(', ');
    const r={t:now(),name,ok,msg,n,of:L.length,cnt,live,drop};S.kvPut.run('bakold',J(r));
    if(ok&&drop.length){audit('máy chủ','Dữ liệu đang chạy ít hơn bản sao lưu cũ',name+': '+dm);say('[MẤT DỮ LIỆU?] đang chạy ít hơn '+name+': '+dm);pushChu({title:'⚠️ Dữ liệu đang chạy ít hơn bản sao lưu cũ',body:`So với ${name}: ${dm} (đang chạy/bản cũ). Vừa dọn dữ liệu cũ thì bỏ qua; nếu không, đừng xoá bản sao lưu nào và xem nhật ký.`,url:'admin.html?tab=sec',tag:'bakdrop'})}
    if(!ok){audit('máy chủ','Bản sao lưu cũ bị hỏng',name+': '+msg);say('[SAO LƯU CŨ HỎNG] '+name+': '+msg);pushChu({title:'❌ Một bản sao lưu cũ bị hỏng',body:`${name} giải nén hoặc đọc không được (${msg.slice(0,80)}). Các bản khác vẫn dùng được; xem ổ đĩa VPS.`,url:'admin.html?tab=sec',tag:'bakold'})}
    return r}
  // Kiểm tra bản sao lưu mới nhất còn đọc được (mở chỉ đọc, PRAGMA quick_check). Hỏng thì báo tài khoản chủ.
  // Thử khôi phục hoàn toàn (hằng tháng): chép bản sao lưu mới nhất ra file tạm, dựng một máy chủ chạy thử trên đó, làm như người dùng thật
  // (đăng nhập quản trị, tải toàn bộ dữ liệu, xem đơn cũ, đọc bảng giá, tính báo cáo tuần), rồi xoá file tạm. Bước nào lỗi thì báo chủ
  function bakRun(force,pick){if(!BDIR)return null;const last=P((S.kvGet.get('bakrun')||{}).v);const sch=mHash(J(q('SELECT name,sql FROM sqlite_master ORDER BY name').all()));if(!force&&last&&now()-last.t<30*DAY&&last.sch===sch)return null; // mỗi 30 ngày, hoặc ngay khi cấu trúc dữ liệu đổi
    let L=[];try{L=fs.readdirSync(BDIR).filter(x=>/^nvc-\d{4}-\d\d-\d\d\.db$/.test(x)).sort()}catch(e){}if(!L.length)return {none:1};
    const name=typeof pick==='string'?pick:L[L.length-1];if(!L.includes(name))return {none:1};
    const {steps}=runOn(path.join(BDIR,name),BDIR);
    const ok=steps.length>0&&steps.every(x=>x.ok),r={t:now(),name,ok,sch,steps,ms:steps.reduce((a,x)=>a+x.ms,0)};S.kvPut.run('bakrun',J(r));
    if(!ok){const b=steps.filter(x=>!x.ok).map(x=>x.n+(x.m?': '+x.m:'')).join('; ');audit('máy chủ','Thử khôi phục bản sao lưu thất bại',name+': '+b);say('[KHÔI PHỤC LỖI] '+name+': '+b);
      pushChu({title:'❌ Thử khôi phục bản sao lưu thất bại',body:`${name}: ${b}. Đừng xoá bản sao lưu nào; chạy: nvc thu-khoi-phuc để xem chi tiết.`,url:'admin.html?tab=sec',tag:'bakrun'})}
    return r}
  // Dựng máy chủ chạy thử trên bản chép của file src (để trong thư mục dir), làm 6 bước như người dùng thật, xoá bản chép. Dùng cho bản trên VPS và bản tải từ ngoài VPS về
  function runOn(src,dir){const tmp=path.join(dir,'.khoi-phuc-'+process.pid+'-'+Date.now()+'.db'),steps=[],ip='127.0.0.1';let X=null,tok=null;
    const st=(n,f)=>{const t0=Date.now();let r;try{r=f()}catch(e){r='lỗi: '+(e&&e.message||e)}steps.push({n,ok:r===true,ms:Date.now()-t0,...(r===true?{}:{m:String(r).slice(0,160)})});return r===true};
    try{fs.copyFileSync(src,tmp);
      if(st('Mở bản sao lưu',()=>{X=makeServer({file:tmp,now,push:false,ex:o.ex});return true})){
        const want={};for(const t of ['orders','users','drivers'])want[t]=X.db.prepare('SELECT COUNT(*) n FROM rec WHERE tbl=? AND rec IS NOT NULL').get(t).n;
        const u='kiem-tra-khoi-phuc',pw=require('crypto').randomBytes(12).toString('hex');
        if(st('Đăng nhập quản trị',()=>{X.admSet(u,pw,'chu');const r=X.api('POST','/api/login',{role:'a',u,pw},ip);tok=r[1]&&r[1].tok;return r[0]===200&&!!tok||'mã '+r[0]})){
          let got={orders:0,users:0,drivers:0};
          st('Tải toàn bộ dữ liệu',()=>{let since=0,k=0;for(;;){const r=X.api('POST','/api/sync',{toks:{a:tok},since,changes:[]},ip);if(r[0]!==200)return 'mã '+r[0];for(const c of r[1].changes)if(c.rec!=null&&got[c.tbl]!==undefined)got[c.tbl]++;since=r[1].cursor;if(!r[1].more||++k>500)break}
            const bad=['users','drivers'].filter(t=>got[t]<want[t]);return !bad.length||bad.map(t=>`${t} ${got[t]}/${want[t]}`).join(', ')});
          st('Xem đơn cũ',()=>{const r=X.api('POST','/api/old',{toks:{a:tok},days:3650,lim:2000},ip);if(r[0]!==200)return 'mã '+r[0];const n=got.orders+((r[1].orders||r[1].list||[]).length);return want.orders===0||n>0||'không thấy đơn nào'});
          st('Đọc bảng giá',()=>{const r=X.api('POST','/api/cfg',{},ip);return r[0]===200||'mã '+r[0]});
          st('Tính báo cáo tuần',()=>{const r=X.weekReport(now());return !!r||'không có kết quả'})}}}
    finally{try{X&&X.db.close()}catch(e){}for(const f of [tmp,tmp+'-wal',tmp+'-shm'])try{fs.unlinkSync(f)}catch(e){}}
    return {steps,ok:steps.length>0&&steps.every(x=>x.ok)}}
  function bakCheck(){if(!BDIR)return null;let L=[];try{L=fs.readdirSync(BDIR).filter(x=>/^nvc-\d{4}-\d\d-\d\d\.db$/.test(x)).sort()}catch(e){}if(!L.length)return null;
    const name=L[L.length-1];let ok=false,msg='',cnt=null,live=null,low=[];try{const x=new DatabaseSync(path.join(BDIR,name),{readOnly:true});try{const r=x.prepare('PRAGMA quick_check').all().map(z=>Object.values(z)[0]);ok=r.length===1&&r[0]==='ok';msg=ok?'':r.slice(0,3).join('; ');
      if(ok){const n=x.prepare('SELECT COUNT(*) n FROM rec').get().n;msg=n+' bản ghi';const C=db=>{const o={};for(const t of ['orders','users','drivers'])o[t]=db.prepare('SELECT COUNT(*) n FROM rec WHERE tbl=? AND rec IS NOT NULL').get(t).n;return o};
        cnt=C(x);live=C(db);low=Object.keys(cnt).filter(t=>live[t]>=20&&cnt[t]<live[t]*0.8);
        msg+=` · ${cnt.orders} đơn, ${cnt.users} khách, ${cnt.drivers} tài xế`+(low.length?` · THIẾU so với đang chạy: ${low.map(t=>`${{orders:'đơn',users:'khách',drivers:'tài xế'}[t]} ${cnt[t]}/${live[t]}`).join(', ')}`:'')}}finally{x.close()}}catch(e){msg=String(e&&e.message||e).slice(0,200)}
    const r={t:now(),name,ok,msg,cnt,live,low};S.kvPut.run('bakchk',J(r));
    if(ok&&low.length){audit('máy chủ','Bản sao lưu thiếu dữ liệu',name+': '+msg);say('[SAO LƯU THIẾU] '+msg);pushChu({title:'⚠️ Bản sao lưu mới nhất thiếu dữ liệu',body:`${name}: ${msg}. Chạy lại: nvc sao-luu, rồi xem nhật ký máy chủ.`,url:'admin.html?tab=dash#storCard',tag:'bakchk'})}
    if(!ok){audit('máy chủ','Bản sao lưu bị hỏng',name+': '+msg);say('[SAO LƯU HỎNG] '+name+': '+msg);pushChu({title:'❌ Bản sao lưu mới nhất bị hỏng',body:`${name} không đọc được. Kiểm tra ổ đĩa VPS và chạy: nvc sao-luu`,url:'admin.html?tab=dash#storCard',tag:'bakchk'})}
    return r}
  // Máy chủ chạy lại do nvc-watch (treo, không trả lời): báo quản trị
  function bootNote(){const f=o.file&&o.file!==':memory:'?path.join(path.dirname(o.file),'watch-restart'):null;if(!f||!fs.existsSync(f))return false;
    try{fs.unlinkSync(f)}catch(e){}S.kvPut.run('watchrs',String(now()));audit('nvc-watch','Máy chủ không trả lời, đã tự khởi động lại','');say('[WATCH] máy chủ vừa được nvc-watch khởi động lại');
    if(o.push!==false)try{pushAdm({title:'🔄 Máy chủ NVC vừa tự khởi động lại',body:'Máy chủ không trả lời 2 phút nên đã được khởi động lại. Dữ liệu vẫn còn. Xem nhật ký: journalctl -t nvc-watch',url:'admin.html',tag:'watch'})}catch(e){}
    return true}
  // nvc-update (nvc-cap-nhat.sh) ghi kết quả lần đổi bản gần nhất cạnh file dữ liệu. Bản mới không đạt: báo chủ một lần cho mỗi bản
  const updRes=()=>{const f=o.updRes||(o.file&&o.file!==':memory:'?path.join(path.dirname(o.file),'nvc-update.json'):null);if(!f)return null;try{const x=P(fs.readFileSync(f,'utf8'));return x&&x.t?{t:x.t*1e3,ok:!!x.ok,ban:String(x.ban||'').slice(0,20),loi:String(x.loi||'').slice(0,20),msg:String(x.msg||'').slice(0,200)}:null}catch(e){return null}};
  function updSweep(){const x=updRes();if(!x||x.ok||!x.loi)return false;const k='updbad:'+x.loi;if(S.kvGet.get(k))return false;S.kvPut.run(k,'1');audit('nvc-update','Bản mới không đạt, giữ bản cũ',`${x.loi}: ${x.msg}`);
    pushChu({title:'⚠️ Bản cập nhật mới bị lỗi, app vẫn chạy bản cũ',body:`Bản ${x.loi}: ${x.msg}. Khách và tài xế không bị ảnh hưởng.`,url:'admin.html?tab=sec',tag:'updbad'});return true}
  function stor(b){const {v}=viewer(b&&b.toks);if(!v.a)return [401,{err:'login'}];return [200,storInfo()]}
  // Còn dưới 10% hoặc dưới 2 GB: báo quản trị (mỗi ngày một lần) và chỉ giữ 7 bản sao lưu
  function storSweep(){const x=storInfo();if(x.free==null)return x;x.low=x.free<2e9||x.free<x.total*0.1;
    if(x.low){const k='storw:'+new Date(now()+7*36e5).toISOString().slice(0,10);if(!S.kvGet.get(k)){S.kvPut.run(k,'1');say(`[Ổ ĐĨA] còn ${(x.free/1e9).toFixed(1)} GB`);
      if(o.push!==false)pushAdm({title:'💾 Ổ đĩa máy chủ sắp đầy',body:`Còn ${(x.free/1e9).toFixed(1)} GB. Ảnh ${(x.img/1e6).toFixed(0)} MB, sao lưu ${(x.bak/1e6).toFixed(0)} MB. Xem Tổng quan.`,url:'admin.html',tag:'stor'})}}
    return x}
  // Dọn mỗi ngày: ảnh khuôn mặt quá 90 ngày, ảnh không bản ghi nào còn dùng (ảnh đang chờ duyệt vẫn nằm trong fvLock nên còn giữ)
  // Tốc độ trả lời: gom theo 5 phút. Có từ 5 lần quá 1 giây và chiếm trên 5% thì báo chủ (tối đa 6 giờ một lần)
  let SPD={n:0,sum:0,max:0,slow:0,w:''};const spdAdd=(ms,p)=>{SPD.n++;SPD.sum+=ms;if(ms>1000)SPD.slow++;if(ms>SPD.max){SPD.max=ms;SPD.w=p}};
  function slowSweep(t){const x=SPD;SPD={n:0,sum:0,max:0,slow:0,w:''};if(!x.n)return null;const r={t,n:x.n,avg:Math.round(x.sum/x.n*10)/10,max:Math.round(x.max),slow:x.slow,w:x.w},H=(P((S.kvGet.get('spd')||{}).v)||[]).filter(y=>t-y.t<DAY);H.push(r);S.kvPut.run('spd',J(H));
    r.bad=r.slow>=5&&r.slow>r.n*0.05;const l=+((S.kvGet.get('spdw')||{}).v||0);
    if(r.bad&&t-l>216e5){S.kvPut.run('spdw',String(t));audit('máy chủ','Máy chủ trả lời chậm',`${r.slow}/${r.n} lần quá 1 giây, lâu nhất ${r.max} ms (${r.w})`);pushChu({title:'🐢 Máy chủ đang trả lời chậm',body:`5 phút qua ${r.slow} trên ${r.n} lần quá 1 giây, lâu nhất ${(r.max/1000).toFixed(1).replace('.',',')} giây. Khởi động lại: systemctl restart nvc`,url:'admin.html?tab=sec',tag:'slow'})}
    return r}
  // Ổ đĩa: mỗi ngày ghi chỗ trống một lần (giữ 90 ngày), kẻ đường thẳng qua 30 ngày gần nhất để đoán ngày đầy
  const diskEta=H=>{const L=H.slice(-30),n=L.length;if(n<7)return null;const x0=L[0].t,X=L.map(h=>(h.t-x0)/DAY),mx=X.reduce((a,b)=>a+b,0)/n,my=L.reduce((a,h)=>a+h.free,0)/n;let a=0,b=0;L.forEach((h,i)=>{a+=(X[i]-mx)*(h.free-my);b+=(X[i]-mx)**2});
    const k=b?a/b:0;if(k>=-1e6)return null;const d=Math.floor(L[n-1].free/-k);return d<=730?d:null}; // giảm dưới 1 MB mỗi ngày hoặc còn trên 2 năm: coi như không đầy
  const diskH=()=>P((S.kvGet.get('disk')||{}).v)||[];
  function diskSweep(t,X){const day=new Date(t+7*36e5).toISOString().slice(0,10),H=diskH();if(H.length&&H[H.length-1].d===day)return null;offPwT(t);const x=X||storInfo();if(x.free==null||!x.total)return null;
    H.push({d:day,t,free:x.free,total:x.total});S.kvPut.run('disk',J(H.slice(-90)));const eta=diskEta(H),l=+((S.kvGet.get('diskw')||{}).v||0);
    if(eta!=null&&eta<30&&t-l>7*DAY){S.kvPut.run('diskw',String(t));pushChu({title:`💾 Ổ đĩa có thể đầy sau ${eta} ngày`,body:`Còn trống ${(x.free/1e9).toFixed(1).replace('.',',')} GB và đang giảm đều. Nâng dung lượng VPS hoặc dọn bớt file không dùng.`,url:'admin.html',tag:'diske'})}
    return {eta,n:H.length}}
  // Mật khẩu sao lưu ngoài VPS đặt từ bao giờ (chỉ giữ dấu băm để biết đã đổi). Quá 180 ngày thì nhắc chủ, mỗi 30 ngày một lần
  function offPwT(t){const pw=o.offPw!=null?String(o.offPw):process.env.NVC_OFFSITE_PW||'';if(pw.length<8)return 0;let x=P((S.kvGet.get('offpw')||{}).v);
    if(!x||!same(pwHash(pw,x.s),x.h)){const sl=crypto.randomBytes(16).toString('hex');x={s:sl,h:pwHash(pw,sl),t,w:0};S.kvPut.run('offpw',J(x))}
    if(t-x.t>180*DAY&&t-(x.w||0)>30*DAY){x.w=t;S.kvPut.run('offpw',J(x));pushChu({title:'🔑 Nên đổi mật khẩu sao lưu',body:`Mật khẩu sao lưu ngoài VPS đã dùng ${Math.floor((t-x.t)/DAY)} ngày. Cách đổi: thẻ Sức khoẻ hệ thống ở tab Bảo mật.`,url:'admin.html?tab=sec',tag:'offpw'})}
    return x.t}
  function mediaSweep(t){let fv=0,del=0;
    for(const r of S.tbl.all('drivers')){const d=P(r.rec);if(!d||!Array.isArray(d.fvLog))continue;const L=d.fvLog.filter(e=>e&&e.t>t-90*DAY);
      if(L.length<d.fvLog.length){fv+=d.fvLog.length-L.length;d.fvLog=L;store('drivers',r.key,d,'máy chủ',row('drivers',r.key))}}
    const U=new Set();for(const w of q('SELECT rec FROM rec WHERE rec IS NOT NULL').all())for(const m of String(w.rec).matchAll(/#m=([a-z0-9]+)/g))U.add(m[1]);
    for(const k of QN.keys())U.add(k);
    for(const w of S.mOld.all(t-DAY))if(!U.has(w.k)){S.mDel.run(w.k);del++}
    if(fv||del)say(`[ẢNH] dọn ${fv} ảnh khuôn mặt quá 90 ngày, xoá ${del} ảnh không còn dùng`);return {fv,del}}
  // Ảnh khuôn mặt: tài xế chỉ thêm lần chụp mới, không xoá/sửa ảnh cũ; mốc bắt đầu/kết thúc ca, số lần sai chỉ đổi khi có ảnh mới đạt
  function fixFace(x,cur,t){const C=Array.isArray(cur.fvLog)?cur.fvLog:[],t0=C.reduce((m,e)=>Math.max(m,e&&e.t||0),0);
    const add=(Array.isArray(x.fvLog)?x.fvLog:[]).filter(e=>e&&typeof e==='object'&&typeof e.t==='number'&&e.t>t0&&e.t<=t+6e4).slice(0,5);
    if(x.fvLog!==undefined||C.length)x.fvLog=[...add,...C].slice(0,40);
    const okT=new Set(add.filter(e=>e.ok).map(e=>e.t)),c=cur.fv&&typeof cur.fv==='object'?cur.fv:{};
    if(x.fv&&typeof x.fv==='object'){const f={...x.fv},same=f.day===c.day;
      if(same&&!okT.size){f.fails=Math.max(f.fails|0,c.fails|0);f.ok=Array.isArray(c.ok)?c.ok:[]}
      for(const k of ['inT','outT'])if(f[k]!==(same?c[k]:undefined)&&!okT.has(f[k])){if(same&&c[k])f[k]=c[k];else delete f[k]}
      x.fv=f}else if(cur.fv)x.fv=cur.fv}
  function canWrite(v,t,k,nr,cur){
    if(v.a){if(t==='drivers'&&nr&&nr.del&&cur&&!cur.del&&!cur.delReq&&v.a.role!=='chu')return null;return {rec:nr}} // tài xế không xin xoá: chỉ chủ xoá được
    if(t==='promos')return null;
    if(t==='users')return v.c&&v.c===k&&(!nr||nr.ph===k)?{rec:TI.fixW(DN.fixUser(nr,cur),cur)}:null;
    if(t==='tickets'){if(!v.c)return null;if(cur&&cur.uid!==v.c)return null;if(nr&&nr.uid!==v.c)return null;return {rec:nr}}
    if(t==='orders'){
      if(v.c&&(!cur||cur.uid===v.c)&&(!nr||nr.uid===v.c)){
        if(!rideOpen(cur)&&rideOpen(nr)&&S.byOw.all(v.c).some(r=>r.key!==k&&rideOpen(P(r.rec))))return null; // đã có 1 chuyến chưa xong
        const y=GI.gan(GHF.fix(QH.fix(GL.guard(nr,cur,v),cur,'c'),cur,'c'),cur);if(!cur||!cur.fd)return {rec:y};const z=y&&DA.khoa(y,cur);return z?{rec:z}:null}
      if(v.d&&nr){const mayEdit=cur?(cur.dId===v.d||cur.want===v.d||isOpen(cur)):nr.dId===v.d;
        const takes=nr.dId===v.d&&(!cur||cur.dId!==v.d),t=now();
        if(takes&&S.byDh.all('%,'+v.d+',%').some(r=>{if(r.key===k)return false;const o=P(r.rec);return o&&o.dId===v.d&&rideBusy(o,t)}))return null; // đang chở khách
        if(mayEdit&&(!nr.dId||nr.dId===v.d)&&(!cur||nr.uid===cur.uid))return {rec:GHF.fix(QH.fix(GL.guardD(unhid(nr,cur),cur),cur,'d'),cur,'d')}}
      return null}
    if(t==='drivers'){
      if(!v.d||v.d!==k||!cur||!nr)return null;
      const x={...nr};for(const f of D_ADMIN){if(f in cur)x[f]=cur[f];else delete x[f]}
      if('tkn' in x&&!(x.tkn=THUE.sach(x.tkn)))delete x.tkn;
      fixFace(x,cur,now());
      if(cur.fvLock&&cur.fvLock.st==='Chờ duyệt')x.fvLock=cur.fvLock; // chờ quản trị duyệt ảnh khuôn mặt: tài xế không tự mở khoá
      if(cur.settle||x.settle)x.settle=CK.gop(fixSettle(x.settle,cur.settle),cur.settle); // đối soát: tài xế chỉ thêm yêu cầu mới, không tự xác nhận
      return {rec:x}}
    return null}

  // % VAT nằm trong giá (vt) quyết định phần tài xế hưởng: máy chủ ghi lúc đơn mới vào, sau đó không ai đổi được. Đơn cũ không có vt giữ cách chia 80%
  function ghiVt(x,c){if(!c&&(x.dId||x.s))return;const p=c?+c.vt:+((exGet().chiaTien||{}).vatPhanTram??10);if(p>0)x.vt=p;else delete x.vt}
  function store(t,k,rec,by,old){if(t==='orders'&&rec){ghiVt(rec,recOf(old));THUE.gan(rec,recOf(old),id=>recOf(row('drivers',id)),/^a:/.test(by||''))}if(rec==null&&(t==='users'||t==='drivers'||t==='tickets'))nbDrop(t[0]+':'+k);const sv=++seq,ow=rec&&t!=='promos'&&t!=='drivers'?String(t==='users'?k:rec.uid||''):(old&&old.ow)||'';
    const wo=t==='orders'?((old&&old.wo)||(isOpen(rec)?1:0)):0;
    const dh=t==='orders'?[...new Set([...String((old&&old.dh)||'').split(','),rec&&rec.dId||''].filter(Boolean))].join(','):'';
    S.put.run(t,k,rec==null?null:J(rec),sv,by,now(),ow,wo,dh);if(t==='orders'&&rec){const b=recOf(old);if(rec.biz)DN.changed(rec,b);AT.changed(rec,b);TI.changed(rec,b,by)}if(rec&&(t==='orders'||t==='users')){GL.changed(t,k,rec,recOf(old),by);if(t==='orders'){DP.changed(rec,recOf(old),by);QH.changed(rec,recOf(old),by);GHF.changed(rec,recOf(old));CHG.tin(rec,recOf(old));SMS.changed(rec,recOf(old));DA.changed(rec,recOf(old),by)}}if(t==='drivers'&&rec&&rec.del&&!(recOf(old)||{}).del)xoaTx(k);else if(t==='drivers'&&rec&&by!=='máy chủ'){const c=new Set(((recOf(old)||{}).settle||[]).map(x=>x&&x.id));for(const x of Array.isArray(rec.settle)?rec.settle:[])if(x&&x.st==='Chờ xác nhận'&&!c.has(x.id))baoNop(rec,x)}if(t==='users'){CHG.user(k,rec);GI.user(k,rec);if(rec==null)QL.xoa(k)}return sv}

  // Thao tác hàng loạt: một tài khoản quản trị xoá hoặc sửa nhiều hồ sơ (tài xế, khách, ...) / xoá nhiều đơn trong 10 phút thì báo chủ
  const BULK=new Map(),BULK_N=+(process.env.NVC_BULK||o.bulk||20);
  function bulk(a,n){const k=a.u,t=now(),x=BULK.get(k)||{L:[],warn:0};x.L=x.L.filter(y=>t-y[0]<10*60000);x.L.push([t,n]);BULK.set(k,x);
    const sum=x.L.reduce((s,y)=>s+y[1],0);if(sum<BULK_N||t-x.warn<36e5)return false;x.warn=t;
    audit('a:'+k,'Thao tác hàng loạt',`${sum} hồ sơ/đơn bị xoá hoặc sửa trong 10 phút`);say(`[HÀNG LOẠT] ${k}: ${sum}`);
    if(a.role!=='chu')pushChu({title:'⚠️ Thao tác hàng loạt bất thường',body:`Tài khoản ${k} vừa xoá hoặc sửa ${sum} hồ sơ/đơn trong 10 phút. Xem Nhật ký; không phải chủ ý thì khoá tài khoản này.`,url:'admin.html?tab=log',tag:'bulk'+k});return true}
  // Giảm cuốc thuận đường: mức NVC chịu tối đa mỗi ngày (gia-cuoc.json › veNha.ngayToiDa, giờ VN). Đã chạm mức thì bỏ phần giảm
  // của cuốc mới (trả bản đã sửa về máy tài xế); vừa chạm mức thì báo chủ một lần mỗi ngày. Cuốc cuối có thể vượt nhẹ.
  // Bảng giá: gia-cuoc.json (GitHub) ghép với bản chủ lưu trên máy chủ (kv excfg, sửa ở Bảng giá › Lưu lên máy chủ). Mỗi mục là object thì ghép từng trường.
  const exMerge=(a,b)=>{const r={...(a||{})};for(const [k,v] of Object.entries(b||{}))r[k]=v&&typeof v==='object'&&!Array.isArray(v)&&r[k]&&typeof r[k]==='object'&&!Array.isArray(r[k])?{...r[k],...v}:v;return r};
  // Bảng giá hẹn giờ (kv excfgn): tới giờ thì lần đọc đầu tiên đưa nó thành bảng giá đang dùng (mốc t = giờ hẹn, app thấy đổi qua lần đồng bộ)
  const cfgNext=()=>P((S.kvGet.get('excfgn')||{}).v)||null;
  const cfgGet=()=>{const n=cfgNext();if(n&&n.at<=now()){const cur=P((S.kvGet.get('excfg')||{}).v);if(cur&&cur.cfg)S.kvPut.run('excfgh',J([cur,...(P((S.kvGet.get('excfgh')||{}).v)||[])].slice(0,10)));
      S.kvPut.run('excfg',J({cfg:n.cfg,t:n.at,by:n.by}));S.kvPut.run('excfgn','null');S.kvPut.run('excfgb','null');audit('máy chủ','Áp dụng bảng giá hẹn giờ','bản '+n.by+' hẹn lúc '+new Date(n.at+7*36e5).toISOString().slice(0,16).replace('T',' '))}
    {const bk=P((S.kvGet.get('excfgb')||{}).v);if(bk&&bk.at<=now()){const cur=P((S.kvGet.get('excfg')||{}).v);if(cur&&cur.cfg)S.kvPut.run('excfgh',J([cur,...(P((S.kvGet.get('excfgh')||{}).v)||[])].slice(0,10)));
      S.kvPut.run('excfg',J(bk.prev&&bk.prev.cfg?bk.prev:null));S.kvPut.run('excfgb','null');audit('máy chủ','Hết hạn bảng giá tạm, quay về bảng giá cũ','bảng giá tạm của '+bk.by+(bk.prev&&bk.prev.cfg?'':' · dùng lại gia-cuoc.json'))}} // bảng giá tạm (khuyến mãi, Tết...) hết hạn
    return P((S.kvGet.get('excfg')||{}).v)||null};
  let exC=null,exT=0;const exGet=()=>{if(o.ex)return exMerge(o.ex,(cfgGet()||{}).cfg);if(now()-exT>6e4){exT=now();try{exC=JSON.parse(fs.readFileSync(path.join(__dirname,'..','gia-cuoc.json'),'utf8'))}catch(e){exC=exC||{}}}return exMerge(exC||{},(cfgGet()||{}).cfg)};
  // /api/cfg (ai cũng đọc được, như gia-cuoc.json): bản chủ lưu. /api/cfgset (chỉ chủ): lưu bản mới, cfg null = bỏ, quay về gia-cuoc.json
  function cfgPub(b){const c=cfgGet(),{v}=viewer(b&&b.toks),nx=cfgNext();if(!v.a)return [200,{cfg:c?c.cfg:null,t:c?c.t:0,next:nx&&nx.pct!=null?{at:nx.at,pct:nx.pct}:null}]; // khách thấy giờ áp dụng, mức đổi cước // ai lưu, lịch sử: chỉ quản trị thấy
    const n=cfgNext();return [200,{cfg:c?c.cfg:null,t:c?c.t:0,by:c?c.by:'',next:n?{at:n.at,by:n.by,t:n.t,ch:n.ch||[],pct:n.pct??null}:null,back:(b=>b&&{at:b.at,by:b.by})(P((S.kvGet.get('excfgb')||{}).v)),hist:(P((S.kvGet.get('excfgh')||{}).v)||[]).map(x=>({t:x.t,by:x.by,cfg:x.cfg}))}]}
  // Trước giờ áp dụng bảng giá hẹn giờ 1 giờ: báo chủ (còn kịp huỷ), báo tài xế giá cước đổi từ mấy giờ, tăng giảm khoảng bao nhiêu
  // Thu nhập dự kiến đổi bao nhiêu mỗi cuốc, tính trên cuốc 14 ngày qua của từng tài xế (phần tài xế hưởng sau VAT và 20% của NVC, làm tròn 500 đ)
  function drvEarnDelta(pct,t=now()){if(pct==null)return {};const A={};for(const r of S.ordSince.all(t-14*DAY)){const x=P(r.rec);if(!x||x.cancel||(x.s|0)!==4||!x.dId||!(x.t>t-14*DAY))continue;const a=A[x.dId]=A[x.dId]||{n:0,s:0};a.n++;a.s+=+(x.sub||x.total)||0}
    const R={};for(const [k,a] of Object.entries(A))R[k]={n:a.n,d:Math.round(a.s/a.n*phan(+(exGet().chiaTien||{}).vatPhanTram)*pct/100/500)*500};return R}
  const drvPriceMsg=(pct,e)=>pct==null?'NVC cập nhật bảng giá. Thu nhập mỗi cuốc tính theo giá mới từ giờ đó.':`Cước mỗi cuốc ${pct>=0?'tăng':'giảm'} khoảng ${String(Math.abs(pct)).replace('.',',')}%`+(e&&e.d?`: với ${e.n} cuốc 14 ngày qua của bạn, thu nhập dự kiến ${e.d>0?'+':'−'}${String(Math.abs(e.d)).replace(/\B(?=(\d{3})+(?!\d))/g,'.')} đ/cuốc.`:', thu nhập của bạn đổi theo.');
  function cfgSweep(t=now()){const n=cfgNext();if(!n||n.warn||n.at-t>36e5||n.at<=t)return null;n.warn=t;S.kvPut.run('excfgn',J(n));
    const hm=new Date(n.at+7*36e5).toISOString().slice(11,16),ch=(n.ch||[]).length,pc=n.pct==null?'':` (cước ${n.pct>=0?'tăng':'giảm'} khoảng ${String(Math.abs(n.pct)).replace('.',',')}%)`;
    pushChu({title:`⏰ Bảng giá mới áp dụng lúc ${hm}`,body:`Đổi ${ch} mục${pc}. Hẹn nhầm thì huỷ ở tab Bảng giá.`,url:'admin.html?tab=price',tag:'cfgsoon'});let nd=0;
    if(o.push!==false){const has=new Set(S.pAll.all().map(r=>r.did)),E=drvEarnDelta(n.pct,t);for(const r of S.tbl.all('drivers')){const d=P(r.rec);if(!d||d.del||d.pend||!has.has(d.id))continue;nd++;
      pushTo(d.id,{title:`💰 Giá cước đổi từ ${hm}`,body:drvPriceMsg(n.pct,E[d.id]),url:'driver.html?go=earn',tag:'cfgsoon',icon:'icon-192.png'})}}
    audit('máy chủ','Nhắc bảng giá sắp áp dụng','lúc '+hm+', báo '+nd+' tài xế');return {at:n.at,drivers:nd}}
  function cfgSet(b){const {v}=viewer(b&&b.toks);if(!v.a)return [401,{err:'login'}];if(v.a.role!=='chu')return [403,{err:'chu'}];const c=b.cfg;
    const cur=cfgGet(),hist=()=>P((S.kvGet.get('excfgh')||{}).v)||[],push=()=>{if(cur&&cur.cfg)S.kvPut.run('excfgh',J([cur,...hist()].slice(0,10)))};
    if(b.undo||c===null)S.kvPut.run('excfgb','null'); // quay lại, bỏ: không còn hẹn quay về
    if(b.undo){const H=hist();if(!H.length)return [409,{err:'none'}];const [p,...rest]=H;S.kvPut.run('excfg',J(p));S.kvPut.run('excfgh',J(rest));audit('a:'+v.a.u,'Quay lại bảng giá trước','bản lưu lúc '+new Date(p.t).toISOString().slice(0,16).replace('T',' ')+' bởi '+p.by);return [200,{ok:true,cfg:p.cfg,t:p.t,by:p.by}]}
    if(b.next===null){const n=cfgNext();if(!n)return [409,{err:'none'}];S.kvPut.run('excfgn','null');audit('a:'+v.a.u,'Huỷ bảng giá hẹn giờ','bản hẹn của '+n.by);return [200,{ok:true}]}
    if(c===null){push();S.kvPut.run('excfg','null');audit('a:'+v.a.u,'Bỏ bảng giá trên máy chủ','dùng lại gia-cuoc.json');return [200,{ok:true}]}
    if(!c||typeof c!=='object'||Array.isArray(c)||J(c).length>3e5)return [400,{err:'bad'}];
    {const bad=require('../vc-cfgchk.js').cfgCheck(c);if(bad.length)return [400,{err:'check',bad}]} // giá âm, phần trăm quá 100, bậc km sai thứ tự...
    const old=(cfgGet()||{}).cfg||{},ch=Object.keys({...old,...c}).filter(k=>J(old[k])!==J(c[k]));
    if(b.at!==undefined){const at=+b.at;if(!(at>now()+6e4&&at<now()+60*DAY))return [400,{err:'at'}]; // hẹn giờ: từ 1 phút tới 60 ngày
      const pct=isFinite(+b.pct)&&b.pct!==null&&b.pct!==''?Math.max(-100,Math.min(1000,Math.round(+b.pct*10)/10)):null; // mức đổi cước trang quản trị tính trên đơn gần đây
      S.kvPut.run('excfgn',J({cfg:c,at,by:v.a.u,t:now(),ch,pct}));audit('a:'+v.a.u,'Hẹn giờ bảng giá mới','áp dụng lúc '+new Date(at+7*36e5).toISOString().slice(0,16).replace('T',' ')+(ch.length?' · đổi mục: '+ch.join(', ').slice(0,300):''));return [200,{ok:true,changed:ch,at}]}
    if(b.until!==undefined){const u=+b.until;if(!(u>now()+6e4&&u<now()+60*DAY))return [400,{err:'until'}];const bk=P((S.kvGet.get('excfgb')||{}).v);S.kvPut.run('excfgb',J({at:u,by:v.a.u,prev:bk?bk.prev:cur}))}else S.kvPut.run('excfgb','null'); // dùng tạm: tới giờ quay về bản đang dùng trước bảng giá tạm
    push();S.kvPut.run('excfg',J({cfg:c,t:now(),by:v.a.u}));audit('a:'+v.a.u,b.until!==undefined?'Lưu bảng giá tạm lên máy chủ':'Lưu bảng giá lên máy chủ',(ch.length?'Đổi mục: '+ch.join(', ').slice(0,400):'Không đổi mục nào')+(b.until!==undefined?' · quay về bảng giá cũ lúc '+new Date(+b.until+7*36e5).toISOString().slice(0,16).replace('T',' '):''));return [200,{ok:true,changed:ch,until:b.until!==undefined?+b.until:undefined}]}
  const hmSpent=(t,skip)=>{const d0=day0VN(t);let n=0;for(const w of S.hmDay.all(d0-2*DAY)){if(w.key===skip)continue;const x=recOf(w);if(x&&x.hmOff&&!x.cancel&&(x.hmT||x.t||0)>=d0)n+=x.hmOff-(x.hmTx||0)}return n};
  function hmCap(x,k){const cap=+((exGet().veNha||{}).ngayToiDa)||0;if(cap<=0)return x;const t=now(),used=hmSpent(t,k),dk='hmcap:'+vnDay(t);
    const warn=()=>{if(S.kvGet.get(dk))return;S.kvPut.run(dk,'1');audit('máy chủ','Hết mức giảm cuốc thuận đường hôm nay',`NVC đã chịu ${used+(x.hmOff||0)-(x.hmTx||0)} đ / mức ${cap} đ`);
      pushChu({title:'🏠 Hết mức giảm cuốc thuận đường hôm nay',body:`NVC đã chịu đủ ${cap.toLocaleString('vi-VN')} đ tiền giảm hôm nay. Cuốc sau không giảm nữa, mai tự chạy lại. Đổi mức ở Bảng giá › Tài xế nhận chuyến về nhà.`,url:'admin.html?tab=rep',tag:'hmcap'})};
    if(used<cap){if(used+x.hmOff-(x.hmTx||0)>=cap)warn();return x}
    const y={...x};y.total=(y.total||0)+y.hmOff;y.disc=Math.max(0,(y.disc||0)-y.hmOff);y.lines=(y.lines||[]).filter(l=>!(Array.isArray(l)&&/thuận đường/.test(l[0])&&l[1]===-x.hmOff));
    for(const f of ['hmOff','hmTx','hmWal','hmT'])delete y[f];y.hmCap=1;warn();return y}
  function sync(b){
    if(!b||!Array.isArray(b.changes))return [400,{error:'bad request'}];
    const {v,bad}=viewer(b.toks),who=v.a?'a:'+v.a.u:v.d?'d:'+v.d:v.c?'c:'+v.c:'khách vãng lai';if(b.v&&(v.a||v.d||v.c))appV(b.v);
    const ok=[],conflicts=[],rejected=[],mine=new Set(),fresh=[],rel=[],cev=[],reinv=[];let mt=false,tt=false,lk=false,bz='',bulkN=0;const TT=v.c&&!v.a?NH.cho(v.c):tatAll(),no=v.c&&!v.a?b.changes.slice(0,3000).filter(c=>c&&c.tbl==='orders'&&c.rec&&!c.base&&c.key!=null&&(maintOn()||tatHit(c.rec,TT))&&!row('orders',String(c.key))).map(c=>String(c.key)):[];
    const mok=b.media&&(v.a||v.d||v.c)?mediaIn(b.media,who):[],mfull=!!mok.full;
    db.exec('BEGIN');
    try{for(const c of b.changes.slice(0,3000)){
      if(!c||!TBL.includes(c.tbl)||c.key==null)continue;const t=c.tbl,k=String(c.key);if(!k||k.length>100)continue;
      const w=row(t,k),cur=recOf(w);
      const back=()=>{const r=w?vis(v,t,k,cur,w):undefined;rejected.push({tbl:t,key:k,rec:r===undefined?null:r,sv:w?w.sv:0})};
      if(w&&w.sv!==(+c.base||0)){const r=vis(v,t,k,cur,w);if(r===undefined)back();else conflicts.push({tbl:t,key:k,rec:r,sv:w.sv});continue}
      if(!w&&c.base&&c.rec==null){ok.push({tbl:t,key:k,sv:0});continue}
      const nr=c.rec==null?null:c.rec;
      if(nr&&(typeof nr!=='object'||Array.isArray(nr)||String(nr[KF[t]])!==k)){back();continue}
      if(!nr&&!w){ok.push({tbl:t,key:k,sv:0});continue}
      if(t==='orders'&&!w&&nr&&v.c&&!v.a){if(maintOn()){back();mt=true;continue}if(tatHit(nr,TT)){back();tt=true;continue}}
      if(t==='users'&&no.length&&v.c&&!v.a&&nr&&!no.every(id=>!J(nr).includes(id)||J(cur).includes(id))){back();continue} // đơn vừa bị từ chối: không trừ ví, không dùng mã của đơn đó
      if(t==='orders'&&nr&&v.c&&!v.a&&nr.uid===v.c){const e=!w?DN.check(nr,v.c):cur&&((nr.biz||'')!==(cur.biz||'')||(nr.pay!==cur.pay&&nr.pay==='Công nợ doanh nghiệp'))?'no':'';if(e){back();bz=e;audit(who,'Không cho ghi công nợ',k+' · '+e);continue}}
      const g=canWrite(v,t,k,nr,cur);
      if(!g){back();audit(who,'Không cho sửa',t+' '+k);continue}
      if(t==='orders'&&lockHit(cur,g.rec,!!v.a)){back();lk=true;audit(who,'Không cho sửa đơn trong tháng đã khoá sổ',k);continue}
      if(v.a&&w&&(!nr||t!=='orders'))bulkN++;
      if(t==='drivers'&&v.a&&!nr&&cur&&cur.pend&&cur.ph)S.kvPut.run('regno:'+cur.ph,J({t:now()})); // từ chối hồ sơ đăng ký: người đăng ký tra được kết quả
      if(t==='orders'&&cur&&g.rec&&g.rec.uid&&v.c!==g.rec.uid)cev.push([cur,g.rec]); // khách không tự báo mình
      if(t==='orders'&&isOpen(g.rec)){const x=g.rec,tn=now();
        if(!isOpen(cur)||(held(x,tn)&&x.want!==cur.want))fresh.push(x); // đơn mới đang chờ nhận (hoặc khách chọn lại tài xế): báo sau khi lưu xong
        else if(held(cur,tn)&&!held(x,tn)&&!S.kvGet.get(relKey(cur)))rel.push(cur.want===x.want?x:{...x,want:cur.want}) } // tài xế được chọn bấm không nhận: mở cho người khác
      if(t==='orders'&&g.rec&&g.rec.hmOff&&!(cur&&cur.hmOff))g.rec=hmCap(g.rec,k);
      if(t==='drivers'&&v.d===k&&g.rec&&cur){const L=(g.rec.idleLog||[]).slice(-1)[0],C0=(cur.idleLog||[]).slice(-1)[0];if(L&&C0&&L.t===C0.t&&L.inv==='auto'&&L.ans==='no'&&C0.ans!=='no'&&now()-L.t<18e5&&Array.isArray(L.p))reinv.push({p:L.p,a:String(L.a||''),n:L.n,ex:k})} // vừa từ chối lời mời tự động
      const nj=J(nr),sv=store(t,k,g.rec,who,w),fixed=J(g.rec)!==nj;
      const q0=fixed?vis(v,t,k,g.rec,w):0;ok.push(fixed?{tbl:t,key:k,sv,rec:q0===undefined?g.rec:q0}:{tbl:t,key:k,sv});mine.add(t+'\t'+k);for(const h of TI.hit)mine.delete('users\t'+h);TI.hit.clear()}
      db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
    if(bulkN)try{bulk(v.a,bulkN)}catch(e){}
    if(fresh.length)try{pushNew(fresh)}catch(e){say('[PUSH] '+(e&&e.message||e))}
    if(rel.length)try{pushNew(rel,true)}catch(e){say('[PUSH] '+(e&&e.message||e))}
    for(const x of reinv)try{invSweep(now(),true,x)}catch(e){say('[MỜI LẠI] '+(e&&e.message||e))}
    if(cev.length)try{pushCust(cev)}catch(e){say('[PUSH] '+(e&&e.message||e))}
    // Mỗi lần quét 5.000 bản ghi. Khách, tài xế chỉ thấy phần nhỏ: quét tiếp (tối đa 20 lượt) tới khi đủ 5.000 bản ghi được xem, đỡ gọi đi gọi lại
    // recent=N (quản trị): bỏ đơn đã N ngày không ai sửa, tải sau bằng /api/old khi cần. Đơn cũ mà có người sửa thì vẫn gửi như thường
    const rcut=v.a&&+b.recent>0?now()-Math.min(3650,+b.recent)*DAY:0;
    let cur=Math.max(0,+b.since||0),L,more,cursor;const LIM=5000,changes=[];
    const kh=v.c&&!v.a&&!v.d; // chỉ là khách: đơn, khách, khiếu nại không nhắc tới số của khách thì chắc chắn không được xem, lọc ngay trong SQL (vis() vẫn quyết định phần còn lại)
    for(let i=0;i<(v.a&&!rcut?1:20);i++){L=kh?S.sinceC.all(cur,v.c,v.c,v.c,LIM):S.since.all(cur,LIM);for(const w of L){if(mine.has(w.tbl+'\t'+w.key))continue;if(rcut&&w.tbl==='orders'&&w.t<rcut)continue;const r=vis(v,w.tbl,w.key,recOf(w),w);if(r!==undefined)changes.push({tbl:w.tbl,key:w.key,rec:r,sv:w.sv})}
      more=L.length===LIM;cursor=more?L[L.length-1].sv:seq;cur=cursor;if(!more||changes.length>=LIM)break}
    if(v.d){LAST.set(v.d,now());if(b.vis)ON.vis(v.d)}
    return [200,{ok,conflicts,rejected,changes,cursor,more,bad,mok,cfgT:(cfgGet()||{}).t||0, // app thấy mốc này đổi thì tải bảng giá mới
      ...(mfull?{mfull}:{}),...(mt?{maint:true}:{}),...(tt?{tat:TT}:{}),...(lk?{lk:true}:{}),...(bz?{bz}:{})}]}

  // ---- Đăng nhập bằng mã OTP (khách, tài xế) hoặc tên + mật khẩu (quản trị)
  function otpSend(b,ip){
    const ph=normPh(b&&b.ph),role=b&&b.role;
    if(role!=='c'&&role!=='d'&&role!=='r'&&role!=='q')return [400,{err:'role'}];
    if(!validPh(ph))return [400,{err:'ph'}];
    if(role==='d'){const d=driverByPh(ph);if(!d)return [404,{err:'not-driver'}];if(d.pend)return [403,{err:'pending'}];if(d.lock)return [403,{err:'locked'}]}
    else if(role==='r'){if(driverByPh(ph))return [409,{err:'exists'}]} // đăng ký làm tài xế: số chưa có trong danh sách tài xế
    else if(role==='c'){const u=recOf(row('users',ph));if(u&&u.lock)return [403,{err:'locked'}]}
    {const m=phLock(ph);if(m)return [429,{err:'phlock',min:m}]}
    const o0=S.otpGet.get(ph,role),t=now();
    if(o0&&t-o0.sent<30000)return [429,{err:'wait',wait:Math.ceil((30000-(t-o0.sent))/1000)}];
    const w=limit('ph:'+ph,6,36e5)||limit('ip:'+ip,40,36e5);if(w){if(!RL.get('w:'+ph)){RL.set('w:'+ph,[t]);audit(ip,'Xin mã quá nhiều lần',ph)}return [429,{err:'wait',wait:w}]}
    const ttl=OTP==='show'?5:15,code=otp6();S.otpPut.run(ph,role,sha(ph+':'+role+':'+code),t+ttl*60000,0,t); // quản trị đọc mã thủ công: cho 15 phút
    const who=role==='d'?'tài xế':role==='r'?'đăng ký tài xế':role==='q'?'quán ăn':'khách';say(`[OTP] ${who} ${ph}: ${code}`);
    // Có SMS thì gửi thẳng cho người đăng nhập. Gửi lỗi, hoặc xin lại mã trong 15 phút (chưa nhận được tin) thì nhân viên đọc mã như trước
    const sm=OTP!=='show'&&SMS.ready('otp'),lai=!!(o0&&t-o0.sent<9e5),desk=()=>{for(const [k,x] of DESK)if(x.exp<t)DESK.delete(k);DESK.set(ph+':'+role,{ph,role,code,t,exp:t+ttl*60000});
      try{pushAdm({title:`🔑 Mã đăng nhập ${who} ${ph}`,body:`Mã ${code} · hết hạn sau ${ttl} phút. Nhắn Zalo hoặc gọi đọc mã cho người này.`,url:'admin.html?tab=dash',tag:'otp'+ph})}catch(e){}};
    if(sm)SMS.otp(ph,code).then(k=>{if((!k||lai)&&S.otpGet.get(ph,role))desk()}).catch(desk);else if(OTP!=='show')desk();
    return [200,{ok:true,exp:ttl*60,...(sm?{sms:1}:{}),...(OTP==='show'?{demo:code}:{})}]}
  // Người đăng ký xem hồ sơ của mình: chờ duyệt / đã duyệt / chưa được duyệt (không trả thông tin cá nhân)
  function regSt(b,ip){const ph=normPh(b&&b.ph);if(!validPh(ph))return [400,{err:'ph'}];const w=limit('rs:'+ip,30,36e5);if(w)return [429,{err:'wait',wait:w}];
    const d=driverByPh(ph);if(d)return [200,{st:d.pend?'cho':d.lock?'khoa':'ok'}];
    const x=P((S.kvGet.get('regno:'+ph)||{}).v);return [200,{st:x?'no':'none'}]}
  // Quản trị xem mã còn hạn (mới nhất trước)
  function otpDesk(b){const {v}=viewer(b&&b.toks);if(!v.a)return [401,{err:'login'}];const t=now(),L=[];
    for(const [k,x] of DESK){if(x.exp<t||!S.otpGet.get(x.ph,x.role)){DESK.delete(k);continue}L.push(x)}
    return [200,{list:L.sort((a,b)=>b.t-a.t)}]}
  // Số điện thoại bị dò mã: sai mã 10 lần trong 1 giờ (cộng mọi lần xin mã) thì khoá số 1 giờ, ghi nhật ký, báo quản trị
  const BAD=new Map(),phLock=ph=>{const x=P((S.kvGet.get('phlock:'+ph)||{}).v);return x&&x.until>now()?Math.ceil((x.until-now())/60000):0};
  function badCode(ph,role,ip){const t=now(),a=(BAD.get(ph)||[]).filter(x=>t-x<36e5);a.push(t);BAD.set(ph,a);
    if(a.length<10)return;BAD.delete(ph);S.kvPut.run('phlock:'+ph,J({until:t+36e5,ip}));S.otpDel.run(ph,role);
    audit(ip,'Khoá số 1 giờ vì nhập sai mã nhiều lần',ph);try{pushAdm({title:'🚨 Khoá số '+ph+' 1 giờ',body:'Nhập sai mã đăng nhập 10 lần trong 1 giờ. Có thể có người đang dò mã để chiếm tài khoản.',url:'admin.html?tab=log',tag:'lk'+ph})}catch(e){}}
  function login(b,ip){
    if(b&&b.role==='a'){const u=String(b.u||'').trim().toLowerCase(),lk=locked('a:'+u)||locked('aip:'+ip);
      if(lk)return [429,{err:'locked',min:lk}];
      const a=S.aGet.get(u);
      if(!a||!same(pwHash(b.pw||'',a.salt),a.h)){const h1=failed('a:'+u),h2=failed('aip:'+ip);audit(ip,'Quản trị đăng nhập sai',u);
        if(h1||h2){audit(ip,`Tạm khoá đăng nhập quản trị ${LOCK_MIN} phút (sai mật khẩu 5 lần)`,u);say(`[KHOÁ] quản trị ${u} từ ${ip}`);pushChu({title:'🚨 Có người đoán mật khẩu quản trị',body:`Sai mật khẩu 5 lần cho tài khoản "${u.slice(0,40)}" từ IP ${ip}. Đã tạm khoá ${LOCK_MIN} phút. Không phải bạn thì đổi mật khẩu: nvc quan-tri ${a?u:'<tên>'}`,url:'admin.html?tab=log',tag:'alock'})}
        return [401,{err:'pw'}]}
      if(a.off)return [403,{err:'off'}];
      if(!ipOk(a,ip))return ipBlock(u,ip);
      let bkLeft=-1;if(a.totp){if(!b.totp)return [401,{err:'totp'}];if(!/^\d{6}$/.test(String(b.totp).replace(/\s/g,''))&&(bkLeft=bkUse(u,b.totp))>=0){audit('a:'+u,'Dùng mã dự phòng 2 lớp',`${ip} · còn ${bkLeft} mã`);pushChu({title:'🔑 Dùng mã dự phòng 2 lớp',body:`Tài khoản "${u}" vừa đăng nhập bằng mã dự phòng từ IP ${ip}, còn ${bkLeft} mã.${bkLeft<=2?' Sắp hết: tạo bộ mã mới ở tab Bảo mật.':''}`,url:'admin.html?tab=sec',tag:'atotpbk'+u})}else if(!totpOk(u,a.totp,b.totp)){const h=failed('a:'+u);audit(ip,'Quản trị nhập sai mã 2 lớp',u);if(h)pushChu({title:'🚨 Sai mã 2 lớp nhiều lần',body:`Tài khoản "${u}" đúng mật khẩu nhưng sai mã 2 lớp 5 lần từ IP ${ip}. Mật khẩu có thể đã lộ: đổi bằng nvc quan-tri ${u}`,url:'admin.html?tab=log',tag:'atotp'});return [401,{err:'totpbad'}]}}
      fails.delete('a:'+u);audit('a:'+u,'Quản trị đăng nhập',ip+(b.dev?' · '+String(b.dev).slice(0,60):'')+(a.totp?' · có mã 2 lớp':''));newDev(u,ip,b.dev);
      const tok=sessNew('a',u,{ip,dev:b.dev}),need=!a.totp&&acfgGet().totpReq&&a.role!=='chu';if(need)S.sLim.run(1,sha(tok));
      return [200,{tok,role:'a',id:u,ar:a.role,...(need?{totpSetup:true}:{}),...(bkLeft>=0?{bk:bkLeft}:{})}]}
    const ph=normPh(b&&b.ph),role=b&&b.role,code=String((b&&b.code)||'').replace(/\D/g,'');
    if(role!=='c'&&role!=='d'&&role!=='q')return [400,{err:'role'}];
    {const m=phLock(ph);if(m)return [429,{err:'phlock',min:m}]}
    const o=S.otpGet.get(ph,role);
    if(!o||now()>o.exp)return [400,{err:'exp'}];
    if(o.tries>=5)return [400,{err:'tries'}];
    if(!same(sha(ph+':'+role+':'+code),o.h)){S.otpTry.run(ph,role);badCode(ph,role,ip);return [400,{err:'code',left:Math.max(0,4-o.tries)}]}
    S.otpDel.run(ph,role);
    let id=ph;if(role==='d'){const d=driverByPh(ph);if(!d)return [404,{err:'not-driver'}];if(d.lock)return [403,{err:'locked'}];id=d.id}
    audit(role+':'+id,'Đăng nhập',ip);
    if(role==='q')return [200,{tok:sessNew(role,id,{dev:b.dev}),role,id,own:[]}]; // số chưa có quán thì trang quán mở mẫu đăng ký
    const w=row(role==='d'?'drivers':'users',id),own=w&&w.rec!=null?[{tbl:w.tbl,key:w.key,rec:P(w.rec),sv:w.sv}]:[];
    newDevU(role,id,b);return [200,{tok:sessNew(role,id,{dev:b.dev}),role,id,own}]}
  // Đăng ký làm tài xế: xác nhận số bằng mã OTP, lưu hồ sơ chờ quản trị duyệt (chưa đăng nhập, chưa nhận đơn được)
  const VEHN={bike:'Xe máy',van:'Xe van',t1:'Xe tải 1 tấn',t2:'Xe tải 2 tấn',c4:'Ô tô 4 chỗ',c5:'Ô tô 5 chỗ',c7:'Ô tô 7 chỗ',c16:'Xe 16 chỗ',c29:'Xe 29 chỗ',tow:'Xe cứu hộ'},VEHS=Object.keys(VEHN); // giống VC.VEHN (trừ xm)
  function apply(b,ip){if(tatAll().reg)return [403,{err:'off'}];const ph=normPh(b&&b.ph),code=String((b&&b.code)||'').replace(/\D/g,''),str=(x,n)=>String(x==null?'':x).replace(/[<>]/g,'').trim().slice(0,n);
    const n=str(b&&b.n,60),veh=String(b&&b.veh||''),plate=str(b&&b.plate,20),area=str(b&&b.area,80),yr=Math.floor(+(b&&b.yr)||0),Y=new Date(now()).getFullYear(),
      thue=b&&b.thue&&typeof b.thue==='object'?+b.thue.th:0,tkn=THUE.sach(b&&b.tkn); // thuê xe NVC68: chưa có biển số, NVC ghi lúc ký hợp đồng
    if(!validPh(ph))return [400,{err:'ph'}];
    if(n.length<2||(!plate&&!thue)||(thue&&(!THUE.KY.includes(thue)||!tkn))||!VEHS.includes(veh)||(yr&&(yr<1970||yr>Y)))return [400,{err:'form'}];
    // Ảnh hồ sơ: chân dung kiểu ảnh thẻ, CCCD 2 mặt, bằng lái, cà vẹt; ảnh JPEG/PNG đã thu nhỏ trên máy (mỗi ảnh dưới 1,5 MB)
    const pin=(b&&b.pics)||{},pics={};
    for(const k of ['av','cf','cb','bl',...(thue?[]:['dk'])]){const u=pin[k];if(typeof u!=='string'||u.length>1.5e6||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(u))return [400,{err:'pics'}];pics[k]=u}
    const o=S.otpGet.get(ph,'r');
    if(!o||now()>o.exp)return [400,{err:'exp'}];
    if(o.tries>=5)return [400,{err:'tries'}];
    if(!same(sha(ph+':r:'+code),o.h)){S.otpTry.run(ph,'r');badCode(ph,'r',ip);return [400,{err:'code',left:Math.max(0,4-o.tries)}]}
    S.otpDel.run(ph,'r');
    const D=S.tbl.all('drivers').map(r=>P(r.rec)).filter(Boolean);
    if(D.some(d=>d.ph===ph))return [409,{err:'exists'}];
    const gm=/^TX(\d{1,6})$/.exec(String(b.gt||'').toUpperCase()),gt=gm&&D.some(d=>d.id==='D'+gm[1]&&!d.pend)?'D'+gm[1]:'';
    const id='D'+(Math.max(0,...D.map(d=>+String(d.id).slice(1)||0))+1);
    store('drivers',id,{id,n,ph,plate:thue?'':plate,veh,on:false,lock:true,pend:true,reg:{t:now(),...(area?{area}:{}),...(gt?{ref:gt}:{})},regPic:pics,own:{loai:thue?'cty':'canhan'},...(thue?{thue:{hd:[],th:thue}}:{}),...(tkn?{tkn}:{}),...(yr?{yr}:{})},'r:'+ph,null);
    audit('r:'+ph,'Đăng ký làm tài xế',`${n} · ${veh} · ${thue?'thuê xe NVC68 '+thue+' tháng':plate} · ${ip}`);say(`[ĐĂNG KÝ] tài xế mới ${n} ${ph} (${id}) chờ duyệt`);
    try{pushAdm({title:'🆕 Tài xế mới đăng ký',body:`${n} · ${VEHN[veh]||veh} · ${thue?'thuê xe NVC68 '+thue+' tháng':plate}. Xem ảnh giấy tờ và duyệt hồ sơ.`,url:'admin.html?tab=drv',tag:'reg'+id})}catch(e){say('[PUSH] '+(e&&e.message||e))}
    return [200,{ok:true,id}]}
  const pOff=h=>{S.pDelS.run(h);S.pshDel.run(h)};
  function logout(b){if(b&&b.tok){const h=sha(b.tok);S.sDel.run(h);pOff(h)}return [200,{ok:true}]}
  // Khách, tài xế xem các máy đang đăng nhập tài khoản của mình và đăng xuất từng máy. Máy bị đăng xuất cũng thôi nhận thông báo.
  function msess(b){const {v}=viewer(b&&b.toks),role=b&&b.role==='d'?'d':'c',u=v[role];if(!u)return [401,{err:'login'}];const me=sha(b.toks[role]),L=S.sOf.all(role,u,now());
    if(b.del){const x=String(b.del);let n=0;for(const r of L)if(r.h!==me&&(x==='all'||r.h.slice(0,16)===x)){S.sDel.run(r.h);pOff(r.h);n++}
      if(n)audit(role+':'+u,'Tự đăng xuất máy khác',n+' máy');return [200,{ok:true,n}]}
    return [200,{list:L.map(r=>({id:r.h.slice(0,16),t:r.t,seen:r.seen,dev:r.dev||'',me:r.h===me}))}]}
  // Khách, tài xế đăng nhập từ máy chưa từng dùng: báo các máy cũ (lần đầu của tài khoản thì chỉ ghi nhớ). b.did = mã ngẫu nhiên của máy
  function newDevU(role,uid,b){const id=sha(String(b&&b.did||'').slice(0,80)).slice(0,16);if(!b||!b.did)return false;const k='udev:'+role+':'+uid,L=P((S.kvGet.get(k)||{}).v)||[];if(L.includes(id))return false;
    S.kvPut.run(k,J([id,...L].slice(0,20)));GL.dev(role,uid,id);if(!L.length)return false;const nm=String(b.dev||'').replace(/[<>]/g,'').slice(0,60)||'máy khác';audit(role+':'+uid,'Tài khoản đăng nhập trên máy mới',nm);
    if(o.push!==false)pushTo(role==='d'?uid:'c:'+uid,{title:'🔔 Tài khoản vừa đăng nhập trên máy mới',body:`Máy: ${nm}. Nếu không phải bạn, mở app và đăng xuất máy đó.`,url:role==='d'?'driver.html?go=me':'index.html',tag:'udev',icon:role==='d'?'icon-d-192.png':'icon-192.png'});return true}
  // ---- Đăng nhập bằng vân tay / Face ID (passkey) cho tài xế. Thử thách dùng một lần, hết hạn sau 5 phút.
  const CH=new Map(),site=(()=>{try{return new URL(o.site||'https://nvc68.com').origin}catch(e){return ''}})(),ORI=new Set([site,...String(o.origins||'').split(',').map(x=>x.trim()).filter(Boolean)]);
  const okOrigin=(org,host)=>ORI.has(org)||host==='localhost'; // localhost: chỉ để chạy thử trên máy (trình duyệt không cho trang khác dùng khoá của tên miền thật)
  const chNew=x=>{const t=now();for(const [k,y] of CH)if(y.exp<t)CH.delete(k);const ch=PK.b64u(crypto.randomBytes(32));CH.set(ch,{...x,exp:t+5*60000});return ch};
  const chTake=(ch,kind)=>{const x=CH.get(String(ch||''));if(!x||x.kind!==kind||x.exp<now())return null;CH.delete(ch);return x};
  function pk(p,b,ip){const {v}=viewer(b&&b.toks);
    if(p==='pkregopt'||p==='pkreg'||p==='pklist'||p==='pkdel'){if(!v.d)return [401,{err:'login'}];const d=recOf(row('drivers',v.d))||{},L=S.pkOf.all(v.d);
      if(p==='pklist')return [200,{n:L.length,list:L.map(r=>({nm:r.nm,t:r.t}))}];
      if(p==='pkdel'){for(const r of L)S.pkDel.run(r.id);audit('d:'+v.d,'Tắt đăng nhập vân tay','');return [200,{ok:true}]}
      if(p==='pkregopt')return [200,{ch:chNew({kind:'reg',did:v.d}),uid:PK.b64u(Buffer.from(v.d)),ph:d.ph||'',n:d.n||'',ex:L.map(r=>r.id)}];
      const c=chTake(b.ch,'reg');if(!c||c.did!==v.d)return [400,{err:'pkch'}];
      let k;try{k=PK.regVerify({cdj:b.cdj,att:b.att,ch:b.ch,okOrigin})}catch(e){return [400,{err:'pk',why:e.message}]}
      if(S.pkGet.get(k.id))return [409,{err:'pkdup'}];
      for(const r of L.slice(4))S.pkDel.run(r.id); // mỗi tài xế tối đa 5 máy
      S.pkPut.run(k.id,v.d,J(k.jwk),k.alg,k.cnt||0,now(),String(b.nm||'').replace(/[<>]/g,'').slice(0,60));audit('d:'+v.d,'Bật đăng nhập vân tay',String(b.nm||'').slice(0,60));return [200,{ok:true}]}
    if(p==='pkopt'){const ph=normPh(b&&b.ph);if(!validPh(ph))return [400,{err:'ph'}];const w=limit('pk:'+ip,30,36e5);if(w)return [429,{err:'wait',wait:w}];
      {const m=phLock(ph);if(m)return [429,{err:'phlock',min:m}]}
      const d=driverByPh(ph),L=d?S.pkOf.all(d.id):[];if(!L.length)return [404,{err:'nopk'}];
      return [200,{ch:chNew({kind:'get',did:d.id}),ids:L.map(r=>r.id)}]}
    if(p==='pklogin'){const c=chTake(b&&b.ch,'get');if(!c)return [400,{err:'pkch'}];const r=S.pkGet.get(String(b.id||''));
      if(!r||r.did!==c.did)return [400,{err:'pk'}];
      let cnt;try{cnt=PK.getVerify({cdj:b.cdj,ad:b.ad,sig:b.sig,ch:b.ch,okOrigin,jwk:P(r.jwk),alg:r.alg,cnt:r.cnt})}catch(e){audit(ip,'Đăng nhập vân tay sai',c.did+' '+e.message);return [400,{err:'pk'}]}
      S.pkCnt.run(cnt,r.id);const d=recOf(row('drivers',c.did));if(!d)return [404,{err:'not-driver'}];if(d.pend)return [403,{err:'pending'}];if(d.lock)return [403,{err:'locked'}];
      audit('d:'+d.id,'Đăng nhập bằng vân tay',ip);const w=row('drivers',d.id);
      newDevU('d',d.id,b);return [200,{tok:sessNew('d',d.id,{dev:b.dev}),role:'d',id:d.id,own:w&&w.rec!=null?[{tbl:w.tbl,key:w.key,rec:P(w.rec),sv:w.sv}]:[]}]}
    // Quản trị: vân tay / Face ID (khoá lưu trong bảng pk với did 'a:<tên>')
    if(p==='apkregopt'||p==='apkreg'||p==='apklist'||p==='apkdel'){if(!v.a)return [401,{err:'login'}];const did='a:'+v.a.u,L=S.pkOf.all(did);
      if(p==='apklist')return [200,{n:L.length,list:L.map(r=>({nm:r.nm,t:r.t}))}];
      if(p==='apkdel'){for(const r of L)S.pkDel.run(r.id);audit(did,'Tắt đăng nhập vân tay quản trị','');return [200,{ok:true}]}
      if(p==='apkregopt')return [200,{ch:chNew({kind:'areg',did}),uid:PK.b64u(Buffer.from(did)),u:v.a.u,ex:L.map(r=>r.id)}];
      const c=chTake(b.ch,'areg');if(!c||c.did!==did)return [400,{err:'pkch'}];
      let k;try{k=PK.regVerify({cdj:b.cdj,att:b.att,ch:b.ch,okOrigin})}catch(e){return [400,{err:'pk',why:e.message}]}
      if(S.pkGet.get(k.id))return [409,{err:'pkdup'}];for(const r of L.slice(4))S.pkDel.run(r.id);
      S.pkPut.run(k.id,did,J(k.jwk),k.alg,k.cnt||0,now(),String(b.nm||'').replace(/[<>]/g,'').slice(0,60));audit(did,'Bật đăng nhập vân tay quản trị',String(b.nm||'').slice(0,60));
      pushChu({title:'🔐 Thêm vân tay đăng nhập quản trị',body:`Tài khoản ${v.a.u} vừa bật vân tay trên ${String(b.nm||'một máy').slice(0,40)}. Không phải bạn thì tắt ở Bảo mật › Thiết bị.`,url:'admin.html?tab=sec',tag:'apk'});return [200,{ok:true}]}
    if(p==='apkopt'){const u=String(b&&b.u||'').trim().toLowerCase(),w=limit('apk:'+ip,30,36e5);if(w)return [429,{err:'wait',wait:w}];
      const lk=locked('a:'+u)||locked('aip:'+ip);if(lk)return [429,{err:'locked',min:lk}];
      const a=S.aGet.get(u),L=a&&!a.off?S.pkOf.all('a:'+u):[];if(!L.length)return [404,{err:'nopk'}];
      return [200,{ch:chNew({kind:'aget',did:'a:'+u}),ids:L.map(r=>r.id)}]}
    if(p==='apklogin'){const c=chTake(b&&b.ch,'aget');if(!c)return [400,{err:'pkch'}];const r=S.pkGet.get(String(b.id||''));
      if(!r||r.did!==c.did)return [400,{err:'pk'}];const u=c.did.slice(2);
      let cnt;try{cnt=PK.getVerify({cdj:b.cdj,ad:b.ad,sig:b.sig,ch:b.ch,okOrigin,jwk:P(r.jwk),alg:r.alg,cnt:r.cnt})}catch(e){audit(ip,'Đăng nhập vân tay quản trị sai',u+' '+e.message);failed('a:'+u);return [400,{err:'pk'}]}
      S.pkCnt.run(cnt,r.id);const a=S.aGet.get(u);if(!a)return [404,{err:'pw'}];if(a.off)return [403,{err:'off'}];if(!ipOk(a,ip))return ipBlock(u,ip);
      fails.delete('a:'+u);audit('a:'+u,'Quản trị đăng nhập bằng vân tay',ip);newDev(u,ip,b.dev||r.nm);return [200,{tok:sessNew('a',u,{ip,dev:b.dev||r.nm}),role:'a',id:u,ar:a.role}]}
    return [404,{err:'path'}]}
  // Thiết bị đang đăng nhập trang quản lý. Chủ thấy mọi tài khoản; nhân viên thấy của mình. Đăng xuất từng máy hoặc tất cả trừ máy này.
  function asess(b){const {v}=viewer(b&&b.toks);if(!v.a)return [401,{err:'login'}];const me=b.toks&&b.toks.a?sha(b.toks.a):'',chu=v.a.role==='chu';
    const L=S.sAdm.all(now()).filter(r=>chu||r.uid===v.a.u);
    if(b.del){const x=String(b.del);let n=0;for(const r of L){if(r.h===me)continue;if(x==='all'?(r.uid===v.a.u||chu):r.h.slice(0,16)===x){S.sDel.run(r.h);pOff(r.h);n++}}
      audit('a:'+v.a.u,x==='all'?'Đăng xuất mọi máy khác':'Đăng xuất một máy',n+' máy');return [200,{ok:true,n}]}
    return [200,{list:L.map(r=>({id:r.h.slice(0,16),u:r.uid,t:r.t,seen:r.seen,ip:r.ip||'',dev:r.dev||'',me:r.h===me}))}]}
  // Đăng xuất tài xế từ xa (mất điện thoại, nghỉ việc…): xoá mọi phiên đăng nhập và mọi vân tay/Face ID của tài xế đó.
  // Tài xế phải đăng nhập lại bằng mã SMS gửi tới số đã đăng ký. Chỉ chủ và điều phối làm được.
  function dout(b){const {v}=viewer(b&&b.toks);if(!v.a)return [401,{err:'login'}];if(v.a.role!=='chu'&&v.a.role!=='dp')return [403,{err:'role'}];
    const id=String(b.id||'').slice(0,40),d=recOf(row('drivers',id));if(!d)return [404,{err:'not-driver'}];
    const n=S.sDelD.run(id).changes,k=S.pkOf.all(id).length;S.pkDelD.run(id);
    audit('a:'+v.a.u,'Đăng xuất tài xế từ xa',`${d.n||''} (${id}) · ${n} phiên, ${k} vân tay`);return [200,{ok:true,n,pk:k}]}
  // Chế độ bảo trì: khách tạm không đặt đơn mới, chuyến đang chạy vẫn tiếp tục
  // Công tắc tắt nhanh từng tính năng (chủ bật, tắt ở tab Bảo mật): kv 'tat' = {khoá: lúc tắt}. App nhận qua /api/health, máy chủ từ chối đơn mới thuộc tính năng đang tắt
  const TAT={goods:'Giao hàng',ride:'Đặt xe đi lại, dài ngày',tow:'Cứu hộ ô tô',later:'Đặt hẹn giờ',pick:'Chọn tài xế',promo:'Mã giảm giá',bulk:'Đặt đơn hàng loạt',reg:'Đăng ký làm tài xế'};
  const tatAll=()=>{const x=P((S.kvGet.get('tat')||{}).v);return x&&typeof x==='object'?x:{}};
  const tatHit=(x,T)=>(T[x.tow?'tow':x.kind==='ride'?'ride':'goods']?1:0)||(T.later&&x.at&&!x.recur?1:0)||(T.pick&&x.want?1:0)||(T.promo&&x.promo?1:0)||(T.bulk&&x.bulk?1:0);
  function tat(b){const {v}=viewer(b&&b.toks);if(v.c&&!v.a)return [200,{ok:true,off:NH.cho(v.c)}];if(!v.a)return [401,{err:'login'}];if(b.op==='nhom'||b.op==='thu')return NH.dat(b,v);const T=tatAll();
    if(b.k!=null){if(v.a.role!=='chu')return [403,{err:'chu'}];if(!TAT[b.k])return [400,{err:'bad'}];const was=!!T[b.k];if(b.off)T[b.k]=T[b.k]||now();else delete T[b.k];S.kvPut.run('tat',J(T));
      if(was!==!!b.off)audit('a:'+v.a.u,b.off?'Tắt tính năng':'Bật lại tính năng',TAT[b.k])}
    return [200,{ok:true,off:T,names:TAT,nh:v.a.role==='chu'?NH.get():null}]}
  const chuP=d=>{pushChu(d);if(o.onPush)o.onPush('chu',d)},toP=(w,d)=>{if(o.push!==false)pushTo(w,d);if(o.onPush)o.onPush(w,d)},DV=require('./nvc-dv.js')({S,P,J,now,viewer,chu:chuP,bat:()=>{const c=k=>P((S.kvGet.get(k)||{}).v)||{};return {sms:!!c('smsc').on,ck:!!c('ckc').on,tt:!!c('tt').on}}});
  const NH=require('./nvc-nh.js')({xs:()=>XS,S,P,J,now,audit,viewer,normPh,TAT,tatAll,pushChu:chuP});
  // Ghi chú nội bộ, giao khiếu nại, câu trả lời mẫu: kv 'noibo', chỉ tài khoản quản trị đọc được, không đi qua đồng bộ
  const nbAll=()=>({n:{},g:{},m:[],...(P((S.kvGet.get('noibo')||{}).v)||{})}),nbPut=x=>S.kvPut.run('noibo',J(x)),nbStaff=()=>S.aAll.all().filter(a=>!a.off).map(a=>a.u);
  function nbDrop(k){const x=nbAll();if(!x.n[k]&&!x.g[k])return;delete x.n[k];delete x.g[k];nbPut(x)}
  function noibo(b){const {v}=viewer(b&&b.toks);if(!v.a)return [401,{err:'login'}];const x=nbAll(),t=now(),u=v.a.u,k=String(b.k||''),s=String(b.x||'').trim().slice(0,500),id=crypto.randomBytes(5).toString('hex'),mine=e=>v.a.role==='chu'||e.by===u;
    if(b.op){if(['add','del','giao'].includes(b.op)&&!/^[oudt]:[\w.-]{1,40}$/.test(k))return [400,{err:'bad'}];
      if(b.op==='add'){if(!s)return [400,{err:'bad'}];x.n[k]=[...(x.n[k]||[]),{id,t,by:u,x:s}].slice(-30)}
      else if(b.op==='del'){const e=(x.n[k]||[]).find(e=>e.id===b.id);if(e&&!mine(e))return [403,{err:'chu'}];x.n[k]=(x.n[k]||[]).filter(e=>e.id!==b.id);if(!x.n[k].length)delete x.n[k];if(e)audit('a:'+u,'Xoá ghi chú nội bộ',k)}
      else if(b.op==='giao'){if(k[0]!=='t')return [400,{err:'bad'}];if(!b.u)delete x.g[k];else{if(!nbStaff().includes(b.u))return [400,{err:'bad'}];x.g[k]={u:b.u,due:t+Math.max(1,Math.min(30,+b.ngay||1))*DAY,by:u,t};
          if(o.push!==false&&b.u!==u)pushTo('a:'+b.u,{title:'📋 Bạn được giao một khiếu nại',body:`${k.slice(2)}, hạn ${Math.max(1,Math.min(30,+b.ngay||1))} ngày.`,url:'admin.html?tab=tk',tag:'gk'+k,icon:'icon-192.png'})}
        audit('a:'+u,'Giao khiếu nại',k.slice(2)+' → '+(b.u||'bỏ giao'))}
      else if(b.op==='mau'){if(!s)return [400,{err:'bad'}];x.m=[...x.m,{id,by:u,x:s}].slice(-20)}
      else if(b.op==='mauxoa'){const e=x.m.find(e=>e.id===b.id);if(e&&!mine(e))return [403,{err:'chu'}];x.m=x.m.filter(e=>e.id!==b.id)}
      else return [400,{err:'bad'}];
      nbPut(x)}
    return [200,{ok:true,...x,staff:nbStaff()}]}
  // Khiếu nại quá hạn chưa giải quyết: báo người được giao và chủ một lần; xong hoặc đã xoá thì bỏ khỏi danh sách giao
  function gkSweep(t){const x=nbAll(),L=[];let ch=false;for(const [k,g] of Object.entries(x.g)){if(g.w||g.due>t)continue;const r=S.get.get('tickets',k.slice(2)),d=r&&P(r.rec);if(!d||d.st==='Đã giải quyết'){delete x.g[k];ch=true;continue}
      g.w=1;ch=true;L.push(k.slice(2));const m={title:'⏰ Khiếu nại quá hạn xử lý',body:`${k.slice(2)} giao cho ${g.u} chưa giải quyết xong.`,url:'admin.html?tab=tk',tag:'gk'+k};if(o.push!==false)pushTo('a:'+g.u,{icon:'icon-192.png',...m});pushChu(m)}
    if(ch)nbPut(x);return L}
  const BD=require('./nvc-bd.js').moBanDo({limit,say:m=>say(m)}); // bản đồ Hà Nội: km đường thật, tìm địa chỉ
  const DN=require('./nvc-dn.js')({S,P,J,row,recOf,now,limit,store,audit,viewer,normPh,exGet,isOpen,pushNew,say:m=>say(m),hook:o.hook,closed:q=>!!maintOn()||!!tatHit(q,NH.cho(normPh(q.uid)))});
  const TI=require('./nvc-tien.js')({S,P,J,row,recOf,now,limit,store,audit,viewer,exGet,pushAdm,staff:(...a)=>GL.staff(...a),locked:m=>!!soGet().lock[m],pushTo:(w,d)=>{if(o.push!==false)pushTo(w,d)}});
  const GL=require('./nvc-gl.js')({S,P,J,row,recOf,now,store,audit,viewer,exGet,pushAdm,pushChu,hit:TI.hit,pushTo:(w,d)=>{if(o.push!==false)pushTo(w,d)}});
  const GI=require('./nvc-gi.js')({S,P,J,now,row,store,audit,viewer,ntOk,pushNew,isOpen,pushAdm:d=>{pushAdm(d);if(o.onPush)o.onPush('adm',d)},pushTo:(w,d)=>{if(o.push!==false)pushTo(w,d);if(o.onPush)o.onPush(w,d)}});
  const CHG=require('./nvc-ch.js')({S,P,J,ntOk,pushTo:(w,d)=>{if(o.push!==false)pushTo(w,d);if(o.onPush)o.onPush(w,d)}});
  const QH=require('./nvc-qh.js')({S,P,J,row,now,exGet,store,audit,pushAdm:d=>{pushAdm(d);if(o.onPush)o.onPush('a',d)},pushTo:(w,d)=>{if(o.push!==false)pushTo(w,d);if(o.onPush)o.onPush(w,d)}});
  const ON=require('./nvc-on.js')({S,P,row,recOf,now,isOpen,en:EN.en,store:(...a)=>store(...a),last:id=>LAST.get(id)||0,thay:id=>LAST.set(id,now()),pushTo:toP,pushNew:(...a)=>pushNew(...a)});
  const GHF=require('./nvc-gh.js')({row,recOf,now,exGet,credit:TI.credit,pushTo:toP});
  const DP=require('./nvc-dp.js')({S,P,J,audit,viewer,pushTo:(w,d)=>{if(o.push!==false)pushTo(w,d);if(o.onPush)o.onPush(w,d)}});
  // Đường cho giờ giao dự kiến (nvc-gio.js): VIETMAP trước, không được thì bản đồ của NVC
  const GIO=require('./nvc-gio.js')({now,duong:async(c,v)=>{if(VM.on())try{return await VM.chang(c,v)}catch(e){}const r=await BD.duongApi({c:[c],v,ve:1},null),z=r[0]===200&&r[1].r[0];return z?z[v]:null}});
  const AT=require('./nvc-at.js')({GIO,nhay:GL.nhay,S,P,J,row,recOf,now,limit,audit,viewer,pushAdm,ntOk,pushTo:(w,d)=>{if(o.push!==false)pushTo(w,d);if(o.onPush)o.onPush(w,d)}});
  const SMS=require('./nvc-sms.js')({S,P,J,now,audit,viewer,pushChu,say:m=>say(m),sig:id=>AT.sig(id),site:String(o.site||'https://nvc68.com').replace(/\/$/,''),normPh,fetch:o.smsFetch,bao:DV.bao});
  const VM=require('./nvc-vm.js')({S,P,J,now,audit,viewer,limit,pushChu:chuP,gon:require('./nvc-bd.js').gon,fetch:o.vmFetch,cho:o.vmCho}); // VIETMAP; trả null thì dùng bản đồ dự phòng BD
  const QL=require('./nvc-ql.js')({db,S,P,J,now,audit,viewer,pushChu:chuP,recOf,row}); // giới hạn, ngân sách, thứ tự nhà cung cấp AI
  const AI=require('./nvc-ai.js')({QL,S,P,J,now,audit,viewer,limit,recOf,row,maint:()=>maintOn(),fetch:o.aiFetch,env:o.env}); // NVC68 AI: đặt xe bằng giọng nói
  const CL=require('./nvc-cl.js')({QL,S,P,J,now,audit,viewer,limit,recOf,row,maint:()=>maintOn(),fetch:o.clFetch,env:o.env}); // Claude, Groq hiểu câu khó cho bản giọng nói miễn phí
  const CK=require('./nvc-ck.js')({bao:DV.bao,S,P,J,db,row,recOf,now,limit,store,audit,viewer,pushAdm:d=>{pushAdm(d);if(o.onPush)o.onPush('adm',d)},pushNew,isOpen,TI,locked:m=>!!soGet().lock[m],pushTo:(w,d)=>{if(o.push!==false)pushTo(w,d);if(o.onPush)o.onPush(w,d)}});
  let dpT=0,dpS=new Set();const drvPhs=()=>{if(now()-dpT>3e4||now()<dpT){dpS=new Set(S.tbl.all('drivers').map(r=>(P(r.rec)||{}).ph).filter(Boolean));dpT=now()}return dpS},XS=require('./nvc-xs.js')({S,J,now,viewer,on:()=>acfgGet().xso,ghi:(u,p,w)=>NH.ghi(u,p,w),go:(u,p)=>NH.go(u,p),drvPh:drvPhs});
  const TT=require('./nvc-tt.js')({S,P,J,now,audit,viewer,fetch:o.ttFetch,bao:DV.bao});
  const QN=require('./nvc-quan.js')({S,P,J,db,now,limit,audit,viewer,mHash,pushAdm:d=>{pushAdm(d);if(o.onPush)o.onPush('adm',d)},pushTo:toP});
  const DA=require('./nvc-da.js')({kmGia:(a,b,v,ip)=>BD.kmGia(a,b,v,ip,VM),kmNha:c=>BD.kmNha(c),S,db,P,J,row,recOf,now,limit,store,audit,viewer,exGet,QN,isOpen,pushNew:(...a)=>pushNew(...a),closed:q=>!!maintOn()||!!tatHit(q,NH.cho(q.uid)),pushAdm:d=>{pushAdm(d);if(o.onPush)o.onPush('adm',d)},pushTo:(w,d)=>{if(o.push!==false)pushTo(w,d);if(o.onPush)o.onPush(w,d)}});
  const TEP=require('./nvc-tep.js')({S,P,J,now,audit,viewer,xs:()=>XS,exOk:a=>exOk(a),drvPh:drvPhs,chu:chuP,pushTo:toP});
  const maintOn=()=>{const x=P((S.kvGet.get('maint')||{}).v);return x&&x.on?x:null};
  function maintSet(on,msg,by){const x={on:!!on,msg:String(msg||'').replace(/[<>]/g,'').slice(0,200),t:now(),by};S.kvPut.run('maint',J(x));
    audit(by.includes(':')?by:'dòng lệnh',x.on?'Bật chế độ bảo trì':'Tắt chế độ bảo trì',x.msg);return x}
  function maint(b){const {v}=viewer(b&&b.toks);if(!v.a)return [401,{err:'login'}];
    if(b.on!=null){if(v.a.role!=='chu')return [403,{err:'chu'}];return [200,maintSet(b.on,b.msg,'a:'+v.a.u)]}
    return [200,maintOn()||{on:false}]}
  // Nhân viên tải file có dữ liệu khách, tài xế: ghi nhật ký, báo chủ
  // Cài đặt trang quản lý (chủ đặt): tự khoá khi không dùng (phút, 0 = tắt), nhân viên nào KHÔNG được tải file dữ liệu
  const acfgGet=()=>({idle:30,noex:[],ips:[],totpReq:false,stale:60,night:'0-5',mask:false,xso:true,...(P((S.kvGet.get('acfg')||{}).v)||{})}),exOk=a=>a.role==='chu'||!acfgGet().noex.includes(a.u);
  function acfg(b){const {v}=viewer(b&&b.toks);if(!v.a)return [401,{err:'login'}];const c=acfgGet(),chu=v.a.role==='chu';
    if(b.set){if(!chu)return [403,{err:'chu'}];const x=b.set,n={...c};
      if(x.idle!=null)n.idle=Math.max(0,Math.min(480,Math.round(+x.idle||0)));
      if(x.totpReq!=null)n.totpReq=!!x.totpReq;
      if(x.night!=null)n.night=/^(\d{1,2})-(\d{1,2})$/.test(x.night)&&String(x.night).split('-').every(v=>+v<=24)?String(x.night):'';
      if(x.mask!=null)n.mask=!!x.mask;
      if(x.xso!=null)n.xso=!!x.xso;
      if(x.stale!=null)n.stale=Math.max(0,Math.min(365,Math.round(+x.stale||0)));
      if(Array.isArray(x.ips))n.ips=x.ips.map(z=>String(z).trim()).filter(z=>/^[0-9a-f.:]{3,45}$/i.test(z)).slice(0,20);
      if(Array.isArray(x.noex))n.noex=x.noex.map(u=>String(u).toLowerCase()).filter(u=>{const a=S.aGet.get(u);return a&&a.role!=='chu'}).slice(0,50);
      S.kvPut.run('acfg',J(n));audit('a:'+v.a.u,'Đổi cài đặt bảo mật quản trị',`tự khoá ${n.idle} phút · không được tải: ${n.noex.join(', ')||'không ai'} · bắt buộc mã 2 lớp: ${n.totpReq?'có':'không'} · IP được phép: ${n.ips.join(', ')||'mọi nơi'} · tự khoá tài khoản không dùng: ${n.stale?n.stale+' ngày':'tắt'} · báo đăng nhập ngoài giờ: ${n.night||'tắt'} · che số điện thoại trong tệp nhân viên tải: ${n.mask?'có':'không'} · che số khách trên màn hình nhân viên: ${n.xso?'có':'không'}`);return [200,{...n,ok:true}]}
    const me=S.aGet.get(v.a.u)||{};return [200,{idle:c.idle,ex:exOk(v.a),mk:c.mask&&v.a.role!=='chu',xs:c.xso&&v.a.role!=='chu',totp:!!me.totp,totpReq:c.totpReq,...(chu?{ips:c.ips,noex:c.noex,stale:c.stale,night:c.night,mask:c.mask,xso:c.xso,staff:S.aAll.all().filter(a=>a.role!=='chu'&&!a.off).map(a=>({u:a.u,role:a.role,totp:!!(S.aGet.get(a.u)||{}).totp,last:aLast(a)}))}:{})}]}
  // Tài khoản nhân viên lâu không đăng nhập (mặc định 60 ngày, chủ đổi ở tab Bảo mật, 0 = tắt): tự khoá, đăng xuất, báo chủ. Tài khoản chủ không bị khoá.
  const aLast=a=>+((S.kvGet.get('alast:'+a.u)||{}).v||0)||a.t||0;
  function staleSweep(t=now()){const days=acfgGet().stale;if(!days)return [];const out=[];
    for(const a of S.aAll.all()){if(a.role==='chu'||a.off)continue;const last=aLast(a);if(!last||t-last<days*DAY)continue;admOff(a.u);out.push(a.u);
      audit('máy chủ','Tự khoá tài khoản không dùng',`${a.u} · ${Math.floor((t-last)/DAY)} ngày không đăng nhập`)}
    if(out.length)pushChu({title:'🔒 Đã khoá tài khoản không dùng',body:`${out.join(', ')}: quá ${days} ngày không đăng nhập. Mở lại trên VPS: nvc quan-tri <tên> <vai trò> (đặt mật khẩu mới).`,url:'admin.html?tab=sec',tag:'stale'});return out}
  // Nhập lại mật khẩu trước khi tải tệp lớn hoặc bản sao lưu: đúng thì phiên đó được tải trong 10 phút. Sai 5 lần thì khoá như khi đăng nhập.
  const RPW=new Map(),rpOk=b=>(RPW.get(sha(b.toks.a))||0)>now();
  function repw(b,ip){const {v}=viewer(b&&b.toks);if(!v.a)return [401,{err:'login'}];const u=v.a.u,a=S.aGet.get(u),lk=locked('a:'+u);if(lk)return [429,{err:'locked',min:lk}];
    if(!same(pwHash(String(b.pw||''),a.salt),a.h)){audit('a:'+u,'Nhập lại mật khẩu sai khi tải dữ liệu',ip||'');if(failed('a:'+u))pushChu({title:'🚨 Sai mật khẩu nhiều lần khi tải dữ liệu',body:`Tài khoản "${u}" nhập sai mật khẩu 5 lần. Đã tạm khoá ${LOCK_MIN} phút.`,url:'admin.html?tab=sec',tag:'repw'+u});return [401,{err:'pw'}]}
    for(const [k,t] of RPW)if(t<now())RPW.delete(k);RPW.set(sha(b.toks.a),now()+6e5);return [200,{ok:true}]}
  function exlog(b){const {v}=viewer(b&&b.toks);if(!v.a)return [401,{err:'login'}];
    if(!exOk(v.a)){audit('a:'+v.a.u,'Bị chặn tải dữ liệu',String(b.what||'').replace(/[<>]/g,'').slice(0,120));return [403,{err:'noex'}]}
    if(b.big&&!rpOk(b))return [401,{err:'repw'}];
    const what=String(b.what||'').replace(/[<>]/g,'').slice(0,120),n=Math.max(0,+b.n||0);
    audit('a:'+v.a.u,'Tải dữ liệu',what+(n?` (${n} dòng)`:''));
    if(v.a.role!=='chu')pushChu({title:'📥 Nhân viên tải dữ liệu',body:`${v.a.u} vừa tải ${what}${n?` (${n} dòng)`:''}.`,url:'admin.html?tab=log',tag:'ex'+v.a.u});return [200,{ok:true}]}
  // Bật / tắt mã 2 lớp cho tài khoản đang đăng nhập. Phiên bị giới hạn (chủ bắt buộc mà chưa bật) chỉ gọi được hàm này.
  function atotp(b){const {v}=viewer(b&&b.toks,true);if(!v.a)return [401,{err:'login'}];const u=v.a.u,a=S.aGet.get(u),k='totpnew:'+u;
    if(b.step==='new'){const sec=b32e(crypto.randomBytes(20));S.kvPut.run(k,J({sec,t:now()}));return [200,{sec,url:`otpauth://totp/NVC:${encodeURIComponent(u)}?secret=${sec}&issuer=NVC&digits=6&period=30`}]}
    if(b.step==='on'){const x=P((S.kvGet.get(k)||{}).v);if(!x||now()-x.t>15*60e3)return [400,{err:'exp'}];if(!totpOk(u,x.sec,b.code))return [400,{err:'code'}];
      S.aTotp.run(x.sec,u);S.kvPut.run(k,'');if(b.toks&&b.toks.a)S.sLim.run(0,sha(b.toks.a));audit('a:'+u,'Bật mã 2 lớp','');pushChu({title:'🔐 Bật mã 2 lớp',body:`Tài khoản "${u}" đã bật mã 2 lớp.`,url:'admin.html?tab=sec',tag:'atotpon'+u});return [200,{ok:true,codes:bkMake(u)}]}
    if(b.step==='off'){if(!a||!a.totp)return [200,{ok:true}];if(acfgGet().totpReq&&a.role!=='chu')return [403,{err:'req'}];if(!totpOk(u,a.totp,b.code))return [400,{err:'code'}];
      S.aTotp.run(null,u);S.kvPut.run('totpbk:'+u,'');audit('a:'+u,'Tắt mã 2 lớp','');pushChu({title:'🔓 Tắt mã 2 lớp',body:`Tài khoản "${u}" vừa tắt mã 2 lớp.`,url:'admin.html?tab=sec',tag:'atotpoff'+u});return [200,{ok:true}]}
    if(b.step==='info')return [200,{on:!!(a&&a.totp),bk:a&&a.totp?bkList(u).length:0}];
    if(b.step==='codes'){if(!a||!a.totp)return [400,{err:'off'}];if(!totpOk(u,a.totp,b.code))return [400,{err:'code'}];const C=bkMake(u);audit('a:'+u,'Tạo bộ mã dự phòng 2 lớp mới','10 mã, bộ cũ hết hiệu lực');return [200,{ok:true,codes:C}]}
    return [400,{err:'step'}]}
  // Nhật ký trên máy chủ: chủ xem tất cả, nhân viên xem việc của mình. Lọc theo người, việc, số ngày, chữ tìm
  function alog(b){const {v}=viewer(b&&b.toks);if(!v.a)return [401,{err:'login'}];const chu=v.a.role==='chu',days=Math.max(0,Math.min(400,+b.days||0)),lim=Math.max(1,Math.min(5000,+b.n||500));
    const W=[],A=[];if(days){W.push('t>=?');A.push(now()-days*DAY)}if(!chu){W.push('who=?');A.push('a:'+v.a.u)}else if(b.who){W.push('who=?');A.push(String(b.who).slice(0,80))}
    if(b.what){W.push('what=?');A.push(String(b.what).slice(0,120))}if(b.q){W.push("(who LIKE ? OR what LIKE ? OR x LIKE ?)");const z='%'+String(b.q).slice(0,60).replace(/[%_]/g,'')+'%';A.push(z,z,z)}
    const wh=W.length?' WHERE '+W.join(' AND '):'',rows=q('SELECT t,who,what,x FROM log'+wh+' ORDER BY t DESC LIMIT '+lim).all(...A),n=q('SELECT COUNT(*) n FROM log'+wh).get(...A).n;
    const opt=chu&&b.opt?{who:q("SELECT who,COUNT(*) n FROM log WHERE t>=? GROUP BY who ORDER BY n DESC LIMIT 60").all(now()-90*DAY).map(r=>r.who),what:q("SELECT what,COUNT(*) n FROM log WHERE t>=? GROUP BY what ORDER BY what LIMIT 200").all(now()-90*DAY).map(r=>r.what)}:undefined;
    if(b.csv)audit('a:'+v.a.u,'Tải dữ liệu','Nhật ký máy chủ ('+rows.length+' dòng)');return [200,{rows,n,opt}]}
  // Lỗi JavaScript app gửi về (không cần đăng nhập): gộp theo nội dung + file + dòng, mỗi ngày tối đa 50 loại; mỗi IP tối đa 30 lần/giờ
  const cerrIp=new Map();
  function cerr(b,ip){const t=now(),r=cerrIp.get(ip)||{n:0,t};if(t-r.t>36e5){r.n=0;r.t=t}if(++r.n>30){cerrIp.set(ip,r);return [429,{err:'many'}]}cerrIp.set(ip,r);if(cerrIp.size>5000)cerrIp.clear();
    const cl=(v,n)=>String(v??'').replace(/[\u0000-\u001f<>]/g,' ').slice(0,n),m=cl(b&&b.m,300).trim();if(!m)return [400,{err:'bad'}];
    const x={m,src:cl(b.src,80),ln:Math.max(0,Math.min(1e6,b.ln|0)),pg:cl(b.pg,40),v:cl(b.v,20)},ua=cl(b.ua,60),k='cerr:'+vnDay(t),A=P((S.kvGet.get(k)||{}).v)||{},id=x.m+'|'+x.src+'|'+x.ln;
    appV(x.v);if(!A[id]&&Object.keys(A).length>=50)return [200,{ok:true}];const y=A[id]||{...x,n:0,f:t};y.n++;y.t=t;y.v=x.v||y.v;if(ua&&!(y.ua||[]).includes(ua))y.ua=[...(y.ua||[]),ua].slice(-3);
    const hk=Math.floor(t/36e5);if(!y.h||y.h.k!==hk)y.h={k:hk,n:0};y.h.n++;A[id]=y;S.kvPut.run(k,J(A));
    // Tăng đột biến: một lỗi từ 30 lần trong 1 giờ thì báo chủ ngay (mỗi lỗi một lần mỗi ngày)
    if(y.h.n===30){const sk='cerrsp:'+vnDay(t)+':'+sha(id).slice(0,16);if(!S.kvGet.get(sk)){S.kvPut.run(sk,'1');audit('máy chủ','Lỗi tăng đột biến trên máy người dùng',`${x.m} · ${x.pg} ${x.src}:${x.ln}`);
      pushChu({title:'🐞 Lỗi tăng đột biến trên app',body:`"${x.m.slice(0,90)}" (${x.pg}) gặp 30 lần trong 1 giờ. Xem thẻ Sức khoẻ hệ thống.`,url:'admin.html?tab=sec',tag:'cerrsp'})}}
    return [200,{ok:true}]}
  // Bản app mới nhất đang chạy (app gửi kèm khi đồng bộ và khi báo lỗi): {v, t: lúc thấy lần đầu}. Lỗi chỉ gặp ở bản cũ hơn,
  // từ lúc có bản mới không gặp lại, thì tự ẩn khỏi thẻ Sức khoẻ (đếm riêng là "chỉ gặp ở bản cũ"); gặp lại ở bản mới thì hiện như thường.
  const vCmp=(a,b)=>{const x=String(a||'').split('.').map(Number),y=String(b||'').split('.').map(Number);for(let i=0;i<3;i++){const d=(x[i]||0)-(y[i]||0);if(d)return d}return 0};
  let AV=null;const appGet=()=>AV||(AV=P((S.kvGet.get('appv')||{}).v)||{v:'',t:0});
  function appV(v){v=String(v||'').slice(0,20);if(!/^\d+\.\d+\.\d+$/.test(v))return;const a=appGet();if(vCmp(v,a.v)>0){AV={v,t:now()};S.kvPut.run('appv',J(AV))}}
  // Chủ bấm "Đã sửa": ẩn lỗi đó; gặp lại sau lúc sửa thì hiện lại, ghi "lặp lại sau khi sửa"
  const cfixGet=()=>P((S.kvGet.get('cerrfix')||{}).v)||{};
  function cfix(b){const {v}=viewer(b&&b.toks);if(!v.a)return [401,{err:'login'}];if(v.a.role!=='chu')return [403,{err:'chu'}];const id=String(b.id||'').slice(0,500);if(!id)return [400,{err:'bad'}];
    const F=cfixGet(),t=now();F[id]=t;for(const [k,w] of Object.entries(F))if(t-w>30*DAY)delete F[k];S.kvPut.run('cerrfix',J(F));audit('a:'+v.a.u,'Đánh dấu đã sửa lỗi app',id.split('|')[0].slice(0,120));return [200,{ok:true}]}
  // 24 giờ qua (hôm nay + hôm qua theo giờ VN): tổng số lần, số loại, 5 lỗi gặp nhiều nhất
  function cerrSum(t=now()){const L=[],F=cfixGet();for(const d of [vnDay(t),vnDay(t-DAY)])for(const y of Object.values(P((S.kvGet.get('cerr:'+d)||{}).v)||{}))if(y.t>=t-DAY)L.push(y);
    const g={};for(const y of L){const id=y.m+'|'+y.src+'|'+y.ln;g[id]=g[id]?{...g[id],n:g[id].n+y.n,t:Math.max(g[id].t,y.t),ua:[...new Set([...(g[id].ua||[]),...(y.ua||[])])].slice(-3)}:{...y,id}}
    const AP=appGet(),oldV=y=>AP.v&&y.v&&vCmp(y.v,AP.v)<0&&y.t<AP.t,T0=Object.values(g).filter(y=>!F[y.id]||y.t>F[y.id]),O=T0.filter(oldV);
    const T=T0.filter(y=>!oldV(y)).map(y=>({...y,h:undefined,again:!!F[y.id]})).sort((a,b)=>b.n-a.n);
    return {n:T.reduce((a,y)=>a+y.n,0),k:T.length,top:T.slice(0,5),old:O.length,oldN:O.reduce((a,y)=>a+y.n,0),av:AP.v}}
  // Đơn cũ (quản trị): đơn N ngày không ai sửa, mới nhất trước. q lọc theo mã đơn, tên, số điện thoại, địa chỉ; before = sv để lấy trang sau
  function old(b){const {v}=viewer(b&&b.toks);if(!v.a)return [401,{err:'login'}];const days=Math.max(1,Math.min(3650,+b.days||60)),lim=Math.max(1,Math.min(2000,+b.lim||500)),cut=now()-days*DAY;
    const q=String(b.q||'').trim().slice(0,60),bf=+b.before>0?+b.before:Number.MAX_SAFE_INTEGER,L=q?S.oldQ.all(cut,bf,'%'+q.replace(/[\\%_]/g,m=>'\\'+m)+'%',lim+1):S.old.all(cut,bf,lim+1);
    const list=L.slice(0,lim).map(w=>({tbl:'orders',key:w.key,rec:recOf(w),sv:w.sv})),more=L.length>lim;
    return [200,{list,more,next:more?list[list.length-1].sv:0,total:S.oldN.get(cut).n}]}
  function me(b){const {v,bad}=viewer(b&&b.toks);return [200,{c:v.c,d:v.d,a:v.a,bad}]}

  function api(method,p,b,ip){const t0=performance.now();try{return method==='POST'?XS.wrap(p,b,z=>api0(method,p,z,ip),(t,k)=>recOf(row(t,k))):api0(method,p,b,ip)}catch(e){say('[LỖI] '+(e&&e.stack||e));return [500,{err:'server'}]}finally{spdAdd(performance.now()-t0,p.replace('/api/',''))}}
  // Đơn qua API doanh nghiệp: công tắc tính km theo đường thật đang bật thì hỏi km trước, để giá khớp với app
  function dnV1(p,b,ip){delete b.kmd;if((p!=='gia'&&p!=='don')||+((exGet().duong||{}).tinhGia)!==1)return DN.v1(p,b,ip);if(limit('kmd:'+ip,240,6e4))return [429,{error:'Thử lại sau'}];const f=b.from||{},t=b.to||{},A=[+f.lat,+f.lng],B=[+t.lat,+t.lng];
    return BD.kmGia(A,B,String(b.vehicle||'bike'),ip,VM).catch(()=>null).then(k=>{if(k)b.kmd=k;return DN.v1(p,b,ip)})}
  function api0(method,p,b,ip){
    try{
      if(method==='GET'&&p==='/api/health'){const m=maintOn(),T=tatAll();return [200,{...(Object.keys(T).length?{tat:T}:{}),...NH.mo(),...(DA.on()?{da:1}:{}),...(DA.onCh()?{ch:1}:{}),...(QL.dau('openai')?{ai:1}:{}),...(z=>z?{cl:z}:{})(CL.on().reduce((n,p)=>n|(p==='mp'?2:1),0)),ok:true,v:1,otp:OTP,t:now(),pk:VK.pub,...(m?{maint:{msg:m.msg,t:m.t}}:{})}]}
      if(method!=='POST')return [404,{err:'not found'}];
      switch(p){case '/api/ck':return CK.hook(b,ip);case '/api/tt':return TT.api(b);case '/api/gi':return GI.api(b);case '/api/quan':return QN.api(b);case '/api/do-an':return DA.api(b,ip);case '/api/cka':return CK.api(b);case '/api/smsc':return SMS.api(b);case '/api/vmap':return VM.api(b);case '/api/ai':return AI.api(b);case '/api/cl':return CL.api(b,ip);case '/api/aql':return QL.api(b);case '/api/sync':return sync(b);case '/api/m':return mediaGet(b);case '/api/stor':return stor(b);case '/api/tat':return tat(b);case '/api/xso':return NH.xso(b);case '/api/tep':return TEP.api(b);case '/api/dv':return DV.api(b);case '/api/noibo':return noibo(b);case '/api/mmiss':return mediaMiss(b);case '/api/nudge':return nudge(b);case '/api/asess':return asess(b);case '/api/msess':return msess(b);case '/api/so':return soA(b);case '/api/dem':return dem(b,ip);case '/api/sv':return sv(b);case '/api/dn':return DN.api(b);case '/api/khu':return DP.khu(b);case '/api/gl':return GL.api(b);case '/api/vi':return TI.vi(b);case '/api/phieu':return TI.phieu(b);case '/api/theo':return AT.theo(b,ip);case '/api/gps':return AT.gps(b);case '/api/at':return AT.at(b);case '/api/v1/don':case '/api/v1/gia':case '/api/v1/xem':case '/api/v1/huy':return dnV1(p.slice(8),b,ip);case '/api/kmd':return b&&b.gia===1?BD.giaApi(b,ip,VM):VM.duongApi(b,ip).then(r=>r||BD.duongApi(b,ip));case '/api/tim':return VM.timApi(b,ip).then(r=>r||BD.timApi(b,ip));case '/api/qx':return qx(b);case '/api/gttx':return gttx(b);case '/api/dcghi':return dcghi(b);case '/api/duong':return duong(b);case '/api/repw':return repw(b,ip);case '/api/dout':return dout(b);case '/api/maint':return maint(b);case '/api/exlog':return exlog(b);case '/api/acfg':return acfg(b);case '/api/atotp':return atotp(b);case '/api/alog':return alog(b);case '/api/cerr':return cerr(b,ip);case '/api/cfix':return cfix(b);case '/api/old':return old(b);case '/api/autoinv':return autoInv(b);case '/api/logz':return logz(b);case '/api/cfg':return cfgPub(b);case '/api/cfgset':return cfgSet(b);case '/api/otp':return otpSend(b,ip);case '/api/login':return login(b,ip);
        case '/api/logout':return logout(b);case '/api/me':return me(b);case '/api/push':return pushSub(b);case '/api/apply':return apply(b,ip);case '/api/otpdesk':return otpDesk(b);case '/api/regst':return regSt(b,ip);case '/api/apkregopt':case '/api/apkreg':case '/api/apklist':case '/api/apkdel':case '/api/apkopt':case '/api/apklogin':case '/api/pkregopt':case '/api/pkreg':case '/api/pklist':case '/api/pkdel':case '/api/pkopt':case '/api/pklogin':return pk(p.slice(5),b,ip)}
      return [404,{err:'not found'}]}
    catch(e){say('[LỖI] '+(e&&e.stack||e));return [500,{err:'server'}]}}

  // ---- Tài khoản quản trị (dùng từ dòng lệnh)
  function admSet(u,pw,role){u=String(u||'').trim().toLowerCase();if(!/^[a-z0-9._-]{2,30}$/.test(u))throw new Error('Tên đăng nhập chỉ gồm chữ thường không dấu, số, dấu chấm, gạch (2–30 ký tự).');
    if(String(pw||'').length<8)throw new Error('Mật khẩu ít nhất 8 ký tự.');role=ROLES.includes(role)?role:'chu';
    const old=S.aGet.get(u),salt=crypto.randomBytes(16).toString('hex');S.aPut.run(u,role,salt,pwHash(pw,salt),0,now());S.kvPut.run('alast:'+u,String(now())); // đặt lại mật khẩu = mở lại: tính lại từ hôm nay
    if(old&&old.totp)S.aTotp.run(old.totp,u);
    const n=old?S.sDelU.run(u).changes:0;audit('dòng lệnh',old?'Đổi mật khẩu quản trị':'Đặt tài khoản quản trị',u+' '+role+(old?` · đã đăng xuất ${n} máy`:''));
    if(old)pushChu({title:'🔑 Đã đổi mật khẩu quản trị',body:`Tài khoản "${u}" vừa đổi mật khẩu trên VPS. ${n} máy đang đăng nhập đã bị đăng xuất.`,url:'admin.html?tab=sec',tag:'apw'+u});return u}
  function admOff(u){u=String(u||'').toLowerCase();S.aOff.run(u);S.sDelU.run(u)}
  function backup(dir,keep){keep=keep||(+process.env.NVC_BACKUP_KEEP||14);try{if(storSweep().low)keep=Math.min(keep,7)}catch(e){}fs.mkdirSync(dir,{recursive:true});const d=new Date(now()),f=path.join(dir,`nvc-${d.toISOString().slice(0,10)}.db`);
    try{fs.unlinkSync(f)}catch(e){}db.exec(`VACUUM INTO '${f.replace(/'/g,"''")}'`);
    // Bản mới nhất để nguyên (kiểm tra, gửi ra ngoài, tải về, khôi phục nhanh); bản cũ hơn nén gzip, nhỏ đi khoảng 8 lần. nvc khoi-phuc đọc được cả hai
    for(const x of fs.readdirSync(dir).filter(x=>/^nvc-\d{4}-\d\d-\d\d\.db$/.test(x)&&path.join(dir,x)!==f)){const a=path.join(dir,x),z=a+'.gz';
      try{fs.writeFileSync(z+'.tmp',require('zlib').gzipSync(fs.readFileSync(a),{level:6}));fs.renameSync(z+'.tmp',z);fs.unlinkSync(a)}catch(e){try{fs.unlinkSync(z+'.tmp')}catch(_){}say('[SAO LƯU] không nén được '+x+': '+(e&&e.message||e))}}
    const L=fs.readdirSync(dir).filter(x=>BAKRE.test(x)).sort();for(const x of L.slice(0,Math.max(0,L.length-keep)))fs.unlinkSync(path.join(dir,x));return f}
  function clean(){const t=now();db.exec(`DELETE FROM otp WHERE exp<${t-36e5};DELETE FROM sess WHERE exp<${t}`);try{logArch(t)}catch(e){say('[NÉN NHẬT KÝ] '+(e&&e.message||e))}}
  // Nhật ký quản trị quá 1 năm: nén theo tháng (gzip, giờ Việt Nam) vào bảng logz rồi mới xoá khỏi bảng log. Chủ vẫn tải về được (/api/logz)
  function logArch(t){const cut=t-365*DAY,Rw=q('SELECT t,who,what,x FROM log WHERE t<? ORDER BY t').all(cut);if(!Rw.length)return 0;const G={},z=require('zlib');
    for(const r of Rw){const m=new Date(r.t+7*36e5).toISOString().slice(0,7);(G[m]=G[m]||[]).push(r)}
    db.exec('BEGIN');try{for(const [m,L] of Object.entries(G)){const old=q('SELECT d,n FROM logz WHERE m=?').get(m),txt=(old?z.gunzipSync(old.d).toString():'')+L.map(r=>J([r.t,r.who,r.what,r.x])+'\n').join('');
        q('INSERT OR REPLACE INTO logz(m,d,n) VALUES(?,?,?)').run(m,z.gzipSync(txt,{level:9}),(old?old.n:0)+L.length)}
      q('DELETE FROM log WHERE t<?').run(cut);db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}return Rw.length}
  function logz(b){const {v}=viewer(b&&b.toks);if(!v.a)return [401,{err:'login'}];if(v.a.role!=='chu')return [403,{err:'chu'}];
    if(!b.m)return [200,{L:q('SELECT m,n,LENGTH(d) b FROM logz ORDER BY m DESC').all().map(r=>({m:r.m,n:r.n,b:r.b}))}];
    const r=q('SELECT d,n FROM logz WHERE m=?').get(String(b.m).slice(0,7));if(!r)return [404,{err:'none'}];const Q=x=>'"'+String(x??'').replace(/"/g,'""')+'"';
    const csv='\ufeff'+['Giờ,Người,Việc,Chi tiết',...require('zlib').gunzipSync(r.d).toString().split('\n').filter(Boolean).map(l=>{const [t,who,what,x]=JSON.parse(l);return [new Date(t+7*36e5).toISOString().slice(0,16).replace('T',' '),who,what,x].map(Q).join(',')})].join('\r\n');
    audit('a:'+v.a.u,'Tải nhật ký cũ (đã nén)',b.m+' · '+r.n+' dòng');return [200,{m:b.m,n:r.n,csv}]}
  // nvc kiem-tra: một lần xem nhanh bản app, chứng chỉ, sao lưu, lịch tự chạy, ổ đĩa, máy đang kết nối. Trả về các dòng [mức, chữ]
  function kiemTra(c={}){const x=storInfo(),t=now(),L=[],ag=v=>{if(!v)return 'chưa có';const m=Math.round((t-v)/6e4);return m<60?m+' phút trước':m<2880?Math.round(m/60)+' giờ trước':Math.round(m/1440)+' ngày trước'};
    const app=c.app||path.join(__dirname,'..');let ver='';try{ver=(/vc-v\d+/.exec(fs.readFileSync(path.join(app,'sw.js'),'utf8'))||[''])[0]}catch(e){}
    let git='';try{git=fs.readFileSync(path.join(app,'.nvc-ban'),'utf8').trim()}catch(e){}if(!git)try{const r=require('child_process').spawnSync('git',['-c','safe.directory=*','-C',app,'log','-1','--format=%h %cd','--date=format:%d/%m/%Y %H:%M'],{encoding:'utf8',timeout:5000});if(r.status===0)git=r.stdout.trim()}catch(e){}
    L.push([ver?'ok':'warn','Bản app: '+(ver||'không đọc được sw.js')+(git?' · mã '+git:'')]);
    L.push([x.upd===undefined?'info':!x.upd||t-x.upd>DAY?'bad':'ok','Tự cập nhật (nvc-update): '+(x.upd===undefined?'không dùng tệp dữ liệu':x.upd?'lần gần nhất '+ag(x.upd):'chưa ghi giờ lần nào (chạy: nvc sua-lich)')]);
    if(x.updR&&!x.updR.ok)L.push(['bad',`Bản mới ${x.updR.loi} không đạt: ${x.updR.msg} (đang giữ bản ${x.updR.ban})`]);
    L.push(x.cert&&x.cert.exp?[x.cert.days<14?'bad':'ok',`Chứng chỉ HTTPS: còn ${x.cert.days} ngày (${x.cert.host||''})`]:['warn','Chứng chỉ HTTPS: chưa kiểm tra (máy chủ kiểm tra mỗi ngày)']);
    L.push([!x.bakT||t-x.bakT>30*36e5?'bad':x.chk&&!x.chk.ok?'bad':'ok',`Sao lưu trên VPS: ${x.bakN} bản, mới nhất ${ag(x.bakT)}${x.chk?x.chk.ok?', đọc được':', BỊ HỎNG':''}`]);
    L.push(x.run?[x.run.ok&&t-x.run.t<35*DAY?'ok':'bad',`Thử khôi phục: ${ag(x.run.t)}${x.run.ok?', được':', LỖI'}`]:['warn','Thử khôi phục: chưa chạy lần nào (nvc thu-khoi-phuc)']);
    L.push(x.off?[x.off.ok?'ok':'bad',`Sao lưu ngoài VPS: ${x.off.ok?'gửi được':'LỖI'} ${ag(x.off.t)}`]:['warn','Sao lưu ngoài VPS: chưa cài']);
    const cr=c.cron||'/etc/cron.d',has=f=>{try{return fs.existsSync(path.join(cr,f))}catch(e){return false}},upc=(()=>{try{return fs.readdirSync(cr).some(f=>/nvc-update/.test(fs.readFileSync(path.join(cr,f),'utf8')))}catch(e){return false}})();
    const miss=[!has('nvc-watch')&&'nvc-watch',x.off&&!has('nvc-offsite')&&'nvc-offsite',!upc&&!c.noUpdCron&&'nvc-update'].filter(Boolean);
    L.push([miss.length?'bad':'ok','Lịch tự chạy: '+(miss.length?'thiếu '+miss.join(', ')+' (chạy: nvc sua-lich)':'đủ (nvc-watch'+(x.off?', nvc-offsite':'')+', nvc-update)')]);
    if(x.free!=null&&x.total){const pc=Math.round(x.free/x.total*100);L.push([x.free<2e9||pc<10?'bad':pc<20?'warn':'ok',`Ổ đĩa: còn trống ${(x.free/1e9).toFixed(1)} GB (${pc}%) · dữ liệu ${(x.db/1e6).toFixed(1)} MB · ảnh ${(x.img/1e6).toFixed(1)} MB · sao lưu ${(x.bak/1e6).toFixed(1)} MB`])}
    const ss=q('SELECT role,COUNT(*) n FROM sess WHERE exp>? AND seen>? GROUP BY role').all(t,t-DAY),sn=Object.fromEntries(ss.map(r=>[r.role,r.n])),pn=q('SELECT COUNT(*) n FROM push').get().n;
    L.push(['ok',`Máy đang kết nối (24 giờ qua): quản trị ${sn.a||0}, tài xế ${sn.d||0}, khách ${sn.c||0} · ${pn} máy nhận thông báo`]);
    return L}
  // Mỗi sáng sau 7 giờ (giờ Việt Nam): tự kiểm tra như lệnh nvc kiem-tra, có mục hỏng thì báo chủ một lần trong ngày
  function mornSweep(t,c){if(!BDIR)return null;const d=new Date(t+7*36e5),day=d.toISOString().slice(0,10);if(d.getUTCHours()<7||(S.kvGet.get('ktra')||{}).v===day)return null;S.kvPut.run('ktra',day);
    const B=kiemTra(c||{cron:process.env.NVC_CRON_DIR}).filter(x=>x[0]==='bad').map(x=>x[1]);if(B.length){audit('máy chủ','Kiểm tra buổi sáng có lỗi',B.join('; '));pushChu({title:`⚠️ Máy chủ có ${B.length} việc cần xem`,body:B.join('. ').slice(0,300)+'. Xem chi tiết: nvc kiem-tra',url:'admin.html?tab=sec',tag:'ktra'})}
    return B}
  const dump=()=>{const o={};for(const t of TBL)o[t]={};for(const w of q('SELECT * FROM rec').all())if(w.rec!=null)o[w.tbl][w.key]={...P(w.rec),_sv:w.sv};return {seq,tables:o}};
  return {BD,ve:VM.vecApi,daQuet:DA.quet,aiQuet:()=>QL.doi(),QL,quanAnh:QN.anh,xs:XS,nhacDon:t=>ON.nhac(t),nghi:t=>QH.nghi(t),ckNhac:t=>CK.nhac(t),anSweep,rateSweep,chSweep:()=>CHG.sweep(now())+GI.sweep(now())+DV.sweep()+TEP.sweep(),spdAdd,slowSweep,diskSweep,logArch,kiemTra,updSweep,gkSweep,mornSweep,api,sync,hotp:(s,c)=>hotp(b32d(s),c),admSet,admOff,admList:()=>S.aAll.all(),staleCheck,invEff,drvEarnDelta,drvPriceMsg,custMsg,backup,bakOld,bakRun,runOn,cfgSweep,dnFlush:DN.flush,atSweep:AT.sweep,invSweep,clean,dump,db,pub,pushSent:sent,vapid:VK.pub,holdSweep,homeSweep,docSweep,shiftSweep,mediaSweep,mHash,restSweep,weekSweep,weekReport,bizWeek,maintSet,storInfo,storSweep,bakFile,bootNote,mediaMiss,bakNag,nudge,bakCheck,certCheck,offCheck,cerrSum,offTestCheck,staleSweep,nightCheck,secWeek,secText}}

// ---- Phát trang tĩnh khi thử trên máy (NVC_STATIC)
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.ico':'image/x-icon'};
function serveStatic(dir,req,res){let p;try{p=decodeURIComponent(new URL(req.url,'http://x').pathname)}catch(e){res.writeHead(400);return res.end()}
  if(p.endsWith('/'))p+='index.html';const f=path.join(dir,path.normalize(p).replace(/^(\.\.[/\\])+/,''));
  if(!f.startsWith(path.resolve(dir))){res.writeHead(403);return res.end()}
  fs.readFile(f,(e,buf)=>{if(e){res.writeHead(404,{'content-type':'text/plain'});return res.end('not found')}
    const ct=MIME[path.extname(f)]||'application/octet-stream',H={'content-type':ct,'cache-control':'no-cache',vary:'accept-encoding'};
    if(buf.length>1024&&/text|javascript|json|svg/.test(ct)&&/\bgzip\b/.test(req.headers['accept-encoding']||'')){buf=require('zlib').gzipSync(buf,{level:5});H['content-encoding']='gzip'}
    res.writeHead(200,H);res.end(buf)})}

function listen(o={}){
  const S=o.server||makeServer(o),port=o.port??8780,host=o.host||'127.0.0.1',dir=o.static?path.resolve(o.static):null;
  const srv=http.createServer((req,res)=>{
    const u=req.url.split('?')[0];
    if(!u.startsWith('/api/')){if(dir&&req.method==='GET')return serveStatic(dir,req,res);res.writeHead(404);return res.end()}
    const ra=req.socket.remoteAddress||'',ip=/^(::ffff:)?127\.|^::1$/.test(ra)&&req.headers['x-real-ip']?String(req.headers['x-real-ip']):ra;
    // Trả lời lớn (đồng bộ lần đầu vài MB) thì nén gzip: nhanh hơn nhiều trên mạng 3G yếu
    const out=([c,j])=>{const H={'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff',vary:'accept-encoding'};let body=J(j);
      if(body.length>2048&&/\bgzip\b/.test(req.headers['accept-encoding']||'')){body=require('zlib').gzipSync(body,{level:5});H['content-encoding']='gzip'}res.writeHead(c,H);res.end(body)};
    if(req.method==='GET'&&u.startsWith('/api/anh/')){const a=S.quanAnh(u.slice(9));if(!a)return out([404,{err:'not found'}]);res.writeHead(200,{'content-type':a.type,'content-length':a.buf.length,'cache-control':'public, max-age=31536000, immutable','x-content-type-options':'nosniff'});return res.end(a.buf)}
    // Nền bản đồ VIETMAP (vector), server/nvc-vm.js. Dữ liệu chữ và ô bản đồ thì nén gzip
    if(req.method==='GET'&&u.startsWith('/api/ve/')){S.ve(u.slice(8),ip).catch(()=>({e:503})).then(a=>{if(a.e)return out([a.e,{err:'nen',d:a.d}]);const H={'content-type':a.t,'cache-control':'public, max-age=86400','x-content-type-options':'nosniff',vary:'accept-encoding'};let b=a.b;
      if(b.length>1024&&!/^image/.test(a.t)&&/\bgzip\b/.test(req.headers['accept-encoding']||'')){b=a.gz||(a.gz=require('zlib').gzipSync(b,{level:5}));H['content-encoding']='gzip'}H['content-length']=b.length;res.writeHead(200,H);res.end(b)});return}
    if(req.method==='GET')return out(S.api('GET',u,null,ip));
    if(u==='/api/bak'&&S.bakFile){let B='';req.on('data',d=>{B+=d;if(B.length>1e4)req.destroy()});req.on('end',()=>{let b={};try{b=JSON.parse(B||'{}')}catch(e){}
      const [c,j]=S.bakFile(b);if(c!==200)return out([c,j]);
      fs.stat(j.file,(e,st)=>{if(e)return out([404,{err:'none'}]);const H={'content-type':'application/octet-stream','content-disposition':`attachment; filename="${j.name}"`,'cache-control':'no-store'};
        if(!j.pw){res.writeHead(200,{...H,'content-length':st.size});return fs.createReadStream(j.file).pipe(res)}
        res.writeHead(200,H);fs.createReadStream(j.file).pipe(require('./nvc-giai-ma.js').encStream(j.pw)).pipe(res)})});return}
    let n=0;const B=[];
    req.on('data',d=>{n+=d.length;if(n>8e6){out([413,{err:'too big'}]);req.destroy();return}B.push(d)});
    req.on('end',()=>{if(res.headersSent)return;let b;try{b=JSON.parse(Buffer.concat(B).toString('utf8')||'{}')}catch(e){return out([400,{err:'bad json'}])}if(u.startsWith('/api/v1/')){if(!b||typeof b!=='object'||Array.isArray(b))return out([400,{error:'Thân gửi lên phải là một đối tượng JSON'}]);b.key=(/^Bearer (\S+)$/i.exec(req.headers.authorization||'')||[])[1]||''}
      if(u==='/api/ck'){if(!b||typeof b!=='object'||Array.isArray(b))return out([400,{success:false}]);b.key=(/^Apikey (\S+)$/i.exec(req.headers.authorization||'')||[])[1]||String(req.headers['secure-token']||'')}
      Promise.resolve(S.api(req.method,u,b,ip)).then(out,()=>out([500,{err:'server'}]))})});
  // Đường nối rảnh giữ 65 giây (mặc định 5 giây): đóng sớm quá thì lệnh gửi đúng lúc đó bị ngắt giữa chừng (ECONNRESET)
  srv.keepAliveTimeout=65e3;srv.headersTimeout=7e4;
  return new Promise(r=>srv.listen(port,host,()=>r({srv,S,port:srv.address().port,close:()=>new Promise(z=>{if(S.BD)S.BD.dong();srv.close(z)})})))}

module.exports={makeServer,listen,openDb,normPh};

// ---- Dòng lệnh
if(require.main===module){
  const E=process.env,file=E.NVC_DB||path.join(__dirname,'..','.nvc-data','nvc.db'),bdir=E.NVC_BACKUP||path.join(path.dirname(file),'sao-luu');
  const [cmd,...A]=process.argv.slice(2);
  const ask=(q,hide)=>new Promise(r=>{const rl=require('readline').createInterface({input:process.stdin,output:process.stdout,terminal:true});
    if(hide){rl._writeToOutput=s=>{if(s.startsWith(q))process.stdout.write(q);else if(/[\r\n]/.test(s))process.stdout.write('\n')}}
    rl.question(q,a=>{rl.close();r(a)})});
  (async()=>{
    if(cmd==='quan-tri'){if(!A[0]){console.log('Cách dùng: node server/nvc-server.js quan-tri <tên> [chu|kt|cs|dp]');process.exit(1)}
      const S=makeServer({file});const p1=E.NVC_PW||await ask('Mật khẩu mới (ít nhất 8 ký tự): ',true),p2=E.NVC_PW||await ask('Nhập lại mật khẩu: ',true);
      if(p1!==p2){console.log('Hai lần nhập chưa khớp.');process.exit(1)}
      try{console.log('Đã lưu tài khoản quản trị: '+S.admSet(A[0],p1,A[1]||'chu'))}catch(e){console.log(e.message);process.exit(1)}return}
    if(cmd==='tat-2-lop'){const S=makeServer({file}),u=String(A[0]||'').toLowerCase();if(!S.admList().some(a=>a.u===u)){console.log('Không có tài khoản: '+u);process.exit(1)}
      S.db.prepare('UPDATE adm SET totp=NULL WHERE u=?').run(u);S.db.prepare("INSERT INTO log(t,who,what,x) VALUES(?,?,?,?)").run(Date.now(),'dòng lệnh','Tắt mã 2 lớp',u);console.log('Đã tắt mã 2 lớp cho '+u+'. Lần sau đăng nhập chỉ cần mật khẩu.');return}
    if(cmd==='khoa-quan-tri'){makeServer({file}).admOff(A[0]||'');console.log('Đã khoá '+A[0]);return}
    if(cmd==='ds-quan-tri'){for(const a of makeServer({file}).admList())console.log(`${a.u}\t${a.role}\t${a.off?'đã khoá':'đang dùng'}`);return}
    if(cmd==='bao-tri'){const on=A[0]==='bat'?true:A[0]==='tat'?false:null;if(on==null){console.log('Cách dùng: nvc bao-tri bat [lời nhắn] · nvc bao-tri tat');process.exit(1)}
      const S=makeServer({file});S.maintSet(on,A.slice(1).join(' '),'dòng lệnh');console.log(on?'Đã bật chế độ bảo trì: app khách tạm không nhận đơn mới.':'Đã tắt chế độ bảo trì.');try{S.db.close()}catch(e){}return}
    if(cmd==='tu-kiem'){const os=require('os'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'nvc-tk-')),f=path.join(dir,'thu.db');let rc=1;
      try{const cnt=d=>{const o={};for(const t of TBL)try{o[t]=d.prepare('SELECT COUNT(*) n FROM rec WHERE tbl=? AND rec IS NOT NULL').get(t).n}catch(e){}return o};
        let c0={};if(fs.existsSync(file)){const {DatabaseSync}=require('node:sqlite'),d=new DatabaseSync(file,{readOnly:true});try{c0=cnt(d);d.exec("VACUUM INTO '"+f.replace(/'/g,"''")+"'")}finally{d.close()}}
        const L=await listen({port:0,file:f,push:false}),S=L.S,r=await fetch(`http://127.0.0.1:${L.port}/api/health`),h=await r.json(),c1=cnt(S.db),y=S.sync({toks:{},changes:[],since:0});
        const less=Object.keys(c0).filter(t=>(c1[t]||0)<c0[t]);
        if(!h.ok)throw new Error('máy chủ không trả lời đúng');if(less.length)throw new Error('mất dữ liệu ở bảng '+less.join(', '));if(y[0]!==200)throw new Error('đồng bộ trả về '+y[0]);
        console.log(`Đạt: máy chủ chạy được, đủ dữ liệu (đơn ${c1.orders||0}, khách ${c1.users||0}, tài xế ${c1.drivers||0})`);rc=0;await L.close().catch(()=>{});try{S.db.close()}catch(e){}}
      catch(e){console.log('Không đạt: '+(e&&e.message||e))}finally{fs.rmSync(dir,{recursive:true,force:true})}process.exit(rc)}
    if(cmd==='cap-nhat'||cmd==='quay-lai'){console.log('Lệnh nvc trên máy này cài từ bản cũ. Chạy một lần bằng root: sudo bash '+path.join(__dirname,'nvc-lich.sh'));process.exit(1)}
    if(cmd==='kiem-tra'){const S=makeServer({file,backupDir:bdir,push:false}),I={ok:'✓',warn:'!',bad:'✗',info:'·'},L=S.kiemTra({cron:process.env.NVC_CRON_DIR});for(const [lv,s] of L)console.log(I[lv]+' '+s);
      const n=L.filter(r=>r[0]==='bad').length;console.log(n?`\n${n} việc cần sửa. Xem thêm: thẻ Sức khoẻ hệ thống ở tab Bảo mật.`:'\nMọi thứ ổn.');process.exit(n?1:0)}
    if(cmd==='sao-luu'){console.log('Đã sao lưu: '+makeServer({file}).backup(bdir));return}
    // nvc thu-sao-luu-cu: giải nén thử một bản .db.gz ngẫu nhiên ngay (không chờ lịch hằng tuần) · thêm tên file để thử đúng bản đó · thêm "het" để thử mọi bản
    if(cmd==='sua-lich'){console.log('Lệnh nvc trên máy này cài từ bản cũ. Chạy một lần bằng root: sudo bash '+path.join(__dirname,'nvc-lich.sh')+'  (lần sau gõ: nvc sua-lich)');process.exit(1)}
    if(cmd==='thu-khoi-phuc'&&A[0]&&A[0].includes('/')){ // một file bất kỳ (vd. bản tải từ ngoài VPS về, đã giải mã): chỉ dựng thử, không ghi kết quả vào máy chủ
      if(!fs.existsSync(A[0])){console.log('Không thấy file '+A[0]);process.exit(1)}const S=makeServer({push:false}),r=S.runOn(path.resolve(A[0]),path.dirname(path.resolve(A[0])));
      for(const x of r.steps)console.log((x.ok?'  ✅ ':'  ❌ ')+x.n+' ('+x.ms+' ms)'+(x.m?': '+x.m:''));console.log(r.ok?'Khôi phục được.':'LỖI: '+r.steps.filter(x=>!x.ok).map(x=>x.n).join(', '));process.exit(r.ok?0:2)}
    if(cmd==='thu-khoi-phuc'){const S=makeServer({file,backupDir:bdir,push:false}),r=S.bakRun(true,A[0]||undefined);
      if(!r||r.none){console.log('Không có bản sao lưu '+(A[0]||'nào')+' trong '+bdir);process.exit(1)}
      console.log('Thử khôi phục '+r.name+':');for(const x of r.steps)console.log((x.ok?'  ✅ ':'  ❌ ')+x.n+' ('+x.ms+' ms)'+(x.m?': '+x.m:''));console.log(r.ok?'Khôi phục được.':'Có bước lỗi: đừng xoá bản sao lưu nào.');process.exit(r.ok?0:2)}
    if(cmd==='thu-sao-luu-cu'){const S=makeServer({file,backupDir:bdir,push:false});let L=[];try{L=fs.readdirSync(bdir).filter(x=>/\.db\.gz$/.test(x)).sort()}catch(e){}
      if(!L.length){console.log('Chưa có bản sao lưu nén nào trong '+bdir+' (bản cũ hơn bản mới nhất mới được nén)');process.exit(1)}
      const R=A[0]==='het'?L.map(n=>S.bakOld(true,n)):[S.bakOld(true,A[0]||undefined)];let bad=0;if(R[0].none){console.log('Không có '+A[0]+' trong '+bdir+'. Các bản nén: '+L.join(', '));process.exit(1)}
      for(const r of R){if(!r.ok)bad++;console.log((r.ok?'✅ ':'❌ ')+r.name+': '+(r.ok?'đọc được, '+r.msg:'HỎNG, '+r.msg));if(r.drop&&r.drop.length)console.log('   ⚠️ Dữ liệu đang chạy ít hơn bản này: '+r.drop.map(t=>t+' '+r.live[t]+'/'+r.cnt[t]).join(', '))}
      console.log(`Đã thử ${R.length}/${L.length} bản nén.`+(bad?` ${bad} bản hỏng: các bản khác vẫn dùng được; xem ổ đĩa (df -h).`:''));process.exit(bad?2:0)}
    if(cmd){console.log('Lệnh chưa đúng. Xem hướng dẫn ở đầu file server/nvc-server.js');process.exit(1)}
    const otp=E.NVC_OTP==='demo'?'show':'log',S=makeServer({origins:E.NVC_ORIGINS||'',file,backupDir:bdir,otp,site:E.NVC_SITE||'https://nvc68.com',log:s=>console.log(new Date().toISOString(),s)});
    const L=await listen({server:S,port:+E.NVC_PORT||8780,host:E.NVC_HOST||'127.0.0.1',static:E.NVC_STATIC||null});
    console.log(`Máy chủ NVC chạy ở http://${E.NVC_HOST||'127.0.0.1'}:${L.port} · dữ liệu: ${file} · mã OTP: ${otp==='show'?'HIỆN TRÊN MÀN HÌNH (chỉ chạy thử, ai biết số cũng đăng nhập được)':'không trả về app, quản trị xem ở trang quản lý'}`);
    setTimeout(()=>{try{S.bootNote()}catch(e){}},5e3);
    if(!S.admList().length)console.log('Chưa có tài khoản quản trị. Tạo bằng: node server/nvc-server.js quan-tri chu');
    const daily=()=>{try{S.clean();console.log('Đã sao lưu: '+S.backup(bdir))}catch(e){console.log('[LỖI] Sao lưu: '+e.message)}try{const c=S.bakCheck();if(c)console.log('Kiểm tra sao lưu: '+(c.ok?'đọc được, '+c.msg:'HỎNG, '+c.msg))}catch(e){}try{const k=S.bakRun();if(k&&!k.none)console.log('Thử khôi phục '+k.name+': '+(k.ok?'được, '+k.ms+' ms':'LỖI, '+k.steps.filter(x=>!x.ok).map(x=>x.n).join(', ')))}catch(e){}try{const o=S.bakOld();if(o)console.log('Thử giải nén '+o.name+': '+(o.ok?'đọc được, '+o.msg:'HỎNG, '+o.msg))}catch(e){}
      try{const z=S.staleSweep();if(z.length)console.log('Tự khoá tài khoản không dùng: '+z.join(', '))}catch(e){}
      try{S.offTestCheck()}catch(e){}try{S.staleCheck()}catch(e){}try{S.invEff()}catch(e){}
      try{const f=S.offCheck();if(f&&f.bad)console.log('Sao lưu ra ngoài VPS: '+(f.ok?'quá 2 ngày chưa gửi':'lỗi '+f.err))}catch(e){}
      S.certCheck().then(c=>{if(c)console.log('Chứng chỉ HTTPS: '+(c.err?'chưa đọc được ('+c.err+')':'còn '+c.days+' ngày'))}).catch(()=>{})};
    setInterval(()=>{try{S.nhacDon()}catch(e){console.log('[PUSH] '+e.message)}},4e3);setTimeout(daily,60e3);setInterval(daily,DAY);setInterval(()=>{try{S.holdSweep();S.homeSweep();S.cfgSweep();S.invSweep();S.atSweep();S.chSweep();S.daQuet();S.aiQuet();S.dnFlush().catch(e=>console.log('[WEBHOOK] '+e.message))}catch(e){console.log('[PUSH] '+e.message)}},30e3);
    const stop=()=>{L.close().then(()=>{try{S.db.close()}catch(e){}process.exit(0)})};process.on('SIGTERM',stop);process.on('SIGINT',stop);
  })();
}
