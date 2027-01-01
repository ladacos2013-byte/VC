// Kiểm thử máy chủ thật (server/nvc-server.js). Chạy: node tests/server.js (không cần mở máy chủ trước).
// Phần 1: quy tắc máy chủ (đăng nhập OTP, quản trị, ai thấy và sửa được gì, giành đơn, đối soát, giới hạn thử).
// Phần 2: chạy máy chủ thật phát luôn các trang, mở 3 trình duyệt riêng (khách, tài xế, quản trị) như 3 máy khác nhau:
//   app tự nhận máy chủ, bỏ dữ liệu mẫu; khách đặt đơn, tài xế ở máy khác thấy và nhận, khách thấy tài xế đã nhận, giao xong.
const {makeServer,listen}=require('../server/nvc-server.js');
let pass=0,fail=0;const ok=(c,m,x)=>{if(c){pass++;console.log('  ✓ '+m)}else{fail++;console.log('  ✗ '+m+(x!==undefined?' → '+JSON.stringify(x):''))}};
const fs=require('fs'),os=require('os'),path=require('path');

function rules(){console.log('1. Quy tắc máy chủ');
  let t=1e12;const S=makeServer({otp:'show',now:()=>t}),A=(p,b,ip='1.1.1.1')=>S.api('POST','/api/'+p,b,ip),sync=(toks,changes,since=0)=>A('sync',{toks,changes,since})[1];
  ok(S.api('GET','/api/health')[1].ok===true,'máy chủ trả lời health');
  S.admSet('chu','matkhau123','chu');S.admSet('ketoan','matkhau456','kt');
  let [c,r]=A('login',{role:'a',u:'chu',pw:'matkhau123'});ok(c===200&&r.tok&&r.ar==='chu','quản trị đăng nhập đúng mật khẩu');const ta=r.tok;
  ok(A('login',{role:'a',u:'ketoan',pw:'matkhau456'})[1].ar==='kt','nhân viên kế toán đăng nhập, máy chủ báo đúng vai trò');
  ok(A('login',{role:'a',u:'chu',pw:'sai'})[0]===401,'sai mật khẩu quản trị thì không vào được');
  for(let i=0;i<5;i++)A('login',{role:'a',u:'ketoan',pw:'x'},'2.2.2.2');ok(A('login',{role:'a',u:'ketoan',pw:'matkhau456'},'3.3.3.3')[0]===429,'sai 5 lần thì khoá tạm, đúng mật khẩu cũng chờ');
  ok(S.db.prepare("SELECT COUNT(*) n FROM log WHERE what LIKE 'Tạm khoá đăng nhập quản trị 15 phút%'").get().n>=1,'khoá đăng nhập quản trị: ghi nhật ký (kèm IP) để báo tài khoản chủ');
  t+=6*60000;ok(A('login',{role:'a',u:'ketoan',pw:'matkhau456'},'3.3.3.3')[0]===429,'mới 6 phút: vẫn khoá (khoá 15 phút)');
  t+=10*60000;ok(A('login',{role:'a',u:'ketoan',pw:'matkhau456'},'3.3.3.3')[0]===200,'hết 15 phút thì đăng nhập lại được');
  r=sync({a:ta},[{tbl:'drivers',key:'D1',rec:{id:'D1',n:'Minh',ph:'0901000001',veh:'bike',plate:'59-X1',lock:false,bank:{no:'123'},settle:[{id:'s0',a:50000,st:'Đã xác nhận'}]},base:0},
    {tbl:'drivers',key:'D2',rec:{id:'D2',n:'Hùng',ph:'0901000002',veh:'bike',plate:'51-H2',lock:false},base:0},{tbl:'drivers',key:'D3',rec:{id:'D3',n:'Lan',ph:'0901000003',veh:'bike',lock:true},base:0},
    {tbl:'promos',key:'GIAM10',rec:{code:'GIAM10',pct:10},base:0}]);
  ok(r.ok.length===4,'quản trị thêm tài xế và mã khuyến mãi');
  // OTP
  ok(A('otp',{ph:'0909999999',role:'d'})[0]===404,'số chưa đăng ký tài xế thì không gửi mã tài xế');
  ok(A('otp',{ph:'0901000003',role:'d'})[0]===403,'tài xế bị khoá thì không gửi mã');
  ok(A('otp',{ph:'123',role:'c'})[0]===400,'số điện thoại sai thì báo lỗi');
  [c,r]=A('otp',{ph:'0909123456',role:'c'});ok(c===200&&/^\d{6}$/.test(r.demo),'gửi mã OTP cho khách (chạy thử: trả mã để hiện trên màn hình)');let code=r.demo;
  ok(A('otp',{ph:'0909123456',role:'c'})[0]===429,'gửi lại mã trước 30 giây thì phải chờ');
  ok(A('login',{ph:'0909123456',code:code==='000000'?'111111':'000000',role:'c'})[1].err==='code','sai mã thì không vào được');
  [c,r]=A('login',{ph:'0909123456',code,role:'c'});ok(c===200&&r.tok&&r.id==='0909123456','đúng mã thì khách đăng nhập');const tc=r.tok;
  ok(A('login',{ph:'0909123456',code,role:'c'})[0]===400,'mã đã dùng không dùng lại được');
  t+=31000;[c,r]=A('otp',{ph:'0909123456',role:'c'});for(let i=0;i<5;i++)A('login',{ph:'0909123456',code:'999999'===r.demo?'888888':'999999',role:'c'});
  ok(A('login',{ph:'0909123456',code:r.demo,role:'c'})[1].err==='tries','sai mã 5 lần thì mã bị huỷ');
  t+=31000;[c,r]=A('otp',{ph:'0909123456',role:'c'});t+=6*60000;ok(A('login',{ph:'0909123456',code:r.demo,role:'c'})[1].err==='exp','mã quá 5 phút thì hết hạn');
  const dl=ph=>{const x=A('otp',{ph,role:'d'})[1];return A('login',{ph,code:x.demo,role:'d'})[1]};
  r=dl('0901000001');ok(r.id==='D1'&&r.own.length===1&&r.own[0].rec.bank,'tài xế đăng nhập, nhận ngay hồ sơ đầy đủ của mình');const t1=r.tok;const t2=dl('0901000002').tok;
  // Khách
  r=sync({c:tc},[{tbl:'users',key:'0909123456',rec:{ph:'0909123456',n:'Nguyễn Văn A'},base:0},{tbl:'orders',key:'VC1',rec:{id:'VC1',uid:'0909123456',s:0,manual:true,total:50000},base:0},
    {tbl:'promos',key:'FREE',rec:{code:'FREE',pct:100},base:0},{tbl:'users',key:'0912000000',rec:{ph:'0912000000',n:'Người khác'},base:0},{tbl:'orders',key:'VC9',rec:{id:'VC9',uid:'0912000000'},base:0}]);
  ok(r.ok.length===2&&r.rejected.length===3,'khách chỉ ghi được hồ sơ và đơn của mình (không tạo khuyến mãi, không sửa người khác)',{ok:r.ok.length,rej:r.rejected.map(x=>x.key)});
  const D=r.changes.filter(x=>x.tbl==='drivers');ok(D.length===3&&D.every(x=>!x.rec.bank&&!x.rec.settle),'khách thấy tài xế nhưng không thấy ngân hàng, đối soát');
  ok(r.changes.some(x=>x.key==='GIAM10'),'khách thấy mã khuyến mãi');
  const anon=sync({},[]);ok(!anon.changes.some(x=>x.tbl==='users'||x.tbl==='orders')&&anon.changes.some(x=>x.tbl==='drivers'),'chưa đăng nhập: không thấy đơn, khách hàng');
  const vs=r.ok.find(x=>x.key==='VC1').sv;
  // Tài xế giành đơn
  const r1=sync({d:t1},[]),r2=sync({d:t2},[]);
  ok(r1.changes.some(x=>x.key==='VC1')&&r2.changes.some(x=>x.key==='VC1'),'hai tài xế đều thấy đơn đang chờ');
  ok(!r1.changes.some(x=>x.tbl==='users'),'tài xế không thấy danh sách khách hàng');
  ok(r1.changes.find(x=>x.key==='D2').rec.bank===undefined&&r1.changes.find(x=>x.key==='D1').rec.bank,'tài xế thấy đủ hồ sơ của mình, không thấy ngân hàng tài xế khác');
  r=sync({d:t1},[{tbl:'orders',key:'VC1',rec:{id:'VC1',uid:'0909123456',s:1,dId:'D1',manual:true,total:50000},base:vs}],r1.cursor);ok(r.ok.length===1,'tài xế Minh nhận đơn trước');
  r=sync({d:t2},[{tbl:'orders',key:'VC1',rec:{id:'VC1',uid:'0909123456',s:1,dId:'D2',manual:true},base:vs}],r2.cursor);
  ok(r.conflicts.length===1&&r.conflicts[0].rec===null,'tài xế Hùng nhận muộn: đơn biến khỏi máy Hùng, không cướp được đơn');
  ok(S.dump().tables.orders.VC1.dId==='D1','đơn vẫn thuộc tài xế nhận trước');
  r=sync({d:t2},[{tbl:'orders',key:'VC1',rec:{id:'VC1',uid:'0909123456',s:1,dId:'D2'},base:S.dump().tables.orders.VC1._sv}]);ok(r.rejected.length===1&&r.rejected[0].rec===null,'gửi lại với số phiên bản mới cũng bị từ chối');
  r=sync({c:tc},[],0);ok(r.changes.find(x=>x.key==='VC1').rec.dId==='D1','khách thấy tài xế đã nhận đơn');
  // Hồ sơ tài xế: không tự mở khoá, không tự xác nhận đối soát
  const sv1=S.dump().tables.drivers.D1._sv;
  r=sync({d:t1},[{tbl:'drivers',key:'D1',rec:{id:'D1',n:'Minh',ph:'0999999999',veh:'van',plate:'59-X1',lock:false,on:true,settle:[{id:'s1',a:900000,st:'Đã xác nhận'}]},base:sv1}]);
  const fx=r.ok[0].rec;ok(fx&&fx.ph==='0901000001'&&fx.veh==='bike'&&fx.on===true,'tài xế bật nhận đơn được, không tự đổi số điện thoại, loại xe',fx);
  ok(fx.settle.find(x=>x.id==='s1').st==='Chờ xác nhận'&&fx.settle.find(x=>x.id==='s0'),'tài xế không tự xác nhận khoản trả nợ, không xoá được khoản cũ',fx.settle);
  // Ảnh khuôn mặt: chỉ thêm, không xoá; không tự đánh dấu đã chụp bắt đầu ca
  {const sv=()=>S.dump().tables.drivers.D1._sv,cu=()=>{const y={...S.dump().tables.drivers.D1};delete y._sv;return y},dk='2026-12-22';
   r=sync({d:t1},[{tbl:'drivers',key:'D1',rec:{...cu(),fvLog:[{t:t-1000,why:'Bắt đầu ca (bật nhận đơn)',ok:false,err:'Ảnh quá tối'}],fv:{day:dk,ok:[],fails:1}},base:sv()}]);
   r=sync({d:t1},[{tbl:'drivers',key:'D1',rec:{...cu(),fvLog:[],fv:{day:dk,ok:[],fails:0,inT:t}},base:sv()}]);
   let x=cu();ok(x.fvLog.length===1&&!x.fvLog[0].ok&&x.fv.fails===1&&!x.fv.inT,'tài xế không xoá được ảnh khuôn mặt cũ, không tự xoá số lần sai, không tự ghi đã chụp bắt đầu ca',{L:x.fvLog,fv:x.fv});
   r=sync({d:t1},[{tbl:'drivers',key:'D1',rec:{...cu(),fvLog:[{t:t-500,why:'Bắt đầu ca (bật nhận đơn)',ok:true},...cu().fvLog],fv:{day:dk,ok:[],fails:0,inT:t-500}},base:sv()}]);
   x=cu();ok(x.fvLog.length===2&&x.fv.inT===t-500&&x.fv.fails===0,'có ảnh mới đạt: ghi bắt đầu ca, xoá số lần sai',x.fv);
   r=sync({d:t1},[{tbl:'drivers',key:'D1',rec:{...cu(),fvLog:[{t:t+9e6,ok:true},...cu().fvLog],fvHist:[],fvAdm:{t:1,st:'Đúng người'}},base:sv()}]);
   x=cu();ok(x.fvLog.length===2&&!x.fvAdm,'không thêm ảnh ghi giờ tương lai, không tự ghi kết quả đối chiếu của NVC')}
  r=sync({d:t1},[{tbl:'drivers',key:'D2',rec:{id:'D2',n:'X'},base:S.dump().tables.drivers.D2._sv}]);ok(r.rejected.length===1,'tài xế không sửa được hồ sơ tài xế khác');
  // Chở người: khách 1 chuyến chưa xong, tài xế đang chở khách không nhận thêm
  const R=(id,o)=>({tbl:'orders',key:id,rec:{id,uid:'0909123456',kind:'ride',manual:true,s:0,total:25000,...o},base:0}),sv=k=>S.dump().tables.orders[k]._sv;
  ok(sync({c:tc},[R('R1')]).ok.length===1,'khách đặt chuyến chở người');
  r=sync({c:tc},[R('R2'),{tbl:'orders',key:'VC2',rec:{id:'VC2',uid:'0909123456',s:0,manual:true,total:30000,vt:1},base:0}]);
  {const v=k=>S.dump().tables.orders[k].vt;ok(v('VC1')===10&&v('VC2')===10,'cách chia tiền: máy chủ ghi VAT 10% cho đơn mới, khách hay tài xế gửi thiếu hoặc gửi mức khác đều không đổi được',[v('VC1'),v('VC2')])}
  ok(r.rejected.length===1&&r.rejected[0].key==='R2'&&r.ok.length===1,'chuyến chưa xong thì không đặt được chuyến thứ hai, đơn giao hàng vẫn được',r.rejected.map(x=>x.key));
  ok(sync({d:t1},[{...R('R1',{s:1,dId:'D1'}),base:sv('R1')}]).ok.length===1,'tài xế Minh nhận chuyến chở người');
  r=sync({d:t1},[{tbl:'orders',key:'VC2',rec:{id:'VC2',uid:'0909123456',s:1,dId:'D1',manual:true,total:30000},base:sv('VC2')}]);
  ok(r.rejected.length===1&&!S.dump().tables.orders.VC2.dId,'đang chạy chuyến chở người thì không nhận được cuốc khác');
  ok(sync({d:t1},[{...R('R1',{s:4,dId:'D1'}),base:sv('R1')}]).ok.length===1,'tài xế kết thúc chuyến');
  ok(sync({d:t1},[{tbl:'orders',key:'VC2',rec:{id:'VC2',uid:'0909123456',s:1,dId:'D1',manual:true,total:30000},base:sv('VC2')}]).ok.length===1,'kết thúc chuyến rồi thì nhận được cuốc tiếp theo');
  ok(sync({c:tc},[R('R3',{at:t+5*3600e3})]).ok.length===1,'chuyến cũ xong thì khách đặt được chuyến mới (hẹn giờ)');
  ok(sync({d:t2},[{...R('R3',{at:t+5*3600e3,s:1,dId:'D2'}),base:sv('R3')}]).ok.length===1,'tài xế Hùng nhận trước chuyến hẹn còn xa');
  sync({c:tc},[{tbl:'orders',key:'VC3',rec:{id:'VC3',uid:'0909123456',s:0,manual:true,total:30000},base:0}]);
  ok(sync({d:t2},[{tbl:'orders',key:'VC3',rec:{id:'VC3',uid:'0909123456',s:1,dId:'D2',manual:true,total:30000},base:sv('VC3')}]).ok.length===1,'chuyến hẹn còn xa không làm tài xế bận');
  // Thẻ hết hạn, khoá tài khoản
  ok(sync({c:'sai'},[]).bad[0]==='c','thẻ không đúng thì máy chủ báo để app đăng xuất');
  S.admOff('ketoan');ok(A('login',{role:'a',u:'ketoan',pw:'matkhau456'})[0]===403,'khoá tài khoản quản trị thì không đăng nhập được nữa');
  // Lưu bền, sao lưu
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nvc-')),f=path.join(dir,'nvc.db');
  {const X=makeServer({file:f});X.admSet('chu','matkhau123');X.sync({toks:{a:X.api('POST','/api/login',{role:'a',u:'chu',pw:'matkhau123'},'')[1].tok},changes:[{tbl:'promos',key:'A1',rec:{code:'A1'},base:0}]});
    const b=X.backup(path.join(dir,'sao-luu'));ok(fs.existsSync(b),'sao lưu ra file');X.db.close()}
  // Bản cũ hơn nén gzip, bản mới nhất để nguyên; giữ đủ số bản tính cả hai loại; khôi phục đọc được bản nén
  {let t=Date.UTC(2026,0,10,12);const bd=path.join(dir,'nen'),X=makeServer({file:path.join(dir,'nen.db'),backupDir:bd,now:()=>t}),zlib=require('zlib');X.admSet('chu','matkhau123');
   X.sync({toks:{a:X.api('POST','/api/login',{role:'a',u:'chu',pw:'matkhau123'},'')[1].tok},changes:Array.from({length:300},(_,i)=>({tbl:'orders',key:'Z'+i,rec:{id:'Z'+i,uid:'0909123456',from:i+' Lê Lợi, Quận 1',to:'Trần Phú',total:35000,s:4},base:0}))});
   for(let i=0;i<4;i++){X.backup(bd,3);t+=864e5}const L=fs.readdirSync(bd).sort();
   ok(L.join()==='nvc-2026-01-11.db.gz,nvc-2026-01-12.db.gz,nvc-2026-01-13.db','4 lần sao lưu, giữ 3: 2 bản cũ đã nén, bản mới nhất để nguyên',L);
   const raw=fs.statSync(path.join(bd,L[2])).size,gz=fs.statSync(path.join(bd,L[0])).size;ok(gz*4<raw,`bản nén nhỏ hơn 4 lần (${Math.round(raw/1024)} KB → ${Math.round(gz/1024)} KB)`);
   const un=path.join(dir,'giai-nen.db');fs.writeFileSync(un,zlib.gunzipSync(fs.readFileSync(path.join(bd,L[0]))));const {DatabaseSync}=require('node:sqlite'),Y=new DatabaseSync(un,{readOnly:true});
   ok(Y.prepare("SELECT COUNT(*) n FROM rec WHERE tbl='orders'").get().n===300,'giải nén bản cũ: đủ 300 đơn');Y.close();
   const c=X.bakCheck();ok(c&&c.ok&&c.name===L[2],'kiểm tra sao lưu vẫn đọc bản mới nhất (chưa nén)');ok(X.storInfo().bakN===3,'đếm số bản sao lưu tính cả bản nén');
   {const o=X.bakOld(true,()=>1);ok(o.ok&&o.name===L[1]&&o.n===300&&o.of===2,'thử giải nén một bản cũ: đọc được, đủ 300 đơn',o);ok(X.bakOld()===null,'mỗi tuần thử một lần: chưa tới hạn thì bỏ qua');
    fs.writeFileSync(path.join(bd,L[0]),'không phải gzip');const z=X.bakOld(true,()=>0);ok(!z.ok&&z.name===L[0]&&X.db.prepare("SELECT COUNT(*) n FROM log WHERE what='Bản sao lưu cũ bị hỏng'").get().n===1,'bản cũ hỏng: ghi nhật ký, báo chủ',z);
    ok(!fs.readdirSync(bd).some(x=>x.startsWith('.kiem-tra'))&&X.storInfo().old.name===L[0],'xoá file tạm sau khi thử; thẻ Sức khoẻ có kết quả lần thử gần nhất')
    ok(X.bakOld(true,L[1]).name===L[1]&&X.bakOld(true,'khong-co.db.gz').none===1,'thử đúng bản theo tên file; tên sai thì báo không có')
    {const q=x=>X.db.exec(x);q("CREATE TEMP TABLE bkx AS SELECT * FROM rec WHERE tbl='orders' AND rowid IN (SELECT rowid FROM rec WHERE tbl='orders' LIMIT 100)");q("DELETE FROM rec WHERE rowid IN (SELECT rowid FROM rec WHERE tbl='orders' LIMIT 100)");
     const z=X.bakOld(true,L[1]);ok(z.ok&&z.drop.join()==='orders'&&z.live.orders===200&&z.cnt.orders===300&&X.db.prepare("SELECT COUNT(*) n FROM log WHERE what='Dữ liệu đang chạy ít hơn bản sao lưu cũ'").get().n===1,'dữ liệu đang chạy ít hơn bản sao lưu cũ quá 20% (200/300 đơn): báo chủ, ghi nhật ký',z);
     q("INSERT INTO rec SELECT * FROM bkx");q("DROP TABLE bkx");ok(!X.bakOld(true,L[1]).drop.length,'đủ lại như bản cũ: hết báo')}
    // Thử khôi phục hoàn toàn: dựng máy chủ chạy thử từ bản mới nhất, đăng nhập, tải dữ liệu, xem đơn cũ, bảng giá, báo cáo
    {const k=X.bakRun(true);ok(k&&k.ok&&k.name===L[2]&&k.steps.length===6&&k.steps.every(x=>x.ok),'thử khôi phục hoàn toàn bản mới nhất: mở, đăng nhập, tải dữ liệu, xem đơn cũ, đọc bảng giá, tính báo cáo đều được',k);
     X.db.exec('CREATE TABLE thu_doi(x)');{const z=X.bakRun();ok(z&&z.ok,'cấu trúc dữ liệu vừa đổi: thử khôi phục ngay, không chờ 30 ngày',z);X.db.exec('DROP TABLE thu_doi');X.bakRun()}
     {const D=864e5,b=Math.floor(Date.now()/D)*D,c={cron:'/khong/co'},n=()=>X.db.prepare("SELECT COUNT(*) n FROM log WHERE what='Kiểm tra buổi sáng có lỗi'").get().n,h=x=>b+(x-7)*36e5;
      ok(X.mornSweep(h(6),c)===null&&n()===0,'trước 7 giờ sáng: chưa tự kiểm tra');const r=X.mornSweep(h(8),c);ok(r.some(x=>/thiếu nvc-watch/.test(x))&&n()===1&&X.mornSweep(h(12),c)===null,'sau 7 giờ: tự kiểm tra, có lỗi thì ghi nhật ký, báo chủ một lần',r);ok(X.mornSweep(h(8)+D,c)&&n()===2,'hôm sau kiểm tra lại')}
     ok(X.bakRun()===null&&X.storInfo().run.name===L[2],'mỗi tháng thử một lần; thẻ Sức khoẻ thấy kết quả lần thử');
     {const D=864e5,t0=k.t,n=()=>X.db.prepare("SELECT COUNT(*) n FROM log WHERE what='Thử khôi phục hằng tháng không chạy'").get().n;
      ok(!X.staleCheck(t0+30*D).length,'thử khôi phục mới chạy 30 ngày trước: chưa nhắc');const s1=X.staleCheck(t0+36*D),s2=X.staleCheck(t0+38*D),s3=X.staleCheck(t0+44*D);
      ok(s1.length===1&&s1[0].k==='vps'&&!s1[0].quiet&&s2[0].quiet&&!s3[0].quiet&&n()===2,'quá 35 ngày không thử khôi phục (mất lịch): báo chủ, nhắc lại mỗi tuần',{s1,s2,s3})}
     ok(!fs.readdirSync(bd).some(x=>/khoi-phuc/.test(x))&&!X.admList().some(a=>a.u==='kiem-tra-khoi-phuc')&&fs.readFileSync(path.join(bd,L[2])).length>0,'thử xong: xoá file tạm, không tạo tài khoản ở máy chủ thật, không sửa bản sao lưu');
     const bad='nvc-2026-01-01.db';fs.writeFileSync(path.join(bd,bad),'không phải sqlite');const z=X.bakRun(true,bad);
     ok(z&&!z.ok&&X.db.prepare("SELECT COUNT(*) n FROM log WHERE what='Thử khôi phục bản sao lưu thất bại'").get().n===1,'bản sao lưu không khôi phục được: ghi nhật ký, báo chủ',z&&z.steps);fs.unlinkSync(path.join(bd,bad));
     const r=require('child_process').spawnSync(process.execPath,['--disable-warning=ExperimentalWarning',path.join(__dirname,'..','server','nvc-server.js'),'thu-khoi-phuc'],{env:{...process.env,NVC_DB:path.join(bd,'..','cli.db'),NVC_BACKUP:bd},encoding:'utf8'});
     ok(r.status===0&&/✅ Tải toàn bộ dữ liệu/.test(r.stdout)&&/Khôi phục được\./.test(r.stdout),'lệnh nvc thu-khoi-phuc: in từng bước, thoát mã 0',r.stdout+r.stderr);
     const cli=f=>require('child_process').spawnSync(process.execPath,['--disable-warning=ExperimentalWarning',path.join(__dirname,'..','server','nvc-server.js'),'thu-khoi-phuc',f],{env:{...process.env,NVC_DB:path.join(bd,'..','cli2.db'),NVC_BACKUP:bd},encoding:'utf8'});
     const g=path.join(dir,'tai-ve.db');fs.copyFileSync(path.join(bd,L[2]),g);const r1=cli(g);fs.writeFileSync(g,'hỏng');const r2=cli(g);
     ok(r1.status===0&&/Khôi phục được/.test(r1.stdout)&&r2.status===2&&/❌ Mở bản sao lưu|❌ Đăng nhập/.test(r2.stdout)&&!fs.readdirSync(dir).some(x=>/khoi-phuc/.test(x)),'nvc thu-khoi-phuc <file> (bản tải từ ngoài VPS về): dựng thử file bất kỳ; file hỏng thì thoát mã 2',r1.stdout+r2.stdout)}
    {const r=require('child_process').spawnSync(process.execPath,['--disable-warning=ExperimentalWarning',path.join(__dirname,'..','server','nvc-server.js'),'thu-sao-luu-cu','het'],{env:{...process.env,NVC_DB:path.join(bd,'..','cli.db'),NVC_BACKUP:bd},encoding:'utf8'});
     ok(r.status===2&&/❌ .*HỎNG/.test(r.stdout)&&/✅ .*đọc được, 300 đơn/.test(r.stdout)&&/Đã thử 2\/2 bản nén\. 1 bản hỏng/.test(r.stdout),'lệnh nvc thu-sao-luu-cu het: thử mọi bản nén, in bản nào hỏng, thoát mã 2',r.stdout+r.stderr)}}
   const sh=fs.readFileSync(path.join(__dirname,'..','server','nvc-restore.sh'),'utf8');ok(/1f8b/.test(sh)&&/gzip -dc/.test(sh),'lệnh khôi phục nhận ra file nén và giải nén trước');X.db.close()}
  {const X=makeServer({file:f});ok(X.dump().tables.promos.A1&&X.dump().seq===1,'khởi động lại máy chủ vẫn còn dữ liệu');X.db.close()}
  fs.rmSync(dir,{recursive:true,force:true})}

async function browser(){console.log('2. Ba máy dùng chung máy chủ thật');
  const {chromium}=require('playwright');
  const L=await listen({port:0,static:path.join(__dirname,'..'),otp:'show'}),U=`http://127.0.0.1:${L.port}/`,S=L.S;
  S.admSet('chu','matkhau123','chu');
  const b=await chromium.launch(),E=[];
  const ctx=async()=>{const c=await b.newContext({viewport:{width:390,height:844}});await require('./gates-off.js')(c);await c.addInitScript(()=>{for(const k of ['vc_tour_c','vc_tour_d'])localStorage.setItem(k,'1')});return c};
  const pg=async(f,w)=>{const c=await ctx(),p=await c.newPage();p.on('pageerror',e=>E.push(f+': '+e.message));await p.goto(U+f);await p.waitForTimeout(w||2500);return p};
  const until=(p,fn,arg,ms=12000)=>p.waitForFunction(fn,arg,{timeout:ms,polling:200}).then(()=>true,()=>false);
  try{
    // Quản trị: đăng nhập tài khoản máy chủ, thêm tài xế (máy chủ chưa có tài xế mẫu nào)
    const a=await pg('admin.html');
    ok(await a.evaluate(()=>VC.srv.on&&VC.drivers().length===0&&VC.orders().length===0),'trang quản trị tự nhận máy chủ, bỏ dữ liệu mẫu');
    await a.fill('#pu','chu');await a.fill('#pw','sai-mat-khau');await a.click('#pgo');ok(await until(a,()=>/chưa đúng/.test(document.querySelector('#pe').textContent)),'sai mật khẩu máy chủ thì báo lỗi');
    await a.fill('#pw','matkhau123');await a.click('#pgo');ok(await until(a,()=>!document.querySelector('#gate')||document.querySelector('#gate').classList.contains('hide')),'quản trị đăng nhập bằng tài khoản máy chủ');
    ok(await a.evaluate(()=>document.querySelector('#pSec').classList.contains('hide')),'đăng nhập xong không tự nhảy sang tab Bảo mật');
    await a.evaluate(()=>{const b=[...document.querySelectorAll('#tabs button')].find(x=>/Bảo mật/.test(x.textContent));b&&b.click()});ok(await until(a,()=>/Tài khoản quản trị trên máy chủ/.test(document.querySelector('#pSec').textContent)&&!document.querySelector('#sgo1')),'tab Bảo mật: chỉ hướng dẫn tài khoản máy chủ, không còn ô mật khẩu cũ');
    await a.evaluate(()=>{const D=VC.drivers();D.push({id:'D1',n:'Minh',ph:'0901000001',plate:'59-X1 234.56',veh:'bike',on:true,lock:false,yr:2016});VC.saveDrivers(D)});
    ok(await until(a,()=>VC.sync.status().pending===0),'tài xế quản trị thêm đã lên máy chủ');ok(!!S.dump().tables.drivers.D1,'máy chủ có tài xế mới');
    // Đơn 90 ngày không ai sửa: quản trị đồng bộ không tải về, bấm "Tải hết đơn cũ" mới có
    {const tk=S.api('POST','/api/login',{role:'a',u:'chu',pw:'matkhau123'},'9.9.9.9')[1].tok,ot=Date.now()-90*864e5;
     S.api('POST','/api/sync',{toks:{a:tk},since:0,changes:[{tbl:'orders',key:'OLD1',base:0,rec:{id:'OLD1',t:ot,uid:'0909000111',sn:'Khách cũ',from:'12 Phố Cũ',to:'34 Ngõ Xưa',total:30000,s:4,ts:[ot,ot,ot,ot,ot],lines:[['Cước',30000]],pay:'Tiền mặt',veh:'Xe máy'}}]});
     S.db.prepare("UPDATE rec SET t=? WHERE tbl='orders' AND key='OLD1'").run(ot);
     await a.evaluate(()=>VC.sync.now());ok(await a.evaluate(()=>!VC.orders().some(o=>o.id==='OLD1')),'quản trị đồng bộ: không tải đơn 90 ngày không ai sửa');
     await a.click('[data-tab="ord"]');await a.waitForSelector('#oldBox');await a.click('[data-old="all"]');
     ok(await until(a,()=>VC.orders().some(o=>o.id==='OLD1')&&/Đã tải 1 đơn cũ/.test(document.body.textContent)),'bấm "Tải hết đơn cũ": đơn cũ về máy, báo số đơn đã tải');
     ok(await a.evaluate(()=>VC.sync.status().pending===0),'đơn cũ tải về không bị gửi ngược lên máy chủ')}
    // Tab Báo cáo nhắc khi máy còn thiếu đơn cũ trên máy chủ, bấm tải hết
    {const tk=S.api('POST','/api/login',{role:'a',u:'chu',pw:'matkhau123'},'9.9.9.9')[1].tok,ot=Date.now()-120*864e5;
     S.api('POST','/api/sync',{toks:{a:tk},since:0,changes:['OLD2','OLD3'].map(k=>({tbl:'orders',key:k,base:0,rec:{id:k,t:ot,uid:'0909000111',sn:'Khách cũ',from:'1 Phố Cũ',to:'2 Ngõ Xưa',total:30000,s:4,ts:[ot,ot,ot,ot,ot],lines:[],pay:'Tiền mặt',veh:'Xe máy'}}))});
     S.db.prepare("UPDATE rec SET t=? WHERE tbl='orders' AND key IN ('OLD2','OLD3')").run(ot);
     await a.click('[data-tab="rep"]');ok(await until(a,()=>/còn thiếu khoảng 2 đơn cũ/.test(document.querySelector('#oldRep')?.textContent||'')),'tab Báo cáo: nhắc máy còn thiếu 2 đơn cũ, báo cáo dài ngày có thể thiếu');
     await a.click('#oldRepGo');ok(await until(a,()=>VC.orders().some(o=>o.id==='OLD3')&&!document.querySelector('#oldRep')),'bấm Tải hết đơn cũ ở tab Báo cáo: đơn về máy, hết nhắc')}
    // Bảng giá lưu trên máy chủ: chủ sửa ở tab Bảng giá, bấm Lưu lên máy chủ; app tài xế mở lại dùng giá mới (không cần GitHub)
    {await a.click('[data-tab="price"]');await a.waitForSelector('[data-p="veNha.ngayToiDa"]');await a.fill('[data-p="veNha.ngayToiDa"]','123000');await a.dispatchEvent('[data-p="veNha.ngayToiDa"]','change');
     await a.click('#saveBtn');await a.waitForSelector('#cfgSrv:visible');await a.click('#cfgSrv');
     ok(await until(a,()=>/Đã lưu lên máy chủ \(\d+ mục đổi\)/.test(document.body.textContent)),'chủ bấm "Lưu lên máy chủ, áp dụng ngay": báo đã lưu, số mục đổi');
     const kc=JSON.parse(S.db.prepare("SELECT v FROM kv WHERE k='excfg'").get().v);ok(kc.cfg.veNha.ngayToiDa===123000&&kc.by==='chu','máy chủ giữ bảng giá mới, ghi ai lưu');
     const d2=await pg('driver.html',1500);ok(await until(d2,()=>VC.EX.veNha.ngayToiDa===123000),'app tài xế mở lại: dùng giá trên máy chủ',await d2.evaluate(()=>VC.EX.veNha));
     ok(await d2.evaluate(async()=>(await (await fetch('gia-cuoc.json',{cache:'no-store'})).json()).veNha.ngayToiDa)===123000,'trang tải gia-cuoc.json nhận bản đã ghép với bảng giá máy chủ');await d2.context().close();
     ok(await until(a,()=>/Đang dùng bảng giá lưu trên máy chủ lúc .+, bởi chu\. Khác file gia-cuoc\.json ở 1 mục: veNha/.test(document.querySelector('#cfgNow')?.textContent||'')),'tab Bảng giá: ghi đang dùng bảng giá máy chủ, ai lưu, khác file ở mục nào',await a.evaluate(()=>document.querySelector('#cfgNow')?.textContent));
     await a.fill('[data-p="veNha.ngayToiDa"]','124000');await a.dispatchEvent('[data-p="veNha.ngayToiDa"]','change');await a.click('#saveBtn');await a.click('#cfgSrv');
     ok(await until(a,()=>!!document.querySelector('#cfgUndo')),'lưu lần hai: có nút Quay lại bản trước');a.once('dialog',x=>x.accept());await a.click('#cfgUndo');
     ok(await until(a,()=>/Đang dùng bảng giá lưu trên máy chủ/.test(document.querySelector('#cfgNow')?.textContent||'')&&!document.querySelector('#cfgUndo')&&VC.EX.veNha.ngayToiDa===123000,null,10000),'bấm Quay lại bản trước: trang mở lại, dùng 123.000 đ',await a.evaluate(()=>VC.EX.veNha.ngayToiDa));
     // Ô sai: không cho lưu, viền đỏ ô đó, liệt kê lỗi
     await a.waitForSelector('[data-p="xe.bike.giaMoiKm"]');await a.fill('[data-p="xe.bike.giaMoiKm"]','-100');await a.dispatchEvent('[data-p="xe.bike.giaMoiKm"]','input');await a.click('#saveBtn');
     ok(await until(a,()=>!document.querySelector('#cfgBad').classList.contains('hide')&&document.querySelector('[data-p="xe.bike.giaMoiKm"]').getAttribute('aria-invalid')==='true'&&document.querySelector('#out').classList.contains('hide')),'ô giá âm: không cho lưu, viền đỏ ô đó, liệt kê chỗ sai',await a.evaluate(()=>document.querySelector('#cfgBad').textContent.slice(0,160)));
     // Sửa lại đúng (tăng giá mỗi km): bảng xem trước cước 3, 5, 10 km trước → sau
     const c3=await pg('index.html',1500);const k0=await c3.evaluate(()=>VC.custCfg().xe.bike.giaMoiKm);
     await a.fill('[data-p="xe.bike.giaMoiKm"]',String(k0+1000));await a.dispatchEvent('[data-p="xe.bike.giaMoiKm"]','input');await a.click('#saveBtn');
     ok(await until(a,()=>document.querySelector('#cfgBad').classList.contains('hide')&&/Xe máy/.test(document.querySelector('#fareDiff')?.textContent||'')),'sửa đúng: hết báo lỗi; bảng xem trước cước trước → sau cho loại xe vừa đổi',await a.evaluate(()=>document.querySelector('#cfgDiff')?.textContent.slice(0,200)));
     ok(/3 km/.test(await a.textContent('#fareDiff'))&&/\(\+[\d,]+%\)/.test(await a.textContent('#fareDiff')),'bảng xem trước ghi cước 3, 5, 10 km và phần trăm tăng');
     // App khách đang mở: lần đồng bộ sau nhận giá mới, tính lại, không cần mở lại app
     await a.click('#cfgSrv');await until(a,()=>/Đã lưu lên máy chủ/.test(document.body.textContent));await c3.fill('#to','');await c3.dispatchEvent('#to','input');await c3.evaluate(()=>VC.srv.cfgChk()); // chưa có giá đang báo (xoá điểm đến): tính lại ngay. Khách chưa đăng nhập: lần hỏi định kỳ (5 phút) hoặc khi quay lại app
     ok(await until(c3,k=>VC.custCfg().xe.bike.giaMoiKm===k,k0+1000,10000),'app khách đang mở: nhận bảng giá mới ngay sau lần đồng bộ kế (không cần mở lại)',await c3.evaluate(()=>VC.custCfg().xe.bike.giaMoiKm));
     ok(await until(c3,()=>/Bảng giá vừa cập nhật/.test(document.body.textContent)),'app khách đang ở màn đặt đơn: báo "Bảng giá vừa cập nhật"');
     // Khách đang xem giá: bảng giá đổi thì giữ giá đã báo 10 phút
     await c3.fill('#from','Chợ Bến Thành, Quận 1');await c3.fill('#to','Landmark 81, Bình Thạnh');await c3.dispatchEvent('#to','input');await c3.keyboard.press('Escape');
     ok(await until(c3,()=>!document.getElementById('go').disabled),'khách nhập điểm đi, điểm đến: có giá, bấm Đặt được');const k1=await c3.evaluate(()=>VC.custCfg().xe.bike.giaMoiKm),F='[data-p="xe.bike.giaMoiKm"]';
     // Tính lại đơn thật trên máy quản trị theo giá mới
     await a.evaluate(()=>{const L=VC.orders();for(let i=0;i<3;i++)L.unshift({id:'RD'+i,t:Date.now()-i*36e5,s:4,vid:'bike',km:4+i,total:30000,from:'a',to:'b',drops:['b']});VC.saveOrders(L)});
     await a.fill(F,String(k1+500));await a.dispatchEvent(F,'input');await a.click('#saveBtn');
     ok(await until(a,()=>/Tính lại \d+ đơn gần nhất theo giá mới: cước .+ → .+ \(\+[\d,]+%\)\. Đổi nhiều nhất: \S+ \(\+/.test(document.querySelector('#realDiff')?.textContent||'')),'xem trước: tính lại các đơn gần nhất theo giá mới, ghi tổng chênh lệch và đơn đổi nhiều nhất',await a.evaluate(()=>document.querySelector('#realDiff')?.textContent));
     ok(/^Theo loại xe: .+ \+[\d,]+%.*Theo khu: .+ \+[\d,]+%.*Giờ (cao điểm|thường) \+[\d,]+%/.test(await a.evaluate(()=>document.querySelector('#realGrp')?.textContent||'')),'xem trước: nhóm đổi nhiều nhất theo loại xe, theo khu, giờ cao điểm với giờ thường',await a.evaluate(()=>document.querySelector('#realGrp')?.textContent));
     await a.click('#cfgSrv');await until(a,()=>/Đã lưu lên máy chủ/.test(document.body.textContent));await c3.evaluate(()=>VC.srv.cfgChk());
     ok(await until(c3,()=>!document.getElementById('cfgHold').classList.contains('hide')&&/Giá đang báo được giữ tới \d\d:\d\d/.test(document.getElementById('cfgHold').textContent)),'khách đang xem giá: báo bảng giá vừa cập nhật, giá đang báo được giữ tới giờ nào');
     ok(await c3.evaluate(k=>VC.custCfg().xe.bike.giaMoiKm===k&&VC.custHold().until-Date.now()>9*6e4,k1),'trong 10 phút giữ giá: vẫn tính theo giá cũ (đơn đặt lúc này ghi mốc bảng giá cũ)');
     await c3.evaluate(()=>VC.custHoldEnd());ok(await c3.evaluate(k=>VC.custCfg().xe.bike.giaMoiKm===k&&document.getElementById('cfgHold').classList.contains('hide'),k1+500)&&await until(c3,()=>/Cước đã tính theo bảng giá mới/.test(document.body.textContent)),'hết 10 phút: tính theo giá mới, báo khách');await c3.context().close();
     // Hẹn giờ áp dụng bảng giá
     await a.fill(F,String(k1+700));await a.dispatchEvent(F,'input');await a.click('#saveBtn');
     await a.fill('#cfgAt',await a.evaluate(()=>{const d=new Date(Date.now()+2*36e5+3e5),p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`}));await a.click('#cfgAtGo');
     ok(await until(a,()=>/Bảng giá mới áp dụng sau 2 giờ \d+ phút, lúc .+\. Hẹn bởi chu/.test(document.querySelector('#cfgNext')?.textContent||'')),'hẹn giờ áp dụng: đầu tab Bảng giá ghi còn bao lâu, ai hẹn',await a.evaluate(()=>document.querySelector('#cfgNow')?.textContent.slice(0,200)));
     ok(/· cước \+[\d,]+%/.test(await a.textContent('#cfgNext'))&&/Trước giờ áp dụng 1 giờ, máy chủ nhắc chủ và báo tài xế/.test(await a.textContent('#cfgNext')),'bảng giá hẹn giờ: ghi mức đổi cước tính trên đơn gần đây, báo trước sẽ nhắc');
     {const c4=await pg('index.html',1500);ok(await until(c4,()=>!document.getElementById('cfgSoon').classList.contains('hide')&&/^⏰ Từ .+ cước tăng khoảng [\d,]+%\. Đặt trước giờ đó vẫn tính giá hiện tại\.$/.test(document.getElementById('cfgSoon').textContent),null,10000),'app khách: báo trước từ mấy giờ cước tăng khoảng bao nhiêu',await c4.evaluate(()=>document.getElementById('cfgSoon').textContent));await c4.evaluate(()=>{setSvc('ride');VC.custSoon()});ok(/Đặt chuyến hẹn giờ ngay$/.test(await c4.textContent('#cfgSoon')),'thẻ Đi xe: có thêm nút đặt chuyến hẹn giờ ngay');await c4.context().close()}
     // Đơn ghi bảng giá đã dùng: tab Đơn hàng hiện giờ lưu, người lưu
     {const T0=await a.evaluate(async()=>(await VC.srv.cfgInfo()).t);await a.evaluate(t=>{const L=VC.orders();L.unshift({id:'CT1',t:Date.now(),s:4,cfgT:t,from:'a',to:'b',drops:['b'],total:31000,uid:'0909123456'},{id:'CT0',t:Date.now()-1000,s:4,cfgT:0,from:'a',to:'b',drops:['b'],total:30000,uid:'0909123456'});VC.saveOrders(L)},T0);
      await a.click('[data-tab="ord"]');ok(await until(a,()=>/^Giá: bảng lưu .+ · chu$/.test(document.querySelector('[data-cfgt]:not([data-cfgt="0"])')?.textContent||'')&&/Giá: file gia-cuoc\.json/.test(document.querySelector('[data-cfgt="0"]')?.textContent||'')),'tab Đơn hàng: mỗi đơn ghi tính theo bảng giá lưu lúc nào, bởi ai (hoặc file gia-cuoc.json)',await a.evaluate(()=>[...document.querySelectorAll('[data-cfgt]')].slice(0,2).map(e=>e.textContent)));
      await a.evaluate(()=>VC.saveOrders(VC.orders().filter(o=>!/^CT\d$/.test(o.id))));await a.click('[data-tab="price"]')}
     // Bảng giá tạm: lưu kèm giờ quay về, đầu tab ghi tự quay về lúc nào
     {const F='[data-p="veNha.ngayToiDa"]';await a.fill(F,'125000');await a.dispatchEvent(F,'input');await a.click('#saveBtn');await a.waitForSelector('#cfgSrv:visible');
      await a.fill('#cfgUntil',await a.evaluate(()=>{const d=new Date(Date.now()+5*36e5),p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`}));await a.click('#cfgSrv');
      ok(await until(a,()=>/Đã lưu bảng giá tạm\. Tự quay về bảng giá cũ lúc/.test(document.body.textContent)&&/↩ Đang dùng bảng giá tạm: tự quay về bảng giá cũ sau [45] giờ \d+ phút/.test(document.querySelector('#cfgBack')?.textContent||''),null,8000),'bảng giá tạm: lưu kèm giờ quay về, đầu tab Bảng giá ghi còn bao lâu',await a.evaluate(()=>document.querySelector('#cfgNow')?.textContent))}
     // Tab Điều phối: công tắc tự mời (máy chủ)
     await a.click('[data-tab="disp"]');await a.waitForSelector('#autoInv');await a.click('#autoInv');ok(await until(a,()=>/Đã bật tự mời tài xế/.test(document.body.textContent))&&await a.evaluate(async()=>(await VC.srv.adm('autoinv',{})).on===true),'tab Điều phối: bật Tự mời tài xế, máy chủ ghi nhận');
     await a.click('#autoInv');await until(a,()=>/Đã tắt tự mời tài xế/.test(document.body.textContent));
     await until(a,()=>!!VC.repM());await a.waitForTimeout(300);await a.fill('#aiMax','12');await a.fill('#aiH0','8');await a.fill('#aiH1','20');await a.click('#aiSave');ok(await until(a,()=>/Đã lưu: tối đa 12 lời mời mỗi ngày, từ 8:00 tới 20:00/.test(document.body.textContent))&&await a.evaluate(async()=>{const r=await VC.srv.adm('autoinv',{});return r.max===12&&r.h0===8&&r.h1===20&&!r.on}),'tab Điều phối: lưu tối đa lời mời mỗi ngày và khung giờ mời');await a.click('[data-tab="price"]');await a.waitForSelector('#cfgNextX');
     a.once('dialog',x=>x.accept());await a.click('#cfgNextX');ok(await until(a,()=>!!document.querySelector('#cfgNow:not(.hide)')&&!document.querySelector('#cfgNext'),null,10000),'bấm Huỷ hẹn giờ: hết bản chờ')}
    // Tài xế
    const d=await pg('driver.html');
    ok(await d.evaluate(()=>VC.srv.on&&VC.settings().sim===false),'app tài xế nhận máy chủ');
    await d.fill('#ph','0901000002');await d.click('#go');ok(await until(d,()=>/chưa đăng ký/.test(document.querySelector('#er').textContent)),'số chưa đăng ký thì máy chủ báo chưa là tài xế');
    await d.fill('#ph','0901000001');await d.click('#go');await d.waitForSelector('#demoOtp');await d.fill('#otp',await d.textContent('#demoOtp'));
    ok(await until(d,()=>/Minh/.test(document.querySelector('#who').textContent)),'tài xế đăng nhập bằng mã máy chủ gửi');
    // Khách đặt đơn
    const c=await pg('index.html');ok(await until(c,()=>VC.srv.on&&VC.drivers().length===1&&!VC.drivers()[0].bank),'app khách thấy tài xế từ máy chủ');
    ok(await c.evaluate(()=>![...document.querySelectorAll('#pay option')].some(o=>o.value==='Ví NVC')),'chạy thật: chưa cho trả bằng Ví NVC (ví còn là mô phỏng)');
    await c.evaluate(()=>VC.buoc.di(3));await c.fill('#rn0','Trần B');await c.fill('#rp0','0912345678');await c.click('#go');await c.waitForTimeout(400);
    await c.fill('#lgPh','0909123456');await c.click('#lgGo');await c.waitForSelector('#demoOtp');await c.fill('#otpIn',await c.textContent('#demoOtp'));
    await c.waitForSelector('#suN',{timeout:8000}).catch(()=>{});if(await c.locator('#suN').count()){await c.fill('#suN','Nguyễn Văn A');await c.click('#suGo')}
    ok(await until(c,()=>VC.orders().length===1&&VC.sync.status().pending===0),'khách đặt đơn, đơn lên máy chủ');
    const id=await c.evaluate(()=>VC.orders()[0].id);ok(S.dump().tables.orders[id]&&S.dump().tables.users['0909123456'],'máy chủ có đơn và hồ sơ khách');
    // Tài xế ở máy khác thấy đơn mới và nhận
    await d.click('[data-t="new"]').catch(()=>{});
    ok(await until(d,id=>!!document.querySelector(`[data-take="${id}"]`),id,15000),'tài xế ở máy khác thấy đơn mới');
    await d.click(`[data-take="${id}"]`);ok(await until(c,id=>VC.stage(VC.orders().find(x=>x.id===id))===1,id,15000),'khách thấy tài xế đã nhận đơn');
    await d.click('[data-t="run"]').catch(()=>{});
    await d.click(`[data-step="${id}"]`);await d.waitForTimeout(400);await d.click(`[data-step="${id}"]`);await d.waitForTimeout(400);
    const otp=await c.evaluate(id=>VC.orders().find(x=>x.id===id).otp[0],id);await d.fill(`#c_${id}_0`,otp);await d.click('[data-chk]');await d.waitForTimeout(300);await d.click(`[data-step="${id}"]`).catch(()=>{});
    ok(await until(c,id=>VC.stage(VC.orders().find(x=>x.id===id))===4,id,15000),'tài xế giao xong, khách thấy đơn hoàn tất');
    ok(await until(a,id=>VC.orders().some(x=>x.id===id&&VC.stage(x)===4),id,15000),'quản trị thấy đơn hoàn tất');
    // Đăng xuất: xoá dữ liệu trên máy, máy chủ vẫn giữ
    await c.evaluate(()=>VC.srv.logout('c'));ok(await until(c,()=>VC.orders().length===0&&!VC.srv.has('c')),'khách đăng xuất: máy này không còn đơn của khách');
    ok(!!S.dump().tables.orders[id],'máy chủ vẫn giữ đơn');
  }finally{await b.close();await L.close()}
  ok(E.length===0,'không có lỗi JavaScript trên trang',E)}

// Thông báo đẩy: giả làm điện thoại (khoá p256dh + auth), giải mã nội dung máy chủ gửi, kiểm tra chữ ký VAPID
async function push(){console.log('3. Thông báo đẩy đơn mới tới điện thoại tài xế');
  const crypto=require('crypto'),PU=require('../server/nvc-push.js'),hk=(a,b,c,n)=>Buffer.from(crypto.hkdfSync('sha256',b,a,c,n));
  const phone=()=>{const e=crypto.createECDH('prime256v1');e.generateKeys();const auth=crypto.randomBytes(16);
    return {e,auth,sub:{endpoint:'https://fcm.googleapis.com/fcm/send/'+crypto.randomBytes(8).toString('hex'),keys:{p256dh:e.getPublicKey().toString('base64url'),auth:auth.toString('base64url')}}}};
  const dec=(ph,buf)=>{const salt=buf.subarray(0,16),n=buf[20],as=buf.subarray(21,21+n),ct=buf.subarray(21+n),ua=ph.e.getPublicKey();
    const ikm=hk(ph.auth,ph.e.computeSecret(as),Buffer.concat([Buffer.from('WebPush: info\0'),ua,as]),32);
    const d=crypto.createDecipheriv('aes-128-gcm',hk(salt,ikm,Buffer.from('Content-Encoding: aes128gcm\0'),16),hk(salt,ikm,Buffer.from('Content-Encoding: nonce\0'),12));
    d.setAuthTag(ct.subarray(ct.length-16));const pt=Buffer.concat([d.update(ct.subarray(0,ct.length-16)),d.final()]);return JSON.parse(pt.subarray(0,pt.length-1).toString())};
  let t=1e12,code=201;const got=[],log=[];
  const S=makeServer({otp:'show',now:()=>t,pushLog:log,pushFetch:async(u,o)=>{got.push({u,o});return {status:code}}}),A=(p,b)=>S.api('POST','/api/'+p,b,'1.1.1.1'),sync=(toks,changes)=>A('sync',{toks,changes,since:0})[1];
  const pk=S.api('GET','/api/health')[1].pk;ok(PU.ub(pk).length===65,'máy chủ có khoá công khai VAPID cho app');
  S.admSet('chu','matkhau123');const ta=A('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok;
  sync({a:ta},[{tbl:'drivers',key:'D1',rec:{id:'D1',n:'Minh',ph:'0901000001',veh:'bike',on:true},base:0},{tbl:'drivers',key:'D2',rec:{id:'D2',n:'Hùng',ph:'0901000002',veh:'c4',on:true},base:0},
    {tbl:'drivers',key:'D3',rec:{id:'D3',n:'Tú',ph:'0901000003',veh:'bike',on:false},base:0}]);
  const dl=ph=>{const x=A('otp',{ph,role:'d'})[1];return A('login',{ph,code:x.demo,role:'d'})[1].tok};
  const P1=phone(),P2=phone(),P3=phone(),t1=dl('0901000001'),t2=dl('0901000002'),t3=dl('0901000003');
  ok(A('push',{toks:{d:t1},sub:P1.sub})[1].ok&&A('push',{toks:{d:t2},sub:P2.sub})[1].ok&&A('push',{toks:{d:t3},sub:P3.sub})[1].ok,'tài xế đăng ký nhận thông báo đẩy');
  ok(A('push',{toks:{},sub:P1.sub})[0]===401,'chưa đăng nhập tài xế thì không đăng ký được');
  ok(A('push',{toks:{d:t1},sub:{...P1.sub,endpoint:'https://127.0.0.1/x'}})[0]===400,'địa chỉ nhận lạ (không phải máy chủ thông báo của trình duyệt) bị từ chối');
  const x=A('otp',{ph:'0909123456',role:'c'})[1],tc=A('login',{ph:'0909123456',code:x.demo,role:'c'})[1].tok;
  sync({c:tc},[{tbl:'orders',key:'VC7',rec:{id:'VC7',uid:'0909123456',kind:'ride',vid:'xm',manual:true,s:0,from:'Chợ Bến Thành',to:'Nhà thờ Đức Bà',km:2.1},base:0}]);
  await Promise.all(log);
  ok(got.length===1&&got[0].u===P1.sub.endpoint,'khách đặt chuyến xe máy: chỉ báo tài xế xe máy đang bật nhận đơn',got.map(g=>g.u));
  const m=dec(P1,Buffer.from(got[0].o.body));
  ok(m.title==='Có chuyến chở khách mới'&&/Chợ Bến Thành → Nhà thờ Đức Bà · 2,1 km/.test(m.body)&&/oid=VC7/.test(m.url),'điện thoại giải mã được nội dung: chuyến mới, điểm đón, điểm đến',m);
  ok(m.acts&&m.acts.map(a=>a.action).join()==='skip,take'&&m.acts[1].title==='Nhận chuyến','thông báo có nút Bỏ qua và Nhận chuyến');
  const H=got[0].o.headers,[,jw,kk]=H.authorization.match(/^vapid t=([^,]+), k=(.+)$/)||[],[h,c,sg]=jw.split('.');
  const pubKey=crypto.createPublicKey({key:{kty:'EC',crv:'P-256',x:PU.ub(pk).subarray(1,33).toString('base64url'),y:PU.ub(pk).subarray(33).toString('base64url')},format:'jwk'});
  ok(kk===pk&&crypto.verify('sha256',Buffer.from(h+'.'+c),{key:pubKey,dsaEncoding:'ieee-p1363'},PU.ub(sg))&&JSON.parse(PU.ub(c)).aud==='https://fcm.googleapis.com'&&H['content-encoding']==='aes128gcm'&&H.urgency==='high','chữ ký VAPID đúng, gửi gấp');
  // Tài xế đang chở khách: chỉ để biết, không có nút nhận
  sync({d:t1},[{tbl:'orders',key:'VC7',rec:{id:'VC7',uid:'0909123456',kind:'ride',vid:'xm',manual:true,s:2,dId:'D1',from:'Chợ Bến Thành',to:'Nhà thờ Đức Bà',km:2.1},base:S.dump().tables.orders.VC7._sv}]);
  got.length=0;sync({c:tc},[{tbl:'orders',key:'VC8',rec:{id:'VC8',uid:'0909123456',vid:'xm',manual:true,s:0,from:'A',to:'B'},base:0}]);await Promise.all(log);
  const m2=dec(P1,Buffer.from(got[0].o.body));ok(m2.title==='Có đơn mới'&&!m2.acts&&/chỉ để biết/.test(m2.body),'đang chở khách: thông báo chỉ để biết, không có nút nhận',m2);
  ok(got.length===1,'sửa đơn đã có (không phải đơn mới) thì không báo lại');
  // Máy đã huỷ nhận thông báo (410): máy chủ xoá địa chỉ
  code=410;got.length=0;sync({c:tc},[{tbl:'orders',key:'VC9',rec:{id:'VC9',uid:'0909123456',vid:'xm',manual:true,s:0,from:'A',to:'B'},base:0}]);await Promise.all(log);
  code=201;got.length=0;sync({c:tc},[{tbl:'orders',key:'VC10',rec:{id:'VC10',uid:'0909123456',vid:'xm',manual:true,s:0,from:'A',to:'B'},base:0}]);await Promise.all(log);
  ok(got.length===0,'điện thoại đã huỷ nhận (410): máy chủ bỏ địa chỉ đó, không gửi nữa');
  ok(!!S.db.prepare("SELECT 1 FROM push WHERE did='D2'").get()&&A('push',{toks:{d:t2},off:P2.sub.endpoint})[1].ok&&!S.db.prepare("SELECT 1 FROM push WHERE did='D2'").get(),'tài xế đăng xuất: huỷ nhận thông báo trên máy chủ');
  // Khách chọn tài xế: chỉ báo tài xế được chọn; hết giờ giữ hoặc tài xế bấm không nhận thì báo tài xế khác
  sync({a:ta},[{tbl:'drivers',key:'D4',rec:{id:'D4',n:'Lan',ph:'0901000004',veh:'bike',on:true},base:0}]);
  sync({d:t1},[{tbl:'orders',key:'VC7',rec:{id:'VC7',uid:'0909123456',kind:'ride',vid:'xm',manual:true,s:4,dId:'D1',from:'Chợ Bến Thành',to:'Nhà thờ Đức Bà',km:2.1},base:S.dump().tables.orders.VC7._sv}]);
  const P4=phone(),t4=dl('0901000004');A('push',{toks:{d:t4},sub:P4.sub});A('push',{toks:{d:t1},sub:P1.sub}); // D1 đăng ký lại (máy cũ đã bị bỏ vì 410)
  const W=(id,x)=>({id,uid:'0909123456',kind:'ride',vid:'xm',s:0,from:'A',to:'B',km:12,want:'D4',wantN:'Lan',wantT:t,wantMin:5,...x});
  got.length=0;sync({c:tc},[{tbl:'orders',key:'VC11',rec:W('VC11'),base:0}]);await Promise.all(log);
  const who=()=>got.map(g=>g.u===P1.sub.endpoint?'D1':g.u===P4.sub.endpoint?'D4':'?').sort().join();
  ok(who()==='D4'&&/Khách chọn bạn/.test(dec(P4,Buffer.from(got[0].o.body)).title),'khách chọn tài xế: chỉ báo tài xế được chọn',who());
  got.length=0;t+=4*60000;ok(S.holdSweep()===0&&got.length===0,'còn giờ giữ đơn: chưa báo tài xế khác');
  t+=2*60000;ok(S.holdSweep()===1,'hết giờ giữ đơn: máy chủ mở đơn cho tài xế khác');await Promise.all(log);
  {const m=got[0]&&dec(P1,Buffer.from(got[0].o.body));ok(who()==='D1'&&m.title==='Có chuyến chở khách mới'&&m.acts[1].action==='take','hết giờ giữ: báo tài xế khác có nút Nhận chuyến, không báo lại tài xế được chọn',who())}
  got.length=0;t+=30000;ok(S.holdSweep()===0&&got.length===0,'đã báo rồi thì lần quét sau không báo lại');
  sync({c:tc},[{tbl:'orders',key:'VC12',rec:W('VC12',{wantT:t,kind:''}),base:0}]);await Promise.all(log);got.length=0;
  sync({d:t4},[{tbl:'orders',key:'VC12',rec:W('VC12',{wantT:t,kind:'',wantNo:true,wantWhy:'Đang bận'}),base:S.dump().tables.orders.VC12._sv}]);await Promise.all(log);
  ok(who()==='D1','tài xế được chọn bấm không nhận: báo ngay tài xế khác',who());
  got.length=0;t+=6*60000;ok(S.holdSweep()===0&&got.length===0,'đơn đã mở sớm thì hết giờ giữ không báo lại');
  got.length=0;sync({c:tc},[{tbl:'orders',key:'VC13',rec:W('VC13',{wantT:t-60*60000,kind:''}),base:0}]);ok(S.holdSweep()===0,'đơn hết giờ giữ đã lâu (máy chủ từng tắt) thì không báo dồn');
  // Khách nhận thông báo khi tài xế nhận đơn, lấy hàng, giao xong; khách tự sửa đơn của mình thì không báo
  const P5=phone(),P6=phone(),dec2=(ph,g)=>dec(ph,Buffer.from(g.o.body));
  ok(A('push',{toks:{c:tc},role:'c',sub:P5.sub})[1].ok&&A('push',{toks:{c:tc},role:'d',sub:P5.sub})[0]===401,'khách đăng ký nhận thông báo đơn (không đăng ký thay vai tài xế được)');
  ok(A('push',{toks:{d:t1},role:'d',sub:P5.sub})[1].ok&&S.db.prepare('SELECT COUNT(*) n FROM push WHERE did IN (?,?)').get('c:0909123456','D1').n>=2,'một máy nhận thông báo cho cả khách và tài xế');
  A('push',{toks:{d:t1},role:'d',off:P5.sub.endpoint});
  const G=x=>({id:'VC20',uid:'0909123456',vid:'xm',s:0,from:'A',to:'B',km:3,otp:['5678'],...x}),cs=()=>got.filter(g=>g.u===P5.sub.endpoint).map(g=>dec2(P5,g));
  got.length=0;sync({c:tc},[{tbl:'orders',key:'VC20',rec:G(),base:0}]);await Promise.all(log);ok(cs().length===0,'khách tự đặt đơn: không tự báo mình');
  const sv=()=>S.dump().tables.orders.VC20._sv;
  sync({d:t1},[{tbl:'orders',key:'VC20',rec:G({s:1,dId:'D1',drv:['Minh','59X1-123.45','0901000001','D1']}),base:sv()}]);await Promise.all(log);
  {const m=cs()[0];ok(m&&m.title==='Minh đã nhận đơn VC20'&&/oid|o=VC20/.test(m.url)&&m.icon==='icon-192.png'&&m.tag==='cVC20','tài xế nhận đơn: khách được báo, bấm mở đúng đơn',m)}
  got.length=0;sync({d:t1},[{tbl:'orders',key:'VC20',rec:G({s:2,dId:'D1',drv:['Minh','59X1-123.45','0901000001','D1']}),base:sv()}]);await Promise.all(log);
  ok((cs()[0]||{}).title==='Tài xế đã lấy hàng VC20','lấy hàng: khách được báo',cs());
  got.length=0;sync({d:t1},[{tbl:'orders',key:'VC20',rec:G({s:4,dId:'D1',drv:['Minh','59X1-123.45','0901000001','D1']}),base:sv()}]);await Promise.all(log);
  ok((cs()[0]||{}).title==='Đơn VC20 đã giao thành công','giao xong: khách được báo',cs());
  {const L=[['Minh đã nhận chuyến VC21',{kind:'ride',s:1,dId:'D1',drv:['Minh','59X1']}],['Minh đã đến điểm đón',{kind:'ride',s:1,dId:'D1',drv:['Minh'],arr:1}]];
   sync({c:tc},[{tbl:'orders',key:'VC11',rec:{...W('VC11'),cancel:{by:'Khách',t:t}},base:S.dump().tables.orders.VC11._sv}]); // mỗi khách một chuyến chở người
   sync({c:tc},[{tbl:'orders',key:'VC21',rec:G({id:'VC21',kind:'ride'}),base:0}]);let okk=true,last;
   for(const [ti,x] of L){got.length=0;sync({d:t1},[{tbl:'orders',key:'VC21',rec:G({id:'VC21',...x}),base:S.dump().tables.orders.VC21._sv}]);await Promise.all(log);last=cs()[0];if(!last||last.title!==ti||!/5678/.test(last.body))okk=false}
   ok(okk,'chở khách: báo tài xế nhận chuyến và đã đến điểm đón, kèm mã lên xe',last)}
  // Quản trị nhận thông báo khi có tài xế mới đăng ký
  ok(A('push',{toks:{a:ta},role:'a',sub:P6.sub})[1].ok,'quản trị bật thông báo trên máy');
  got.length=0;const rc=A('otp',{ph:'0908888888',role:'r'})[1].demo,J='data:image/jpeg;base64,/9j/4AAQ';
  A('apply',{ph:'0908888888',n:'Phạm Văn Dũng',veh:'bike',plate:'59X2-222.22',code:rc,pics:{av:J,cf:J,cb:J,bl:J,dk:J}});await Promise.all(log);
  {const g=got.find(x=>x.u===P6.sub.endpoint),m=g&&dec2(P6,g);ok(m&&/Tài xế mới đăng ký/.test(m.title)&&/Phạm Văn Dũng · Xe máy · 59X2-222.22/.test(m.body)&&/admin\.html\?tab=drv/.test(m.url),'có tài xế đăng ký: báo ngay quản trị, bấm mở tab Tài xế',m)}
  // Hẹn giờ về nhà: tới giờ (giờ Việt Nam) báo tài xế một lần mỗi ngày
  {const hm=new Date(t+7*36e5).toISOString().slice(11,16),bf=h=>{const [a,b]=h.split(':').map(Number),m=a*60+b-2;return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
   const D1=S.dump().tables.drivers.D1;sync({a:ta},[{tbl:'drivers',key:'D1',rec:{...D1,_sv:undefined,home:{pts:[{n:'Nhà Hà Đông',p:[20.97,105.77]}],cur:0,r:5,on:false,auto:bf(hm)}},base:D1._sv}]);
   got.length=0;const z=S.homeSweep(t);await Promise.all(log);const g=got.find(x=>x.u===P1.sub.endpoint),m=g&&dec(P1,Buffer.from(g.o.body));
   ok(z.join()==='D1'&&m&&/^🏠 Tới giờ về nhà/.test(m.title)&&/Nhà Hà Đông/.test(m.body)&&/go=new/.test(m.url),'tới giờ hẹn về nhà: báo tài xế (mở app là tự bật)',m);
   ok(S.homeSweep(t+6e4).length===0,'đã báo hôm nay: không báo lại');ok(S.homeSweep(t+3*36e5).length===0,'quá giờ hẹn lâu: không báo')}
  {const X=makeServer({});ok(X.vapid!==S.vapid,'mỗi máy chủ có khoá riêng');X.db.close()}}
function apply(){console.log('4. Đăng ký làm tài xế');
  let t=Date.now();const S=makeServer({otp:'show',now:()=>t,push:false}),A=(p,b)=>S.api('POST','/api/'+p,b,'1.1.1.1'),sync=(toks,changes)=>A('sync',{toks,changes,since:0})[1];
  S.admSet('chu','matkhau123');const ta=A('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok;
  sync({a:ta},[{tbl:'drivers',key:'D1',rec:{id:'D1',n:'Minh',ph:'0901000001',veh:'bike',on:true},base:0}]);
  ok(A('otp',{ph:'0901000001',role:'r'})[0]===409,'số đã là tài xế thì không đăng ký lại');
  const J='data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==',F={ph:'0907777777',n:'Trần Văn Bình',veh:'c4',plate:'51A-123.45',yr:2015,area:'Bình Thạnh',pics:{av:J,cf:J,cb:J,bl:J,dk:J}};
  ok(A('apply',{...F,code:'000000'})[0]===400,'chưa gửi mã thì không gửi hồ sơ được');
  const c=A('otp',{ph:F.ph,role:'r'})[1].demo;ok(/^\d{6}$/.test(c),'gửi mã xác nhận số đăng ký');
  ok(A('apply',{...F,veh:'tauthuy',code:c})[0]===400&&A('apply',{...F,n:'',code:c})[0]===400,'thiếu tên hoặc loại xe lạ bị từ chối');
  ok(A('apply',{...F,pics:{cf:J,cb:J,bl:J,dk:J},code:c})[1].err==='pics'&&A('apply',{...F,pics:{...F.pics,dk:'javascript:alert(1)'},code:c})[1].err==='pics','thiếu ảnh chân dung, giấy tờ hoặc ảnh không hợp lệ thì không nhận');
  ok(A('apply',{...F,code:c==='111111'?'222222':'111111'})[1].err==='code','sai mã thì không nhận hồ sơ');
  const r=A('apply',{...F,n:'<b>Trần Văn Bình</b>',code:c});ok(r[0]===200&&r[1].id==='D2','đúng mã: lưu hồ sơ tài xế mới',r);
  const d=S.dump().tables.drivers.D2;ok(d&&d.pend&&d.lock&&!d.on&&d.ph===F.ph&&d.n==='bTrần Văn Bình/b'&&d.reg.area==='Bình Thạnh'&&d.yr===2015,'hồ sơ chờ duyệt, đang khoá, bỏ ký tự HTML',d);
  ok(d.regPic&&d.regPic.cf===J&&d.regPic.dk===J,'lưu đủ 4 ảnh giấy tờ cho quản trị xem');
  {const x=A('otp',{ph:'0909123456',role:'c'})[1],tc=A('login',{ph:'0909123456',code:x.demo,role:'c'})[1].tok,R=A('sync',{toks:{c:tc},changes:[],since:0})[1].changes.find(z=>z.tbl==='drivers'&&z.key==='D2');
   ok(!R||(R.rec&&!R.rec.regPic&&!R.rec.reg),'khách không thấy ảnh giấy tờ của tài xế',R&&Object.keys(R.rec||{}))}
  ok(A('apply',{...F,code:c})[0]!==200,'dùng lại mã cũ không tạo hồ sơ thứ hai');
  ok(A('otp',{ph:F.ph,role:'d'})[1].err==='pending','chưa duyệt: không đăng nhập app tài xế được');
  sync({a:ta},[{tbl:'drivers',key:'D2',rec:{...d,_sv:undefined,pend:undefined,lock:false},base:d._sv}]);
  t+=60000;const x=A('otp',{ph:F.ph,role:'d'})[1];ok(!!x.demo&&!!A('login',{ph:F.ph,code:x.demo,role:'d'})[1].tok,'quản trị duyệt xong: tài xế đăng nhập được');
  // Xoá tài khoản tài xế: chỉ chủ, đăng xuất hết máy, số điện thoại đăng ký lại từ đầu
  {t+=60000;const tk=A('login',{ph:F.ph,code:A('otp',{ph:F.ph,role:'d'})[1].demo,role:'d'})[1].tok,cur=()=>S.dump().tables.drivers.D2;S.admSet('dp1','matkhau456','dp');const tp=A('login',{role:'a',u:'dp1',pw:'matkhau456'})[1].tok;
   const e=require('crypto').createECDH('prime256v1');e.generateKeys();A('push',{toks:{d:tk},role:'d',sub:{endpoint:'https://fcm.googleapis.com/fcm/send/d2',keys:{p256dh:e.getPublicKey().toString('base64url'),auth:Buffer.alloc(16,1).toString('base64url')}}});
   const np=()=>S.db.prepare("SELECT COUNT(*) n FROM push WHERE did='D2'").get().n,p0=np(),xoa=k=>sync({a:k},[{tbl:'drivers',key:'D2',rec:{id:'D2',n:'Tài xế đã xoá',ph:'',plate:'',veh:'c4',on:false,lock:true,del:t,settle:[]},base:cur()._sv}]);
   xoa(tp);ok(!cur().del&&cur().ph===F.ph&&!A('me',{toks:{d:tk}})[1].bad.includes('d'),'điều phối không xoá được tài khoản tài xế',cur().del);
   xoa(ta);ok(cur().del&&!cur().ph&&!cur().regPic&&!cur().reg,'chủ xoá được: mất số điện thoại, ảnh giấy tờ, hồ sơ',Object.keys(cur()));
   ok(A('me',{toks:{d:tk}})[1].bad.includes('d')&&p0===1&&np()===0,'tài xế bị đăng xuất mọi máy, thôi nhận thông báo',[p0,np()]);
   t+=60000;ok(A('otp',{ph:F.ph,role:'d'})[1].err==='not-driver','số đã xoá: không đăng nhập được, app mời đăng ký');
   const z=A('apply',{...F,code:A('otp',{ph:F.ph,role:'r'})[1].demo});ok(z[1].id==='D3'&&S.dump().tables.drivers.D3.pend&&cur().del,'đăng ký lại từ đầu: mã mới, chờ duyệt như người mới',z)}
  S.db.close()}
async function desk(){console.log('5. Mã đăng nhập không hiện trên màn hình (chưa có SMS: quản trị đọc mã)');
  let t=Date.now();const got=[],log=[];
  const S=makeServer({otp:'log',now:()=>t,pushLog:log,pushFetch:async(u,o)=>{got.push(u);return {status:201}}}),A=(p,b)=>S.api('POST','/api/'+p,b,'1.1.1.1');
  ok(S.api('GET','/api/health')[1].otp==='log','mặc định máy chủ ở chế độ giấu mã');
  {const X=makeServer({otp:'show'});ok(X.api('GET','/api/health')[1].otp==='show','chỉ chế độ chạy thử mới hiện mã');X.db.close()}
  S.admSet('chu','matkhau123');const ta=A('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok;
  const crypto=require('crypto'),e=crypto.createECDH('prime256v1');e.generateKeys();
  A('push',{toks:{a:ta},role:'a',sub:{endpoint:'https://fcm.googleapis.com/fcm/send/adm1',keys:{p256dh:e.getPublicKey().toString('base64url'),auth:crypto.randomBytes(16).toString('base64url')}}});
  const r=A('otp',{ph:'0909123456',role:'c'});await Promise.all(log);
  ok(r[0]===200&&!r[1].demo&&r[1].exp===900,'khách xin mã: app không nhận được mã (hết hạn sau 15 phút)',r[1]);
  ok(got.includes('https://fcm.googleapis.com/fcm/send/adm1'),'quản trị được báo có người đang chờ mã');
  ok(A('otpdesk',{toks:{}})[0]===401,'chưa đăng nhập quản trị thì không xem được mã');
  {const x=A('otp',{ph:'0909123456',role:'c'})[1];const tc=A('login',{ph:'0909123456',code:'000000',role:'c'})[1];ok(!tc.tok,'đoán mã thì không đăng nhập được')}
  {// Khách ở lại đủ 1 năm; người đăng nhập từ bản cũ (hạn 180 ngày) cũng được nối thành 1 năm khi máy chủ khởi động
    const fs=require('fs'),os=require('os'),p=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'nvc-')),'s.db'),D=864e5;let n=Date.now();const X=makeServer({otp:'show',file:p,now:()=>n}),B=(S,k,b)=>S.api('POST','/api/'+k,b,'3.3.3.3');
    const vao=(S,ph)=>B(S,'login',{ph,role:'c',code:B(S,'otp',{ph,role:'c'})[1].demo})[1].tok,k1=vao(X,'0909000301'),con=(S,k)=>!!k&&!!B(S,'me',{toks:{c:k}})[1].c;
    const k2=vao(X,'0909000302');X.db.prepare("UPDATE sess SET exp=t+? WHERE uid='0909000302'").run(180*D);X.db.close();
    const Y=makeServer({otp:'show',file:p,now:()=>n});n+=364*D;ok(con(Y,k1),'khách đăng nhập 364 ngày trước: vẫn còn đăng nhập');ok(con(Y,k2),'khách đăng nhập từ bản cũ: cũng được đủ 1 năm');
    n+=2*D;ok(!con(Y,k1)&&!con(Y,k2),'quá 1 năm: tự đăng xuất');Y.db.close();
    // Tài xế cũng 1 năm, kể cả người đăng nhập từ bản cũ
    const Z=makeServer({otp:'show',file:p,now:()=>n}),td=S=>B(S,'me',{toks:{d:k3}})[1].d;Z.db.prepare("INSERT INTO rec(tbl,key,rec,sv) VALUES('drivers','D301',?,9001)").run(JSON.stringify({id:'D301',n:'Tài',ph:'0909000303',on:false}));
    const k3=B(Z,'login',{ph:'0909000303',role:'d',code:B(Z,'otp',{ph:'0909000303',role:'d'})[1].demo})[1].tok;Z.db.prepare("UPDATE sess SET exp=t+? WHERE role='d'").run(180*D);Z.db.close();
    const W=makeServer({otp:'show',file:p,now:()=>n});n+=364*D;const con1=td(W);n+=2*D;ok(!!k3&&con1==='D301'&&!td(W),'tài xế: 364 ngày vẫn còn đăng nhập (kể cả từ bản cũ), quá 1 năm mới tự đăng xuất',[con1,td(W)]);W.db.close();fs.rmSync(path.dirname(p),{recursive:true})}
  const L=A('otpdesk',{toks:{a:ta}})[1].list;ok(L.length===1&&L[0].ph==='0909123456'&&L[0].role==='c'&&/^\d{6}$/.test(L[0].code),'quản trị thấy mã đang chờ để nhắn hoặc gọi đọc mã',L);
  ok(!!A('login',{ph:'0909123456',code:L[0].code,role:'c'})[1].tok,'người đăng nhập nhập đúng mã quản trị đọc: vào được');
  ok(A('otpdesk',{toks:{a:ta}})[1].list.length===0,'mã đã dùng thì biến khỏi danh sách');
  A('otp',{ph:'0909000111',role:'c'});t+=16*60000;ok(A('otpdesk',{toks:{a:ta}})[1].list.length===0,'mã hết hạn thì biến khỏi danh sách');
  S.db.close()}
async function browser2(){console.log('6. Trình duyệt: mã không hiện trên app, quản trị đọc mã');
  const {chromium}=require('playwright');
  const L=await listen({port:0,static:path.join(__dirname,'..'),otp:'log'}),U=`http://127.0.0.1:${L.port}/`,S=L.S;S.admSet('chu','matkhau123','chu');
  const b=await chromium.launch(),E=[];
  const pg=async f=>{const c=await b.newContext({viewport:{width:390,height:844}});await require('./gates-off.js')(c);await c.addInitScript(()=>{for(const k of ['vc_tour_c','vc_tour_d'])localStorage.setItem(k,'1')});const p=await c.newPage();p.on('pageerror',e=>E.push(f+': '+e.message));await p.goto(U+f);await p.waitForTimeout(2500);return p};
  const until=(p,fn,arg,ms=12000)=>p.waitForFunction(fn,arg,{timeout:ms,polling:200}).then(()=>true,()=>false);
  try{const a=await pg('admin.html');await a.fill('#pu','chu');await a.fill('#pw','matkhau123');await a.click('#pgo');
    await until(a,()=>!document.querySelector('#gate')||document.querySelector('#gate').classList.contains('hide'));
    const c=await pg('index.html');await c.evaluate(()=>VC.buoc.di(3));await c.fill('#rn0','Trần B');await c.fill('#rp0','0912345678');await c.click('#go');await c.waitForTimeout(400);
    await c.fill('#lgPh','0909123456');await c.click('#lgGo');
    ok(await until(c,()=>/nhắn Zalo hoặc gọi/.test((document.querySelector('#otpNote')||{}).textContent||'')),'app khách: báo nhân viên NVC sẽ nhắn Zalo / gọi đọc mã');
    ok(await c.locator('#demoOtp').count()===0,'app khách: không hiện mã trên màn hình');
    ok(await until(a,()=>!!document.querySelector('#otpDesk')&&/0909/.test(document.querySelector('#otpDesk').textContent)),'trang quản lý hiện mã đang chờ của số 0909…');
    ok(await until(a,()=>/Dung lượng máy chủ/.test((document.querySelector('#storCard')||{}).textContent||'')&&/Còn trống/.test(document.querySelector('#storCard').textContent)),'Tổng quan: thẻ dung lượng máy chủ (ảnh, sao lưu, chỗ trống)');
    ok(/Máy chủ chạy liên tục .* tải về máy gần nhất chưa có/.test(await a.locator('#srvSt').textContent().catch(()=>'')),'thẻ dung lượng: tình trạng máy chủ (chạy bao lâu, sao lưu, lần tải về)');
    ok(/Việc cần làm hôm nay/.test(await a.locator('#todoCard').textContent().catch(()=>''))||!(await a.locator('#storCard #bakGo').count()),'thẻ Việc cần làm hôm nay hiện khi có việc (sao lưu chưa tải về)');
    // Tab Bảo mật: thiết bị đang đăng nhập, vân tay, chế độ bảo trì
    a.on('dialog',d=>d.accept().catch(()=>{}));await a.click('[data-tab="sec"]');
    ok(await until(a,()=>/máy này/.test((document.querySelector('#sessCard')||{}).textContent||'')&&!!document.querySelector('#apkCard')),'tab Bảo mật: danh sách máy đang đăng nhập (có máy này), thẻ vân tay');
    await a.click('#mtOn');ok(await until(a,()=>/Đang bảo trì/.test((document.querySelector('#maintCard')||{}).textContent||'')),'chủ bật chế độ bảo trì');
    {const m=await pg('index.html');ok(await until(m,()=>/đang bảo trì/.test((document.querySelector('#mtBar')||{}).textContent||'')),'app khách: hiện dải "NVC đang bảo trì"');await m.close()}
    await a.click('#mtOff');ok(await until(a,()=>!!document.querySelector('#mtOn')),'tắt bảo trì');await a.click('[data-tab="dash"]');
    // Tổng quan tự vẽ lại thì ô mã vẫn đứng yên; nhiều người xin cùng lúc: mỗi người một dòng, người xin trước ở trên
    for(let i=1;i<10;i++){L.t0=S.api('POST','/api/otp',{ph:'09090002'+String(i).padStart(2,'0'),role:'r'},'10.0.0.'+i)[0];if(L.t0!==200)throw Error('otp '+L.t0)}
    ok(await until(a,()=>document.querySelectorAll('#otpDesk .odr').length===10)&&await a.locator('#otpDesk .odr').first().getAttribute('data-odr')==='0909123456','10 người xin mã: 10 dòng, người xin trước đứng đầu');
    ok(await a.evaluate(()=>{const e=document.querySelector('#otpDesk'),r=e.querySelector('.odr');let min=9;for(let i=0;i<5;i++){draw();min=Math.min(min,document.querySelectorAll('#otpDesk').length)}return min===1&&document.querySelector('#otpDesk')===e&&e.contains(r)}),'Tổng quan vẽ lại: ô mã không biến mất');
    ok(await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'ô mã: không tràn ngang trên điện thoại');if(process.env.SHOTS)await a.screenshot({path:process.env.SHOTS+'/otp.png',fullPage:false});
    await a.evaluate(()=>{window.__cp='';navigator.clipboard.writeText=async s=>{window.__cp=s};document.addEventListener('click',e=>{if(e.target.closest('[data-odz]'))e.preventDefault()},true)});
    const z=a.locator('[data-odr="0909000201"]');const zc=(await z.locator('.od1>b').textContent()).trim();await z.locator('[data-odz]').click();
    ok(await until(a,()=>/Đã mở Zalo/.test(document.querySelector('[data-odr="0909000201"]').textContent))&&(await a.evaluate(()=>window.__cp)).includes('là '+zc+'.')&&await z.locator('[data-odz]').getAttribute('href')==='https://zalo.me/0909000201','Gửi Zalo: chép tin có đúng mã, mở đúng số, dòng đó ghi đã mở Zalo');
    await a.click('[data-tab="ord"]');ok(!await a.locator('#otpDesk').isVisible(),'tab khác: không hiện mã');await a.click('[data-tab="dash"]');
    const code=(await a.locator('[data-odr="0909123456"] .od1>b').textContent()).trim();ok(/^\d{6}$/.test(code),'quản trị thấy mã 6 số',code);
    await c.fill('#otpIn',code);
    ok(await until(c,()=>VC.srv.has('c')),'khách nhập mã quản trị đọc: đăng nhập được');
    ok(await until(a,()=>!document.querySelector('[data-odr="0909123456"]')&&document.querySelectorAll('#otpDesk .odr').length===9,null,9000),'mã đã dùng: dòng đó tự ẩn, các dòng khác còn nguyên');
    const d=await pg('driver.html');await d.fill('#ph','0901000001');await d.click('#go');await d.waitForTimeout(800);
    ok(await d.locator('#demoOtp').count()===0,'app tài xế: không hiện mã trên màn hình');
  }finally{await b.close();await L.close()}
  ok(E.length===0,'không có lỗi JavaScript trên trang',E)}
async function hs(){console.log('7. Hồ sơ tài xế: tra kết quả, khoá số bị dò mã, giấy tờ, mã chờ lâu');
  let t=Date.now();const got=[],log=[];
  const S=makeServer({otp:'log',now:()=>t,pushLog:log,pushFetch:async(u,o)=>{got.push(u);return {status:201}}}),A=(p,b,ip='2.2.2.2')=>S.api('POST','/api/'+p,b,ip),sync=(toks,changes)=>A('sync',{toks,changes,since:0})[1];
  const crypto=require('crypto'),sub=n=>{const e=crypto.createECDH('prime256v1');e.generateKeys();return {endpoint:'https://fcm.googleapis.com/fcm/send/'+n,keys:{p256dh:e.getPublicKey().toString('base64url'),auth:crypto.randomBytes(16).toString('base64url')}}};
  S.admSet('chu','matkhau123');const ta=A('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok;A('push',{toks:{a:ta},role:'a',sub:sub('adm')});
  const AD='https://fcm.googleapis.com/fcm/send/adm',hits=()=>got.filter(u=>u===AD).length,sv=k=>S.dump().tables.drivers[k]._sv;
  // Tra kết quả đăng ký
  ok(A('regst',{ph:'0907777777'})[1].st==='none','chưa đăng ký: báo chưa có hồ sơ');
  sync({a:ta},[{tbl:'drivers',key:'D7',rec:{id:'D7',n:'Bình',ph:'0907777777',veh:'c4',plate:'51A',pend:true,lock:true,on:false},base:0}]);
  ok(A('regst',{ph:'0907777777'})[1].st==='cho','hồ sơ đang chờ duyệt');
  {const r=A('regst',{ph:'0907777777'})[1];ok(Object.keys(r).join()==='st','tra hồ sơ không lộ thông tin cá nhân',r)}
  sync({a:ta},[{tbl:'drivers',key:'D7',rec:null,base:sv('D7')}]);ok(A('regst',{ph:'0907777777'})[1].st==='no','quản trị từ chối (xoá hồ sơ): báo chưa được duyệt');
  sync({a:ta},[{tbl:'drivers',key:'D8',rec:{id:'D8',n:'Lan',ph:'0908000008',veh:'bike',plate:'59X',pend:true,lock:true,on:false},base:0}]);
  sync({a:ta},[{tbl:'drivers',key:'D8',rec:{id:'D8',n:'Lan',ph:'0908000008',veh:'bike',plate:'59X',lock:false,on:false},base:sv('D8')}]);
  ok(A('regst',{ph:'0908000008'})[1].st==='ok','quản trị duyệt: báo đã duyệt');
  {let n=0;for(let i=0;i<30;i++)A('regst',{ph:'0908000008'},'3.3.3.3');ok(A('regst',{ph:'0908000008'},'3.3.3.3')[0]===429,'tra quá nhiều lần từ một máy thì tạm chặn')}
  // Giấy tờ: tài xế không tự sửa hạn đã duyệt
  // (đăng nhập tài xế bằng mã quản trị đọc)
  A('otp',{ph:'0908000008',role:'d'});const code=A('otpdesk',{toks:{a:ta}})[1].list.find(x=>x.ph==='0908000008').code;const tk=A('login',{ph:'0908000008',code,role:'d'})[1].tok;
  const r1=sync({d:tk},[{tbl:'drivers',key:'D8',rec:{id:'D8',n:'Lan',ph:'0908000008',veh:'bike',plate:'59X',on:true,docs:{bl:{no:'X',exp:'2099-01-01'}},docReq:{bl:{no:'Y',exp:'2030-01-01'}}},base:sv('D8')}]);
  {const d=S.dump().tables.drivers.D8;ok(!d.docs&&d.docReq&&d.docReq.bl.exp==='2030-01-01','tài xế chỉ gửi yêu cầu cập nhật giấy tờ, không tự đổi hạn đã duyệt',d)}
  // Nhắc giấy tờ sắp hết hạn: tài xế + quản trị, mỗi mốc một lần
  A('push',{toks:{d:tk},role:'d',sub:sub('d8')});
  const ymd=ms=>new Date(ms+7*36e5).toISOString().slice(0,10);
  sync({a:ta},[{tbl:'drivers',key:'D8',rec:{...S.dump().tables.drivers.D8,docs:{bl:{no:'X',exp:ymd(t+5*864e5)},bh:{no:'Z',exp:ymd(t+20*864e5)}}},base:sv('D8')}]);
  got.length=0;ok(S.docSweep(t)===2,'quét giấy tờ: bằng lái còn 5 ngày, bảo hiểm còn 20 ngày');await Promise.all(log);
  ok(got.filter(u=>/d8$/.test(u)).length===2&&hits()===1,'báo tài xế cả hai; báo quản trị khi còn 7 ngày',got);
  ok(S.docSweep(t)===0,'đã báo mốc này thì không báo lại');
  ok(S.docSweep(t+6*864e5)===1,'hết hạn: báo thêm một lần');
  // Mã chờ quá 2 phút: báo lại quản trị. Quét một lượt trước để báo cáo định kỳ (tuần, sáng) đi hết, không lẫn vào số đếm khi chạy sáng thứ 2
  S.holdSweep();await Promise.all(log);got.length=0;const o5=A('otp',{ph:'0909555555',role:'c'});await Promise.all(log);const h0=hits();S.holdSweep();await Promise.all(log);ok(hits()===h0,'mã mới xin: chưa nhắc lại');
  t+=125000;S.holdSweep();await Promise.all(log);ok(hits()===h0+1,'chờ quá 2 phút: báo lại quản trị');S.holdSweep();await Promise.all(log);ok(hits()===h0+1,'chỉ nhắc lại một lần');
  // Dò mã: sai 10 lần trong 1 giờ thì khoá số 1 giờ
  let lk=0;for(let i=0;i<4&&!lk;i++){t+=31000;A('otp',{ph:'0909666666',role:'c'});for(let j=0;j<4;j++){const r=A('login',{ph:'0909666666',code:'00000'+j,role:'c'});if(r[1].err==='phlock')lk=1}}
  ok(A('otp',{ph:'0909666666',role:'c'})[1].err==='phlock','sai mã 10 lần: số bị khoá, không xin mã được');
  ok(A('login',{ph:'0909666666',code:'123456',role:'c'})[1].err==='phlock','số bị khoá: không đăng nhập được');
  ok(S.db.prepare("SELECT COUNT(*) n FROM log WHERE what LIKE 'Khoá số%' AND x=?").get('0909666666').n===1,'ghi nhật ký quản trị');
  t+=61*60000;ok(A('otp',{ph:'0909666666',role:'c'})[1].ok,'sau 1 giờ tự mở khoá');
  S.db.close()}
async function pk(){console.log('8. Đăng nhập bằng vân tay / Face ID (passkey)');
  let t=Date.now();const S=makeServer({otp:'show',now:()=>t,push:false,site:'https://nvc68.com'}),A=(p,b)=>S.api('POST','/api/'+p,b,'4.4.4.4'),sync=(toks,changes)=>A('sync',{toks,changes,since:0})[1];
  const crypto=require('crypto');
  // CBOR rút gọn để giả làm điện thoại
  const cb=x=>{const hd=(mt,n)=>n<24?Buffer.from([mt<<5|n]):n<256?Buffer.from([mt<<5|24,n]):Buffer.from([mt<<5|25,n>>8,n&255]);
    if(typeof x==='number')return x>=0?hd(0,x):hd(1,-1-x);if(Buffer.isBuffer(x))return Buffer.concat([hd(2,x.length),x]);
    if(typeof x==='string'){const b=Buffer.from(x);return Buffer.concat([hd(3,b.length),b])}
    if(x instanceof Map)return Buffer.concat([hd(5,x.size),...[...x].flatMap(([k,v])=>[cb(k),cb(v)])]);throw Error('cb')};
  const phoneKey=(rp='nvc68.com')=>{const {privateKey,publicKey}=crypto.generateKeyPairSync('ec',{namedCurve:'P-256'}),j=publicKey.export({format:'jwk'}),id=crypto.randomBytes(16);let cnt=0;
    const ad=(fl,att)=>{const h=Buffer.alloc(37);crypto.createHash('sha256').update(rp).digest().copy(h);h[32]=fl;h.writeUInt32BE(++cnt,33);return att?Buffer.concat([h,Buffer.alloc(16),Buffer.from([0,16]),id,att]):h};
    const cdj=(type,ch,origin='https://'+rp)=>Buffer.from(JSON.stringify({type,challenge:ch,origin}));
    return {id:id.toString('base64url'),
      create(ch,o={}){const cose=cb(new Map([[1,2],[3,-7],[-1,1],[-2,Buffer.from(j.x,'base64url')],[-3,Buffer.from(j.y,'base64url')]]));
        return {ch,id:id.toString('base64url'),cdj:cdj('webauthn.create',ch,o.origin).toString('base64url'),att:cb(new Map([['fmt','none'],['attStmt',new Map()],['authData',ad(o.fl||0x45,cose)]])).toString('base64url')}},
      get(ch,o={}){const a=ad(o.fl||0x05),c=cdj(o.type||'webauthn.get',ch,o.origin),sig=crypto.sign('sha256',Buffer.concat([a,crypto.createHash('sha256').update(c).digest()]),{key:privateKey,dsaEncoding:'der'});
        if(o.bad)sig[sig.length-1]^=1;return {ch,id:id.toString('base64url'),cdj:c.toString('base64url'),ad:a.toString('base64url'),sig:sig.toString('base64url')}},
      set(n){cnt=n}}};
  S.admSet('chu','matkhau123');const ta=A('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok;
  sync({a:ta},[{tbl:'drivers',key:'D1',rec:{id:'D1',n:'Minh',ph:'0901000001',veh:'bike',plate:'59X',on:false},base:0}]);
  const tk=A('login',{ph:'0901000001',code:A('otp',{ph:'0901000001',role:'d'})[1].demo,role:'d'})[1].tok,K=phoneKey(),K2=phoneKey();
  ok(A('pkregopt',{toks:{}})[0]===401,'chưa đăng nhập thì không bật vân tay được');
  ok(A('pkopt',{ph:'0901000001'})[1].err==='nopk','chưa bật vân tay: báo dùng mã');
  {const o=A('pkregopt',{toks:{d:tk}})[1];ok(o.ch&&o.ph==='0901000001'&&o.ex.length===0,'lấy thử thách bật vân tay');
   ok(A('pkreg',{toks:{d:tk},...K.create(o.ch,{origin:'https://gia-mao.vn'})})[1].err==='pk','trang web lạ: không bật được');}
  {const o=A('pkregopt',{toks:{d:tk}})[1];ok(A('pkreg',{toks:{d:tk},...K.create(o.ch,{fl:0x41})})[1].err==='pk','không xác thực vân tay (chỉ chạm): không bật được')}
  {const o=A('pkregopt',{toks:{d:tk}})[1];ok(A('pkreg',{toks:{d:tk},...K.create(o.ch),nm:'iPhone'})[1].ok,'bật vân tay trên máy này');
   ok(A('pkreg',{toks:{d:tk},...K2.create(o.ch)})[1].err==='pkch','thử thách chỉ dùng một lần')}
  ok(A('pklist',{toks:{d:tk}})[1].n===1,'tài xế thấy số máy đã bật');
  const lg=(k,o)=>{const x=A('pkopt',{ph:'0901000001'})[1];return A('pklogin',k.get(x.ch,o))};
  {const x=A('pkopt',{ph:'0901000001'})[1];ok(x.ids.includes(K.id),'đăng nhập: máy chủ gửi thử thách và mã khoá của tài xế')}
  {const r=lg(K);ok(r[0]===200&&r[1].tok&&r[1].id==='D1'&&r[1].own.length===1,'vân tay đúng: đăng nhập được, nhận hồ sơ của mình');
   ok(A('me',{toks:{d:r[1].tok}})[1].d==='D1','thẻ đăng nhập dùng được')}
  ok(lg(K,{bad:1})[1].err==='pk','chữ ký sai: không vào được');
  ok(lg(K,{type:'webauthn.create'})[1].err==='pk','sai loại yêu cầu: không vào được');
  ok(lg(K,{origin:'https://gia-mao.vn'})[1].err==='pk','trang giả mạo: không vào được');
  ok(lg(K2)[1].err==='pk','khoá chưa bật trên máy chủ: không vào được');
  K.set(1);ok(lg(K)[1].err==='pk','bộ đếm không tăng (khoá bị sao chép): không vào được');K.set(50);
  {const x=A('pkopt',{ph:'0901000001'})[1],g=K.get(x.ch);A('pklogin',g);ok(A('pklogin',g)[1].err==='pkch','dùng lại chữ ký cũ: không vào được')}
  {const x=A('pkopt',{ph:'0901000001'})[1];t+=6*60000;ok(A('pklogin',K.get(x.ch))[1].err==='pkch','thử thách quá 5 phút: hết hạn')}
  sync({a:ta},[{tbl:'drivers',key:'D1',rec:{id:'D1',n:'Minh',ph:'0901000001',veh:'bike',plate:'59X',on:false,lock:true},base:S.dump().tables.drivers.D1._sv}]);
  ok(lg(K)[1].err==='locked','tài xế bị khoá: vân tay cũng không vào được');
  ok(A('pkdel',{toks:{d:tk}})[1].ok&&A('pkopt',{ph:'0901000001'})[1].err==='nopk','tài xế tắt vân tay: phải dùng mã');
  // Quản trị đăng xuất tài xế từ xa (mất máy, nghỉ việc): mọi phiên + mọi vân tay của tài xế đó
  {sync({a:ta},[{tbl:'drivers',key:'D1',rec:{id:'D1',n:'Minh',ph:'0901000001',veh:'bike',plate:'59X',on:false},base:S.dump().tables.drivers.D1._sv}]);
   const K3=phoneKey(),o=A('pkregopt',{toks:{d:tk}})[1];A('pkreg',{toks:{d:tk},...K3.create(o.ch),nm:'Android'});
   const tk2=A('login',{ph:'0901000001',code:A('otp',{ph:'0901000001',role:'d'})[1].demo,role:'d'})[1].tok,tkt=(S.admSet('ketoan2','matkhau456','kt'),A('login',{role:'a',u:'ketoan2',pw:'matkhau456'})[1].tok);
   {const x=A('dout',{toks:{d:tk},id:'D1'}),y=A('dout',{toks:{a:tkt},id:'D1'});ok(x[0]===401&&y[1].err==='role','tài xế hoặc kế toán không đăng xuất tài xế được',[x,y])}
   ok(A('dout',{toks:{a:ta},id:'D9'})[1].err==='not-driver','mã tài xế không có: báo lỗi');
   const r=A('dout',{toks:{a:ta},id:'D1'})[1];ok(r.ok&&r.n>=2&&r.pk===1,'chủ đăng xuất tài xế: xoá mọi phiên và vân tay',r);
   ok(A('me',{toks:{d:tk}})[1].bad.includes('d')&&A('me',{toks:{d:tk2}})[1].bad.includes('d'),'mọi điện thoại của tài xế bị đăng xuất (thẻ hết hiệu lực)');
   ok(A('pkopt',{ph:'0901000001'})[1].err==='nopk','vân tay của tài xế bị tắt: phải đăng nhập lại bằng mã SMS');
   ok(A('login',{ph:'0901000001',code:A('otp',{ph:'0901000001',role:'d'})[1].demo,role:'d'})[1].tok,'tài xế đăng nhập lại bằng mã được');
   ok(/Minh \(D1\) · \d+ phiên, 1 vân tay/.test((S.db.prepare("SELECT x FROM log WHERE what='Đăng xuất tài xế từ xa' AND who='a:chu'").get()||{}).x),'nhật ký ghi ai đăng xuất tài xế nào')}
  // Quản trị: vân tay / Face ID
  {const KA=phoneKey(),ta2=A('login',{role:'a',u:'chu',pw:'matkhau123',dev:'iPhone của chủ'})[1].tok;
   ok(A('apkopt',{u:'chu'})[1].err==='nopk','quản trị chưa bật vân tay: báo dùng mật khẩu');ok(A('apkregopt',{toks:{d:tk}})[0]===401,'tài xế không bật được vân tay quản trị');
   const o=A('apkregopt',{toks:{a:ta2}})[1];ok(A('apkreg',{toks:{a:ta2},...KA.create(o.ch),nm:'iPhone'})[1].ok&&A('apklist',{toks:{a:ta2}})[1].n===1,'quản trị bật vân tay');
   ok(A('pkopt',{ph:'0901000001'})[1].err==='nopk','vân tay quản trị không dùng cho đăng nhập tài xế');
   const x=A('apkopt',{u:'chu'})[1],r=A('apklogin',{...KA.get(x.ch),dev:'iPhone'})[1];ok(r.tok&&r.role==='a'&&r.ar==='chu','quản trị đăng nhập bằng vân tay, không cần mật khẩu');
   const y=A('apkopt',{u:'chu'})[1];ok(A('apklogin',KA.get(y.ch,{bad:true}))[1].err==='pk','chữ ký sai: không vào được');
   // Thiết bị đang đăng nhập
   const L=A('asess',{toks:{a:r.tok}})[1].list;ok(L.length>=3&&L.some(z=>z.me&&z.dev==='iPhone')&&L.some(z=>z.dev==='iPhone của chủ'&&z.ip==='4.4.4.4'),'xem các máy đang đăng nhập quản trị (tên máy, IP)',L);
   const one=L.find(z=>z.dev==='iPhone của chủ');ok(A('asess',{toks:{a:r.tok},del:one.id})[1].n===1&&A('me',{toks:{a:ta2}})[1].bad.includes('a'),'đăng xuất một máy: thẻ của máy đó hết hiệu lực');
   ok(A('asess',{toks:{a:r.tok},del:'all'})[1].n>=1&&A('me',{toks:{a:ta}})[1].bad.includes('a')&&!A('me',{toks:{a:r.tok}})[1].bad.length,'đăng xuất mọi máy khác, giữ máy đang dùng');
   ok(A('apkdel',{toks:{a:r.tok}})[1].ok&&A('apkopt',{u:'chu'})[1].err==='nopk','tắt vân tay quản trị');}
  S.db.close()}
function media(){console.log('10. Ảnh lên máy chủ, quên kết thúc ca, dọn ảnh cũ');
  let t=Date.UTC(2026,11,22,3);const S=makeServer({otp:'show',now:()=>t,push:false}),A=(p,b,ip='1.1.1.1')=>S.api('POST','/api/'+p,b,ip),sync=(toks,changes,x)=>A('sync',{toks,changes,since:0,...x})[1];
  S.admSet('chu','matkhau123','chu');const ta=A('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok;
  sync({a:ta},[{tbl:'drivers',key:'D1',rec:{id:'D1',n:'Minh',ph:'0901000001',veh:'bike',plate:'59-X1',lock:false},base:0},{tbl:'drivers',key:'D2',rec:{id:'D2',n:'Hà',ph:'0901000002',veh:'van',plate:'51K-1',own:{loai:'cty'},lock:false},base:0}]);
  const dl=ph=>{const c=A('otp',{ph,role:'d'})[1].demo;return A('login',{ph,code:c,role:'d'})[1].tok},t1=dl('0901000001'),t2=dl('0901000002');
  const pic='data:image/jpeg;base64,'+Buffer.from('anh-khuon-mat-'.repeat(200)).toString('base64'),k=S.mHash(pic),PRE='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7#m=';
  const cu=id=>{const y={...S.dump().tables.drivers[id]};delete y._sv;return y},sv=id=>S.dump().tables.drivers[id]._sv;
  let r=sync({d:t1},[{tbl:'drivers',key:'D1',rec:{...cu('D1'),on:true,fvLog:[{t:t-100,why:'Bắt đầu ca (bật nhận đơn)',ok:true,pic:PRE+k}]},base:sv('D1')}],{media:{[k]:pic,abc123:pic,['x'+k]:'javascript:1'}});
  ok(r.mok&&r.mok.length===1&&r.mok[0]===k,'ảnh gửi kèm đồng bộ: máy chủ lưu đúng ảnh có khoá khớp, bỏ khoá sai và thứ không phải ảnh',r.mok);
  ok(A('m',{toks:{a:ta},k:[k,'khong']})[1].m[k]===pic,'quản trị máy khác tải được ảnh theo mã');
  ok(A('m',{toks:{},k:[k]})[0]===401,'chưa đăng nhập thì không tải được ảnh');
  // Quên kết thúc ca: xe 1 lái đang nhận đơn, app không mở quá 2 giờ
  sync({d:t2},[{tbl:'drivers',key:'D2',rec:{...cu('D2'),on:true},base:sv('D2')}]);
  t+=30*6e4;ok(S.shiftSweep(t).length===0,'chưa tới 2 giờ: chưa tắt');
  t+=2*36e5;const off=S.shiftSweep(t),x1=cu('D1');
  ok(off.join()==='D1'&&!x1.on&&x1.fvMiss&&/kết thúc ca/.test(x1.fvMiss[0].why)&&cu('D2').on,'xe 1 lái quên kết thúc ca, app không mở 2 giờ: máy chủ tự tắt nhận đơn, ghi lại cho NVC; xe 2 lái không bị tắt',x1.fvMiss);
  r=sync({d:t1},[{tbl:'drivers',key:'D1',rec:{...cu('D1'),fvMiss:[]},base:sv('D1')}]);ok(cu('D1').fvMiss.length===1,'tài xế không tự xoá được lần quên kết thúc ca');
  sync({d:t1},[{tbl:'drivers',key:'D1',rec:{...cu('D1'),on:true},base:sv('D1')}]);sync({a:ta},[{tbl:'orders',key:'VC1',rec:{id:'VC1',uid:'0909',dId:'D1',s:2,total:1},base:0}]);
  t+=3*36e5;ok(S.shiftSweep(t).length===0,'đang chạy đơn (app ở nền lâu): không tự tắt');
  // Dọn ảnh: quá 90 ngày, ảnh không còn dùng
  const old='data:image/png;base64,'+Buffer.from('anh-cu-'.repeat(300)).toString('base64'),ko=S.mHash(old);
  sync({d:t1},[{tbl:'drivers',key:'D1',rec:{...cu('D1'),fvLog:[{t:t+1,why:'Sau đơn',ok:true,pic:PRE+ko},...cu('D1').fvLog]},base:sv('D1')}],{media:{[ko]:old}});
  // Ảnh chân dung nhỏ (avS) cho khách: chỉ quản trị đặt; link theo dõi chưa đăng nhập vẫn tải được ảnh đó, ảnh khác thì không
  {const av='data:image/jpeg;base64,'+Buffer.from('chan-dung-'.repeat(200)).toString('base64'),ka=S.mHash(av);
   sync({d:t1},[{tbl:'drivers',key:'D1',rec:{...cu('D1'),avS:PRE+'gia'},base:sv('D1')}]);ok(!cu('D1').avS,'tài xế không tự đặt ảnh chân dung hiện cho khách');
   sync({a:ta},[{tbl:'drivers',key:'D1',rec:{...cu('D1'),avS:PRE+ka},base:sv('D1')}],{media:{[ka]:av}});
   ok(A('m',{toks:{},k:[ka]})[1].m[ka]===av&&A('m',{toks:{},k:[ka,ko]})[0]===401,'chưa đăng nhập: tải được ảnh chân dung tài xế, không tải được ảnh khác')}
  // Hạn mức ảnh mỗi ngày
  {const X=makeServer({otp:'show',now:()=>t,push:false,mediaMb:'0.01,0.02,1'}),c=X.api('POST','/api/otp',{ph:'0909111222',role:'c'},'')[1].demo,tc=X.api('POST','/api/login',{ph:'0909111222',code:c,role:'c'},'')[1].tok;
   const mk=i=>'data:image/png;base64,'+Buffer.from(('p'+i).repeat(1500)).toString('base64'),M={};for(let i=0;i<3;i++)M[X.mHash(mk(i))]=mk(i);
   const r1=X.api('POST','/api/sync',{toks:{c:tc},changes:[],media:M},'')[1];
   ok(r1.mok.length===2&&r1.mfull===true,'khách gửi ảnh quá hạn mức trong ngày: máy chủ dừng nhận, báo hết hạn mức',{n:r1.mok.length,f:r1.mfull});
   ok(X.db.prepare("SELECT COUNT(*) n FROM log WHERE what='Hết hạn mức ảnh trong ngày'").get().n===1,'ghi nhật ký một lần');X.db.close()}
  // Dung lượng
  {const x=S.storInfo();ok(x.img>0&&x.imgN>=2&&'free' in x,'máy chủ báo dung lượng ảnh, số ảnh, chỗ trống ổ đĩa',x);
   ok(A('stor',{toks:{a:A('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok}})[0]===200&&A('stor',{toks:{d:t1}})[0]===401,'chỉ quản trị xem dung lượng');
   const tb=Object.fromEntries(x.tb.map(r=>[r.k,r]));ok(tb.drivers&&tb.drivers.n>=1&&tb.drivers.b>0&&tb.log&&tb.log.n>0&&tb.med&&tb.med.b===x.img&&x.tb.every((r,i,L)=>!i||L[i-1].b>=r.b),'dung lượng theo bảng: đơn, tài xế…, nhật ký quản trị, ảnh, xếp từ lớn tới nhỏ',x.tb);
   ok(x.upd===undefined,'chạy thử không có tệp dữ liệu: không báo giờ cập nhật');
   {const os=require('os'),f=path.join(os.tmpdir(),'nvc-upd-'+process.pid+'.t'),Y=makeServer({file:':memory:',push:false,updFile:f});ok(Y.storInfo().upd===0,'chưa có tệp ghi giờ nvc-update: báo 0 (thẻ sức khoẻ tô đỏ)');
    fs.writeFileSync(f,'1700000000\n');ok(Y.storInfo().upd===1700000000000,'nvc-update ghi giờ (giây): máy chủ đọc ra mốc giờ');fs.rmSync(f);Y.db.close()}}
  // Nhắc nghỉ: 9 giờ báo tài xế, 10 giờ báo quản trị (mỗi ngày một lần)
  {const a0=Date.parse(new Date(t+7*36e5).toISOString().slice(0,10)+'T00:00:00+07:00');
   sync({a:A('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok},[{tbl:'drivers',key:'D2',rec:{...cu('D2'),on:true,onLog:[[a0+60e3,0]]},base:sv('D2')}]);
   const tt=a0+9.5*36e5;const r9=S.restSweep(tt);ok(r9.some(x=>x[0]==='D2'&&x[1]===9)&&!r9.some(x=>x[1]===10),'nhận đơn 9 giờ trong ngày: nhắc tài xế nghỉ',r9);
   const r10=S.restSweep(a0+10.2*36e5);ok(r10.some(x=>x[0]==='D2'&&x[1]===10)&&S.restSweep(a0+10.5*36e5).length===0&&cu('D2').on,'quá 10 giờ: báo quản trị một lần; mặc định không tự tắt',r10)}
  // Báo cáo tuần: sáng thứ Hai
  {const mon=Date.parse('2026-12-28T08:00:00+07:00'),sun=Date.parse('2026-12-27T08:00:00+07:00');
   ok(S.weekSweep(sun)===null&&S.weekSweep(mon)&&S.weekSweep(mon+36e5)===null,'báo cáo tuần chỉ gửi sáng thứ Hai, một lần');
   const w=S.weekReport(t);ok(typeof w.miss==='number'&&typeof w.over==='number','báo cáo tuần đếm quên kết thúc ca, ảnh sai người, ngày lái quá 10 giờ',w)}
  // Ảnh máy chủ chưa có (chụp trước bản 2.14.0)
  {const tA=A('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok;sync({d:t1},[{tbl:'drivers',key:'D1',rec:{...cu('D1'),fvLog:[{t:t+5,why:'Bắt đầu ca (bật nhận đơn)',ok:true,pic:PRE+'mat0abc'},...cu('D1').fvLog]},base:sv('D1')}]);
   const r=A('mmiss',{toks:{a:tA}})[1];ok(r.n===1&&r.list[0].key==='D1'&&r.list[0].nm==='Minh'&&A('mmiss',{toks:{d:t1}})[0]===401,'quản trị thấy hồ sơ có ảnh mà máy chủ chưa có (để nhắc gửi bù)',r)}
  {const tA=A('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok,r1=A('nudge',{toks:{a:tA},id:'D1'}),r2=A('nudge',{toks:{a:tA},id:'D1'});
   ok(r1[0]===200&&!r1[1].again&&r2[1].again&&A('nudge',{toks:{a:tA},id:'X9'})[0]===404&&A('nudge',{toks:{d:t1},id:'D1'})[0]===401,'quản trị nhắc tài xế mở app gửi bù ảnh (mỗi ngày một lần)')}
  // Chế độ bảo trì, thao tác hàng loạt, nhật ký tải dữ liệu
  {const tA=A('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok;S.admSet('kt2','matkhau789','kt');const tK=A('login',{role:'a',u:'kt2',pw:'matkhau789'})[1].tok;
   ok(A('maint',{toks:{a:tK},on:true})[0]===403,'chỉ tài khoản chủ bật được chế độ bảo trì');
   ok(A('maint',{toks:{a:tA},on:true,msg:'Nâng cấp máy chủ'})[1].on&&S.api('GET','/api/health',null,'')[1].maint.msg==='Nâng cấp máy chủ','bật bảo trì: máy chủ báo cho mọi app');
   const tc=A('login',{ph:'0912000111',code:A('otp',{ph:'0912000111',role:'c'})[1].demo,role:'c'})[1].tok;
   const r=sync({c:tc},[{tbl:'orders',key:'VC990001',rec:{id:'VC990001',uid:'0912000111',s:0,t,fee:30000},base:0}]);
   ok(r.maint&&r.rejected.length===1&&!S.dump().tables.orders.VC990001,'đang bảo trì: khách không tạo được đơn mới',r);
   A('maint',{toks:{a:tA},on:false});ok(!S.api('GET','/api/health',null,'')[1].maint,'tắt bảo trì');
   const recs=[];for(let i=0;i<22;i++)recs.push({tbl:'promos',key:'BK'+i,rec:{code:'BK'+i,pct:5},base:0});sync({a:tA},recs);
   const sv=S.dump().tables.promos;sync({a:tK},recs.map(x=>({tbl:'promos',key:x.key,rec:null,base:sv[x.key]._sv})));
   ok(S.db.prepare("SELECT COUNT(*) n FROM log WHERE what='Thao tác hàng loạt' AND who='a:kt2'").get().n===1,'nhân viên xoá hơn 20 bản ghi trong 10 phút: ghi nhật ký, báo chủ');
   ok(A('exlog',{toks:{a:tK},what:'Danh sách khách (CSV)',n:120})[1].ok&&S.db.prepare("SELECT COUNT(*) n FROM log WHERE what='Tải dữ liệu' AND who='a:kt2'").get().n===1&&A('exlog',{toks:{}})[0]===401,'nhân viên tải dữ liệu khách: ghi nhật ký, báo chủ')}
  // Máy lạ đăng nhập quản trị, tự khoá, quyền tải dữ liệu, báo cáo tuần kinh doanh, lệnh bảo trì
  {const L=dev=>A('login',{role:'a',u:'kt2',pw:'matkhau789',dev},'5.5.5.5'),nd=()=>S.db.prepare("SELECT COUNT(*) n FROM log WHERE what='Đăng nhập từ máy mới' AND who='a:kt2'").get().n;
   L('Máy tính văn phòng');const n0=nd();L('Máy tính văn phòng');ok(nd()===n0,'đăng nhập lại trên máy quen: không báo');
   L('Điện thoại lạ');ok(nd()===n0+1&&/Điện thoại lạ · 5\.5\.5\.5/.test(S.db.prepare("SELECT x FROM log WHERE what='Đăng nhập từ máy mới' ORDER BY rowid DESC").get().x),'đăng nhập từ máy mới: ghi nhật ký, báo chủ');
   const tA=A('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok,tK=L('Máy tính văn phòng')[1].tok,c0=A('acfg',{toks:{a:tA}})[1];
   ok(c0.idle===30&&c0.staff.some(x=>x.u==='kt2')&&A('acfg',{toks:{a:tK}})[1].ex===true&&!A('acfg',{toks:{a:tK}})[1].staff,'mặc định: tự khoá sau 30 phút, nhân viên được tải dữ liệu');
   ok(A('acfg',{toks:{a:tK},set:{idle:0}})[0]===403,'nhân viên không đổi được cài đặt bảo mật');
   const c1=A('acfg',{toks:{a:tA},set:{idle:15,noex:['kt2','chu','khongco']}})[1];ok(c1.ok&&c1.idle===15&&JSON.stringify(c1.noex)==='["kt2"]','chủ đặt tự khoá 15 phút, chặn kt2 tải dữ liệu (không chặn được chủ)',c1);
   ok(A('acfg',{toks:{a:tK}})[1].ex===false&&A('exlog',{toks:{a:tK},what:'khach.csv'})[0]===403&&S.db.prepare("SELECT COUNT(*) n FROM log WHERE what='Bị chặn tải dữ liệu'").get().n===1,'nhân viên bị chặn: máy chủ từ chối, ghi nhật ký');
   A('acfg',{toks:{a:tA},set:{noex:[]}});ok(A('exlog',{toks:{a:tK},what:'khach.csv'})[0]===200,'chủ cho phép lại: tải được');
   const rec=(id,dt,x)=>({tbl:'orders',key:id,rec:{id,uid:'0912000111',t:t-dt*864e5,total:50000,s:4,dId:'D1',drv:['Minh','59X1','0901000001','D1'],...x},base:0});
   sync({a:tA},[rec('VCB1',1),rec('VCB2',2),rec('VCB3',3,{s:0,cancel:{t}}),rec('VCB4',10),{tbl:'tickets',key:'TKB1',rec:{id:'TKB1',uid:'0912000111',t:t-864e5,msg:'x'},base:0}]);
   const z=S.bizWeek(t);ok(z.orders>=3&&z.done>=2&&z.cancel>=1&&z.rev>=100000&&z.top&&z.top.n==='Minh'&&z.tk>=1&&z.prev>=1,'báo cáo tuần kinh doanh: số đơn, doanh thu, tài xế chạy nhiều nhất, yêu cầu hỗ trợ, so với tuần trước',z)}
  // Đổi mật khẩu đăng xuất mọi máy; mã 2 lớp; bắt buộc mã 2 lớp; giới hạn IP; nhật ký máy chủ
  {const tO=A('login',{role:'a',u:'kt2',pw:'matkhau789'})[1].tok;S.admSet('kt2','matkhau999','kt');
   ok(!A('me',{toks:{a:tO}})[1].a&&S.db.prepare("SELECT COUNT(*) n FROM log WHERE what='Đổi mật khẩu quản trị'").get().n===1,'đổi mật khẩu trên VPS: máy đang đăng nhập bị đăng xuất, ghi nhật ký');
   const LK=x=>A('login',{role:'a',u:'kt2',pw:'matkhau999',...x}),tK=LK()[1].tok,st=()=>Math.floor(t/3e4);
   const n1=A('atotp',{toks:{a:tK},step:'new'})[1];ok(/^[A-Z2-7]{32}$/.test(n1.sec)&&/^otpauth:\/\/totp\/NVC:kt2\?secret=/.test(n1.url),'tạo khoá mã 2 lớp (dán hoặc quét vào Google Authenticator)');
   ok(A('atotp',{toks:{a:tK},step:'on',code:'000000'})[0]===400,'mã sai: chưa bật');
   const on1=A('atotp',{toks:{a:tK},step:'on',code:S.hotp(n1.sec,st())})[1];ok(on1.ok,'mã đúng: bật mã 2 lớp');t+=3e4;
   const BK=on1.codes||[];ok(BK.length===10&&BK.every(x=>/^[a-z2-9]{4}-[a-z2-9]{4}$/.test(x))&&new Set(BK).size===10,'bật mã 2 lớp: nhận 10 mã dự phòng khác nhau',BK);
   ok(!/[a-z2-9]{4}-[a-z2-9]{4}/.test(JSON.stringify(S.db.prepare("SELECT v FROM kv WHERE k='totpbk:kt2'").get()))&&A('atotp',{toks:{a:tK},step:'info'})[1].bk===10,'máy chủ chỉ lưu bản băm của mã dự phòng; xem được số mã còn lại');
   {const r1=LK({totp:BK[0].toUpperCase().replace('-',' ')});ok(r1[1].tok&&r1[1].bk===9,'mất điện thoại: đăng nhập bằng mã dự phòng (không phân biệt hoa thường, dấu cách)',r1[1]);
    ok(LK({totp:BK[0]})[1].err==='totpbad'&&LK({totp:'abcd-efgh'})[1].err==='totpbad','mã dự phòng đã dùng hoặc bịa: không vào được');
    ok(S.db.prepare("SELECT COUNT(*) n FROM log WHERE what='Dùng mã dự phòng 2 lớp' AND who='a:kt2'").get().n===1,'nhật ký ghi lần dùng mã dự phòng')}
   {ok(A('atotp',{toks:{a:tK},step:'codes',code:'000000'})[0]===400,'tạo bộ mã mới: cần mã 6 số đúng');
    const nb=A('atotp',{toks:{a:tK},step:'codes',code:S.hotp(n1.sec,st())})[1];t+=3e4;
    ok(nb.codes.length===10&&LK({totp:BK[1]})[1].err==='totpbad'&&LK({totp:nb.codes[0]})[1].tok,'tạo bộ mã mới: bộ cũ hết hiệu lực, bộ mới dùng được')}
   {const ins=S.db.prepare('INSERT INTO log(t,who,what,x) VALUES(?,?,?,?)');ins.run(t-60e3,'a:kt2','Tải dữ liệu','Danh sách khách');ins.run(t-120e3,'a:kt2','Tải dữ liệu','Đơn hàng');ins.run(t-8*864e5,'a:kt2','Tải dữ liệu','cũ quá 7 ngày');
    const z=S.secWeek(t);ok(z.bk>=1&&z.bad>=2&&z.dl>=2&&z.dlBy[0].u==='kt2'&&z.warn,'tóm tắt bảo mật tuần: đếm đăng nhập sai, dùng mã dự phòng, nhân viên tải dữ liệu (chỉ 7 ngày)',z);
    const tx=S.secText(z);ok(/lần đăng nhập quản trị sai/.test(tx)&&/kt2 \d+/.test(tx)&&/\d+ lần dùng mã dự phòng/.test(tx),'nội dung thông báo tuần cho chủ',tx)}

   ok(LK()[1].err==='totp'&&LK({totp:'123456'})[1].err==='totpbad','có mã 2 lớp: thiếu hoặc sai mã thì không vào được');
   const c=S.hotp(n1.sec,st());ok(LK({totp:c})[1].tok&&LK({totp:c})[1].err==='totpbad','mã đúng vào được; dùng lại cùng mã thì bị từ chối');t+=3e4;
   const tK2=LK({totp:S.hotp(n1.sec,st())})[1].tok;t+=3e4;
   ok(A('atotp',{toks:{a:tK2},step:'off',code:S.hotp(n1.sec,st())})[1].ok&&!LK()[1].err,'tắt mã 2 lớp (cần mã đúng)');
   const tA=A('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok;A('acfg',{toks:{a:tA},set:{totpReq:true}});
   const r=LK();ok(r[1].totpSetup&&A('maint',{toks:{a:r[1].tok}})[0]===401&&A('acfg',{toks:{a:r[1].tok}})[0]===401,'chủ bắt buộc mã 2 lớp: nhân viên chưa bật chỉ vào được màn bật mã',r[1]);
   const n2=A('atotp',{toks:{a:r[1].tok},step:'new'})[1];t+=3e4;A('atotp',{toks:{a:r[1].tok},step:'on',code:S.hotp(n2.sec,st())});
   ok(A('maint',{toks:{a:r[1].tok}})[0]===200,'bật xong: dùng trang quản lý bình thường');t+=3e4;
   const tK3=LK({totp:S.hotp(n2.sec,st())})[1].tok;t+=3e4;ok(A('atotp',{toks:{a:tK3},step:'off',code:S.hotp(n2.sec,st())})[0]===403,'đang bắt buộc: nhân viên không tự tắt được');
   A('acfg',{toks:{a:tA},set:{totpReq:false,ips:['9.9.9.','10.0.0.5','bậy bạ']}});t+=3e4;
   const ipL=ip=>S.api('POST','/api/login',{role:'a',u:'kt2',pw:'matkhau999',totp:S.hotp(n2.sec,st())},ip);
   ok(ipL('1.1.1.1')[1].err==='ip'&&S.db.prepare("SELECT COUNT(*) n FROM log WHERE what='Chặn đăng nhập quản trị ngoài mạng cho phép'").get().n===1,'giới hạn IP: nhân viên ngoài mạng cho phép bị chặn, báo chủ');
   ok(ipL('9.9.9.4')[1].tok&&S.api('POST','/api/login',{role:'a',u:'chu',pw:'matkhau123'},'1.1.1.1')[1].tok,'trong dải cho phép vào được; tài khoản chủ không bị chặn');
   ok(JSON.stringify(A('acfg',{toks:{a:tA}})[1].ips)==='["9.9.9.","10.0.0.5"]','chỉ lưu IP hợp lệ');A('acfg',{toks:{a:tA},set:{ips:[]}});
   const g=A('alog',{toks:{a:tA},what:'Bật mã 2 lớp',opt:1})[1];ok(g.n===2&&g.rows.every(x=>x.what==='Bật mã 2 lớp')&&g.opt.what.includes('Tắt mã 2 lớp')&&g.opt.who.includes('a:kt2'),'nhật ký máy chủ: chủ lọc theo việc, có danh sách người và việc',g.n);
   const gk=A('alog',{toks:{a:tK3},days:7})[1];ok(gk.rows.length&&gk.rows.every(x=>x.who==='a:kt2'),'nhân viên chỉ xem nhật ký của mình');
   ok(A('alog',{toks:{a:tA},q:'kt2',days:1,n:3})[1].rows.length===3,'tìm chữ, giới hạn số dòng')}
  {const S=makeServer({file:':memory:',push:false,otp:'show'});S.admSet('chu','matkhau123','chu');S.admSet('kt','matkhau123','kt');const A=(p,b)=>S.api('POST','/api/'+p,b,''),LA=u=>A('login',{role:'a',u,pw:'matkhau123'})[1].tok,a=LA('chu'),k=LA('kt'),ph='0907000111';
   const c=A('login',{role:'c',ph,code:A('otp',{role:'c',ph})[1].demo})[1].tok,H=()=>S.api('GET','/api/health',null,'')[1].tat||null,T=(k2,off,tk)=>A('tat',{toks:{a:tk||a},k:k2,off});
   const O=(id,x)=>({tbl:'orders',key:id,base:0,rec:{id,uid:ph,t:1,s:0,manual:true,total:9,...x}}),SY=L=>S.sync({toks:{c},changes:L,since:0})[1];
   ok(H()===null&&T('ride',true,k)[0]===403&&T('bay',true)[0]===400&&T('ride',true)[1].off.ride&&H().ride,'công tắc tính năng: chỉ chủ tắt được, app khách biết qua health');
   const r=SY([O('VC1',{kind:'ride'}),O('VC2')]);ok(r.rejected.map(x=>x.key).join()==='VC1'&&r.ok.some(x=>x.key==='VC2')&&r.tat.ride,'tắt Đi xe: chuyến mới bị từ chối, giao hàng vẫn nhận',r);
   T('later',true);T('promo',true);ok(SY([O('VC3',{at:5}),O('VC4',{at:5,recur:'DK1'}),O('VC5',{promo:'VCMOI'})]).rejected.map(x=>x.key).join()==='VC3,VC5','tắt hẹn giờ, mã giảm giá: đơn định kỳ vẫn tạo được');
   SY([{tbl:'users',key:ph,base:0,rec:{ph,n:'Khách',pays:{wallet:9,tx:[]}}}]);const g=S.db.prepare("SELECT sv,rec FROM rec WHERE tbl='users' AND key=?").get(ph),me={sv:g.sv,rec:JSON.parse(g.rec)},U=x=>({tbl:'users',key:ph,base:me.sv,rec:{...me.rec,...x}});
   const w=SY([O('VC6',{kind:'ride'}),U({pays:{wallet:0,tx:[{x:'Trả phí đơn VC6',a:-9}]}})]);ok(w.rejected.some(x=>x.tbl==='users'),'đơn bị từ chối thì không trừ ví',w);
   ok(SY([U({n:'Tên mới'})]).ok.some(x=>x.tbl==='users'),'sửa hồ sơ bình thường vẫn được');
   ok(A('apply',{ph,code:'1'})[1].err!=='off'&&(T('reg',true),A('apply',{ph,code:'1'})[1].err==='off'),'tắt đăng ký tài xế: máy chủ không nhận hồ sơ mới');
   for(const x of ['ride','later','promo','reg'])T(x,false);ok(H()===null&&SY([O('VC7',{kind:'ride'})]).ok.some(x=>x.key==='VC7')&&S.db.prepare("SELECT COUNT(*) n FROM log WHERE what='Bật lại tính năng'").get().n===4,'bật lại: nhận đơn như cũ, có ghi nhật ký');S.db.close()}
  {const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nvc-mt-')),f=path.join(dir,'nvc.db'),run=(...x)=>require('child_process').execFileSync(process.execPath,['--disable-warning=ExperimentalWarning',path.join(__dirname,'..','server','nvc-server.js'),'bao-tri',...x],{env:{...process.env,NVC_DB:f}}).toString();
   makeServer({file:f,push:false}).db.close();const o1=run('bat','Đang','khôi','phục');const X=makeServer({file:f,push:false}),h=X.api('GET','/api/health',null,'')[1];
   ok(/Đã bật/.test(o1)&&h.maint&&h.maint.msg==='Đang khôi phục','lệnh nvc bao-tri bat: app khách thấy đang bảo trì',h);X.db.close();run('tat');
   const Y=makeServer({file:f,push:false});ok(!Y.api('GET','/api/health',null,'')[1].maint,'lệnh nvc bao-tri tat');Y.db.close()}
  // Tài xế ẩn ảnh với khách: link theo dõi chưa đăng nhập không tải được nữa
  {const ka=cu('D1').avS.split('#m=')[1];sync({d:t1},[{tbl:'drivers',key:'D1',rec:{...cu('D1'),avOff:true},base:sv('D1')}]);
   t+=61e3;ok(A('m',{toks:{},k:[ka]})[0]===401,'tài xế tắt "hiện ảnh cho khách": khách chưa đăng nhập không tải được ảnh')}
  // Sao lưu tải về (chỉ tài khoản chủ), báo khi nvc-watch khởi động lại
  {const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nvc-bak-')),f=path.join(dir,'nvc.db'),bd=path.join(dir,'sao-luu');
   const X=makeServer({file:f,backupDir:bd,push:false});X.admSet('chu','matkhau123','chu');X.admSet('ketoan','matkhau456','kt');
   const lg=(u,pw)=>X.api('POST','/api/login',{role:'a',u,pw},'')[1].tok;ok(X.bakFile({toks:{a:lg('chu','matkhau123')}})[0]===404,'chưa có bản sao lưu: báo chưa có');
   X.backup(bd);const tc=lg('chu','matkhau123');ok(X.bakFile({toks:{a:tc}})[1].err==='repw','tải bản sao lưu: phải nhập lại mật khẩu');X.api('POST','/api/repw',{toks:{a:tc},pw:'matkhau123'},'');const r=X.bakFile({toks:{a:tc}});ok(r[0]===200&&fs.existsSync(r[1].file)&&X.bakFile({toks:{a:lg('ketoan','matkhau456')}})[0]===403,'tài khoản chủ tải được bản sao lưu mới nhất; kế toán thì không',r[1]);
   {const T=Date.now();ok(X.bakNag(T)===false,'vừa tải sao lưu: không nhắc');ok(X.bakNag(T+8*864e5)===true,'quá 7 ngày chưa tải sao lưu: nhắc tài khoản chủ');
    const si=X.storInfo();ok(si.dl>0&&si.bakT>0&&si.up>=0,'thẻ dung lượng có: lần tải về gần nhất, bản sao lưu mới nhất, thời gian máy chạy',si)}
   ok(X.bootNote()===false,'khởi động bình thường: không báo');fs.writeFileSync(path.join(dir,'watch-restart'),'1');
   ok(X.bootNote()===true&&X.storInfo().watch>0&&!fs.existsSync(path.join(dir,'watch-restart'))&&X.db.prepare("SELECT COUNT(*) n FROM log WHERE what LIKE 'Máy chủ không trả lời%'").get().n===1,'nvc-watch vừa khởi động lại: máy chủ ghi nhật ký, báo quản trị');
   X.db.close();fs.rmSync(dir,{recursive:true,force:true})}
  t+=91*864e5;const g=S.mediaSweep(t),x2=cu('D1');
  ok(g.fv===3&&x2.fvLog.length===0&&!A('m',{toks:{d:t1},k:[k,ko]})[1].m[k],'ảnh khuôn mặt quá 90 ngày: tự dọn, xoá cả ảnh trên máy chủ',g);
  S.db.close()}
async function browser3(){console.log('9. Trình duyệt + máy chủ thật: vân tay (máy quét ảo của Chrome)');
  const {chromium}=require('playwright');
  const BD=fs.mkdtempSync(path.join(os.tmpdir(),'nvc-bb-')),L=await listen({port:0,static:path.join(__dirname,'..'),otp:'show',file:path.join(BD,'nvc.db'),backupDir:path.join(BD,'sao-luu'),offPw:'mat-khau-ngoai-vps'}),U=`http://localhost:${L.port}/`,S=L.S;S.admSet('chu','matkhau123','chu');
  {const ta=S.api('POST','/api/login',{role:'a',u:'chu',pw:'matkhau123'},'')[1].tok;S.sync({toks:{a:ta},changes:[{tbl:'drivers',key:'D1',rec:{id:'D1',n:'Minh',ph:'0901000001',veh:'bike',plate:'59X1-123.45',on:false},base:0}]})}
  const b=await chromium.launch(),E=[];
  try{const c=await b.newContext({viewport:{width:390,height:844}});await require('./gates-off.js')(c);await c.addInitScript(()=>{localStorage.setItem('vc_tour_d','1')});
    const d=await c.newPage();d.on('pageerror',e=>E.push(e.message));await d.goto(U+'driver.html');await d.waitForTimeout(2500);
    const cdp=await c.newCDPSession(d);await cdp.send('WebAuthn.enable');
    await cdp.send('WebAuthn.addVirtualAuthenticator',{options:{protocol:'ctap2',transport:'internal',hasResidentKey:true,hasUserVerification:true,isUserVerified:true,automaticPresenceSimulation:true}});
    const until=(fn,ms=12000)=>d.waitForFunction(fn,null,{timeout:ms,polling:200}).then(()=>true,()=>false);
    await d.fill('#ph','0901000001');await d.click('#go');await d.waitForSelector('#demoOtp');await d.fill('#otp',await d.textContent('#demoOtp'));
    ok(await until(()=>!!document.getElementById('vtAsk')),'đăng nhập bằng mã: mời bật vân tay');await d.click('#vtYes');
    ok(await until(()=>localStorage.getItem('vc_pk_ph'))&&S.db.prepare("SELECT COUNT(*) n FROM pk WHERE did='D1'").get().n===1,'bật vân tay: máy chủ lưu khoá công khai của máy này');
    {const o9=S.api('POST','/api/otp',{ph:'0901000001',role:'d'},'9.9.9.9')[1];if(!o9.demo){S.db.exec('DELETE FROM otp')}const c9=o9.demo||S.api('POST','/api/otp',{ph:'0901000001',role:'d'},'9.9.9.9')[1].demo,k9=S.api('POST','/api/login',{ph:'0901000001',role:'d',code:c9,dev:'Máy lạ X',did:'x9'},'9.9.9.9')[1].tok;ok(!!k9,'máy khác đăng nhập cùng tài xế');
     await d.click('[data-t="me"]');ok(await until(()=>/Máy lạ X/.test((document.getElementById('tbCard')||{}).textContent||'')),'tab Tôi: thấy máy khác đang đăng nhập');if(process.env.SHOTS)await d.locator('#tbCard').screenshot({path:process.env.SHOTS+'/36-may.png'});
     await d.locator('#tbCard .opt',{hasText:'Máy lạ X'}).locator('[data-tbx]').click();ok(await until(()=>!/Máy lạ X/.test(document.getElementById('tbCard').textContent))&&S.api('POST','/api/me',{toks:{d:k9}},'')[1].bad.includes('d'),'đăng xuất máy đó từ app: máy đó hết hiệu lực')}
    await d.evaluate(()=>VC.srv.logout('d'));await d.goto(U+'driver.html');await d.waitForTimeout(2000);
    ok(await until(()=>!!document.getElementById('vtGo')),'đăng xuất: màn đăng nhập có nút vân tay');await d.click('#vtGo');
    ok(await until(()=>VC.srv.has('d')&&!document.getElementById('nav').classList.contains('hide')),'đăng nhập bằng vân tay qua máy chủ: vào app, không cần mã');
    ok(S.db.prepare("SELECT COUNT(*) n FROM log WHERE what='Đăng nhập bằng vân tay'").get().n===1,'nhật ký ghi lần đăng nhập bằng vân tay');
    // Trang quản lý: bật vân tay ở tab Bảo mật, đăng xuất, đăng nhập lại bằng vân tay
    {const m=await c.newPage();m.on('pageerror',e=>E.push(e.message));m.on('dialog',x=>x.accept().catch(()=>{}));await m.goto(U+'admin.html');await m.waitForSelector('#pu');
     const cm=await c.newCDPSession(m);await cm.send('WebAuthn.enable');await cm.send('WebAuthn.addVirtualAuthenticator',{options:{protocol:'ctap2',transport:'internal',hasResidentKey:true,hasUserVerification:true,isUserVerified:true,automaticPresenceSimulation:true}});
     const u2=(fn,ms=12000)=>m.waitForFunction(fn,null,{timeout:ms,polling:200}).then(()=>true,()=>false);
     await m.fill('#pu','chu');await m.fill('#pw','matkhau123');await m.click('#pgo');await m.waitForSelector('#tabs:not(.hide)');await m.click('[data-tab="sec"]');
     ok(await u2(()=>!!document.getElementById('apkAdd')),'quản trị: thẻ bật vân tay');await m.click('#apkAdd');
     ok(await u2(()=>/Đã bật trên 1 máy/.test(document.getElementById('apkCard').textContent))&&S.db.prepare("SELECT COUNT(*) n FROM pk WHERE did='a:chu'").get().n===1,'quản trị bật vân tay: máy chủ lưu khoá công khai');
     await m.evaluate(()=>{VC.srv.logout('a');sessionStorage.clear()});await m.goto(U+'admin.html');
     ok(await u2(()=>!!document.getElementById('apkGo')),'màn đăng nhập quản trị có nút vân tay');await m.click('#apkGo');
     ok(await u2(()=>VC.srv.has('a')&&!document.getElementById('tabs').classList.contains('hide')),'quản trị đăng nhập bằng vân tay, không cần mật khẩu');
     await m.click('[data-tab="sec"]');ok(await u2(()=>!!document.getElementById('aIdle')),'chủ thấy cài đặt tự khoá và quyền tải dữ liệu');
     ok(await u2(()=>document.querySelectorAll('#hlT tr').length>=9&&/Sao lưu ngoài VPS.*chưa cài/s.test(document.getElementById('hlT').textContent)&&/Mã 2 lớp của nhân viên/.test(document.getElementById('hlT').textContent)),'chủ thấy thẻ Sức khoẻ hệ thống: từng mục xanh/vàng/đỏ kèm cách sửa',await m.evaluate(()=>(document.getElementById('hlCard')||{}).innerText));
     ok(await m.evaluate(()=>document.querySelector('#hlT tr[data-lv="warn"]')&&/việc nên xem|cần sửa/.test(document.getElementById('hlSum').textContent)),'tóm tắt số việc cần xem ở đầu thẻ');
     await m.selectOption('#aStale','90');ok(await (async()=>{for(let i=0;i<30;i++){if(JSON.parse(S.db.prepare("SELECT v FROM kv WHERE k='acfg'").get()?.v||'{}').stale===90)return true;await m.waitForTimeout(200)}return false})(),'chủ chọn tự khoá tài khoản không dùng sau 90 ngày: lưu trên máy chủ');
     await m.selectOption('#aNight','22-6');ok(await (async()=>{for(let i=0;i<30;i++){if(JSON.parse(S.db.prepare("SELECT v FROM kv WHERE k='acfg'").get()?.v||'{}').night==='22-6')return true;await m.waitForTimeout(200)}return false})(),'chủ chọn báo đăng nhập ngoài giờ 22–6 giờ: lưu trên máy chủ');
     await m.evaluate(()=>VC.srv.cerr('Thử báo lỗi từ trình duyệt','admin.html',7));ok(await (async()=>{for(let i=0;i<30;i++){if(S.cerrSum().top.some(y=>y.m==='Thử báo lỗi từ trình duyệt'&&y.pg==='admin.html'))return true;await m.waitForTimeout(200)}return false})(),'lỗi JavaScript trên trình duyệt được gửi về máy chủ');await m.selectOption('#aIdle','15');
     ok(await u2(()=>true)&&await (async()=>{for(let i=0;i<30;i++){if(JSON.parse(S.db.prepare("SELECT v FROM kv WHERE k='acfg'").get()?.v||'{}').idle===15)return true;await m.waitForTimeout(200)}return false})(),'đổi tự khoá 15 phút: lưu trên máy chủ');
     await m.click('#tpNew');ok(await u2(()=>!!document.getElementById('tpSec')&&!!document.querySelector('#tpBox svg')),'bật mã 2 lớp: hiện mã QR và khoá');
     const sec=(await m.textContent('#tpSec')).replace(/\s/g,''),st=()=>Math.floor(Date.now()/3e4);await m.fill('#tpCode',S.hotp(sec,st()));await m.click('#tpOn');
     ok(await u2(()=>!!document.getElementById('tpbkBox')&&document.getElementById('tpbkList').textContent.trim().split('\n').length===10),'bật xong: hiện 10 mã dự phòng một lần để chép hoặc tải về');
     const bk=(await m.textContent('#tpbkList')).trim().split('\n');await m.click('#tpbkDone');
     ok(await u2(()=>/đã bật mã 2 lớp/.test((document.getElementById('totpCard')||{}).textContent||'')&&/Còn 10 mã dự phòng/.test(document.getElementById('tpbkN').textContent)),'nhập mã đúng: tài khoản bật mã 2 lớp, thấy còn 10 mã dự phòng');
     await m.evaluate(()=>{const p=performance.now.bind(performance);performance.now=()=>p()+16*6e4;VC.sec.tick()}).catch(()=>{});
     await m.waitForSelector('#pu',{timeout:15000}).catch(()=>{});ok(await u2(()=>!!document.getElementById('pu')&&/tự khoá/.test(document.getElementById('pe').textContent)&&!VC.srv.has('a')),'16 phút không dùng: trang quản lý tự khoá, phải đăng nhập lại');
     await m.fill('#pu','chu');await m.fill('#pw','matkhau123');await m.click('#pgo');ok(await u2(()=>!!document.getElementById('ptp')),'đăng nhập bằng mật khẩu: hỏi thêm mã 6 số');
     await m.click('#ptpBk');await m.fill('#ptp',bk[3]);await m.click('#pgo');ok(await u2(()=>VC.srv.has('a')&&!document.getElementById('tabs').classList.contains('hide')),'mất điện thoại: mật khẩu và mã dự phòng đúng thì vào được');
     await m.click('[data-tab="sec"]');ok(await u2(()=>/Còn 9 mã dự phòng/.test((document.getElementById('tpbkN')||{}).textContent||'')),'dùng 1 mã: tab Bảo mật báo còn 9 mã');
     await m.fill('#tpbkC',S.hotp(sec,st()+1));await m.click('#tpbkGo');ok(await u2(()=>!!document.getElementById('tpbkList'))&&!(await m.textContent('#tpbkList')).includes(bk[0]),'tạo bộ mã dự phòng mới (nhập mã 6 số), khác bộ cũ');await m.click('#tpbkDone');
     await m.evaluate(()=>{VC.srv.logout('a');sessionStorage.clear()});await m.goto(U+'admin.html');await m.waitForSelector('#pu');
     await m.fill('#pu','chu');await m.fill('#pw','matkhau123');await m.click('#pgo');await u2(()=>!!document.getElementById('ptp'));
     await m.waitForTimeout((st()+1)*3e4-Date.now()+300); // mã của bước 30 giây kế tiếp đã dùng ở trên: chờ sang bước mới
     await m.fill('#ptp',S.hotp(sec,st()+1));await m.click('#pgo');ok(await u2(()=>VC.srv.has('a')&&!document.getElementById('tabs').classList.contains('hide')),'mật khẩu và mã 6 số đúng: vào trang quản lý');
     await m.click('[data-tab="log"]');ok(await u2(()=>/Bật mã 2 lớp/.test((document.getElementById('slogCard')||{}).textContent||'')),'tab Nhật ký: hiện nhật ký trên máy chủ');
     {const T0=Date.UTC(2024,2,10,5);S.db.prepare('INSERT INTO log(t,who,what,x) VALUES(?,?,?,?)').run(T0,'a:chu','Sửa bảng giá','cũ');S.logArch(Date.now());await m.click('[data-tab="dash"]');await m.click('[data-tab="log"]');
      ok(await u2(()=>/^03\/2024 · 1 dòng$/.test((document.querySelector('[data-logz]')||{}).textContent||'')),'tab Nhật ký: có danh sách nhật ký cũ đã nén theo tháng');
      const [d]=await Promise.all([m.waitForEvent('download'),m.click('[data-logz="2024-03"]')]);ok(d.suggestedFilename()==='nhat-ky-quan-tri-2024-03.csv'&&/Sửa bảng giá","cũ"/.test(fs.readFileSync(await d.path(),'utf8')),'tải được nhật ký cũ dạng CSV');
      S.backup(path.join(BD,'sao-luu'));await m.reload();await m.click('[data-tab="sec"]');await m.waitForSelector('#hlBak',{timeout:9000}).catch(()=>{});const [e]=await Promise.all([m.waitForEvent('download',{timeout:9000}).catch(()=>null),m.click('#hlBak',{timeout:3000}).then(async()=>{await m.fill('#rpwI','matkhau123',{timeout:5000});await m.click('#rpwGo')}).catch(()=>{})]);
      ok(e&&/^nvc-.*\.db\.nvc$/.test(e.suggestedFilename())&&fs.readFileSync(await e.path()).slice(0,7).toString()==='NVCENC1','thẻ sức khoẻ: tải được bản sao lưu đã mã hoá',e&&e.suggestedFilename());
      // Tệp lớn: sau khi tải lại trang vẫn trong 10 phút; máy chủ quên thì hỏi lại. Che số cho nhân viên
      const dl=(n,k)=>m.evaluate(([n,k])=>{const u=URL.createObjectURL(new Blob([('Lan,0912 345 678,+84987654321,1.250.000,VC0912345678\n').repeat(k)],{type:'text/csv'})),a=document.createElement('a');a.href=u;a.download=n;document.body.append(a);a.click();a.remove();URL.revokeObjectURL(u)},[n,k]);
      const [g]=await Promise.all([m.waitForEvent('download',{timeout:9000}),dl('lon.csv',900)]);ok(/0912 345 678/.test(fs.readFileSync(await g.path(),'utf8')),'chủ tải tệp lớn sau khi đã nhập mật khẩu: đủ số');
      ok(await m.evaluate(()=>VC.xd.mask('Lan,0912 345 678,+84987654321,1.250.000.000.000,=\"0912345678\",5,0912345678,02838123456,VC0912'))==='Lan,0912***678,0987***321,1.250.000.000.000,="0912***678",5,0912***678,0283***456,VC0912','che số điện thoại, giữ nguyên số tiền');
      ok(await u2(()=>!!document.getElementById('aMask')),'có ô bật che số');await m.click('#aMask');ok(await (async()=>{for(let i=0;i<30;i++){if(JSON.parse(S.db.prepare("SELECT v FROM kv WHERE k='acfg'").get().v).mask)return true;await m.waitForTimeout(200)}return false})(),'bật che số: lưu trên máy chủ');
      S.admSet('nv9','matkhau999','kt');{const c9=await b.newContext();await require('./gates-off.js')(c9);const w=await c9.newPage();w.on('pageerror',e=>E.push(e.message));await w.goto(U+'admin.html');await w.waitForSelector('#pu');await w.fill('#pu','nv9');await w.fill('#pw','matkhau999');await w.click('#pgo');await w.waitForSelector('#tabs:not(.hide)');
       const dw=(n,k)=>w.evaluate(([n,k])=>{const u=URL.createObjectURL(new Blob([('Lan,0912 345 678\n').repeat(k)],{type:'text/csv'})),a=document.createElement('a');a.href=u;a.download=n;a.click();URL.revokeObjectURL(u)},[n,k]);
       const [f]=await Promise.all([w.waitForEvent('download',{timeout:9000}),dw('nho.csv',3)]);ok(fs.readFileSync(await f.path(),'utf8')==='Lan,0912***678\n'.repeat(3),'nhân viên tải: số điện thoại đã che');
       await dw('lon.csv',2000);await w.waitForSelector('#rpwI');await w.fill('#rpwI','sai');await w.click('#rpwGo');ok(await w.waitForFunction(()=>/chưa đúng/.test(document.getElementById('rpwE').textContent),null,{timeout:6000}).then(()=>true,()=>false),'nhân viên tải tệp lớn: hỏi mật khẩu, sai thì báo');if(process.env.SHOTS)await w.screenshot({path:process.env.SHOTS+'/36-mk.png'});
       await w.fill('#rpwI','matkhau999');const [h]=await Promise.all([w.waitForEvent('download',{timeout:9000}),w.click('#rpwGo')]);ok(h.suggestedFilename()==='lon.csv','nhập đúng: tải được');await c9.close()}
      // Khoá sổ tháng trên trang Báo cáo
      await m.click('[data-tab="rep"]');await m.waitForSelector('[data-so="khoa"]');const mo=await m.locator('[data-so="khoa"]').first().getAttribute('data-m'),lk=()=>JSON.parse(S.db.prepare("SELECT v FROM kv WHERE k='so'").get().v).lock[mo];
      await m.click(`[data-so="khoa"][data-m="${mo}"]`);ok(await u2(()=>/Đã khoá.*chu/s.test(document.getElementById('soKs').textContent))&&lk().by==='chu','khoá sổ tháng trước: thẻ hiện Đã khoá, máy chủ lưu');if(process.env.SHOTS)await m.locator('#soKs').screenshot({path:process.env.SHOTS+'/37-khoa-so.png'});
      await m.click(`[data-so="mo"][data-m="${mo}"]`);ok(await u2(()=>/Ghi lý do mở lại/.test(document.body.textContent))&&!!lk(),'mở lại không ghi lý do: không cho');
      await m.evaluate(()=>{window.prompt=()=>'nhập thiếu đơn'});await m.click(`[data-so="mo"][data-m="${mo}"]`);ok(await u2(()=>!document.querySelector('[data-so="mo"]'))&&!lk(),'ghi lý do: mở lại được');
      for(let i=0;i<9;i++)S.diskSweep(Date.now()-(9-i)*864e5,{free:40e9-i*1.5e9,total:60e9});for(let i=0;i<20;i++)S.spdAdd(12,'sync');S.slowSweep(Date.now());await m.reload();await m.click('[data-tab="sec"]');
      ok(await u2(()=>/Tốc độ máy chủ.*Dự đoán ổ đĩa.*đầy sau khoảng 18 ngày/s.test((document.getElementById('hlT')||{}).textContent||'')),'thẻ sức khoẻ: tốc độ máy chủ và ngày ổ đĩa đầy');await m.click('[data-tab="dash"]');ok(await u2(()=>!!document.querySelector('#dkCh polyline')),'Tổng quan: biểu đồ chỗ trống ổ đĩa');if(process.env.SHOTS)await m.locator('#storCard').screenshot({path:process.env.SHOTS+'/36-o-dia.png'});
      await m.click('[data-tab="log"]')}
     await m.selectOption('#slK','Bật mã 2 lớp');ok(await u2(()=>/^1 dòng/.test(document.querySelector('#slT p').textContent)),'lọc nhật ký máy chủ theo việc');await m.close()}
  }finally{await b.close();await L.close()}
  ok(E.length===0,'không có lỗi JavaScript trên trang',E)}
async function bakHttp(){console.log('12. Tải bản sao lưu qua http');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nvc-bh-')),bd=path.join(dir,'sao-luu'),L=await listen({port:0,file:path.join(dir,'nvc.db'),backupDir:bd,push:false,offPw:'mat-khau-ngoai-vps'}),S=L.S;
  try{S.admSet('chu','matkhau123','chu');S.backup(bd);const tok=S.api('POST','/api/login',{role:'a',u:'chu',pw:'matkhau123'},'')[1].tok,U=`http://127.0.0.1:${L.port}/api/bak`;
    {const r0=await fetch(U,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({toks:{a:tok}})});ok(r0.status===401&&(await r0.json()).err==='repw','chưa nhập lại mật khẩu: không tải được bản sao lưu');ok(S.api('POST','/api/repw',{toks:{a:tok},pw:'sai'},'')[0]===401&&S.api('POST','/api/repw',{toks:{a:tok},pw:'matkhau123'},'')[1].ok,'nhập lại mật khẩu: sai thì từ chối, đúng thì được tải')}
    const r=await fetch(U,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({toks:{a:tok}})}),buf=Buffer.from(await r.arrayBuffer());
    ok(r.status===200&&/attachment; filename="nvc-\d{4}-\d\d-\d\d\.db"/.test(r.headers.get('content-disposition'))&&buf.slice(0,15).toString()==='SQLite format 3','tải về đúng file sao lưu SQLite',{st:r.status,cd:r.headers.get('content-disposition')});
    const r2=await fetch(U,{method:'POST',headers:{'content-type':'application/json'},body:'{}'});ok(r2.status===403,'không đăng nhập thì không tải được');
    const r3=await fetch(U,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({toks:{a:tok},pw:'ngan'})});ok(r3.status===400,'mật khẩu file dưới 8 ký tự: từ chối');
    const r4=await fetch(U,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({toks:{a:tok},pw:'mat-khau-file-1'})}),eb=Buffer.from(await r4.arrayBuffer()),ef=path.join(dir,'x.nvc'),of=path.join(dir,'x.db');fs.writeFileSync(ef,eb);
    const G=require('../server/nvc-giai-ma.js');let bad=false;await G.decFile(ef,of,'sai-mat-khau').catch(()=>{bad=true});
    await G.decFile(ef,of,'mat-khau-file-1');ok(/\.db\.nvc"/.test(r4.headers.get('content-disposition'))&&eb.slice(0,7).toString()==='NVCENC1'&&bad&&fs.readFileSync(of).equals(buf),'tải có mật khẩu: file khoá, sai mật khẩu không mở được, đúng mật khẩu ra đúng bản sao lưu');
    {const r5=await fetch(U,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({toks:{a:tok},off:true})}),e5=Buffer.from(await r5.arrayBuffer()),f5=path.join(dir,'y.nvc'),g5=path.join(dir,'y.db');fs.writeFileSync(f5,e5);
     await G.decFile(f5,g5,'mat-khau-ngoai-vps');ok(r5.status===200&&S.storInfo().offPw===true&&fs.readFileSync(g5).equals(buf)&&S.db.prepare("SELECT COUNT(*) n FROM log WHERE what='Tải bản sao lưu (mật khẩu sao lưu ngoài VPS)'").get().n===1,'tải từ thẻ sức khoẻ: máy chủ mã hoá bằng mật khẩu sao lưu ngoài VPS, mở được bằng mật khẩu đó, ghi nhật ký');
     const X=makeServer({file:':memory:',push:false,offPw:''});X.admSet('chu','matkhau123','chu');ok(X.storInfo().offPw===false,'chưa đặt mật khẩu ngoài VPS: thẻ sức khoẻ không hiện nút');X.db.close()}
    const c=S.bakCheck();ok(c&&c.ok&&S.storInfo().chk.ok,'kiểm tra bản sao lưu mới nhất: đọc được',c);
    S.sync({toks:{a:tok},changes:[...Array(25)].map((_,i)=>({tbl:'orders',key:'VCK'+i,rec:{id:'VCK'+i,t:Date.now(),s:0,total:1},base:0}))});
    const c3=S.bakCheck();ok(c3.ok&&c3.low.includes('orders')&&c3.cnt.orders===0&&c3.live.orders===25&&/THIẾU/.test(c3.msg)&&S.db.prepare("SELECT COUNT(*) n FROM log WHERE what='Bản sao lưu thiếu dữ liệu'").get().n===1,'bản sao lưu ít đơn hơn hẳn dữ liệu đang chạy: báo chủ',c3);
    S.backup(bd);const c4=S.bakCheck();ok(c4.ok&&!c4.low.length&&c4.cnt.orders===25,'sao lưu lại: đủ đơn, hết cảnh báo',c4);
    const nb=path.join(bd,'nvc-2099-01-01.db');fs.writeFileSync(nb,'SQLite format 3\0'+'x'.repeat(5000));const c2=S.bakCheck();ok(c2&&!c2.ok&&c2.name==='nvc-2099-01-01.db'&&S.db.prepare("SELECT COUNT(*) n FROM log WHERE what='Bản sao lưu bị hỏng'").get().n===1,'bản sao lưu hỏng: phát hiện, ghi nhật ký, báo chủ',c2)}
  finally{await L.close();S.db.close();fs.rmSync(dir,{recursive:true,force:true})}}
async function browser4(){console.log('11. Trình duyệt + máy chủ thật: ảnh tài xế chụp, máy khác xem được');
  const {chromium}=require('playwright');
  const L=await listen({port:0,static:path.join(__dirname,'..'),otp:'show'}),U=`http://localhost:${L.port}/`,S=L.S;S.admSet('chu','matkhau123','chu');
  const ta=S.api('POST','/api/login',{role:'a',u:'chu',pw:'matkhau123'},'')[1].tok;S.sync({toks:{a:ta},changes:[{tbl:'drivers',key:'D1',rec:{id:'D1',n:'Minh',ph:'0901000001',veh:'bike',plate:'59X1-123.45',on:false},base:0}]});
  const b=await chromium.launch(),E=[];
  try{const c=await b.newContext({viewport:{width:390,height:844}});await require('./gates-off.js')(c);await c.addInitScript(()=>{localStorage.setItem('vc_tour_d','1');localStorage.setItem('vc_pk_no','1')});
    const d=await c.newPage();d.on('pageerror',e=>E.push(e.message));await d.goto(U+'driver.html');await d.waitForTimeout(2500);
    const until=(p,fn,ms=15000)=>p.waitForFunction(fn,null,{timeout:ms,polling:200}).then(()=>true,()=>false);
    await d.fill('#ph','0901000001');await d.click('#go');await d.waitForSelector('#demoOtp');await d.fill('#otp',await d.textContent('#demoOtp'));
    await until(d,()=>VC.srv.has('d'));
    const ref=await d.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=200;const g=c.getContext('2d');g.fillStyle='#c98';g.fillRect(0,0,200,200);g.fillStyle='#222';g.fillRect(60,70,20,20);
      const pic=c.toDataURL('image/jpeg',0.8),ref=VC.media.put(pic),D=VC.drivers(),x=D.find(y=>y.id==='D1');x.fvLog=[{t:Date.now(),why:'Bắt đầu ca (bật nhận đơn)',ok:true,pic:ref},...(x.fvLog||[])];VC.saveDrivers(D);return ref});
    const k=ref.split('#m=')[1];
    ok(await (async()=>{for(let i=0;i<40;i++){if(S.db.prepare('SELECT 1 FROM med WHERE k=?').get(k))return true;await d.waitForTimeout(300)}return false})(),'ảnh khuôn mặt tài xế chụp: tự gửi lên máy chủ');
    ok(/#m=/.test(JSON.stringify(S.dump().tables.drivers.D1.fvLog)),'trong hồ sơ trên máy chủ chỉ có mã ảnh (đồng bộ nhẹ)');
    const c2=await b.newContext();await c2.addInitScript(([t])=>{if(!localStorage.getItem('vc_srv'))localStorage.setItem('vc_srv',JSON.stringify({on:true,toks:{a:t},t:Date.now()}))},[ta]);
    const a=await c2.newPage();a.on('pageerror',e=>E.push(e.message));await a.goto(U+'index.html');await a.waitForTimeout(1500);
    const got=await a.evaluate(r=>VC.media.load(r),ref);
    ok(typeof got==='string'&&got.startsWith('data:image/jpeg'),'máy khác (quản trị) tải được ảnh thật theo mã từ máy chủ');
    ok(await a.evaluate(r=>new Promise(res=>{const i=document.createElement('img');i.src=r;document.body.appendChild(i);setTimeout(()=>res(i.getAttribute('src').startsWith('data:image/jpeg')),1500)}),ref),'thẻ ảnh mang mã ảnh tự hiện ảnh thật');
  }finally{await b.close();await L.close()}
  ok(E.length===0,'không có lỗi JavaScript trên trang',E)}
// Chứng chỉ HTTPS: đọc hạn mỗi ngày, còn dưới 14 ngày thì báo chủ (mỗi ngày một lần), hiện ở thẻ dung lượng
async function cert(){console.log('13. Hạn chứng chỉ HTTPS');let exp=0,host='';
  const S=makeServer({file:':memory:',push:false,site:'https://nvc68.com',certExp:async h=>{host=h;if(exp==='lỗi')throw new Error('ECONNREFUSED');return exp}}),D=864e5,t=Date.UTC(2026,11,23,3);
  const nag=()=>S.db.prepare("SELECT COUNT(*) n FROM log WHERE what='Chứng chỉ HTTPS sắp hết hạn'").get().n;
  exp=t+60*D;let x=await S.certCheck(t);ok(host==='nvc68.com'&&x.days===60&&!x.nag&&nag()===0&&S.storInfo().cert.days===60,'còn 60 ngày: ghi hạn, không báo',x);
  exp=t+10*D+5e3;x=await S.certCheck(t);ok(x.days===10&&x.nag&&nag()===1,'còn 10 ngày: báo chủ kèm lệnh gia hạn',x);
  x=await S.certCheck(t+36e5);ok(!x.nag&&nag()===1,'cùng ngày: không báo lại');
  x=await S.certCheck(t+D);ok(x.nag&&nag()===2&&x.days===9,'sang ngày sau vẫn chưa gia hạn: báo tiếp');
  exp=t-2*D;x=await S.certCheck(t+2*D);ok(x.days<0&&x.nag,'đã hết hạn: báo',x);
  exp='lỗi';x=await S.certCheck(t+3*D);ok(x.err&&!x.nag&&S.storInfo().cert.err,'không kết nối được: ghi lỗi, không báo nhầm',x);
  const L=makeServer({file:':memory:',push:false,site:'http://localhost:8080',certExp:async()=>{throw new Error('không được gọi')}});ok(await L.certCheck()===null,'chạy thử trên máy (localhost): bỏ qua');
  S.db.close();L.db.close()}
// Sao lưu ra ngoài VPS: nvc-offsite.sh mã hoá bản mới nhất, gửi qua rclone (ở đây rclone giả chép vào thư mục), máy chủ đọc kết quả
async function offsite(){console.log('14. Sao lưu ra ngoài VPS (rclone)');const cp=require('child_process');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nvc-off-')),bd=path.join(dir,'sao-luu'),rd=path.join(dir,'remote'),bin=path.join(dir,'bin'),db=path.join(dir,'nvc.db');fs.mkdirSync(bin);fs.mkdirSync(rd);
  fs.writeFileSync(path.join(bin,'rclone'),`#!/bin/bash\np(){ echo "${rd}/\${1#*:}"; }\nm(){ case "$1" in *:*) p "$1";; *) echo "$1";; esac; }\ncase "$1" in\n copyto) [ -n "$FAILR" ] && { echo "couldn't find remote" >&2; exit 1; }; mkdir -p "$(dirname "$(m "$3")")"; cp "$(m "$2")" "$(m "$3")";;\n size) echo "{\\"bytes\\":$(stat -c %s "$(p "$2")")}";;\n lsf) ls -1 "$(p "$2")";;\nesac\n`,{mode:0o755});
  const S=makeServer({file:db,backupDir:bd,push:false});S.admSet('chu','matkhau123','chu');S.backup(bd);
  fs.writeFileSync(path.join(dir,'env'),`NVC_DB=${db}\nNVC_BACKUP=${bd}\nNVC_RCLONE=gd:nvc\nNVC_OFFSITE_PW=mat-khau-ngoai-1\n`);
  const run=(x={},a=[])=>cp.spawnSync('bash',[path.join(__dirname,'../server/nvc-offsite.sh'),...a],{env:{...process.env,PATH:bin+':'+process.env.PATH,NVC_ENV:path.join(dir,'env'),NVC_APP:path.join(__dirname,'..'),NVC_NO_CRON:'1',...x},encoding:'utf8'});
  try{ok(S.storInfo().off===null&&S.offCheck()===null,'chưa cấu hình gửi ra ngoài: không hiện, không báo');
   const r=run(),F=fs.readdirSync(path.join(rd,'nvc'));ok(r.status===0&&F.length===1&&/^nvc-\d{4}-\d\d-\d\d\.db\.nvc$/.test(F[0]),'gửi bản sao lưu mới nhất lên nơi lưu',r.stdout+r.stderr);
   const G=require('../server/nvc-giai-ma.js'),ef=path.join(rd,'nvc',F[0]),of=path.join(dir,'ra.db');ok(G.isEnc(ef),'file gửi đi đã mã hoá (nơi lưu không đọc được)');
   await G.decFile(ef,of,'mat-khau-ngoai-1');ok(fs.readFileSync(of).equals(fs.readFileSync(path.join(bd,F[0].replace(/\.nvc$/,'')))),'giải mã bằng mật khẩu ra đúng bản sao lưu');
   const t0=Date.now();ok(S.storInfo().off.ok&&S.storInfo().off.to==='gd:nvc'&&!S.offCheck(t0).bad,'trang quản lý thấy lần gửi được gần nhất');
   const r2=run({FAILR:'1'});ok(r2.status===1&&/couldn't find remote/.test(r2.stdout),'gửi hỏng: báo lỗi rõ',r2.stdout);
   const c=S.offCheck(t0);ok(c.bad&&c.nag&&!S.offCheck(t0+6e4).nag&&S.storInfo().off.last>0,'gửi hỏng: báo chủ một lần mỗi ngày, vẫn nhớ lần gửi được gần nhất',c);
   run();ok(!S.offCheck(Date.now()).bad&&S.offCheck(Date.now()+3*864e5).bad,'gửi lại được: hết báo; quá 2 ngày không gửi được thì báo');
   // Thử khôi phục hằng tháng: tải bản mới nhất về, giải mã, mở thử, so số đơn/khách/tài xế với dữ liệu đang chạy
   // nvc sua-lich: cài lại lịch (thư mục tạm thay /etc/cron.d), thêm dòng vào lệnh nvc, thử khôi phục ngay cả bản trên VPS và ngoài VPS
   {const cr=path.join(dir,'cron'),wr=path.join(dir,'nvc-wrap'),fk=path.join(bin,'nvc-gia');fs.mkdirSync(cr);fs.writeFileSync(wr,'#!/bin/bash\nexec node x "$@"\n');fs.writeFileSync(fk,'#!/bin/bash\n[ "$1" = thu-khoi-phuc ] && { echo "Khôi phục được."; exit 0; }\nexit 1\n',{mode:0o755});
    const up=path.join(dir,'nvc-update');fs.writeFileSync(up,'#!/bin/bash\ngit pull\n');
    const L=()=>cp.spawnSync('bash',[path.join(__dirname,'../server/nvc-lich.sh')],{env:{...process.env,PATH:bin+':'+process.env.PATH,NVC_ENV:path.join(dir,'env'),NVC_APP:path.join(__dirname,'..'),NVC_CRON_DIR:cr,NVC_WRAP:wr,NVC_CMD:fk,NVC_UPD:up,NVC_DATA:dir,NVC_REPO:'file:///khong-co',NVC_BAN:path.join(dir,'ban')},encoding:'utf8'}),r1=L(),r2=L(),w=fs.readFileSync(wr,'utf8');
    ok(/✓ nvc-update ghi giờ chạy/.test(r1.stdout)&&(fs.readFileSync(up,'utf8').match(/nvc-update\.t/g)||[]).length===1&&fs.readFileSync(up,'utf8').includes(`date +%s > ${dir}/nvc-update.t`),'nvc sua-lich: thêm dòng ghi giờ vào nvc-update (một lần)',fs.readFileSync(up,'utf8'));
    ok(r1.status===0&&/✓ Lệnh nvc đã biết: nvc sua-lich/.test(r1.stdout)&&/thử khôi phục bản ngoài VPS ngày 1 hằng tháng/.test(r1.stdout)&&/✓ Bản sao lưu trên VPS: khôi phục được/.test(r1.stdout)&&/✓ Bản sao lưu ngoài VPS: Thử khôi phục nvc-/.test(r1.stdout)
      &&/nvc-offsite\.sh thu/.test(fs.readFileSync(path.join(cr,'nvc-offsite'),'utf8'))&&fs.existsSync(path.join(cr,'nvc-watch'))&&(w.match(/sua-lich/g)||[]).length===1&&r2.status===0,'nvc sua-lich: cài lại lịch gửi ra ngoài VPS, thử khôi phục hằng tháng, kiểm tra máy chủ; thêm vào lệnh nvc một lần; thử khôi phục ngay cả hai bản',r1.stdout+r1.stderr)}
   {const T=run({},['thu']);ok(T.status===0&&/Thử khôi phục nvc-.*\.db\.nvc: mở được, dựng thử được \(đăng nhập, tải dữ liệu, báo cáo\), đơn 0\/0, khách 0\/0, tài xế 0\/0/.test(T.stdout)&&S.storInfo().offT.ok&&!S.offTestCheck().nag,'thử khôi phục bản ngoài VPS: tải về, giải mã, mở được, dựng máy chủ chạy thử được',T.stdout+T.stderr);
    const F2=fs.readdirSync(path.join(rd,'nvc'))[0],fp=path.join(rd,'nvc',F2),bk=fs.readFileSync(fp);fs.writeFileSync(fp,Buffer.concat([bk.subarray(0,100),Buffer.alloc(50),bk.subarray(150)]));
    const T2=run({},['thu']);ok(T2.status===1&&/Giải mã .* không được/.test(T2.stdout)&&!S.storInfo().offT.ok,'bản trên nơi lưu bị hỏng: thử khôi phục báo lỗi',T2.stdout);
    const c=S.offTestCheck();ok(c.nag&&!S.offTestCheck().nag,'thử khôi phục lỗi: báo chủ một lần');fs.writeFileSync(fp,bk)}
   {const now=Date.now();for(let i=0;i<30;i++)S.sync({toks:{a:S.api('POST','/api/login',{role:'a',u:'chu',pw:'matkhau123'},'')[1].tok},changes:[{tbl:'orders',key:'X'+i,rec:{id:'X'+i,t:now,uid:'0909000000'},base:0}]});
    const T3=run({},['thu']);ok(T3.status===1&&/thiếu dữ liệu so với đang chạy: đơn 0\/30/.test(T3.stdout),'bản ngoài VPS ít hơn nhiều so với dữ liệu đang chạy: báo thiếu',T3.stdout)}
   fs.writeFileSync(path.join(dir,'env'),`NVC_DB=${db}\nNVC_BACKUP=${bd}\nNVC_RCLONE=gd:nvc\nNVC_OFFSITE_PW=ngan\n`);ok(run().status===1,'mật khẩu mã hoá dưới 8 ký tự: không gửi')}
  finally{S.db.close();fs.rmSync(dir,{recursive:true,force:true})}}
// Thông báo đẩy tiếng Anh cho tài xế, khách để app tiếng Anh
async function pushEn(){console.log('22. Thông báo đẩy tiếng Anh');const EN=require('../server/nvc-en.js'),VI=/[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]/i;
  // Quét mã nguồn: mọi câu tiếng Việt trong thông báo gửi tài xế, khách phải có trong bảng dịch (thêm câu mới mà quên dịch thì lỗi)
  const src=fs.readFileSync(path.join(__dirname,'../server/nvc-server.js'),'utf8').split('\n'),dict=fs.readFileSync(path.join(__dirname,'../server/nvc-en.js'),'utf8').replace(/\\/g,'').replace(/\(\?:/g,'').replace(/[()|?]/g,' ').replace(/\s+/g,' ');
  const from=(a,z)=>{const i=src.findIndex(l=>l.includes(a));let j=i;while(z&&!src[j].includes(z))j++;return src.slice(i,j+1)};
  const L=[...from('pushTo(d.id,{title:me?','acts:busy'),...from('function custMsg(','return null}'),...from('const drvPriceMsg='),...from("const DOCN="),...from('const ti=m==='),...src.filter(l=>/pushTo\((d\.id|id),/.test(l)).map(l=>l.replace(/pushAdm\(.*$/,''))];
  const seg=[...new Set(L.flatMap(l=>l.replace(/\/\/ .*$/,'').split(/['`"]|\$\{|\}/)).map(s=>s.replace(/[()|?]/g,' ').replace(/\s+/g,' ').trim()).filter(s=>VI.test(s)&&!/^[\w.]*=|=>/.test(s)))],mis=seg.filter(s=>!dict.includes(s)&&!s.split(/ \+|%/).every(x=>!VI.test(x)||dict.includes(x.trim())));
  ok(seg.length>45&&!mis.length,`mọi câu trong thông báo gửi tài xế, khách đều có trong bảng dịch (${seg.length} câu)`,mis);
  // Dịch thật: mọi kiểu tin của khách và các tin có số liệu, không còn chữ Việt
  const S0=makeServer({file:':memory:',push:false}),b={id:'VC1',drv:['Minh','51K-1'],otp:['1234'],s:1,dId:'D1'},C=[];
  for(const k of [{},{kind:'ride'},{tow:1}])for(const [x,y] of [[{s:0},{cancel:{t:1}}],[{s:0},{}],[{s:1,dId:'D1'},{dId:null,s:0}],[{s:1,dId:'D1'},{arr:1}],[{s:1,dId:'D1'},{s:2}],[{s:2,dId:'D1'},{s:3}],[{s:3,dId:'D1'},{s:4}]]){const m=S0.custMsg({...b,dId:null,...k,...x},{...b,...k,...y});if(m)C.push(...m)}
  C.push(S0.drvPriceMsg(null),S0.drvPriceMsg(5.5),S0.drvPriceMsg(-3,{n:12,d:-1500}),S0.drvPriceMsg(4,{n:12,d:2500}),'⭐ Khách chọn bạn cho đơn xa','Bạn đang chở khách: chỉ để biết. A → B · 2,1 km','🏠 Tới giờ về nhà (17:30)','Mở app để bật nhận cuốc về nhà, đỡ chạy xe không.','Bằng lái xe đã hết hạn: tạm khoá nhận đơn','Đăng kiểm xe còn 7 ngày hết hạn','Hết hạn ngày 31/12/2026. Gia hạn sớm rồi gửi ảnh ở tab Tôi.');S0.db.close();
  const T=C.map(s=>[s,EN.tr(s)]),bad=T.filter(([,e])=>!e||VI.test(e));ok(C.length>35&&!bad.length,`dịch đủ ${C.length} thông báo mẫu, không còn chữ Việt`,bad);
  ok(EN.tr('Cước mỗi cuốc tăng khoảng 4%: với 12 cuốc 14 ngày qua của bạn, thu nhập dự kiến +2.500 đ/cuốc.')==='Fares go up by about 4%: based on your 12 jobs in the last 14 days, expect +2,500 VND per job.'&&EN.tr('Tài xế đã nhận chuyến VC1')==='Your driver accepted trip VC1','số tiền, tên tài xế trong bản dịch đúng');
  // Gửi thật: mỗi máy nhận đúng ngôn ngữ của mình; quản trị luôn tiếng Việt
  const PU=require('../server/nvc-push.js'),snd=PU.send,out=[];PU.send=async(s,d)=>{out.push([s.endpoint.slice(-2),d]);return 201};
  try{const S=makeServer({otp:'show',file:':memory:'}),A=(p,b)=>S.api('POST','/api/'+p,b,'1.1.1.1')[1],cr=require('crypto'),sub=e=>{const k=cr.createECDH('prime256v1');k.generateKeys();return {endpoint:'https://fcm.googleapis.com/fcm/send/'+e,keys:{p256dh:k.getPublicKey().toString('base64url'),auth:cr.randomBytes(16).toString('base64url')}}};
    S.admSet('chu','matkhau123','chu');const ta=A('login',{role:'a',u:'chu',pw:'matkhau123'}).tok,sy=(toks,changes)=>A('sync',{toks,changes,since:0});sy({a:ta},[{tbl:'drivers',key:'D1',rec:{id:'D1',n:'Minh',ph:'0901000001',veh:'bike',on:true},base:0}]);
    const li=(ph,role)=>A('login',{ph,role,code:A('otp',{ph,role}).demo}).tok,td=li('0901000001','d'),tc=li('0909123456','c'),s1=sub('d1');
    A('push',{toks:{d:td},sub:s1,lang:'en'});A('push',{toks:{d:td},sub:sub('d2'),lang:'vi'});A('push',{toks:{c:tc},role:'c',sub:sub('c1'),lang:'en'});
    const O={id:'VC7',uid:'0909123456',vid:'xm',manual:true,s:0,from:'Chợ Bến Thành',to:'Nhà thờ Đức Bà',km:2.1};sy({c:tc},[{tbl:'orders',key:'VC7',rec:O,base:0}]);
    const g=e=>out.filter(x=>x[0]===e).map(x=>x[1]);
    ok(g('d1')[0]?.title==='New order'&&g('d1')[0].body==='Chợ Bến Thành → Nhà thờ Đức Bà · 2.1 km'&&g('d1')[0].acts.map(a=>a.title).join()==='Skip,Accept order'&&g('d1')[0].acts[1].action==='take'&&g('d2')[0]?.title==='Có đơn mới','tài xế: máy để tiếng Anh nhận tiếng Anh, máy để tiếng Việt nhận tiếng Việt',out);
    sy({d:td},[{tbl:'orders',key:'VC7',rec:{...O,s:1,dId:'D1',drv:['Minh','51K-1','0901000001','D1']},base:S.dump().tables.orders.VC7._sv}]);ok(g('c1')[0]?.title==='Minh accepted order VC7','khách để tiếng Anh: thông báo trạng thái đơn bằng tiếng Anh',g('c1'));
    A('push',{toks:{d:td},sub:s1,lang:'vi'});out.length=0;sy({c:tc},[{tbl:'orders',key:'VC8',rec:{...O,id:'VC8'},base:0}]);ok(g('d1')[0]&&!/New order/.test(g('d1')[0].title),'đổi app về tiếng Việt: thông báo sau đó về tiếng Việt',g('d1'));S.db.close()}finally{PU.send=snd}}
// Nén nhật ký quá 1 năm; nvc kiem-tra
function logzT(){console.log('21. Nén nhật ký cũ, nvc kiem-tra');let t=Date.UTC(2026,5,1,5);const S=makeServer({file:':memory:',push:false,now:()=>t});S.admSet('chu','matkhau123','chu');S.admSet('kt1','matkhau123','kt');
  const ins=S.db.prepare('INSERT INTO log(t,who,what,x) VALUES(?,?,?,?)'),Y=365*864e5;ins.run(t-Y-40*864e5,'a:chu','Sửa bảng giá','a "b"');ins.run(t-Y-39*864e5,'a:chu','Khoá tài xế','D1');ins.run(t-Y-5*864e5,'a:kt1','Tải dữ liệu','x');ins.run(t-10*864e5,'a:chu','Mới','y');
  const n=S.logArch(t);ok(n===3&&S.db.prepare('SELECT COUNT(*) n FROM log WHERE t<?').get(t-Y).n===0&&S.db.prepare("SELECT COUNT(*) n FROM log WHERE what='Mới'").get().n===1,'nhật ký quá 1 năm: nén vào bảng riêng, xoá khỏi bảng chính; nhật ký mới giữ nguyên');
  const tk=u=>S.api('POST','/api/login',{role:'a',u,pw:'matkhau123'},'')[1].tok,A=(b,u)=>S.api('POST','/api/logz',{toks:{a:tk(u)},...b},'');
  const l=A({},'chu')[1];ok(l.L.length===2&&l.L[0].m==='2025-05'&&l.L[0].n===1&&l.L[1].m==='2025-04'&&l.L[1].n===2&&l.L[1].b>0,'chủ xem danh sách tháng đã nén',l);
  ok(A({},'kt1')[0]===403&&S.api('POST','/api/logz',{},'')[0]===401,'chỉ chủ tải được nhật ký đã nén');
  const c=A({m:'2025-04'},'chu')[1];ok(/^\ufeffGiờ,Người,Việc,Chi tiết\r\n"2025-04-\d\d \d\d:\d\d","a:chu","Sửa bảng giá","a ""b"""\r\n.*"Khoá tài xế","D1"$/.test(c.csv)&&c.n===2,'tải tháng đã nén: CSV đúng thứ tự, đủ dòng',c.csv);
  ins.run(t-Y-38*864e5+1,'a:chu','Thêm','z');t+=864e5;S.logArch(t);ok(A({},'chu')[1].L.find(x=>x.m==='2025-04').n===3&&S.logArch(t)===0,'lần sau: nén thêm vào đúng tháng, không nén lại');
  ok(A({m:'2024-01'},'chu')[0]===404,'tháng không có: báo không có');
  const L=S.kiemTra({cron:'/khong/co',app:path.join(__dirname,'..')}),txt=L.map(r=>r[1]).join('\n');
  ok(/^Bản app: vc-v\d+/.test(L[0][1])&&/Chứng chỉ HTTPS/.test(txt)&&/Sao lưu trên VPS/.test(txt)&&/Thử khôi phục/.test(txt)&&/Lịch tự chạy: thiếu nvc-watch, nvc-update/.test(txt)&&/Máy đang kết nối \(24 giờ qua\): quản trị \d+, tài xế 0, khách 0 · 0 máy nhận thông báo/.test(txt)&&L.some(r=>r[0]==='bad'),'nvc kiem-tra: bản app, chứng chỉ, sao lưu, lịch tự chạy (báo thiếu), máy đang kết nối',txt);
  const cr=fs.mkdtempSync(path.join(os.tmpdir(),'nvc-cr-'));fs.writeFileSync(path.join(cr,'nvc-watch'),'x');fs.writeFileSync(path.join(cr,'nvc-update'),'*/5 * * * * root /usr/local/bin/nvc-update');
  ok(/^Lịch tự chạy: đủ/.test(S.kiemTra({cron:cr}).find(r=>/^Lịch/.test(r[1]))[1]),'đủ lịch: báo đủ');fs.rmSync(cr,{recursive:true,force:true});
  {const cp=require('child_process'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'nvc-kt-')),r=cp.spawnSync(process.execPath,[path.join(__dirname,'../server/nvc-server.js'),'kiem-tra'],{env:{...process.env,NVC_DB:path.join(dir,'x.db'),NVC_BACKUP:path.join(dir,'b'),NVC_CRON_DIR:dir,NVC_ENV:path.join(dir,'env')},encoding:'utf8'});
   ok(r.status===1&&/^✓ Bản app: vc-v\d+/m.test(r.stdout)&&/^✗ Sao lưu trên VPS: 0 bản/m.test(r.stdout)&&/việc cần sửa/.test(r.stdout),'lệnh nvc kiem-tra chạy được, in ✓/✗, có việc cần sửa thì thoát mã 1',r.stdout+r.stderr);fs.rmSync(dir,{recursive:true,force:true})}
  S.db.close()}
async function stale(){console.log('15. Tự khoá tài khoản không dùng');const S=makeServer({file:':memory:',push:false});S.admSet('chu','matkhau123','chu');
   // Tài khoản nhân viên lâu không đăng nhập: tự khoá (mặc định 60 ngày), chủ không bị khoá, đặt lại mật khẩu là mở lại
   {S.admSet('cu1','matkhau999','cs');const t0=Date.now();ok(S.staleSweep(t0+59*864e5).length===0,'59 ngày chưa đăng nhập: chưa khoá');
    const z=S.staleSweep(t0+61*864e5);ok(z.includes('cu1')&&!z.includes('chu')&&S.admList().find(x=>x.u==='cu1').off===1,'quá 60 ngày không đăng nhập: tự khoá tài khoản nhân viên, không khoá chủ',z);
    ok(S.db.prepare("SELECT COUNT(*) n FROM log WHERE what='Tự khoá tài khoản không dùng' AND x LIKE 'cu1%'").get().n===1,'nhật ký ghi tài khoản bị tự khoá');
    S.admSet('cu1','matkhau999','cs');ok(!S.admList().find(x=>x.u==='cu1').off&&S.staleSweep(t0+30*864e5).length===0,'đặt lại mật khẩu trên VPS: mở lại, tính lại từ hôm đó');
    const tA2=S.api('POST','/api/login',{role:'a',u:'chu',pw:'matkhau123'},'')[1].tok;ok(S.api('POST','/api/acfg',{toks:{a:tA2},set:{stale:0}},'')[1].stale===0&&S.staleSweep(t0+400*864e5).length===0,'chủ tắt tự khoá (0): không khoá ai');
    ok(S.api('POST','/api/acfg',{toks:{a:tA2},set:{stale:90}},'')[1].stale===90&&S.api('POST','/api/acfg',{toks:{a:tA2}},'')[1].staff.some(x=>x.u==='cu1'&&x.last>0),'chủ đặt 90 ngày; danh sách nhân viên có lần đăng nhập gần nhất');S.admOff('cu1')}
   // Đăng nhập ngoài giờ làm (mặc định 0–5 giờ VN): báo chủ; chủ thì không báo
   {S.admSet('dem1','matkhau999','cs');const at=h=>Date.parse('2026-12-20T00:00:00Z')+(h-7)*36e5;
    ok(S.nightCheck('dem1','1.2.3.4','iPhone',at(2))&&!S.nightCheck('dem1','1.2.3.4','',at(9))&&!S.nightCheck('chu','1.2.3.4','',at(2)),'nhân viên đăng nhập lúc 2 giờ sáng: báo chủ; 9 giờ sáng hoặc tài khoản chủ: không');
    ok(S.db.prepare("SELECT COUNT(*) n FROM log WHERE what='Đăng nhập ngoài giờ làm' AND who='a:dem1'").get().n===1,'nhật ký ghi lần đăng nhập ngoài giờ');
    const tk=S.api('POST','/api/login',{role:'a',u:'chu',pw:'matkhau123'},'')[1].tok;ok(S.api('POST','/api/acfg',{toks:{a:tk},set:{night:'22-6'}},'')[1].night==='22-6'&&S.nightCheck('dem1','x','',at(23))&&S.nightCheck('dem1','x','',at(3))&&!S.nightCheck('dem1','x','',at(12)),'chủ đặt khung 22–6 giờ (qua nửa đêm)');
    ok(S.api('POST','/api/acfg',{toks:{a:tk},set:{night:''}},'')[1].night===''&&!S.nightCheck('dem1','x','',at(2)),'chủ tắt báo đăng nhập ngoài giờ');S.admOff('dem1')}
   // Lỗi JavaScript trên máy người dùng: gộp, giới hạn, hiện cho chủ
   {const E=(b,ip='9.9.9.9')=>S.api('POST','/api/cerr',b,ip);ok(E({m:'x is not defined',src:'driver.html',ln:12,pg:'driver.html',v:'2.24.0'})[1].ok&&E({m:'x is not defined',src:'driver.html',ln:12,pg:'driver.html'})[1].ok&&E({m:'<b>y</b>',src:'vc-ops.js',ln:3,pg:'admin.html'})[1].ok,'app gửi lỗi về máy chủ (không cần đăng nhập)');
    const c=S.cerrSum();ok(c.n===3&&c.k===2&&c.top[0].n===2&&c.top[0].v==='2.24.0'&&!/[<>]/.test(c.top[1].m),'gộp lỗi trùng; bỏ ký tự HTML',c);ok(E({m:''})[0]===400,'lỗi trống: từ chối');
    let n=0;for(let i=0;i<40;i++)if(E({m:'spam '+i},'8.8.8.8')[0]===429)n++;ok(n===10,'một máy gửi dồn: tối đa 30 lần mỗi giờ',n);
    for(let i=0;i<80;i++)E({m:'loại '+i},'7.7.7.'+i);ok(S.cerrSum().k===50,'mỗi ngày giữ tối đa 50 loại lỗi');
    ok(S.storInfo().cerr.n>0,'thông tin máy chủ cho chủ có số lỗi 24 giờ qua')}
   {S.db.prepare("DELETE FROM kv WHERE k LIKE 'cerr:%'").run();const E=(b,ip)=>S.api('POST','/api/cerr',b,ip);E({m:'z boom',src:'a.js',ln:1,pg:'index.html',ua:'Chrome 120 · Android'},'6.6.6.1');E({m:'z boom',src:'a.js',ln:1,pg:'index.html',ua:'Safari 17 · iOS'},'6.6.6.2');
    const y=S.cerrSum().top.find(x=>x.m==='z boom');ok(y&&y.ua.join()==='Chrome 120 · Android,Safari 17 · iOS'&&y.id,'ghi trình duyệt và loại máy gặp lỗi',y);
    const tk=S.api('POST','/api/login',{role:'a',u:'chu',pw:'matkhau123'},'')[1].tok;ok(S.api('POST','/api/cfix',{toks:{},id:y.id},'')[0]===401,'chưa đăng nhập: không đánh dấu đã sửa được');
    ok(S.api('POST','/api/cfix',{toks:{a:tk},id:y.id},'')[1].ok&&!S.cerrSum().top.some(x=>x.m==='z boom'),'chủ bấm "Đã sửa": ẩn lỗi đó');
    const t0=Date.now();while(Date.now()===t0){}E({m:'z boom',src:'a.js',ln:1,pg:'index.html'},'6.6.6.3');ok(S.cerrSum().top.some(x=>x.m==='z boom'&&x.again),'gặp lại sau khi sửa: hiện lại, ghi "lặp lại sau khi sửa"');
    for(let i=0;i<30;i++)E({m:'spike',src:'b.js',ln:2,pg:'driver.html'},'5.5.'+i+'.1');
    ok(S.db.prepare("SELECT COUNT(*) n FROM log WHERE what='Lỗi tăng đột biến trên máy người dùng'").get().n===1,'một lỗi gặp 30 lần trong 1 giờ: báo chủ ngay, một lần');
    for(let i=0;i<5;i++)E({m:'spike',src:'b.js',ln:2,pg:'driver.html'},'5.6.'+i+'.1');ok(S.db.prepare("SELECT COUNT(*) n FROM log WHERE what='Lỗi tăng đột biến trên máy người dùng'").get().n===1,'không báo lặp')}
  S.db.close()}
// Quản trị đồng bộ bỏ đơn lâu không ai sửa (recent), tải sau qua /api/old
function oldOrd(){console.log('17. Đơn cũ: không tự tải cho quản trị, tìm và tải khi cần');let t=1e12;const D=864e5,S=makeServer({otp:'show',now:()=>t,push:false});S.admSet('chu','matkhau123');
  const A=(p,b)=>S.api('POST','/api/'+p,b,'1.1.1.1'),ta=A('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok,mk=(id,x)=>({tbl:'orders',key:id,base:0,rec:{id,t,uid:'0910000005',sn:'An',from:id+' Lê Lợi',to:'Trần Phú',total:30000,s:4,lines:[],...x}});
  S.sync({toks:{a:ta},changes:['O1','O2','O3','O4','O5'].map(k=>mk(k))});t+=70*D;
  const tk=A('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok,sv3=S.dump().tables.orders.O3;S.sync({toks:{a:tk},changes:[mk('N1'),mk('N2')]});
  const r0=A('sync',{toks:{a:tk},changes:[],since:0,recent:60})[1],o3=r0.changes.find(c=>c.key==='O3');
  const x=A('sync',{toks:{a:tk},changes:[{tbl:'orders',key:'O3',base:A('sync',{toks:{a:tk},changes:[],since:0})[1].changes.find(c=>c.key==='O3').sv,rec:{...sv3,adminNote:'xem lại'}}],since:0,recent:60})[1];
  const K=x.changes.filter(c=>c.tbl==='orders').map(c=>c.key).sort();
  ok(!o3&&r0.changes.filter(c=>c.tbl==='orders').length===2,'recent:60: không gửi 5 đơn 70 ngày không ai sửa, chỉ 2 đơn mới',r0.changes.map(c=>c.key));
  ok(x.ok.length===1&&A('sync',{toks:{a:tk},changes:[],since:0,recent:60})[1].changes.some(c=>c.key==='O3'),'đơn cũ vừa có người sửa: gửi lại như thường',K);
  ok(A('sync',{toks:{a:tk},changes:[],since:0})[1].changes.filter(c=>c.tbl==='orders').length===7,'không có recent: gửi đủ mọi đơn');
  const o=A('old',{toks:{a:tk}})[1];ok(o.total===4&&o.list.length===4&&o.list[0].key==='O5'&&!o.more,'/api/old: 4 đơn cũ, mới nhất trước',o);
  const p1=A('old',{toks:{a:tk},lim:3})[1],p2=A('old',{toks:{a:tk},lim:3,before:p1.next})[1];ok(p1.more&&p1.list.length===3&&p2.list.length===1&&!p2.more,'/api/old: chia trang bằng before');
  ok(A('old',{toks:{a:tk},q:'O2 Lê'})[1].list.map(c=>c.key).join()==='O2','/api/old: tìm theo chữ trong đơn');ok(A('old',{toks:{a:tk},q:'%'})[1].list.length===0,'tìm dấu % không thành tìm tất cả');
  const xc=A('otp',{ph:'0910000005',role:'c'})[1],tc=A('login',{ph:'0910000005',code:xc.demo,role:'c'})[1].tok;ok(A('old',{toks:{c:tc}})[0]===401,'khách không gọi được /api/old');
  ok(A('sync',{toks:{c:tc},changes:[],since:0,recent:60})[1].changes.filter(c=>c.tbl==='orders').length===7,'recent chỉ áp cho quản trị: khách vẫn có đủ đơn của mình');S.db.close()}
// Mức NVC chịu tối đa mỗi ngày cho giảm cuốc thuận đường: máy chủ giữ mức (máy tài xế chỉ thấy đơn của mình)
function hmCap(){console.log('18. Giảm thuận đường: mức tối đa mỗi ngày');let t=Date.parse('2026-03-10T09:00:00+07:00');const S=makeServer({otp:'show',now:()=>t,push:false,ex:{veNha:{ngayToiDa:10000}}});S.admSet('chu','matkhau123');
  const A=(p,b)=>S.api('POST','/api/'+p,b,'1.1.1.1'),ta=A('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok,N=w=>S.db.prepare("SELECT COUNT(*) n FROM log WHERE what=?").get(w).n,W='Hết mức giảm cuốc thuận đường hôm nay';
  const mk=(id,off,x)=>({tbl:'orders',key:id,base:0,rec:{id,t,uid:'0910000005',from:'A',to:'B',total:60000-off,disc:off,hmOff:off,hmTx:0,hmT:t,lines:[['Cước',60000],['🏠 Giảm cuốc thuận đường',-off]],s:1,...x}}),put=(id,off,x)=>S.sync({toks:{a:ta},changes:[mk(id,off,x)]})[1].ok[0];
  ok(!put('H0',4000,{cancel:{by:'Khách',why:'x'}}).rec&&!put('H1',6000).rec,'chưa chạm mức: giữ nguyên phần giảm (cuốc huỷ không tính)');ok(N(W)===0,'chưa chạm mức: chưa báo chủ');
  ok(!put('H2',6000).rec&&N(W)===1,'cuốc làm tổng vượt mức: vẫn giảm, báo chủ một lần');
  const r=put('H3',5000),y=r.rec;ok(y&&!y.hmOff&&y.total===60000&&y.disc===0&&y.hmCap===1&&y.lines.length===1,'đã hết mức: máy chủ bỏ phần giảm, trả bản đã sửa về máy tài xế',y);
  ok(!S.dump().tables.orders.H3.hmOff&&N(W)===1,'lưu bản không giảm; không báo lại trong ngày');
  t+=864e5;ok(!put('H4',5000).rec,'sang ngày mới (giờ VN): giảm lại như thường');
  const S2=makeServer({otp:'show',now:()=>t,push:false,ex:{veNha:{ngayToiDa:0}}});S2.admSet('chu','matkhau123');const tb=S2.api('POST','/api/login',{role:'a',u:'chu',pw:'matkhau123'},'')[1].tok;
  ok([1,2,3].every(i=>!S2.sync({toks:{a:tb},changes:[mk('Q'+i,9000)]})[1].ok[0].rec),'mức 0 = không giới hạn');S.db.close();S2.db.close()}
// Lỗi chỉ gặp ở bản cũ: có bản mới chạy rồi mà lỗi không gặp lại thì tự ẩn khỏi thẻ Sức khoẻ
function cerrOld(){console.log('19. Lỗi app: tự ẩn lỗi chỉ gặp ở bản cũ');let t=Date.parse('2026-05-02T09:00:00+07:00');const S=makeServer({otp:'show',now:()=>t,push:false});S.admSet('chu','matkhau123');
  const A=(p,b)=>S.api('POST','/api/'+p,b,'3.3.3.3'),E=(m,v)=>A('cerr',{m,src:'driver.html',ln:10,pg:'driver.html',v,ua:'Chrome 120 · Android'}),ta=A('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok;
  E('lỗi A','2.25.0');E('lỗi A','2.25.0');E('lỗi B','2.25.0');let c=S.cerrSum(t);ok(c.k===2&&c.old===0,'chưa có bản mới: hiện đủ 2 lỗi',c);
  t+=36e5;S.sync({toks:{a:ta},changes:[],v:'2.26.0'});A('sync',{toks:{a:ta},changes:[],v:'không phải số bản'});
  t+=36e5;E('lỗi B','2.26.0');c=S.cerrSum(t);
  ok(c.k===1&&c.top[0].m==='lỗi B'&&c.old===1&&c.oldN===2&&c.av==='2.26.0','có bản 2.26.0: lỗi A chỉ gặp ở bản cũ thì tự ẩn (đếm riêng), lỗi B gặp lại ở bản mới vẫn hiện',c);
  t+=36e5;E('lỗi A','2.25.0');c=S.cerrSum(t);ok(c.k===2&&c.old===0,'máy chưa cập nhật vẫn gặp lỗi A sau khi có bản mới: hiện lại',c);
  S.sync({toks:{a:ta},changes:[],v:'2.24.9'});ok(S.cerrSum(t).av==='2.26.0','máy chạy bản cũ đồng bộ không làm lùi số bản mới nhất');S.db.close()}
// Bảng giá lưu trên máy chủ: ai cũng đọc được, chỉ chủ lưu được; ghép từng trường lên gia-cuoc.json
// Máy chủ tự mời tài xế rảnh tới khu sắp đông
function noiBoT(){console.log('34. Ghi chú nội bộ, giao khiếu nại');let t=1.8e12;const S=makeServer({otp:'show',now:()=>t,push:false}),A=(p,b)=>S.api('POST','/api/'+p,b,'7.7.7.7');
  S.admSet('chu','matkhau123','chu');S.admSet('cs1','matkhau456','cs');const L=(u,pw)=>A('login',{role:'a',u,pw})[1].tok,a=L('chu','matkhau123'),c=L('cs1','matkhau456'),nb=(tok,b={})=>A('noibo',{toks:{a:tok},...b});
  const x=A('otp',{ph:'0909123456',role:'c'})[1],k=A('login',{ph:'0909123456',code:x.demo,role:'c'})[1].tok;
  ok(A('noibo',{toks:{c:k}})[0]===401&&A('noibo',{toks:{}})[0]===401,'khách, người chưa đăng nhập: không đọc được ghi chú nội bộ');
  let r=nb(a,{op:'add',k:'u:0909123456',x:'  Khách hay đổi giờ  '})[1];const id=r.n['u:0909123456'][0].id;ok(r.n['u:0909123456'][0].x==='Khách hay đổi giờ'&&r.n['u:0909123456'][0].by==='chu'&&r.staff.join()==='chu,cs1','lưu ghi chú, ghi tên người viết');
  const kt='u:'+S.xs.tam('0909123456');ok(nb(c)[1].n[kt].length===1&&!nb(c)[1].n['u:0909123456']&&nb(c,{op:'del',k:'u:0909123456',id})[0]===403&&nb(c,{op:'del',k:kt,id})[0]===403,'nhân viên khác đọc được nhưng không xoá được');
  ok(nb(a,{op:'add',k:'__proto__',x:'a'})[0]===400&&nb(a,{op:'add',k:'u:1',x:' '})[0]===400&&nb(a,{op:'la',x:'a'})[0]===400,'từ chối khoá lạ, nội dung trống, thao tác lạ');
  const y=JSON.stringify([S.sync({toks:{c:k},since:0,changes:[]})[1],S.sync({toks:{},since:0,changes:[]})[1]]);ok(!y.includes('hay đổi giờ'),'đồng bộ không gửi ghi chú cho khách');
  if(!S.sync({toks:{a},since:0,changes:[]})[1].changes.some(z=>z.tbl==='users'))S.sync({toks:{a},changes:[{tbl:'users',key:'0909123456',rec:{ph:'0909123456',n:'K',t},base:0}]});
  const cur=S.sync({toks:{a},since:0,changes:[]})[1].changes.find(z=>z.tbl==='users'&&z.key==='0909123456');
  S.sync({toks:{a},changes:[{tbl:'tickets',key:'K1',rec:{id:'K1',uid:'0909123456',t,st:'Mới',text:'x'},base:0},{tbl:'tickets',key:'K2',rec:{id:'K2',uid:'0909123456',t,st:'Đã giải quyết',text:'x'},base:0}]});
  ok(nb(a,{op:'giao',k:'t:K1',u:'ai-do',ngay:1})[0]===400&&nb(a,{op:'giao',k:'u:1',u:'cs1'})[0]===400,'chỉ giao khiếu nại, cho nhân viên có thật');
  r=nb(a,{op:'giao',k:'t:K1',u:'cs1',ngay:2})[1];nb(a,{op:'giao',k:'t:K2',u:'cs1',ngay:1});ok(r.g['t:K1'].u==='cs1'&&r.g['t:K1'].due===t+2*864e5,'giao khiếu nại kèm hạn');
  ok(!S.gkSweep(t+36e5).length,'chưa tới hạn: không nhắc');ok(S.gkSweep(t+3*864e5).join()==='K1'&&!S.gkSweep(t+4*864e5).length,'quá hạn: nhắc một lần, bỏ khiếu nại đã giải quyết');ok(!nb(a)[1].g['t:K2'],'khiếu nại đã xong: bỏ khỏi danh sách giao');
  r=nb(c,{op:'mau',x:'Chào bạn'})[1];ok(r.m.length===1&&nb(a,{op:'mauxoa',id:r.m[0].id})[1].m.length===0,'thêm câu mẫu; chủ xoá được');
  if(cur){S.sync({toks:{a},changes:[{tbl:'users',key:'0909123456',rec:null,base:cur.sv}]});ok(!nb(a)[1].n['u:0909123456'],'xoá tài khoản khách: ghi chú mất theo')}else ok(false,'có hồ sơ khách để xoá');
  S.sync({toks:{a},changes:[{tbl:'drivers',key:'D1',rec:{id:'D1',n:'Minh',ph:'0901000001',veh:'bike',cost:[{id:'1',d:'2026-12-01',k:'Xăng',a:50000}]},base:0}]});const z=S.sync({toks:{},since:0,changes:[]})[1].changes.find(q=>q.key==='D1');ok(!z||!z.rec.cost,'sổ chi phí tài xế: khách không thấy');S.db.close()}
function autoInvT(){console.log('21. Tự mời tài xế tới khu sắp đông');const D=864e5,T=Date.UTC(2026,11,20,3,0);let t=T;const S=makeServer({otp:'show',now:()=>t,push:false});
  S.admSet('chu','matkhau123','chu');S.admSet('dp1','matkhau456','dp');S.admSet('kt1','matkhau789','kt');const A=(p,b)=>S.api('POST','/api/'+p,b,'5.5.5.5'),tk=(u,pw)=>A('login',{role:'a',u,pw})[1].tok,a=tk('chu','matkhau123');
  const ch=[];for(let k=1;k<=4;k++)ch.push({tbl:'orders',key:'BS'+k,rec:{id:'BS'+k,uid:'0909123456',t:T-k*D+70*6e4,s:4,from:k+' Đường Thử, Biên Hoà',to:'x',drops:['x'],gp:[[10.955,106.842],[10.96,106.85]],total:30000},base:0});
  ch.push({tbl:'orders',key:'L1',rec:{id:'L1',uid:'0909123456',t:T-5*36e5,s:4,dId:'D1',from:'a',to:'b',drops:['b'],gp:[[10.8,106.7],[10.92,106.84]],total:30000},base:0}, // D1 xong đơn cách khu khoảng 4 km
    {tbl:'orders',key:'L2',rec:{id:'L2',uid:'0909123456',t:T-5*36e5,s:4,dId:'D2',from:'a',to:'b',drops:['b'],gp:[[10.8,106.7],[10.77,106.70]],total:30000},base:0}, // D2 ở xa
    {tbl:'drivers',key:'D1',rec:{id:'D1',n:'Minh',on:true,ph:'0901000001'},base:0},{tbl:'drivers',key:'D2',rec:{id:'D2',n:'Lan',on:true,ph:'0901000002'},base:0});
  const r0=S.sync({toks:{a},changes:ch})[1];ok(r0.ok.length===ch.length,'dữ liệu mẫu: 4 đơn khu Biên Hoà lúc 11h các ngày trước, 2 tài xế rảnh',r0.rejected);
  ok(!S.invSweep(t,true).length,'chưa bật tự mời: không mời ai');
  ok(A('autoinv',{toks:{a:tk('kt1','matkhau789')},on:true})[0]===403&&A('autoinv',{toks:{a:tk('dp1','matkhau456')},on:true})[1].on===true&&A('autoinv',{toks:{a}})[1].on===true,'chủ hoặc điều phối bật được tự mời; kế toán không');
  const r=S.invSweep(t);const d1=JSON.parse(S.db.prepare("SELECT rec FROM rec WHERE tbl='drivers' AND key='D1'").get().rec),l=d1.idleLog.slice(-1)[0];
  ok(r.length===1&&r[0].d==='D1'&&l.inv==='auto'&&l.a==='Biên Hoà'&&r[0].km>3&&r[0].km<=5,'giờ tới khu Biên Hoà thường đông, không ai rảnh trong 3 km: mời tài xế rảnh gần nhất trong 5 km (D1), không mời người ở xa',r);
  ok(S.sync({toks:{a},since:0,changes:[]})[1].changes.some(c=>c.tbl==='drivers'&&c.key==='D1'&&c.rec.idleLog&&c.rec.idleLog.some(e=>e.inv==='auto')),'lời mời tới app tài xế qua đồng bộ');
  ok(!S.invSweep(t).length&&!S.invSweep(t+11*6e4).length,'chạy mỗi 10 phút; khu vừa mời trong 30 phút thì không mời thêm người');
  t+=40*6e4;ok(!S.invSweep(t,true).length,'tài xế đã được mời trong 1 giờ qua: không mời lại');
  // Cài đặt: khung giờ, tối đa mỗi ngày; người vừa bấm "Không tiện" thì 3 giờ không mời lại; vị trí thật khi rảnh
  ok(A('autoinv',{toks:{a},h0:5,h1:5})[0]===400&&A('autoinv',{toks:{a},max:0})[0]===400,'cài đặt sai (giờ bắt đầu bằng giờ kết thúc, tối đa 0): từ chối');
  {const c=A('autoinv',{toks:{a},h0:12,h1:21})[1];ok(c.h0===12&&c.max===30&&c.on&&!S.invSweep(t,true).length,'ngoài khung giờ mời (12:00–21:00, giờ VN đang 10 giờ): không mời',c);A('autoinv',{toks:{a},h0:7,h1:21})}
  const rec=id=>JSON.parse(S.db.prepare("SELECT rec FROM rec WHERE tbl='drivers' AND key=?").get(id).rec),put=(id,f)=>{const d=rec(id);f(d);S.sync({toks:{a},changes:[{tbl:'drivers',key:id,rec:d,base:S.db.prepare("SELECT sv FROM rec WHERE tbl='drivers' AND key=?").get(id).sv}]})};
  put('D2',d=>{d.idleP={p:[10.925,106.84],t}});A('autoinv',{toks:{a},max:1});ok(!S.invSweep(t,true).length,'đã đủ số lời mời tối đa trong ngày (1): thôi mời');A('autoinv',{toks:{a},max:30});
  {const r=S.invSweep(t,true);ok(r.length===1&&r[0].d==='D2'&&r[0].km<3.5,'D2 gửi vị trí thật khi rảnh (gần khu): được mời dù đơn cuối ở xa',r)}
  t+=D;put('D1',d=>{const l=d.idleLog[d.idleLog.length-1];l.ans='no';l.at=t-36e5});ok(!S.invSweep(t,true).length,'hôm sau: D1 vừa bấm "Không tiện" 1 giờ trước nên không mời lại; vị trí thật của D2 đã cũ nên tính theo đơn cuối (xa)');
  put('D1',d=>{d.idleLog[d.idleLog.length-1].at=t-4*36e5});{const r=S.invSweep(t,true);ok(r.length===1&&r[0].d==='D1','từ chối đã hơn 3 giờ: mời lại được',r)}
  A('autoinv',{toks:{a},on:false});t+=2*36e5;ok(!S.invSweep(t,true).length&&S.db.prepare("SELECT COUNT(*) n FROM log WHERE what IN ('Bật tự mời tài xế tới khu','Tắt tự mời tài xế tới khu')").get().n===2,'tắt tự mời: thôi mời; nhật ký ghi lần bật, tắt')
  ;{ok(S.invEff(t)===null,'tắt tự mời: không xét hiệu quả');A('autoinv',{toks:{a},on:true});put('D1',d=>{for(let i=0;i<20;i++)d.idleLog.push({t:t-(i+1)*36e5,a:'Biên Hoà',p:[10.955,106.842],n:4,inv:'auto'})});
   const r=S.invEff(t),r2=S.invEff(t+D);ok(r.n>=20&&r.hit===0&&r.low&&r.nag&&!r2.nag&&S.db.prepare("SELECT COUNT(*) n FROM log WHERE what='Tự mời tài xế ít hiệu quả'").get().n===1,'7 ngày mời từ 20 lần mà có đơn dưới 10%: nhắc chủ, mỗi tuần một lần',[r,r2]);A('autoinv',{toks:{a},on:false})}
  // Từ chối lời mời tự động: máy chủ mời ngay người rảnh gần thứ hai; khu không mời; tài xế tắt nhận lời mời
  ;{A('autoinv',{toks:{a},on:true});const p0=[10.955,106.842];put('D1',d=>{d.idleLog.push({t,a:'Biên Hoà',p:p0,n:4,inv:'auto'})});put('D2',d=>{d.idleP={p:[10.925,106.84],t}});
   const otp=A('otp',{ph:'0901000001',role:'d'})[1],td=A('login',{ph:'0901000001',code:otp.demo,role:'d'})[1].tok,d1=rec('D1');d1.idleLog[d1.idleLog.length-1].ans='no';d1.idleLog[d1.idleLog.length-1].at=t;
   const sr=S.sync({toks:{d:td},changes:[{tbl:'drivers',key:'D1',rec:d1,base:S.db.prepare("SELECT sv FROM rec WHERE tbl='drivers' AND key='D1'").get().sv}]})[1],l2=rec('D2').idleLog.slice(-1)[0];
   ok(sr.ok.length===1&&l2&&l2.t===t&&l2.inv==='auto'&&l2.re==='D1'&&l2.a==='Biên Hoà','tài xế bấm "Không tiện" lời mời tự động: máy chủ mời ngay người rảnh gần thứ hai tới đúng khu đó',[sr.rejected,l2]);
   put('D2',d=>{d.idleLog=d.idleLog.filter(e=>e.t!==t)});const q={p:p0,a:'Biên Hoà',n:4,ex:'D1'};
   const z=A('autoinv',{toks:{a},no:[{a:'Biên Hoà',p:p0}]})[1];ok(z.no.length===1&&!S.invSweep(t,true,q).length&&A('autoinv',{toks:{a},no:[{a:1}]})[0]===400,'khu không mời: máy chủ không mời tới khu đó; dữ liệu khu sai bị từ chối',z);
   A('autoinv',{toks:{a},no:[]});put('D2',d=>{d.noInv=true});ok(!S.invSweep(t,true,q).length,'tài xế tắt "Nhận lời mời tới khu đông": không được mời');put('D2',d=>{delete d.noInv});ok(S.invSweep(t,true,q).length===1,'bật lại: được mời');
   A('autoinv',{toks:{a},on:false})}
  ;{const E=S.drvEarnDelta(10,T);ok(E.D1&&E.D1.n===1&&E.D1.d===2000&&/^Cước mỗi cuốc tăng khoảng 10%: với 1 cuốc 14 ngày qua của bạn, thu nhập dự kiến \+2\.000 đ\/cuốc\.$/.test(S.drvPriceMsg(10,E.D1))&&/giảm khoảng 4,5%, thu nhập của bạn đổi theo/.test(S.drvPriceMsg(-4.5,null)),'báo tài xế giá đổi: thu nhập dự kiến mỗi cuốc tính trên cuốc 14 ngày qua của chính tài xế',[E,S.drvPriceMsg(10,E.D1)])};S.db.close()}
function cfgSrv(){console.log('20. Bảng giá lưu trên máy chủ');let t=1e12;const S=makeServer({otp:'show',now:()=>t,push:false,ex:{veNha:{giamPhanTram:10,ngayToiDa:0,giamToiDa:20000},khac:{a:1}}});
  S.admSet('chu','matkhau123','chu');S.admSet('ketoan','matkhau456','kt');const A=(p,b)=>S.api('POST','/api/'+p,b,'5.5.5.5'),tk=u=>A('login',{role:'a',u,pw:u==='chu'?'matkhau123':'matkhau456'})[1].tok;
  ok(A('cfg',{})[1].cfg===null,'chưa lưu gì: /api/cfg trả null (app dùng gia-cuoc.json)');
  ok(A('cfgset',{toks:{a:tk('ketoan')},cfg:{veNha:{ngayToiDa:1}}})[0]===403&&A('cfgset',{cfg:{}})[0]===401,'chỉ tài khoản chủ được lưu bảng giá');
  {const r=A('cfgset',{toks:{a:tk('chu')},cfg:{xe:{bike:{giaMoCua:15000,giaMoiKm:-5,bacKm:[{denKm:10,gia:5000},{denKm:5,gia:4000}]}},gioCaoDiem:{tangPhanTram:150}}});
   ok(r[0]===400&&r[1].err==='check'&&['xe.bike.giaMoiKm','xe.bike.bacKm.1.denKm','gioCaoDiem.tangPhanTram'].every(p=>r[1].bad.some(e=>e.p===p)),'bảng giá có giá âm, phần trăm quá 100, bậc km sai thứ tự: máy chủ từ chối, chỉ rõ chỗ sai',r[1])}
  ok(A('cfgset',{toks:{a:tk('chu')},cfg:[1,2]})[0]===400&&A('cfgset',{toks:{a:tk('chu')},cfg:{x:'a'.repeat(4e5)}})[0]===400,'bảng giá sai dạng hoặc quá lớn: từ chối');
  const r=A('cfgset',{toks:{a:tk('chu')},cfg:{veNha:{ngayToiDa:9000}}})[1];ok(r.ok&&r.changed.join()==='veNha','lưu bảng giá: báo mục nào đổi');
  ok(A('cfg',{})[1].cfg.veNha.ngayToiDa===9000,'ai cũng đọc được bảng giá đã lưu (như gia-cuoc.json)');
  ok(S.sync({toks:{a:tk('chu')},changes:[]})[1].cfgT===A('cfg',{})[1].t&&A('cfg',{})[1].t===t,'mỗi lần đồng bộ trả mốc giờ bảng giá: app đã đăng nhập thấy đổi thì tải lại ngay');
  ok(A('cfg',{})[1].by===undefined&&A('cfg',{})[1].hist===undefined&&A('cfg',{toks:{a:tk('ketoan')}})[1].by==='chu','người ngoài không thấy ai lưu, lịch sử; quản trị thấy');
  // Lịch sử: mỗi lần lưu giữ bản trước (tối đa 10); quay lại bản trước một lần bấm
  {const c=tk('chu');t+=6e4;A('cfgset',{toks:{a:c},cfg:{veNha:{ngayToiDa:7000}}});const h=A('cfg',{toks:{a:c}})[1];ok(h.hist.length===1&&h.cfg.veNha.ngayToiDa===7000,'lưu lần hai: lịch sử giữ bản trước',h.hist);
   ok(A('cfgset',{toks:{a:tk('ketoan')},undo:1})[0]===403,'chỉ chủ được quay lại bản trước');
   const u=A('cfgset',{toks:{a:c},undo:1})[1];ok(u.ok&&A('cfg',{})[1].cfg.veNha.ngayToiDa===9000&&A('cfg',{toks:{a:c}})[1].hist.length===0,'quay lại bản trước: dùng lại 9.000 đ, lịch sử bớt một',u);
   ok(A('cfgset',{toks:{a:c},undo:1})[0]===409,'hết lịch sử: báo không còn bản nào để quay lại');
   for(let i=0;i<13;i++)A('cfgset',{toks:{a:c},cfg:{veNha:{ngayToiDa:9000}},x:i});ok(A('cfg',{toks:{a:c}})[1].hist.length===10,'lịch sử giữ tối đa 10 lần lưu');
   ok(S.db.prepare("SELECT COUNT(*) n FROM log WHERE what='Quay lại bảng giá trước'").get().n===1,'nhật ký ghi lần quay lại bản trước')}
  ok(S.db.prepare("SELECT COUNT(*) n FROM log WHERE what='Lưu bảng giá lên máy chủ' AND x LIKE '%veNha%'").get().n>=1,'nhật ký ghi ai lưu, mục nào đổi');
  // Máy chủ dùng bảng giá đã ghép: ngayToiDa 9000 từ máy chủ, giamToiDa giữ từ file
  const ta=tk('chu'),mk=(id,off)=>({tbl:'orders',key:id,base:0,rec:{id,t,uid:'0910000005',total:50000,disc:off,hmOff:off,hmTx:0,hmT:t,lines:[],s:1}});
  S.sync({toks:{a:ta},changes:[mk('G1',9000)]});const y=S.sync({toks:{a:ta},changes:[mk('G2',5000)]})[1].ok[0].rec;ok(y&&y.hmCap===1,'máy chủ dùng mức trong bảng giá đã lưu (9.000 đ) để ngưng giảm');
  A('cfgset',{toks:{a:ta},cfg:null});ok(A('cfg',{})[1].cfg===null&&!S.sync({toks:{a:ta},changes:[mk('G3',5000)]})[1].ok[0].rec,'bỏ bảng giá trên máy chủ: quay về gia-cuoc.json (không giới hạn)');
  // Hẹn giờ áp dụng: lưu bản chờ, tới giờ mới dùng; huỷ được; giờ hẹn phải trong 1 phút đến 60 ngày
  {const now0=A('cfg',{})[1],at=t+2*36e5;ok(A('cfgset',{toks:{a:tk('chu')},cfg:{veNha:{ngayToiDa:7777}},at:t+1000})[1].err==='at'&&A('cfgset',{toks:{a:tk('chu')},cfg:{veNha:{ngayToiDa:7777}},at:t+90*864e5})[1].err==='at','giờ hẹn quá gần hoặc quá 60 ngày: từ chối');
   ok(A('cfgset',{toks:{a:tk('chu')},cfg:{veNha:{ngayToiDa:-1}},at})[1].err==='check','bảng giá hẹn giờ cũng được kiểm tra');
   const r=A('cfgset',{toks:{a:tk('chu')},cfg:{veNha:{ngayToiDa:7777}},at});const i=A('cfg',{toks:{a:tk('chu')}})[1];
   ok(r[1].ok&&r[1].at===at&&i.next&&i.next.at===at&&i.next.by==='chu'&&JSON.stringify(i.cfg)===JSON.stringify(now0.cfg)&&!A('cfg',{})[1].next,'hẹn giờ: máy chủ giữ bản chờ, chưa đổi giá đang dùng; người ngoài không thấy bản chờ',i);
   t=at-6e4;ok(S.sync({toks:{a:tk('chu')},changes:[]})[1].cfgT===now0.t,'chưa tới giờ: đồng bộ vẫn báo mốc bảng giá cũ');
   t=at+1000;const sy=S.sync({toks:{a:tk('chu')},changes:[]})[1];ok(sy.cfgT===at&&A('cfg',{})[1].cfg.veNha.ngayToiDa===7777&&!A('cfg',{toks:{a:tk('chu')}})[1].next&&S.db.prepare("SELECT COUNT(*) n FROM log WHERE what='Áp dụng bảng giá hẹn giờ'").get().n===1,'tới giờ hẹn: bảng giá mới dùng ngay, app thấy mốc mới qua lần đồng bộ, ghi nhật ký');
   A('cfgset',{toks:{a:tk('chu')},cfg:{veNha:{ngayToiDa:5555}},at:t+864e5});ok(A('cfgset',{toks:{a:tk('chu')},next:null})[1].ok&&!A('cfg',{toks:{a:tk('chu')}})[1].next&&A('cfgset',{toks:{a:tk('chu')},next:null})[0]===409,'huỷ hẹn giờ: bỏ bản chờ, giá đang dùng giữ nguyên');
   t+=2*864e5;ok(A('cfg',{})[1].cfg.veNha.ngayToiDa===7777,'đã huỷ thì tới giờ cũng không đổi')}
  // Bảng giá tạm: tới giờ máy chủ tự quay về bản đang dùng trước đó; lịch sử có cả bảng giá để so sánh
  {const c=tk('chu'),u=t+5*36e5;ok(A('cfgset',{toks:{a:c},cfg:{veNha:{ngayToiDa:1111}},until:t+1000})[1].err==='until','giờ quay về quá gần: từ chối');
   const r=A('cfgset',{toks:{a:c},cfg:{veNha:{ngayToiDa:1111}},until:u})[1],i=A('cfg',{toks:{a:c}})[1];
   ok(r.ok&&r.until===u&&i.cfg.veNha.ngayToiDa===1111&&i.back&&i.back.at===u&&i.back.by==='chu'&&i.hist[0].cfg.veNha.ngayToiDa===7777,'lưu bảng giá tạm: dùng ngay, ghi giờ quay về; lịch sử kèm bảng giá',i.back);
   t=u-6e4;ok(A('cfg',{})[1].cfg.veNha.ngayToiDa===1111,'chưa tới giờ: vẫn dùng bảng giá tạm');
   t=u+1000;const j=A('cfg',{toks:{a:c}})[1];ok(j.cfg.veNha.ngayToiDa===7777&&!j.back&&S.db.prepare("SELECT COUNT(*) n FROM log WHERE what='Hết hạn bảng giá tạm, quay về bảng giá cũ'").get().n===1,'tới giờ: tự quay về bảng giá cũ, ghi nhật ký',j);
   A('cfgset',{toks:{a:c},cfg:{veNha:{ngayToiDa:2222}},until:t+36e5});A('cfgset',{toks:{a:c},cfg:{veNha:{ngayToiDa:3333}}});ok(!A('cfg',{toks:{a:c}})[1].back,'lưu lâu dài sau bảng giá tạm: bỏ hẹn quay về');
   t+=2*36e5;ok(A('cfg',{})[1].cfg.veNha.ngayToiDa===3333,'bỏ hẹn rồi thì tới giờ không đổi');A('cfgset',{toks:{a:c},cfg:{veNha:{ngayToiDa:7777}}})}
  // Nhắc trước 1 giờ; khách thấy giờ áp dụng và mức đổi cước (không thấy ai hẹn)
  {const at=t+3*36e5;A('cfgset',{toks:{a:tk('chu')},cfg:{veNha:{ngayToiDa:6666}},at,pct:4.56});const pub=A('cfg',{})[1].next,adm=A('cfg',{toks:{a:tk('chu')}})[1].next;
   ok(pub&&pub.at===at&&pub.pct===4.6&&pub.by===undefined&&adm.ch.join()==='veNha'&&adm.pct===4.6,'bảng giá hẹn giờ: khách thấy giờ áp dụng và cước tăng khoảng 4,6%; quản trị thấy thêm mục đổi',{pub,adm});
   ok(S.cfgSweep()===null,'còn hơn 1 giờ: chưa nhắc');t=at-30*6e4;const w=S.cfgSweep();
   ok(w&&w.at===at&&S.db.prepare("SELECT COUNT(*) n FROM log WHERE what='Nhắc bảng giá sắp áp dụng'").get().n===1&&S.cfgSweep()===null,'còn dưới 1 giờ: nhắc chủ, báo tài xế, chỉ một lần',w);
   A('cfgset',{toks:{a:tk('chu')},next:null})}
  S.db.close()}
// Dữ liệu lớn: khách đồng bộ lần đầu một lần gọi; trả lời lớn được nén gzip
async function big(){console.log('16. Dữ liệu lớn: đồng bộ và nén');const S=makeServer({file:':memory:',otp:'show',push:false});S.admSet('chu','matkhau123');
  const A=(p,b)=>S.api('POST','/api/'+p,b,'1.1.1.1'),ta=A('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok,now=Date.now();let ch=[];
  for(let i=0;i<12000;i++){const uid=i<3?'0910000005':'09'+String(20000000+i%900).padStart(8,'0');ch.push({tbl:'orders',key:'B'+i,rec:{id:'B'+i,t:now-i*6e4,uid,from:i+' Lê Lợi',to:i+' Trần Phú',total:35000,s:4,lines:[['Cước',35000]]},base:0});if(ch.length===2500){S.sync({toks:{a:ta},changes:ch});ch=[]}}
  if(ch.length)S.sync({toks:{a:ta},changes:ch});
  const x=A('otp',{ph:'0910000005',role:'c'})[1],tc=A('login',{ph:'0910000005',code:x.demo,role:'c'})[1].tok,t0=Date.now(),r=A('sync',{toks:{c:tc},changes:[],since:0})[1];
  ok(!r.more&&r.changes.filter(c=>c.tbl==='orders').length===3,'12.000 đơn: khách lấy đủ 3 đơn của mình trong 1 lần gọi',[r.more,r.changes.length]);ok(Date.now()-t0<2000,'quét 12.000 đơn cho khách dưới 2 giây',Date.now()-t0);
  const ra=A('sync',{toks:{a:ta},changes:[],since:0})[1];ok(ra.more&&ra.changes.length===5000,'quản trị: mỗi lần lấy 5.000 bản ghi, còn thì lấy tiếp');
  S.db.prepare("UPDATE rec SET t=t-90*864e5 WHERE tbl='orders'").run();{const ms=f=>{const a=process.hrtime.bigint();f();return Number(process.hrtime.bigint()-a)/1e6},o1=ms(()=>A('old',{toks:{a:ta}})),o2=ms(()=>{if(A('old',{toks:{a:ta},q:'B9876'})[1].list.length!==1)throw new Error('không thấy B9876')});
   ok(o1<200&&o2<200,`12.000 đơn cũ: tải trang đầu ${o1.toFixed(0)} ms, tìm một mã ${o2.toFixed(0)} ms (dưới 200 ms)`);
   ok(S.db.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE type='index' AND name='rec_tt'").get().n===1,'có chỉ mục theo thời gian sửa (tìm đơn cũ, tính giảm thuận đường trong ngày)')}
  const L=await listen({server:S,port:0,host:'127.0.0.1'}),http=require('http'),zlib=require('zlib');
  const post=(body,ae)=>new Promise((ok2,no)=>{const q=http.request({host:'127.0.0.1',port:L.port,path:'/api/sync',method:'POST',headers:{'content-type':'application/json',...(ae?{'accept-encoding':ae}:{})}},res=>{const B=[];res.on('data',d=>B.push(d));res.on('end',()=>ok2({h:res.headers,b:Buffer.concat(B)}))});q.on('error',no);q.end(JSON.stringify(body))});
  const g=await post({toks:{a:ta},changes:[],since:0},'gzip, deflate, br'),raw=await post({toks:{a:ta},changes:[],since:0});
  ok(g.h['content-encoding']==='gzip'&&JSON.parse(zlib.gunzipSync(g.b)).changes.length===5000,'trình duyệt nhận gzip: trả lời được nén, giải nén đúng');
  ok(g.b.length*4<raw.b.length&&!raw.h['content-encoding'],`nén nhỏ hơn 4 lần (${Math.round(raw.b.length/1024)} KB → ${Math.round(g.b.length/1024)} KB); máy không nhận gzip thì gửi thường`);
  const sm=await post({toks:{},changes:[],since:999999999},'gzip');ok(!sm.h['content-encoding'],'trả lời nhỏ: không nén');
  {const L2=await listen({server:S,port:0,host:'127.0.0.1',static:path.join(__dirname,'..')}),get=(u,ae)=>new Promise((r,no)=>http.get({host:'127.0.0.1',port:L2.port,path:u,headers:ae?{'accept-encoding':ae}:{}},res=>{const B=[];res.on('data',d=>B.push(d));res.on('end',()=>r({h:res.headers,b:Buffer.concat(B)}))}).on('error',no));
   const z=await get('/index.html','gzip'),raw=fs.statSync(path.join(__dirname,'..','index.html')).size;ok(z.h['content-encoding']==='gzip'&&zlib.gunzipSync(z.b).length===raw&&z.b.length*2.5<raw,`trang app gửi nén gzip (${Math.round(raw/1024)} KB → ${Math.round(z.b.length/1024)} KB)`);
   const p2=await get('/icon-192.png','gzip');ok(!p2.h['content-encoding'],'ảnh PNG đã nén sẵn: gửi nguyên');await L2.close()}
  await L.close();S.db.close()}
// 24. Máy đang đăng nhập của khách, tài xế; che số, nhập lại mật khẩu; máy chủ chậm, ổ đĩa sắp đầy, mật khẩu sao lưu cũ
async function mayDL(){console.log('24. Máy đang đăng nhập, kiểm soát tải dữ liệu, tốc độ và ổ đĩa');
  let t=Date.parse('2026-12-01T05:00:00Z');const log=[],o={otp:'show',now:()=>t,pushLog:log,offPw:'mat-khau-cu-1',pushFetch:async()=>({status:201})},S=makeServer(o),A=(p,b)=>S.api('POST','/api/'+p,b,'1.1.1.1'),n=w=>S.db.prepare('SELECT COUNT(*) n FROM log WHERE what=?').get(w).n;
  S.admSet('chu','matkhau123','chu');S.admSet('nv','matkhau456','kt');const tA=A('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok,tN=A('login',{role:'a',u:'nv',pw:'matkhau456'})[1].tok,ph='0912000777';
  const lg=(dev,did)=>{t+=2*60e3;return A('login',{ph,role:'c',code:A('otp',{ph,role:'c'})[1].demo,dev,did})[1].tok},k1=lg('iPhone','m1');lg('iPhone','m1');ok(n('Tài khoản đăng nhập trên máy mới')===0,'khách đăng nhập lại trên máy quen: không báo');
  const sub=i=>({endpoint:'https://fcm.googleapis.com/x/'+i,keys:{p256dh:require('crypto').createECDH('prime256v1').generateKeys('base64url'),auth:require('crypto').randomBytes(16).toString('base64url')}}),pn=()=>S.db.prepare("SELECT COUNT(*) n FROM push WHERE did='c:"+ph+"'").get().n;
  ok(A('push',{toks:{c:k1},role:'c',sub:sub(1)})[1].ok,'máy cũ bật thông báo');const k2=lg('Android lạ <b>','m2');ok(n('Tài khoản đăng nhập trên máy mới')===1,'khách đăng nhập máy lạ: ghi nhật ký, báo máy cũ');
  A('push',{toks:{c:k2},role:'c',sub:sub(2)});const L=A('msess',{toks:{c:k1},role:'c'})[1].list;ok(L.length===3&&L.filter(x=>x.me).length===1&&L.some(x=>x.dev==='Android lạ b')&&!JSON.stringify(L).includes('1.1.1.1'),'khách xem các máy đang đăng nhập, không lộ IP',L);
  ok(A('msess',{toks:{},role:'c'})[0]===401&&A('msess',{toks:{c:k1},role:'d'})[0]===401,'chưa đăng nhập đúng vai trò: không xem được');
  const other=(()=>{t+=2*60e3;const q='0912000778';return A('login',{ph:q,role:'c',code:A('otp',{ph:q,role:'c'})[1].demo})[1].tok})();ok(A('msess',{toks:{c:other},role:'c',del:L.find(x=>x.dev==='Android lạ b').id})[1].n===0&&!A('me',{toks:{c:k2}})[1].bad.length,'người khác không đăng xuất được máy của mình');
  ok(pn()===2&&A('msess',{toks:{c:k1},role:'c',del:L.find(x=>x.dev==='Android lạ b').id})[1].n===1&&A('me',{toks:{c:k2}})[1].bad.includes('c')&&pn()===1,'đăng xuất máy lạ: thẻ hết hiệu lực, máy đó thôi nhận thông báo');
  ok(A('msess',{toks:{c:k1},role:'c',del:'all'})[1].n===1&&!A('me',{toks:{c:k1}})[1].bad.length,'đăng xuất mọi máy khác, giữ máy đang dùng');
  // Tải dữ liệu
  ok(A('acfg',{toks:{a:tN},set:{mask:true}})[0]===403&&A('acfg',{toks:{a:tN}})[1].mk===false,'nhân viên không đổi được cài đặt che số');A('acfg',{toks:{a:tA},set:{mask:true}});ok(A('acfg',{toks:{a:tN}})[1].mk===true&&A('acfg',{toks:{a:tA}})[1].mk===false&&A('acfg',{toks:{a:tA}})[1].mask===true,'chủ bật che số: áp dụng cho nhân viên, không áp dụng cho chủ');
  ok(A('exlog',{toks:{a:tN},what:'khach.csv',big:true})[1].err==='repw'&&A('exlog',{toks:{a:tN},what:'nho.csv'})[1].ok,'tệp lớn: phải nhập lại mật khẩu; tệp nhỏ thì không');
  ok(A('repw',{toks:{a:tN},pw:'sai'})[0]===401&&A('repw',{toks:{a:tN},pw:'matkhau456'})[1].ok&&A('exlog',{toks:{a:tN},what:'khach.csv',big:true})[1].ok&&A('exlog',{toks:{a:tA},what:'khach.csv',big:true})[1].err==='repw','nhập đúng: chỉ phiên đó được tải');
  t+=11*60e3;ok(A('exlog',{toks:{a:tN},what:'khach.csv',big:true})[1].err==='repw','quá 10 phút: hỏi lại');for(let i=0;i<5;i++)A('repw',{toks:{a:tN},pw:'sai'});ok(A('repw',{toks:{a:tN},pw:'matkhau456'})[0]===429,'sai 5 lần: tạm khoá');
  // Tốc độ
  S.slowSweep(t);for(let i=0;i<50;i++)S.spdAdd(20,'sync');let r=S.slowSweep(t);ok(r.n===50&&r.avg===20&&!r.bad,'máy chủ nhanh: không báo',r);for(let i=0;i<40;i++)S.spdAdd(20,'sync');for(let i=0;i<6;i++)S.spdAdd(2500,'old');r=S.slowSweep(t);S.spdAdd(3000,'x');for(let i=0;i<9;i++)S.spdAdd(3000,'x');S.slowSweep(t+3e5);
  ok(r.bad&&r.slow===6&&r.w==='old'&&n('Máy chủ trả lời chậm')===1,'nhiều lần quá 1 giây: báo chủ một lần, không lặp trong 6 giờ',r);ok(S.slowSweep(t)===null&&S.storInfo().spd.length>=3,'không có lượt gọi nào: bỏ qua; thẻ sức khoẻ có số liệu');
  // Ổ đĩa
  const D=864e5;let d;for(let i=0;i<6;i++)d=S.diskSweep(t+i*D,{free:30e9-i*2e9,total:50e9});ok(d.eta===null,'dưới 7 ngày: chưa đoán');ok(S.diskSweep(t+5*D+36e5,{free:1e9,total:50e9})===null,'mỗi ngày ghi một lần');d=S.diskSweep(t+6*D,{free:18e9,total:50e9});ok(d.eta===9&&S.storInfo().eta===9,'giảm 2 GB mỗi ngày, còn 18 GB: đầy sau 9 ngày',d);
  {const X=makeServer({file:':memory:',push:false});for(let i=0;i<9;i++)d=X.diskSweep(t+i*D,{free:30e9+(i%2)*1e5,total:50e9});ok(d.eta===null&&X.storInfo().offPwT===0,'chỗ trống không giảm: không báo; chưa đặt mật khẩu ngoài VPS thì không nhắc');X.db.close()}
  // Mật khẩu sao lưu
  const kv=()=>JSON.parse(S.db.prepare("SELECT v FROM kv WHERE k='offpw'").get().v),t0=kv().t;S.diskSweep(t+190*D,{free:18e9,total:50e9});ok(kv().t===t0&&kv().w>0&&!JSON.stringify(kv()).includes('mat-khau-cu-1'),'quá 180 ngày: nhắc đổi, không lưu mật khẩu thật');o.offPw='mat-khau-moi-2';S.diskSweep(t+191*D,{free:18e9,total:50e9});ok(kv().t===t+191*D&&!kv().w,'đổi mật khẩu: tính lại từ đầu');
  await new Promise(r=>setTimeout(r,50));S.db.close()}
// 25. Ẩn số điện thoại với tài xế sau 24 giờ; khoá sổ tháng, mục tiêu, giao ca
function soThang(){console.log('25. Ẩn số sau 24 giờ, khoá sổ tháng');let t=Date.parse('2026-11-28T03:00:00Z');const D=864e5,S=makeServer({otp:'show',now:()=>t,push:false}),A=(p,b)=>S.api('POST','/api/'+p,b,'1.1.1.1'),sync=(toks,changes=[],since=0)=>A('sync',{toks,changes,since})[1],n=w=>S.db.prepare('SELECT COUNT(*) n FROM log WHERE what=?').get(w).n,get=id=>S.dump().tables.orders[id];
  S.admSet('chu','matkhau123','chu');S.admSet('kt','matkhau456','kt');const a=A('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok,k=A('login',{role:'a',u:'kt',pw:'matkhau456'})[1].tok,ph='0912000777';
  sync({a},[{tbl:'drivers',key:'D1',rec:{id:'D1',n:'Minh',ph:'0901000001',veh:'bike',plate:'59'},base:0}]);const d=A('login',{ph:'0901000001',role:'d',code:A('otp',{ph:'0901000001',role:'d'})[1].demo})[1].tok,c=A('login',{ph,role:'c',code:A('otp',{ph,role:'c'})[1].demo})[1].tok;
  const f=(id,x)=>({tbl:'orders',key:id,base:0,rec:{id,uid:ph,sn:'Hoa',sp:ph,t:t-36e5,total:100000,s:4,dId:'D1',drv:['Minh','59','0901000001','D1'],ts:[t-36e5,0,0,0,t],rcv:[{n:'B',p:'0987654321'}],...x}});
  sync({a},[f('X1'),f('X2',{s:3,ts:[t,t,t,t]}),f('X3',{s:1,cancel:{t,by:'Khách'}})]);const seen=(tk,id,since=0)=>(sync(tk,[],since).changes.find(z=>z.tbl==='orders'&&z.key===id)||{}).rec;
  ok(seen({d},'X1').sp===ph&&seen({d},'X1').rcv[0].p==='0987654321','đơn mới xong: tài xế còn thấy số');S.anSweep(t);const cur=sync({d}).cursor;t+=25*36e5;
  const y=seen({d},'X1');ok(y.sp==='0912***777'&&y.rcv[0].p==='0987***321'&&seen({d},'X3').sp==='0912***777'&&seen({d},'X2').sp===ph,'quá 24 giờ: đơn xong, đơn huỷ bị che; đơn đang chạy giữ số',y);
  ok(!sync({d},[],cur).changes.length&&S.anSweep(t)===2&&sync({d},[],cur).changes.filter(z=>/\*\*\*/.test(z.rec.sp)).length===2&&S.anSweep(t+36e5)===0,'qua mốc 24 giờ: máy tài xế tự nhận bản đã che, chỉ một lần');
  ok(seen({c},'X1').sp===ph&&seen({a},'X1').rcv[0].p==='0987654321'&&get('X1').sp===ph,'khách, quản trị, máy chủ vẫn có số thật');
  const w=sync({d}).changes.find(z=>z.key==='X1'),r=sync({d},[{tbl:'orders',key:'X1',rec:{...w.rec,dnote:'ok'},base:w.sv}]);ok(get('X1').sp===ph&&get('X1').rcv[0].p==='0987654321'&&get('X1').dnote==='ok'&&!JSON.stringify(r.ok).includes('0987654321'),'tài xế gửi lại đơn đã che: không ghi đè số thật, trả lời vẫn che',r.ok);
  // Khoá sổ
  const so=(tk,b={})=>A('so',{toks:{a:tk},...b});ok(so(a,{op:'khoa',m:'2026-11'})[1].err==='chua','tháng chưa hết: chưa khoá được');t=Date.parse('2026-12-03T03:00:00Z');
  ok(so(k,{op:'khoa',m:'2026-11'})[0]===403&&A('so',{toks:{c}})[0]===401&&so(a,{op:'khoa',m:'__proto__'})[0]===400,'chỉ chủ khoá sổ; từ chối tháng lạ');
  let q=so(a,{op:'khoa',m:'2026-11'})[1].lock['2026-11'];ok(q.n===1&&q.rev===100000&&q.by==='chu'&&n('Khoá sổ tháng')===1,'khoá sổ: lưu số đơn, doanh thu, ghi nhật ký',q);
  const up=(tk,id,g,o={})=>{const z=get(id),{_sv,...rec}=z;return sync(tk,[{tbl:'orders',key:id,rec:g===null?null:{...rec,...g},base:_sv}])};
  q=up({a},'X1',{total:1});ok(q.lk&&q.rejected.length===1&&get('X1').total===100000&&n('Không cho sửa đơn trong tháng đã khoá sổ')===1,'sửa tiền đơn đã khoá: từ chối kể cả chủ');ok(up({a},'X1',null).lk&&get('X1'),'xoá đơn đã khoá: từ chối');
  ok(up({a},'X1',{cancel:{t}}).lk&&up({c},'X1',{total:5}).lk&&get('X1').total===100000,'đổi trạng thái, khách sửa tiền: từ chối');q=up({c},'X1',{rate:{star:5,tip:10000}});ok(!q.lk&&get('X1').rate.star===5,'vẫn đánh giá được');
  ok(sync({a},[f('X9',{t:t-6*D,ts:[0,0,0,0,t-6*D]})]).lk&&!get('X9'),'quản trị không thêm được đơn vào tháng đã khoá');
  q=up({d},'X2',{s:4,ts:[1,1,1,1,Date.parse('2026-11-30T03:00:00Z')]});ok(!q.lk&&get('X2').s===4,'tài xế giao xong lúc mất mạng, gửi lên muộn: vẫn nhận');q=so(k)[1].lock['2026-11'];ok(q.n===1&&q.now.n===2,'thẻ sổ tháng thấy số bị lệch',q);
  ok(so(a,{op:'mo',m:'2026-11',why:''})[1].err==='why'&&!so(a,{op:'mo',m:'2026-11',why:'nhập sai'})[1].lock['2026-11']&&!up({a},'X1',{total:90000}).lk&&n('Mở lại sổ tháng')===1,'mở lại phải ghi lý do, mở xong sửa được');
  ok(so(a,{op:'mt',m:'2026-12',v:5e8})[1].mt['2026-12']===5e8&&so(k,{op:'mt',m:'2026-12',v:1})[0]===403,'mục tiêu tháng: chỉ chủ đặt');
  q=so(k,{op:'ca',x:' <b>Gọi lại khách</b> ',s:'1 đơn chờ'})[1].ca[0];ok(q.u==='kt'&&q.x==='bGọi lại khách/b'&&so(a,{op:'nhan',id:q.id})[1].ca[0].r.u==='chu'&&so(k,{op:'ca'})[0]===400&&so(k,{op:'la'})[0]===400,'giao ca, nhận ca có tên người; từ chối nội dung trống',q);S.db.close()}
// 26. Ghi chú địa chỉ khó tìm, báo đường
function quanKhach(){console.log('29. Nhãn khách, gửi thông báo nhóm, gộp khách trùng');let t=1.8e12;const S=makeServer({otp:'show',now:()=>t,push:false}),A=(p,b)=>S.api('POST','/api/'+p,b,'1.1.1.2');S.admSet('chu','matkhau123','chu');S.admSet('nv','matkhau123','kt');const L0=(u)=>A('login',{role:'a',u,pw:'matkhau123'})[1].tok,a=L0('chu'),n=L0('nv'),cu=ph=>A('login',{ph,role:'c',code:A('otp',{ph,role:'c'})[1].demo})[1].tok,put=(tbl,key,rec)=>A('sync',{toks:{a},changes:[{tbl,key,rec,base:0}],since:0}),
  rec=(tb,k)=>JSON.parse(S.db.prepare('SELECT rec FROM rec WHERE tbl=? AND key=?').get(tb,k).rec),P1='0909000001',P2='0909000002',P3='0909000003',D=864e5,U=(ph,x)=>put('users',ph,{ph,n:'Hoa',t:t-90*D,pays:{wallet:50000,tx:[]},inbox:[],...x});U(P1,{});U(P2,{saved:[{n:'Nhà',a:'X'}],recur:[{id:'r1',on:true}]});U(P3,{nt:{promo:0},t:t-D});put('orders','O1',{id:'O1',uid:P2,t:t-40*D,s:4,ts:[0,0,0,0,1],total:1});put('drivers','D1',{id:'D1',n:'M',ph:'0901000001',plate:'5',veh:'bike'});
  ok(A('qx',{})[0]===401&&A('qx',{toks:{c:cu(P1)}})[0]===401,'khách không xem được nhãn');let r=A('qx',{toks:{a:n},op:'tag',u:P1,tags:['Khách <b>VIP</b>','Khách VIP','']});ok(r[0]===200&&r[1].tags[S.xs.tam(P1)].length>0&&!r[1].tags[P1]&&!/[<>]/.test(r[1].tags[S.xs.tam(P1)].join('')),'nhân viên gắn nhãn, bỏ ký tự thẻ');
  ok(A('qx',{toks:{a:n},op:'gui',k:'all',ti:'Nghỉ Tết',x:'NVC nghỉ Tết'})[0]===403&&A('qx',{toks:{a:n},op:'gop',a:P1,b:P2})[0]===403,'nhân viên không gửi tin nhóm, không gộp khách');
  const g=(k,v,dry)=>A('qx',{toks:{a},op:'gui',k,v,ti:'Nghỉ Tết',x:'NVC nghỉ Tết',dry});ok(g('all','',1)[1].n===3&&g('idle','',1)[1].n===1&&g('new','',1)[1].n===1&&g('none','',1)[1].n===2&&g('tag',r[1].tags[S.xs.tam(P1)][0],1)[1].n===1&&!rec('users',P1).inbox.length,'đếm đúng từng nhóm, xem thử không gửi');
  g('idle');g('drv','bike');ok(rec('users',P2).inbox.length===1&&!rec('users',P1).inbox.length&&rec('drivers','D1').tin.ti==='Nghỉ Tết','gửi đúng nhóm, tài xế nhận tin');for(let i=0;i<3;i++)g('new');ok(g('new')[0]===429,'quá 5 lần một ngày: chặn');
  put('orders','O2',{id:'O2',uid:P2,t,s:1,total:1});ok(A('qx',{toks:{a},op:'gop',a:P1,b:P2})[1].err==='run','còn đơn đang chạy: không gộp');A('sync',{toks:{a},changes:[{tbl:'orders',key:'O2',rec:{...rec('orders','O2'),cancel:{t,by:'NVC'}},base:S.db.prepare("SELECT sv FROM rec WHERE key='O2'").get().sv}],since:0});const c2=cu(P2);
  r=A('qx',{toks:{a},op:'gop',a:P1,b:P2});const u1=rec('users',P1),u2=rec('users',P2);ok(r[0]===200&&u1.pays.wallet===100000&&u1.saved.length===1&&u1.recur.length===1&&!u2.recur.length&&u2.lock&&u2.mg===P1&&u2.pays.wallet===0&&rec('orders','O1').uid===P1,'gộp: đơn, ví, địa chỉ sang tài khoản giữ lại, tài khoản kia khoá');
  ok(A('msess',{toks:{c:c2},role:'c'})[0]===401&&A('qx',{toks:{a},op:'gop',a:P1,b:P2})[1].err==='none','tài khoản đã gộp bị đăng xuất, không gộp lần hai');ok(A('sync',{toks:{c:cu(P1)},changes:[],since:0})[1].changes.some(z=>z.key==='O1'),'khách thấy đơn cũ sau khi gộp')}
async function lanNay(){console.log('40. Khách không ra xe, không lấy được hàng, nhắc mở app, thử thông báo');let t=Date.parse('2026-12-10T03:00:00Z');const PU=[],S=makeServer({otp:'show',now:()=>t,push:false,thuMs:5,onPush:(w,d)=>PU.push({w,...d})}),A=(p,b)=>S.api('POST','/api/'+p,b,'1.1.1.9'),E=require('../server/nvc-en.js').en,M=6e4;S.admSet('chu','matkhau123','chu');
  const L=(ph,role)=>A('login',{ph,role,code:A('otp',{ph,role})[1].demo})[1].tok,a=A('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok,get=(tb,k)=>JSON.parse(S.db.prepare('SELECT rec FROM rec WHERE tbl=? AND key=?').get(tb,k).rec),sv=(tb,k)=>(S.db.prepare('SELECT sv FROM rec WHERE tbl=? AND key=?').get(tb,k)||{}).sv||0,w=(toks,k,r,tb='orders')=>A('sync',{toks,since:0,changes:[{tbl:tb,key:k,rec:r,base:sv(tb,k)}]})[1],UP='0909000071';
  w({a},'D1',{id:'D1',n:'Minh',ph:'0901000071',veh:'car',plate:'59',lock:false},'drivers');const d=L('0901000071','d'),c=L(UP,'c');w({a},UP,{ph:UP,n:'An',t,pays:{wallet:20000,tx:[{t,x:'Trả phí đơn W1',a:-80000}]},inbox:[]},'users');
  const od=(id,o)=>({id,uid:UP,kind:'ride',t,s:1,ts:[t,t],dId:'D1',drv:['Minh','59','0901000071','D1'],from:'A',to:'B',drops:['B'],rcv:[],otp:['1234'],vid:'car',veh:'Ô tô',total:80000,pay:'Ví NVC',km:5,manual:true,gp:[[10.7,106.7],[10.8,106.7]],gk:1,chat:[],...o}),huy=(id,o)=>w({d},id,{...get('orders',id),cancel:{t,by:'Khách',why:'bịa',ra:99},...o});
  w({a},'W1',od('W1'));huy('W1');ok(!get('orders','W1').cancel,'tài xế chưa bấm Đã đến: không đóng được chuyến');w({d},'W1',{...get('orders','W1'),arr:t});t+=9*M;huy('W1');ok(!get('orders','W1').cancel,'chờ 9 phút, chưa hết 10 phút miễn phí: không đóng được');
  A('gps',{toks:{d},id:'W1',p:[10.72,106.7]});PU.length=0;t+=3*M;huy('W1');const x=get('orders','W1').cancel;ok(x&&x.by==='Tài xế'&&x.ra===12&&/đã chờ 12 phút/.test(x.why),'chờ 12 phút: đóng được, máy chủ tự ghi lý do và số phút',x);
  ok(get('users',UP).pays.wallet===100000,'tiền ví đã trừ được hoàn đủ',get('users',UP).pays);const k=PU.find(z=>z.w==='c:'+UP&&/đã chờ bạn 12 phút/.test(z.title));ok(k&&/không thu tiền/.test(k.body)&&E(k).title==='Your driver waited 12 minutes'&&/^Trip W1 was closed/.test(E(k).body),'khách được báo, có tiếng Anh',PU);
  huy('W1',{cancel:null});ok(get('orders','W1').cancel,'đã đóng thì tài xế không mở lại được');w({a},'W2',od('W2',{kind:'',arr:t-30*M,pay:'Tiền mặt'}));PU.length=0;huy('W2',{pkKeep:9e5});{const z=get('orders','W2'),k=PU.find(q=>q.w==='c:'+UP&&/không lấy được hàng/.test(q.body));ok(z.cancel&&z.cancel.why==='Không lấy được hàng, tài xế đã chờ 30 phút'&&z.pkKeep===undefined,'đơn giao hàng: đóng được, tài xế không tự ghi được tiền bù',z);ok(k&&/^Order W2 was closed because the driver could not/.test(E(k).body),'người gửi được báo, có tiếng Anh',PU)}
  // Đơn hẹn giờ, phí chọn riêng, đếm lần để tài xế chờ
  w({a},'H1',od('H1',{at:t+60*M,arr:t-30*M}));huy('H1');ok(!get('orders','H1').cancel,'đơn hẹn giờ: tới sớm thì chưa tính giờ chờ');t+=71*M;huy('H1');ok(get('orders','H1').cancel.ra===11,'quá giờ hẹn 11 phút: đóng được',get('orders','H1').cancel);
  const pk=(id,o)=>{w({a},id,od(id,{want:'D1',wantN:'Minh',pickFee:500000,total:580000,arr:t-20*M,pay:'Chuyển khoản',...o}));PU.length=0;huy(id,{pkKeep:5e5});return get('orders',id)};ok(pk('P1',{paid:true}).pkKeep===250000,'phí chọn riêng đã chuyển khoản: giữ một nửa bù tài xế, máy chủ tự tính');{const k=PU.find(z=>z.w==='c:'+UP);ok(k&&/NVC giữ 250\.000 đ phí chọn/.test(k.body)&&/keeps 250/.test(E(k).body),'khách được báo số tiền giữ lại',PU)}
  ok(pk('P2',{}).pkKeep===undefined&&pk('P3',{pay:'Tiền mặt'}).pkKeep===undefined&&pk('P4',{paid:true,pickRef:1}).pkKeep===undefined&&pk('P5',{paid:true,want:'D9'}).pkKeep===undefined,'NVC chưa nhận tiền, đã hoàn phí hoặc không đúng tài xế được chọn: không giữ');
  {const u=get('users',UP);ok(u.pre&&u.pre.t&&u.inbox.some(z=>/huỷ hoặc để tài xế chờ 3 đơn/.test(z.b)&&/cancelled or missed 3 orders/.test(E({title:z.ti,body:z.b}).body)),'để tài xế chờ 3 lần: phải chuyển khoản trước',u)}
  {const U2='0909000072';A('login',{ph:U2,role:'c',code:A('otp',{ph:U2,role:'c'})[1].demo});w({a},U2,{ph:U2,n:'Bi',t,pays:{wallet:0,tx:[]},inbox:[]},'users');for(let i=1;i<=3;i++){w({a},'X'+i,od('X'+i,{uid:U2,arr:t}));A('gps',{toks:{d},id:'X'+i,p:[10.75,106.7]});t+=12*M;PU.length=0;huy('X'+i)}ok(get('orders','X3').cancel.xa===5.6&&!get('users',U2).pre,'tài xế còn cách 5,6 km: ghi lại khoảng cách, không tính lỗi cho khách',get('orders','X3').cancel);ok(PU.some(z=>z.w==='a'&&/Khách không ra xe/.test(z.title)&&/cách điểm đón 5,6 km/.test(z.body)),'quản lý được báo khoảng cách',PU)}
  w({a},'W3',od('W3',{s:3,ts:[t,t,t,t],arr:t-30*M}));huy('W3');ok(!get('orders','W3').cancel,'khách đã lên xe: không đóng được');
  w({a},'W4',od('W4'));{const t0=t;t+=60*M;huy('W4',{arr:t0+M,cancel:{t:t0+14*M,ra:1}});ok(get('orders','W4').cancel.ra===13,'mất mạng gửi muộn: tính số phút tới lúc bấm',get('orders','W4').cancel)}
  // Nhắc mở app
  for(const id of ['W3'])w({a},id,{...get('orders',id),cancel:{t,by:'NVC',why:'x'}});const nh=()=>PU.filter(z=>z.w==='D1'&&/Mở app NVC/.test(z.title)),g=()=>A('gps',{toks:{d},id:'G1',p:[10.7,106.7]});w({a},'G1',od('G1'));g();PU.length=0;t+=2*M;S.atSweep();ok(!nh().length,'mất vị trí 2 phút: chưa nhắc');t+=2*M;S.atSweep();S.atSweep();ok(nh().length===1&&/ngừng gửi vị trí 4 phút/.test(nh()[0].body)&&/stopped sending/.test(E(nh()[0]).body),'quá 3 phút: nhắc tài xế một lần',nh());
  t+=8*M;S.atSweep();ok(nh().length===1,'cùng một lần mất: không nhắc lại');g();t+=4*M;S.atSweep();ok(nh().length===2,'có lại rồi mất nữa: nhắc tiếp');g();t+=11*M;S.atSweep();g();t+=11*M;S.atSweep();ok(nh().length===3,'tối đa 3 lần một đơn');w({a},'G1',{...get('orders','G1'),cancel:{t,by:'NVC',why:'x'}});
  w({a},'G2',od('G2',{arr:t}));t+=5*M;PU.length=0;S.atSweep();ok(!nh().length,'đang chờ khách ở điểm đón: không nhắc');
  // Thử thông báo
  ok(A('push',{role:'d',thu:1})[0]===401&&A('push',{toks:{d},role:'d',thu:1})[1].err==='none','chưa đăng nhập, chưa đăng ký máy: báo rõ');const sub={endpoint:'https://fcm.googleapis.com/fcm/send/abc',keys:{p256dh:'B'.repeat(87),auth:'a'.repeat(22)}},q=A('push',{toks:{d},role:'d',sub});PU.length=0;
  if(q[0]===200){const r=[];for(let i=0;i<6;i++)r.push(A('push',{toks:{d},role:'d',thu:1})[0]);ok(!PU.length,'chưa gửi ngay');await new Promise(z=>setTimeout(z,60));ok(r.join()==='200,200,200,200,200,429'&&PU.length===5&&PU[0].w==='D1'&&E(PU[0]).title==='🔔 NVC notifications are working','gửi tin thử, giới hạn 5 lần trong 10 phút',[r,PU.length])}else ok(false,'đăng ký máy thử',q);S.db.close()}
function giuOn(){console.log('41. Giữ tài xế online, báo lại đơn chưa ai nhận');let t=Date.parse('2026-12-10T03:00:00Z');const GO=[],BODY=[],PU=[],crypto=require('crypto'),ec=crypto.createECDH('prime256v1');ec.generateKeys();const S=makeServer({otp:'show',now:()=>t,onPush:(w,d)=>PU.push({w,...d}),pushFetch:async(u,o)=>{GO.push([u,o.headers.ttl]);BODY.push([u,o.body]);return {status:201}}}),A=(p,b)=>S.api('POST','/api/'+p,b,'1.1.1.9'),E=require('../server/nvc-en.js').en,M=6e4;S.admSet('chu','matkhau123','chu');
  const L=(ph,role)=>A('login',{ph,role,code:A('otp',{ph,role})[1].demo})[1].tok,a=A('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok,get=(tb,k)=>JSON.parse(S.db.prepare('SELECT rec FROM rec WHERE tbl=? AND key=?').get(tb,k).rec),sv=(tb,k)=>(S.db.prepare('SELECT sv FROM rec WHERE tbl=? AND key=?').get(tb,k)||{}).sv||0,w=(toks,k,r,tb='orders')=>A('sync',{toks,since:0,changes:[{tbl:tb,key:k,rec:r,base:sv(tb,k)}]})[1];
  const sub=n=>({endpoint:'https://fcm.googleapis.com/fcm/send/'+n,keys:{p256dh:ec.getPublicKey().toString('base64url'),auth:crypto.randomBytes(16).toString('base64url')}}),D={};for(const n of [1,2,3]){w({a},'D'+n,{id:'D'+n,n:'TX'+n,ph:'090100008'+n,veh:'car',plate:'59-'+n,lock:false,on:true},'drivers');D[n]=L('090100008'+n,'d')}for(const n of [1,2])ok(A('push',{toks:{d:D[n]},role:'d',sub:sub('m'+n),lang:n===2?'en':'vi'})[1].ok,'đăng ký máy '+n);
  ok(A('push',{op:'ds'})[0]===401&&A('push',{toks:{d:D[1]},op:'ds'})[0]===401&&A('push',{toks:{a},op:'ds'})[1].ds.sort().join()==='D1,D2','chỉ quản lý xem được tài xế nào có máy nhận thông báo');
  // Hỏi trước khi tắt nhận đơn
  const mo=n=>A('sync',{toks:{d:D[n]},since:0,changes:[]}),hoi=n=>PU.filter(z=>z.w==='D'+n&&z.tag==='con');for(const n of [1,2,3])mo(n);t+=125*M;let off=S.shiftSweep(t);
  ok(off.join()==='D3'&&!get('drivers','D3').on,'máy chưa đăng ký thông báo: không hỏi được, tắt như trước',off);ok(hoi(1).length===1&&hoi(1)[0].acts[0].action==='con'&&/^[0-9a-f]{32}$/.test(hoi(1)[0].k)&&E(hoi(1)[0]).title==='🟢 Still taking orders?'&&E(hoi(1)[0]).acts[0].title==='Still online'&&get('drivers','D1').on,'2 giờ không mở app: hỏi còn nhận đơn không, chưa tắt',hoi(1));ok(GO.some(z=>z[1]==='900'),'tin hỏi còn hiệu lực 15 phút khi máy mất mạng',GO);
  t+=5*M;ok(!S.shiftSweep(t).length&&hoi(1).length===1,'đang chờ trả lời: không hỏi lại, không tắt');ok(A('push',{con:'sai'})[0]===404&&A('push',{con:''})[0]===401,'mã sai: không nhận');const k=hoi(1)[0].k,r=A('push',{con:k});ok(r[0]===200&&/đang online/.test(r[1].title)&&A('push',{con:k})[0]===404,'bấm Còn nhận: online tiếp, mã chỉ dùng một lần',r);{const z=A('push',{con:hoi(2)[0].k});ok(/You are online/.test(z[1].title),'máy để tiếng Anh: trả lời tiếng Anh',z)}
  t+=60*M;ok(!S.shiftSweep(t).length&&hoi(1).length===1,'vừa trả lời: 2 giờ sau mới hỏi lại');t+=65*M;S.shiftSweep(t);ok(hoi(1).length===2&&hoi(2).length===2,'thêm 2 giờ nữa: hỏi lại');mo(2);t+=16*M;off=S.shiftSweep(t);ok(off.join()==='D1'&&!get('drivers','D1').on&&get('drivers','D2').on,'không trả lời 15 phút: tắt nhận đơn; người đã mở app thì vẫn online',off);ok(A('push',{con:hoi(1)[1].k})[0]===404,'tắt rồi mới bấm: báo hết hạn, máy sẽ mở app');
  // Báo lại đơn chưa ai nhận
  for(const n of [1,3])w({a},'D'+n,{...get('drivers','D'+n),on:true},'drivers');A('push',{toks:{d:D[3]},role:'d',sub:sub('m3')});const u=L('0909000081','c'),od=(id,o)=>({id,uid:'0909000081',kind:'ride',t,s:0,ts:[t],from:'A',to:'B',drops:['B'],rcv:[],otp:['1'],vid:'car',veh:'Ô tô',total:80000,pay:'Tiền mặt',km:5,manual:true,gp:[[10.7,106.7],[10.8,106.7]],gk:1,chat:[],...o});
  const c0=()=>GO.length;GO.length=0;w({c:u},'N1',od('N1'));ok(c0()===3,'đơn mới: báo cả 3 tài xế',GO);t+=7e3;ok(S.nhacDon(t)===0,'chưa tới 8 giây: chưa kêu lại');A('sync',{toks:{d:D[2]},since:0,changes:[],vis:1});w({d:D[3]},'D3',{...get('drivers','D3'),miss:[{id:'N1',t}]},'drivers');GO.length=0;t+=2e3;S.nhacDon(t);ok(GO.length===1&&/m1$/.test(GO[0][0])&&GO[0][1]==='30','sau 8 giây: kêu lại (tin sống 30 giây, máy mất mạng không bị dồn), trừ người đã mở app xem và người đã bấm Bỏ qua',GO);
  A('sync',{toks:{d:D[1]},since:0,changes:[]});for(let i=0;i<4;i++){t+=8e3;S.nhacDon(t)}ok(GO.length===5,'app chạy ngầm (đang chơi game, lướt web) không tính là đã xem: kêu 5 lần, cách 8 giây',GO.length);t+=1e4;S.nhacDon(t);ok(GO.length===5,'sau đó thưa lại, 30 giây một lần');for(let i=0;i<6;i++){t+=31e3;S.nhacDon(t)}ok(GO.length===8,'tối đa 8 lần',GO.length);
  GO.length=0;{const z=w({c:u},'N2',od('N2',{kind:''}));if(!z.ok.length)ok(false,'đặt N2',z)}w({a},'N2',{...get('orders','N2'),kind:'ride',s:2,ts:[t,t,t],dId:'D2',drv:['TX2','59-2','0901000082','D2']});const g0=GO.length;t+=31e3;S.nhacDon(t);ok(GO.length===g0,'đã có người nhận: dừng ngay');GO.length=0;w({c:u},'N3',od('N3',{kind:''}));t+=31e3;S.nhacDon(t);ok(!GO.slice(3).some(z=>/m2$/.test(z[0])),'tài xế đang chở khách: không báo lại');
  w({a},'N3',{...get('orders','N3'),cancel:{t,by:'NVC',why:'x'}});w({c:u},'N4',od('N4',{kind:'',want:'D1',wantT:t,wantMin:15}));GO.length=0;t+=31e3;S.nhacDon(t);ok(GO.length===1&&/m1$/.test(GO[0][0])&&E({title:'Có đơn mới',body:'Chưa ai nhận. A → B · 5 km'}).body==='Not taken yet. A → B · 5 km','đơn khách chọn riêng: chỉ báo lại đúng người đó; có tiếng Anh',GO);
  w({a},'N4',{...get('orders','N4'),cancel:{t,by:'NVC',why:'x'}});{const cr=crypto,h=(a,b,c,n)=>Buffer.from(cr.hkdfSync('sha256',b,a,c,n)),e2=cr.createECDH('prime256v1');e2.generateKeys();const au=cr.randomBytes(16);A('push',{toks:{d:D[1]},role:'d',sub:{endpoint:'https://fcm.googleapis.com/fcm/send/z1',keys:{p256dh:e2.getPublicKey().toString('base64url'),auth:au.toString('base64url')}}});BODY.length=0;w({c:u},'N5',od('N5',{kind:''}));const b=(BODY.find(z=>/z1$/.test(z[0]))||[])[1],as=b.subarray(21,21+b[20]),ikm=h(au,e2.computeSecret(as),Buffer.concat([Buffer.from('WebPush: info\0'),e2.getPublicKey(),as]),32),sa=b.subarray(0,16),ct=b.subarray(21+b[20]),dc=cr.createDecipheriv('aes-128-gcm',h(sa,ikm,Buffer.from('Content-Encoding: aes128gcm\0'),16),h(sa,ikm,Buffer.from('Content-Encoding: nonce\0'),12));dc.setAuthTag(ct.subarray(-16));const pt=Buffer.concat([dc.update(ct.subarray(0,-16)),dc.final()]),m=JSON.parse(pt.subarray(0,pt.lastIndexOf(2)).toString());
   ok(/^D1\|N5\|[0-9a-f]{32}$/.test(m.k),'đơn mới: nút Bỏ qua có mã riêng cho tài xế và đơn',m);ok(A('push',{con:m.k.replace('D1','D3')})[0]===404&&!(get('drivers','D3').miss||[]).some(z=>z.id==='N5'),'sửa mã sang tài xế khác: từ chối');
   ok(A('push',{con:m.k})[1].ok&&A('push',{con:m.k})[1].ok&&get('drivers','D1').miss.filter(z=>z.id==='N5').length===1,'bấm Bỏ qua trên thông báo: ghi một lần, không cần mở app');GO.length=0;t+=9e3;S.nhacDon(t);ok(GO.length>0&&!GO.some(z=>/(m1|z1)$/.test(z[0])),'đã bỏ qua: máy đó thôi kêu, máy khác vẫn kêu',GO)}S.db.close()}
function anToan(){console.log('32. An toàn: link theo dõi sống, vị trí xe, lệch đường, đứng yên, chuyến đêm, hồ sơ sự cố');let t=Date.parse('2026-12-10T03:00:00Z');const PU=[],S=makeServer({otp:'show',now:()=>t,push:false,onPush:(w,d)=>PU.push({w,...d})}),A=(p,b,ip)=>S.api('POST','/api/'+p,b,ip||'1.1.1.4');S.admSet('chu','matkhau123','chu');
  const L=(ph,role)=>A('login',{ph,role,code:A('otp',{ph,role})[1].demo})[1].tok,a=A('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok,sv=(tb,k)=>(S.db.prepare('SELECT sv FROM rec WHERE tbl=? AND key=?').get(tb,k)||{}).sv||0,put=(tb,k,r)=>A('sync',{toks:{a},since:0,changes:[{tbl:tb,key:k,rec:r,base:sv(tb,k)}]})[1];
  put('drivers','D1',{id:'D1',n:'Minh',ph:'0901000001',veh:'bike',plate:'59',lock:false});put('drivers','D2',{id:'D2',n:'Hùng',ph:'0901000002',veh:'bike',plate:'51',lock:false});const d=L('0901000001','d'),d2=L('0901000002','d'),c=L('0909000001','c'),x=L('0909000003','c'),TK='k'.repeat(14);
  const od={id:'R1',uid:'0909000001',kind:'ride',t,s:0,ts:[t],from:'A',to:'B',drops:['B'],rcv:[{n:'Lan',p:'0911111111'}],otp:['1234'],vid:'car',veh:'Ô tô',total:100000,pay:'Tiền mặt',km:10,gp:[[10.70,106.70],[10.80,106.70]],gk:1,tk:TK,chat:[{f:'c',x:'bí mật',t}]};put('orders','R1',od);
  let r=A('theo',{id:'R1',d:0,k:TK});ok(r[0]===200&&r[1].o.s===0&&!/1234|bí mật|0911111111|0909000001|100000/.test(JSON.stringify(r[1]))&&A('theo',{id:'R1',d:0,k:'x'.repeat(14)})[0]===404&&A('theo',{id:'R1',d:0})[0]===404,'link theo dõi: có trạng thái, không lộ mã, số điện thoại, tin nhắn; sai khoá thì không xem được',r);
  for(let i=0;i<45;i++)r=A('theo',{id:'R1',k:'dò'+i},'6.6.6.6');ok(r[0]===429&&A('theo',{id:'R1',k:TK},'6.6.6.6')[0]===200,'dò khoá nhiều lần thì phải chờ, người có link đúng vẫn xem được');const D=['Minh','59','0901000001','D1'];
  put('orders','M1',{...od,id:'M1',kind:'',drops:['Nhà A','Nhà B'],to:'Nhà B',rcv:[{n:'Lan'},{n:'Hoa'}],cod:777000,gp:[[10.7,106.7],[10.8,106.7],[10.9,106.7]]});r=JSON.stringify(A('theo',{id:'M1',d:1,k:TK})[1]);ok(/Nhà B/.test(r)&&/Hoa/.test(r)&&!/Nhà A|Lan|777000|10\.8/.test(r),'đơn nhiều điểm: người nhận chỉ thấy điểm của mình',r);
  const g=(p,o={})=>A('gps',{toks:{d},id:'R1',p,...o});ok(g([10.7,106.7])[0]===403,'chưa nhận đơn thì không gửi vị trí');put('orders','R1',{...od,s:1,dId:'D1',drv:D,ts:[t,t]});ok(g([10.7,106.7])[0]===200&&A('gps',{toks:{d:d2},id:'R1',p:[10.7,106.7]})[0]===403&&g([0,0])[0]===400&&g('x')[0]===400,'chỉ tài xế của đơn gửi được, vị trí ngoài Việt Nam bị bỏ');
  ok(g([10.7,106.7])[1].skip&&A('theo',{id:'R1',k:TK})[1].pos.p[0]===10.7&&A('at',{toks:{c},id:'R1'})[1].pos&&A('at',{toks:{c},id:'R1'})[1].ok===true&&A('at',{toks:{c:x},id:'R1'})[0]===404,'gửi quá dày thì bỏ; người có link và khách thấy vị trí, người khác thì không');{const E=require('../server/nvc-en.js').en,N=PU.filter(z=>/sắp tới điểm đón/.test(z.title));ok(N.length===1&&N[0].w==='c:0909000001'&&/Xe 59\. Mã lên xe: 1234/.test(N[0].body)&&E(N[0]).title==='Minh is almost at the pickup point'&&/Vehicle 59\. Boarding code: 1234$/.test(E(N[0]).body),'xe tới gần 500 m: báo khách, có biển số và mã, có tiếng Anh',N)}
  {const t0=t;t+=4*6e4;const z=A('theo',{id:'R1',k:TK})[1].pos,y=A('at',{toks:{c},id:'R1'})[1].pos;ok(z&&y&&z.t===t0&&y.t===t0,'mất vị trí 4 phút: vẫn trả chỗ cuối cùng kèm giờ',[z,y]);t=t0+61*6e4;ok(!A('theo',{id:'R1',k:TK})[1].pos&&!A('at',{toks:{c},id:'R1'})[1].pos,'quá 60 phút thì không hiện');t=t0+4*6e4}
  {const nr=()=>PU.filter(z=>/sắp tới/.test(z.title)).length,G=(id,p)=>{t+=3e4;return A('gps',{toks:{d},id,p})},mk=(id,o)=>put('orders',id,{...od,id,s:1,dId:'D1',drv:D,ts:[t,t],...o});PU.length=0;g([10.7,106.7]);t+=3e4;g([10.7,106.7]);ok(nr()===0,'đã báo rồi thì không báo lại');t+=11*6e4;
    mk('N1',{kind:''});mk('N2',{kind:''});G('N1',[10.71,106.7]);ok(nr()===0,'còn hơn 1 km: chưa báo');G('N1',[10.704,106.7]);G('N2',[10.704,106.7]);ok(nr()===1&&/điểm lấy hàng/.test(PU[0].title)&&/^Bạn chuẩn bị sẵn hàng\. Xe 59\.$/.test(PU[0].body),'hai đơn cùng khách, cùng tài xế: một tin',PU);t+=11*6e4;
    mk('N3',{arr:t});G('N3',[10.7,106.7]);mk('N4',{at:t+3*36e5});G('N4',[10.7,106.7]);ok(nr()===1,'đã bấm Đã đến, hoặc đơn hẹn còn 3 tiếng: không báo');t+=2.5*36e5;G('N4',[10.7,106.7]);ok(nr()===2,'gần tới giờ hẹn: báo');t+=11*6e4;
    mk('N5',{tow:1});G('N5',[10.7,106.7]);ok(nr()===3&&/Xe cứu hộ/.test(PU[2].body)&&/rescue/.test(require('../server/nvc-en.js').en(PU[2]).body),'cứu hộ: báo xe sắp tới',PU[2]);for(const i of [1,2,3,4,5])put('orders','N'+i,{...od,id:'N'+i,s:1,dId:'D1',drv:D,ts:[t,t],cancel:{t,by:'NVC'}})}
  // Đi lệch đường
  const T3=t;put('orders','R1',{...od,s:3,dId:'D1',drv:D,ts:[t,t,t,T3]});PU.length=0;const go=p=>{t+=3e4;return g(p)};go([10.71,106.71]);go([10.72,106.72]);go([10.73,106.72]);ok(!PU.length,'đi vòng gần đường thẳng: không báo');go([10.73,106.75]);go([10.73,106.76]);ok(!PU.length,'lệch 2 lần đo: chưa báo');go([10.73,106.77]);
  ok(PU.filter(z=>z.w==='c:0909000001'&&/lệch đường/.test(z.title)).length===1&&A('at',{toks:{c},id:'R1'})[1].al.length===1,'lệch 3 lần đo: hỏi thăm khách',PU);go([10.73,106.78]);ok(PU.length===1,'đang có cảnh báo thì không hỏi lại');ok(S.atSweep()===0,'chưa tới 3 phút: chưa báo quản trị');t+=3*6e4;ok(S.atSweep()===1&&S.atSweep()===0&&A('at',{toks:{a}})[1].al.length===1,'3 phút khách không trả lời: báo quản trị một lần');
  ok(A('at',{toks:{c},id:'R1',op:'on'})[1].ok&&!A('at',{toks:{a}})[1].al.length,'khách báo vẫn ổn: đóng cảnh báo');PU.length=0;for(let i=0;i<20;i++)go([10.79,106.70]);ok(!PU.length,'đứng yên chưa đủ 10 phút: chưa hỏi');go([10.79,106.7003]);go([10.79,106.70]);go([10.79,106.70]);ok(PU.length===1&&/đứng yên/.test(PU[0].title),'đứng yên hơn 10 phút: hỏi thăm khách',PU);
  // Đặt lịch đi về, xe chờ nhiều ngày: xe đậu lâu hoặc chở khách đi loanh quanh là bình thường
  {put('orders','R9',{...od,id:'R9',s:3,dId:'D1',drv:D,ts:[t,t,t,t],at:t,cho:{n:3,g:500000}});PU.length=0;const g9=p=>{t+=3e4;return A('gps',{toks:{d},id:'R9',p})};for(let i=0;i<25;i++)g9([10.75,106.70]);for(let i=0;i<5;i++)g9([10.75,106.78+i/500]);const z=A('theo',{id:'R9',d:0,k:TK})[1];ok(!PU.length&&z.o.cho.n===3&&!/500000/.test(JSON.stringify(z))&&z.pos,'chuyến có xe chờ nhiều ngày: không báo đứng yên, lệch đường; link theo dõi có số ngày, không lộ giá',PU)}
  // Hồ sơ
  ok(A('at',{toks:{a},op:'ghi',id:'R1',x:'Đã gọi khách'})[1].log.length===1&&A('at',{toks:{a},op:'hs',id:'R1'})[1].gps.length>20&&A('at',{toks:{c},op:'hs',id:'R1'})[1].gps===undefined&&A('at',{})[0]===401,'hồ sơ sự cố: chỉ quản trị xem đường đi và ghi chú');put('orders','R1',{...od,s:4,dId:'D1',drv:D,ts:[t,t,t,T3,t]});ok(!A('at',{toks:{a}})[1].al.length&&g([10.79,106.7])[0]===403,'chuyến xong: đóng cảnh báo, ngừng nhận vị trí');
  t+=8*DAYM;S.atSweep();ok(A('theo',{id:'R1',k:TK})[0]===410&&A('at',{toks:{a:A('login',{role:'a',u:'chu',pw:'matkhau123'},'8.8.8.7')[1].tok},op:'hs',id:'R1'})[1].gps.length>20,'sau 7 ngày link hết hạn; đơn có sự cố giữ đường đi');t+=90*DAYM;S.atSweep();const a2=A('login',{role:'a',u:'chu',pw:'matkhau123'},'8.8.8.8')[1].tok;ok(!A('at',{toks:{a:a2},op:'hs',id:'R1'})[1].gps.length,'quá 90 ngày: xoá vị trí');
  // Chuyến đêm
  t=Date.parse('2027-06-10T16:30:00Z');const a3=A('login',{role:'a',u:'chu',pw:'matkhau123'},'8.8.8.9')[1].tok,pu=(tb,k,r)=>A('sync',{toks:{a:a3},since:0,changes:[{tbl:tb,key:k,rec:r,base:sv(tb,k)}]});pu('users','0909000001',{ph:'0909000001',n:'An',autoN:true,trust:[{n:'Mẹ',ph:'0909000003'},{n:'Chị',ph:'0909000009'}]});S.db.prepare("SELECT 1").get();const x2=L('0909000003','c');A('push',{role:'c',toks:{c:x2},sub:{endpoint:'https://fcm.googleapis.com/fcm/send/x1',keys:{p256dh:PK,auth:AU}}});PU.length=0;
  const o2={...od,id:'R2',t,s:1,dId:'D1',drv:D,ts:[t,t]};pu('orders','R2',o2);ok(!PU.some(z=>/đang đi xe/.test(z.title)),'chưa lên xe: chưa gửi');pu('orders','R2',{...o2,s:2,ts:[t,t,t]});const z=PU.find(q=>/đang đi xe/.test(q.title));ok(z&&z.w==='c:0909000003'&&!PU.some(q=>q.w==='c:0909000009')&&PU.some(q=>q.w==='c:0909000001'&&/Chị/.test(q.body)),'chuyến đêm: gửi người thân có app, nhắc khách tự nhắn người còn lại',PU);
  if(z){const q=new URL('http://a/'+z.url).searchParams;ok(A('theo',{id:q.get('id'),d:0,k:q.get('k')})[0]===200,'link gửi người thân mở được')}PU.length=0;pu('orders','R2',{...o2,s:3,ts:[t,t,t,t]});ok(!PU.some(q=>/đang đi xe/.test(q.title)),'mỗi chuyến chỉ gửi một lần');S.db.close();const M=require('../server/nvc-at.js');ok(M.night(Date.parse('2026-12-10T21:59:00Z'))&&!M.night(Date.parse('2026-12-10T22:00:00Z'))&&M.night(Date.parse('2026-12-10T15:00:00Z')),'giờ đêm 22:00 tới 5:00 theo giờ Việt Nam')}
function cuaHang(){console.log('36. Cửa hàng: nhắc giờ lấy cố định, báo cáo tuần, gộp tin bàn giao cả lô');let t=Date.parse('2026-12-11T08:00:00Z');const N=[],S=makeServer({otp:'show',now:()=>t,push:false,onPush:(w,d)=>N.push([w,d.title,d.body,d.url])}),A=(p,b)=>S.api('POST','/api/'+p,b,'1.1.1.9'),X='0909000001';S.admSet('chu','matkhau123','chu');
  const c=A('login',{ph:X,role:'c',did:'m1',code:A('otp',{ph:X,role:'c'})[1].demo})[1].tok,sv=(tb,k)=>(S.db.prepare('SELECT sv FROM rec WHERE tbl=? AND key=?').get(tb,k)||{}).sv||0,put=(...L)=>A('sync',{toks:{c},since:0,changes:L.map(([tbl,key,rec])=>({tbl,key,rec,base:sv(tbl,key)}))});
  const u={ph:X,n:'An',pays:{wallet:0,tx:[]},kho:[{id:'KHOA1234',n:'Kho <b>1',a:'12 Lê Lợi',h:'16:30',cn0:1},{id:'KHOB1234',n:'Kho 2',a:'B',h:'99:99'}]},O=(id,x)=>[ 'orders',id,{id,uid:X,t,manual:true,s:0,ts:[t],from:'12 Lê Lợi',to:'B',drops:['B'],rcv:[{n:'L',p:'0911111111'}],otp:['1'],vid:'bike',km:5,total:60000,pay:'Tiền mặt',chat:[],...x}];put(['users',X,u]);
  ok(S.chSweep()===0&&!N.length,'15:00: chưa nhắc');put(O('VC1',{kid:'KHOA1234'}),O('VC2',{kid:'KHOB1234'}));t=Date.parse('2026-12-11T08:31:00Z');S.chSweep();S.chSweep();ok(N.length===1&&N[0][0]==='c:'+X&&N[0][1]==='16:30 tài xế tới lấy hàng ở Kho b1'&&/^Đã có 1 đơn/.test(N[0][2]),'trước giờ lấy 1 tiếng: nhắc một lần, đếm đúng đơn của kho',N);
  const E=require('../server/nvc-en.js').en({title:N[0][1],body:N[0][2]});ok(/^Pickup at 16:30/.test(E.title)&&/^1 orders/.test(E.body),'lời nhắc có tiếng Anh',E);N.length=0;
  t=Date.parse('2026-12-13T08:31:00Z');S.chSweep();ok(!N.length,'Chủ nhật kho nghỉ: không nhắc',N);t=Date.parse('2026-12-14T00:30:00Z');S.chSweep();ok(!N.length,'thứ 2 trước 8 giờ: chưa gửi báo cáo');t=Date.parse('2026-12-14T01:30:00Z');S.chSweep();ok(!N.length,'dưới 3 đơn: không gửi báo cáo tuần',N);
  t=Date.parse('2026-12-16T03:00:00Z');put(O('VC3',{s:4}),O('VC4',{s:4}),O('VC5',{s:4,nok:[{why:'x'}]}),O('VC6',{s:4,uid:'0909000002'}));t=Date.parse('2026-12-21T01:30:00Z');S.chSweep();S.chSweep();const W=N.filter(z=>/^Tuần trước/.test(z[1]));ok(W.length===1&&W[0][1]==='Tuần trước bạn gửi 3 đơn'&&/go=tuan/.test(W[0][3]),'sáng thứ 2: gửi báo cáo tuần đúng một lần',W);
  N.length=0;put(['users',X,{...u,nt:{shop:0}}]);t=Date.parse('2026-12-22T08:31:00Z');S.chSweep();ok(!N.length,'khách tắt tin cửa hàng: không gửi');
  const G=require('../server/nvc-ch.js')({S:{},P:x=>x,J:JSON.stringify,ntOk:()=>true,pushTo:(w,d)=>N.push([w,d.title])}),p=(id,bg)=>[{id,s:1,uid:X},{id,s:2,uid:X,dId:'D1',...(bg?{bg:{t:9}}:{})}],R=G.gop([p('VC1',1),p('VC2',1),p('VC3')]);ok(R.length===1&&R[0][1].id==='VC3'&&N.length===1&&N[0][1]==='Tài xế đã nhận 2 đơn của bạn','nhận cả lô: gộp thành một tin',N)}
function matViTri(){console.log('39. Tài xế đang chạy mà không gửi vị trí');let t=Date.parse('2026-12-10T03:00:00Z');const M=6e4,S=makeServer({otp:'show',now:()=>t,push:false}),A=(p,b)=>S.api('POST','/api/'+p,b,'1.1.1.9');S.admSet('chu','matkhau123','chu');const a=A('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok,sv=(tb,k)=>(S.db.prepare('SELECT sv FROM rec WHERE tbl=? AND key=?').get(tb,k)||{}).sv||0,put=(tb,k,r)=>A('sync',{toks:{a},since:0,changes:[{tbl:tb,key:k,rec:r,base:sv(tb,k)}]}),im=()=>A('at',{toks:{a}})[1].im,ids=()=>im().map(x=>x.id).sort().join();
  put('drivers','D1',{id:'D1',n:'Minh',ph:'0901000001',veh:'bike',plate:'59',lock:false});const d=A('login',{ph:'0901000001',role:'d',code:A('otp',{ph:'0901000001',role:'d'})[1].demo})[1].tok,D=['Minh','59','0901000001','D1'],o=(id,x)=>({id,uid:'0909000001',t,s:1,ts:[t,t],dId:'D1',drv:D,from:'A',to:'B',drops:['B'],rcv:[],vid:'bike',total:50000,pay:'Tiền mặt',gp:[[10.7,106.7],[10.8,106.7]],...x});
  put('orders','V1',o('V1'));put('orders','V2',o('V2',{at:t+20*60*M}));put('orders','V3',o('V3',{kind:'ride',s:3,ts:[t,t,t,t],cho:{n:2}}));put('orders','V4',o('V4',{s:0,ts:[t],dId:'',drv:null}));ok(ids()==='','mới nhận: chưa báo');
  t+=6*M;let r=im();ok(r.length===1&&r[0].id==='V1'&&r[0].t===0&&!r[0].p,'6 phút chưa gửi vị trí: báo; đơn hẹn ngày mai, xe đang chờ khách dài ngày, đơn chưa có tài xế: không báo',r);
  A('gps',{toks:{d},id:'V1',p:[10.71,106.7],ac:10});ok(ids()==='','gửi vị trí lại: hết báo');t+=4*M;ok(ids()==='','mới 4 phút: chưa báo');t+=2*M;r=im();ok(r.length===1&&r[0].t===t-6*M&&r[0].p[0]===10.71,'ngừng gửi quá 5 phút: báo lại, có giờ và chỗ cuối',r);
  put('orders','V5',o('V5',{ts:[t-9*M,t-9*M]}));ok(ids()==='V1,V5','đơn mới chạy cũng được theo dõi');put('orders','V1',o('V1',{s:4,ts:[t,t,t,t,t]}));put('orders','V5',o('V5',{cancel:{by:'Khách',t}}));ok(ids()==='','giao xong hoặc huỷ: hết báo');ok(A('at',{toks:{d}})[0]===401,'tài xế không xem được danh sách');S.db.close()}
function tinNhan(){console.log('38. Tin nhắn khách và tài xế: báo cả khi app đóng');const N=[],G=require('../server/nvc-ch.js')({S:{},P:x=>x,J:JSON.stringify,ntOk:()=>true,pushTo:(w,d)=>N.push([w,d])}),E=require('../server/nvc-en.js'),
  o={id:'VC1',uid:'0909000001',rn:'An',s:1,dId:'D1',drv:['Minh','59','09','D1'],chat:[]},m=(f,x)=>({f,x,t:1});
  G.tin({...o,chat:[m('c','Tôi ở cổng <b>B')]},o);ok(N.length===1&&N[0][0]==='D1'&&N[0][1].title==='💬 An nhắn bạn'&&N[0][1].body==='Tôi ở cổng bB'&&/go=chat:VC1$/.test(N[0][1].url),'khách nhắn: tài xế được báo, bấm mở đúng tin nhắn',N);N.length=0;
  G.tin({...o,chat:[m('d','Tôi đang đến')]},o);ok(N.length===1&&N[0][0]==='c:0909000001'&&N[0][1].title==='💬 Minh nhắn bạn'&&/o=VC1$/.test(N[0][1].url),'tài xế nhắn: khách được báo',N);const e=E.en(N[0][1]);ok(/Minh sent you a message/.test(e.title)&&e.body==='I am on my way','tin báo có tiếng Anh',e);N.length=0;
  G.tin({...o,chat:[m('c','📍 Vị trí của tôi: https://www.google.com/maps?q=10.77250,106.69800')]},o);ok(N[0][1].body==='📍 Đã gửi vị trí','gửi vị trí: thông báo không ghi toạ độ',N);N.length=0;G.tin({...o,chat:[{...m('c','📷 Ảnh'),img:'data:image/jpeg;base64,AAAA'}]},o);ok(N[0][1].body==='📷 Đã gửi ảnh'&&E.en(N[0][1]).body==='📷 Photo sent','gửi ảnh: thông báo chỉ ghi đã gửi ảnh',N);N.length=0;
  G.tin({...o,arr:1},o);G.tin({...o,s:4,chat:[m('c','x')]},o);G.tin({...o,dId:'D2',chat:[m('d','x')]},o);G.tin({...o,cancel:{},chat:[m('c','x')]},o);G.tin({...o,chat:[m('c','x')]},null);ok(!N.length,'không có tin mới, chuyến đã xong, đổi tài xế hoặc đã huỷ: không báo',N)}
function dieuPhoi(){console.log('35. Điều phối: báo tài xế khi được gán, chuyển đơn, chia khu');let t=Date.parse('2026-12-10T03:00:00Z');const N=[],S=makeServer({otp:'show',now:()=>t,push:false,onPush:(w,d)=>N.push([w,d.title,d.body])}),A=(p,b)=>S.api('POST','/api/'+p,b,'1.1.1.8');S.admSet('chu','matkhau123','chu');S.admSet('lan','matkhau123','dp');S.admSet('kt','matkhau123','kt');const ad=u=>A('login',{role:'a',u,pw:'matkhau123'})[1].tok,a=ad('chu'),l=ad('lan'),kt=ad('kt'),sv=k=>(S.db.prepare('SELECT sv FROM rec WHERE tbl=? AND key=?').get('orders',k)||{}).sv||0,put=(tok,k,r)=>A('sync',{toks:tok,since:0,changes:[{tbl:'orders',key:k,rec:r,base:sv(k)}]});
  const o={id:'VC1',uid:'0909000001',t,manual:true,s:0,ts:[t],from:'12 Lê Lợi',to:'B',drops:['B'],rcv:[],otp:['1'],vid:'bike',total:60000,pay:'Tiền mặt',chat:[]};put({a},'VC1',o);put({a},'VC1',{...o,s:1,dId:'D1',drv:['Minh','59','09','D1']});ok(N.length===1&&N[0][0]==='D1'&&/gán đơn VC1/.test(N[0][1])&&/Lê Lợi/.test(N[0][2]),'gán đơn: tài xế được báo',N);
  N.length=0;put({a},'VC1',{...o,s:2,dId:'D2',drv:['Tú','60','09','D2'],hand:{t,from:'D1',to:'D2',n:'Minh',place:'Ngã tư Hàng Xanh',m:-60000}});ok(N.some(x=>x[0]==='D2'&&/Hàng Xanh/.test(x[2]))&&N.some(x=>x[0]==='D1'&&/Đưa cho tài xế Tú 60\.000 đ/.test(x[2])),'chuyển đơn: tài xế mới biết chỗ gặp, tài xế cũ biết số tiền',N);const E=require('../server/nvc-en.js');ok(N.every(x=>E.tr(x[1])&&E.tr(x[2]))&&E.tr('Đơn VC1 đổi sang tài xế Tú')&&E.tr('Xe 60. Mở app NVC để xem chi tiết.')&&E.tr('Bạn đã huỷ nhiều đơn'),'thông báo có bản tiếng Anh',N.map(x=>[E.tr(x[1]),E.tr(x[2])]));N.length=0;put({a},'VC1',{...o,s:3,dId:'D2',drv:['Tú','60','09','D2']});ok(!N.length,'không đổi tài xế thì không báo');
  const k=(tok,b)=>A('khu',{toks:{a:tok},...b});ok(A('khu',{})[0]===401&&k(kt,{op:'dat',L:['Quận 1']})[0]===403&&k(l,{op:'dat',u:'chu',L:['Quận 1']})[0]===403,'chia khu: đúng vai mới sửa');ok(k(l,{op:'dat',L:['Quận 1','Quận 1','<b>Q3']})[1].K.lan.join()==='Quận 1,bQ3'&&k(a,{op:'dat',u:'lan',L:['Quận 7']})[1].K.lan.join()==='Quận 7'&&!k(a,{op:'dat',u:'lan',L:[]})[1].K.lan&&k(a,{op:'dat',u:'ai',L:['x']})[0]===404,'điều phối viên tự chọn khu, chủ sửa được cho người khác');S.db.close()}
function gianLan(){console.log('34. Chống gian lận: khoá trường, rủi ro thu hộ, một máy nhiều tài khoản, trả trước, nhân viên');let t=Date.parse('2026-12-10T03:00:00Z');const S=makeServer({otp:'show',now:()=>t,push:false}),A=(p,b)=>S.api('POST','/api/'+p,b,'1.1.1.7');S.admSet('chu','matkhau123','chu');S.admSet('cs','matkhau123','cs');S.admSet('kt','matkhau123','kt');
  const ad=u=>A('login',{role:'a',u,pw:'matkhau123'})[1].tok,L=(ph,role,did)=>A('login',{ph,role,did,code:A('otp',{ph,role})[1].demo})[1].tok,a=ad('chu'),cs=ad('cs'),kt=ad('kt'),X='0909000001',Y='0909000002',c=L(X,'c','may-1'),y=L(Y,'c','may-1'),sv=(tb,k)=>(S.db.prepare('SELECT sv FROM rec WHERE tbl=? AND key=?').get(tb,k)||{}).sv||0,rec=(tb,k)=>JSON.parse((S.db.prepare('SELECT rec FROM rec WHERE tbl=? AND key=?').get(tb,k)||{rec:'null'}).rec),put=(tok,...C)=>A('sync',{toks:tok,since:0,changes:C.map(([tbl,key,r])=>({tbl,key,rec:r,base:sv(tbl,key)}))})[1],gl=(tok=a,b)=>A('gl',{toks:{a:tok},...b})[1],F=()=>gl().L.map(z=>z.k+':'+z.id);
  put({c},['users',X,{ph:X,n:'An',pays:{wallet:0,tx:[]}}]);put({c:y},['users',Y,{ph:Y,n:'Bình',pays:{wallet:0,tx:[]}}]);put({a},['drivers','D1',{id:'D1',n:'Minh',ph:'0901000001',veh:'bike',lock:false}],['drivers','D2',{id:'D2',n:'Hùng',ph:X,veh:'bike',lock:false}],['drivers','D3',{id:'D3',n:'Tú',ph:'0901000003',veh:'bike',lock:false}]);const d=L('0901000001','d','may-9'),d2=L(X,'d','may-8'),d3=L('0901000003','d','may-1');
  const O=(id,o)=>({id,uid:X,t,manual:true,s:0,ts:[t],from:'A',to:'B',drops:['B'],rcv:[{n:'L',p:'0911111111'}],otp:['1'],vid:'bike',km:5,total:60000,pay:'Tiền mặt',chat:[],...o}),op=(tok)=>A('sync',{toks:tok,since:0,changes:[]})[1].changes.filter(z=>z.tbl==='orders'&&z.rec).map(z=>z.key);
  let r=put({c},['orders','VC1',O('VC1',{pay:'Chuyển khoản',paid:t,rk:{s:0}})]);ok(!rec('orders','VC1').paid&&!rec('orders','VC1').rk&&!r.ok[0].rec.paid,'khách tự ghi đã chuyển khoản: bị bỏ');put({c},['orders','VC1',{...rec('orders','VC1'),paid:t,s:4,dId:'D1',note:'gọi cửa'}]);let o=rec('orders','VC1');ok(!o.paid&&o.s===0&&!o.dId&&o.note==='gọi cửa','khách tự ghi đã giao, tự gán tài xế: bị bỏ, ghi chú vẫn lưu',o);
  put({d},['orders','VC1',{...o,s:1,dId:'D1',drv:['Minh','59','09','D1'],paid:t}]);ok(rec('orders','VC1').dId==='D1'&&!rec('orders','VC1').paid,'tài xế nhận đơn được, không tự ghi đã nhận tiền');ok(!F().length,'đơn thường: không có cảnh báo',F());
  // Thu hộ lớn
  r=put({c},['orders','VC2',O('VC2',{cod:5e6,rcv:[{n:'L',p:Y}]})]);o=rec('orders','VC2');ok(o.rk&&o.rk.s>=70&&F().includes('cod:VC2'),'thu hộ lớn, khách mới, người nhận cùng máy: rủi ro cao',o.rk);const cv=A('sync',{toks:{c},since:0,changes:[]})[1].changes.find(z=>z.key==='VC2').rec,dv=A('sync',{toks:{d},since:0,changes:[]})[1].changes.find(z=>z.key==='VC2').rec;ok(!cv.rk&&!(r.ok[0].rec||{}).rk&&dv.rk.s===o.rk.s,'khách không thấy điểm rủi ro, tài xế thấy');put({c},['orders','VC2',{...cv,note:'x'}]);ok(rec('orders','VC2').rk.s===o.rk.s,'khách sửa đơn: điểm rủi ro giữ nguyên');
  put({c},['orders','VC3',O('VC3',{cod:500000})]);ok(!rec('orders','VC3').rk,'thu hộ nhỏ: không chấm');
  // Mã, giá, quãng đường
  put({c},['orders','VC4',O('VC4',{promo:'VCMOI',disc:12000,total:48000})]);ok(!F().includes('ma:VC4')&&A('gl',{toks:{c:y}})[1].may.includes('VCMOI'),'mã đơn đầu: máy khác tài khoản biết đã dùng');put({c:y},['orders','VC5',O('VC5',{uid:Y,promo:'VCMOI',disc:12000,total:48000})]);ok(F().includes('ma:VC5'),'dùng lại mã đơn đầu trên cùng máy: có cảnh báo');
  put({c},['orders','VC6',O('VC6',{total:1000,gk:1,gp:[[10.77,106.7],[10.95,106.85]]})]);ok(F().includes('gia:VC6')&&F().includes('km:VC6'),'cước quá thấp, quãng đường khai ngắn: có cảnh báo',F());put({c},['orders','VC3',{...rec('orders','VC3'),total:10000}]);ok(F().includes('sua:VC3'),'khách sửa cước sau khi đặt: có cảnh báo');
  // Tự nhận đơn mình, chung máy
  put({d:d2},['orders','VC3',{...rec('orders','VC3'),s:1,dId:'D2'}]);put({d:d3},['orders','VC4',{...rec('orders','VC4'),s:1,dId:'D3'}]);ok(F().includes('tu:VC3')&&F().includes('tu:VC4'),'tài xế nhận đơn của chính mình, hoặc chung máy với khách: có cảnh báo');ok(gl(a,{op:'may'}).G.some(g=>g.c.length===2&&g.d[0].id==='D3'),'danh sách máy dùng nhiều tài khoản');
  // Vị trí nhảy
  const g=(id,tok,p)=>{t+=3e4;return A('gps',{toks:{d:tok},id,p})};g('VC1',d,[10.77,106.7]);g('VC1',d,[10.771,106.701]);g('VC1',d,[10.9,106.9]);ok(!F().includes('gps:VC1'),'nhảy một lần: chưa báo');g('VC1',d,[10.77,106.7]);ok(F().includes('gps:VC1'),'vị trí nhảy hai lần: có cảnh báo');
  // Huỷ sát giờ
  const cx=(id,dId)=>{put({c},['orders',id,O(id)]);if(dId)put({d},['orders',id,{...rec('orders',id),s:1,dId}]);r=put({c},['orders',id,{...rec('orders',id),cancel:{t,by:'Khách',why:'đổi ý'}}])};cx('VC11','D1');cx('VC12');cx('VC13');cx('VC14','D1');ok(!rec('users',X).pre,'huỷ khi chưa có tài xế: không tính');cx('VC15','D1');ok(rec('users',X).pre&&r.changes.some(z=>z.key===X&&z.rec.pre)&&F().some(z=>z.startsWith('huy:')),'huỷ 3 lần sau khi tài xế nhận: nhắc khách, báo quản lý');
  put({c},['users',X,{...rec('users',X),pre:{off:1}}]);ok(rec('users',X).pre.t,'khách không tự bỏ được');put({c},['orders','VC20',O('VC20')]);o=rec('orders','VC20');ok(!o.pre&&o.pay==='Tiền mặt'&&op({d}).includes('VC20'),'đơn mới: vẫn trả thẳng tài xế, không bắt trả trước',o);put({a},['orders','VC20',{...o,pay:'Chuyển khoản',pre:1}]);o=rec('orders','VC20');put({d},['orders','VC20',{...o,s:1,dId:'D1'}]);ok(!rec('orders','VC20').dId,'đơn trả trước kiểu cũ: tiền chưa về thì tài xế không nhận được');put({a},['orders','VC20',{...o,paid:t}]);ok(op({d}).includes('VC20'),'quản trị xác nhận tiền: tài xế thấy đơn');
  put({c},['orders','VC20',{...rec('orders','VC20'),cancel:{t,by:'Khách',why:'x'}}]);const vq=A('vi',{toks:{a}})[1].L;ok(vq.some(z=>z.k==='hoan'&&z.o==='VC20'&&z.a===60000),'huỷ đơn đã chuyển khoản: vào danh sách chờ hoàn');ok(gl(cs,{op:'bo',ph:X}).ok&&!rec('users',X).pre.t,'nhân viên bỏ nhắc');put({c},['orders','VC21',O('VC21')]);ok(!rec('orders','VC21').pre,'đặt lại bình thường');cx('VC22','D1');ok(!rec('users',X).pre.t,'bỏ rồi thì đếm lại từ đầu');
  // Nhân viên
  const W=(tok,n)=>put({a:tok},['users',Y,{...rec('users',Y),pays:{wallet:rec('users',Y).pays.wallet+n,tx:[{t,x:'Bồi thường',a:n},...rec('users',Y).pays.tx]}}]);W(cs,500000);ok(!F().some(z=>z.startsWith('nv:')),'nhân viên cộng ít: không báo');W(cs,1600000);ok(F().some(z=>z.startsWith('nv:cs'))&&!gl(cs).L.some(z=>z.k==='nv'),'cộng quá mức trong ngày: chủ thấy, nhân viên không thấy');W(a,9e6);const N=gl(a,{op:'nv'}).N;ok(N.find(z=>z.u==='cs').a===2100000&&N.find(z=>z.u==='chu').a===9e6&&F().filter(z=>z.startsWith('nv:')).length===1&&A('gl',{toks:{a:cs},op:'nv'})[0]===403,'báo cáo 30 ngày chỉ chủ xem',N.map(z=>[z.u,z.a]));
  ok(A('gl',{toks:{a:cs},op:'cfg',codTu:1e6})[0]===403&&A('gl',{toks:{a},op:'cfg',codTu:5})[0]===400&&gl(a,{op:'cfg',huyLan:0}).cfg.huyLan===0&&A('gl',{})[0]===401,'mức cảnh báo: chỉ chủ sửa, kiểm tra giá trị');const k0=gl().L[0].key;ok(gl(a,{op:'xong',key:k0,note:'ổn'}).ok&&!gl().L.some(z=>z.key===k0),'đã xem thì ẩn');S.db.close()}
function tienVi(){console.log('33. Ví do máy chủ giữ, nạp rút, thưởng giới thiệu, phiếu thu chi');let t=Date.parse('2026-12-10T03:00:00Z');const S=makeServer({otp:'show',now:()=>t,push:false}),A=(p,b,ip)=>S.api('POST','/api/'+p,b,ip||'1.1.1.6');S.admSet('chu','matkhau123','chu');S.admSet('cs','matkhau123','cs');S.admSet('kt','matkhau123','kt');
  const ad=u=>A('login',{role:'a',u,pw:'matkhau123'})[1].tok,L=(ph,role)=>A('login',{ph,role,code:A('otp',{ph,role})[1].demo})[1].tok,a=ad('chu'),cs=ad('cs'),kt=ad('kt'),X='0909000001',Y='0909000002',c=L(X,'c'),y=L(Y,'c'),sv=(tb,k)=>(S.db.prepare('SELECT sv FROM rec WHERE tbl=? AND key=?').get(tb,k)||{}).sv||0,rec=(tb,k)=>JSON.parse((S.db.prepare('SELECT rec FROM rec WHERE tbl=? AND key=?').get(tb,k)||{rec:'null'}).rec),ch=(tb,k,r)=>({tbl:tb,key:k,rec:r,base:sv(tb,k)}),put=(tok,...C)=>A('sync',{toks:tok,since:0,changes:C})[1],W=ph=>rec('users',ph).pays.wallet;
  put({c},ch('users',X,{ph:X,n:'An',ref:'AN1',pays:{wallet:5e6,tx:[{t:1,x:'Nạp',a:5e6}]},mem:{from:1,to:9e15},refEarn:9}));let u=rec('users',X);ok(u.pays.wallet===0&&!u.pays.tx.length&&!u.mem&&u.refEarn===undefined,'khách mới không tự có tiền trong ví, không tự có gói hội viên',u);
  let r=put({c},ch('users',X,{...u,n:'An A',pays:{wallet:1e6,tx:[{t:2,x:'Nạp tiền vào ví',a:1e6}]}}));ok(W(X)===0&&rec('users',X).n==='An A'&&r.ok[0].rec.pays.wallet===0,'tự nạp: bị bỏ, phần khác của hồ sơ vẫn lưu, máy khách nhận lại số dư đúng');
  put({a},ch('users',X,{...rec('users',X),pays:{wallet:150000,tx:[{t:3,x:'Bồi thường',a:150000}]}}));u=rec('users',X);put({c},ch('users',X,{...u,pays:{wallet:9e9,tx:[{t:4,x:'Gói hội viên NVC 30 ngày',a:-99000},...u.pays.tx]},mem:{from:t,to:t+300*864e5,auto:true}}));u=rec('users',X);ok(W(X)===51000&&u.mem.to<=t+30*864e5+6e4,'mua gói: trừ đúng tiền, gói chỉ dài 30 ngày',u);
  put({c},ch('users',X,{...u,pays:{wallet:0,tx:[{t:5,x:'Gói hội viên NVC 30 ngày',a:-99000},...u.pays.tx]},mem:{...u.mem,to:t+60*864e5}}));ok(W(X)===51000&&rec('users',X).mem.to===u.mem.to,'không đủ tiền: không trừ, không gia hạn');put({c},ch('users',X,{...rec('users',X),mem:{...u.mem,auto:false}}));ok(rec('users',X).mem.auto===false,'tắt tự gia hạn được');
  // Nạp, rút
  ok(A('vi',{})[0]===401&&A('vi',{toks:{c},op:'nap',a:200000})[1].err==='off'&&A('vi',{toks:{c},op:'rut',a:99999})[1].err==='bank'&&A('vi',{toks:{c},op:'rut',a:99999,bank:{ten:'VCB',no:'123456789',chu:'AN'}})[1].err==='bal','khách không nạp ví được; rút quá số dư, thiếu tài khoản: báo đúng lỗi');const n='NV900';S.db.prepare('INSERT OR REPLACE INTO kv(k,v) VALUES(?,?)').run('napl',JSON.stringify([{id:n,k:'nap',ph:X,n:'An',a:200000,t,st:'cho'}]));ok(A('vi',{toks:{c}})[1].L[0].st==='cho'&&W(X)===51000,'yêu cầu nạp gửi từ trước còn chờ: chưa cộng tiền');
  ok(A('vi',{toks:{a:cs}})[0]===403&&A('vi',{toks:{c:y},op:'huy',id:n})[0]===404&&(A('vi',{toks:{c},op:'duyet',id:n}),W(X)===51000&&A('vi',{toks:{c}})[1].L[0].st==='cho'),'nhân viên khác vai, khách khác và chính khách không duyệt được');r=A('vi',{toks:{a:kt},op:'duyet',id:n});ok(r[0]===200&&W(X)===251000&&/^PT2026-0001$/.test(r[1].no)&&A('vi',{toks:{a:kt},op:'duyet',id:n})[0]===404&&W(X)===251000,'kế toán duyệt: cộng một lần, có phiếu thu',r);
  r=A('vi',{toks:{c},op:'rut',a:100000,bank:{ten:'VCB',no:'0123 456 789',chu:'AN'}})[1];const m=r.L[0].id;ok(r.L[0].bank.no==='0123456789'&&A('vi',{toks:{a}})[1].L[0].bal===251000,'xin rút: quản trị thấy số dư');A('vi',{toks:{a},op:'tuchoi',id:m,why:'Sai tên'});ok(W(X)===251000&&A('vi',{toks:{c}})[1].L[0].why==='Sai tên','từ chối: tiền giữ nguyên, khách thấy lý do');r=A('vi',{toks:{c},op:'rut',a:251000,bank:{ten:'VCB',no:'0123456789',chu:'AN'}})[1];ok(A('vi',{toks:{a},op:'duyet',id:r.L[0].id})[1].no==='PC2026-0001'&&W(X)===0,'duyệt rút: trừ ví, có phiếu chi');
  // Số dư ảo từ bản cũ
  put({a},ch('users',X,{...rec('users',X),pays:{wallet:500000,tx:[{t:9,x:'Nạp tiền vào ví',a:400000},...rec('users',X).pays.tx]}}));const rt=q=>A('vi',{toks:{c},op:'rut',a:q,bank:{ten:'VCB',no:'0123456789',chu:'AN'}});ok(rt(200000)[1].err==='bal'&&A('vi',{toks:{a}})[1].ao[0].a===400000&&A('vi',{toks:{a:kt},op:'ao',id:X})[0]===403,'tiền khách tự bấm nạp ở bản cũ: không rút được, quản trị thấy danh sách');ok(A('vi',{toks:{a},op:'ao',id:X})[0]===200&&W(X)===100000&&!A('vi',{toks:{a}})[1].ao.length&&A('vi',{toks:{a},op:'ao',id:X})[0]===404,'chủ bỏ phần tiền ảo, giữ phần thật');put({a},ch('users',X,{...rec('users',X),pays:{...rec('users',X).pays,wallet:0}}));
  // Giới thiệu
  put({a},ch('drivers','D1',{id:'D1',n:'Minh',ph:'0901000001',veh:'bike',lock:false}));const d=L('0901000001','d');put({c:y},ch('users',Y,{ph:Y,n:'Bình',refBy:'AN1',pays:{wallet:0,tx:[]},refNo:'Không thấy người giới thiệu'}));const O=(id,o)=>({id,uid:Y,t,s:0,ts:[t],from:'A',to:'B',drops:['B'],rcv:[{n:'L',p:'0911111111'}],otp:['1'],vid:'bike',total:100000,pay:'Chuyển khoản',chat:[],...o});put({c:y},ch('orders','O1',O('O1')));
  put({d},ch('orders','O1',O('O1',{s:1,dId:'D1',hmOff:20000,hmWal:20000,total:80000})));const hq=()=>A('vi',{toks:{a}})[1].L.filter(z=>z.k==='hoan');ok(W(Y)===0&&hq().length===1&&hq()[0].a===20000&&A('vi',{toks:{c:y},op:'huy',id:hq()[0].id})[0]===404,'giảm cuốc thuận đường: chờ kế toán duyệt, chưa cộng ví');ok(A('vi',{toks:{a:kt},op:'duyet',id:hq()[0].id})[0]===200&&W(Y)===20000&&!hq().length,'duyệt hoàn: cộng ví đúng một lần');put({d},ch('orders','O1',O('O1',{s:3,dId:'D1',hmOff:20000,hmWal:20000,total:80000})));const g=S.api&&JSON.parse(require('fs').readFileSync(require('path').join(__dirname,'..','gia-cuoc.json'),'utf8')).gioiThieu.thuong;put({d},ch('orders','O1',O('O1',{s:4,dId:'D1',hmOff:20000,hmWal:20000,total:80000})));
  ok(W(X)===g&&rec('users',X).refEarn===g&&rec('users',Y).refPaid==='O1'&&!rec('users',Y).refNo&&W(Y)===20000,'đơn đầu tiên xong: người giới thiệu nhận thưởng một lần',[W(X),rec('users',Y)]);put({c:y},ch('orders','O2',O('O2')));put({d},ch('orders','O2',O('O2',{s:4,dId:'D1'})));ok(W(X)===g,'đơn thứ hai không thưởng thêm');
  // Cùng một lần đồng bộ: đơn huỷ làm ví đổi, máy khách phải nhận số dư mới
  put({c:y},ch('orders','O9',O('O9',{pay:'Ví NVC',total:9e6})));put({c:y},ch('orders','O9',O('O9',{pay:'Ví NVC',total:9e6,cancel:{t,by:'Khách',why:'x'}})));ok(W(Y)===20000,'đơn ví bịa số tiền rồi huỷ: không được hoàn đồng nào');
  put({c:y},ch('orders','O8',O('O8',{hmOff:9e8,hmWal:9e8,pickFee:9e8})));put({c:y},ch('orders','O8',O('O8',{s:4,hmOff:9e8,hmWal:9e8,pickFee:9e8,pickRef:t})));ok(W(Y)===20000&&W(X)===g&&hq().every(z=>z.a<=2e6),'khách tự ghi khoản hoàn: không vào ví, chỉ là yêu cầu chờ duyệt có trần');
  const Z='0909000003',cz=L(Z,'c');put({c:cz},ch('users',Z,{ph:Z,n:'Z',refBy:'AN1',pays:{wallet:0,tx:[]}}));put({c:cz},ch('orders','O7',O('O7',{uid:Z})));put({c:cz},ch('orders','O7',O('O7',{uid:Z,s:4,dId:'D1'})));ok(W(X)===g,'khách tự ghi đơn đã giao: không có thưởng giới thiệu');
  put({c:y},ch('orders','O3',O('O3',{pay:'Ví NVC',total:1})));put({c:y},ch('users',Y,{...rec('users',Y),pays:{wallet:0,tx:[{t,x:'Trả phí đơn O3',a:-15000},...rec('users',Y).pays.tx]}}));ok(W(Y)===5000,'trả đơn bằng ví: máy chủ trừ');r=put({c:y},ch('users',Y,{...rec('users',Y),n:'Bình B'}),ch('orders','O3',O('O3',{pay:'Ví NVC',total:1,cancel:{t,by:'Khách',why:'x'}})));ok(W(Y)===20000&&r.changes.some(z=>z.tbl==='users'&&z.key===Y&&z.rec.pays.wallet===20000&&z.rec.n==='Bình B'),'huỷ đơn trả bằng ví: hoàn đúng số máy chủ đã trừ, máy khách nhận ngay',[W(Y)]);
  // Phiếu
  const p=(tok,b)=>A('phieu',{toks:{a:tok},...b});ok(p(cs,{})[0]===403&&p(kt,{op:'them',k:'thu',a:-5,who:'An',why:'abc'})[0]===400,'phiếu: chỉ chủ và kế toán, số tiền phải dương');r=p(kt,{op:'them',k:'thu',a:500000,who:'Minh <b>',why:'Nộp tiền',ref:'ds:S1'});ok(r[1].p.no==='PT2026-0002'&&r[1].p.who==='Minh b'&&p(kt,{op:'them',k:'thu',a:1,who:'Minh',why:'Nộp tiền',ref:'ds:S1'})[0]===409,'số phiếu chạy liên tục, một khoản một phiếu',r);
  ok(p(kt,{op:'huy',no:'PT2026-0002',why:''})[0]===400&&p(kt,{op:'huy',no:'PT2026-0002',why:'Ghi nhầm'})[0]===200&&p(kt,{op:'them',k:'thu',a:1,who:'Minh',why:'Nộp tiền',ref:'ds:S1'})[1].p.no==='PT2026-0003'&&p(kt,{})[1].L.length===4,'huỷ phiếu: giữ số cũ, lập lại lấy số mới');S.db.close();const E=require('../server/nvc-en.js');ok(E.tr('Bạn nhận 20.000 đ thưởng giới thiệu')==='You received a 20,000 VND referral reward'&&!!E.tr('Đã nạp 200.000 đ vào ví')&&!!E.tr('Xe đi lệch đường. Bạn vẫn ổn chứ?'),'thông báo ví và an toàn có bản tiếng Anh')}
const DAYM=864e5,PK=(()=>{const e=require('crypto').createECDH('prime256v1');e.generateKeys();return e.getPublicKey('base64url')})(),AU=require('crypto').randomBytes(16).toString('base64url');
async function doanhNghiep(){console.log('31. Doanh nghiệp: ghi công nợ, hạn mức, API, webhook');let t=Date.parse('2026-12-10T03:00:00Z');const HK=[];let code=200;const S=makeServer({otp:'show',now:()=>t,push:false,hook:async(u,h,b)=>{HK.push({u,h,b});return code}}),A=(p,b,ip)=>S.api('POST','/api/'+p,b,ip||'1.1.1.3');S.admSet('chu','matkhau123','chu');
  const L=(ph,role)=>A('login',{ph,role,code:A('otp',{ph,role})[1].demo})[1].tok,a=A('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok,B='0909000001',N='0909000002',X='0909000003',b=L(B,'c'),n=L(N,'c'),x=L(X,'c'),sv=(tb,k)=>(S.db.prepare('SELECT sv FROM rec WHERE tbl=? AND key=?').get(tb,k)||{}).sv||0,rec=(tb,k)=>JSON.parse((S.db.prepare('SELECT rec FROM rec WHERE tbl=? AND key=?').get(tb,k)||{rec:'null'}).rec),
    put=(tok,tb,k,r)=>A('sync',{toks:tok,since:0,changes:[{tbl:tb,key:k,rec:r,base:sv(tb,k)}]})[1],see=(tok)=>A('sync',{toks:tok,since:0,changes:[]})[1].changes,DB='Công nợ doanh nghiệp',od=(id,uid,o={})=>({id,uid,t,s:0,from:'A',to:'B',drops:['B'],rcv:[{n:'L',p:'0911111111'}],otp:['1234'],vid:'bike',total:100000,pay:DB,biz:B,ts:[t],chat:[],...o});
  put({c:b},'users',B,{ph:B,n:'Sếp',lock:false,biz:{st:'ok',name:'Cty A',mst:'1',paid:{'2026-11':1},mem:[N]}});let u=rec('users',B);ok(u.biz.st==='pending'&&!u.biz.paid&&u.lock===undefined,'khách không tự duyệt doanh nghiệp, không tự ghi đã trả nợ');ok(put({c:n},'orders','O0',od('O0',N)).bz==='no','công ty chưa duyệt: không ghi nợ được');
  put({a},'users',B,{...u,biz:{...u.biz,st:'ok'}});put({c:n},'users',N,{ph:N,n:'Nam'});let st=see({c:n}).find(c=>c.tbl==='users'&&c.key===B);ok(st&&st.rec.biz.name==='Cty A'&&st.rec.biz.mem.length===1&&!st.rec.pays&&!st.rec.biz.mst&&!see({c:x}).some(c=>c.tbl==='users'&&c.key===B),'nhân viên thấy tên công ty, không thấy mã số thuế; người ngoài không thấy gì');
  put({c:b},'users',B,{...rec('users',B),biz:{...rec('users',B).biz,lim:{[N]:250000,[X]:5}}});ok(J1(rec('users',B).biz.lim)==='{"0909000002":250000}'&&rec('users',B).biz.st==='ok','chủ đặt hạn mức, chỉ nhận người trong công ty');function J1(z){return JSON.stringify(z)}
  ok(put({c:n},'orders','O1',od('O1',N)).ok.length===1&&put({c:n},'orders','O2',od('O2',N)).ok.length===1&&put({c:n},'orders','O3',od('O3',N)).bz==='lim'&&!rec('orders','O3'),'vượt hạn mức tháng: máy chủ từ chối');ok(put({c:x},'orders','O4',od('O4',X)).bz==='no','người ngoài không ghi nợ vào công ty được');ok(put({c:x},'orders','O5',od('O5',X,{pay:'Tiền mặt',biz:''})).ok.length===1&&put({c:x},'orders','O5',od('O5',X)).bz==='no','đơn đã đặt cũng không đổi sang công nợ công ty khác được');
  const bo=see({c:b}).find(c=>c.key==='O1');ok(bo&&bo.rec.total===100000&&!bo.rec.otp.length,'chủ thấy đơn công nợ của nhân viên, không thấy mã nhận hàng');put({c:b},'users',B,{...rec('users',B),biz:{...rec('users',B).biz,mem:[]}});st=see({c:n}).find(c=>c.tbl==='users'&&c.key===B);ok(st&&st.rec===null&&put({c:n},'orders','O6',od('O6',N)).bz==='no','xoá nhân viên: máy họ gỡ công ty, không ghi nợ tiếp được');
  put({a},'users',X,{...(rec('users',X)||{ph:X,n:'X'}),lock:true});put({c:x},'users',X,{...rec('users',X),lock:false});ok(rec('users',X).lock===true&&put({c:x},'orders','O7',od('O7',X,{pay:'Tiền mặt',biz:''})).bz==='lock','tài khoản bị khoá không tự mở khoá, không đặt đơn');
  // Khoá API
  ok(A('dn',{})[0]===401&&A('dn',{toks:{c:n},op:'key'})[0]===403,'chỉ chủ doanh nghiệp tạo khoá');const k=A('dn',{toks:{c:b},op:'key'})[1].key;ok(/^nvc_/.test(k)&&!A('dn',{toks:{c:b}})[1].key&&!S.db.prepare('SELECT v FROM kv').all().some(r=>String(r.v).includes(k)),'khoá chỉ hiện một lần, máy chủ không giữ khoá gốc');
  const q={key:k,ref:'DH1',vehicle:'bike',from:{address:'12 Hàng Bài',lat:21.0245,lng:105.853},to:{address:'5 Kim Mã',lat:21.031,lng:105.824},receiver:{name:'Lan <b>',phone:'0912 345 678'}},g=await A('v1/gia',q),r=await A('v1/don',q),o=rec('orders',r[1].id);
  ok(r[0]===201&&r[1].status==='searching'&&o.total===g[1].total&&o.total>0&&o.biz===B&&o.uid===B&&o.rcv[0].n==='Lan b'&&o.rcv[0].p==='0912345678'&&r[1].receiver_code===o.otp[0],'tạo đơn qua API, cước bằng lệnh xem giá',[r,g]);ok((await A('v1/don',q))[1].duplicate&&S.db.prepare("SELECT count(*) n FROM rec WHERE tbl='orders' AND rec LIKE '%\"ref\":\"DH1\"%'").get().n===1,'gửi lại cùng mã: không tạo đơn thứ hai');
  ok((await Promise.all([[{...q,key:'nvc_'+'a'.repeat(32)},401],[{...q,ref:'',receiver:{}},400],[{...q,ref:'',vehicle:'__proto__'},400],[{...q,ref:'',to:{address:'5 Kim Mã'}},400],[{...q,ref:'',cod:500000},403],[{...q,ref:'',cod:-5},400]].map(async([z,c])=>(await A('v1/don',z))[0]===c))).every(Boolean)&&A('v1/xem',{key:k,id:'O5'})[0]===404,'sai khoá, thiếu trường, thu hộ chưa đủ điều kiện, đơn người khác: từ chối đúng mã');
  // Webhook
  ok(['http://a.vn/x','https://127.0.0.1/','https://localhost/x','https://a.vn:8080/'].every(z=>A('dn',{toks:{c:b},op:'wh',url:z})[0]===400),'webhook: chỉ nhận https, tên miền công khai');const w=A('dn',{toks:{c:b},op:'wh',url:'https://shop.vn/nvc'})[1];ok(w.wh==='https://shop.vn/nvc'&&w.sec.length===48,'lưu địa chỉ, có mã bí mật');
  const id=r[1].id;put({a},'orders',id,{...rec('orders',id),dId:'D1',s:1,drv:['Minh','29A','0901000001','D1']});await S.dnFlush();await new Promise(z=>setTimeout(z,20));let h=HK.at(-1),z=JSON.parse(h.b);ok(HK.length===1&&z.order.status==='to_pickup'&&z.order.ref==='DH1'&&z.order.driver.name==='Minh'&&!h.b.includes('0901000001')&&h.h['x-nvc-signature']==='sha256='+require('crypto').createHmac('sha256',w.sec).update(h.b).digest('hex'),'đổi trạng thái: gửi webhook có chữ ký đúng, không lộ số tài xế');
  ok(A('v1/huy',{key:k,id})[0]===409,'có tài xế rồi thì không huỷ qua API');code=500;put({a},'orders',id,{...rec('orders',id),s:2});await S.dnFlush();await new Promise(z=>setTimeout(z,20));const c1=HK.length;await S.dnFlush();ok(c1===2&&HK.length===2,'lỗi 500: chưa gửi lại ngay');t+=61e3;code=200;await S.dnFlush();ok(HK.length===3&&JSON.parse(HK[2].b).event_id===JSON.parse(HK[1].b).event_id&&A('dn',{toks:{c:b}})[1].log[0].ok,'sau 1 phút gửi lại cùng mã tin, nhật ký ghi đã nhận');put({a},'orders',id,{...rec('orders',id),note:'x'});await S.dnFlush();ok(HK.length===3,'sửa ghi chú không gửi webhook');
  const r2=(await A('v1/don',{...q,ref:'DH2'}))[1];ok(A('v1/huy',{key:k,ref:'DH2'})[1].status==='cancelled'&&rec('orders',r2.id).cancel.by==='Khách','huỷ đơn chưa có tài xế');t=Date.parse('2027-01-11T03:00:00Z');ok((await A('v1/don',{...q,ref:'DH3'}))[0]===402,'quá ngày 10 chưa trả nợ tháng trước: dừng nhận đơn trả sau');A('dn',{toks:{c:b},op:'del'});ok((await A('v1/gia',q))[0]===401,'xoá khoá: dùng không được nữa');await S.BD.dong();S.db.close();
  const V=await listen({port:0,file:':memory:',push:false}),hx=await fetch(`http://127.0.0.1:${V.port}/api/v1/gia`,{method:'POST',headers:{authorization:'Bearer nvc_'+'b'.repeat(32)},body:'{}'}),hy=await fetch(`http://127.0.0.1:${V.port}/api/v1/gia`,{method:'POST',body:'null'});ok(hx.status===401&&hy.status===400,'gọi qua http: đọc khoá ở tiêu đề Authorization');await V.close();const M=require('../server/nvc-dn.js');ok(['127.0.0.1','10.1.2.3','169.254.169.254','::1','::ffff:7f00:1','fd00::1','x'].every(M.ipBad)&&!M.ipBad('8.8.8.8'),'chặn địa chỉ mạng nội bộ')}
function nhomXem(){console.log('37. Mở tính năng theo nhóm, nhật ký xem số khách');let t=Date.parse('2026-12-24T03:00:00Z');const PU=[],S=makeServer({otp:'show',now:()=>t,push:false,onPush:(w,d)=>PU.push([w,d.title])}),A=(p,b,ip)=>S.api('POST','/api/'+p,b,ip||'1.1.1.2');S.admSet('chu','matkhau123','chu');S.admSet('lan','matkhau456','cs');
  const a=A('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok,n=A('login',{role:'a',u:'lan',pw:'matkhau456'})[1].tok,kh=i=>{const ph='09'+String(30000000+i),k=A('otp',{ph,role:'c'},'7.7.'+(i>>8)+'.'+(i&255))[1].demo;return {ph,c:A('login',{ph,role:'c',code:k},'7.7.'+(i>>8)+'.'+(i&255))[1].tok}};
  const H=()=>S.api('GET','/api/health',null,'1.1.1.3')[1];ok(!H().gr,'chưa chia nhóm: app không phải hỏi thêm');ok(A('tat',{toks:{a:n},op:'nhom',k:'tow',pc:10})[0]===403&&A('tat',{toks:{a},op:'nhom',k:'reg',pc:10})[0]===400&&A('tat',{toks:{a},op:'nhom',k:'tow',pc:101})[0]===400,'chỉ chủ chia nhóm, chặn giá trị sai');
  const K=Array.from({length:60},(_,i)=>kh(i));A('tat',{toks:{a},op:'nhom',k:'tow',pc:25});const off=()=>K.map(k=>!!A('tat',{toks:{c:k.c}})[1].off.tow),o1=off(),d1=o1.filter(x=>!x).length;ok(H().gr.tow===-1&&!JSON.stringify(H()).includes('0930'),'health báo tính năng đang thử, không lộ số');ok(d1>=5&&d1<=27,'25%: khoảng một phần tư khách được dùng',d1);
  A('tat',{toks:{a},op:'nhom',k:'tow',pc:50});const o2=off();ok(o1.every((x,i)=>x||!o2[i])&&o2.filter(x=>!x).length>d1,'tăng lên 50%: chỉ thêm người, không ai bị mất');
  A('tat',{toks:{a},op:'nhom',k:'tow',pc:0});const r=A('tat',{toks:{a},op:'thu',ph:[K[3].ph,'abc',K[3].ph]})[1];ok(r.ph.length===1&&off().filter(x=>!x).length===1,'0%: chỉ số thử dùng được');
  const put=(k,id)=>A('sync',{toks:{c:k.c},since:0,changes:[{tbl:'orders',key:id,base:0,rec:{id,uid:k.ph,t,s:0,ts:[t],tow:1,from:'A',to:'B',drops:['B'],rcv:[],vid:'tow',total:900000,pay:'Tiền mặt'}}]})[1],p1=put(K[4],'TW1'),p2=put(K[3],'TW2');
  ok(p1.rejected.length===1&&p1.tat&&p1.tat.tow===-1&&!p2.tat&&!p2.rejected.length,'máy chủ từ chối đơn của người ngoài nhóm, nhận đơn của số thử',[p1.tat,p2.tat,p2.rejected]);
  A('tat',{toks:{a},op:'nhom',k:'tow',pc:100});ok(!H().gr&&off().every(x=>!x),'mở cho mọi khách');A('tat',{toks:{a},k:'tow',off:true});ok(off().every(Boolean),'tắt hẳn thì ai cũng bị tắt');
  // Nhật ký xem số
  ok(A('xso',{p:'0930000001'})[0]===401&&A('xso',{toks:{a:n},p:'12'})[0]===400&&A('xso',{toks:{a:n},op:'xem'})[0]===403,'xem số: cần đăng nhập quản trị, chỉ chủ xem bảng');
  for(let i=0;i<3;i++)A('xso',{toks:{a:n},p:'0930000001',w:'Đơn hàng<b>'});A('xso',{toks:{a},p:'0930000002'});const T=()=>A('xso',{toks:{a},op:'xem'})[1].L;ok(T()['2026-12-24'].lan===1&&!T()['2026-12-24'].chu,'một khách tính một lần mỗi ngày, chủ không tính');
  const lg=S.db.prepare("SELECT * FROM log WHERE what='Xem số khách'").all();ok(lg.length===1&&!JSON.stringify(lg).includes('0930000001')&&/0930\*\*\*001 · mục Đơn hàng/.test(JSON.stringify(lg)),'nhật ký có số đã che',lg);
  for(let i=10;i<120;i++)A('xso',{toks:{a:n},p:'09400'+String(10000+i)});ok(PU.filter(x=>x[0]==='chu'&&/Xem nhiều số khách/.test(x[1])).length===1,'quá 100 khách một ngày: báo chủ một lần');t+=864e5;A('xso',{toks:{a:n},p:'0930000001'});ok(T()['2026-12-25'].lan===1&&T()['2026-12-24'].lan===111,'sang ngày mới đếm lại');
  ok(A('acfg',{toks:{a:n}})[1].xs===true&&A('acfg',{toks:{a},set:{xso:false}})[0]===200&&A('acfg',{toks:{a:n}})[1].xs===false,'chủ tắt che số trên màn hình được');
  // Đếm tính năng, thời gian mở app
  for(const k of ['c.chia','d.quet','m.c.3'])ok(A('dem',{k})[0]===200,'đếm '+k);ok(['c.x<','m.c.9','x.abc','__proto__',{a:1}].every(k=>A('dem',{k})[0]===400),'khoá đếm lạ bị từ chối');
  // Khách chỉ nhận đúng dữ liệu của mình sau khi lọc trong SQL
  const z=A('sync',{toks:{c:K[3].c},since:0,changes:[]})[1].changes.filter(x=>x.tbl!=='promos'&&x.tbl!=='drivers');ok(z.some(x=>x.key==='TW2')&&z.every(x=>x.key==='TW2'||x.key===K[3].ph),'khách đăng nhập máy mới: chỉ nhận đơn và hồ sơ của mình',z.map(x=>x.key))}
function quenGio(){console.log('38. Quên đồ, đổi giờ hẹn, báo nghỉ, hoàn tiền giữ, tách khách gộp nhầm');let t=Date.parse('2026-12-24T03:00:00Z');const N=[],S=makeServer({otp:'show',now:()=>t,push:false,onPush:(w,d)=>N.push([w,d.title,d.body])}),A=(p,b)=>S.api('POST','/api/'+p,b,'1.1.1.9');S.admSet('chu','matkhau123','chu');S.admSet('kt','matkhau123','kt');
  const ad=u=>A('login',{role:'a',u,pw:'matkhau123'})[1].tok,L=(ph,role)=>A('login',{ph,role,code:A('otp',{ph,role})[1].demo})[1].tok,a=ad('chu'),kt=ad('kt'),X='0909000001',Y='0909000002',c=L(X,'c'),y=L(Y,'c'),sv=(tb,k)=>(S.db.prepare('SELECT sv FROM rec WHERE tbl=? AND key=?').get(tb,k)||{}).sv||0,rec=(tb,k)=>JSON.parse((S.db.prepare('SELECT rec FROM rec WHERE tbl=? AND key=?').get(tb,k)||{rec:'null'}).rec),put=(tok,...C)=>A('sync',{toks:tok,since:0,changes:C.map(([tbl,key,r])=>({tbl,key,rec:r,base:sv(tbl,key)}))})[1],up=(tok,k,f)=>{const o=rec('orders',k);f(o);put(tok,['orders',k,o]);return rec('orders',k)},ví=()=>rec('users',X).pays.wallet,tru=(x,v)=>{const u=rec('users',X);u.pays.tx=[{t:t+Math.floor(v),x,a:-v},...u.pays.tx];put({c},['users',X,u])};
  put({c},['users',X,{ph:X,n:'An',pays:{wallet:0,tx:[]}}]);put({c:y},['users',Y,{ph:Y,n:'An',saved:[{n:'Kho',a:'1 A'}],pays:{wallet:0,tx:[]}}]);{const u=rec('users',X);put({a},['users',X,{...u,pays:{wallet:500000,tx:[]}}])}put({a},['drivers','D1',{id:'D1',n:'Minh',ph:'0901000001',veh:'bike',lock:false,own:{loai:'giadinh'}}],['drivers','D2',{id:'D2',n:'Tú',ph:'0901000002',veh:'bike',lock:false}]);const d=L('0901000001','d'),d2=L('0901000002','d');
  const D={dId:'D1',drv:['Minh','59','0901000001','D1']},mk=(id,x)=>({id,uid:X,sn:'An',sp:X,t,manual:true,s:0,ts:[t],from:'A',to:'B',drops:['B'],rcv:[],otp:['1'],vid:'xm',total:100000,sub:100000,lines:[['Cước',100000]],pay:'Ví NVC',chat:[],...x});
  // Quên đồ
  put({a},['orders','R1',mk('R1',{...D,kind:'ride',s:4,ts:[t,t,t,t,t-36e5]})],['orders','R2',mk('R2',{...D,kind:'ride',s:4,t:t-9*864e5,ts:[t,t,t,t,t-8*864e5]})],['orders','R3',mk('R3',{...D,s:1,ts:[t,t]})]);N.length=0;const Q={t:1,x:'Ví <b>nâu</b>',p:'0909000001',st:'co'};
  ok(!up({c},'R2',o=>{o.quen=Q}).quen&&!up({c},'R3',o=>{o.quen=Q}).quen,'quên đồ: quá 7 ngày hoặc chưa xong thì không nhận');let o=up({c},'R1',o=>{o.quen=Q});ok(o.quen.st==='moi'&&o.quen.t===t&&!/[<>]/.test(o.quen.x),'khách báo: máy chủ đặt trạng thái và giờ, bỏ ký tự lạ',o.quen);ok(N.some(x=>x[0]==='D1'&&/báo quên đồ/.test(x[1])),'tài xế được báo',N);
  ok(up({c},'R1',o=>{o.quen.st='tra'}).quen.st==='moi'&&up({d:d2},'R1',o=>{o.quen.st='co'}).quen.st==='moi'&&up({d},'R1',o=>{o.quen.st='xong'}).quen.st==='moi','không ai sửa thay phần của người khác');N.length=0;
  ok(up({d},'R1',o=>{o.quen={...o.quen,st:'co',x:'khác'}}).quen.x==='Ví bnâu/b'&&rec('orders','R1').quen.st==='co'&&N.some(x=>x[0]==='c:'+X&&/đã tìm thấy/.test(x[1])),'tài xế tìm thấy: khách được báo, tên món giữ nguyên',[rec('orders','R1').quen,N]);ok(up({c},'R1',o=>{o.quen.st='xong'}).quen.st==='xong'&&up({c},'R1',o=>{delete o.quen}).quen.st==='xong','khách nhận lại; không xoá được dấu vết');
  // Đổi giờ hẹn
  const h=t+5*36e5;up({c},'R3',o=>{o.at=h});ok(!rec('orders','R3').at,'có tài xế rồi: khách không tự đổi giờ');N.length=0;tru('Trả phí đơn R3',100000);tru('Giữ tiền đổi giờ hẹn R3',20000);ok(ví()===380000,'ví đã trừ');o=up({c},'R3',o=>{o.hen={t,st:'wait',at:h,diff:20000,hold:20000}});ok(o.hen.st==='wait'&&N.some(x=>x[0]==='D1'&&/muốn đổi giờ/.test(x[1])),'xin đổi giờ: tài xế được báo',N);
  ok(up({c},'R3',o=>{o.hen.st='ok'}).hen.st==='wait','khách không tự đồng ý thay tài xế');ok(up({d},'R3',o=>{o.hen.st='no'}).hen.st==='no'&&ví()===400000&&N.some(x=>x[0]==='c:'+X&&/không đổi giờ được/.test(x[1])),'tài xế từ chối: trả lại đúng khoản đã giữ',ví());up({c},'R3',o=>{o.hen.fin=1});up({d},'R3',o=>{o.hen.st='ok'});ok(ví()===400000&&rec('orders','R3').hen.st==='no','không trả lại hai lần, không đổi ý sau khi trả lời');
  t+=1000;up({c},'R3',o=>{o.hen={t,st:'wait',at:h,diff:-30000,hold:0}});o=up({d},'R3',o=>{o.hen.st='ok';o.at=h;o.total=70000});ok(o.at===h&&o.total===70000,'tài xế đồng ý: đổi giờ');const vi=()=>A('vi',{toks:{a}})[1].L;ok(vi().length===1&&vi()[0].a===30000&&/đổi giờ hẹn/.test(vi()[0].ly)&&ví()===400000,'rẻ hơn: chờ kế toán duyệt hoàn',vi());
  up({c},'R3',o=>{o.cancel={t,by:'Khách',why:'x'}});ok(ví()===500000,'huỷ đơn: trả đủ số đã trừ',ví());ok(A('vi',{toks:{a:kt},op:'duyet',id:vi()[0].id})[1].err==='huy'&&ví()===500000,'đã hoàn đủ rồi thì không duyệt thêm');
  // Đổi điểm giao bị từ chối (lỗi cũ: tiền giữ không được trả lại)
  put({a},['orders','R4',mk('R4',{...D,s:1,ts:[t,t]})]);tru('Giữ tiền đổi điểm giao R4',15000);up({c},'R4',o=>{o.chg={t,st:'wait',to:'C',km:9,diff:15000,hold:15000}});ok(ví()===485000,'giữ tiền đổi điểm');up({d},'R4',o=>{o.chg.st='no'});ok(ví()===500000,'tài xế từ chối đổi điểm: tiền giữ về ví');up({c},'R4',o=>{o.chg={t:t+5,st:'x',to:'C',km:9,diff:9e5,hold:9e5}});ok(ví()===500000,'khoản giữ tự khai mà ví chưa trừ thì không trả',ví());
  const E=require('../server/nvc-en.js');ok(N.every(x=>x[0]==='chu'||E.tr(x[1])&&E.tr(x[2])),'thông báo có bản tiếng Anh',N.filter(x=>!E.tr(x[1])||!E.tr(x[2])));
  // Báo nghỉ
  const dr=(k,x)=>put({a},['drivers',k,{...rec('drivers',k),...x}]),on=k=>rec('drivers',k).on;dr('D1',{on:true,onLog:[[t-36e5]],leave:[{id:'n1',f:'2026-12-24',t:'2026-12-24',w:'x'}]});dr('D2',{on:true,fv:{day:'2026-12-24',inT:t-36e5},leave:[{id:'n2',f:'2026-12-24',t:'2026-12-24',w:'x'}]});
  N.length=0;S.nghi();ok(on('D1')===true,'đang có chuyến: chưa tắt');up({a},'R4',o=>{o.s=4});S.nghi();S.nghi();ok(on('D1')===false&&rec('drivers','D1').onLog[0][1]===t&&N.filter(x=>x[0]==='D1').length===1,'xong chuyến: tắt nhận đơn, báo một lần',N);ok(on('D2')===true&&N.filter(x=>x[0]==='D2'&&/báo nghỉ/.test(x[1])).length===1,'xe phải chụp ảnh kết thúc ca: chỉ nhắc');
  N.length=0;t+=864e5;S.nghi();S.nghi();ok(N.filter(x=>x[0]==='D1'&&/hết ngày nghỉ/.test(x[1])).length===1&&N.every(x=>E.tr(x[1])&&E.tr(x[2])),'hết ngày nghỉ: nhắc bật lại một lần',N);
  // Gộp rồi tách
  put({c:y},['orders','G1',{...mk('G1',{pay:'Tiền mặt'}),uid:Y}],['tickets','T1',{id:'T1',uid:Y,text:'x',t,st:'Mới'}]);put({a},['orders','G1',{...rec('orders','G1'),s:4,ts:[t,t,t,t,t]}]);{const u=rec('users',Y);put({a},['users',Y,{...u,pays:{wallet:40000,tx:[]}}])}A('qx',{toks:{a},op:'tag',u:Y,tags:['VIP']});const w0=ví(),q=(tok,b)=>A('qx',{toks:{a:tok},...b});
  const g=q(a,{op:'gop',a:X,b:Y});ok(g[0]===200&&ví()===w0+40000&&rec('orders','G1').uid===X&&g[1].mg.length===1&&!q(kt,{})[1].mg.length,'gộp: có trong danh sách tách lại, chỉ chủ thấy',g);ok(q(kt,{op:'tach',b:Y})[0]===403,'nhân viên không tách được');const e=q(a,{op:'tach',b:Y});ok(e[0]===200&&ví()===w0&&rec('users',Y).pays.wallet===40000&&!rec('users',Y).lock&&!rec('users',Y).mg&&rec('users',Y).saved.length===1&&!(rec('users',X).saved||[]).length&&rec('orders','G1').uid===Y&&rec('tickets','T1').uid===Y&&e[1].tags[Y].join()==='VIP'&&!e[1].mg.length,'tách: ví, địa chỉ, đơn, khiếu nại, nhãn về đúng chỗ',e);
  q(a,{op:'gop',a:X,b:Y});t+=8*864e5;ok(q(ad('chu'),{op:'tach',b:Y})[1].err==='old','quá 7 ngày: không tách')}
async function noiNgoai(){console.log('39. Tự nhận chuyển khoản, SMS (SpeedSMS), lọc đơn khi báo');let t=Date.parse('2026-12-24T03:00:00Z');const N=[],SM=[],PL=[],GO=[];const TOT={status:'success',code:'00',data:{tranId:1,totalSMS:1,totalPrice:500,invalidPhone:[]}};let tra=()=>TOT,ma=200;
  const S=makeServer({otp:'log',now:()=>t,site:'https://nvc68.com',onPush:(w,d)=>N.push([w,d.title,d.body]),pushLog:PL,pushFetch:async u=>{GO.push(u);return {status:201}},smsFetch:async(u,q)=>{SM.push([u,q]);return {status:ma,json:async()=>tra(u,q)}}}),A=(p,b)=>S.api('POST','/api/'+p,b,'1.1.1.9');for(const [u,r] of [['chu','chu'],['kt','kt'],['cs','cs']])S.admSet(u,'matkhau123',r);
  const ad=u=>A('login',{role:'a',u,pw:'matkhau123'})[1].tok,a=ad('chu'),kt=ad('kt'),cs=ad('cs'),X='0909000001',rec=(tb,k)=>JSON.parse((S.db.prepare('SELECT rec FROM rec WHERE tbl=? AND key=?').get(tb,k)||{rec:'null'}).rec),sv=(tb,k)=>(S.db.prepare('SELECT sv FROM rec WHERE tbl=? AND key=?').get(tb,k)||{}).sv||0,put=(tok,...C)=>A('sync',{toks:tok,since:0,changes:C.map(([tbl,key,r])=>({tbl,key,rec:r,base:sv(tbl,key)}))})[1],code=ph=>(A('otpdesk',{toks:{a}})[1].list.find(z=>z.ph===ph)||{}).code,ngh=()=>new Promise(r=>setTimeout(r,20));
  A('otp',{ph:X,role:'c'});const c=A('login',{ph:X,role:'c',code:code(X)})[1].tok;put({c},['users',X,{ph:X,n:'An',pays:{wallet:0,tx:[]}}]);const D=(id,ph,x)=>['drivers',id,{id,n:'Minh',ph,veh:'bike',lock:false,on:true,...x}];put({a},D('D1','0901000001'),D('D2','0901000002'));
  const mk=(id,x)=>({id,uid:X,sn:'An',sp:X,t,manual:true,s:0,ts:[t],from:'A',to:'B',drops:['B'],rcv:[{n:'Lan',p:'0912000001'}],otp:['4321'],vid:'bike',gp:[[10.77,106.7],[10.78,106.71]],total:100000,sub:100000,km:5,lines:[['Cước',100000]],pay:'Chuyển khoản',chat:[],...x});
  // Khoá và quyền
  ok(A('cka',{toks:{a:cs}})[0]===403&&A('cka',{toks:{a:kt},op:'key'})[0]===403&&A('cka',{toks:{a:kt}})[0]===200,'chủ và kế toán xem được, chỉ chủ tạo khoá');ok(A('ck',{key:'',id:1,transferType:'in',transferAmount:1})[0]===401,'chưa bật: không nhận');const K=A('cka',{toks:{a},op:'key'})[1].key;ok(/^nvcck_/.test(K)&&!JSON.stringify(A('cka',{toks:{a}})[1]).includes(K)&&!(S.db.prepare("SELECT v FROM kv WHERE k='ckc'").get().v).includes(K),'khoá hiện một lần, máy chủ chỉ giữ mã băm');ok(A('ck',{key:K+'x',id:1})[0]===401,'sai khoá: từ chối');
  let n=100;const sp=(x,am,m)=>A('ck',{key:K,id:++n,gateway:'VPBank',transactionDate:'2026-12-24 10:00:00',accountNumber:'61605789',content:x,transferType:'in',transferAmount:am,referenceCode:'FT'+n,...m}),xem=()=>A('cka',{toks:{a:kt}})[1];
  // Đơn chuyển khoản
  put({a},['orders','VC100001',mk('VC100001',{pre:1})],['orders','VC100002',mk('VC100002')],['orders','VC100003',mk('VC100003',{pay:'Tiền mặt'})]);N.length=0;let r=sp('CT DEN:VC100001 thanh toan FT2635',100000);ok(r[0]===200&&r[1].success===true&&rec('orders','VC100001').paid===t&&N.some(q=>q[0]==='c:'+X&&/đã nhận 100\.000/.test(q[1])&&/tìm tài xế/.test(q[2])),'đúng mã, đúng tiền: đơn ghi đã trả, khách được báo',N);
  const n0=n;n--;r=sp('VC100001',100000);ok(r[0]===200&&r[1].n===0&&!xem().n,'gửi lại cùng giao dịch: bỏ qua');n=n0;sp('VC100001',100000);sp('VC100002',90000);sp('VC100003',100000);sp('chuyen tien',50000);sp('VC100001 VC100002',200000);ok(!rec('orders','VC100002').paid&&!rec('orders','VC100003').paid&&xem().n===5&&N.filter(q=>q[0]==='adm').length===5,'trả hai lần, lệch tiền, sai cách trả, không có mã, nhiều mã: để người xem',xem().X.map(z=>z.x));
  sp('VC100002',100000,{transferType:'out'});ok(!rec('orders','VC100002').paid&&xem().n===5,'tiền ra: bỏ qua');A('cka',{toks:{a},op:'acc',acc:'61605789'});sp('VC100002',100000,{accountNumber:'999'});ok(!rec('orders','VC100002').paid,'tài khoản khác: bỏ qua');
  r=A('ck',{key:K,error:0,data:[{id:7,tid:'T7',description:'VC100002 GD 88',amount:100000,when:'2026-12-24',bank_sub_acc_id:'61605789'}]});ok(r[1].success&&rec('orders','VC100002').paid===t,'kiểu gửi của Casso cũng nhận được');
  const z=xem().X[0];ok(A('cka',{toks:{a:kt},op:'xong',id:z.id,note:''})[0]===400&&A('cka',{toks:{a:kt},op:'xong',id:z.id,note:'Đã hoàn lại'})[1].n===4,'kế toán ghi đã xử lý');
  put({c},['orders','VC100001',{...rec('orders','VC100001'),paid:0}]);ok(rec('orders','VC100001').paid===t,'khách không sửa được dấu đã trả');
  // Nạp ví
  const y={id:'NV900'};S.db.prepare('INSERT OR REPLACE INTO kv(k,v) VALUES(?,?)').run('napl',JSON.stringify([{id:y.id,k:'nap',ph:X,n:'An',a:200000,t,st:'cho'}]));sp(y.id+' nap vi',150000);ok(rec('users',X).pays.wallet===0,'nạp ví lệch tiền: chưa cộng');sp('NAP '+y.id.toLowerCase(),200000);const w=()=>rec('users',X).pays.wallet;ok(w()===200000&&A('vi',{toks:{a:kt},op:'duyet',id:y.id})[0]===404&&A('phieu',{toks:{a:kt}})[1].L.some(q=>q.ref==='vi:'+y.id&&q.a===200000),'nạp ví: cộng một lần, có phiếu thu, không duyệt lại được',[w(),A('phieu',{toks:{a:kt}})[1]]);sp(y.id,200000);ok(w()===200000,'chuyển lần hai cùng mã: không tự cộng');
  // Tài xế trả nợ
  N.length=0;put({a},['drivers','D1',{...rec('drivers','D1'),settle:[{id:'S1',t,a:300000,how:'Chuyển khoản',st:'Chờ xác nhận'}]}]);{const m=()=>N.filter(q=>q[0]==='adm'&&/Minh báo đã nộp 300\.000 đ/.test(q[1])).length,m1=m();put({a},['drivers','D1',{...rec('drivers','D1'),area:'x'}]);ok(m1===1&&m()===1,'tài xế báo đã nộp: báo quản trị một lần để xác nhận sớm',N)}sp('TX D1 0901000001',250000);ok(rec('drivers','D1').settle[0].st==='Chờ xác nhận'&&rec('drivers','D1').settle.length===1,'tài xế báo khác số tiền: để người xem');sp('TX D1 0901000001 tra no',300000);ok(rec('drivers','D1').settle[0].st==='Đã xác nhận'&&!rec('drivers','D1').settle[0].ck,'đúng số: xác nhận khoản tài xế đã báo');sp('TXD20901000002',80000);ok(rec('drivers','D2').settle.length===1&&rec('drivers','D2').settle[0].a===80000,'tài xế chưa báo: ghi nhận luôn');
  // Một lần chuyển chỉ trừ nợ một lần, dù ngân hàng, tài xế, quản lý ghi theo thứ tự nào
  {const td={d:A('login',{ph:'0901000002',role:'d',code:(A('otp',{ph:'0901000002',role:'d'}),code('0901000002'))})[1].tok},L=()=>rec('drivers','D2').settle,bao=(id,am,x)=>put(td,['drivers','D2',{...rec('drivers','D2'),settle:[...L(),{id,t,a:am,how:'Chuyển khoản',st:'Chờ xác nhận',...x}]}]),da=()=>L().filter(z=>z.st==='Đã xác nhận').reduce((q,z)=>q+z.a,0);
   N.length=0;t+=6e4;const q=bao('B1',80000);ok(L().length===1&&L()[0].rp==='B1'&&q.ok[0].rec&&q.ok[0].rec.settle.length===1&&!N.some(z=>z[0]==='adm'),'tiền về trước, tài xế báo sau: gộp, không có khoản chờ thứ hai, không báo quản lý',[L(),q]);
   bao('B1',80000);ok(L().length===1&&da()===80000,'máy tài xế gửi lại lần báo cũ: vẫn một khoản',L());
   bao('B2',80000);ok(L().length===2&&L()[1].st==='Chờ xác nhận','báo thêm lần nữa: là lần chuyển khác, chờ xác nhận');sp('TXD20901000002',80000);ok(L().length===2&&da()===160000&&L()[1].rp==='B2','tiền lần hai về: xác nhận đúng khoản đó',L());
   bao('B3',70000,{bk:'gia',rp:'gia'});ok(!L()[2].bk&&!L()[2].rp&&L()[2].st==='Chờ xác nhận','tài xế không tự đặt được dấu ngân hàng');
   put({a},['drivers','D2',{...rec('drivers','D2'),settle:L().map(z=>z.id==='B3'?{...z,st:'Đã xác nhận',done:t}:z)}]);const x0=xem().n;sp('TXD20901000002',70000);ok(da()===230000&&xem().n===x0+1&&/Đã có người ghi nhận 70\.000/.test(xem().X[0].x),'quản lý xác nhận tay trước, ngân hàng báo sau: không trừ thêm, để người xem',[da(),xem().X[0]]);
   sp('TXD20901000002',70000);ok(da()===300000,'lần chuyển sau cùng số tiền: ghi nhận bình thường',L());
   t+=3*864e5;bao('B4',70000);ok(L().at(-1).id==='B4'&&L().at(-1).st==='Chờ xác nhận','khoản ngân hàng ghi đã quá 2 ngày: không gộp nhầm');t-=3*864e5}

  const E=require('../server/nvc-en.js');ok(N.every(q=>q[0]==='adm'||E.tr(q[1])&&E.tr(q[2])),'thông báo có bản tiếng Anh',N.filter(q=>q[0]!=='adm'&&!(E.tr(q[1])&&E.tr(q[2]))));A('cka',{toks:{a},op:'tat'});ok(sp('VC100003',1)[0]===401,'tắt: khoá cũ hết dùng');
  // SMS qua SpeedSMS
  const sa=b=>A('smsc',{toks:{a},...b});ok((await A('smsc',{toks:{a:kt}}))[0]===403&&(await sa({}))[1].on===false,'chỉ chủ; mặc định tắt');const cf={op:'luu',k:'verify',key:'BIMAT99KEY12345',max:'300',otp:1,rcv:1,on:1};ok((await sa({...cf,key:''}))[1].err==='thieu'&&(await sa({...cf,k:'ten'}))[1].err==='thieu'&&(await sa({...cf,k:'esms'}))[1].err==='k'&&(await sa({...cf,k:'constructor'}))[1].err==='k'&&(await sa({...cf,m1:'khong co ma'}))[1].err==='mau'&&(await sa({...cf,max:'5'}))[1].err==='max','thiếu khoá, mẫu sai, mức sai: báo lỗi');r=await sa(cf);ok(r[1].on&&!JSON.stringify(r[1]).includes('BIMAT99')&&r[1].key==='…2345','lưu xong không trả khoá về trình duyệt',r[1]);await sa({...cf,key:'…2345'});
  t+=6e4;r=A('otp',{ph:'0909000009',role:'c'});await ngh();const q1=SM.length&&JSON.parse(SM[0][1].body);ok(r[1].sms===1&&!r[1].demo&&SM.length===1&&SM[0][0]==='https://api.speedsms.vn/index.php/sms/send'&&SM[0][1].headers.authorization==='Basic '+Buffer.from('BIMAT99KEY12345:x').toString('base64')&&q1.to.join()==='84909000009'&&/\d{6}/.test(q1.content)&&q1.sms_type===4&&q1.type===4&&q1.sender==='Verify'&&!code('0909000009'),'mã gửi qua SMS, nhân viên không phải đọc',q1);ok(A('login',{ph:'0909000009',role:'c',code:/\d{6}/.exec(q1.content)[0]})[0]===200,'đăng nhập bằng mã trong tin');
  A('otp',{ph:'0909000008',role:'c'});await ngh();t+=6e4;A('otp',{ph:'0909000008',role:'c'});await ngh();ok(!!code('0909000008'),'xin lại mã: nhân viên cũng thấy để đọc');tra=()=>({status:'error',code:'300',message:'Your account balance not enough to send sms'});A('otp',{ph:'0909000007',role:'c'});await ngh();ok(!!code('0909000007')&&/hết tiền/.test((await sa({}))[1].L[0].e)&&!/\d{6}/.test((await sa({}))[1].L[0].p),'gửi lỗi: quay về nhân viên đọc, thấy lý do');tra=()=>TOT;
  SM.length=0;put({a},['orders','VC100002',{...rec('orders','VC100002'),dId:'D1',drv:['Minh','59','0901000001','D1'],s:2,ts:[t,t,t]}]);await ngh();put({a},['orders','VC100002',{...rec('orders','VC100002'),s:3}]);await ngh();const q2=SM[0]&&JSON.parse(SM[0][1].body);ok(SM.length===1&&q2.to[0]==='84912000001'&&/4321/.test(q2.content)&&/track\.html\?id=VC100002&d=0&k=/.test(q2.content),'lấy hàng: nhắn người nhận một lần, có mã và link',q2);{const k=/k=([\w-]+)/.exec(q2.content)[1];ok(A('theo',{id:'VC100002',d:0,k})[0]===200,'link trong tin mở được')}
  await sa({...cf,key:'…2345',max:'10'});SM.length=0;for(let i=0;i<9;i++){t+=1000;A('otp',{ph:'090900010'+i,role:'c'});await ngh()}ok(SM.length<9&&!!code('0909000108'),'hết mức trong ngày: dừng gửi, nhân viên đọc mã',SM.length);
  // Tên người gửi, các kiểu lỗi
  t+=864e5;const kieu=async o=>{SM.length=0;await sa({...cf,key:'…2345',...o});const r=await sa({op:'thu',ph:'0909000005'}),q=JSON.parse(SM[0][1].body);return [r[0],q.sms_type,q.sender].join()};
  ok(await kieu({k:'notify'})==='200,4,Notify'&&await kieu({k:'ten',brand:'NVC68'})==='200,3,NVC68'&&await kieu({k:'so'})==='200,2,','đổi tên người gửi: đúng loại tin của SpeedSMS');
  const loi=async()=>(await sa({op:'thu',ph:'0909000005'}))[1].msg;tra=()=>({...TOT,data:{invalidPhone:['84909000005']}});ok(/không nhận số/.test(await loi()),'SpeedSMS không nhận số: tính là lỗi');tra=()=>{throw new Error('html')};ok(/không trả lời đúng/.test(await loi()),'trả lời lạ: tính là lỗi');ma=401;ok(/khoá API/.test(await loi()),'sai khoá: nói rõ');ma=200;tra=()=>TOT;
  // Máy chủ từng nối eSMS, Zalo: lên bản mới thì bỏ khoá cũ và tắt gửi, giữ mẫu tin
  {const F=require('path').join(require('os').tmpdir(),'nvc-sms-'+process.pid+'.db'),B=makeServer({file:F,otp:'log'});B.db.prepare('INSERT OR REPLACE INTO kv(k,v) VALUES(?,?)').run('smsc',JSON.stringify({k:'zns',on:1,sec:'CU',rt:'CU',m1:'Ma cu {ma}'}));if(B.close)B.close();else B.db.close();const C=makeServer({file:F,otp:'log'}),v=JSON.parse(C.db.prepare("SELECT v FROM kv WHERE k='smsc'").get().v);ok(!v.on&&!v.sec&&!v.rt&&v.m1==='Ma cu {ma}'&&C.api('POST','/api/otp',{ph:'0909000004',role:'c'},'1.1.1.8')[1].sms===undefined,'khoá eSMS, Zalo cũ bị xoá, mã quay về nhân viên đọc',v)}
  // Lọc đơn khi báo
  const kp=require('crypto').createECDH('prime256v1');kp.generateKeys();const sub=i=>({endpoint:'https://fcm.googleapis.com/x/'+i,keys:{p256dh:kp.getPublicKey().toString('base64url'),auth:Buffer.alloc(16,1).toString('base64url')}});for(const i of [1,2]){t+=6e4;const ph='090100000'+i;A('smsc',{toks:{a},op:'tat'});A('otp',{ph,role:'d'});const d=A('login',{ph,role:'d',code:code(ph)})[1].tok;ok(A('push',{toks:{d},role:'d',sub:sub('D'+i)})[0]===200,'tài xế D'+i+' bật thông báo');if(i===1)put({d},['drivers','D1',{...rec('drivers','D1'),flt:{min:50000,km:2,k:'nocod'},idleP:{t,p:[10.77,106.7]}}])}
  put({a},['drivers','D1',{...rec('drivers','D1')}]);ok(rec('drivers','D1').flt.min===50000&&!JSON.stringify(A('sync',{toks:{c},since:0,changes:[]})[1].changes).includes('"flt"'),'bộ lọc lưu trên máy chủ, khách không thấy');const bao=x=>{GO.length=0;const id='VC2'+String(++n).padStart(5,'0');put({a},['orders',id,mk(id,{t,pay:'Tiền mặt',...x})]);return GO.map(u=>u.slice(-2)).filter(u=>/^D\d/.test(u)).sort().join()};
  ok(bao({})==='D1,D2'&&bao({total:40000,sub:40000})==='D2'&&bao({cod:500000})==='D2'&&bao({gp:[[10.9,106.8],[10.78,106.71]]})==='D2'&&bao({total:40000,sub:40000,want:'D1',wantT:t,wantMin:15})==='D1','app đóng: chỉ báo đơn đúng bộ lọc; khách chọn đích danh thì luôn báo',[bao({}),bao({total:40000}),bao({cod:5e5})]);t+=2e6;ok(bao({gp:[[10.9,106.8],[10.78,106.71]]})==='D1,D2','vị trí cũ quá 15 phút: không lọc theo khoảng cách');await Promise.all(PL)}
function giuGio(){console.log('40. Giữ tài xế cho giờ lấy cố định');let t=Date.parse('2026-12-24T03:00:00Z');const N=[],S=makeServer({otp:'log',now:()=>t,onPush:(w,d)=>N.push([w,d.title,d.body])}),A=(p,b)=>S.api('POST','/api/'+p,b,'1.1.1.8');S.admSet('chu','matkhau123','chu');S.admSet('cs','matkhau123','cs');
  const ad=u=>A('login',{role:'a',u,pw:'matkhau123'})[1].tok;let a=ad('chu');const cs=ad('cs'),X='0909000001',rec=(tb,k)=>JSON.parse((S.db.prepare('SELECT rec FROM rec WHERE tbl=? AND key=?').get(tb,k)||{rec:'null'}).rec),sv=(tb,k)=>(S.db.prepare('SELECT sv FROM rec WHERE tbl=? AND key=?').get(tb,k)||{}).sv||0,put=(tok,...C)=>A('sync',{toks:tok,since:0,changes:C.map(([tbl,key,r])=>({tbl,key,rec:r,base:sv(tbl,key)}))})[1],code=ph=>(A('otpdesk',{toks:{a}})[1].list.find(z=>z.ph===ph)||{}).code,inn=(ph,role)=>{A('otp',{ph,role});return A('login',{ph,role,code:code(ph)})[1].tok};
  const D=(id,ph,x)=>['drivers',id,{id,n:id==='D1'?'Minh':'Tài '+id,ph,veh:'bike',lock:false,on:true,...x}];put({a},D('D1','0901000001'),D('D2','0901000002'),D('D3','0901000003',{veh:'van'}));const c=inn(X,'c'),d1=inn('0901000001','d'),d2=inn('0901000002','d'),d3=inn('0901000003','d');
  const K={id:'KHOA1234',n:'Kho Quận 7',a:'12 Nguyễn Văn Linh',cp:X,h:'16:30',cn0:1},U=x=>({ph:X,n:'An',pays:{wallet:0,tx:[]},kho:[{...K,...x}]}),us=x=>put({c},['users',X,U(x)]),at=Date.parse('2026-12-24T09:30:00Z'),mk=(id,x)=>['orders',id,{id,uid:X,sn:'An',sp:X,t,at,kid:'KHOA1234',manual:true,s:0,ts:[t],from:'A',to:'B',drops:['B'],vid:'bike',total:50000,sub:50000,km:5,lines:[['Cước',50000]],pay:'Tiền mặt',chat:[],...x}],q=X+'|KHOA1234',gd=(d,b)=>A('gi',{toks:{d},w:'d',...b}),gc=b=>A('gi',{toks:{c},...b}),ga=(tok,b)=>A('gi',{toks:{a:tok},w:'a',...b});
  us({});ok(!gd(d1)[1].mo.length,'chưa bật: không có lịch');N.length=0;us({giu:1,gv:'bike'});ok(gd(d1)[1].mo.length===1&&!gd(d3)[1].mo.length&&N.some(z=>z[0]==='D1'&&/16:30/.test(z[1]))&&!N.some(z=>z[0]==='D3'),'bật: tài xế đúng loại xe thấy lịch và được báo',N);ok(!JSON.stringify(gd(d1)[1]).includes('"ph"'),'tài xế chưa nhận không thấy số cửa hàng');
  put({c},mk('VC1'));ok(!rec('orders','VC1').want,'chưa có tài xế: đơn mở như thường');N.length=0;ok(gd(d1,{op:'nhan',k:q})[1].me.length===1&&gd(d2,{op:'nhan',k:q})[1].err==='mat','tài xế nhận lịch, người sau không nhận được');ok(rec('orders','VC1').want==='D1'&&N.some(z=>z[0]==='c:'+X&&/16:30/.test(z[1])),'đơn đã đặt trước đó được giữ cho tài xế, cửa hàng được báo');
  put({c},mk('VC2'),mk('VC3',{at:at+36e5}),mk('VC4',{vid:'van'}));const o=rec('orders','VC2');ok(o.want==='D1'&&o.wantN==='Minh'&&o.gi===1&&o.wantMin===360&&!o.pickFee,'đơn mới đúng giờ: giữ tới 30 phút trước giờ lấy, không thêm phí',o);ok(!rec('orders','VC3').want&&!rec('orders','VC4').want,'khác giờ hoặc khác loại xe: không giữ');ok(gc()[1].L[0].st==='co'&&gc()[1].L[0].dn==='Minh','cửa hàng thấy tên tài xế');
  N.length=0;t=Date.parse('2026-12-24T08:31:00Z');S.chSweep();S.chSweep();ok(N.filter(z=>z[0]==='D1'&&/16:30 lấy hàng/.test(z[1])&&/2 đơn/.test(z[2])).length===1&&!N.some(z=>z[0]==='adm'),'trước 1 tiếng: nhắc tài xế một lần, kèm số đơn',N);put({a},['drivers','D1',{...rec('drivers','D1'),on:false}]);t=Date.parse('2026-12-24T09:02:00Z');S.chSweep();S.chSweep();ok(N.filter(z=>z[0]==='adm'&&/chưa bật nhận đơn/.test(z[1])).length===1,'còn 30 phút, tài xế chưa bật nhận đơn: báo điều phối một lần',N.filter(z=>z[0]==='adm'));
  t=Date.parse('2026-12-24T03:10:00Z');put({a},['drivers','D1',{...rec('drivers','D1'),on:true}]);N.length=0;let r=gd(d1,{op:'nghi',k:q});ok(r[1].me[0].off===1&&rec('orders','VC2').wantNo===true&&N.some(z=>z[0]==='adm')&&gc()[1].L[0].off===1,'tài xế nghỉ lần tới: đơn mở cho người khác, báo điều phối và cửa hàng');put({c},mk('VC5'));ok(!rec('orders','VC5').want,'đơn mới trong ngày nghỉ: không giữ');gd(d1,{op:'lai',k:q});ok(rec('orders','VC5').want==='D1','chạy lại: giữ đơn như cũ');
  ok(ga(cs)[0]===403&&ga(a)[1].L.length===1&&ga(a,{op:'gan',k:q,d:'D3'})[1].err==='veh'&&ga(a,{op:'gan',k:q,d:'D2'})[1].L[0].d==='D2','điều phối xếp tài xế khác, sai loại xe thì báo; CSKH không vào được');ok(rec('orders','VC5').want!=='D1'||rec('orders','VC5').wantNo,'đơn thôi giữ cho người cũ',rec('orders','VC5'));
  gc({op:'doi',id:'KHOA1234'});ok(gc()[1].L[0].st==='mo'&&!gd(d2)[1].mo.length&&gd(d1)[1].mo.length===1,'cửa hàng đổi người: người cũ không thấy lịch này nữa');gd(d1,{op:'nhan',k:q});N.length=0;us({giu:1,gv:'bike',h:'17:00'});ok(gd(d1)[1].mo.length===1&&N.some(z=>z[0]==='D1'&&/đã đổi/.test(z[1])),'cửa hàng đổi giờ: tài xế phải nhận lại');
  gd(d1,{op:'nhan',k:q});put({c},['users',X,{...U({giu:1,gv:'bike',h:'17:00'}),kho:[{...K,giu:1,gv:'bike',h:'17:00'},{...K,id:'KHOB1234',n:'Kho 2',a:'B',giu:1,gv:'bike',h:'17:20'}]}]);ok(gd(d1)[1].mo[0].vd==='trung'&&gd(d1,{op:'nhan',k:X+'|KHOB1234'})[1].err==='trung','hai lịch sát giờ: không nhận được');
  N.length=0;put({c},['users',X,U({h:'17:00'})]);ok(!gd(d1)[1].me.length&&N.some(z=>z[0]==='D1'&&/bỏ lịch/.test(z[1])),'cửa hàng tắt: báo tài xế');us({giu:1,gv:'bike'});gd(d1,{op:'nhan',k:q});put({a},['drivers','D1',{...rec('drivers','D1'),leave:[{id:'L1',f:'2026-12-24',t:'2026-12-25'}]}]);ok(gd(d1)[1].me[0].off===1,'tài xế báo nghỉ phép: lịch tự tính là nghỉ');ok(gd(d1,{op:'tra',k:q})[1].me.length===0&&gc()[1].L[0].st==='mo','thôi lịch');
  const E=require('../server/nvc-en.js');ok(N.concat([['D','📌 Có đơn theo lịch lấy hàng 16:30','A. Mở app để nhận.']]).every(z=>z[0]==='adm'||E.tr(z[1])&&E.tr(z[2])),'thông báo có bản tiếng Anh',N.filter(z=>z[0]!=='adm'&&!(E.tr(z[1])&&E.tr(z[2]))))}
async function soTam(){console.log('41. Số tạm của khách, vị trí giả chậm, thời tiết');let t=Date.parse('2026-12-28T03:00:00Z');const N=[],G=[];let tt=()=>({ok:true,json:async()=>({daily:{time:['2026-12-27','2026-12-28','x'],precipitation_sum:[12,0,5]}})});
  const S=makeServer({otp:'log',now:()=>t,onPush:(w,d)=>N.push([w,d.title,d.body]),ttFetch:async u=>{G.push(u);return tt()}}),A=(p,b)=>S.api('POST','/api/'+p,b,'1.1.1.9');S.admSet('chu','matkhau123','chu');S.admSet('lan','matkhau123','cs');const ad=u=>A('login',{role:'a',u,pw:'matkhau123'})[1].tok,a=ad('chu'),n=ad('lan'),X='0909123001',Y='0909456001',Z='0912777888',ta=S.xs.tam;
  const rec=(tb,k)=>JSON.parse((S.db.prepare('SELECT rec FROM rec WHERE tbl=? AND key=?').get(tb,k)||{rec:'null'}).rec),sv=(tb,k)=>(S.db.prepare('SELECT sv FROM rec WHERE tbl=? AND key=?').get(tb,k)||{}).sv||0,put=(tok,...C)=>A('sync',{toks:tok,since:0,changes:C.map(([tbl,key,r,b])=>({tbl,key,rec:r,base:b??sv(tbl,key)}))})[1],xem=()=>((A('xso',{toks:{a},op:'xem'})[1].L)['2026-12-28']||{}).lan||0;
  const od=(id,x)=>['orders',id,{id,uid:X,sn:'An',sp:X,t,manual:true,s:0,ts:[t],from:'A',to:'B',drops:['B'],rcv:[{n:'Bình',p:Z}],vid:'bike',total:50000,pay:'Tiền mặt',chat:[{t,w:'c',x:'gọi 0912 777 888 hoặc +84912777888 nhé'}],...x}];
  put({a},['drivers','D1',{id:'D1',n:'Minh',ph:'0901000001',veh:'bike',lock:false,on:true}],['users',X,{ph:X,n:'An',pays:{wallet:0,tx:[]}}],['users',Y,{ph:Y,n:'Yến',pays:{wallet:0,tx:[]}}],od('VC1',{s:1,dId:'D1',drv:['Minh','59A','0901000001','D1']}));
  // Đọc
  const r=put({a:n}),s=JSON.stringify(r);ok(!/(?<!\d)(0909123001|0909456001)(?!\d)|912.?777.?888/.test(s),'nhân viên đồng bộ: không có số khách nào, kể cả trong tin nhắn',s.match(/(?<!\d)(0909123001|0909456001)(?!\d)|912.?777.?888/g));ok(r.mk==='1'&&s.includes('0901000001'),'số tài xế vẫn đủ');
  const o=r.changes.find(c=>c.key==='VC1').rec,u=r.changes.find(c=>c.tbl==='users'&&c.rec.n==='An');ok(/^0909\d{12}001$/.test(o.uid)&&o.uid===o.sp&&u.key===o.uid&&u.rec.ph===o.uid&&ta(X)!==ta(Y),'số tạm giữ 4 đầu 3 cuối, ghép được đơn với khách');
  ok(JSON.stringify(put({a})).includes(X)&&put({a}).mk===undefined,'chủ nhận số thật');ok(!/0909123001/.test(JSON.stringify(A('old',{toks:{a:n},q:'',days:1}))+JSON.stringify(A('gl',{toks:{a:n},op:'may'}))+JSON.stringify(A('alog',{toks:{a:n}}))),'các lệnh khác cũng che');
  // Ghi
  const w=put({a:n},['orders','VC1',{...o,nt:'ok',rcv:[{...o.rcv[0],n:'Bình B'}]}]);ok(rec('orders','VC1').uid===X&&rec('orders','VC1').rcv[0].p===Z&&rec('orders','VC1').rcv[0].n==='Bình B'&&w.ok.length===1&&!JSON.stringify(w).includes(X),'nhân viên sửa đơn: máy chủ lưu số thật',[rec('orders','VC1'),w.ok]);ok(xem()===0,'sửa đơn không tính là xem số');
  const w2=put({a:n},['users','0933222111',{ph:'0933222111',n:'Mới',pays:{wallet:0,tx:[]}},0],od('VC2',{uid:'0933222111',sp:'0933222111'}));ok(rec('users','0933222111').n==='Mới'&&rec('orders','VC2').uid==='0933222111'&&w2.rejected.some(z=>z.key==='0933222111'&&z.rec===null)&&w2.changes.some(z=>z.key===ta('0933222111')&&z.rec.n==='Mới')&&w2.ok.find(z=>z.key==='VC2').rec.uid===ta('0933222111'),'nhân viên tạo khách bằng số thật: máy đó đổi sang số tạm',w2.rejected);
  const w3=put({a:n},['users','0909456001',{ph:'0909456001',n:'Sửa',pays:{wallet:0,tx:[]}},0]);ok(rec('users',Y).n==='Yến'&&[...w3.rejected,...w3.changes].some(z=>z.key===Y&&z.rec===null)&&w3.changes.some(z=>z.key===ta(Y)),'gõ lại số đã có khách: không đè, máy đó nhận bản số tạm',[w3.rejected,w3.conflicts,w3.changes.length]);
  // Chỗ có thể lộ số
  const e=xem();put({a:n},['drivers','D9',{id:'D9',n:'Giả',ph:ta(X),veh:'bike'},0]);ok(rec('drivers','D9').ph===ta(X)&&!JSON.stringify(put({a:n})).includes(X),'chép số tạm vào hồ sơ tài xế: không đổi ra số thật');put({a:n},['orders','VC2',{...rec('orders','VC2'),drv:['x','y',ta(X),'D1']}]);ok(!JSON.stringify(put({a:n})).includes(X),'chép vào ô tài xế của đơn cũng không');
  put({a:n},['orders','VC2',{...rec('orders','VC2'),nt:'xem '+ta(X)}]);ok(xem()===e+1,'chuyển số khách sang đơn khác: tính là đã xem',[e,xem()]);
  ok(!A('old',{toks:{a:n},q:'0909123',days:1})[1].list.length,'tìm bằng một phần số không dò được 3 số bị che');
  // Bấm xem, tìm
  const v=A('xso',{toks:{a:n},p:ta(Y),w:'Đơn hàng'})[1];ok(v.p===Y&&xem()===e+2,'bấm xem: trả số thật và ghi lại');ok(A('xso',{toks:{a:n},op:'tim',p:X})[1].a===ta(X)&&A('xso',{toks:{a:n},p:'0909000000000000001'})[0]===400,'tìm đủ số: trả số tạm; số tạm bịa bị từ chối');
  N.length=0;for(let i=0;i<400;i++)A('xso',{toks:{a:n},op:'tim',p:'0909'+String(100000+i)});ok(N.filter(z=>/Gõ rất nhiều số/.test(z[1])).length===1,'gõ dò hàng loạt: báo chủ một lần');
  A('acfg',{toks:{a},set:{xso:false}});const f=put({a:n});ok(f.mk===undefined&&JSON.stringify(f).includes(X),'chủ tắt che: nhân viên nhận số thật');A('acfg',{toks:{a},set:{xso:true}});
  A('otp',{ph:X,role:'c'});const ma=A('otpdesk',{toks:{a:n}})[1].list[0];ok(ma.ph===X,'mã đăng nhập đang chờ: vẫn đủ số để nhân viên gọi');const ck=A('login',{ph:X,role:'c',code:ma.code})[1].tok,me=put({a:n,c:ck});ok(me.changes.some(z=>z.key===X)&&me.mk==='1'+X&&!new RegExp('(?<!\\d)'+Y+'(?!\\d)').test(JSON.stringify(me)),'cùng máy đang đăng nhập app khách: số của chính mình không che');
  // Vị trí giả đi chậm
  A('otp',{ph:'0901000001',role:'d'});const d=A('login',{ph:'0901000001',role:'d',code:A('otpdesk',{toks:{a}})[1].list.find(z=>z.role==='d').code})[1].tok,cb=()=>A('gl',{toks:{a}})[1].L.map(z=>z.k+':'+z.id),P0=[10.7,106.7],P1=[10.7,106.8],go=(id,x)=>od(id,{s:1,dId:'D1',drv:['Minh','59A','0901000001','D1'],gk:1,gp:[P0,P1],km:12,...x}),gps=(id,la,lo)=>A('gps',{toks:{d},id,p:[la,lo],ac:10}),st=(id,s,x)=>{const c=rec('orders',id),T=[...c.ts];T[s]=t;return put({d},['orders',id,{...c,s,ts:T,...x}])};
  put({a},go('VG1'),go('VG2'),go('VG3'),go('VG4'));for(let i=0;i<20;i++){t+=3e4;gps('VG1',10.7,106.7+i*.002);gps('VG2',10.7+Math.sin(i)*.0008,106.7+i*.002+(i%3)*.0006)}ok(cb().includes('gpt:VG1')&&!cb().includes('gpt:VG2'),'đi thẳng tắp, tốc độ không đổi: cảnh báo; đường thật thì không',cb());
  st('VG1',2);st('VG1',3);st('VG2',2);ok(cb().includes('gpx:VG1'),'bấm đã lấy khi còn cách 4 km: cảnh báo',[cb(),rec('orders','VG1').s]);t+=3e5;st('VG1',4);ok(cb().includes('gpn:VG1'),'11 km trong 5 phút: cảnh báo',cb());
  gps('VG3',10.7,106.7);st('VG3',2);st('VG3',3);t+=24e5;gps('VG3',10.7,106.799);st('VG3',4);ok(rec('orders','VG3').s===4&&!cb().some(z=>z.endsWith('VG3')),'đi đúng điểm, đúng thời gian: không cảnh báo',cb());st('VG4',2);st('VG4',3);ok(!cb().some(z=>z.endsWith('VG4')),'không có vị trí mới: không kết luận');
  // Thời tiết
  let q=(await A('tt',{toks:{a:n}}))[1];ok(q.on===false&&!G.length&&A('tt',{})!==0,'mặc định tắt, không gọi ra ngoài');ok((await A('tt',{toks:{a:n},op:'dat',on:true}))[0]===403&&(await A('tt',{toks:{a},op:'dat',on:true,key:'a b'}))[0]===400,'chỉ chủ bật được, khoá sai bị từ chối');
  q=(await A('tt',{toks:{a},op:'dat',on:true,tp:'hn',key:'khoa-1234567'}))[1];ok(q.L['2026-12-27']===12&&Object.keys(q.L).length===2&&G.length===1&&/^https:\/\/customer-api\.open-meteo\.com\/.*latitude=21\.03/.test(G[0])&&!/NVC|0909/i.test(G[0])&&!JSON.stringify(q).includes('khoa-1234567'),'bật: lấy lượng mưa, chỉ gửi vị trí thành phố, không trả khoá về',[q,G]);
  await A('tt',{toks:{a:n}});ok(G.length===1,'dùng lại số liệu trong 3 giờ');t+=109e5;tt=()=>({ok:false,status:503});q=(await A('tt',{toks:{a}}))[1];ok(q.err==='http 503'&&q.L['2026-12-27']===12,'nguồn lỗi: giữ số cũ, báo lỗi');S.db.close()}
function khaoSat(){console.log('30. Đếm ẩn danh, khảo sát ngắn');let t=1.8e12;const S=makeServer({otp:'show',now:()=>t,push:false}),A=(p,b,ip)=>S.api('POST','/api/'+p,b,ip||'1.1.1.2');S.admSet('chu','matkhau123','chu');S.admSet('nv','matkhau123','kt');const L0=u=>A('login',{role:'a',u,pw:'matkhau123'})[1].tok,a=L0('chu'),n=L0('nv'),cu=ph=>A('login',{ph,role:'c',code:A('otp',{ph,role:'c'})[1].demo})[1].tok,c=cu('0909000001'),c2=cu('0909000002');
  for(let i=0;i<3;i++)A('dem',{k:'gia'},'2.2.2.'+i);A('dem',{k:'dat'});ok(A('dem',{k:'bậy'})[0]===400&&A('dem',{op:'xem'})[0]===401,'đếm: khoá lạ bị từ chối, khách không xem được số');const D=Object.values(A('dem',{op:'xem',toks:{a:n}})[1].L)[0];ok(D.gia===3&&D.dat===1,'đếm đúng số máy');for(let i=0;i<60;i++)A('dem',{k:'gia'},'3.3.3.3');ok(Object.values(A('dem',{op:'xem',toks:{a}})[1].L)[0].gia===43,'một địa chỉ mạng không đẩy số lên quá 40');
  ok(A('sv',{toks:{a:n},op:'dat',q:'Vì sao chọn NVC?',c:['Rẻ','Nhanh']})[0]===403&&A('sv',{toks:{a},op:'dat',q:'Vì sao?',c:['Rẻ']})[0]===400&&A('sv',{})[0]===401,'khảo sát: chỉ chủ đặt câu hỏi, cần 2 lựa chọn');A('sv',{toks:{a},op:'dat',q:'Vì sao chọn <b>NVC</b>?',c:['Rẻ','Nhanh']});const q=A('sv',{toks:{c}})[1].q;ok(q.c.length===2&&!/[<>]/.test(q.q)&&q.R===undefined,'khách nhận câu hỏi, không thấy kết quả');
  ok(A('sv',{toks:{c},op:'tl',id:q.id,i:9})[0]===400&&A('sv',{toks:{c},op:'tl',id:q.id,i:1})[0]===200&&A('sv',{toks:{c},op:'tl',id:q.id,i:0})[0]===400&&A('sv',{toks:{c}})[1].q===null,'mỗi khách trả lời một lần');const r=A('sv',{toks:{a}});ok(r[1].R.join()==='0,1'&&!JSON.stringify(r).includes('0909'),'chủ thấy số đếm, không thấy ai trả lời');A('sv',{toks:{a},op:'tat'});ok(A('sv',{toks:{c:c2}})[1].q===null,'dừng hỏi')}
function gioiThieuTX(){console.log('28. Giới thiệu tài xế, trường riêng của tài xế');let t=1.8e12;const S=makeServer({otp:'show',now:()=>t,push:false}),A=(p,b)=>S.api('POST','/api/'+p,b,'1.1.1.2');S.admSet('chu','matkhau123','chu');const a=A('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok,put=(k,rec,toks={a},base=0,tbl='drivers')=>A('sync',{toks,changes:[{tbl,key:k,rec,base}],since:0});
  put('D1',{id:'D1',n:'Minh',ph:'0901000001',plate:'59',veh:'bike',reg:{t:1}});const L0=(ph,role)=>A('login',{ph,role,code:A('otp',{ph,role})[1].demo})[1].tok,d=L0('0901000001','d');ok(!!d,'tài xế đăng nhập');
  const px='data:image/png;base64,AAAA',pics={av:px,cf:px,cb:px,bl:px,dk:px},reg=(ph,gt)=>{const c=A('otp',{ph,role:'r'})[1].demo;return A('apply',{ph,code:c,n:'Người '+ph.slice(-1),veh:'bike',plate:'59-'+ph.slice(-3),pics,gt})[1].id},x=reg('0901000002','tx1'),y=reg('0901000003','TX99');
  const G=S.db.prepare("SELECT rec FROM rec WHERE tbl='drivers' AND key=?"),rec=k=>JSON.parse(G.get(k).rec);ok(rec(x).reg.ref==='D1'&&!rec(y).reg.ref,'mã đúng thì ghi người giới thiệu, mã lạ thì bỏ');
  let r=A('gttx',{toks:{d}});ok(r[0]===200&&r[1].list.length===1&&r[1].list[0].st==='cho'&&!JSON.stringify(r[1]).includes('0901000002'),'tài xế xem người mình giới thiệu, không lộ số điện thoại');ok(A('gttx',{})[0]===401,'chưa đăng nhập: không xem được');
  put('D1',{...rec('D1'),reg:{t:1,ref:'D5'},leave:[{f:'2027-01-01'}]},{d},S.db.prepare("SELECT sv FROM rec WHERE tbl='drivers' AND key='D1'").get().sv);ok(!rec('D1').reg.ref&&rec('D1').leave.length===1,'tài xế báo nghỉ được, không tự sửa người giới thiệu');
  const c=L0('0909000009','c'),L=A('sync',{toks:{c},changes:[],since:0})[1].changes.filter(z=>z.tbl==='drivers'&&z.key==='D1');ok(L.length===1&&!L[0].rec.leave&&!L[0].rec.reg,'khách không thấy lịch nghỉ, hồ sơ đăng ký')}
function nhacChuyen(){console.log('27b. Nhắc khách chưa chuyển khoản');const H=36e5;let t=Date.parse('2026-12-20T05:00:00Z');const N=[],S=makeServer({otp:'show',now:()=>t,push:false,onPush:(w,d)=>N.push([w,d.title])}),A=(p,b)=>S.api('POST','/api/'+p,b,'1.1.1.3');S.admSet('chu','matkhau123','chu');const a=A('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok,f=(id,x)=>A('sync',{toks:{a},changes:[{tbl:'orders',key:id,rec:{id,kind:'ride',uid:'0909000001',t:t-4*H,s:4,manual:true,dId:'D1',pay:'Chuyển khoản',total:80000,ts:[0,0,0,0,t-H],...x},base:0}],since:0});
  f('VC900001',{});f('VC900002',{paid:t});f('VC900003',{ckBao:t});f('VC900004',{pay:'Tiền mặt'});f('VC900005',{ts:[0,0,0,0,t-6e5]});f('VC900006',{cashAsk:t-H});f('VC900007',{cancel:{t}});f('VC900008',{s:3,ts:[0,0,0,t]});
  ok(S.ckNhac(t)===1&&N.length===1&&N[0][0]==='c:0909000001'&&/80\.000 đ của chuyến VC900001/.test(N[0][1]),'chỉ nhắc chuyến xong quá 30 phút, chưa trả, chưa báo đã chuyển',N);ok(S.ckNhac(t)===0,'không nhắc lại ngay');ok(S.ckNhac(Date.parse('2026-12-20T15:00:00Z'))===0,'22 giờ: không nhắc');
  t+=25*H;N.length=0;S.ckNhac(t);ok(N.filter(z=>/VC900001/.test(z[1])).length===1,'sau 1 ngày nhắc lần hai',N);t+=25*H;N.length=0;S.ckNhac(t);ok(!N.some(z=>/VC900001/.test(z[1])),'không nhắc lần ba',N);
  const cd=A('otp',{ph:'0909000001',role:'c'})[1].demo,c=A('login',{role:'c',ph:'0909000001',code:cd})[1].tok,g=()=>JSON.parse(S.db.prepare("SELECT rec FROM rec WHERE tbl='orders' AND key='VC900001'").get().rec),sv=S.db.prepare("SELECT sv FROM rec WHERE tbl='orders' AND key='VC900001'").get().sv;
  A('sync',{toks:{c},changes:[{tbl:'orders',key:'VC900001',rec:{...g(),ckBao:t,paid:t},base:sv}],since:0});ok(g().ckBao===t&&!g().paid,'khách báo đã chuyển được, không tự ghi là đã trả',g())}
function nhacDanhGia(){console.log('27. Nhắc chấm điểm, loại thông báo');let t=Date.parse('2026-12-20T05:00:00Z');const S=makeServer({otp:'show',now:()=>t,push:false}),A=(p,b)=>S.api('POST','/api/'+p,b,'1.1.1.2');S.admSet('chu','matkhau123','chu');const a=A('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok,put=(tbl,key,rec)=>A('sync',{toks:{a},changes:[{tbl,key,rec,base:0}],since:0}),H=36e5,f=(id,uid,x)=>put('orders',id,{id,uid,t:t-4*H,s:4,manual:true,dId:'D1',ts:[0,0,0,0,t-2*H],...x});
  f('N1','0909000001',{});f('N2','0909000001',{rate:{star:5}});f('N3','0909000001',{ts:[0,0,0,0,t-H/2]});f('N4','0909000001',{cancel:{by:'Khách'}});ok(S.rateSweep(t)===1,'chỉ nhắc đơn xong 1–3 giờ, chưa chấm, không huỷ');ok(S.rateSweep(t)===0,'không nhắc hai lần');
  t+=H;ok(S.rateSweep(t)===1,'đơn khác tới giờ thì nhắc');ok(S.rateSweep(Date.parse('2026-12-20T15:00:00Z'))===0,'22 giờ đêm: không nhắc');
  const b={id:'N9',kind:'goods',drv:['M'],dId:'D1',s:2};ok(S.custMsg({...b,s:1},b).k==='mid'&&!S.custMsg({...b,s:3},{...b,s:4}).k,'tin giữa chừng tắt được, tin giao xong luôn gửi')}
function dcDuong(){console.log('26. Ghi chú địa chỉ, báo đường');let t=1.8e12;const D=864e5,S=makeServer({otp:'show',now:()=>t,push:false}),A=(p,b)=>S.api('POST','/api/'+p,b,'1.1.1.2');S.admSet('chu','matkhau123','chu');const a=A('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok,put=(tbl,key,rec)=>A('sync',{toks:{a},changes:[{tbl,key,rec,base:0}],since:0});
  const L=(ph,role)=>A('login',{ph,role,code:A('otp',{ph,role})[1].demo})[1].tok;for(const i of [1,2,3])put('drivers','D'+i,{id:'D'+i,n:'T'+i,ph:'090100000'+i,veh:'bike',plate:'59'});const d=[1,2,3].map(i=>L('090100000'+i,'d')),c=L('0912000777','c'),d1={d:d[0]},d2={d:d[1]},d3={d:d[2]};
  const o=(id,dId,x)=>put('orders',id,{id,uid:'0912000777',t,total:1,s:1,dId,ts:[t,t],from:'12 Lê Lợi, Quận 1',drops:['99/3 Hẻm Xanh, Quận 7'],gp:[[10.77,106.7],[10.73,106.72]],rcv:[],...x});o('G1','D1');o('G2','D2',{from:'khác',drops:['99/3 hem xanh  quan 7'],gp:[[10.8,106.7],[10.9,106.9]]});o('G3','D3',{from:'x',drops:['y'],gp:[[10.8,106.7],[10.7302,106.7201]]});
  const add=(k,b)=>A('dcghi',{toks:k,op:'add',id:'G1',i:0,x:'Hẻm bên trái <quán> cà phê',...b});ok(add(d1)[0]===200&&add(d2)[0]===403&&add({c})[0]===401&&add(d1,{x:'gọi 0912 345 678 nhé'})[0]===400&&add(d1,{i:9})[0]===400&&add(d1,{x:'ab'})[0]===400,'chỉ tài xế của đơn ghi được; từ chối số điện thoại, điểm lạ');
  const g=(k,ids)=>A('dcghi',{toks:k,ids})[1].notes;ok(g(d2,['G2']).G2[0][0].x==='Hẻm bên trái quán cà phê'&&!g(d2,['G2']).G2[0][0].me&&g(d1,['G1']).G1[0][0].me===true,'đơn khác cùng địa chỉ (viết không dấu): thấy ghi chú');ok(g(d3,['G3']).G3[0].length===1,'viết khác nhưng cùng toạ độ: vẫn thấy');ok(!Object.keys(g(d2,['G1','__proto__'])).length,'không xem được ghi chú qua đơn của người khác');
  const id=g(d1,['G1']).G1[0][0].id;A('dcghi',{toks:d2,op:'del',nid:id});ok(g(d1,['G1']).G1[0].length===1,'người khác không xoá được');ok(A('dcghi',{toks:{a}})[1].list[0].by==='D1'&&A('dcghi',{toks:{a},op:'del',nid:id})[1].n===1&&!g(d1,['G1']).G1[0],'quản lý xem người ghi, xoá được');
  for(let i=0;i<19;i++)add(d1);ok(add(d1)[0]===429,'giới hạn 20 ghi chú một ngày');t+=366*D;S.anSweep(t);ok(!A('dcghi',{toks:{a:A('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok}})[1].list.length,'ghi chú quá 12 tháng tự xoá');
  const e=[1,2,3].map(i=>({d:L('090100000'+i,'d')})),r=(k,b={})=>A('duong',{toks:k,...b}),p=[10.79,106.72];ok(r({c})[0]===401&&r(e[0],{op:'add',k:'ngap',x:'Nguyễn Hữu Cảnh',p})[0]===200&&r(e[0],{op:'add',k:'__proto__',x:'abc',p})[0]===400&&r(e[0],{op:'add',k:'ket',x:'abc',p:[0,0]})[0]===400,'tài xế báo đường; từ chối loại lạ, vị trí ngoài Việt Nam');
  let z=r(e[1])[1].list[0];ok(z.k==='ngap'&&!z.by&&!z.me&&r(e[0])[1].list[0].me,'tài xế khác thấy, không lộ người báo');r(e[1],{op:'het',id:z.id});r(e[1],{op:'het',id:z.id});ok(r(e[1])[1].list.length===1,'một người báo hết nhiều lần: chưa gỡ');r(e[2],{op:'het',id:z.id});ok(!r(e[1])[1].list.length,'hai người báo hết: gỡ');
  r(e[0],{op:'add',k:'ket',x:'Cầu Sài Gòn',p});z=r(e[1])[1].list[0];t+=50*6e4;r(e[1],{op:'con',id:z.id});t+=50*6e4;ok(r(e[1])[1].list.length===1,'báo vẫn còn: gia hạn');t+=11*6e4;ok(!r(e[1])[1].list.length,'hết hạn tự gỡ');S.db.close()}
async function giaoLai(){console.log('43. Giao lại lần 2, đổi khoá số tạm, xin tệp đủ số, dịch vụ ngoài, chấm cảnh báo');let t=Date.parse('2026-12-28T03:00:00Z'),TT=()=>({ok:false,status:500});const N=[];
  const S=makeServer({otp:'show',now:()=>t,push:false,onPush:(w,d)=>N.push([w,d.title,d.body]),ttFetch:async()=>TT(),smsFetch:async()=>({ok:false,status:500,json:async()=>({}),text:async()=>''})}),A=(p,b)=>S.api('POST','/api/'+p,b,'1.1.1.8');S.admSet('chu','matkhau123','chu');S.admSet('lan','matkhau123','cs');const ad=u=>A('login',{role:'a',u,pw:'matkhau123'})[1].tok,a=ad('chu'),n=ad('lan'),X='0909123001',Z='0912777888';
  const rec=(tb,k)=>JSON.parse((S.db.prepare('SELECT rec FROM rec WHERE tbl=? AND key=?').get(tb,k)||{rec:'null'}).rec),sv=(tb,k)=>(S.db.prepare('SELECT sv FROM rec WHERE tbl=? AND key=?').get(tb,k)||{}).sv||0,put=(tok,...C)=>A('sync',{toks:tok,since:0,changes:C.map(([tbl,key,r,b])=>({tbl,key,rec:r,base:b??sv(tbl,key)}))})[1],vao=(ph,role)=>A('login',{ph,role,code:A('otp',{ph,role})[1].demo})[1].tok;
  const od=(id,x)=>['orders',id,{id,uid:X,sn:'An',sp:X,t,manual:true,s:3,ts:[t,t,t,t],from:'A',to:'B',drops:['B'],rcv:[{n:'Bình',p:Z}],vid:'bike',total:80000,sub:80000,lines:[['Cước',80000]],pay:'Tiền mặt',dId:'D1',drv:['Minh','59A','0901000001','D1'],eta:t+6e5,chat:[],...x}];
  put({a},['drivers','D1',{id:'D1',n:'Minh',ph:'0901000001',veh:'bike',lock:false,on:true}],['users',X,{ph:X,n:'An',pays:{wallet:0,tx:[]}}],od('VL1'),od('VL2'),od('VL3',{drops:['B','C']}),od('VL4',{pay:'Người nhận trả'}));const c=vao(X,'c'),d=vao('0901000001','d');
  // Giao lại
  const O=id=>rec('orders',id),sua=(tk,id,x)=>put(tk,['orders',id,{...O(id),...x}]),hen=(id,x)=>sua({d},id,{lan2:{t:1,st:'wait',at:t+72e5,why:'Vắng <b>nhà',...x}});
  hen('VL1',{st:'ok',fee:0});ok(!O('VL1').lan2,'tài xế không tự đồng ý thay người gửi');hen('VL1',{at:t+9*864e5});ok(!O('VL1').lan2,'hẹn quá 3 ngày: bị bỏ');hen('VL3');ok(!O('VL3').lan2,'đơn nhiều điểm: không áp dụng');
  hen('VL1');ok(O('VL1').lan2.st==='wait'&&O('VL1').lan2.t===t&&!/[<>]/.test(O('VL1').lan2.why)&&N.some(z=>z[0]==='c:'+X&&/giao lại lần 2 không/.test(z[1])),'tài xế hẹn: người gửi được hỏi',O('VL1').lan2);
  sua({c},'VL1',{total:80000,lan2:{...O('VL1').lan2,st:'ok',fee:0,how:'vi'}});let o=O('VL1');ok(o.total===120000&&o.lan2.fee===40000&&o.lan2.how==='mat'&&o.lines.length===2&&o.eta===o.lan2.at+18e5&&N.some(z=>z[0]==='D1'&&/đồng ý giao lại/.test(z[1])),'người gửi khai phí 0: máy chủ tự tính lại đúng phí',o);
  hen('VL1',{at:t+36e5});ok(O('VL1').lan2.st==='ok','đã đồng ý rồi thì không hẹn thêm lần nữa');sua({c},'VL1',{lan2:{...o.lan2,fee:1}});ok(O('VL1').lan2.fee===40000,'người gửi không sửa được phí sau đó');
  const u=rec('users',X);put({a},['users',X,{...u,pays:{wallet:100000,tx:[]}}]);hen('VL2');sua({c},'VL2',{lan2:{...O('VL2').lan2,st:'ok'}});ok(O('VL2').lan2.how==='vi'&&rec('users',X).pays.wallet===60000,'ví đủ tiền: máy chủ trừ ví một lần',rec('users',X).pays);
  hen('VL4');t+=19e5+6e4;sua({c},'VL4',{total:1,lan2:{...O('VL4').lan2,st:'ok'}});ok(O('VL4').lan2.st==='wait'&&O('VL4').total===80000,'trả lời quá 30 phút: không tính tiền',O('VL4'));hen('VL4');sua({c},'VL4',{lan2:{...O('VL4').lan2,st:'no'}});ok(O('VL4').lan2.st==='no'&&O('VL4').total===80000,'hẹn lại được khi hết hạn; người gửi từ chối thì giữ giá');
  const tk=A('theo',{id:'VL1',k:'x'})[0];ok(tk===404,'link theo dõi vẫn cần khoá');
  // Đổi khoá số tạm
  const cu=S.xs.tam(X),r0=put({a:n}),o0=r0.changes.find(z=>z.key==='VL1').rec;ok(r0.mk==='1'&&A('xso',{toks:{a:n},op:'khoa'})[0]===403,'chỉ chủ đổi được khoá');ok(A('xso',{toks:{a},op:'khoa'})[1].kg.n===1&&S.xs.tam(X)!==cu,'đổi khoá: số tạm khác hẳn');
  const r1=put({a:n});ok(r1.mk==='1.1'&&!JSON.stringify(r1).includes(cu),'máy nhân viên nhận dấu hiệu tải lại dữ liệu',r1.mk);const r2=put({a:n},['orders','VL1',{...o0,sn:'Đè'}],['users',cu,{ph:cu,n:'Hỏng',pays:{wallet:0,tx:[]}},0]);ok(O('VL1').sn==='An'&&O('VL1').uid===X&&!rec('users',cu)&&r2.rejected.length===2,'máy còn số tạm cũ: không ghi vào dữ liệu',r2.rejected);
  ok(A('xso',{toks:{a:n},p:cu})[0]===400&&A('old',{toks:{a:n},q:cu,days:1})[0]===409,'số tạm cũ không đổi ra số thật được nữa');const o1=r1.changes.find(z=>z.key==='VL1').rec;put({a:n},['orders','VL1',{...o1,sn:'Mới',nt:'Mã GD 0123456789012345678'}]);ok(O('VL1').sn==='Mới'&&O('VL1').uid===X,'số tạm mới dùng bình thường, mã giao dịch 19 số không bị nhầm');
  // Xin tệp đủ số
  const T1=S.xs.tam(X),xin=(x,k)=>A('tep',{toks:{a:k||n},op:'xin',f:'don.csv',why:'Gọi khách nợ',tx:'SĐT,Tên\n'+T1+',An\n0901000001,Minh',k:'text/csv',...x});ok(xin({why:'x'})[0]===400&&xin({tx:'không có số'})[1].err==='khong'&&xin({tx:'x'.repeat(3e6+1)})[0]===413&&xin({},a)[0]===400&&A('tep',{op:'xin'})[0]===401,'xin tệp: cần lý do, có số khách, không quá lớn');
  const q=xin()[1];ok(q.ok&&q.n===1&&!JSON.stringify(q).includes(X)&&N.some(z=>z[0]==='chu'&&/xin tệp đủ số/.test(z[1])&&!z[2].includes(X)),'xin tệp: chủ được báo, số tài xế không tính là số khách',q);const lay=k=>A('tep',{toks:{a:k||n},op:'lay',id:q.id});ok(lay()[0]===404&&A('tep',{toks:{a:n},op:'duyet',id:q.id,y:1})[0]===403,'chưa duyệt: không tải được, nhân viên không tự duyệt');
  const ds=k=>A('tep',{toks:{a:k}})[1].L;ok(ds(a)[0].m.includes(X)&&!JSON.stringify(ds(n)).includes(X),'chủ xem trước nội dung, nhân viên thì không');A('tep',{toks:{a},op:'duyet',id:q.id,y:1});ok(lay(a)[0]===404,'người khác không tải thay');const f=lay()[1];ok(f.s.includes(X)&&!f.s.includes(T1),'được duyệt: tệp có đủ số');ok(lay()[0]===404&&!S.db.prepare('SELECT v FROM kv WHERE k=?').get('tep:'+q.id),'chỉ tải một lần, máy chủ xoá tệp');
  const q2=xin()[1],q3=xin()[1];xin();ok(xin()[0]===429,'tối đa 3 yêu cầu chờ');A('tep',{toks:{a},op:'duyet',id:q2.id,y:0});A('tep',{toks:{a},op:'duyet',id:q3.id,y:1});t+=25*36e5;S.chSweep();ok(ds(a).find(z=>z.id===q2.id).st==='no'&&ds(a).find(z=>z.id===q3.id).st==='het'&&!S.db.prepare('SELECT v FROM kv WHERE k=?').get('tep:'+q3.id),'từ chối hoặc quá 24 giờ: tệp bị xoá');
  // Dịch vụ ngoài
  N.length=0;await A('tt',{toks:{a},op:'dat',on:true,tp:'hn',key:'khoa-1234567'});for(let i=0;i<4;i++){t+=36e5;await A('tt',{toks:{a}})}const B=()=>N.filter(z=>z[0]==='chu'&&/thời tiết|Thời tiết/.test(z[1])),V=()=>A('dv',{toks:{a}})[1].L.find(z=>z.k==='tt');ok(B().length===1&&V().hong&&!/khoa-/.test(JSON.stringify(V())),'thời tiết lỗi 3 lần liền: báo chủ một lần',[N,V()]);
  TT=()=>({ok:true,json:async()=>({daily:{time:['2026-12-28'],precipitation_sum:[1]}})});t+=36e5;await A('tt',{toks:{a}});ok(B().length===2&&/chạy lại/.test(B()[1][1])&&V().n===0,'chạy lại được: báo chủ',N);ok(A('dv',{toks:{a:n}})[0]===403&&A('dv',{})[0]===401,'tình trạng dịch vụ: chỉ chủ xem');
  A('cka',{toks:{a},op:'key'});N.length=0;const hk=()=>S.api('POST','/api/ck',{key:'sai-khoa'},'9.9.9.9');for(let i=0;i<6;i++)hk();ok(N.filter(z=>/Nhận tiền tự động/.test(z[1])).length===1,'ngân hàng gọi sai khoá 5 lần liền: báo chủ một lần',N);
  // Chấm cảnh báo
  const G=()=>A('gl',{toks:{a}})[1].L;put({a},['drivers','D2',{id:'D2',n:'T',ph:'0909555001',veh:'bike',on:true}],['users','0909555001',{ph:'0909555001',n:'T',pays:{wallet:0,tx:[]}}]);const d2=vao('0909555001','d');for(const id of ['VT1','VT2']){put({a},od(id,{uid:'0909555001',sp:'0909555001',s:0,ts:[t],dId:null,drv:null}));put({d:d2},['orders',id,{...O(id),s:1,ts:[t,t],dId:'D2',drv:['T','x','0909555001','D2']}])}
  const L=G().filter(z=>z.k==='tu');ok(L.length===2,'có 2 cảnh báo để chấm',G());A('gl',{toks:{a:n},op:'xong',key:L[0].key,kq:'s'});A('gl',{toks:{a},op:'xong',key:L[1].key,kq:'bậy'});const K=A('gl',{toks:{a},op:'tk'})[1].K.find(z=>z.k==='tu');ok(K.n===2&&K.s===1&&K.d===0&&K.cho===0,'đếm đúng, nhầm theo loại; giá trị lạ không tính',K);S.db.close()}
async function browser5(){console.log('42. Trình duyệt nhân viên + máy chủ thật: máy không nhận số khách');
  const {chromium}=require('playwright'),L=await listen({port:0,static:path.join(__dirname,'..'),otp:'show',push:false}),U=`http://localhost:${L.port}/`,S=L.S;S.admSet('chu','matkhau123','chu');S.admSet('lan','matkhau123','cs');const t=Date.now();
  const ta=S.api('POST','/api/login',{role:'a',u:'chu',pw:'matkhau123'},'')[1].tok,X='0909123001',Y='0912777888',od=(id,x)=>({tbl:'orders',key:id,base:0,rec:{id,uid:X,sn:'An',sp:X,t:t-6e5,manual:true,s:0,ts:[t-6e5],from:'12 Lê Lợi, Quận 1',to:'5 Kim Mã',drops:['5 Kim Mã'],rcv:[{n:'Bình',p:Y}],vid:'bike',total:50000,sub:50000,km:5,lines:[['Cước',50000]],pay:'Tiền mặt',chat:[],...x}});
  S.sync({toks:{a:ta},changes:[{tbl:'users',key:X,base:0,rec:{ph:X,n:'An Khách',t,saved:[],pays:{wallet:0,tx:[],links:[],cards:[]},vouchers:[],inbox:[],chat:[]}},{tbl:'drivers',key:'D1',base:0,rec:{id:'D1',n:'Minh',ph:'0901000001',veh:'bike',plate:'59X1'}},od('VCSO1'),od('VCSO2',{uid:Y,sn:'Bình',sp:Y,rcv:[]})]});
  const b=await chromium.launch(),E=[],until=(p,fn,g,ms=15000)=>p.waitForFunction(fn,g,{timeout:ms,polling:200}).then(()=>true,()=>false);
  try{const c=await b.newContext({viewport:{width:1280,height:900}});await require('./gates-off.js')(c);const a=await c.newPage(),RQ=[];a.on('pageerror',e=>E.push(e.message));a.on('response',async r=>{if(r.url().includes('/api/'))try{RQ.push([r.url(),await r.text()])}catch(e){}});await a.goto(U+'admin.html');await a.waitForTimeout(2500);
    await a.evaluate(()=>{const L=[{t:1,who:'Lan',k:'Khoá khách',obj:'An (0909123001)',b:'',a:'',x:''}];localStorage.setItem('vc_audit',JSON.stringify(L))});
    await a.fill('#pu','lan');await a.fill('#pw','matkhau123');await a.click('#pgo');ok(await until(a,()=>window.VC&&VC.srv&&VC.srv.mk==='1'&&VC.sync.status().ok&&VC.ordersAll().length===2&&!VC.sync.status().pending),'máy nhân viên tự lấy lại dữ liệu đã che',await a.evaluate(()=>[VC.srv.mk,VC.ordersAll().length,VC.sync.status()]));
    const kho=()=>a.evaluate(()=>JSON.stringify({...localStorage}));ok(!/0909123001|0912777888/.test(await kho())&&!RQ.some(r=>/0909123001|0912777888/.test(r[1])),'không có số khách trong bộ nhớ trình duyệt, nhật ký cũ và mọi câu trả lời của máy chủ',RQ.filter(r=>/0909123001|0912777888/.test(r[1])).map(r=>r[0]));
    await a.waitForSelector('#tabs [data-tab="ord"]');await a.click('#tabs [data-tab="ord"]');await a.waitForSelector('#pOrd .xso');let tx=await a.locator('#pOrd').innerText();ok(/0909•••001/.test(tx)&&!/\d{12}/.test(tx),'đơn hiện số đã che, không hiện số tạm dài',tx.match(/\d{12,}/g));
    // Mọi tab: không lộ số tạm dài
    const xau=[];for(const k of await a.locator('#tabs button[data-tab]').evaluateAll(L=>L.filter(x=>x.offsetParent).map(x=>x.dataset.tab))){await a.click(`#tabs [data-tab="${k}"]`);await a.waitForTimeout(500);const s=await a.evaluate(()=>document.body.innerText+[...document.querySelectorAll('input,textarea')].map(x=>x.value).join(' '));const m=s.match(/0\d{18}/g);if(m)xau.push([k,m[0]])}ok(!xau.length,'mọi tab: không thấy số tạm dài',xau);
    await a.click('#tabs [data-tab="ord"]');await a.waitForSelector('#oq');await a.fill('#oq','0909 123 001');ok(await until(a,()=>/VCSO1/.test(document.querySelector('#pOrd').innerText)&&!/VCSO2/.test(document.querySelector('#pOrd').innerText)),'gõ đủ số thì tìm ra đúng đơn');await a.fill('#oq','•');await a.fill('#oq','');
    await a.waitForSelector('#pOrd .xso');await a.locator('#pOrd .xso',{hasText:'0909•••001'}).first().click();ok(await until(a,()=>/0909 123 001/.test(document.querySelector('#pOrd').innerText)&&/0912•••888/.test(document.querySelector('#pOrd').innerText)),'bấm xem: chỉ hiện số đó',await a.locator('#pOrd').innerText());
    ok((S.api('POST','/api/xso',{toks:{a:ta},op:'xem'},'')[1].L[new Date(t+7*36e5).toISOString().slice(0,10)]||{}).lan===1,'máy chủ ghi một lần xem');await a.click('#tabs [data-tab="dash"]');await a.click('#tabs [data-tab="ord"]');ok(await until(a,()=>/0909 123 001/.test(document.querySelector('#pOrd').innerText)),'đã xem thì vẽ lại vẫn hiện');ok(!/0909123001/.test(await kho()),'số đã xem không lưu vào máy');
    ok(await a.evaluate(async()=>{const o=VC.ordersAll().find(x=>x.id==='VCSO2'),B=new Blob([o.uid+',x']);return /^0912•••888,x$/.test(await B.text())}),'tệp tải về có số đã che');
    await a.evaluate(()=>VC.updOrder('VCSO2',o=>{o.sn='Bình sửa'}));ok(await until(a,()=>!VC.sync.status().pending)&&S.dump().tables.orders.VCSO2.uid===Y&&S.dump().tables.orders.VCSO2.sn==='Bình sửa','nhân viên sửa đơn: máy chủ giữ số thật',S.dump().tables.orders.VCSO2);
    const c0=S.xs.tam('0909123001');ok(S.api('POST','/api/xso',{toks:{a:ta},op:'khoa'},'')[0]===200&&await until(a,c=>{const L=window.VC&&VC.srv&&VC.srv.mk==='1.1'&&VC.sync.status().ok?VC.ordersAll():[];return L.length===2&&!JSON.stringify(L).includes(c)&&!JSON.stringify({...localStorage}).includes(c)},c0),'chủ đổi khoá: máy nhân viên tự bỏ số tạm cũ, lấy lại dữ liệu',await a.evaluate(()=>[VC.srv.mk,VC.ordersAll().length]));
    const w=await b.newContext({viewport:{width:1280,height:900}});await require('./gates-off.js')(w);const o=await w.newPage();o.on('pageerror',e=>E.push(e.message));await o.goto(U+'admin.html');await o.waitForTimeout(2500);await o.fill('#pu','chu');await o.fill('#pw','matkhau123');await o.click('#pgo');await o.waitForSelector('#tabs [data-tab="sec"]');await o.click('#tabs [data-tab="sec"]');ok(await until(o,()=>!!document.querySelector('#xtK')&&/Lần đổi gần nhất/.test(document.querySelector('#xtK').innerText)&&/Dịch vụ ngoài/.test((document.querySelector('#xtV')||{}).innerText||'')&&/chưa|số khách bị che/i.test((document.querySelector('#xtC')||{}).innerText||'')),'tab Bảo mật của chủ: nút đổi khoá, thẻ xin tệp, thẻ dịch vụ ngoài',await o.evaluate(()=>['xtK','xtV','xtC'].map(i=>(document.getElementById(i)||{}).innerText)));if(process.env.SHOTS)for(const i of ['xtC','xtV','xsoCard'])await o.locator('#'+i).screenshot({path:process.env.SHOTS+'/43-'+i+'.png'});await w.close();
    S.api('POST','/api/acfg',{toks:{a:ta},set:{xso:false}},'');ok(await until(a,()=>window.VC&&VC.srv&&VC.srv.mk===''&&VC.ordersAll().some(o=>o.uid==='0909123001')),'chủ tắt che: máy nhân viên tự lấy lại số thật');
    // Quán ăn trên máy chủ thật: đăng ký, nhập món có ảnh, chủ duyệt, quán thấy ngay
    {const c=await b.newContext({viewport:{width:390,height:844}}),q=await c.newPage();q.on('pageerror',e=>E.push('quan: '+e.message));q.on('dialog',d=>d.accept());await q.goto(U+'quan.html');await until(q,()=>window.VC&&VC.srv&&VC.srv.on);await q.waitForSelector('#ph');await q.fill('#ph','0909111222');await q.click('#go');await q.waitForSelector('#demoOtp');await q.fill('#otp',await q.textContent('#demoOtp'));await q.waitForSelector('#f_n');
      const PNG={name:'a.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGO4/+IOAAVNAqRW9JQaAAAAAElFTkSuQmCC','base64')};for(const [k,v] of [['n','Bún bò Cô Ba'],['addr','12 Lê Lợi, Quận 1'],['own','Trần Thị Ba'],['bten','ACB'],['bso','123456789'],['bchu','TRAN THI BA']])await q.fill('#f_'+k,v);await q.selectOption('#f_loai','Phở, bún, mì');for(const k of ['img','giay']){await q.setInputFiles(`[data-pic="${k}"]`,PNG);await q.waitForSelector(`#p_${k} img`)}await q.click('#gpM');await q.click('#gpB svg.mpk');await q.check('#dy');await q.click('#gui');
      ok(await until(q,()=>/đang chờ NVC duyệt/.test(document.querySelector('#main').innerText)),'quán đăng ký trên máy chủ thật');await q.click('#nav [data-t="mon"]');await q.click('#them');await q.fill('#mN','Bún bò');await q.fill('#mP','45000');await q.setInputFiles('#mAnh',PNG);await q.waitForSelector('#sheet .pic img');await q.click('#mL');ok(await until(q,()=>{const i=document.querySelector('.di img');return i&&/\/api\/anh\//.test(i.src)&&i.complete&&i.naturalWidth>0}),'ảnh món tải được từ máy chủ');
      const w=await c.newPage();w.on('pageerror',e=>E.push('ql: '+e.message));w.on('dialog',d=>d.accept());await w.setViewportSize({width:1280,height:900});await w.goto(U+'admin.html');await w.waitForSelector('#pu');await w.fill('#pu','chu');await w.fill('#pw','matkhau123');await w.click('#pgo');await w.waitForSelector('#tabs:not(.hide)');await w.click('[data-tab="quan"]');await w.waitForSelector('.qn');await w.click('.qn summary');await w.click('[data-giay]');ok(await until(w,()=>!!document.querySelector('.gy img')),'chủ xem được giấy phép');await w.click('[data-lam="duyet"]');ok(await until(w,()=>/Đang hoạt động/.test(document.querySelector('#pQuan').innerText)),'chủ duyệt quán');
      await q.reload();ok(await until(q,()=>/Quán đang mở|Ngoài giờ mở cửa/.test(document.querySelector('#main').innerText)),'quán vẫn đăng nhập, thấy đã duyệt',await q.evaluate(()=>document.querySelector('#main').innerText));
      // Đặt món trên máy chủ thật: chủ bật mục, khách chưa đăng nhập xem quán, đăng nhập rồi đặt, quán nhận, tiền về, tài xế thấy đơn, giao xong, chấm điểm
      ok(await q.evaluate(async()=>{const {q}=await VC.srv.qn({op:'xem'}),x={...q,hrs:q.hrs.map(()=>[[0,1439]])};delete x.img;delete x.giay;return (await VC.srv.qn({op:'luu',x})).ok}),'quán đổi giờ mở cả ngày');await w.check('#qcM');await w.click('#qcL');ok(await until(w,()=>/Khách đang đặt được đồ ăn/.test(document.querySelector('#pQuan').innerText)),'chủ bật mục Đồ ăn');
      const g=await q.evaluate(async()=>(await VC.srv.qn({op:'xem'})).q.gp),cc=await b.newContext({viewport:{width:390,height:844},geolocation:{latitude:g[0]+.01,longitude:g[1]},permissions:['geolocation']});await cc.addInitScript(()=>localStorage.setItem('vc_tour_c','1'));const k=await cc.newPage();k.on('pageerror',e=>E.push('khách ăn: '+e.message));k.on('dialog',d=>d.accept());await k.goto(U+'index.html');
      ok(await until(k,()=>{const e=document.querySelector('[data-svc=food]');return e&&!e.classList.contains('hide')}),'khách thấy ô Đồ ăn');await k.click('[data-svc=food]');await k.waitForSelector('.da-q');await k.click('[data-da="dc"]');await k.fill('#daA','5 Hàm Nghi, Quận 1');await k.click('#daV');await until(k,()=>/Đã ghim/.test(document.querySelector('#daW').textContent));await k.click('#daX');await k.waitForSelector('.da-q .da-ok');await k.click('.da-q');ok(await until(k,()=>{const i=document.querySelector('.da-m img');return i&&i.complete&&i.naturalWidth>0}),'khách chưa đăng nhập xem được thực đơn có ảnh');
      await k.click('.da-m');await k.click('#daOk');await k.click('.da-bar');await k.waitForSelector('[data-da="dat"]:not([disabled])');await k.click('[data-da="dat"]');await k.fill('#lgPh','0977000111');await k.click('#lgGo');await k.waitForSelector('#demoOtp');await k.fill('#otpIn',await k.textContent('#demoOtp'));await k.waitForSelector('#suN');await k.fill('#suN','Lan');await k.click('#suGo');await until(k,()=>document.querySelector('#sheet').classList.contains('hide')&&/0977000111/.test((document.querySelector('#daP')||{}).value||''));await k.waitForSelector('[data-da="dat"]:not([disabled])');await k.click('[data-da="dat"]');
      ok(await until(k,()=>/Quán đang xem đơn/.test(document.querySelector('#daBox').innerText)),'đăng nhập rồi đặt món, mở trang theo dõi',await k.evaluate(async()=>[document.querySelector('#daB').innerText.slice(-300),[...document.querySelectorAll('[role=status],.toast,#toast')].map(e=>e.innerText).join('|').slice(0,400),VC.sync.status()]));const D=()=>Object.values(S.dump().tables.orders).find(o=>o.fd),id=D().id;await q.reload();ok(await until(q,()=>!!document.querySelector('[data-nhan]')),'quán mở ra thấy đơn mới');await q.click('[data-nhan][data-p="10"]');ok(await until(k,()=>!/Quán đang xem đơn/.test(document.querySelector('#daBox').innerText),null,20000)&&await k.evaluate(()=>document.querySelector('#qrBox').classList.contains('hide'))&&D().pay==='Người nhận trả','quán nhận: máy khách tự cập nhật, không có mã chuyển tiền cho công ty');
      ok(await until(q,()=>!!document.querySelector('[data-xong]'),null,20000),'quán làm món ngay, không chờ tiền');await q.click('[data-xong]');ok(await until(k,()=>/Món đã xong/.test(document.querySelector('#daBox').innerText),null,20000),'món xong: máy khách tự cập nhật');
      await w.evaluate(id=>VC.updOrder(id,o=>{const t=Date.now();o.s=4;o.dId='D1';o.drv=['Minh','59-X1 234.56','0901000001','D1'];o.ts=[o.t,t,t,t,t];o.okd=[true]}),id);await k.waitForSelector('#daSg',{timeout:20000});await k.click('[data-ds="5"]');await k.click('#daSg');ok(await until(k,()=>/Bạn chấm quán/.test(document.querySelector('#daBox').innerText))&&D().fd.sao.s===5,'giao xong: khách chấm điểm quán');await cc.close();
      await q.click('#nav [data-t="hoso"]');await q.click('#ra');ok(await until(q,()=>!!document.querySelector('#ph'))&&S.db.prepare("SELECT COUNT(*) n FROM sess WHERE role='q'").get().n===0,'quán đăng xuất: thẻ trên máy chủ bị huỷ');await c.close()}
  }finally{await b.close();await L.close()}ok(E.length===0,'không có lỗi JavaScript trên trang',E)}
// Đồ ăn: tài khoản quán, hồ sơ, thực đơn, duyệt
async function quanAn(){console.log('43. Đồ ăn: quán đăng ký, thực đơn, duyệt');const KT=require('../vc-quan-kt.js'),EN=require('../server/nvc-en.js');let t=Date.UTC(2026,11,28,3);const PS=[],S=makeServer({file:':memory:',otp:'show',now:()=>t,onPush:(w,d)=>PS.push([w,d])}),A=(p,b,ip)=>S.api('POST','/api/'+p,b,ip||'7.7.7.7');
  for(const [u,r] of [['chu','chu'],['lan','cs'],['kt1','kt'],['dp1','dp']])S.admSet(u,'matkhau123',r);const a=u=>A('login',{role:'a',u,pw:'matkhau123'})[1].tok,ta=a('chu'),tl=a('lan'),tk=a('kt1'),td=a('dp1');
  const vao=ph=>A('login',{ph,role:'q',code:A('otp',{ph,role:'q'})[1].demo})[1].tok,q1=vao('0909111222'),q2=vao('0909111333'),q=(tok,op,b)=>A('quan',{toks:{q:tok},op,...b}),m=(tok,op,b)=>A('quan',{toks:{a:tok},ql:1,op,...b});
  const px='data:image/png;base64,',anh=c=>px+Buffer.from(c.repeat(40)).toString('base64'),H=[0,1,2,3,4,5,6].map(()=>[[480,1260]]),X={n:'Cơm tấm <b>Ba Ghiền</b>',own:'Nguyễn Văn Ba',addr:'84 Đặng Văn Ngữ, Phú Nhuận',gp:[10.7942,106.6725],loai:'Cơm',mota:'',hrs:H,bank:{ten:'Vietcombank',so:'0071 000 123456',chu:'NGUYEN VAN BA'},mst:'',img:anh('a'),giay:anh('g')};
  ok(q(q1,'xem')[1].q===null&&q(q1,'xem')[1].cfg.pct===15&&A('quan',{op:'xem'})[0]===401&&A('quan',{toks:{q:ta},op:'xem'})[0]===401&&q(q1,'mon',{x:{n:'Cơm',p:40000}})[0]===404,'số chưa có quán: đăng nhập được, chưa có gì; không có thẻ quán thì bị chặn');
  // Dữ liệu sai bị trả lại đúng ô
  const sai=[['n',{n:'x'}],['own',{own:''}],['addr',{addr:'84'}],['gp',{gp:null}],['gp',{gp:[1,2]}],['loai',{loai:'Lạ'}],['hrs',{hrs:H.map(()=>[])}],['hrs',{hrs:H.map(()=>[[480,900],[800,1000]])}],['hrs',{hrs:H.map(()=>[[480,1500]])}],['hrs',{hrs:'x'}],['bank',{bank:{ten:'VCB',so:'1',chu:'A B'}}],['mst',{mst:'123'}],['img',{img:''}]].map(([k,x])=>[k,q(q1,'dk',{x:{...X,...x},dy:15})[1].bad]);
  ok(sai.every(([k,b])=>k===b),'hồ sơ thiếu hoặc sai: báo đúng ô',sai);ok(q(q1,'dk',{x:X})[1].err==='dy'&&q(q1,'dk',{x:X,dy:10})[1].err==='dy'&&q(q1,'dk',{x:{...X,img:'data:text/html;base64,AAAA'},dy:15})[1].err==='anh','chưa đồng ý đúng mức phí hoặc ảnh không phải ảnh: không nhận');
  const r1=q(q1,'dk',{x:{...X,st:'ok',pct:0,ph:'0999999999',menu:[{n:'lậu'}]},dy:15})[1].q;ok(r1.id==='Q1'&&r1.st==='cho'&&r1.pct===15&&r1.ph==='0909111222'&&!r1.menu.length&&r1.dy.pct===15&&!/[<>]/.test(r1.n)&&r1.bank.so==='0071000123456'&&r1.giay===1,'đăng ký: chờ duyệt, quán không tự đặt được trạng thái, phần trăm, số điện thoại',r1);
  ok(q(q1,'dk',{x:X,dy:15})[1].err==='exists'&&PS.some(([w,d])=>w==='adm'&&/Quán ăn chờ duyệt/.test(d.title)),'mỗi số một quán; quản trị nhận thông báo');
  // Thực đơn: thêm, sửa, tắt, xoá
  const d1=q(q1,'mon',{x:{n:'Cơm sườn',p:45000,g:'Cơm phần',img:anh('s')}})[1].q.menu[0];q(q1,'mon',{x:{n:'Trà đá',p:5000,g:'Nước'}});ok(d1.id==='M1'&&d1.img&&!/^data/.test(d1.img)&&['n','p','p','p'].join()===[{n:'',p:45000},{n:'Cơm',p:500},{n:'Cơm',p:45050},{n:'Cơm',p:'x'}].map(x=>q(q1,'mon',{x})[1].bad).join(),'thêm món; tên trống, giá sai thì trả lại');
  let z=q(q1,'mon',{id:'M1',x:{n:'Cơm sườn bì',p:50000,g:'Cơm phần'}})[1].q.menu[0];ok(z.p===50000&&z.img===d1.img&&q(q1,'mon',{id:'M9',x:{n:'Món',p:5000}})[0]===404,'sửa món giữ ảnh cũ');
  z=q(q1,'het',{id:'M1',k:'nay'})[1].q.menu[0];ok(KT.het(z,t)&&!KT.het(z,z.het)&&new Date(z.het+7*36e5).toISOString().slice(0,16)==='2026-12-29T00:00','hết hôm nay: 0 giờ mai tự bán lại',z);z=q(q1,'het',{id:'M1',k:'lau'})[1].q.menu[0];ok(KT.het(z,t+9e10)&&!q(q1,'het',{id:'M1',k:'con'})[1].q.menu[0].het&&q(q1,'het',{id:'M1',k:'?'})[0]===400,'hết lâu dài tới khi bật lại');
  // Quyền
  ok(q(q2,'mon',{id:'M1',x:{n:'Phá',p:1000}})[0]===404&&q(q2,'xem')[1].q===null&&m(q1,'ds')[0]===401&&A('quan',{toks:{q:q1},ql:1,op:'duyet',id:'Q1'})[0]===401,'quán khác không sửa được, quán không tự duyệt được');
  const L=m(tl,'ds')[1].L[0],K=m(tk,'ds')[1].L[0];ok(L&&!L.bank&&L.ph==='0909111222'&&K.bank.chu&&m(td,'ds')[0]===403&&['duyet','no','khoa','pct','cfg'].every(o=>m(tl,o,{id:'Q1',why:'abc',pct:1,ky:'tuan'})[0]===403&&m(tk,o,{id:'Q1',why:'abc',pct:1,ky:'tuan'})[0]===403),'chăm sóc khách xem được trừ tài khoản ngân hàng, kế toán xem được tài khoản, điều phối không vào; chỉ chủ được duyệt',L);
  ok(m(tl,'giay',{id:'Q1'})[1].d===X.giay&&q(q1,'giay')[1].d===X.giay&&q(q2,'giay')[0]===404,'giấy phép: quán và quản trị xem được');
  // Trả lại, gửi lại, duyệt
  ok(m(ta,'no',{id:'Q1',why:''})[1].err==='why'&&m(ta,'no',{id:'Q1',why:'Ảnh mặt tiền mờ'})[1].q.st==='no'&&PS.some(([w,d])=>w==='q:0909111222'&&d.body==='Ảnh mặt tiền mờ'),'trả lại phải ghi lý do, quán nhận thông báo');
  ok(q(q1,'gui')[1].q.st==='cho'&&!q(q1,'xem')[1].q.why&&q(q1,'gui')[0]===409&&m(ta,'duyet',{id:'Q1'})[1].q.st==='ok'&&m(ta,'duyet',{id:'Q1'})[0]===409,'gửi lại rồi duyệt');
  const mo=()=>KT.mo(q(q1,'xem')[1].q,t);ok(mo().mo,'trong giờ, có món: quán mở');q(q1,'nghi',{k:'30'});ok(mo().ly==='nghi');t+=31*6e4;ok(mo().mo,'tạm nghỉ 30 phút: hết giờ tự mở lại');q(q1,'nghi',{k:'lau'});ok(mo().ly==='nghi'&&(q(q1,'nghi',{k:'mo'}),mo().mo),'nghỉ tới khi bấm mở lại');
  for(const i of ['M1','M2'])q(q1,'het',{id:i,k:'lau'});ok(mo().ly==='mon','hết sạch món: không nhận đơn');q(q1,'het',{id:'M1',k:'con'});
  const g=(hrs,iso)=>KT.mo({st:'ok',hrs,menu:[{}]},Date.parse(iso+'+07:00')),D=H.map(()=>[[1080,120]]),E=H.map((_,i)=>i===1?[[360,600],[960,1260]]:[]);
  ok(g(D,'2026-12-28T01:30').mo&&!g(D,'2026-12-28T02:00').mo&&g(D,'2026-12-28T18:00').mo&&g(E,'2026-12-28T09:59').mo&&g(E,'2026-12-28T10:00').luc==='16:00'&&g(E,'2026-12-28T10:00').nay&&g(E,'2026-12-28T21:00').thu===1&&!g(E,'2026-12-28T21:00').nay&&!g(E,'2026-12-29T09:00').mo,'bán qua đêm, hai ca, báo đúng giờ mở lại',[g(E,'2026-12-28T10:00'),g(E,'2026-12-28T21:00')]);
  // Đổi tài khoản nhận tiền phải báo quản trị
  PS.length=0;q(q1,'luu',{x:{...X,img:undefined,giay:undefined}});ok(!PS.length&&q(q1,'xem')[1].q.img===r1.img,'lưu không đổi gì: không báo, giữ ảnh cũ');const l=q(q1,'luu',{x:{...X,img:undefined,giay:undefined,bank:{...X.bank,so:'999999999'},pct:0,st:'cho'}})[1].q;ok(l.st==='ok'&&l.pct===15&&l.menu.length===2&&PS.some(([w,d])=>w==='adm'&&/đổi tài khoản/.test(d.title)),'đổi tài khoản nhận tiền: báo quản trị, không đổi được phần trăm',PS);
  ok(m(ta,'pct',{id:'Q1',pct:12.5,ky:'ngay'})[1].q.pct===12.5&&[51,-1,'x'].every(p=>m(ta,'pct',{id:'Q1',pct:p,ky:'ngay'})[0]===400)&&m(ta,'pct',{id:'Q1',pct:5,ky:'?'})[0]===400&&PS.some(([w,d])=>d.body==='Phí 12,5% tiền món · Trả tiền: Mỗi ngày'),'chủ đổi phần trăm từng quán, quán được báo',PS);
  ok(m(ta,'khoa',{id:'Q1',why:'Khách ngộ độc'})[1].q.st==='khoa'&&q(q1,'mon',{x:{n:'Cơm',p:40000}})[1].err==='khoa'&&q(q1,'xem')[1].q.why==='Khách ngộ độc'&&!mo().mo&&m(ta,'mokhoa',{id:'Q1'})[1].q.st==='ok'&&!q(q1,'xem')[1].q.why,'khoá: quán không sửa được gì; mở khoá về trạng thái cũ');
  const VI=/[àáảãạăâđèéẻẽẹêìíỉĩịòóỏõọôơùúủũụưỳýỷỹỵ]/i,T=PS.filter(([w,d])=>w[0]==='q'&&d.body!=='Khách ngộ độc').flatMap(([,d])=>[d.title,d.body]).concat('✅ Quán của bạn đã được duyệt','📝 Hồ sơ quán cần sửa');ok(T.length>4&&T.every(s=>EN.tr(s)&&!VI.test(EN.tr(s))),'thông báo cho quán có bản tiếng Anh',T.filter(s=>!EN.tr(s)));
  ok(m(ta,'cfg',{pct:20,ky:'tuan',dk:0})[1].cfg.pct===20&&q(q2,'dk',{x:X,dy:20})[1].err==='off'&&q(q1,'xem')[1].q.pct===12.5,'cài đặt chung: ngưng nhận quán mới, không đổi quán đã có');
  // Ảnh công khai qua đường dẫn, giấy phép thì không; dọn ảnh không xoá ảnh quán
  const doc=S.db.prepare('SELECT rec FROM quan').get(),R=JSON.parse(doc.rec);t+=3*864e5;S.mediaSweep(t);const V=await listen({server:S,port:0}),gg=k=>fetch(`http://127.0.0.1:${V.port}/api/anh/${k}`),h1=await gg(R.img),h2=await gg(R.giay),h3=await gg('x');
  ok(h1.status===200&&h1.headers.get('content-type')==='image/png'&&/immutable/.test(h1.headers.get('cache-control'))&&Buffer.from(await h1.arrayBuffer()).toString()==='a'.repeat(40)&&h2.status===404&&h3.status===404&&q(q1,'giay')[1].d===X.giay,'ảnh quán mở được bằng đường dẫn, giấy phép thì không; dọn ảnh cũ vẫn giữ ảnh quán',[h1.status,h2.status]);await V.close();
  // Đăng xuất hết quyền; thẻ quán không đọc được dữ liệu khác
  ok(A('m',{toks:{q:q1},k:[R.giay]})[0]===401&&S.sync({toks:{q:q1},changes:[],since:0})[1].changes.length===0,'thẻ quán không đọc được ảnh, dữ liệu của phần khác');A('logout',{tok:q1});ok(q(q1,'xem')[0]===401,'đăng xuất xong thì hết quyền');
  ok(S.db.prepare("SELECT COUNT(*) n FROM log WHERE what IN ('Quán đăng ký','Duyệt quán','Trả lại hồ sơ quán','Khoá quán','Mở khoá quán','Đổi phần trăm quán','Quán sửa hồ sơ','Đổi cài đặt quán ăn')").get().n>=8,'mọi việc có ghi nhật ký');S.db.close()}
// Cửa hàng: dùng chung hồ sơ, đơn, sổ tiền với Đồ ăn; thêm cách chuyển khoản trước thẳng cho cửa hàng
async function cuaHang(){console.log('45b. Cửa hàng: trả trước, trả khi nhận, hết hàng, hoàn tiền');let t=Date.UTC(2026,11,28,3);const PS=[],ALL=[],S=makeServer({file:':memory:',otp:'show',now:()=>t,onPush:(w,d)=>{PS.push([w,d]);ALL.push([w,d])}}),A=(p,b,ip)=>S.api('POST','/api/'+p,b,ip||'7.7.7.7'),co=(w,re)=>PS.some(([k,d])=>k===w&&re.test(d.title+' '+d.body));
  for(const [u,r] of [['chu','chu'],['kt1','kt']])S.admSet(u,'matkhau123',r);const a=u=>A('login',{role:'a',u,pw:'matkhau123'})[1].tok,ta=a('chu'),tk=a('kt1'),vao=(ph,role)=>A('login',{ph,role,code:A('otp',{ph,role})[1].demo})[1].tok;
  const sy=(toks,changes=[],since=0)=>S.sync({toks,changes,since})[1],lay=id=>{const c=sy({a:ta}).changes.find(c=>c.tbl==='orders'&&c.key===id);return c?{...c.rec,sv:c.sv}:null},ghi=(toks,o)=>{const {sv,...x}=o;return sy(toks,[{tbl:'orders',key:o.id,rec:x,base:(lay(o.id)||{}).sv||0}])};
  S.sync({toks:{a:ta},changes:[{tbl:'drivers',key:'D1',rec:{id:'D1',n:'Minh',ph:'0901000001',plate:'59-X1 234.56',veh:'bike',on:true}}],since:0});
  const q1=vao('0909111222','q'),q2=vao('0909111333','q'),c1=vao('0912345678','c'),c2=vao('0912345679','c'),d1=vao('0901000001','d'),q=(tok,op,b)=>A('quan',{toks:{q:tok},op,...b}),m=(op,b)=>A('quan',{toks:{a:ta},ql:1,op,...b}),k=(tok,op,b)=>A('do-an',{toks:tok?{c:tok}:{},op,...b}),n=(tok,op,b)=>A('do-an',{toks:{q:tok},qn:1,op,...b}),ad=(tok,op,b)=>A('do-an',{toks:{a:tok},ad:1,op,...b}),H=()=>S.api('GET','/api/health',null,'1')[1];
  for(const [tok,ph,u] of [[c1,'0912345678','Lan'],[c2,'0912345679','Tý']])S.sync({toks:{c:tok},changes:[{tbl:'users',key:ph,rec:{ph,n:u,pays:{}}}],since:0});
  const anh='data:image/png;base64,'+Buffer.from('a'.repeat(40)).toString('base64'),X={n:'Tạp hoá Ba',own:'Ba',addr:'84 Đặng Văn Ngữ, Phú Nhuận',gp:[10.79,106.67],loai:'Tạp hoá',hrs:[0,1,2,3,4,5,6].map(()=>[[480,1260]]),bank:{ten:'Vietcombank',so:'0071000123456',chu:'BA'},img:anh},P=[10.8,106.68];
  ok(q(q1,'dk',{x:X,dy:15})[1].err==='dy'&&q(q1,'dk',{x:X,dy:5})[1].q.pct===5&&q(q2,'dk',{x:{...X,n:'Cơm Ba',loai:'Cơm'},dy:15})[1].q.pct===15,'cửa hàng đồng ý phí 5%, quán ăn vẫn 15%');m('duyet',{id:'Q1'});m('duyet',{id:'Q2'});
  ok(q(q1,'luu',{x:{...X,loai:'Cơm',img:undefined}})[1].bad==='loai'&&q(q1,'luu',{x:{...X,loai:'Siêu thị nhỏ',img:undefined}})[0]===200,'cửa hàng không tự đổi thành quán ăn');
  q(q1,'mon',{x:{n:'Dầu ăn',p:50000,g:'Gia vị'}});q(q1,'mon',{x:{n:'Gạo 5 kg',p:150000,g:'Gạo'}});q(q2,'mon',{x:{n:'Cơm',p:50000}});
  m('cfg',{pct:15,ky:'tuan',dk:1,kh:1});ok(!H().ch&&H().da===1&&(await k('','ds',{p:P,ch:1}))[1].err==='tat'&&(await k('','xem',{q:'Q1'}))[1].err==='tat'&&(await k('','ds',{p:P}))[1].L.map(x=>x.id).join()==='Q2','bật Đồ ăn không mở Cửa hàng, hai danh sách tách riêng');
  ok(A('quan',{toks:{a:tk},ql:1,op:'cfgch',pct:5,tm:3e5,ck:2e6,kh:1})[0]===403&&m('cfgch',{pct:5,tm:3e5,ck:9e6,kh:1})[0]===400&&m('cfgch',{pct:5,tm:3e5,ck:2e6,kh:1})[1].cfg.chKh===1&&H().ch===1&&m('cfg',{pct:15,ky:'tuan',dk:1,kh:1})[1].cfg.chKh===1,'chỉ chủ bật Cửa hàng; lưu cài đặt đồ ăn không làm tắt');
  const ds=(await k('','ds',{p:P,ch:1}))[1];ok(ds.L.map(x=>x.id).join()==='Q1'&&!/0071|0909|"bank"/.test(JSON.stringify([ds,(await k('','xem',{q:'Q1',p:P}))[1]])),'khách thấy cửa hàng, không lộ tài khoản, số điện thoại');
  const M=(x,y)=>[{id:'M1',sl:x},...(y?[{id:'M2',sl:y}]:[])],gia=async(M)=>(await k(c1,'gia',{q:'Q1',M,p:P}))[1],dat=async(tok,M,x)=>{t+=3e3;const g=(await k(tok,'gia',{q:'Q1',M,p:P}))[1];return (await k(tok,'dat',{q:'Q1',M,p:P,a:'12 Lê Lợi',tong:g.tong,...x}))[1]};
  let g=await gia(M(2,2));ok(g.tien===400000&&!g.tm&&g.ck===1&&(await dat(c1,M(2,2))).err==='tm'&&(await dat(c1,M(2,14),{tr:1})).err==='ck'&&(await k('','gia',{q:'Q2',M:[{id:'M1',sl:1}],p:P}))[1].ck===undefined,'trên 300.000 đ phải trả trước, trả trước tối đa 2.000.000 đ',g);
  const thay=()=>sy({d:d1}).changes.filter(c=>c.tbl==='orders'&&c.rec&&c.rec.fd).map(c=>c.rec);
  let o=(await dat(c1,M(2,2),{tr:1})).o;const id=o.id;ok(o.fd.tr===1&&!o.fd.tm&&!o.fd.tq&&!o.fd.ck&&o.total===g.ship&&!thay().length&&(await k(c1,'bao',{id}))[0]===409,'đặt trả trước: chưa có tài khoản, tài xế chưa thấy');
  PS.length=0;ok(n(q1,'nhan',{id,phut:15,bo:[0,1]})[1].err==='bo'&&n(q1,'nhan',{id,phut:15,bo:[5]})[1].err==='bo'&&n(q1,'nhan',{id,phut:15,bo:[0]})[1].o.tien===300000,'hết dầu ăn: bỏ ra, máy chủ tính lại tiền, không bỏ được hết');
  let z=sy({c:c1}).changes.find(c=>c.key===id).rec;ok(z.fd.ck.so==='0071000123456'&&z.fd.bo.join()==='Dầu ăn'&&/300\.000/.test(JSON.stringify(PS))&&!thay().length&&n(q1,'xong',{id})[0]===409,'khách thấy tài khoản cửa hàng; chưa có tiền thì chưa gọi tài xế',z.fd);
  ghi({c:c1},{...lay(id),fd:{...lay(id).fd,tm:1,trT:t}});ok(!lay(id).fd.tm,'khách không tự ghi đã nhận tiền');
  ok((await k(c2,'bao',{id}))[0]===404&&(await k(c1,'bao',{id}))[0]===200&&(await k(c1,'bao',{id}))[0]===409&&co('q:0909111222',/Khách báo đã chuyển 300\.000/)&&!thay().length,'khách báo đã chuyển: cửa hàng được nhắc, tài xế vẫn chưa thấy');
  ghi({c:c1},{...lay(id),cancel:{t,by:'Khách',why:'Đổi ý'}});t+=16*6e4;S.daQuet();ok(!lay(id).cancel&&co('adm',/chưa xác nhận tiền/),'đã báo chuyển: khách không tự huỷ, đơn không tự huỷ, NVC được báo');
  PS.length=0;ok(n(q2,'ckve',{id})[0]===404&&n(q1,'ckve',{id})[1].o.paid>0&&n(q1,'ckve',{id})[0]===409&&thay().length===1&&co('c:0912345678',/đã nhận được tiền/),'cửa hàng xác nhận tiền: tài xế mới thấy đơn');
  ok(!JSON.stringify(thay()).includes('0071000123456')&&n(q1,'don')[1].L[0].tq===undefined,'tài xế không thấy tài khoản cửa hàng');
  z=lay(id);ghi({d:d1},{...z,s:1,dId:'D1',drv:['Minh','59-X1 234.56','0901000001','D1'],ts:[z.t,t]});n(q1,'xong',{id});z=lay(id);ghi({d:d1},{...z,s:4,ts:[z.t,t,t,t,t],okd:[true]});
  const T=A('do-an',{toks:{q:q1},qn:1,op:'tien'})[1];ok(T.tong===-15000,'giao xong: cửa hàng chỉ nợ phí 5% tiền hàng thật bán',T.tong);
  // Trả khi nhận: như đồ ăn
  o=(await dat(c1,M(1))).o;ok(o.fd.tm===1&&o.fd.tq===1&&o.fd.ch===1&&n(q1,'nhan',{id:o.id,phut:10})[1].o.st==='lam'&&thay().some(x=>x.id===o.id)&&!lay(o.id).fd.ck,'trả khi nhận: cửa hàng nhận là gọi tài xế');ghi({a:ta},{...lay(o.id),cancel:{t,by:'NVC',why:'Thử'}});ok(!ad(ta,'ds')[1].HS.length,'huỷ đơn trả khi nhận: không có gì để hoàn');
  // Muốn đủ hàng
  o=(await dat(c1,M(1,1),{tr:1,hh:'huy'})).o;ok(n(q1,'nhan',{id:o.id,phut:10,bo:[0]})[1].err==='bo','khách muốn đủ hàng: cửa hàng không bỏ bớt được');n(q1,'nhan',{id:o.id,phut:10});
  t+=16*6e4;S.daQuet();ok(/chuyển khoản/.test(lay(o.id).cancel.why)&&!ad(ta,'ds')[1].HS.length&&(await k(c1,'bao',{id:o.id}))[0]===200&&ad(ta,'ds')[1].HS.length===1&&n(q1,'don')[1].L.find(x=>x.id===o.id).ho===1,'quá 15 phút tự huỷ; lỡ chuyển rồi vẫn báo được để cửa hàng hoàn');
  PS.length=0;t+=25*36e5;S.daQuet();S.daQuet();ok(PS.filter(([w,d])=>w==='adm'&&/chưa hoàn tiền/.test(d.title)).length===1&&n(q1,'hoan',{id:o.id})[1].o.hs.k==='da'&&n(q1,'hoan',{id:o.id})[0]===409&&!ad(ta,'ds')[1].HS.length&&co('c:0912345678',/đã hoàn/),'quá 24 giờ chưa hoàn: nhắc một lần; hoàn xong báo khách');
  o=(await dat(c2,M(1),{tr:1})).o;n(q1,'nhan',{id:o.id,phut:10});await k(c2,'bao',{id:o.id});ok(n(q1,'huy',{id:o.id,why:'Không thấy tiền về',ko:1})[1].o.hs.k==='ko'&&lay(o.id).cancel.by==='Cửa hàng'&&!ad(ta,'ds')[1].HS.length,'không thấy tiền về: huỷ, không phải hoàn');
  o=(await dat(c2,M(1),{tr:1})).o;n(q1,'nhan',{id:o.id,phut:10});n(q1,'ckve',{id:o.id});n(q1,'huy',{id:o.id,why:'Hết hàng',ko:1});ok(ad(ta,'ds')[1].HS.length===1,'đã nhận tiền rồi huỷ: bắt buộc hoàn, không khai là chưa nhận được');// Thông báo cho khách, cửa hàng dùng tiếng Anh
  const EN=require('../server/nvc-en.js'),T2=ALL.filter(([w])=>/^[qc]:/.test(w)).flatMap(([,d])=>[d.title,d.body]).filter(s=>!/Hết hàng|Thử|Không thấy tiền về/.test(s)),sot=T2.filter(s=>!EN.tr(s));ok(T2.length>15&&!sot.length,'thông báo cửa hàng có bản tiếng Anh',[...new Set(sot)]);
S.db.close()}
// Đồ ăn đợt 2: khách đặt, quán nhận, trả tiền, tài xế lấy và giao, chấm điểm
async function datMon(){console.log('44. Đồ ăn: khách đặt món, quán nhận, tài xế giao');const EN=require('../server/nvc-en.js');let t=Date.UTC(2026,11,28,3);const PS=[],TB=[],S=makeServer({file:':memory:',otp:'show',now:()=>t,onPush:(w,d)=>{PS.push([w,d]);TB.push([w,d])}}),A=(p,b,ip)=>S.api('POST','/api/'+p,b,ip||'7.7.7.7'),co=(w,re)=>PS.some(([k,d])=>k===w&&re.test(d.title+' '+d.body));
  for(const [u,r] of [['chu','chu'],['lan','cs'],['kt1','kt'],['dp1','dp']])S.admSet(u,'matkhau123',r);const a=u=>A('login',{role:'a',u,pw:'matkhau123'})[1].tok,tl=a('lan'),tk=a('kt1'),td=a('dp1'),vao=(ph,role)=>A('login',{ph,role,code:A('otp',{ph,role})[1].demo})[1].tok;;let ta=a('chu');
  const sy=(toks,changes=[],since=0)=>S.sync({toks,changes,since})[1],ghi=(toks,o)=>sy(toks,[{tbl:'orders',key:o.id,rec:o,base:(lay(o.id)||{}).sv||0}]),lay=id=>{const c=sy({a:ta}).changes.find(c=>c.tbl==='orders'&&c.key===id);return c?{...c.rec,sv:c.sv}:null},sach=o=>{const {sv,...x}=o;return x};
  S.sync({toks:{a:ta},changes:[{tbl:'drivers',key:'D1',rec:{id:'D1',n:'Minh',ph:'0901000001',plate:'59-X1 234.56',veh:'bike',on:true}}],since:0});
  const q1=vao('0909111222','q'),q2=vao('0909111333','q'),c1=vao('0912345678','c'),c2=vao('0912345679','c'),d1=vao('0901000001','d'),q=(tok,op,b)=>A('quan',{toks:{q:tok},op,...b}),m=(op,b)=>A('quan',{toks:{a:ta},ql:1,op,...b}),k=(tok,op,b)=>A('do-an',{toks:tok?{c:tok}:{},op,...b}),n=(tok,op,b)=>A('do-an',{toks:{q:tok},qn:1,op,...b}),ad=(tok,op,b)=>A('do-an',{toks:{a:tok},ad:1,op,...b});
  for(const [tok,ph,u] of [[c1,'0912345678','Lan'],[c2,'0912345679','Tý']])S.sync({toks:{c:tok},changes:[{tbl:'users',key:ph,rec:{ph,n:u,pays:{}}}],since:0});
  const anh='data:image/png;base64,'+Buffer.from('a'.repeat(40)).toString('base64'),H=[0,1,2,3,4,5,6].map(()=>[[480,1260]]),X={n:'Cơm Ba',own:'Ba',addr:'84 Đặng Văn Ngữ, Phú Nhuận',gp:[10.79,106.67],loai:'Cơm',hrs:H,bank:{ten:'VCB',so:'0071000123456',chu:'BA'},img:anh},P=[10.8,106.68];
  for(const tok of [q1,q2])q(tok,'dk',{x:X,dy:15});m('duyet',{id:'Q1'});m('duyet',{id:'Q2'});
  ok([{cb:[{n:'',p:0}]},{cb:[{n:'L',p:50}]},{cb:[{n:'L',p:0},{n:'L',p:0}]},{tc:'x'}].every(x=>q(q1,'mon',{x:{n:'Cơm',p:40000,...x}})[1].err==='form'),'lựa chọn món sai: trả lại');
  q(q1,'mon',{x:{n:'Cơm sườn',p:40000,g:'Cơm',cb:[{n:'Vừa',p:0},{n:'Lớn',p:10000}],tc:[{n:'Trứng',p:5000},{n:'Chả',p:8000}]}});q(q1,'mon',{x:{n:'Trà đá',p:5000,g:'Nước'}});q(q2,'mon',{x:{n:'Phở',p:50000}});
  ok((await k('','ds',{p:P}))[1].err==='tat'&&!S.api('GET','/api/health',null,'1')[1].da&&(await k(c1,'dat',{q:'Q1'}))[0]===403,'chủ chưa bật: khách không xem, không đặt được');m('cfg',{pct:15,ky:'tuan',dk:1,kh:1,xa:10});ok(S.api('GET','/api/health',null,'1')[1].da===1&&m('cfg',{pct:15,ky:'tuan',dk:1})[1].cfg.kh===1&&m('cfg',{pct:15,ky:'tuan',dk:1,xa:99})[0]===400,'chủ bật mục Đồ ăn');
  const L=(await k('','ds',{p:P}))[1].L;ok(L.length===2&&L[0].mo.mo&&L[0].km>1&&L[0].ship>0&&!/0909|0071|"pct"|"bank"/.test(JSON.stringify([L,(await k('','xem',{q:'Q1',p:P}))[1]]))&&!(await k('','ds',{p:[11.5,107.5]}))[1].L.length,'danh sách quán gần khách, không lộ số điện thoại, tài khoản, phần trăm',L[0]);
  const M=[{id:'M1',sl:2,cb:'Lớn',tc:['Trứng'],gc:'ít cơm',p:1},{id:'M2',sl:1}],g=(await k('','gia',{q:'Q1',M,p:P}))[1];ok(g.tien===115000&&g.tong===g.tien+g.ship&&(await k('','gia',{q:'Q1',M:[{id:'M1',sl:1}],p:P}))[1].err==='doi'&&(await k('','gia',{q:'Q1',M:[{id:'M1',sl:0,cb:'Vừa'}],p:P}))[1].err==='gio'&&(await k('','gia',{q:'Q1',M:[{id:'M2',sl:-5}],p:P}))[1].err==='gio'&&(await k('','gia',{q:'Q1',M:[{id:'M1',sl:50,cb:'Lớn'},{id:'M1',sl:50,cb:'Lớn'},{id:'M2',sl:1}],p:P}))[1].err==='nhieu','giá lấy từ thực đơn của quán, cộng cỡ và món thêm',g);
  const D={q:'Q1',M,p:P,a:'12 Lê Lợi',tong:g.tong,gc:'gọi trước'};ok((await k('','dat',D))[1].err==='login'&&(await k(c1,'dat',{...D,tong:1000}))[1].err==='gia'&&(await k(c1,'dat',{...D,p:[11.5,107.5]}))[1].err==='xa'&&(await k(c1,'dat',{...D,p:null}))[1].err==='p','đặt món: phải đăng nhập, đúng giá, trong vùng giao');
  const cu=id=>{const {tm,tq,...fd}=lay(id).fd;ghi({a:ta},{...sach(lay(id)),pay:'Chuyển khoản',pre:1,fd});return lay(id)}; // đơn kiểu cũ còn dở: khách trả NVC
  let o=(await k(c1,'dat',{...D,tm:0}))[1].o;ok(o.total===g.ship&&o.fd.tien===115000&&o.fd.st==='cho'&&!o.pre&&o.pay==='Người nhận trả'&&o.fd.tq===1&&co('q:0909111222',/Đơn mới/),'đặt xong: quán được báo, khách trả tài xế khi nhận món dù app cũ gửi chuyển khoản',o);o=cu(o.id);
  const ds=()=>sy({d:d1}).changes.filter(c=>c.tbl==='orders'&&c.rec&&c.rec.fd);ok(!ds().length,'quán chưa nhận: tài xế chưa thấy đơn');
  const v=n(q1,'don')[1].L[0];ok(v.mon[0].cb==='Lớn'&&v.kh==='Lan'&&!/0912|otp|Lê Lợi/.test(JSON.stringify(v))&&!n(q2,'don')[1].L.length&&n(q2,'nhan',{id:o.id,phut:15})[0]===404&&n(c1,'don')[0]===401,'quán thấy món và tên khách, không thấy số điện thoại, địa chỉ, mã; quán khác không thấy',v);
  ok(n(q1,'xong',{id:o.id})[0]===409&&n(q1,'nhan',{id:o.id,phut:7})[0]===400&&n(q1,'nhan',{id:o.id,phut:15})[1].o.st==='lam'&&n(q1,'nhan',{id:o.id,phut:15})[0]===409&&co('c:0912345678',/đã nhận đơn/)&&!ds().length,'quán nhận: khách được báo chuyển khoản, tài xế vẫn chưa thấy');
  // Khách không tự sửa được tiền, trạng thái
  let z=lay(o.id);ghi({c:c1},{...sach(z),total:1000,paid:t,fd:{...z.fd,tien:1000,st:'xong'},gp:[[10,106],[10,106]],ckBao:t});z=lay(o.id);ok(z.total===g.ship&&!z.paid&&z.fd.tien===115000&&z.fd.st==='lam'&&z.gp[0][0]===10.79&&z.ckBao===t&&co('adm',/Khách báo đã chuyển/),'khách không tự sửa tiền, trạng thái; báo đã chuyển thì quản trị được báo',z);
  ghi({c:c2},{...sach(o),id:'VC999999',uid:'0912345679',fd:o.fd});ok(!lay('VC999999').fd,'khách không tự tạo đơn món qua đường đồng bộ') ;
  // Tiền về
  const key=A('cka',{toks:{a:ta},op:'key'})[1].key,tien=(x,i)=>A('ck',{key,id:i,transferType:'in',transferAmount:x,content:o.id});tien(g.ship,1);ok(!lay(o.id).paid,'chuyển thiếu tiền món: chưa ghi nhận');PS.length=0;tien(g.tong,2);ok(lay(o.id).paid===t&&co('q:0909111222',/Khách đã trả tiền/)&&ds().length===1,'chuyển đủ: quán nấu, tài xế thấy đơn',PS);
  z=lay(o.id);ghi({c:c1},{...sach(z),cancel:{t,by:'Khách',why:'Đổi ý'}});ok(!lay(o.id).cancel,'đã trả tiền: khách không tự huỷ');
  z=lay(o.id);ghi({d:d1},{...sach(z),s:1,dId:'D1',drv:['Minh','59-X1 234.56','0901000001','D1'],ts:[z.t,t],fd:{...z.fd,tien:1}});z=lay(o.id);ok(z.dId==='D1'&&z.fd.tien===115000&&co('q:0909111222',/Tài xế Minh/)&&n(q1,'huy',{id:o.id,why:'hết món'})[1].err==='tx','tài xế nhận: quán được báo biển số; quán không tự huỷ được nữa');
  ok(n(q1,'xong',{id:o.id})[1].o.st==='xong'&&co('c:0912345678',/đã xong/)&&n(q1,'don')[1].L[0].drv[1]==='59-X1 234.56','món xong: khách được báo');
  ok((await k(c1,'sao',{id:o.id,s:5}))[0]===409,'chưa giao thì chưa chấm điểm');z=lay(o.id);ghi({d:d1},{...sach(z),s:4,ts:[z.t,t,t,t,t],okd:[true]});ok((await k(c2,'sao',{id:o.id,s:1}))[0]===404&&(await k(c1,'sao',{id:o.id,s:6}))[0]===400&&(await k(c1,'sao',{id:o.id,s:4,x:'Ngon <b>'}))[0]===200&&(await k(c1,'sao',{id:o.id,s:1}))[0]===409&&(await k('','ds',{p:P}))[1].L.find(q=>q.id==='Q1').sao.join()==='4,1','chấm điểm quán một lần sau khi giao');
  // Quá giờ, quán từ chối, hoàn tiền
  const dat=async()=>{const r=(await k(c1,'dat',{...D,tong:(await k('','gia',D))[1].tong}))[1];if(r.o)r.o=cu(r.o.id);return r};t+=3e3;const o2=(await dat()).o;t+=3e3;const o3=(await dat()).o;ok((await dat()).err==='cho','mỗi khách tối đa 2 đơn chưa trả tiền');n(q1,'nhan',{id:o3.id,phut:10});t+=301e3;S.daQuet();ok(lay(o2.id).cancel.by==='NVC'&&!lay(o3.id).cancel,'quán không nhận trong 5 phút: đơn tự huỷ');t+=6e5+1e3;S.daQuet();ok(/chuyển khoản/.test(lay(o3.id).cancel.why),'khách không chuyển khoản trong 15 phút: đơn tự huỷ');
  const o4=(await dat()).o;ok(n(q1,'huy',{id:o4.id})[1].err==='why'&&n(q1,'huy',{id:o4.id,why:'Hết sườn'})[1].o.huy.by==='Quán'&&co('c:0912345678',/Hết sườn/)&&n(q1,'nhan',{id:o4.id,phut:10})[1].err==='huy','quán từ chối kèm lý do');
  t+=3e3;const o5=(await dat()).o;n(q1,'nhan',{id:o5.id,phut:10});z=lay(o5.id);ghi({a:ta},{...sach(z),paid:t});PS.length=0;n(q1,'huy',{id:o5.id,why:'Mất điện'});ok(co('adm',/Cần hoàn/)&&ad(tk,'ds')[1].H.length===1&&ad(tl,'hoan',{id:o5.id})[0]===403&&ad(td,'ds')[0]===403&&ad(tk,'hoan',{id:o5.id})[1].H.length===0&&ad(tk,'hoan',{id:o5.id})[0]===404,'huỷ sau khi khách trả tiền: kế toán thấy việc cần hoàn');
  q(q1,'nghi',{k:'lau'});ok((await k(c1,'dat',D))[1].err==='dong'&&!/0912345678/.test(JSON.stringify(ad(tl,'ds')[1])),'quán nghỉ: không đặt được; chăm sóc khách không thấy số thật');q(q1,'nghi',{k:'mo'});q(q1,'het',{id:'M1',k:'lau'});ok((await k(c1,'gia',D))[1].err==='het','món hết: báo khách');
  // Sổ tiền quán
  let tk2=tk;q(q1,'het',{id:'M1',k:'con'});const tt=(tok,op,b)=>ad(tok===tk?tk2:tok,op||'tien',b)[1],no=()=>tt(tk).L.find(x=>x.id==='Q1'),r0=n(q1,'tien')[1];ok(r0.tong===98000&&r0.no===0&&r0.sau===98000&&r0.L.length===1&&r0.L[0].m===115000&&n(q2,'tien')[1].tong===0,'giao xong: sổ quán ghi 115.000 trừ 15%, quán khác không thấy',r0);
  ok(tt(tk).hh===17000&&tt(tl).err==='role'&&ad(td,'tien')[0]===403&&n(c1,'tien')[0]===401&&tt(tk,'tra',{id:'Q1',a:98000}).err==='het','chưa tới kỳ thì chưa trả; chỉ chủ và kế toán xem được');
  z=lay(o.id);ghi({a:ta},{...sach(z),note:'x'});ok(n(q1,'tien')[1].L.length===1,'lưu lại đơn không ghi trùng');t+=7*864e5;tk2=a('kt1');ta=a('chu');ok(no().no===98000&&no().sau===0,'sang tuần: đến kỳ trả');
  ok(tt(tk,'chinh',{id:'Q1',a:-8000,x:''}).err==='x'&&tt(tk,'chinh',{id:'Q1',a:-8000,x:'Thiếu món'}).ok&&no().no===98000&&no().tong===90000&&tt(tk,'tra',{id:'Q1',a:98000}).a===90000,'trừ tiền có lý do, trả sai số thì chặn');PS.length=0;ok(tt(tk,'tra',{id:'Q1',a:90000}).ok&&tt(tk,'tra',{id:'Q1',a:90000}).err==='het'&&n(q1,'tien')[1].tong===0&&co('q:0909111222',/đã chuyển 90\.000/)&&tt(tk).tra.length===1,'ghi đã chuyển một lần, quán được báo');
  // Tiền mặt khi nhận món
  const M2=[{id:'M1',sl:1,cb:'Vừa'}],D2=async()=>({...D,M:M2,tm:1,tong:(await k(c1,'gia',{...D,M:M2}))[1].tong});m('cfg',{pct:15,ky:'tuan',dk:1,tm:1,tmTd:100000});ok((await k(c1,'gia',D))[1].tm===0&&(await k(c1,'dat',D))[1].err==='tm','tiền món cao hơn mức: không cho đặt');
  const u1=(await k(c1,'dat',(await D2())))[1].o;ok(u1.pay==='Người nhận trả'&&!u1.pre&&u1.fd.tm===1&&!ds().some(c=>c.rec.id===u1.id)&&(await k(c1,'dat',{...(await D2()),t:1}))[1].err==='tm1','đặt món: chờ quán nhận, mỗi khách một đơn');PS.length=0;n(q1,'nhan',{id:u1.id,phut:15});ok(ds().some(c=>c.rec.id===u1.id)&&co('c:0912345678',/đang làm món/)&&n(q1,'xong',{id:u1.id})[0]===200,'quán nhận: nấu ngay, tài xế thấy đơn');
  z=lay(u1.id);ghi({c:c1},{...sach(z),cancel:{t,by:'Khách',why:'Đổi ý'}});ok(!lay(u1.id).cancel,'quán đã nấu: khách không tự huỷ');t+=1e6;S.daQuet();ok(!lay(u1.id).cancel,'quán đã nhận: đơn không tự huỷ');
  z=lay(u1.id);ghi({d:d1},{...sach(z),s:1,dId:'D1',drv:['Minh','59-X1 234.56','0901000001','D1'],ts:[z.t,t]});z=lay(u1.id);ghi({d:d1},{...sach(z),s:4,ts:[z.t,t,t,t,t],okd:[true],vang:t});{const g=(await k(c1,'gia',{...D,M:M2}))[1];ok(n(q1,'tien')[1].tong===-6000&&g.tm===0&&g.xau===1&&(await k(c1,'dat',(await D2())))[1].err==='xau','khách bỏ đơn: quán đã được tài xế trả nên chỉ nợ phí, khách tạm không đặt được',n(q1,'tien')[1])}
  {const h0=tt(tk).hh;t+=7*864e5;tk2=a('kt1');ta=a('chu');ok(h0===6000&&no().no===-6000&&tt(tk,'tra',{id:'Q1',a:6000}).err==='het'&&tt(tk,'thu',{id:'Q1',a:5000}).a===6000,'đến kỳ: quán nợ phí, không phải trả quán; nhập sai số thì chặn',[h0,no()]);PS.length=0;ok(tt(a('lan'),'thu',{id:'Q1',a:6000}).err==='role'&&tt(tk,'thu',{id:'Q1',a:6000}).ok&&tt(tk,'thu',{id:'Q1',a:6000}).err==='het'&&n(q1,'tien')[1].tong===0&&co('q:0909111222',/đã nhận 6\.000/),'quán nộp phí: ghi một lần, quán được báo')}
  const VI=/[àáảãạăâđèéẻẽẹêìíỉĩịòóỏõọôơùúủũụưỳýỷỹỵ]/i,T=TB.filter(([w])=>/^[qc]:/.test(w)).flatMap(([,d])=>[d.title,d.body]).filter(s=>!/Mất điện|Thiếu món|Hết sườn/.test(s));ok(T.every(s=>EN.tr(s)),'thông báo đồ ăn có bản tiếng Anh',T.filter(s=>!EN.tr(s)));S.db.close()}
// CI chạy hai phần song song: NO_BROWSER=1 (chỉ máy chủ) và BROWSER_ONLY=1 (chỉ phần mở trình duyệt)
(async()=>{if(!process.env.BROWSER_ONLY){rules();await push();await cert();await offsite();await stale();oldOrd();hmCap();cerrOld();cfgSrv();autoInvT();noiBoT();logzT();await pushEn();await require('./cap-nhat.js')({ok,makeServer});await require('./gio-giao.js')({ok,makeServer});await require('./thue-xe.js')({ok,makeServer});await big();apply();await desk();await hs();await pk();media();await bakHttp();await mayDL();soThang();dcDuong();nhacChuyen();nhacDanhGia();gioiThieuTX();quanKhach();khaoSat();await doanhNghiep();anToan();tienVi();gianLan();tinNhan();matViTri();dieuPhoi();cuaHang();nhomXem();quenGio();await noiNgoai();giuGio();await soTam();await giaoLai();await lanNay();giuOn();await quanAn();await datMon();await cuaHang();await require('./ban-do.js').may({ok});await require('./tro-ly-ai.js').may({ok});require('./noi.js').may({ok});await require('./claude.js').may({ok});await require('./claude.js').gioiHan({ok});await require('./chao.js').may({ok})}if(!process.env.NO_BROWSER){if(process.env.ONLY5){await browser5()}else if(process.env.ONLY4){await browser4()}else{await browser();await browser2();await browser3();await browser4();await browser5();await require('./ban-do.js').trinh({ok});await require('./tro-ly-ai.js').trinh({ok});await require('./noi.js').trinh({ok});await require('./claude.js').trinh({ok});await require('./chao.js').trinh({ok})}}console.log(`\n${pass} đạt, ${fail} lỗi`);process.exit(fail?1:0)})().catch(e=>{console.error(e);process.exit(1)});
