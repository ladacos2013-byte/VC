// Đăng nhập bằng vân tay / Face ID (passkey, chuẩn WebAuthn). Không dùng thư viện ngoài.
// Vân tay không rời điện thoại: máy chỉ gửi khoá công khai lúc bật, và chữ ký lúc đăng nhập. Máy chủ kiểm tra chữ ký bằng khoá công khai đã lưu.
'use strict';
const crypto=require('crypto');
const b64u=b=>Buffer.from(b).toString('base64url'),unb=s=>Buffer.from(String(s||''),'base64url');
// CBOR (RFC 8949): đủ để đọc attestationObject và khoá COSE
function cbor(buf,i=0){
  const rd=()=>{if(i>=buf.length)throw Error('cbor');const b=buf[i++],mt=b>>5,ai=b&31;let n=ai;
    if(ai===24)n=buf[i++];else if(ai===25){n=buf.readUInt16BE(i);i+=2}else if(ai===26){n=buf.readUInt32BE(i);i+=4}else if(ai===27){n=Number(buf.readBigUInt64BE(i));i+=8}else if(ai>27)throw Error('cbor');
    switch(mt){case 0:return n;case 1:return -1-n;
      case 2:{const v=buf.subarray(i,i+n);i+=n;return v}case 3:{const v=buf.toString('utf8',i,i+n);i+=n;return v}
      case 4:{const a=[];for(let k=0;k<n;k++)a.push(rd());return a}
      case 5:{const m=new Map();for(let k=0;k<n;k++){const key=rd();m.set(key,rd())}return m}
      case 6:return rd();default:return ai===20?false:ai===21?true:null}};
  const v=rd();return {v,end:i}}
// authenticatorData: băm rpId (32) · cờ (1) · bộ đếm (4) · [aaguid 16 · độ dài mã khoá 2 · mã khoá · khoá COSE]
function authData(ad){if(ad.length<37)throw Error('ad');const r={rp:ad.subarray(0,32),fl:ad[32],cnt:ad.readUInt32BE(33)};
  if(r.fl&0x40){const L=ad.readUInt16BE(53);r.id=ad.subarray(55,55+L);const k=cbor(ad,55+L);r.cose=k.v}return r}
// Khoá COSE → JWK để Node đọc được
function jwkOf(m){const kty=m.get(1),alg=m.get(3);
  if(kty===2&&m.get(-1)===1&&alg===-7)return {alg,jwk:{kty:'EC',crv:'P-256',x:b64u(m.get(-2)),y:b64u(m.get(-3))}};
  if(kty===3&&alg===-257)return {alg,jwk:{kty:'RSA',n:b64u(m.get(-1)),e:b64u(m.get(-2))}};
  if(kty===1&&m.get(-1)===6&&alg===-8)return {alg,jwk:{kty:'OKP',crv:'Ed25519',x:b64u(m.get(-2))}};
  throw Error('alg')}
const sha=b=>crypto.createHash('sha256').update(b).digest();
// Kiểm tra clientDataJSON: đúng loại, đúng thử thách máy chủ phát, đúng trang web được phép; trả về rpId (tên miền của trang)
function client(cdj,type,ch,okOrigin){const c=JSON.parse(unb(cdj).toString('utf8'));
  if(c.type!==type)throw Error('type');if(c.challenge!==ch)throw Error('challenge');
  const u=new URL(c.origin);if(!okOrigin(c.origin,u.hostname))throw Error('origin');return u.hostname}
// Bật vân tay: trả {id, jwk, alg, cnt}
function regVerify({cdj,att,ch,okOrigin}){const rp=client(cdj,'webauthn.create',ch,okOrigin),A=cbor(unb(att)).v;
  if(!(A instanceof Map))throw Error('att');const a=authData(A.get('authData'));
  if(!a.rp.equals(sha(rp)))throw Error('rp');if(!(a.fl&1)||!(a.fl&4))throw Error('uv');if(!a.id||!a.cose)throw Error('key');
  const k=jwkOf(a.cose);crypto.createPublicKey({key:k.jwk,format:'jwk'});return {id:b64u(a.id),...k,cnt:a.cnt}}
// Đăng nhập: kiểm tra chữ ký trên authenticatorData + băm clientDataJSON; trả bộ đếm mới
function getVerify({cdj,ad,sig,ch,okOrigin,jwk,alg,cnt}){const rp=client(cdj,'webauthn.get',ch,okOrigin),A=unb(ad),a=authData(A);
  if(!a.rp.equals(sha(rp)))throw Error('rp');if(!(a.fl&1)||!(a.fl&4))throw Error('uv');
  const key=crypto.createPublicKey({key:jwk,format:'jwk'}),data=Buffer.concat([A,sha(unb(cdj))]);
  const ok=alg===-7?crypto.verify('sha256',data,{key,dsaEncoding:'der'},unb(sig)):alg===-8?crypto.verify(null,data,key,unb(sig)):crypto.verify('sha256',data,key,unb(sig));
  if(!ok)throw Error('sig');
  if(cnt&&a.cnt&&a.cnt<=cnt)throw Error('clone'); // bộ đếm không tăng: có thể khoá bị sao chép
  return a.cnt}
module.exports={cbor,authData,regVerify,getVerify,b64u,unb};
