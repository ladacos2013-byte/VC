// Gửi mã đăng nhập và tin cho người nhận qua SMS (SpeedSMS). Tắt cho tới khi chủ nhập tài khoản ở tab Báo cáo.
// Gửi lỗi hoặc quá mức mỗi ngày thì quay về cách cũ: nhân viên đọc mã cho khách. Không ghi mã vào nhật ký, không trả khoá về trình duyệt.
// kv: smsc = cài đặt · smsl = 50 lần gửi gần nhất · smsn = {d: ngày, n: đã gửi, w: đã báo quá mức} · smsr = {đơn|điểm: lúc gửi}
'use strict';
const DAY=864e5,VN=7*36e5,M1='NVC68: Ma dang nhap cua ban la {ma}, dung trong 15 phut. Khong dua ma cho ai.',M2='NVC68: Don {don} dang giao toi ban. Doc ma {ma} cho tai xe khi nhan. Theo doi: {link}';
// Tên người gửi: [loại tin, tên]
const K={verify:[4,'Verify'],notify:[4,'Notify'],ten:[3],so:[2,'']};
module.exports=x=>{const {S,P,J,now,audit,viewer,pushChu,say,sig,site,normPh}=x,kv=k=>P((S.kvGet.get(k)||{}).v)||null,put=(k,v)=>S.kvPut.run(k,J(v??null)),cfg=()=>({k:'verify',otp:1,rcv:0,max:300,m1:M1,m2:M2,...(kv('smsc')||{})}),tx=(s,n)=>String(s??'').replace(/[<>\r\n]/g,' ').trim().slice(0,n),okPh=p=>/^0[35789]\d{8}$/.test(p);
  // Bản cũ nối eSMS, Zalo: bỏ khoá cũ, tắt gửi, giữ mẫu tin
  {const c=kv('smsc');if(c&&!K[c.k])put('smsc',{on:0,otp:c.otp,rcv:c.rcv,max:c.max,m1:c.m1,m2:c.m2})}
  const du=c=>!!(c.key&&(c.k!=='ten'||c.brand)),ready=w=>{const c=cfg();return !!(c.on&&du(c)&&(w==='rcv'?c.rcv:c.otp))};
  // Tài liệu SpeedSMS: khoá API đi theo kiểu Basic (khoá:x); loại tin 2 = số ngẫu nhiên, 3 = tên riêng đã đăng ký, 4 = tên có sẵn Verify / Notify.
  // Chỗ này tài liệu ghi loại tin là "type", chỗ kia ghi "sms_type" nên gửi cả hai.
  const LOI={'007':'địa chỉ máy chủ bị SpeedSMS khoá, nhờ họ mở','300':'tài khoản SpeedSMS hết tiền','500':'SpeedSMS đang lỗi'};
  async function gui(ph,w,d){const c=cfg(),n=K[c.k][0],t=(w==='rcv'?c.m2:c.m1).replace(/\{(ma|don|link)\}/g,(m,k)=>d[k]||''),so='84'+ph.slice(1),sender=c.k==='ten'?c.brand:K[c.k][1];
    const q=await (x.fetch||fetch)('https://api.speedsms.vn/index.php/sms/send',{method:'POST',headers:{'content-type':'application/json',authorization:'Basic '+Buffer.from(c.key+':x').toString('base64')},body:J({to:[so],content:t,type:n,sms_type:n,sender}),signal:AbortSignal.timeout(12e3)});
    if(q.status===401||q.status===403)throw new Error('khoá API SpeedSMS không đúng');const r=await q.json().catch(()=>null),v=((r&&r.data)||{}).invalidPhone;
    if(!r||r.status!=='success')throw new Error('SpeedSMS '+tx(r?(r.code||'')+' '+(LOI[r.code]||r.message||''):'không trả lời đúng',80));if([].concat(v||[]).length)throw new Error('SpeedSMS không nhận số này')}
  async function send(ph,w,d){const day=new Date(now()+VN).toISOString().slice(0,10),n0=kv('smsn')||{},n=n0.d===day?n0:{d:day,n:0},c=cfg();if(!okPh(ph))return false;
    if(n.n>=c.max){if(!n.w){n.w=1;put('smsn',n);audit('máy chủ','Dừng gửi SMS: hết mức trong ngày',c.max+' tin');pushChu({title:'💬 Đã hết mức gửi tin hôm nay',body:`Đã gửi ${c.max} tin. Mã đăng nhập quay về cách nhân viên đọc. Thấy lạ thì xem có ai đang phá không.`,url:'admin.html?tab=rep',tag:'sms'})}return false}
    n.n++;put('smsn',n);let e='';try{await gui(ph,w,d)}catch(q){e=tx(q&&q.message||q,100);say('[SMS] '+e)}
    const L=kv('smsl')||[];L.push({t:now(),p:ph.slice(0,4)+'***'+ph.slice(-3),w,...(e?{e}:{})});put('smsl',L.slice(-50));x.bao('sms',!e,e);return !e}
  // Tài xế lấy hàng: nhắn người nhận mã nhận hàng và link theo dõi, mỗi điểm giao một lần
  function changed(o,old){if(!o||!old||o.demo||o.sample||o.cancel||o.kind==='ride'||(o.s|0)<2||(o.s|0)>3||(old.s|0)>=2||!ready('rcv'))return;const D=kv('smsr')||{},t=now();for(const k in D)if(t-D[k]>7*DAY)delete D[k];
    (o.drops||[o.to]).slice(0,30).forEach((a,i)=>{const p=normPh(((o.rcv||[])[i]||{}).p||''),k=o.id+'|'+i;if(D[k]||!okPh(p)||p===o.uid||p===o.sp)return;D[k]=t;setImmediate(()=>send(p,'rcv',{don:o.id,ma:(o.otp||[])[i]||'',link:`${site}/track.html?id=${encodeURIComponent(o.id)}&d=${i}&k=${sig(o.id)}`}).catch(()=>{}))});put('smsr',D)}
  const F={brand:11,key:200,m1:300,m2:300};
  async function api(b){b=b||{};const {v}=viewer(b.toks);if(!v.a)return [401,{err:'login'}];if(v.a.role!=='chu')return [403,{err:'chu'}];const who='a:'+v.a.u,out=m=>{const c=cfg(),n=kv('smsn')||{};return [200,{on:!!c.on,k:c.k,otp:!!c.otp,rcv:!!c.rcv,max:c.max,...Object.fromEntries(Object.keys(F).map(f=>[f,f==='key'?(c.key?'…'+c.key.slice(-4):''):c[f]||''])),du:du(c),L:(kv('smsl')||[]).slice(-10).reverse(),n:n.d===new Date(now()+VN).toISOString().slice(0,10)?n.n:0,...m}]};
    if(!b.op)return out();if(b.op==='tat'){put('smsc',{...cfg(),on:0});audit(who,'Tắt gửi SMS','');return out()}
    if(b.op==='thu'){const p=normPh(b.ph||'');if(!okPh(p))return [400,{err:'ph'}];if(!du(cfg()))return [400,{err:'thieu'}];const ok=await send(p,'otp',{ma:'123456'});audit(who,'Gửi thử SMS',ok?'được':'lỗi');return ok?out({sent:1}):[400,{err:'gui',msg:((kv('smsl')||[]).at(-1)||{}).e||''}]}
    if(b.op==='luu'){const c={...cfg()};if(!Object.hasOwn(K,b.k||''))return [400,{err:'k'}];c.k=b.k;for(const f in F)if(b[f]!==undefined&&!(f==='key'&&/^…|^$/.test(b[f])))c[f]=tx(b[f],F[f]);
      if(!c.m1.includes('{ma}')||!c.m2.includes('{ma}'))return [400,{err:'mau'}];const m=Math.round(+b.max);if(!(m>=10&&m<=20000))return [400,{err:'max'}];c.max=m;c.otp=b.otp?1:0;c.rcv=b.rcv?1:0;c.on=b.on?1:0;if(c.on&&!du(c))return [400,{err:'thieu'}];put('smsc',c);audit(who,c.on?'Bật gửi SMS':'Lưu cài đặt SMS',`SpeedSMS, tên ${c.k==='ten'?c.brand:K[c.k][1]||'số ngẫu nhiên'} · mã đăng nhập ${c.otp?'có':'không'} · người nhận ${c.rcv?'có':'không'} · tối đa ${c.max} tin/ngày`);return out()}
    return [400,{err:'op'}]}
  return {ready,otp:(ph,ma)=>send(ph,'otp',{ma}),changed,api}};
