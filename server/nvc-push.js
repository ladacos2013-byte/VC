// Thông báo đẩy (Web Push) cho app tài xế: máy chủ báo đơn mới tới điện thoại cả khi app chạy nền hoặc màn hình tắt.
// Không cần cài thêm gói: mã hoá nội dung theo RFC 8291 (aes128gcm), ký VAPID theo RFC 8292, chỉ dùng node:crypto.
// Khoá VAPID tạo một lần, lưu trong file dữ liệu (bảng kv). Điện thoại gửi "địa chỉ nhận" (subscription) qua /api/push.
'use strict';
const crypto=require('crypto');
const b64u=b=>Buffer.from(b).toString('base64url'),ub=s=>Buffer.from(String(s||''),'base64url');
const hk=(salt,ikm,info,n)=>Buffer.from(crypto.hkdfSync('sha256',ikm,salt,info,n));
// Chỉ gửi tới máy chủ thông báo của trình duyệt (Chrome, Firefox, Edge, Safari), không gửi tới địa chỉ lạ
const HOSTS=[/^fcm\.googleapis\.com$/,/^android\.googleapis\.com$/,/(^|\.)push\.services\.mozilla\.com$/,/(^|\.)notify\.windows\.com$/,/(^|\.)push\.apple\.com$/];
function okSub(s){if(!s||typeof s!=='object'||!s.keys)return false;let u;try{u=new URL(String(s.endpoint))}catch(e){return false}
  return u.protocol==='https:'&&String(s.endpoint).length<1000&&HOSTS.some(r=>r.test(u.hostname))&&ub(s.keys.p256dh).length===65&&ub(s.keys.auth).length===16}
function vapidKeys(){const {privateKey}=crypto.generateKeyPairSync('ec',{namedCurve:'prime256v1'}),jwk=privateKey.export({format:'jwk'});
  return {jwk,pub:b64u(Buffer.concat([Buffer.from([4]),ub(jwk.x),ub(jwk.y)]))}}
// Mã hoá nội dung cho đúng một điện thoại (khoá p256dh + auth của nó)
function encrypt(sub,text){const ua=ub(sub.keys.p256dh),auth=ub(sub.keys.auth),e=crypto.createECDH('prime256v1');e.generateKeys();
  const as=e.getPublicKey(),ikm=hk(auth,e.computeSecret(ua),Buffer.concat([Buffer.from('WebPush: info\0'),ua,as]),32),salt=crypto.randomBytes(16);
  const c=crypto.createCipheriv('aes-128-gcm',hk(salt,ikm,Buffer.from('Content-Encoding: aes128gcm\0'),16),hk(salt,ikm,Buffer.from('Content-Encoding: nonce\0'),12));
  const body=Buffer.concat([c.update(Buffer.concat([Buffer.from(text),Buffer.from([2])])),c.final(),c.getAuthTag()]);
  const h=Buffer.alloc(21);salt.copy(h,0);h.writeUInt32BE(4096,16);h[20]=as.length;return Buffer.concat([h,as,body])}
function jwt(aud,sub,jwk,t){const enc=o=>b64u(JSON.stringify(o)),u=enc({typ:'JWT',alg:'ES256'})+'.'+enc({aud,exp:Math.floor(t/1000)+12*3600,sub});
  return u+'.'+b64u(crypto.sign('sha256',Buffer.from(u),{key:crypto.createPrivateKey({key:jwk,format:'jwk'}),dsaEncoding:'ieee-p1363'}))}
// Gửi một thông báo. Trả về mã HTTP của máy chủ thông báo (404/410: điện thoại đã huỷ nhận, nên xoá)
async function send(sub,data,{jwk,pub,site,fetch:f,now,ttl}){const u=new URL(sub.endpoint);
  const r=await (f||fetch)(sub.endpoint,{method:'POST',body:encrypt(sub,JSON.stringify(data)),headers:{'content-encoding':'aes128gcm','content-type':'application/octet-stream',
    ttl:String(ttl||300),urgency:'high',authorization:`vapid t=${jwt(u.origin,site||'https://nvc68.com',jwk,(now||Date.now)())}, k=${pub}`}});
  return r.status}
module.exports={okSub,vapidKeys,encrypt,jwt,send,b64u,ub};
