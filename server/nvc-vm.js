// So thử VIETMAP với bản đồ của NVC: chủ dán khoá ở tab Bảng giá, nhập địa chỉ, xem hai bên ghim ở đâu, lệch bao nhiêu mét.
// Chỉ gửi sang VIETMAP đúng chữ chủ gõ vào ô so thử. App khách và tài xế chưa dùng tới. Khoá không trả về trình duyệt, không ghi nhật ký.
// kv: vmc = {key} · vmn = {d: ngày, n: số lượt đã dùng}
'use strict';
const URL0='https://maps.vietmap.vn/api/',HN='21.0287,105.8524',MAX=1000,VN=7*36e5;
module.exports=x=>{const {S,P,J,now,audit,viewer,hoi}=x,kv=k=>P((S.kvGet.get(k)||{}).v)||{},put=(k,v)=>S.kvPut.run(k,J(v)),tx=(s,n)=>String(s??'').replace(/[<>\r\n]/g,' ').trim().slice(0,n),
  nay=()=>{const d=new Date(now()+VN).toISOString().slice(0,10),n=kv('vmn');return n.d===d?n:{d,n:0}};
  const loi=m=>Object.assign(new Error(m),{ma:m});
  // Mỗi lần gọi là một lượt của gói. Lỗi chỉ trả mã ngắn vì địa chỉ gọi có chứa khoá
  async function goi(p,q){const n=nay();if(n.n>=MAX)throw loi('het');n.n++;put('vmn',n);let r;try{r=await (x.fetch||fetch)(URL0+p+'?'+new URLSearchParams({apikey:kv('vmc').key||'',...q}),{signal:AbortSignal.timeout(8e3)})}catch(e){throw loi('mang')}
    if(r.status===401||r.status===403)throw loi('khoa');if(r.status===429)throw loi('nhanh');if(!r.ok)throw loi('mang');try{return await r.json()}catch(e){throw loi('mang')}}
  async function vmap(q){const L=await goi('search/v4',{text:q,focus:HN}),a=Array.isArray(L)?L[0]:null;if(!a||!a.ref_id)return null;const b=await goi('place/v4',{refid:a.ref_id}),lat=+(b&&b.lat),lng=+(b&&b.lng);
    return lat&&lng&&Math.abs(lat)<=90&&Math.abs(lng)<=180?{n:tx(a.display||b.display||a.name,160),p:[lat,lng]}:null}
  async function api(b){b=b||{};const {v}=viewer(b.toks);if(!v.a)return [401,{err:'login'}];if(v.a.role!=='chu')return [403,{err:'chu'}];const who='a:'+v.a.u,out=m=>{const k=kv('vmc').key||'';return [200,{ok:true,co:!!k,duoi:k?k.slice(-4):'',n:nay().n,max:MAX,...m}]};
    if(!b.op)return out();
    if(b.op==='luu'){const k=typeof b.key==='string'?b.key.trim():'';if(!/^[A-Za-z0-9_-]{16,200}$/.test(k))return [400,{err:'dang'}];const cu=kv('vmc');put('vmc',{key:k});
      try{await goi('search/v4',{text:'Hồ Hoàn Kiếm',focus:HN})}catch(e){if(e.ma==='khoa'){put('vmc',cu);return [400,{err:'khoa'}]}audit(who,'Lưu khoá VIETMAP','chưa thử được');return out({chua:e.ma||'mang'})}audit(who,'Lưu khoá VIETMAP','');return out()}
    if(b.op==='xoa'){put('vmc',{});audit(who,'Xoá khoá VIETMAP','');return out()}
    if(b.op==='so'){const L=Array.isArray(b.L)?b.L.map(q=>typeof q==='string'?q.trim().slice(0,150):''):[];if(!L.length||L.length>5||L.some(q=>q.length<3))return [400,{err:'L'}];if(!kv('vmc').key)return [400,{err:'chua'}];
      const r=await Promise.all(L.map(async q=>{const [a,c]=await Promise.all([hoi('tim',{q,p:null}).catch(()=>null),vmap(q).catch(e=>({err:e.ma||'mang'}))]),z=a&&a[0];return {q,a:z?{n:z.n+(z.k?', '+z.k:''),p:z.p,c:z.c}:null,b:c}}));return out({r})}
    return [400,{err:'op'}]}
  return {api}};
