// Thời tiết cho dự báo đơn: lượng mưa mỗi ngày ở thành phố chủ chọn, 28 ngày qua và 7 ngày tới, lấy từ Open-Meteo. Mặc định TẮT, chủ bật ở thẻ dự báo.
// Chỉ gửi toạ độ trung tâm thành phố đó, không gửi gì về NVC, khách hay đơn. kv: tt = {on, tp, key, t, L:{ngày: mm mưa}, err}
'use strict';
const TP={hn:[21.03,105.85],hp:[20.86,106.68],dn:[16.05,108.2],hcm:[10.78,106.7],ct:[10.03,105.78]};
module.exports=x=>{const {S,P,J,now,audit,viewer}=x,F=x.fetch||globalThis.fetch,kv=()=>P((S.kvGet.get('tt')||{}).v)||{},put=o=>S.kvPut.run('tt',J(o));let dang=null;
  async function tai(){const c=kv(),[a,o]=TP[c.tp]||TP.hcm,q=`latitude=${a}&longitude=${o}&daily=precipitation_sum&past_days=28&forecast_days=8&timezone=Asia%2FBangkok`;
    try{const ac=new AbortController(),h=setTimeout(()=>ac.abort(),8000);let j;try{const r=await F(`https://${c.key?'customer-':''}api.open-meteo.com/v1/forecast?${q}${c.key?'&apikey='+encodeURIComponent(c.key):''}`,{signal:ac.signal});if(!r.ok)throw new Error('http '+r.status);j=await r.json()}finally{clearTimeout(h)}
      const T=j.daily&&j.daily.time,M=j.daily&&j.daily.precipitation_sum;if(!Array.isArray(T)||!Array.isArray(M))throw new Error('trả lời lạ');const L={};T.forEach((d,i)=>{if(/^\d{4}-\d\d-\d\d$/.test(d)&&M[i]!=null&&isFinite(+M[i]))L[d]=Math.max(0,Math.min(2000,+M[i]))});put({...kv(),t:now(),try:now(),L,err:''});x.bao('tt',true)}
    catch(e){const m=String(e&&e.message||e).replace(/apikey=[^&\s]*/g,'').slice(0,80);put({...kv(),try:now(),err:m});x.bao('tt',false,m)}}
  async function api(b){const {v}=viewer(b&&b.toks);if(!v.a)return [401,{err:'login'}];const chu=v.a.role==='chu';
    if(b.op==='dat'){if(!chu)return [403,{err:'chu'}];const c=kv(),k=b.key===undefined?c.key||'':String(b.key).trim();if(k&&!/^[\w-]{8,80}$/.test(k))return [400,{err:'key'}];const tp=TP[b.tp]?b.tp:c.tp||'hcm';put({...c,...(tp!==c.tp?{L:{},t:0}:{}),on:!!b.on,tp,key:k,try:0,err:''});audit('a:'+v.a.u,b.on?'Bật thời tiết trong dự báo':'Tắt thời tiết trong dự báo',k?'có khoá trả phí':'')}
    let c=kv();if(c.on&&now()-(c.try||0)>(c.err?6e5:108e5)){dang=dang||tai().finally(()=>{dang=null});await dang;c=kv()}
    return [200,{ok:true,on:!!c.on,tp:c.tp||'hcm',chu,t:c.t||0,err:c.err||'',L:c.on&&now()-(c.t||0)<2*864e5?c.L||{}:{},...(chu?{coKhoa:!!c.key}:{})}]}
  return {api}};
