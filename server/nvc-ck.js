// Tự nhận tiền chuyển khoản: SePay hoặc Casso gọi vào /api/ck mỗi khi tài khoản NVC có tiền. Tắt cho tới khi chủ tạo khoá ở tab Báo cáo.
// Chỉ tự ghi nhận khi mã trong nội dung và số tiền khớp đúng. Lệch chỗ nào thì để người xem, không đoán.
// kv: ckc = {on, h: mã băm khoá, tail, acc: số tài khoản, last} · ckl = các khoản đã nhận · ckd:<mã giao dịch> = đã xử lý
'use strict';
const crypto=require('crypto'),DAY=864e5,sha=s=>crypto.createHash('sha256').update(String(s)).digest('hex');
module.exports=x=>{const {S,P,J,db,row,recOf,now,limit,store,audit,viewer,pushTo,pushAdm,pushNew,isOpen,TI,locked}=x,kv=k=>P((S.kvGet.get(k)||{}).v)||null,put=(k,v)=>S.kvPut.run(k,J(v??null)),cfg=()=>kv('ckc')||{},
  tx=(s,n)=>String(s??'').replace(/[<>]/g,'').replace(/\s+/g,' ').trim().slice(0,n),A=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toUpperCase().replace(/[^A-Z0-9]/g,''),fm=n=>Math.round(n).toLocaleString('vi-VN')+' đ',ic='icon-192.png';
  // Hai nơi gửi hai kiểu: SePay một giao dịch, Casso một danh sách (bản cũ) hoặc một giao dịch (bản mới)
  function doc(b){const L=Array.isArray(b.data)?b.data:b.data&&typeof b.data==='object'?[b.data]:[b];return L.slice(0,100).map(q=>{if(!q||typeof q!=='object')return null;const sp=q.transferAmount!==undefined,a=Math.round(+(sp?q.transferAmount:q.amount)),c=tx(q.content||q.description,300),ref=tx(q.referenceCode||q.tid||q.reference,60);
    return {id:(sp?'s':'c')+(q.id?tx(q.id,60):sha([ref,a,c,q.when||q.transactionDate].join('|')).slice(0,24)),a:sp&&q.transferType!=='in'?-Math.abs(a):a,c,ref,acc:String(q.accountNumber||q.subAccId||q.bank_sub_acc_id||'').replace(/\D/g,'')}}).filter(q=>q&&Number.isFinite(q.a))}
  // Trả về {st:'ok',x} khi đã ghi nhận, {st:'xem',x} khi cần người xem
  function khop(q,P2){const K=A(q.c),t=now(),xem=(x,w)=>({st:'xem',x,...w});
    // Tài xế trả nợ: TX + mã + số điện thoại
    if(K.includes('TX'))for(const r of S.tbl.all('drivers')){const d=P(r.rec);if(!d||!d.ph||!K.includes(A('TX'+d.id+d.ph)))continue;const C=(d.settle||[]).filter(s=>s&&s.st==='Chờ xác nhận'&&s.a>0&&/chuyển khoản/i.test(s.how||'')),z=C.find(s=>s.a===q.a);
      // Khoản này đã có người ghi nhận tay trong 3 ngày: có thể là cùng một lần chuyển, không trừ nợ thêm
      const m=!z&&(d.settle||[]).find(s=>s&&s.st==='Đã xác nhận'&&!s.bk&&s.a===q.a&&/chuyển khoản/i.test(s.how||'')&&Math.abs(t-(+s.done||+s.t||0))<3*DAY);
      if(m){store('drivers',r.key,{...d,settle:d.settle.map(s=>s===m?{...s,bk:q.id,rp:s.id}:s)},'máy chủ',row('drivers',r.key));return xem(`Đã có người ghi nhận ${fm(q.a)} của tài xế này nên chưa trừ nợ thêm. Nếu là lần chuyển khác thì bấm Đã nhận chuyển khoản ở tab Tài xế`,{d:d.id})}
      if(!z&&C.length)return xem(`Tài xế báo đã chuyển ${fm(C[0].a)}, tiền về ${fm(q.a)}`,{d:d.id});
      const settle=z?d.settle.map(s=>s===z?{...s,st:'Đã xác nhận',done:t,bk:q.id,rp:s.id}:s):[...(d.settle||[]),{id:'S'+t.toString(36)+q.id.slice(-3),t,a:q.a,how:'Chuyển khoản',st:'Đã xác nhận',note:'Ngân hàng báo có',bk:q.id,done:t}];store('drivers',r.key,{...d,settle},'máy chủ',row('drivers',r.key));
      P2.push(()=>pushTo(d.id,{title:`NVC đã nhận ${fm(q.a)} bạn chuyển`,body:'Đã trừ vào số tiền bạn nợ NVC.',url:'driver.html?go=earn',tag:'ck'+q.id,icon:ic}));return {st:'ok',x:'Tài xế trả nợ',d:d.id}}
    // Khách nạp ví: mã NV
    const N=TI.choNap().filter(z=>K.includes(z.id)).sort((a,b)=>b.id.length-a.id.length)[0];if(N){if(N.a!==q.a)return xem(`Yêu cầu nạp ${N.id} là ${fm(N.a)}, tiền về ${fm(q.a)}`,{n:N.id});return TI.napOk(N.id,'ngân hàng')?{st:'ok',x:'Nạp ví '+N.id,n:N.id}:xem('Chưa cộng được vào ví',{n:N.id})}
    const I=[...new Set(K.match(/VC\d{6}/g)||[])];if(I.length>1)return xem('Nội dung có nhiều mã đơn');const w=I[0]&&row('orders',I[0]),o=recOf(w);if(!o)return xem(I[0]?'Không có đơn '+I[0]:'Nội dung không có mã đơn');
    const e={o:o.id};if(o.cancel)return xem('Đơn đã huỷ',e);if(o.paid)return xem('Đơn đã trả rồi, khách chuyển hai lần',e);if(o.pay!=='Chuyển khoản')return xem('Đơn chọn cách trả khác: '+tx(o.pay,40),e);{const due=(+o.total||0)+(o.fd?o.fd.tien:0);if(due!==q.a)return xem(`Đơn ${fm(due)}, tiền về ${fm(q.a)}`,e)}
    if(locked(new Date((+o.t||t)+7*36e5).toISOString().slice(0,7)))return xem('Đơn thuộc tháng đã khoá sổ',e);
    const z={...o,paid:t,paidBy:'ck'};store('orders',o.id,z,'máy chủ',w);const mo=!isOpen(o)&&isOpen(z);P2.push(()=>{if(mo)pushNew([z]);if(o.uid)pushTo('c:'+o.uid,{title:`NVC đã nhận ${fm(q.a)} cho đơn ${o.id}`,body:mo?'NVC đang tìm tài xế cho bạn.':'Cảm ơn bạn.',url:'index.html?o='+encodeURIComponent(o.id),tag:'ck'+o.id,icon:ic})});return {st:'ok',x:'Đơn '+o.id,...e}}
  // Tiền về trước, tài xế báo "Tôi đã chuyển khoản" sau: gộp vào khoản ngân hàng đã ghi, không tạo khoản chờ thứ hai. rp = mã lần báo đã gộp, mỗi khoản chỉ gộp một lần.
  // Nếu thật ra là lần chuyển khác thì khi tiền về, ngân hàng báo và khoản đó tự được ghi
  function gop(L,cu){const I=new Set((cu||[]).map(s=>s&&s.id)),R=new Set(L.map(s=>s.rp).filter(Boolean)),bo=new Set();
    for(const s of L){if(I.has(s.id)||s.st!=='Chờ xác nhận'||!(s.a>0)||!/chuyển khoản/i.test(s.how||''))continue;if(R.has(s.id)){bo.add(s.id);continue}
      const i=L.findIndex(z=>z.bk&&!z.rp&&z.st==='Đã xác nhận'&&z.a===s.a&&Math.abs(z.t-s.t)<2*DAY);if(i>=0){L[i]={...L[i],rp:s.id};bo.add(s.id)}}
    return bo.size?L.filter(s=>!bo.has(s.id)):L}
  function hook(b,ip){const c=cfg(),key=String(b&&b.key||'');if(!c.on||!c.h||!key||!crypto.timingSafeEqual(Buffer.from(sha(key)),Buffer.from(c.h))){if(limit('ck:'+ip,30,6e5))return [429,{success:false}];if(c.on&&key)x.bao('ck',false,'khoá không đúng');return [401,{success:false}]}
    const Q=doc(b),P2=[],V=[];let ch=0;db.exec('BEGIN');try{const L=kv('ckl')||[];for(const q of Q){if(!(q.a>0)||c.acc&&q.acc&&q.acc!==c.acc||kv('ckd:'+q.id))continue;const r=khop(q,P2),z={id:q.id,t:now(),a:q.a,c:q.c,...r};put('ckd:'+q.id,now());L.push(z);ch=1;audit('ngân hàng',r.st==='ok'?'Tự nhận tiền chuyển khoản':'Tiền vào chưa khớp',`${fm(q.a)} · ${r.x}`);if(r.st==='xem')V.push(z)}
      put('ckc',{...c,last:now()});if(ch){const old=now()-180*DAY;put('ckl',L.filter(z=>z.t>old).slice(-3000));for(const {k} of S.kvLike.all('ckd:%'))if(+kv(k)<old)S.kvDel.run(k)}db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');x.bao('ck',false,'máy chủ NVC chưa ghi được');throw e}x.bao('ck',true);
    for(const f of P2)try{f()}catch(e){}for(const z of V.slice(0,5))pushAdm({title:`🏦 ${fm(z.a)} chưa biết của ai`,body:`${z.x}. Nội dung: ${z.c.slice(0,80)}`,url:'admin.html?tab=rep',tag:'ck'+z.id});
    return [200,{success:true,error:0,n:V.length}]}
  function api(b){b=b||{};const {v}=viewer(b.toks);if(!v.a)return [401,{err:'login'}];if(!['chu','kt'].includes(v.a.role))return [403,{err:'role'}];const chu=v.a.role==='chu',who='a:'+v.a.u,c=cfg(),out=m=>{const c=cfg(),L=kv('ckl')||[],X=L.filter(z=>z.st==='xem');return [200,{chu,on:!!c.on,tail:c.tail||'',acc:c.acc||'',last:c.last||0,X:X.slice(-100).reverse(),L:L.filter(z=>z.st!=='xem').slice(-50).reverse(),n:X.length,...m}]};
    if(b.op==='xong'){const L=kv('ckl')||[],z=L.find(q=>q.id===b.id&&q.st==='xem'),w=tx(b.note,200);if(!z)return [404,{err:'none'}];if(w.length<3)return [400,{err:'why'}];z.st='xong';z.by=v.a.u;z.note=w;put('ckl',L);audit(who,'Xử lý tiền vào chưa khớp',`${fm(z.a)} · ${w}`);return out()}
    if(!b.op)return out();if(!chu)return [403,{err:'role'}];
    if(b.op==='key'){const k='nvcck_'+crypto.randomBytes(24).toString('base64url');put('ckc',{...c,on:1,h:sha(k),tail:k.slice(-4)});audit(who,'Tạo khoá nhận tiền tự động','…'+k.slice(-4));return out({key:k})}
    if(b.op==='tat'){put('ckc',{...c,on:0,h:'',tail:''});audit(who,'Tắt nhận tiền tự động','');return out()}
    if(b.op==='acc'){const a=String(b.acc||'').replace(/\D/g,'');if(a&&(a.length<5||a.length>24))return [400,{err:'acc'}];put('ckc',{...c,acc:a});audit(who,'Đổi tài khoản nhận tiền tự động',a?'…'+a.slice(-4):'mọi tài khoản');return out()}
    return [400,{err:'op'}]}
  // Nhắc khách chưa chuyển khoản: chuyến xong được 30 phút, rồi sau 1 ngày, 8–21 giờ. Khách đã báo chuyển thì thôi; tài xế chưa trả lời câu hỏi tiền mặt thì đợi
  function nhac(t){const h=new Date(t+7*36e5).getUTCHours();if(h<8||h>=21)return 0;const M=kv('ckn')||{};let n=0;for(const k of Object.keys(M))if(t-M[k][0]>5*DAY)delete M[k];
    for(const w of S.dhT.all(t-10*DAY)){const o=P(w.rec);if(!o||!o.uid||!o.manual||o.cancel||o.ret||o.paid||o.ckBao||o.pay!=='Chuyển khoản'||(o.s||0)<4)continue;const e=+(o.ts||[])[4]||0,m=M[w.key]||[0,0];
      if(!e||t-e<18e5||t-e>3*DAY||m[1]>=2||m[1]===1&&t-m[0]<DAY||o.cashAsk&&!o.cashOk&&t-e<DAY)continue;M[w.key]=[t,m[1]+1];n++;
      pushTo('c:'+o.uid,{title:`NVC chưa nhận được ${fm(+o.total||0)} của ${o.kind==='ride'?'chuyến':'đơn'} ${o.id}`,body:'Mở app để quét mã QR. Đã chuyển rồi thì bấm Tôi đã chuyển.',url:'index.html?o='+encodeURIComponent(o.id),tag:'ckn'+o.id,icon:ic})}
    put('ckn',M);return n}
  return {hook,api,doc,nhac,gop}};
