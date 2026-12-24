// Sinh cơ sở dữ liệu mẫu lớn để thử tốc độ, rồi đo luôn mấy việc hay dùng. Tên, số điện thoại đều bịa.
// Chạy: node tests/sinh-mau.js mau.db 50000 5000 300   (tệp, số đơn, số khách, số tài xế; mặc định 20000 đơn, 2000 khách, 200 tài xế)
// Mở thử: NVC_DB=mau.db node server/nvc-server.js. Tài khoản quản trị: chu / matkhau123. Không bao giờ ghi đè tệp có sẵn, không ghi vào /var/lib/nvc.
const fs=require('fs'),os=require('os'),path=require('path'),{makeServer}=require('../server/nvc-server.js');
const [tep,a,b,c]=process.argv.slice(2),ND=+a||20000,NK=+b||2000,NT=+c||200,tam=!tep,F=path.resolve(tep||path.join(fs.mkdtempSync(path.join(os.tmpdir(),'nvc-mau-')),'mau.db'));
if(F.startsWith('/var/lib/nvc')||fs.existsSync(F)){console.error('Không ghi: tệp đã có hoặc nằm trong thư mục dữ liệu thật. Chọn tên khác.');process.exit(1)}
let sd=7;const r=()=>(sd=(sd*1103515245+12345)%2147483648)/2147483648,ch=L=>L[Math.floor(r()*L.length)],so=(i,p)=>p+String(1000000+i); // số ngẫu nhiên cố định: lần nào chạy cũng ra dữ liệu giống nhau
const HO=['Nguyễn','Trần','Lê','Phạm','Hoàng','Võ','Đặng','Bùi'],TEN=['An','Bình','Chi','Dũng','Hà','Khoa','Lan','Minh','Nga','Phúc','Quân','Thảo','Tuấn','Vy'],DU=['Lê Lợi','Nguyễn Huệ','Cách Mạng Tháng 8','Phan Xích Long','Võ Văn Ngân','Quang Trung','Lạc Long Quân','Nguyễn Văn Linh'],QU=['Quận 1','Quận 3','Quận 7','Bình Thạnh','Gò Vấp','Tân Bình','Thủ Đức','Phú Nhuận'];
const ten=()=>ch(HO)+' '+ch(TEN),dc=()=>`${1+Math.floor(r()*300)} ${ch(DU)}, ${ch(QU)}`,XE=[['bike','Xe máy',30000],['bike','Xe máy',45000],['bike','Xe máy',28000],['van','Xe van',190000],['c4','Ô tô 4 chỗ',90000]];
const S=makeServer({file:F,push:false,otp:'show'}),A=(p,x)=>S.api('POST','/api/'+p,x,'9.9.9.9');S.admSet('chu','matkhau123','chu');const tk=A('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok,now=Date.now();
const ghi=(tbl,L)=>{for(let i=0;i<L.length;i+=1000){const z=A('sync',{toks:{a:tk},since:0,limit:1,changes:L.slice(i,i+1000).map(x=>({tbl,key:x.ph&&tbl==='users'?x.ph:x.id,rec:x,base:0}))})[1];if(!z||!z.ok||z.ok.length!==Math.min(1000,L.length-i))throw new Error('máy chủ không nhận dữ liệu mẫu '+tbl)}};
const t0=Date.now(),K=Array.from({length:NK},(_,i)=>({ph:so(i,'091'),n:ten(),t:now-Math.floor(r()*400)*864e5,saved:[{n:'Nhà',a:dc()}],pays:{wallet:0,links:[],cards:[],tx:[]}})),T=Array.from({length:NT},(_,i)=>({id:'M'+i,n:ten(),ph:so(i,'093'),veh:i%4?'bike':i%8?'van':'c4',plate:'59-'+String(10000+i),on:i%3===0,lock:false}));
ghi('users',K);ghi('drivers',T);const D=[];
for(let i=0;i<ND;i++){const k=K[Math.floor(r()*r()*NK)],x=ch(XE),dr=T[Math.floor(r()*NT)],t=now-Math.floor(r()*r()*365*864e5)-6e5,h=r(),to=dc(),g=Math.round(x[2]*(.8+r()*1.4)/1000)*1000,ts=[0,1,2,3,4].map(j=>t+j*9e5),huy=h<.08,o={id:'MAU'+i,uid:k.ph,sn:k.n,sp:k.ph,t,vid:x[0],veh:x[1],from:dc(),to,drops:[to],rcv:[{n:ten(),p:so(i%9000,'098')}],otp:['1234'],km:Math.round(20+r()*150)/10,lines:[['Cước xe',g]],sub:g,total:g,pay:r()<.7?'Tiền mặt':'Chuyển khoản',what:'Hàng mẫu',manual:true,chat:[],cod:r()<.2?Math.round(r()*20)*50000:0};
  if(x[0]==='c4'){o.kind='ride';o.pax=1;o.rn=k.n;o.rp=k.ph;o.rcv=[]}
  if(huy)Object.assign(o,{s:0,ts:[t],cancel:{t:t+3e5,by:'Khách',why:'Đổi ý'}});else Object.assign(o,{s:4,ts,dId:dr.id,drv:[dr.n,dr.plate,dr.ph,dr.id],...(r()<.4?{rate:{star:r()<.9?5:3,tags:[]}}:{})});D.push(o)}
ghi('orders',D);{const u=S.db.prepare("UPDATE rec SET t=? WHERE tbl='orders' AND key=?");S.db.exec('BEGIN');for(const o of D)u.run(o.t+36e5,o.id);S.db.exec('COMMIT')} // lần sửa cuối đúng ngày của đơn, không thì đơn nào cũng coi như mới
console.log(`Đã sinh ${ND} đơn, ${NK} khách, ${NT} tài xế trong ${((Date.now()-t0)/1e3).toFixed(1)} giây · ${(fs.statSync(F).size/1048576).toFixed(1)} MB${tam?'':' · '+F}`);
let xau=0;const doT=(n,max,f)=>{const L=[];for(let i=0;i<5;i++){const z=performance.now();f();L.push(performance.now()-z)}L.sort((x,y)=>x-y);const v=L[2],ok=v<max;if(!ok)xau++;console.log(`  ${ok?'✓':'✗'} ${n}: ${v.toFixed(0)} ms (mức chấp nhận ${max} ms)`)};
const kt=A('login',{ph:K[0].ph,role:'c',code:A('otp',{ph:K[0].ph,role:'c'})[1].demo})[1].tok;
// Lần tải đầu chia thành nhiều trang: gọi tới khi hết như app thật
const het=(tk,x)=>{let cur=0,n=0,r;do{r=A('sync',{toks:tk,since:cur,changes:[],...x})[1];cur=r.cursor;n+=r.changes.length}while(r.more);return {cur,n}};
const q1=het({a:tk},{recent:60}),q2=het({c:kt}),cu=A('old',{toks:{a:tk},q:K[0].ph,days:60,lim:500})[1];console.log(`  quản trị nhận ${q1.n} bản ghi, khách nhận ${q2.n}, tìm thấy ${cu.list.length} đơn cũ`);
if(!q1.n||!q2.n||!cu.list.length){xau++;console.log('  ✗ một phép đo không trả về dữ liệu')}
doT('quản trị mở trang, tải đơn 60 ngày',4000,()=>het({a:tk},{recent:60}));
doT('khách đăng nhập máy mới',300,()=>het({c:kt}));
doT('quản trị tìm đơn cũ theo số điện thoại',1500,()=>A('old',{toks:{a:tk},q:K[0].ph,days:60,lim:500}));
doT('đồng bộ khi không có gì mới',20,()=>A('sync',{toks:{a:tk},since:q1.cur,changes:[],recent:60}));
if(tam)fs.rmSync(path.dirname(F),{recursive:true,force:true});process.exit(xau?1:0);
