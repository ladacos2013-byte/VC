// Mỗi mục kiểm thử nằm ở tests/e2e/NN-ten.js; file này chứa phần dùng chung và chạy các mục.
// Kiểm thử tự động trên cả 4 trang (app khách, app tài xế, quản trị, theo dõi đơn): luồng đặt giao hàng từ đầu đến cuối,
// tính năng chọn tài xế, huỷ đơn, bảng kê tuần, thông báo cho khách, bảng giá, và giao diện điện thoại không tràn ngang.
// Chạy: python3 -m http.server 8765 (ở thư mục gốc repo) rồi: node tests/e2e.js
// Cần gói playwright (npm i playwright) và trình duyệt Chromium (npx playwright install chromium).
// Dữ liệu là dữ liệu mẫu, chỉ nằm trong bộ nhớ trình duyệt của lần chạy thử.
const {chromium}=require('playwright');
const U=process.env.VC_URL||'http://localhost:8765/';
let fail=0,pass=0;
// Nhiều bài tính theo "hôm nay" (đơn xong 30 phút trước, nợ hôm trước…). Chạy gần nửa đêm (21:00–03:00) thì dời đồng hồ của Node và mọi trang
// về 12:00 cùng ngày (đồng hồ vẫn chạy) để không lệch ngày. E2E_AT=00:05 đặt giờ chạy thử để tái hiện lỗi lệch ngày.
const SHIFT=(()=>{const n=new Date(),h=n.getHours(),at=process.env.E2E_AT,t=new Date(n);if(at){const [H,M]=at.split(':').map(Number);t.setHours(H,M||0,0,0)}else if(h>=21||h<3)t.setHours(12,0,0,0);else if(!process.env.E2E_NGAY)return 0;t.setDate(t.getDate()+(+process.env.E2E_NGAY||0));return t-n})(); // E2E_NGAY=2: chạy như thể 2 ngày sau (thử ngày lễ)
const shiftDate=off=>{const D=Date;class X extends D{constructor(...a){if(a.length)super(...a);else super(D.now()+off)}static now(){return D.now()+off}}(typeof window!=='undefined'?window:global).Date=X};
if(SHIFT){shiftDate(SHIFT);console.log('Đồng hồ chạy thử: '+new Date().toString().slice(0,24))}
// Mục lỗi: chụp màn hình mọi trang đang mở vào FAIL_SHOTS (GitHub lưu thành artifact) để xem lỗi ngay
// PART=1..4: GitHub chạy 4 phần song song, mỗi phần khoảng 2,3 phút (chia theo thời gian đo bằng TIMES=1). Không đặt PART thì chạy hết.
// Thêm mục mới thì đưa vào phần đang nhẹ nhất. Mục không có trong bảng chạy ở phần 4.
const PARTS={1:[12,10,3,25,4,21,5,30,31,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,58],2:[7,9,22,6,17,26,1,28,29,32,33,59,60,71],3:[85,23,8,19,16,27,14,13,35,37],4:[15,24,2,18,11,20,34,36,86]};
const PART=process.env.PART,ONLY=process.env.ONLY,RUN=n=>ONLY?ONLY.split(',').includes(String(n)):!PART||(PARTS[PART]||[]).includes(n)||(PART==='4'&&!Object.values(PARTS).flat().includes(n)); // ONLY=16 chạy riêng một mục
const FS=process.env.FAIL_SHOTS||process.env.SHOTS,PEND=[];let BR=null;
if(process.env.FAIL_SHOTS)require('fs').mkdirSync(process.env.FAIL_SHOTS,{recursive:true});
const ok=(c,msg,extra)=>{if(c){pass++;console.log('  ✓ '+msg)}else{fail++;console.log('  ✗ '+msg+(extra!==undefined?' → '+JSON.stringify(extra):''));
  if(FS&&BR){const n=fail,slug=msg.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/[^a-zA-Z0-9]+/g,'-').slice(0,50);BR.contexts().flatMap(c=>c.pages()).forEach((p,i)=>PEND.push(p.screenshot({path:`${FS}/LOI-${n}-${slug}-${i}.png`}).catch(()=>{})))}}};
const SH=process.env.SHOTS,shot=async(p,n)=>{if(SH)await p.screenshot({path:SH+'/'+n+'.png'})};
// Chờ theo điều kiện thay vì chờ cố định: máy GitHub chậm hơn vẫn không báo lỗi oan. Trả về true/false, hết giờ thì false.
const until=(p,fn,arg,ms=6000)=>p.waitForFunction(fn,arg,{timeout:ms,polling:100}).then(()=>true,()=>false);
const see=async(loc,re,ms=6000)=>{const t=Date.now();do{const x=await loc.innerText().catch(()=>'');if(re.test(x))return true;await new Promise(r=>setTimeout(r,100))}while(Date.now()-t<ms);return false};
const T=s=>String(s).replace(/\s+/g,' ');

// Dữ liệu mẫu: khách A (ví 2.000.000 đ, lưu Khoa D10 là tài xế yêu thích), các chuyến xa Chợ Bến Thành → Vũng Tàu
function seed(){const D={D10:['Khoa','51K-450.27','0901000010','D10'],D5:['Quang','51K-205.18','0901000005','D5']},A='0909123456';
  localStorage.vc_users=JSON.stringify({[A]:{ph:A,n:'Nguyễn Văn A',t:Date.now(),ref:'VC123456',saved:[],pays:{wallet:2000000,links:[],cards:[],def:'Ví NVC',tx:[]},vouchers:[],inbox:[],chat:[],fav:['D10']}});
  localStorage.setItem(VC.K.sess,JSON.stringify(A));
  const mk=(id,h,o)=>{const t=Date.now()-h*3600e3;return {id,t,uid:A,sn:'Nguyễn Văn A',sp:A,rn:'Nguyễn Văn A',rp:A,from:'Chợ Bến Thành, Quận 1',to:'Bãi Sau, Vũng Tàu',drops:['Bãi Sau, Vũng Tàu'],kind:'ride',pax:1,what:'1 người',vid:'c4',veh:'Ô tô 4 chỗ',km:87.1,pay:'Ví NVC',manual:true,s:0,ts:[t],chat:[],otp:['1234'],total:954000,sub:954000,lines:[['Cước ô tô 4 chỗ (87,1 km)',954000]],...o}};
  const done=(id,h,dId,o)=>mk(id,h,{s:4,ts:[0,1,2,3,4].map(k=>Date.now()-h*3600e3+k*600e3),dId,drv:D[dId],...o});
  const pick=(n,extra)=>({want:'D10',wantN:'Khoa',pickFee:n,total:954000+n,sub:954000+n,lines:[['Cước',954000],['Phí chọn tài xế Khoa',n]],...extra});
  localStorage.vc_orders=JSON.stringify([
    done('VC400001',96,'D10'),done('VC400002',72,'D10',{rate:{star:5,tags:['Nhiệt tình'],tip:0,msg:'Anh Khoa lái êm'}}),
    done('VC400003',48,'D10',pick(500000,{pickCut:0.3,rate:{star:5,tags:[],tip:0,msg:''}})),
    done('VC400006',30,'D10',pick(300000,{pickDisc:200000,pickCut:0.3,rate:{star:2,tags:['Trễ giờ'],tip:0,msg:'Đến trễ 40 phút'}})),
    mk('VC400004',0.5,{want:'D10',wantN:'Khoa',wantNo:true,wantWhy:'Quá xa điểm đón',pickFee:500000,pickRef:Date.now()-60e3}),
    mk('VC400005',0.05,pick(500000,{wantT:Date.now(),wantMin:15,pay:'Tiền mặt'})),
    mk('VC400007',0.1,pick(500000,{at:Date.now()+20*3600e3,wantT:Date.now(),wantMin:18*60,km:87.1})),
    mk('VC400008',0.1,{at:Date.now()+20.5*3600e3,dId:'D10',drv:D.D10,s:1,ts:[Date.now()-6e5,Date.now()-3e5]}),
    done('VC400009',0.7,'D10')]);
  const DR=VC.drivers();DR.find(d=>d.id==='D5').areas='Vũng Tàu, Long Hải';VC.saveDrivers(DR)}

(async()=>{const b=await chromium.launch();BR=b;const ERR=[];
  // Ô bản đồ OpenStreetMap: kiểm thử không tải từ máy chủ thật, trả ô màu nền thay thế
  {const _nc=b.newContext.bind(b),TILE=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGO4/+IOAAVNAqRW9JQaAAAAAElFTkSuQmCC','base64');b.newContext=async o=>{const g=o&&o.__gates;if(g){o={...o};delete o.__gates}const c=await _nc(o);if(SHIFT)await c.addInitScript(shiftDate,SHIFT);await c.route(/tile\.openstreetmap\.org/,r=>r.fulfill({status:200,contentType:'image/png',body:TILE}));if(!g)await require('./gates-off.js')(c);return c}}
  // Đã xem hướng dẫn lần đầu (trừ mục kiểm thử riêng phần hướng dẫn) để hộp hướng dẫn không che các nút
  const nc=async o=>{const c=await b.newContext(o);await c.addInitScript(()=>{try{for(const k of ['vc_tour_c','vc_tour_d',...(localStorage.getItem('vc_test_cp')?[]:['vc_cp'])])if(!localStorage.getItem(k))localStorage.setItem(k,'1')}catch(e){}});return c};
  const page=async(ctx,f)=>{const p=await ctx.newPage();p.on('pageerror',e=>{ERR.push(f+': '+e.message);if(process.env.ERRDBG)console.log('PAGEERR',f,e.stack)});await p.goto(U+f);await p.waitForTimeout(1800);return p};
  const phone={viewport:{width:390,height:844}};

  // Mỗi mục nằm trong một file tests/e2e/NN-ten.js, chạy lần lượt theo số mục
  const H={b,nc,page,phone,ok,see,until,shot,seed,T,U,SH,ERR},DIR=require('path').join(__dirname,'e2e');
  for(const f of require('fs').readdirSync(DIR).filter(f=>/^\d+-.*\.js$/.test(f)).sort()){const n=parseInt(f);if(RUN(n)){const t0=Date.now();await require(DIR+"/"+f)(H);if(process.env.TIMES)console.log(`⏱ mục ${n}: ${((Date.now()-t0)/1000).toFixed(1)} s`)}}
  await Promise.all(PEND);
  await b.close();
  ok(ERR.length===0,'không có lỗi JavaScript trên trang',ERR);
  console.log(`\n${pass} đạt, ${fail} lỗi`);process.exit(fail?1:0)})().catch(e=>{console.error(e);process.exit(1)});
