// Kiểm thử nhanh không cần trình duyệt: nạp phần lõi (vc-core.js, vc-ops.js) vào Node với bộ nhớ giả,
// rồi thử các hàm tính tiền, thuế, thời hạn lưu trữ, báo cáo vận hành, lớp dữ liệu và số phiên bản đơn.
// Chạy: node tests/unit.js (không cần máy chủ thử, không cần Playwright). Chạy vài giây.
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..');
let pass=0,fail=0;
const ok=(c,msg,extra)=>{if(c){pass++;console.log('  ✓ '+msg)}else{fail++;console.log('  ✗ '+msg+(extra!==undefined?' → '+JSON.stringify(extra):''))}};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

// Môi trường trình duyệt tối thiểu: bộ nhớ (localStorage), document rỗng, sự kiện
function env(){const mem=new Map(),ev=[];
  const localStorage={getItem:k=>mem.has(k)?mem.get(k):null,setItem:(k,v)=>mem.set(k,String(v)),removeItem:k=>mem.delete(k),key:i=>[...mem.keys()][i]??null,get length(){return mem.size},clear:()=>mem.clear()};
  const el=()=>({style:{},dataset:{},classList:{toggle(){},add(){},remove(){},contains:()=>false},setAttribute(){},appendChild(){},append(){},remove(){},addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[],textContent:'',innerHTML:''});
  const document={documentElement:el(),head:el(),body:el(),getElementById:()=>null,createElement:el,querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){}};
  const w={localStorage,document,navigator:{userAgent:'node',onLine:true,language:'vi'},location:{href:'http://localhost/',search:'',origin:'http://localhost',pathname:'/'},
    sessionStorage:localStorage,console,setTimeout:(f)=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},Date,Math,JSON,Intl,structuredClone,URL,URLSearchParams,TextEncoder,TextDecoder,
    addEventListener(){},removeEventListener(){},dispatchEvent:e=>{ev.push(e);return true},CustomEvent:class{constructor(t,o){this.type=t;this.detail=o&&o.detail}},Event:class{constructor(t){this.type=t}},
    matchMedia:()=>({matches:false,addEventListener(){}}),fetch:()=>Promise.reject(new Error('no net')),atob:s=>Buffer.from(s,'base64').toString('binary'),btoa:s=>Buffer.from(s,'binary').toString('base64'),
    Notification:undefined,performance:{now:()=>Date.now()}};
  w.window=w;w.self=w;w.globalThis=w;const ctx=vm.createContext(w);
  for(const f of ['vc-core.js','vc-ops.js'])vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'),ctx,{filename:f});
  return {VC:w.VC,mem,ev,ctx}}

const D1=['Minh','59-X1 234.56','0901000001','D1'];
const mkO=(id,t,x)=>({id,t,uid:'0904444444',sn:'Khách D',sp:'0904444444',from:'12 Lê Lợi, Quận 1',to:'5 Trần Phú, Quận 5',drops:['5 Trần Phú, Quận 5'],rcv:[{n:'Trần B',p:'0912345678'}],what:'Tài liệu',vid:'bike',veh:'Xe máy',km:5,total:40000,sub:40000,lines:[['Cước',40000]],pay:'Tiền mặt',manual:true,s:0,...x});

console.log('1. Lớp dữ liệu và số phiên bản đơn');
{const {VC,mem,ev}=env();
 ok(VC.store&&VC.store.name==='local','dữ liệu mặc định lưu ở bộ nhớ trình duyệt (store "local")');
 VC.saveOrders([mkO('A1',Date.now())]);let o=VC.orders()[0];
 ok(o.v===1&&o.mt>0,'đơn mới lưu lần đầu có phiên bản 1 và thời điểm sửa',o.v);
 VC.updOrder('A1',x=>{x.s=1});o=VC.orders()[0];ok(o.v===2&&o.s===1,'sửa đơn: phiên bản tăng lên 2',o.v);
 VC.saveOrders(VC.orders());ok(VC.orders()[0].v===2,'ghi lại không đổi gì: phiên bản giữ nguyên');
 // Hai trang: trang A đọc rồi trang B sửa trước; A ghi bản cũ thì không đè bản của B
 const A=VC.orders();VC.updOrder('A1',x=>{x.s=2;x.byB=1});A[0].s=3;ev.length=0;VC.saveOrders(A);o=VC.orders()[0];
 ok(o.s===2&&o.byB===1&&o.v===3,'trang giữ bản cũ ghi sau: không đè thay đổi của trang kia',o);
 ok(ev.some(e=>e.type==='vc-stale'&&eq(e.detail.ids,['A1'])),'báo sự kiện vc-stale kèm mã đơn bị chặn ghi');
 // Đơn khác trong cùng mảng vẫn ghi được
 VC.saveOrders([...VC.orders(),mkO('A2',Date.now())]);const B=VC.orders();VC.updOrder('A1',x=>{x.note='B'});B.find(x=>x.id==='A2').s=1;VC.saveOrders(B);
 ok(VC.orders().find(x=>x.id==='A2').s===1&&VC.orders().find(x=>x.id==='A1').note==='B','bản cũ chỉ bị chặn ở đơn bị sửa, đơn khác vẫn lưu');
 // Đổi nơi lưu (ví dụ máy chủ) bằng VC.store.use: các hàm khác không phải sửa
 const M=new Map();VC.store.use({name:'thu',get:k=>M.has(k)?M.get(k):null,set:(k,s)=>M.set(k,s),del:k=>M.delete(k),keys:()=>[...M.keys()]});
 ok(VC.orders().length===0&&VC.store.name==='thu','đổi nơi lưu: đọc từ nơi mới');VC.saveOrders([mkO('M1',Date.now())]);
 ok(M.has('vc_orders')&&!JSON.parse(mem.get('vc_orders')).some(o=>o.id==='M1'),'ghi vào nơi lưu mới, không ghi vào bộ nhớ trình duyệt');
 VC.store.use();ok(VC.store.name==='local'&&VC.orders().length===2,'trả về bộ nhớ trình duyệt');
 // Xuất, kiểm tra, nhập dạng bảng
 const X=VC.dbExport();ok(X.schema==='nvc-db'&&X.counts.orders===2&&Array.isArray(X.tables.users)&&X.keys.users==='ph','xuất dạng bảng: mỗi loại một mảng, ghi rõ khoá',X.counts);
 ok(VC.dbCheck(X)==='','file vừa xuất hợp lệ');
 ok(/trùng/.test(VC.dbCheck({...X,tables:{...X.tables,orders:[X.tables.orders[0],X.tables.orders[0]]}})),'file có mã đơn trùng bị từ chối');
 ok(/thiếu ph/.test(VC.dbCheck({...X,tables:{users:[{n:'A'}]}})),'khách thiếu số điện thoại bị từ chối');
 ok(/không phải/.test(VC.dbCheck({app:'NVC'})),'file khác dạng bị từ chối');
 const back=VC.dbToData({...X,tables:{...X.tables,users:[{ph:'0901',n:'A'}]}});ok(JSON.parse(back.vc_users)['0901'].n==='A'&&JSON.parse(back.vc_orders).length===2,'đổi bảng khách về dạng lưu theo số điện thoại');}

console.log('2. Tiền: phí giao, tài xế hưởng, phí chọn tài xế');
{const {VC}=env();
 ok(VC.vnd(12345)===12000&&VC.vnd(12500)===13000,'làm tròn tiền đến nghìn đồng');
 ok(VC.fmt(1234567)==='1.235.000 đ'&&VC.fmt(-5000)==='−5.000 đ','định dạng tiền Việt Nam');
 const c=VC.pickCfg();ok(c.phi>0&&c.giuPhut>0,'cấu hình phí chọn tài xế có mặc định',c);
 const o=mkO('P1',Date.now()-864e5,{s:4,ts:[0,1,2,3,4].map(k=>Date.now()-864e5+k*6e5),dId:'D1',drv:D1,want:'D1',wantN:'Minh',total:1454000,sub:1454000,pickFee:500000,pickCut:0.3,lines:[['Cước',954000],['Phí chọn tài xế Minh',500000]]});
 ok(VC.pickShare(o)===350000,'phí chọn tài xế 500.000 đ, NVC giữ 30%: tài xế hưởng 350.000 đ',VC.pickShare(o));
 ok(VC.normPh('+84 912 345 678')==='0912345678'&&VC.validPh('0912345678')&&!VC.validPh('0123'),'chuẩn hoá và kiểm tra số điện thoại');}

console.log('3. Thời hạn lưu trữ');
{const {VC}=env(),now=Date.now(),M=30.44*864e5;
 VC.store.set('vc_users',{'0901111111':{ph:'0901111111',n:'A',t:now-25*M,pays:{wallet:0}},'0903333333':{ph:'0903333333',n:'C',t:now-26*M,retWarn:now-40*864e5,pays:{wallet:50000}},'0904444444':{ph:'0904444444',n:'D',t:now-3*M,pays:{wallet:0}}});
 VC.saveOrders([mkO('R1',now-7*M,{s:4,ts:[0,1,2,3,4].map(k=>now-7*M+k*6e5),pics:['data:x']}),mkO('R2',now-6*365*864e5,{s:4,ts:[0,1,2,3,4].map(k=>now-6*365*864e5+k*6e5)}),mkO('R3',now-864e5,{s:4,ts:[0,1,2,3,4].map(k=>now-864e5+k*6e5),pics:['data:y']})]);
 const P=VC.retPlan(now);ok(eq(P.media,['R1'])&&eq(P.old,['R2'])&&eq(P.warn,['0901111111'])&&eq(P.keep,['0903333333']),'chọn đúng đơn xoá ảnh, đơn ẩn thông tin, khách cần nhắc, khách giữ lại',P);
 const R=VC.retSweep(now);ok(R.media===1&&R.old===1&&R.warn===1,'dọn đúng số mục',R);
 ok(VC.orders().find(o=>o.id==='R3').pics.length===1,'đơn mới vẫn giữ ảnh');}

console.log('4. Thu nhập tháng và thuế tài xế');
{const {VC}=env(),now=new Date(2026,5,20,10).getTime();
 VC.saveOrders([1,2,3].map(i=>mkO('T'+i,now-i*864e5,{s:4,ts:[0,1,2,3,4].map(k=>now-i*864e5+k*6e5),dId:'D1',drv:D1,total:100000,sub:100000,lines:[['Cước',100000]]})));
 const m=VC.monthKey(now),r=VC.drvPeriod('D1',m);ok(m==='2026-06'&&r.trips===3,'thu nhập tháng 6/2026: 3 chuyến',{m,trips:r.trips});
 ok(r.inc>0&&r.inc<=300000,'thu nhập không vượt tổng cước',r.inc);
 ok(VC.mstOk('0312345678')&&!VC.mstOk('12345'),'kiểm tra mã số thuế 10 số');
 ok(VC.periodName('2026-Q2')&&/2026/.test(VC.periodName('2026-Q2')),'tên kỳ quý',VC.periodName('2026-Q2'));}

console.log('5. Báo cáo vận hành');
{const {VC}=env(),now=new Date(2026,5,20,12).getTime(),h=36e5,mn=6e4;
 const done=(id,t,acc,del,x)=>mkO(id,t,{s:4,dId:'D1',drv:D1,ts:[t,t+acc*mn,t+(acc+5)*mn,t+(acc+6)*mn,t+del*mn],...x});
 const O=[done('O1',now-2*h,2,30),done('O2',now-3*h,4,40),done('O3',now-26*h,6,50,{from:'1 Lý Thường Kiệt, Quận 10'}),
   mkO('O4',now-h,{s:1,dId:'D1',drv:D1,ts:[now-h,now-h+10*mn]}),mkO('O5',now-h,{cancel:{t:now,why:'Đổi ý',by:'Khách'}}),
   // khách quay lại: khách E đặt lần đầu 100 ngày trước, lần hai sau 20 ngày; khách F chỉ đặt 1 lần 100 ngày trước
   mkO('E1',now-100*864e5,{uid:'0905555555',s:4}),mkO('E2',now-80*864e5,{uid:'0905555555',s:4}),mkO('F1',now-100*864e5,{uid:'0906666666',s:4})];
 const D=[{id:'D1',n:'Minh',miss:[{t:now-h},{t:now-2*h}],drops:[{t:now-3*h}]},{id:'D2',n:'Lan'}];
 const R=VC.opsStats(O,{},D,now,30),d1=R.drv[0];
 ok(R.drv.length===1&&d1.acc===4&&d1.miss===2&&d1.drops===1&&d1.offers===7,'tài xế Minh: 7 lượt mời = 4 nhận + 2 bỏ qua + 1 trả đơn; Lan không có lượt nào thì không hiện',d1);
 ok(d1.accRate===57.1&&d1.dropRate===20,'tỉ lệ nhận 57,1%, tỉ lệ trả đơn 20%',d1);
 ok(R.all.n===4&&R.all.accMed===5&&R.all.delMed===40,'thời gian đến lúc nhận (số giữa của 2, 4, 6, 10 phút) = 5 phút; giao xong (30, 40, 50) = 40 phút',R.all);
 const q1=R.byArea.find(a=>a.k==='Quận 1'),q10=R.byArea.find(a=>a.k==='Quận 10');
 ok(q1&&q1.n===3&&q1.delMed===35&&q10&&q10.n===1&&q10.delMed===50,'theo khu vực: Quận 1 giao 35 phút (số giữa 30, 40), Quận 10 giao 50 phút',R.byArea);
 const r30=R.ret.find(r=>r.N===30),r90=R.ret.find(r=>r.N===90);
 ok(r30.el===2&&r30.back===1&&r90.el===2&&r90.back===1&&r90.rate===50,'khách quay lại: chỉ tính khách có đơn đầu đủ ngày (khách mới hôm qua chưa tính); 1/2 khách quay lại (50%)',R.ret);
 ok(R.weeks.length===12&&R.weeks[11].done>=2,'12 tuần, tuần này có đơn xong',R.weeks.slice(-1));
 const csv=VC.opsCsv(R);ok(csv.startsWith('\ufeff')&&/Tài xế,Mã,Lượt mời/.test(csv)&&/Minh,D1,7,4,2,1/.test(csv)&&/57,1%/.test(csv),'file CSV báo cáo vận hành có bảng tài xế');}

console.log('6. Dán thông tin người nhận từ tin nhắn');
{const {VC}=env(),P=t=>VC.parseRcv(t);
 const cases=[
  ['Chị Lan 0912 345 678 25 Nguyễn Trãi Q5',{n:'Chị Lan',p:'0912345678',a:'25 Nguyễn Trãi, Quận 5'}],
  ['Người nhận: Trần Thị B\nSĐT: 0987.654.321\nĐịa chỉ: 12/3 Lê Văn Sỹ, P.13, Q.3, TP.HCM',{n:'Trần Thị B',p:'0987654321',a:'12/3 Lê Văn Sỹ, Phường 13, Quận 3, TP.HCM'}],
  ['anh Hùng - 0903123456 - Landmark 81, Bình Thạnh',{n:'anh Hùng',p:'0903123456',a:'Landmark 81, Bình Thạnh'}],
  ['0909111222\nNguyễn Văn Nam\nSố 5 ngõ 12 Láng Hạ, Đống Đa, Hà Nội',{n:'Nguyễn Văn Nam',p:'0909111222',a:'Số 5 ngõ 12 Láng Hạ, Đống Đa, Hà Nội'}],
  ['Giao cho Mai, sđt +84 938 111 222, đc: 45 Hai Bà Trưng P. Bến Nghé Q1',{n:'Mai',p:'0938111222',a:'45 Hai Bà Trưng, Phường Bến Nghé, Quận 1'}],
  ['xin chào',{n:'xin chào',p:'',a:''}]];
 for(const [t,want] of cases){const r=P(t);ok(eq(r,want),'tách: '+t.replace(/\n/g,' / '),r)}}

console.log('7. Cảnh báo bất thường và tóm tắt ngày');
{const {VC}=env(),now=new Date(2026,5,20,12).getTime(),h=36e5,mn=6e4;
 const done=(id,t,del)=>mkO(id,t,{s:4,dId:'D1',drv:D1,ts:[t,t+2*mn,t+5*mn,t+6*mn,t+del*mn]});
 const O=[];for(let i=1;i<=4;i++)O.push(done('B'+i,now-i*2*864e5,30));            // trước đó: 30 phút
 for(let i=1;i<=3;i++)O.push(done('R'+i,now-i*h,60));                              // 24 giờ qua: 60 phút (+100%)
 for(let i=1;i<=3;i++)O.push(mkO('X'+i,now-i*h,{cancel:{t:now,by:'Khách'}}));     // 3/6 đơn huỷ = 50%
 O.push(mkO('W1',now-20*mn,{manual:true}));                                          // chờ tài xế 20 phút
 const D=[{id:'D1',n:'Minh',miss:[1,2,3].map(i=>({t:now-i*h})),drops:[1,2].map(i=>({t:now-i*h}))},{id:'D2',n:'Lan',miss:[{t:now-h}]}];
 const A=VC.anomalies(O,D,now),k=A.map(a=>a.k).sort();
 ok(eq(k,['bo:D1','cham:Quận 1','cho','huy']),'đủ 4 loại cảnh báo',k);
 const c=A.find(a=>a.k==='cham:Quận 1');ok(c&&/100%/.test(c.t)&&c.lv==='bad'&&c.go==='rep','khu vực chậm gấp đôi là gấp',c);
 ok(A.find(a=>a.k==='cho').go==='wait'&&A.find(a=>a.k==='huy').go==='cx','nút mở đúng bộ lọc');
 ok(VC.anomalies(O,D,now,{chamPhanTram:150,huyPhanTram:60,boDon:6,choPhut:30}).length===0,'nâng ngưỡng thì hết cảnh báo');
 ok(VC.anomalies(O.filter(o=>o.id[0]!=='B'),D,now,{boDon:9,choPhut:60}).every(a=>a.k!=='cham:Quận 1'),'thiếu dữ liệu so sánh thì không báo chậm');
 const S=VC.daySummary(O,now+864e5);ok(S.n===7&&S.done===3&&S.cx===3&&S.delMed===60&&/7 đơn, 3 xong, 3 huỷ, giao giữa 60 phút/.test(S.txt),'tóm tắt hôm qua',S);
 ok(/không có đơn/.test(VC.daySummary([],now).txt),'ngày không có đơn');}

console.log(`\n${pass} đạt, ${fail} lỗi`);process.exit(fail?1:0);
