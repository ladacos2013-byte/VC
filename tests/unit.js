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
    Notification:undefined,performance:{now:()=>Date.now()},StorageEvent:class{constructor(t,o){this.type=t;this.key=o&&o.key}}};
  w.window=w;w.self=w;w.globalThis=w;const ctx=vm.createContext(w);
  for(const f of ['vc-core.js','vc-thue.js','vc-data.js','vc-ops.js'])vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'),ctx,{filename:f});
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
 ok(VC.fmt(1234567)==='1.235.000 đ'&&VC.fmt(-5000)==='−5.000 đ'&&(VC.fmt.r=1,VC.fmt(70909)==='70.909 đ'),'định dạng tiền Việt Nam: app khách tròn nghìn, app tài xế tới từng đồng');VC.fmt.r=1000;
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

console.log('7. Cảnh báo bất thường và tóm tắt ngày');
{const {VC}=env(),now=new Date(2026,5,20,12).getTime(),h=36e5,mn=6e4;
 const done=(id,t,del)=>mkO(id,t,{s:4,dId:'D1',drv:D1,ts:[t,t+2*mn,t+5*mn,t+6*mn,t+del*mn]});
 const O=[];for(let i=1;i<=4;i++)O.push(done('B'+i,now-i*2*864e5,30));            // trước đó: 30 phút
 for(let i=1;i<=3;i++)O.push(done('R'+i,now-i*h,60));                              // 24 giờ qua: 60 phút (+100%)
 for(let i=1;i<=3;i++)O.push(mkO('X'+i,now-i*h,{cancel:{t:now,by:'Khách'}}));     // 3/6 đơn huỷ = 50%
 O.push(mkO('W1',now-20*mn,{manual:true}));                                          // chờ tài xế 20 phút
 const D=[{id:'D1',n:'Minh',miss:[1,2,3].map(i=>({t:now-i*h})),drops:[1,2].map(i=>({t:now-i*h}))},{id:'D2',n:'Lan',miss:[{t:now-h}]}];
 const A=VC.anomalies(O,D,now),k=A.map(a=>a.k).sort();
 ok(eq(k,['bo:D1','cap:D10904444444','cham:Quận 1','cho','huy']),'đủ 5 loại cảnh báo',k);
 const c=A.find(a=>a.k==='cham:Quận 1');ok(c&&/100%/.test(c.t)&&c.lv==='bad'&&c.go==='rep','khu vực chậm gấp đôi là gấp',c);
 ok(A.find(a=>a.k==='cho').go==='wait'&&A.find(a=>a.k==='huy').go==='cx','nút mở đúng bộ lọc');
 ok(VC.anomalies(O,D,now,{chamPhanTram:150,huyPhanTram:60,boDon:6,choPhut:30,capDon:8}).length===0,'nâng ngưỡng thì hết cảnh báo');
 ok(VC.anomalies(O.filter(o=>o.id[0]!=='B'),D,now,{boDon:9,choPhut:60}).every(a=>a.k!=='cham:Quận 1'),'thiếu dữ liệu so sánh thì không báo chậm');
 {const F=(id,x)=>({...done(id,now-3*h,40),km:3,manual:true,dId:'D3',uid:'09'+id.padEnd(8,'0'),sp:'x',...x}),D3=[{id:'D3',n:'Tú',ph:'0901000003'}],Q=(L,C)=>VC.anomalies(L,D3,now,{chamPhanTram:999,...C}).map(a=>a.k),t=now-2*h;
  const six=[1,2,3,4,5,6].map(i=>F('P'+i,{uid:'0904000001',sn:'Hà',t:now-i*864e5+h}));
  ok(eq(Q(six),['cap:D30904000001'])&&!Q(six,{capDon:7}).length&&!Q([...six,...[1,2,3,4,5,6,7].map(i=>F('O'+i))]).length,'một khách chiếm phần lớn chuyến của một tài xế: báo; tài xế có nhiều khách khác thì không',Q(six));
  ok(eq(Q([F('S1',{uid:'0901000003'})]),['tudat:D3'])&&eq(Q([F('S2',{rcv:[{n:'a',p:'0901000003'}]})]),['tudat:D3']),'tài xế chạy đơn có số của chính mình: báo');
  const q=i=>F('N'+i,{km:20,ts:[t,t+mn,t+2*mn,t+3*mn,t+6*mn]});ok(eq(Q([q(1),q(2)]),['nhanh:D3'])&&!Q([q(1)]).length,'giao nhanh hơn 80 km/giờ từ 2 đơn: báo');
  ok(eq(Q([F('X1',{farD:5.2})]),['xa:D3'])&&!Q([F('X2',{farD:1.5})]).length&&!Q([F('X3',{farD:5})],{xaKm:0}).length,'bấm đã giao cách xa điểm giao: báo; 0 là tắt')}
 const S=VC.daySummary(O,now+864e5);ok(S.n===7&&S.done===3&&S.cx===3&&S.delMed===60&&/7 đơn, 3 xong, 3 huỷ, giao giữa 60 phút/.test(S.txt),'tóm tắt hôm qua',S);
 ok(/không có đơn/.test(VC.daySummary([],now).txt),'ngày không có đơn');}

console.log('9. Giá theo nhu cầu, giờ chạy và nghỉ giữa ca của tài xế, mục tiêu, lợi nhuận');
{const {VC,mem}=env(),N=new Date();N.setHours(15,0,0,0);const now=N.getTime(),h=36e5,m=6e4;
 const D=VC.drivers().map(d=>({...d,on:false,lock:false}));D[0].on=true;VC.saveDrivers(D);
 VC.saveOrders([mkO('W1',now-6*m),mkO('W2',now-5*m),mkO('W3',now-4*m),mkO('W4',now,{at:now+2*h})]);
 let S=VC.surge(now);ok(S.w===3&&S.f===1&&S.p===20,'3 đơn chờ, 1 tài xế rảnh (gấp 3 lần): tăng 20%; đơn hẹn 2 giờ sau không tính',S);
 D[1].on=true;VC.saveDrivers(D);S=VC.surge(now);ok(S.r===1.5&&S.p===10,'2 tài xế rảnh (gấp 1,5 lần): tăng 10%',S);
 VC.saveOrders([...VC.orders(),mkO('B1',now-h,{dId:D[0].id,drv:[D[0].n,'','',D[0].id],s:2})]);S=VC.surge(now);ok(S.f===1&&S.p===20,'tài xế đang chở đơn không tính là rảnh',S);
 VC.saveOrders([mkO('W1',now)]);D.forEach(d=>d.on=false);VC.saveDrivers(D);ok(VC.surge(now).p===0,'chỉ 1 đơn chờ (dưới mức tối thiểu 2 đơn): không tăng');
 mem.set('vc_surge',JSON.stringify({p:50,until:now+h,why:'Trời mưa'}));S=VC.surge(now);ok(S.p===30&&S.man===50&&S.why==='Trời mưa','quản trị bật tay 50%: tăng tối đa 30%, ghi lý do',S);
 ok(VC.surge(now+2*h).p===0,'bật tay hết giờ: về giá thường');
 VC.EX.nhuCau.toiDa=0;ok(VC.surge(now).p===0,'tăng tối đa 0: tắt giá theo nhu cầu');VC.EX.nhuCau.toiDa=30;
 // Giờ chạy, nghỉ giữa ca
 let d={id:'D1',on:true,onLog:[[now-5*h,now-3.5*h],[now-3.5*h+10*m,0]]};let W=VC.work(d,now);
 ok(W.cont===300&&W.needRest&&W.today===290&&!W.over,'nghỉ 10 phút (ngắn hơn 20 phút) vẫn tính chạy liên tục 5 giờ: nhắc nghỉ',W);
 d.onLog=[[now-5*h,now-3*h],[now-2*h,0]];W=VC.work(d,now);ok(W.cont===120&&!W.needRest,'đã nghỉ 1 giờ: tính lại từ lần bật sau',W);
 VC.restStart(d,now);W=VC.work(d,now+5*m);ok(!d.on&&W.rest===now+20*m&&!W.open,'nghỉ giữa ca 20 phút: tắt nhận đơn, có giờ hết nghỉ',W);{const z=structuredClone(d);VC.restStart(z,now,45);ok(z.rest.until===now+45*m,'tài xế chọn số phút nghỉ')}
 VC.onLog(d,true,now+25*m);ok(!d.rest&&VC.work(d,now+30*m).cont===5,'bật lại sau khi nghỉ: không còn trạng thái nghỉ, chạy liên tục tính lại');
 d.onLog=[[now-11*h,0]];ok(VC.work(d,now).over,'bật nhận đơn 11 giờ trong ngày: vượt giờ tối đa');
 // Mục tiêu
 const dn=(id,t,x)=>mkO(id,t,{s:4,dId:'D1',drv:D1,ts:[0,1,2,3,4].map(k=>t+k*m),total:100000,sub:100000,...x});
 VC.saveOrders([dn('G1',now-2*h),dn('G2',now-26*h),dn('G3',now-50*h),dn('G4',now-98*h)]);
 d={id:'D1',goal:50000,onLog:[[now-3*h,0]]};let G=VC.goalStat(d,now);const e1=VC.earn(VC.orders()[0]);
 ok(G.today===e1&&G.streak===3&&G.gw===300000,'mục tiêu: thu nhập hôm nay, 3 ngày liên tiếp đạt (ngày thứ 4 không chạy), mục tiêu tuần mặc định 6 ngày',G);
 ok(G.rate===Math.round(e1/3/1000)*1000&&G.mins===180,'thu nhập mỗi giờ bật nhận đơn',G);
 d.goal=200000;G=VC.goalStat(d,now);ok(G.streak===0&&G.need===Math.ceil((200000-e1)/G.rate*2)/2,'chưa đạt: ước tính số giờ còn cần',G);
 // Lợi nhuận
 const a=now-10*864e5,b=now+h;VC.EX.loiNhuan.chiPhiThang=3000000;
 VC.saveOrders([dn('P1',now-2*h),dn('P2',now-3*864e5,{total:180000,sub:200000,disc:20000,promo:'GIAM20K',veh:'Xe van',claim:{st:'Đã bồi thường',t:now-864e5,a:50000,drv:10000}}),dn('P3',now-20*864e5),mkO('P4',now-h)]);
 mem.set(VC.K.users,JSON.stringify({'0904444444':{ph:'0904444444',n:'Khách D',mem:{pays:[{t:now-864e5,a:99000}]}}}));
 const P=VC.profit(a,b),O=VC.orders(),dv=O.filter(o=>o.id==='P1'||o.id==='P2').reduce((s,o)=>{const x=VC.money(o);return s+x.fee+x.cd-x.cl},0);
 ok(P.n===2&&P.rev===280000&&P.promo===20000,'lợi nhuận: chỉ đơn xong trong kỳ, doanh thu khách trả 280.000 đ, giảm giá 20.000 đ',P);
 ok(P.drv===dv&&P.claim===40000&&P.mem===99000,'trừ tiền trả tài xế, bồi thường NVC trả (50.000 − 10.000 tài xế chịu), cộng phí hội viên',{drv:P.drv,dv,claim:P.claim,mem:P.mem});
 ok(P.fixed===Math.round(3000000*12/365*11)&&P.net===P.rev-P.drv-P.bonus-P.keep-P.claim+P.mem-P.fixed,'trừ chi phí cố định theo số ngày, ra lợi nhuận ròng',P);
 ok(P.veh['Xe van'].n===1&&P.veh['Xe máy'].n===1&&P.svc.goods.n===2&&Object.values(P.days).reduce((s,x)=>s+x.n,0)===2,'chia theo loại xe, dịch vụ, ngày');
 VC.EX.loiNhuan.chiPhiThang=0}

console.log('10b. Chia tiền: VAT 10% nằm trong giá, NVC68 20%');
{const {VC}=env(),t=Date.now(),z=(q)=>mkO('V1',t-36e5,{s:4,dId:'D1',drv:D1,ts:[t,t,t,t,t],pay:'Chuyển khoản',total:100000,sub:100000,vt:10,...q}),M=q=>VC.money(z(q));
 ok(eq([M().vat,M().fee,1e5-M().vat-M().fee],[9091,70909,20000]),'100.000 đ: VAT 9.091, NVC68 20.000, tài xế 70.909',M());
 ok(M({vt:undefined}).fee===80000&&M({vt:undefined}).vat===0,'đơn cũ không có vt: vẫn 80%, không tách VAT');
 ok(M({total:80000,disc:20000}).fee===70909,'mã giảm giá NVC68 chịu: tài xế hưởng theo giá chưa giảm');
 ok(M({total:115000,bot:15000}).fee===85909&&M({total:110000,codFee:10000,codDrv:10000}).inc===80909,'phí BOT, phí thu hộ: tài xế nhận đủ, không chia');
 ok(M({wait:{fee:10000}}).wf===7091,'phí chờ chia cùng cách');
 VC.saveOrders([mkO('N1',t),mkO('N2',t,{s:4,dId:'D1',drv:D1})]);const O=VC.orders();ok(O.find(o=>o.id==='N1').vt===10&&O.find(o=>o.id==='N2').vt===undefined,'đơn mới đặt được ghi VAT 10%; đơn đã chạy không bị đổi cách chia');
 VC.setEx({chiaTien:{vatPhanTram:0}});VC.saveOrders([...O,mkO('N3',t)]);ok(VC.orders().find(o=>o.id==='N3').vt===undefined,'đặt VAT = 0: đơn mới về cách chia 80/20');VC.setEx({chiaTien:{vatPhanTram:10}});
 const k=VC.monthKey(t);VC.saveOrders([z()]);VC.EX.thue.nguongNam=1;const x=VC.drvTax('D1',k);ok(x.gtgt===0&&x.tncn>0,'thuế tạm tính: chuyến đã tách VAT không tính GTGT lần nữa',x);
 const P=VC.profit(t-864e5,t+1);ok(P.vat===9091&&P.gp===20000,'báo cáo lợi nhuận: tách VAT, lãi gộp 20.000',P)}

console.log('11. Bảng thời gian chạy CI');
{const {table}=require('./ci-times.js'),J=(name,s,c='success')=>({name,conclusion:c,started_at:'2026-12-01T00:00:00Z',completed_at:new Date(Date.parse('2026-12-01T00:00:00Z')+s*1000).toISOString()});
 const r=table([J('e2e (phần 1)',200),J('máy chủ NVC (api)',16),J('chất lượng trang',130),J('máy chủ NVC (trình duyệt)',0,'skipped')],[J('e2e (phần 1)',140),J('máy chủ NVC (api)',10),J('chất lượng trang',125)]);
 ok(r.slow===1&&/\| ⚠️ e2e \(phần 1\) \| 3:20 \| 2:20 \| \+60 s \(\+43%\) \| – \|/.test(r.md)&&/\| máy chủ NVC \(api\) \| 0:16 \| 0:10 \| \+6 s \(\+60%\) \| – \|/.test(r.md)&&!/trình duyệt/.test(r.md),'chậm hơn quá 30% và quá 20 giây thì đánh dấu; chênh vài giây không tính; phần bị bỏ qua không ghi',r.md);
 ok(/Phần lâu nhất \(cả cài đặt\): 3:20\. \*\*1 phần kiểm thử chậm hơn lần trước quá 30%\.\*\*/.test(r.md)&&/Không phần kiểm thử nào chậm đi đáng kể/.test(table([J('x',50)],[]).md)&&/\| x \| 0:50 \| – \| – \| – \|/.test(table([J('x',50)],[]).md),'dòng tóm tắt ghi phần lâu nhất; chưa có lần trước thì để trống');
 {const {trend}=require('./ci-times.js'),H=[...Array(10)].map((_,i)=>[J('e2e (phần 1)',100+i*2),J('chất lượng trang',120)]),t=trend([J('e2e (phần 1)',200),J('chất lượng trang',125),J('mới',30)],H);
  ok(t.slow===1&&/trung bình 10 lần chạy thành công gần nhất trên main\): ⚠️ 1 phần chậm hơn trung bình quá 30%: e2e \(phần 1\) 3:20 \/ TB 1:49 \(\+83%\)\./.test(t.md)&&/chất lượng trang 2:05 \/ TB 2:00 \(\+4%\)/.test(t.md)&&!/mới/.test(t.md),'xu hướng CI: so với trung bình 10 lần trước, chậm quá 30% thì đánh dấu; phần mới chưa có lịch sử không ghi',t.md);
  ok(/chưa có lần chạy thành công nào/.test(trend([J('x',5)],[]).md),'chưa có lịch sử: ghi rõ')}
 const {flaky,flakyMd}=require('./ci-times.js'),j=(name,conclusion)=>({name,conclusion}),F=flaky([{sha:'a',jobs:[j('chất lượng','failure'),j('e2e','success')]},{sha:'a',jobs:[j('chất lượng','success'),j('e2e','success')]},{sha:'b',jobs:[j('e2e','failure')]},{sha:'c',jobs:[j('chất lượng','failure'),j('chất lượng','success')]}]);
 ok(F['chất lượng']===2&&!F.e2e&&/Chập chờn.*chất lượng 2 lần/.test(flakyMd(F,20))&&/Không phần nào chập chờn trong 20/.test(flakyMd({},20)),'phần chập chờn: cùng commit có lần lỗi, có lần đạt (chạy lại); lỗi thật (không lần nào đạt) không tính',F);
 const st=(name,a,b)=>({name,started_at:'2026-12-01T00:00:'+String(a).padStart(2,'0')+'Z',completed_at:'2026-12-01T00:00:'+String(b).padStart(2,'0')+'Z'}),
   Jx=(sCh,sT)=>({name:'bảo mật (phần 3)',conclusion:'success',started_at:'2026-12-01T00:00:00Z',completed_at:'2026-12-01T00:01:00Z',steps:[st('Set up job',0,2),st('Cài Chromium',2,2+sCh),st('Thử chèn mã độc',2+sCh,2+sCh+sT)]});
 const r2=table([Jx(27,9)],[Jx(5,9)]);ok(r2.slow===0&&/\| bảo mật \(phần 3\) \| 0:09 \| 0:09 \| \+0 s \(\+0%\) \| 0:29 \|/.test(r2.md)&&table([Jx(5,40)],[Jx(5,9)]).slow===1,'cài Chromium lâu hơn: không báo chậm (cột Cài đặt riêng); chính bài thử chậm đi thì vẫn báo',r2.md)}

console.log('12. Thẻ Sức khoẻ: thử khôi phục quá 35 ngày không chạy');
{const W={VC:{sec:{}}},D=864e5,ctx={window:W,document:{addEventListener(){}},Date};require('vm').runInNewContext(require('fs').readFileSync(require('path').join(__dirname,'..','vc-hl.js'),'utf8'),ctx);const r=x=>W.VC.sec.hlRows({bakT:Date.now(),...x},{},[]).filter(y=>/khôi phục/.test(y[1]));
 const a=r({run:{ok:true,t:Date.now()-40*D,name:'a',steps:[]}}),b=r({run:{ok:true,t:Date.now()-3*D,name:'a',steps:[]},off:{},offT:{ok:true,t:Date.now()-36*D,msg:'Mở được'}});
 ok(a[0][0]==='bad'&&/quá 35 ngày không chạy/.test(a[0][2])&&b[0][0]==='ok'&&b[1][0]==='bad'&&/quá 35 ngày không chạy/.test(b[1][2]),'thử khôi phục trên VPS hay ngoài VPS quá 35 ngày không chạy: dòng đỏ, ghi lịch có thể đã mất',[a,b])}

console.log('10. Bảo mật: ô CSV không bị chèn công thức');
{const {VC}=env(),q=VC.csvQ;
 ok(q('=HYPERLINK("http://x","bấm")')==='"\'=HYPERLINK(""http://x"",""bấm"")"','ô bắt đầu bằng = được thêm dấu \' và bọc ngoặc kép',q('=HYPERLINK("http://x","bấm")'));
 ok(['+1+1','-2+3','@SUM(A1)','\tx'].every(v=>q(v).startsWith("'")||q(v).startsWith('"\'')),'ô bắt đầu bằng + - @ tab cũng được vô hiệu');
 ok(q(-15000)==='-15000'&&q(0)==='0'&&q('Nguyễn Văn A')==='Nguyễn Văn A'&&q('a,b')==='"a,b"'&&q(null)==='','số âm giữ nguyên để tính được; chữ thường không đổi');
 const c=VC.auditCsv([{t:Date.now(),who:'=cmd|\' /C calc\'!A0',k:'Sửa',obj:'@x',b:'',a:'',x:''}]);ok(c.includes(",'=cmd")&&c.includes("'@x")&&!/,=|,@/.test(c),'file nhật ký quản trị xuất ra cũng đã vô hiệu công thức',c.slice(-80))}

console.log('8. Đồng bộ với máy chủ (hàng đợi, gộp khi hai nơi cùng sửa, mất mạng) và cất đơn cũ');
(async()=>{const S=require('./mock-server.js').makeServer(),A=env(),B=env();let down=false;
 for(const E of [A,B])E.VC.sync.send=async b=>{if(down)throw new Error('Failed to fetch');return JSON.parse(JSON.stringify(S.handle(JSON.parse(JSON.stringify(b)))))};
 const now=Date.now(),{VC:a}=A,{VC:b}=B;
 a.saveOrders([mkO('S1',now),mkO('S2',now)]);ok(!a.store.raw('vc_sync_q'),'chưa bật đồng bộ: không ghi hàng đợi');
 let r=await a.sync.enable('http://may-chu-thu','A');const d0=S.dump();
 ok(r.sent>=2&&!r.left&&d0.tables.orders.S1&&d0.tables.orders.S2,'bật đồng bộ: gửi toàn bộ dữ liệu đang có lên máy chủ',r);
 a.updOrder('S1',o=>{o.s=1;o.dId='D1'});ok(a.sync.status().pending===1,'sửa một đơn: hàng đợi có đúng 1 bản ghi',a.sync.status().pending);
 r=await a.sync.now();ok(r.sent===1&&S.dump().tables.orders.S1.dId==='D1','gửi bản ghi đã sửa',r);
 r=await b.sync.enable('http://may-chu-thu','B');ok(b.orders().find(o=>o.id==='S1')?.dId==='D1'&&b.orders().some(o=>o.id==='S2'),'máy thứ hai bật đồng bộ: nhận đơn của máy kia',r);
 // Hai máy cùng sửa một đơn khi chưa đồng bộ: trường khác nhau thì gộp đủ cả hai
 a.updOrder('S2',o=>{o.note2='Máy A ghi chú'});b.updOrder('S2',o=>{o.rate={star:5,tags:[],tip:0,msg:''}});
 await a.sync.now();r=await b.sync.now();await b.sync.now();await a.sync.now();
 const x1=a.orders().find(o=>o.id==='S2'),x2=b.orders().find(o=>o.id==='S2'),srv=S.dump().tables.orders.S2;
 ok(x1.note2==='Máy A ghi chú'&&x1.rate&&x1.rate.star===5&&x2.note2==='Máy A ghi chú'&&x2.rate.star===5&&srv.note2&&srv.rate,'hai máy sửa hai trường khác nhau của cùng đơn: gộp, cả hai máy và máy chủ đều có đủ',{x1,x2:x2.note2,r});
 ok(b.sync.status().log[0]&&b.sync.status().log[0].key==='S2'&&b.sync.status().log[0].keep==='merge','nhật ký đồng bộ ghi lần gộp',b.sync.status().log[0]);
 // Cùng sửa một trường: đơn lấy bản có số phiên bản lớn hơn
 a.updOrder('S1',o=>{o.s=2});a.updOrder('S1',o=>{o.s=3});b.updOrder('S1',o=>{o.s=4});
 await a.sync.now();await b.sync.now();await b.sync.now();await a.sync.now();
 ok(a.orders().find(o=>o.id==='S1').s===3&&b.orders().find(o=>o.id==='S1').s===3,'cùng sửa một trường: giữ bản có số phiên bản lớn hơn (máy sửa 2 lần)',[a.orders().find(o=>o.id==='S1').s,b.orders().find(o=>o.id==='S1').s]);
 // Mất mạng: giữ hàng đợi, có mạng lại thì gửi
 down=true;b.updOrder('S2',o=>{o.note3='Lúc mất mạng'});r=await b.sync.now();
 ok(r.err&&b.sync.status().pending===1&&b.sync.status().err==='net','mất mạng: báo lỗi mạng, giữ thay đổi trong hàng đợi',b.sync.status());
 down=false;r=await b.sync.now();await a.sync.now();ok(!b.sync.status().pending&&a.orders().find(o=>o.id==='S2').note3==='Lúc mất mạng','có mạng lại: gửi hàng đợi, máy kia nhận được',r);
 // Xoá một khuyến mãi, khách mới
 a.savePromos([{code:'GIAM10',pct:10}]);await a.sync.now();await b.sync.now();ok(b.promos().some(p=>p.code==='GIAM10'),'khuyến mãi tạo ở máy A có ở máy B');
 b.savePromos([]);await b.sync.now();await a.sync.now();ok(!a.promos().some(p=>p.code==='GIAM10')&&!S.dump().tables.promos.GIAM10,'xoá ở máy B thì máy A và máy chủ cũng xoá');
 const st=a.store.raw('vc_sync_q');ok(st==='{}','đồng bộ xong: hàng đợi trống',st);
 // Gộp ba chiều (hàm thuần)
 const m=a.sync.merge('users',{n:'A',e:1},{n:'A',e:2,x:1},{n:'B',e:1});ok(eq(m.rec,{n:'B',e:2,x:1})&&m.local,'gộp theo trường: lấy trường mỗi bên đã đổi',m);
 // Hai người cùng sửa một đơn lúc mất mạng: khách và tài xế cùng nhắn, khách đổi ghi chú, tài xế giao xong
 a.updOrder('S2',o=>{o.chat=[{f:'c',x:'Chào',t:now}]});await a.sync.now();await b.sync.now();
 a.updOrder('S2',o=>{o.chat.push({f:'c',x:'Tôi ở cổng sau',t:now+1});o.sos=[{t:now+3,by:'Khách',x:'Giúp',st:'Mới'}];o.note2='Cổng sau'});b.updOrder('S2',o=>{o.chat.push({f:'d',x:'Tôi tới rồi',t:now+2});o.s=4});b.updOrder('S2',o=>{o.sos=[{t:now+4,by:'Tài xế',x:'Xe hỏng',st:'Mới'}]});
 for(let i=0;i<2;i++){await a.sync.now();await b.sync.now()}await a.sync.now();{const z=S.dump().tables.orders.S2,g=V=>V.orders().find(o=>o.id==='S2');ok(z.chat.map(m=>m.x).join()==='Chào,Tôi ở cổng sau,Tôi tới rồi'&&z.sos.length===2&&z.s===4&&z.note2==='Cổng sau'&&[g(a),g(b)].every(o=>o.chat.length===3&&o.sos.length===2&&o.s===4),'hai người cùng nhắn, cùng bấm SOS lúc mất mạng: không mất tin nào',[z.chat,z.sos,z.s,z.note2,g(a).chat.length,g(b).chat.length])}
 {const m=a.sync.merge('orders',{sos:[{t:1,by:'K',x:'a',st:'Mới'}]},{sos:[{t:1,by:'K',x:'a',st:'Mới'},{t:2,by:'K',x:'b',st:'Mới'}]},{sos:[{t:1,by:'K',x:'a',st:'Đã xử lý'}]}).rec;ok(m.sos.length===2&&m.sos[0].st==='Đã xử lý','SOS đã xử lý không quay lại thành mới khi gộp',m.sos)}
 {const M=require('./ma-thua.js'),T=M.doc();ok(!M.thua(T).length,'không có hàm bỏ không',M.thua(T));ok(!M.mocoi(T).length,'không có tệp js không ai dùng',M.mocoi(T));ok(M.thua({'a.js':'function boKhong(){}function dung(){}dung()'}).length===1,'bài tìm mã thừa bắt được hàm bỏ không')}
 // Cất đơn cũ: chọn đơn đã xong quá 6 tháng, không còn việc đang mở
 const M=30.44*864e5,old=t=>({s:4,ts:[0,1,2,3,4].map(k=>t+k*6e4)}),O=[mkO('C1',now-8*M,old(now-8*M)),mkO('C2',now-2*M,old(now-2*M)),mkO('C3',now-8*M,{...old(now-8*M),claim:{st:'Chờ duyệt'}}),
   mkO('C4',now-8*M,{cancel:{t:now-8*M,by:'Khách'}}),mkO('C5',now-8*M,{s:1}),mkO('C6',now-8*M,{...old(now-8*M),vat:{done:0}}),mkO('C7',now-8*M,{...old(now-8*M),pay:'Công nợ doanh nghiệp',biz:'0904444444'})];
 ok(eq(a.kho.pick(O,now,6,{}),['C1','C4']),'cất đơn: chỉ đơn xong/huỷ quá 6 tháng, không còn khiếu nại, VAT, công nợ chưa thu',a.kho.pick(O,now,6,{}));
 ok(a.kho.pick(O,now,0,{}).length===0,'catThang = 0: tắt cất đơn');
 a.kho.cache=[{...mkO('Z1',now-9*M,old(now-9*M)),dId:'D1',drv:D1,total:50000,sub:50000,lines:[['Cước',50000]]}];
 ok(a.ordersAll().some(o=>o.id==='Z1')&&!a.orders().some(o=>o.id==='Z1')&&a.drvDone('D1').some(o=>o.id==='Z1'),'đơn đã cất vẫn tính vào thu nhập, đối soát (ordersAll)');
 // Hai loại tài xế: xe chính chủ (20%) và thuê xe NVC68 (tiền thuê mỗi ngày, 100% sau VAT)
 {const T=require('../vc-thue.js'),e=env().VC,H=864e5,c=T.chu,n0=T.nay();
  ok(T.denNgay('2027-01-01',3)==='2027-03-31'&&T.denNgay('2026-11-30',3)==='2027-02-28'&&T.denNgay('2027-01-31',3)==='2027-04-30'&&T.denNgay('2027-03-15',12)==='2028-03-14','hợp đồng 3 tháng, 12 tháng: ngày cuối đúng cả khi tháng ngắn');
  const d={id:'T1',n:'Thuê',veh:'c4',plate:'51A-1'};ok(T.ky1(d,{tu:'2027-01-01',th:5,gia:4e5})&&T.ky1(d,{tu:'2027-01-01',th:3,gia:0})&&!d.thue,'thời hạn lạ hoặc thiếu giá: không ký');
  T.ky1(d,{tu:'2027-01-01',th:3,gia:4e5});const h=d.thue.hd[0],g=(a,b)=>T.tien(d,T.so(a),T.so(b));
  ok(g('2026-12-01','2027-06-01')===90*4e5,'tính mọi ngày trong hợp đồng: 90 ngày × 400.000');
  T.doiGia(h,45e4,'2027-01-11');h.nghi['2027-01-12']='Xe hỏng';ok(g('2027-01-01','2027-01-14')===10*4e5+2*45e4,'đổi giá giữa chừng: ngày cũ giữ giá cũ; ngày miễn không tính');
  ok(/tới hết ngày 31\/03\/2027/.test(T.ky1(d,{tu:'2027-03-31',th:3,gia:4e5}))&&T.ky1(d,{tu:'2027-04-01',th:6,gia:5e5})===''&&T.tinh(d,new Date(2027,2,30)).con===2&&T.tinh(d,new Date(2027,2,30)).nx,'gia hạn: bắt đầu sau hợp đồng cũ, không chồng ngày');
  ok(T.tinh(d,new Date(2026,11,30)).st==='sap'&&T.chan(d,new Date(2026,11,30))&&!T.chan(d,new Date(2027,0,1))&&T.tinh(d,new Date(2027,9,1)).st==='het','chưa tới ngày hoặc hết hợp đồng: dừng nhận đơn');
  // Chia tiền và đối soát
  ok(e.chia({vt:10},1e5)===70909&&e.chia({vt:10,thue:1},1e5)===90909,'khách trả 100.000: xe chính chủ 70.909, thuê xe 90.909 (VAT 9.091)');
  const k={maBin:'970436',ten:'Vietcombank',soTk:'0071000',chuTk:'nguyen van a'},Z={id:'T2',n:'Thuê 2',ph:'0905555555',veh:'c4',plate:'51A-2',own:{loai:'cty'},tkn:T.sach(k)};T.ky1(Z,{tu:c(n0-2),th:3,gia:4e5});
  const D3={id:'T3',n:'Chủ',ph:'0906666666',veh:'c4',plate:'51A-3',tkn:T.sach(k)},D4={id:'T4',n:'Chưa TK',ph:'0907777777',veh:'c4',plate:'51A-4'};e.saveDrivers([Z,D3,D4]);
  const dat=(id,dr,x)=>{e.saveOrders([mkO(id,Date.now(),{pay:'Chuyển khoản',manual:true,kind:'ride',vt:10,total:1e5,sub:1e5,s:0,...x}),...e.orders()]);e.updOrder(id,o=>{o.dId=dr;o.drv=['x','','',dr];o.s=1});return e.orders().find(o=>o.id===id)};
  const a1=dat('K1','T2'),a2=dat('K2','T3'),a3=dat('K3','T4'),a4=dat('K4','T3',{pre:1}),a5=dat('K5','T3',{pay:'Ví NVC'});
  ok(a1.thue===1&&a1.pay===T.TX&&a1.tkTx.soTk==='0071000'&&a1.tkTx.chuTk==='NGUYEN VAN A'&&!a2.thue&&a2.pay===T.TX,'có tài xế nhận: khách chuyển khoản vào tài khoản riêng của tài xế',[a1.pay,a2.pay]);
  ok(a3.pay==='Tiền mặt'&&a3.hetCk===1&&!a3.tkTx&&a4.pay===T.CK&&a5.pay==='Ví NVC','tài xế chưa có tài khoản: khách trả tiền mặt, không chuyển cho công ty');
  {const f=x=>({pay:'Người nhận trả',s:1,fd:{tq:1,tm:1,tien:1e5},total:2e4,sub:2e4,...x}),g1=T.gan(f({dId:'T3'}),null,()=>D3),m=e.money({...g1,vt:10}),v=e.money({...g1,vt:10,vang:1});ok(g1.pay===T.TX&&m.cash===12e4&&m.net===2e4-m.fee&&v.net===-1e5-v.fee,'đơn món: thu 120.000, tiền món đã trả quán không tính nợ; khách bỏ đơn thì NVC bù tiền món',[g1.pay,m,v]);
   const g2=T.gan(f({dId:'T4'}),null,()=>D4);ok(g2.pay==='Người nhận trả'&&!g2.hetCk&&T.gan({...g1,dId:null,s:0},g1,()=>null).pay==='Người nhận trả','đơn món: tài xế chưa có tài khoản hoặc trả đơn thì về tiền mặt');
   const h={...a3,dId:'T3',s:1},w=T.gan({...h},a3,()=>D3),z=T.gan({...mkO('K9',1,{pay:'Tiền mặt',dId:'T4',s:1}),hetCk:1},{pay:'Tiền mặt',dId:'T4'},()=>D4);ok(w.pay===T.TX&&!w.hetCk&&z.pay==='Tiền mặt','đổi sang tài xế có tài khoản: lại chuyển khoản được; đơn tiền mặt không bị đổi',[w.pay,z.pay])}
  e.updOrder('K2',o=>{o.dId=null;o.drv=null;o.s=0});const b2=e.orders().find(o=>o.id==='K2');ok(b2.pay===T.CK&&!b2.tkTx&&T.cho(b2),'tài xế trả đơn: bỏ tài khoản cũ, chờ tài xế khác');
  e.updOrder('K1',o=>{o.s=4;o.ts=[0,1,2,3,4].map(()=>Date.now())});const L=e.ledger('T2');
  ok(L.rent===2*4e5&&L.bonus===0&&L.bal===8e5+1e5-90909,'đối soát người thuê xe: nợ = 2 ngày thuê + VAT 9.091 của chuyến khách trả thẳng',[L.rent,L.bonus,L.bal]);
  e.updOrder('K3',o=>{o.s=4;o.ts=[0,1,2,3,4].map(()=>Date.now())});ok(e.ledger('T4').bal===1e5-70909,'xe chính chủ chưa có tài khoản: cầm 100.000 tiền mặt, nộp NVC 29.091',e.ledger('T4').bal);
  // Phút chạy: có phút theo đường thật thì dùng, vô lý thì bỏ; đường dài không tính như trong phố. Máy chủ và app phải ra cùng số
  {const M=require('../server/nvc-gio.js'),G=M.phutDi,F=e.phutDi,X=[[165,0,156],[165,0],[165,1],[6.24,0,24.2],[5,0],[165,0,5],[165,0,5000],[30,1,0,2.4],[1,0,2]];ok(X.every(x=>G(...x)===F(...x)),'phút chạy: máy chủ và app tính giống nhau',X.map(x=>[G(...x),F(...x)]));
   ok(F(165,0,156)===156&&F(5,0)===20&&F(165,0)===240&&F(165,0,5)===240&&F(165,0,5000)===240,'165 km ô tô: theo bản đồ 156 phút, không có bản đồ 4 giờ');
   const t=Date.now()-6e4,g={id:'G',kind:'goods',vid:'van',manual:true,s:2,ts:[t,t,t],t,eta:t+1,km:165,drops:['B']},z={...g,pdi:156},f=o=>(e.gioMoc(o)-t)/6e4;ok(f(z)===195&&f(g)===295&&M.moc(z)===e.gioMoc(z)&&M.moc(g)===e.gioMoc(g),'giao hàng đường dài: mốc giờ giao theo đường thật',[f(z),f(g)])}
  const p=e.profit(n0*H-864e5*3,Date.now()+H);ok(p.rent===8e5,'báo cáo lợi nhuận cộng tiền thuê xe',p.rent)}
 console.log(`\n${pass} đạt, ${fail} lỗi`);process.exit(fail?1:0)})().catch(e=>{console.error(e);process.exit(1)});