// Theo dõi dịch vụ ngoài: gửi SMS / Zalo, thông báo đẩy, thời tiết, ngân hàng báo tiền vào. Lỗi liền nhiều lần thì báo chủ, chạy lại được cũng báo.
// kv: dv = {khoá: {n: lỗi liền, f: lỗi đầu, l: lỗi cuối, ok: lần chạy được gần nhất, e: lỗi gì, w: lúc đã báo}}. Không lưu số khách hay nội dung tin.
'use strict';
const H=36e5,DAY=864e5;
// n = số lần lỗi liền thì báo · ph = lỗi phải kéo dài ít nhất bao lâu
const DV={sms:{t:'SMS, Zalo',n:5,ti:'💬 Gửi SMS, Zalo đang lỗi',b:e=>`5 tin liền không gửi được: ${e}. Xem số dư và khoá ở tab Báo cáo.`},
  tt:{t:'Thời tiết (Open-Meteo)',n:3,ti:'🌧 Chưa lấy được thời tiết',b:e=>`3 lần liền bị lỗi: ${e}. Dự báo đơn vẫn chạy, chỉ thiếu phần mưa.`},
  ck:{t:'Ngân hàng (SePay, Casso)',n:5,ti:'🏦 Nhận tiền tự động đang lỗi',b:e=>`5 lần gọi liền bị từ chối: ${e}. Nếu vừa đổi khoá thì dán khoá mới vào SePay hoặc Casso. Trong lúc này xác nhận tiền bằng tay.`},
  fcm:{t:'Thông báo đẩy Android, Chrome',n:10,ph:3e5},apple:{t:'Thông báo đẩy iPhone, Safari',n:10,ph:3e5},moz:{t:'Thông báo đẩy Firefox',n:10,ph:3e5},win:{t:'Thông báo đẩy Edge',n:10,ph:3e5}};
module.exports=x=>{const {S,P,J,now,viewer,chu,bat}=x;let M=null;const get=()=>M||(M=P((S.kvGet.get('dv')||{}).v)||{}),luu=()=>S.kvPut.run('dv',J(M));
  const may=u=>{let h='';try{h=new URL(u).hostname}catch(e){}return /googleapis/.test(h)?'fcm':/apple/.test(h)?'apple':/mozilla/.test(h)?'moz':/windows/.test(h)?'win':''};
  // Chỉ là phần theo dõi: có lỗi cũng không được làm hỏng việc gửi tin, nhận tiền (ví dụ cơ sở dữ liệu đã đóng khi máy chủ đang tắt)
  const bao=(k,ok,err)=>{try{bao0(k,ok,err)}catch(e){}};
  function bao0(k,ok,err){const D=DV[k];if(!D)return;const A=get(),z=A[k]=A[k]||{n:0},t=now();
    if(ok){const w=z.w;if(!z.n&&t-(z.ok||0)<H)return;A[k]={n:0,ok:t};luu();if(w)chu({title:`✅ ${D.t} chạy lại rồi`,body:'Dịch vụ ngoài này đã hết lỗi.',url:'admin.html?tab=sec',tag:'dv'+k});return}
    z.n++;z.l=t;z.f=z.f||t;z.e=String(err||'lỗi').replace(/[<>]/g,'').replace(/\d{8,}/g,'***').slice(0,100);if(z.n>=D.n&&t-z.f>=(D.ph||0)&&t-(z.w||0)>DAY){z.w=t;chu({title:D.ti||`🔕 ${D.t} đang lỗi`,body:D.b?D.b(z.e):`${z.n} lần gửi liền không được: ${z.e}. Tài xế, khách có thể không nhận được tin khi đóng app.`,url:'admin.html?tab=sec',tag:'dv'+k})}luu()}
  const day=(u,c)=>{const k=may(u);if(!k)return;if(typeof c==='number'&&(c<400||c===404||c===410))bao(k,true);else bao(k,false,typeof c==='number'?'mã '+c:c)};
  // Ngân hàng im lặng lạ: hai tuần trước vẫn báo đều mà nay quá 2 ngày không có gì
  function im(){const c=P((S.kvGet.get('ckc')||{}).v);if(!c||!c.on||!c.last||now()-c.last<2*DAY)return 0;const L=(P((S.kvGet.get('ckl')||{}).v)||[]).filter(z=>z.t>c.last-14*DAY);return L.length>=7?Math.floor((now()-c.last)/DAY):0}
  function sweep(){const d=im();if(!d)return 0;const c=P((S.kvGet.get('ckc')||{}).v),A=get(),z=A.ck=A.ck||{n:0};if(z.im===c.last)return 0;z.im=c.last;luu();chu({title:'🏦 Ngân hàng im lặng lạ',body:`${d} ngày chưa có giao dịch nào báo về, trước đó vẫn đều. Mở SePay hoặc Casso xem kết nối còn chạy không.`,url:'admin.html?tab=sec',tag:'dvim'});return 1}
  function api(b){const {v}=viewer(b&&b.toks);if(!v.a)return [401,{err:'login'}];if(v.a.role!=='chu')return [403,{err:'chu'}];const A=get(),B=bat(),d=im();
    return [200,{ok:true,L:Object.keys(DV).filter(k=>A[k]||B[k]!==undefined).map(k=>{const z=A[k]||{n:0};return {k,t:DV[k].t,on:B[k]!==false,ok:z.ok||0,n:z.n,l:z.l||0,e:z.n?z.e:'',hong:z.n>=DV[k].n,...(k==='ck'&&d?{im:d}:{})}})}]}
  return {bao,day,sweep,api}};
