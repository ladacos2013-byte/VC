// Giờ giao dự kiến của đơn giao hàng (server/nvc-gio.js): chỉ có sau khi lấy hàng, tắc đường thì tính lại.
// Chạy trong tests/server.js, hoặc riêng: node tests/gio-giao.js
const moc=require('../server/nvc-gio.js');
module.exports=async({ok,makeServer})=>{console.log('Giờ giao dự kiến: có sau khi lấy hàng, tắc đường thì tính lại');const M=6e4;let t=Date.parse('2026-12-30T03:00:00Z');
  // Đường thẳng 10 km lên hướng bắc, bản đồ nói đi 20 phút (0,5 km/phút). di(km) đưa xe tới km thứ mấy
  const A=[10.7,106.7],KM=1/111.195,at=km=>[A[0]+km*KM,A[1]],B=at(10);let hoi=0;
  const G=moc({now:()=>t,duong:async([a,b])=>{hoi++;const k=Math.abs(b[0]-a[0])/KM;return [k,k*2,[a,b]]}}),od=x=>({id:'G',kind:'',vid:'bike',s:3,ts:[t,t,t,t],eta:t+1,km:10,drops:['B'],gp:[A,B],...x});
  const chay=async(o,v,phut,km=0,L=[],cu=null)=>{for(let i=0;i<=phut*2;i++){if(i){t+=M/2;km+=v/2}L.push([t,...at(km)]);cu=await G.tinh(o,L,cu)||cu}return {cu,km,L}},con=r=>(r.cu.e[0]-t)/M;
  let o=od({id:'G1'}),r=await chay(o,.5,0);ok(Math.abs(con(r)-20)<.1,'vừa đi: đúng số phút của bản đồ',con(r));const dau=r.cu.e[0];
  r=await chay(o,.5,6,0,r.L,r.cu);ok(Math.abs(con(r)-14)<1.2&&Math.abs(r.cu.e[0]-dau)<1.2*M,'đi đúng tốc độ: giờ giao không đổi',con(r));
  const h0=r.cu.e[0];r=await chay(o,.02,8,r.km,r.L,r.cu);ok(r.cu.e[0]-h0>10*M&&r.cu.f[0]===dau,'tắc đường 8 phút: giờ giao lùi hơn 10 phút, vẫn nhớ giờ lúc đầu',(r.cu.e[0]-h0)/M);
  const h1=r.cu.e[0];r=await chay(o,.5,11,r.km,r.L,r.cu);ok(h1-r.cu.e[0]>3*M,'hết tắc, chạy lại bình thường: giờ giao sớm lên',(h1-r.cu.e[0])/M);ok(hoi<=4,'đi đúng đường: không hỏi bản đồ liên tục',hoi);
  hoi=0;o=od({id:'G2',s:2});r=await chay(o,0,9);ok(Math.abs(con(r)-20)<.1,'đã lấy hàng, chưa bắt đầu giao: đứng yên không tính là tắc đường',con(r));
  ok(await G.tinh(od({s:1}),r.L)===null&&await G.tinh(od({kind:'ride'}),r.L)===null&&await G.tinh(od({pool:1}),r.L)===null&&await G.tinh(od({cancel:{t}}),r.L)===null,'chưa lấy hàng, đi xe, đơn ghép, đơn huỷ: không tính');
  o=od({id:'G3',drops:['B','C'],gp:[A,at(5),B],seq:[1,0]});r=await chay(o,0,0);ok(Math.abs((r.cu.e[1]-t)/M-20)<.1&&Math.abs((r.cu.e[0]-t)/M-35)<.1,'nhiều điểm giao: tính theo thứ tự tài xế đi, thêm 5 phút mỗi điểm',r.cu.e);
  // Qua máy chủ thật
  t=Date.parse('2026-12-30T05:00:00Z');const S=makeServer({otp:'show',now:()=>t,push:false,vmFetch:async()=>{throw new Error('mang')}}),q=(p,b)=>S.api('POST','/api/'+p,b,'1.1.1.9');S.admSet('chu','matkhau123','chu');const L=(ph,role)=>q('login',{ph,role,code:q('otp',{ph,role})[1].demo})[1].tok,a=q('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok;
  const sv=(b,k)=>(S.db.prepare('SELECT sv FROM rec WHERE tbl=? AND key=?').get(b,k)||{}).sv||0,put=(b,k,x)=>q('sync',{toks:{a},since:0,changes:[{tbl:b,key:k,rec:x,base:sv(b,k)}]});put('drivers','D1',{id:'D1',n:'Minh',ph:'0901000001',veh:'bike',plate:'59',lock:false});const d=L('0901000001','d'),c=L('0909000001','c'),TK='g'.repeat(14);
  const x={id:'N1',uid:'0909000001',kind:'',manual:true,t,s:1,ts:[t,t],from:'A',to:'C',drops:['B','C'],rcv:[{n:'Lan'},{n:'Hoa'}],otp:['1','2'],vid:'bike',veh:'Xe máy',total:50000,pay:'Tiền mặt',km:10,eta:t+40*M,gp:[A,at(5),B],tk:TK,chat:[],dId:'D1',drv:['Minh','59','0901000001','D1']},cho=()=>new Promise(z=>setTimeout(z,400)),
    den=async f=>{await cho();for(let i=0;i<20&&!f(q('at',{toks:{c},id:'N1'})[1]);i++)await new Promise(z=>setTimeout(z,250))}, // máy chậm: chờ tới khi máy chủ tính xong, tối đa 5 giây
    g=p=>q('gps',{toks:{d},id:'N1',p});
  put('orders','N1',x);g(A);await cho();let h=q('theo',{id:'N1',d:0,k:TK})[1],k=q('at',{toks:{c},id:'N1'})[1];ok(h.o.eta===0&&!h.gio&&!k.gio,'chưa lấy hàng: người nhận và khách không có giờ giao',[h.o.eta,h.gio,k.gio]);
  t+=M;put('orders','N1',{...x,s:3,ts:[t,t,t,t]});g(A);await den(k=>k.gio);h=q('theo',{id:'N1',d:0,k:TK})[1];k=q('at',{toks:{c},id:'N1'})[1];ok(k.gio&&k.gio.e[0]>t&&k.gio.e[1]>k.gio.e[0]&&h.gio.e[0]===k.gio.e[0]&&!('1' in h.gio.e)&&!('1' in h.gio.f)&&h.o.eta>t,'lấy hàng rồi: có giờ từng điểm, người nhận chỉ thấy giờ của mình',[h.gio,k.gio]);
  const e0=k.gio.e[0];for(let i=0;i<16;i++){t+=M/2;g(at(i*.01))}await cho();t+=M/2;g(at(.2));await den(k=>k.gio&&k.gio.e[0]-e0>8*M);t+=M/2;const y=g(at(.2))[1];k=q('at',{toks:{c},id:'N1'})[1];ok(k.gio.e[0]-e0>8*M&&y.gio&&y.gio.e[0]-e0>8*M,'xe gần như đứng yên: khách và tài xế đều thấy giờ lùi lại',(k.gio.e[0]-e0)/M);
  put('orders','N1',{...x,s:3,ts:[t,t,t,t],okd:[true]});h=q('theo',{id:'N1',d:0,k:TK})[1];ok(!h.gio,'điểm đã giao xong: không gửi giờ nữa');S.db.close()};
if(require.main===module){let f=0;module.exports({ok:(c,m,x)=>{if(!c)f++;console.log(c?'  ✓ '+m:'  ✗ '+m+' → '+JSON.stringify(x))},makeServer:require('../server/nvc-server.js').makeServer}).then(()=>process.exit(f?1:0))}
