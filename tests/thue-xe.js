// Hai loại tài xế qua máy chủ thật: đăng ký thuê xe, tài khoản riêng, chuyển khoản cho tài xế (server/nvc-server.js + vc-thue.js).
// Chạy trong tests/server.js, hoặc riêng: node tests/thue-xe.js
module.exports=async({ok,makeServer})=>{console.log('Hai loại tài xế: xe chính chủ, thuê xe NVC68');
  let t=Date.now();const S=makeServer({otp:'show',now:()=>t,push:false}),q=(p,b)=>S.api('POST','/api/'+p,b,'1.1.2.'+(++q.n%200));q.n=0;S.admSet('chu','matkhau123','chu');
  const a=q('login',{role:'a',u:'chu',pw:'matkhau123'})[1].tok,L=(ph,role)=>q('login',{ph,role,code:q('otp',{ph,role})[1].demo})[1].tok,db=(b,k)=>S.dump().tables[b][k],sv=(b,k)=>(S.db.prepare('SELECT sv FROM rec WHERE tbl=? AND key=?').get(b,k)||{}).sv||0;
  const ghi=(toks,b,k,rec)=>q('sync',{toks,since:0,changes:[{tbl:b,key:k,rec,base:sv(b,k)}]})[1],sach=({v,mt,...x})=>x;
  const J='data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==',tkn={maBin:'970436',ten:'Vietcombank',soTk:'0071000123',chuTk:'le thue'},F={ph:'0908888881',n:'Lê Thuê',veh:'c7',pics:{av:J,cf:J,cb:J,bl:J}},c=q('otp',{ph:F.ph,role:'r'})[1].demo;
  ok(q('apply',{...F,code:c})[0]===400&&q('apply',{...F,thue:{th:6},code:c})[0]===400&&q('apply',{...F,thue:{th:5},tkn,code:c})[0]===400,'đăng ký thiếu biển số, thuê xe thiếu tài khoản hoặc sai thời hạn: từ chối');
  const r=q('apply',{...F,thue:{th:6,hd:[{gia:1}]},tkn,code:c}),id=r[1].id,z=db('drivers',id);ok(r[0]===200&&z.pend&&z.thue.th===6&&!z.thue.hd.length&&z.own.loai==='cty'&&z.tkn.chuTk==='LE THUE','đăng ký thuê xe: không cần biển số và cà vẹt, không tự đặt được giá',r);
  const T=require('../vc-thue.js'),{pend,lock,...y}=sach(z);T.ky1(y,{tu:T.chu(T.nay()),th:6,gia:6e5});y.plate='51K-777.77';ghi({a},'drivers',id,y);const d=L(F.ph,'d');
  // Tài xế không tự sửa được hợp đồng; tài khoản sai thì bỏ
  ghi({d},'drivers',id,{...sach(db('drivers',id)),on:true,thue:{hd:[]},tkn:{...tkn,soTk:'12ab'}});let w=db('drivers',id);ok(w.thue.hd.length===1&&w.thue.hd[0].gias[0].gia===6e5&&!w.tkn&&w.on===true,'tài xế không sửa được giá thuê; số tài khoản sai không lưu',[w.thue,w.tkn]);
  ghi({d},'drivers',id,{...sach(w),tkn});ok(db('drivers',id).tkn.soTk===tkn.soTk,'tài xế tự khai tài khoản nhận tiền');
  // Khách không thấy tài khoản, hợp đồng trong hồ sơ tài xế
  const k=L('0904444444','c'),o={id:'VT1',t,uid:'0904444444',sn:'Khách',sp:'0904444444',from:'A',to:'B',drops:['B'],kind:'ride',vid:'c7',veh:'Ô tô 7 chỗ',km:5,total:1e5,sub:1e5,pay:T.CK,manual:true,s:0,ts:[t],otp:['1234'],chat:[],drv:null,lines:[['Cước',1e5]]};
  ghi({c:k},'orders','VT1',o);const pr=JSON.stringify(q('sync',{toks:{c:k},since:0,changes:[]})[1]);ok(pr.includes('51K-777.77')&&!pr.includes(tkn.soTk)&&!pr.includes('gias'),'khách không thấy tài khoản, hợp đồng trong hồ sơ tài xế');
  // Tài xế nhận: máy chủ ghi loại tài xế và tài khoản; bản trả về máy tài xế có đủ
  const g=ghi({d},'orders','VT1',{...sach(db('orders','VT1')),s:1,dId:id,drv:['Lê Thuê','51K-777.77',F.ph,id],ts:[t,t]});let v=db('orders','VT1');ok(v.thue===1&&v.pay===T.TX&&v.tkTx.soTk===tkn.soTk,'tài xế nhận đơn: máy chủ ghi tài khoản của tài xế lên đơn',[v.dId,v.thue,v.pay,v.tkTx]);
  ok(JSON.stringify(g).includes('tkTx'),'máy tài xế nhận lại đơn đã ghi tài khoản');
  ghi({d},'orders','VT1',{...sach(v),pay:T.CK,thue:undefined,tkTx:{...tkn,soTk:'999999999'}});v=db('orders','VT1');ok(v.pay===T.TX&&v.thue===1&&v.tkTx.soTk===tkn.soTk,'tài xế không tự đổi được cách trả, tài khoản trên đơn',[v.pay,v.tkTx]);
  ghi({c:k},'orders','VT1',{...sach(v),ckBao:t});ok(db('orders','VT1').ckBao===t,'khách báo đã chuyển');
  // Quản lý giao cho tài xế khác khi khách đã trả: giữ tài khoản đã nhận tiền
  ghi({a},'drivers','D90',{id:'D90',n:'Chủ',ph:'0901000090',veh:'c7',plate:'51K-90',on:true,tkn:{...tkn,soTk:'5555555'}});ghi({a},'orders','VT1',{...sach(db('orders','VT1')),dId:'D90',drv:['Chủ','51K-90','0901000090','D90']});v=db('orders','VT1');ok(!v.thue&&v.tkTx.soTk===tkn.soTk&&v.pay===T.TX,'đổi tài xế sau khi khách đã chuyển: giữ tài khoản cũ, tính theo loại tài xế mới',[v.thue,v.tkTx]);
  S.db.close()};
if(require.main===module){let f=0;module.exports({ok:(c,m,x)=>{if(!c)f++;console.log(c?'  ✓ '+m:'  ✗ '+m+' → '+JSON.stringify(x))},makeServer:require('../server/nvc-server.js').makeServer}).then(()=>process.exit(f?1:0))}
